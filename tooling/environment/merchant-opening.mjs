#!/usr/bin/env node
import { Buffer } from "node:buffer";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { appendFile, lstat, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";

/**
 * WP-2423 DEC-MERCHANT-OPENING-COMMAND: BOP's side of opening one merchant, as one command that can
 * stop and be run again (docs/runbooks/merchant-opening.md).
 *
 *   plan <runtime> --name <name> …   checks every input and file, writes nothing to the database or
 *                                    the served Stores, and records the inputs in
 *                                    `<runtime>/merchant-openings/<name>/opening.json`;
 *   run  <runtime> --name <name> [--dry-run]
 *                                    runs the remaining steps in order with exactly those inputs, each
 *                                    through its own existing command; each finished step is appended
 *                                    to `progress.jsonl` there and never run again. `--dry-run` only
 *                                    lists what is done and what would run.
 *
 * Steps: the merchant (Tenant, Brand, first Store, Owner); Store roles and Brand roles, each
 * prepare, approver's signature, apply; the first Store configuration (rehearsed, then for real);
 * its default stock site; its runtime directory (served without a restart); the four Workflow
 * releases; and its tax configuration once the Owner has saved the Store's address.
 *
 * Mode follows the installation. InternalTest: a TEST merchant, both names "… not production", the
 * TEST-ONLY approver keys (`approver-test-only.pem`) sign, and missing references are generated.
 * Any other installation: a real merchant. Its Owner, operator, independent approver (B2) and the
 * approver's approval record must all be given and must not be TEST identities; nothing is ever
 * signed for the approver. Until the real gates exist (Cognito sign-in, B2 signing, the merchant's
 * own Stripe account) a real opening is refused after the inputs are checked, nothing changed.
 * Prints references, statuses and refusal codes only.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
/** The synthetic DEMO references of an InternalTest installation. */
const SYNTHETIC = /^[0-9a-f]{8}-0000-7000-8000-[0-9a-f]{12}$/u;
const NAME = /^[a-z0-9][a-z0-9-]{0,62}$/u;
/** A real name must not look like a TEST one in any case; a TEST name is labelled exactly as
 * pilot-internal-test-store-open.mjs checks it (case-sensitive), so plan and merchant agree. */
const TEST_LABEL = /not production/iu;
const TEST_LABEL_EXACT = /not production/u;
const TEST_WORD = /\bTEST\b/u;
const TEST_KEY = "approver-test-only.pem";
const STORE_TEMPLATES = "owner,store-manager,area-manager,front-of-house,kitchen,inventory-manager";
const BRAND_TEMPLATES = "brand-owner,recipe-developer,recipe-reviewer";
/** Release, then the file the Store's services load (workflow-release-install.mjs). */
export const WORKFLOW_RELEASES = Object.freeze([
  ["UnpaidDineInBatchCancellation", "cancellation-workflow-draft-result.json"],
  ["OrderFulfillmentPickup", "internal-test-workflow-Pickup.json"],
  ["OrderFulfillmentDineIn", "internal-test-workflow-DineIn.json"],
  ["OrderFulfillmentAdditionalRound", "internal-test-workflow-AdditionalRelease.json"],
]);
export const OPENING_STEPS = Object.freeze([
  "merchant",
  "store-roles-prepare",
  "store-roles-sign",
  "store-roles-apply",
  "brand-roles-prepare",
  "brand-roles-sign",
  "brand-roles-apply",
  "setup-rehearsal",
  "setup",
  "stock-site",
  "directory",
  ...WORKFLOW_RELEASES.map(([release]) => "workflow-" + release),
  "tax",
]);
const STEP_WORDS = Object.freeze({
  merchant: "开商家（Tenant、品牌、第一家门店、Owner、一个税类、一份空菜单）",
  "store-roles-prepare": "门店角色：准备",
  "store-roles-sign": "门店角色：批准人签名",
  "store-roles-apply": "门店角色：生效",
  "brand-roles-prepare": "品牌角色：准备",
  "brand-roles-sign": "品牌角色：批准人签名",
  "brand-roles-apply": "品牌角色：生效",
  "setup-rehearsal": "第一份门店配置：演练（不写入）",
  setup: "第一份门店配置",
  "stock-site": "默认库存地点",
  directory: "门店运行目录（列入 stores.json，运行中的服务自动接上）",
  "workflow-UnpaidDineInBatchCancellation": "流程：未付款的堂食轮次取消",
  "workflow-OrderFulfillmentPickup": "流程：自取订单",
  "workflow-OrderFulfillmentDineIn": "流程：堂食订单",
  "workflow-OrderFulfillmentAdditionalRound": "流程：堂食加单",
  tax: "税项（Owner 在门店设置里保存地址之后）",
});

export class MerchantOpeningRefusal extends Error {
  constructor(code, words) {
    super("MERCHANT_OPENING_REFUSED");
    this.code = code;
    this.words = words;
  }
}
const refuse = (code, words) => {
  throw new MerchantOpeningRefusal(code, words);
};
const NOTHING_CHANGED = "什么都没改。";

export function uuidV7(now = Date.now()) {
  const time = now.toString(16).padStart(12, "0"),
    hex = randomBytes(10).toString("hex");
  const variant = ((parseInt(hex.slice(3, 4), 16) & 0x3) | 0x8).toString(16);
  return `${time.slice(0, 8)}-${time.slice(8, 12)}-7${hex.slice(0, 3)}-${variant}${hex.slice(4, 7)}-${hex.slice(7, 19)}`;
}

const PLAN_FLAGS = Object.freeze({
  "--name": "name",
  "--database": "database",
  "--migration-env": "envFile",
  "--confirm-target": "confirmTarget",
  "--brand-code": "brandCode",
  "--brand-name": "brandName",
  "--store-code": "storeCode",
  "--store-name": "storeName",
  "--time-zone": "timeZone",
  "--locale": "locale",
  "--store-roles": "storeRoles",
  "--brand-roles": "brandRoles",
  "--reason": "reason",
  "--approved-by": "approvedBy",
  "--approval": "approval",
  "--operation": "operationReference",
  "--owner": "ownerActorReference",
  "--operator": "operatorActorReference",
  "--approver": "approverActorReference",
  "--approval-evidence": "approvalEvidenceReference",
});
/** Given or not: for a TEST merchant they are generated; a real merchant's are checked below. */
const IDENTITY_KEYS = Object.freeze([
  "operationReference",
  "ownerActorReference",
  "operatorActorReference",
  "approverActorReference",
  "approvalEvidenceReference",
]);
const RUN_FLAGS = Object.freeze({ "--name": "name" });

export function parseMerchantOpeningArguments(args) {
  const [command, directory, ...rest] = args;
  const known = command === "plan" ? PLAN_FLAGS : command === "run" ? RUN_FLAGS : undefined;
  if (known === undefined || typeof directory !== "string" || directory.startsWith("--"))
    return refuse(
      "arguments-invalid",
      "用法：merchant-opening plan|run <运行目录> --name <名字> …",
    );
  const values = {};
  let dryRun = false;
  for (let index = 0; index < rest.length; index++) {
    const flag = rest[index];
    if (flag === "--dry-run" && command === "run" && !dryRun) {
      dryRun = true;
      continue;
    }
    const key = known[flag],
      value = rest[index + 1];
    if (
      key === undefined ||
      Object.hasOwn(values, key) ||
      typeof value !== "string" ||
      value.startsWith("--")
    )
      return refuse("arguments-invalid", `看不懂参数 ${String(flag)}。${NOTHING_CHANGED}`);
    values[key] = value;
    index += 1;
  }
  const required = Object.values(known).filter((key) => !IDENTITY_KEYS.includes(key));
  const missing = required.filter((key) => !Object.hasOwn(values, key));
  if (missing.length > 0)
    return refuse(
      "arguments-invalid",
      "缺少参数：" +
        missing.map((key) => Object.keys(known).find((flag) => known[flag] === key)).join("、") +
        "。" +
        NOTHING_CHANGED,
    );
  if (!NAME.test(values.name))
    return refuse(
      "name-invalid",
      "--name 只能用小写字母、数字和连字符，作为 stores/<名字> 的目录名。" + NOTHING_CHANGED,
    );
  for (const key of IDENTITY_KEYS)
    if (Object.hasOwn(values, key) && !UUID.test(values[key]))
      return refuse("arguments-invalid", "编号格式不对：" + key + "。" + NOTHING_CHANGED);
  if (values.operationReference !== undefined && !UUID_V7.test(values.operationReference))
    return refuse("arguments-invalid", "--operation 要用 UUIDv7。" + NOTHING_CHANGED);
  return Object.freeze({ command, directory, dryRun, values: Object.freeze(values) });
}

/** The one approver key a role trust file lists for this purpose, valid now. */
export function trustedKeyOf(trust, purposeCode, now) {
  const keys = Array.isArray(trust?.keys)
    ? trust.keys.filter(
        (key) =>
          key?.purposeCode === purposeCode &&
          Date.parse(key.notBefore) <= now &&
          now < Date.parse(key.validUntil) &&
          UUID.test(String(key.keyReference)) &&
          UUID.test(String(key.approvedByReference)) &&
          UUID.test(String(key.environmentReference)),
      )
    : [];
  if (keys.length !== 1)
    return refuse(
      "trust-key-unavailable",
      "角色信任文件里没有唯一一把现在有效的批准人公钥（" + purposeCode + "）。" + NOTHING_CHANGED,
    );
  const [key] = keys;
  return Object.freeze({
    keyReference: key.keyReference,
    approvedByReference: key.approvedByReference,
    environmentReference: key.environmentReference,
  });
}

/**
 * Pure: the opening record from the given inputs, the installation's mode and what was read.
 * `context`: { mode: "Test"|"Real", storeTrust, brandTrust, testStaff: Set of actor references on
 * the installation's TEST staff file, testKeys: { store, brand } present, now, generate }.
 */
export function planMerchantOpening(values, context) {
  const { mode, now } = context;
  const storeKey = trustedKeyOf(context.storeTrust, "STORE_ROLE_PROVISIONING", now);
  const brandKey = trustedKeyOf(context.brandTrust, "BRAND_ROLE_PROVISIONING", now);
  if (storeKey.environmentReference !== brandKey.environmentReference)
    refuse(
      "trust-environment-differs",
      "门店角色和品牌角色的信任文件不属于同一个环境。" + NOTHING_CHANGED,
    );
  if (storeKey.approvedByReference !== brandKey.approvedByReference)
    refuse(
      "trust-approver-differs",
      "门店角色和品牌角色的信任文件登记的不是同一位批准人。" + NOTHING_CHANGED,
    );
  const trustedApprover = storeKey.approvedByReference;
  let identity;
  if (mode === "Real") {
    // B2: a real merchant's people are named by whoever runs the opening, never generated.
    const missing = [
      ["ownerActorReference", "真实 Owner 的身份（--owner）"],
      ["operatorActorReference", "开店操作人（--operator）"],
      ["approverActorReference", "独立批准人（--approver）"],
      ["approvalEvidenceReference", "批准人签字的批准记录编号（--approval-evidence）"],
    ].filter(([key]) => values[key] === undefined);
    if (missing.length > 0)
      refuse(
        "real-identity-missing",
        "缺少：" +
          missing.map(([, words]) => words).join("、") +
          "。真实商家开店不能用测试身份或测试批准代替。" +
          NOTHING_CHANGED,
      );
    const people = [
      values.ownerActorReference,
      values.operatorActorReference,
      values.approverActorReference,
    ];
    if (people.some((reference) => SYNTHETIC.test(reference) || context.testStaff.has(reference)))
      refuse("identity-is-test", "给出的人员里有测试用的身份，真实商家不能用。" + NOTHING_CHANGED);
    if (
      [values.brandName, values.storeName].some(
        (name) => TEST_LABEL.test(name) || TEST_WORD.test(name),
      )
    )
      refuse(
        "name-labelled-test",
        "真实商家的品牌名和门店名里不能带「not production」或 TEST。" + NOTHING_CHANGED,
      );
    if (context.testKeys.store || context.testKeys.brand)
      refuse(
        "test-key-present",
        "角色目录里有测试用的批准人私钥（" +
          TEST_KEY +
          "），真实商家的角色目录里不能有。" +
          NOTHING_CHANGED,
      );
    identity = {
      operationReference: values.operationReference ?? context.generate(),
      ownerActorReference: values.ownerActorReference,
      operatorActorReference: values.operatorActorReference,
      approverActorReference: values.approverActorReference,
      approvalEvidenceReference: values.approvalEvidenceReference,
    };
  } else {
    if (![values.brandName, values.storeName].every((name) => TEST_LABEL_EXACT.test(name)))
      refuse(
        "name-not-labelled-test",
        "测试商家的品牌名和门店名都要带「not production」。" + NOTHING_CHANGED,
      );
    if (!context.testKeys.store || !context.testKeys.brand)
      refuse(
        "test-key-missing",
        "两个角色目录里都要有测试用的批准人私钥 " + TEST_KEY + "。" + NOTHING_CHANGED,
      );
    identity = {
      operationReference: values.operationReference ?? context.generate(),
      ownerActorReference: values.ownerActorReference ?? context.generate(),
      operatorActorReference: values.operatorActorReference ?? context.generate(),
      approverActorReference: values.approverActorReference ?? trustedApprover,
      approvalEvidenceReference: values.approvalEvidenceReference ?? context.generate(),
    };
  }
  if (identity.ownerActorReference === identity.operatorActorReference)
    refuse("owner-is-operator", "Owner 和开店操作人不能是同一个人。" + NOTHING_CHANGED);
  if (
    identity.approverActorReference === identity.operatorActorReference ||
    identity.approverActorReference === identity.ownerActorReference
  )
    refuse(
      "approver-not-independent",
      "批准人必须独立：不能是开店操作人，也不能是 Owner。" + NOTHING_CHANGED,
    );
  if (identity.approverActorReference !== trustedApprover)
    refuse(
      "approver-not-trusted",
      "批准人不是角色信任文件里登记的批准人，签出来的批准不会被接受。" + NOTHING_CHANGED,
    );
  if (mode === "Real")
    refuse(
      "real-opening-waits-on-external-gates",
      "输入已检查。真实商家开店还要等平台登录（Cognito）、独立批准人签名（B2）和商家自己的 Stripe 账户接好；在那之前这条命令不替真实商家开店。" +
        NOTHING_CHANGED,
    );
  return Object.freeze({
    schemaVersion: 1,
    mode,
    name: values.name,
    database: values.database,
    envFile: values.envFile,
    confirmTarget: values.confirmTarget,
    brandCode: values.brandCode,
    brandName: values.brandName,
    storeCode: values.storeCode,
    storeName: values.storeName,
    timeZone: values.timeZone,
    locale: values.locale,
    storeRoles: values.storeRoles,
    brandRoles: values.brandRoles,
    reason: values.reason,
    approvedBy: values.approvedBy,
    approval: values.approval,
    ...identity,
    storeRoleKey: storeKey,
    brandRoleKey: brandKey,
  });
}

/**
 * Pure: the command one step runs (`script` below tooling/environment, its arguments). `references`
 * are the merchant's, derived from its operation; `now` and `generate` give a fresh effective time
 * and fresh Workflow operations (a Workflow release refuses an operation older than 15 minutes).
 */
export function stepCommand(step, { opening, runtime, references, now, generate }) {
  const store = join(runtime, "stores", opening.name);
  const storeRoles = join(opening.storeRoles, opening.name);
  const brandRoles = join(opening.brandRoles, opening.name);
  const database = ["--database", opening.database, "--migration-env", opening.envFile];
  const approved = [
    "--approver",
    opening.approverActorReference,
    "--reason",
    opening.reason,
    "--approved-by",
    opening.approvedBy,
    "--approval",
    opening.approval,
  ];
  const storeOpen = (command, ...args) => ({
    script: "pilot-internal-test-store-open.mjs",
    args: [command, runtime, "--merchant", opening.operationReference, ...database, ...args],
  });
  const effectiveFrom = new Date(Math.floor(now / 1000) * 1000).toISOString();
  const sign = (folder, key) => [
    "sign",
    "--plan",
    join(folder, "plan.json"),
    "--private-key",
    join(dirname(folder), TEST_KEY),
    "--approved-by",
    opening.approverActorReference,
    "--approval-evidence",
    opening.approvalEvidenceReference,
    "--key",
    key.keyReference,
    "--valid-hours",
    "24",
    "--out",
    join(folder, "approval.json"),
  ];
  const apply = (folder) => [
    "apply",
    "--env-file",
    opening.envFile,
    "--confirm-target",
    opening.confirmTarget,
    "--plan",
    join(folder, "plan.json"),
    "--approval",
    join(folder, "approval.json"),
    "--trust",
    join(dirname(folder), "trust.json"),
  ];
  if (step === "merchant")
    return {
      script: "pilot-internal-test-store-open.mjs",
      args: [
        "merchant",
        runtime,
        ...database,
        "--operation",
        opening.operationReference,
        "--owner",
        opening.ownerActorReference,
        "--operator",
        opening.operatorActorReference,
        "--brand-code",
        opening.brandCode,
        "--brand-name",
        opening.brandName,
        "--store-code",
        opening.storeCode,
        "--store-name",
        opening.storeName,
        "--time-zone",
        opening.timeZone,
        "--locale",
        opening.locale,
      ],
    };
  if (step === "store-roles-prepare")
    return {
      script: "store-role-provisioning.mjs",
      args: [
        "prepare",
        "--environment",
        opening.storeRoleKey.environmentReference,
        "--operator",
        opening.operatorActorReference,
        "--tenant",
        references.tenantReference,
        "--brand",
        references.brandReference,
        "--store",
        references.storeReference,
        "--effective-from",
        effectiveFrom,
        "--templates",
        STORE_TEMPLATES,
        "--out",
        join(storeRoles, "plan.json"),
        "--owner-actor",
        opening.ownerActorReference,
        "--owner-membership",
        references.membershipReference,
        "--owner-store-assignment",
        references.storeAssignmentReference,
      ],
    };
  if (step === "store-roles-sign")
    return { script: "store-role-provisioning.mjs", args: sign(storeRoles, opening.storeRoleKey) };
  if (step === "store-roles-apply")
    return { script: "store-role-provisioning.mjs", args: apply(storeRoles) };
  if (step === "brand-roles-prepare")
    return {
      script: "brand-role-provisioning.mjs",
      args: [
        "prepare",
        "--env-file",
        opening.envFile,
        "--environment",
        opening.brandRoleKey.environmentReference,
        "--operator",
        opening.operatorActorReference,
        "--tenant",
        references.tenantReference,
        "--brand",
        references.brandReference,
        "--effective-from",
        effectiveFrom,
        "--templates",
        BRAND_TEMPLATES,
        "--out",
        join(brandRoles, "plan.json"),
        "--owner-actor",
        opening.ownerActorReference,
        "--owner-membership",
        references.membershipReference,
      ],
    };
  if (step === "brand-roles-sign")
    return { script: "brand-role-provisioning.mjs", args: sign(brandRoles, opening.brandRoleKey) };
  if (step === "brand-roles-apply")
    return { script: "brand-role-provisioning.mjs", args: apply(brandRoles) };
  if (step === "setup-rehearsal")
    return storeOpen("setup", "--store", references.storeReference, ...approved, "--dry-run");
  if (step === "setup")
    return storeOpen("setup", "--store", references.storeReference, ...approved);
  if (step === "stock-site")
    return storeOpen("stock-site", "--store", references.storeReference, ...approved);
  if (step === "directory")
    return storeOpen(
      "directory",
      "--store",
      references.storeReference,
      "--name",
      opening.name,
      "--owner",
      opening.ownerActorReference,
    );
  if (step === "tax") return storeOpen("tax", "--store", references.storeReference, ...approved);
  const release = WORKFLOW_RELEASES.find(([name]) => "workflow-" + name === step);
  if (release === undefined) return refuse("step-unknown", "没有这一步：" + step);
  return {
    script: "workflow-release-install.mjs",
    args: [
      "--env-file",
      opening.envFile,
      "--confirm-target",
      opening.confirmTarget,
      "--workflow",
      release[0],
      "--runtime-environment",
      "InternalTest",
      "--tenant",
      references.tenantReference,
      "--brand",
      references.brandReference,
      "--store",
      references.storeReference,
      "--operator",
      opening.operatorActorReference,
      "--approved-by",
      opening.approverActorReference,
      "--approval-evidence",
      opening.approvalEvidenceReference,
      "--operation",
      generate(),
      "--output",
      join(store, release[1]),
    ],
  };
}

/** The code a step's command printed first: a store-open reason, or an upper-case code. */
export function printedCodeOf(stderr) {
  const text = String(stderr ?? "");
  const storeOpen = /PILOT_INTERNAL_TEST_STORE_OPEN_UNAVAILABLE \(([a-z0-9-]{1,80})\)/u.exec(text);
  if (storeOpen !== null) return storeOpen[1];
  const code = /^([A-Z0-9][A-Z0-9_]{2,80})\b/mu.exec(text);
  return code === null ? null : code[1];
}

/** The tools' own refusal codes; anything else (ECONNREFUSED, SQLSTATE, …) is a failure. */
const REFUSAL_CODE =
  /^(?:STORE_ROLE|BRAND_ROLE|ROLE_ASSIGNMENT|WORKFLOW_RELEASE)_[A-Z0-9_]{1,80}$/u;
const STORE_OPEN_REASON = /^[a-z0-9][a-z0-9-]{0,79}$/u;

/** The refusal code a step's command printed, or null when it failed without refusing. */
export function refusalCodeOf(stderr) {
  const code = printedCodeOf(stderr);
  if (code === null || code === "unexpected-error") return null;
  return REFUSAL_CODE.test(code) || STORE_OPEN_REASON.test(code) ? code : null;
}

/** The statuses a step's command printed, never its references or anything else. */
export function statusOf(stdout) {
  const lines = String(stdout ?? "").trim();
  try {
    const value = JSON.parse(lines);
    return typeof value?.status === "string" && /^[A-Za-z]{1,40}$/u.test(value.status)
      ? value.status
      : "Done";
  } catch {
    return "Done";
  }
}

const OWNER_SAVES_DETAILS =
  "等 Owner：用 owner-<名字> 登录，打开门店设置（「开好你的店」），填好地址等资料，按「保存我的资料」。然后再运行同一条 run，已完成的步骤不会重做。";

/**
 * What to do with a step's outcome. `Done` appends it; `Wait` stops for a person; `Stop` stops on a
 * refusal or a failure. A rerun after an interruption may find its own earlier result: a Store
 * already set up by this opening counts as done (its Store is new, derived from the operation).
 */
export function outcomeOf(step, { code, stdout, stderr }) {
  if (code === 0) return { outcome: "Done", status: statusOf(stdout) };
  const refusal = refusalCodeOf(stderr);
  if ((step === "setup" || step === "setup-rehearsal") && refusal === "store-already-set-up")
    return { outcome: "Done", status: "AlreadySetUp" };
  if (step === "tax" && refusal === "store-address-not-set-in-store-setup")
    return { outcome: "Wait", code: refusal, words: OWNER_SAVES_DETAILS };
  if (refusal === null)
    return {
      outcome: "Stop",
      code: printedCodeOf(stderr) ?? "step-failed",
      words:
        "这一步没有完成，也没有给出拒绝原因：多半是数据库、网络或容器出了问题。查明后再运行同一条 run，已完成的步骤不会重做。",
    };
  return {
    outcome: "Stop",
    code: refusal,
    words:
      "这一步被拒绝（" +
      refusal +
      "）。按运行手册 docs/runbooks/merchant-opening.md 的说明处理后，再运行同一条 run，已完成的步骤不会重做。",
  };
}

const exists = (file) =>
  lstat(file).then(
    () => true,
    () => false,
  );
const readJson = async (file) => JSON.parse(await readFile(file, "utf8"));

/**
 * Before a step runs: a file it writes may already be there from an interrupted run (or, for a
 * real merchant, from the approver). Returns "Done" with its status, "Wait" for the approver, or
 * undefined to run the command.
 */
async function probe(step, { opening, runtime, references }) {
  const folder =
    step.startsWith("store-roles") || step.startsWith("brand-roles")
      ? join(step.startsWith("store") ? opening.storeRoles : opening.brandRoles, opening.name)
      : undefined;
  if (step.endsWith("-prepare") && (await exists(join(folder, "plan.json"))))
    return { outcome: "Done", status: "AlreadyPrepared" };
  if (step.endsWith("-sign") && (await exists(join(folder, "approval.json"))))
    return { outcome: "Done", status: "AlreadySigned" };
  if (step === "directory") {
    let list;
    try {
      list = await readJson(join(runtime, "stores.json"));
    } catch {
      return undefined;
    }
    if (!Array.isArray(list?.stores) || !list.stores.includes("stores/" + opening.name))
      return undefined;
    const profile = await readJson(
      join(runtime, "stores", opening.name, "internal-test-profile.json"),
    ).catch(() => null);
    if (profile?.binding?.storeReference === references.storeReference)
      return { outcome: "Done", status: "AlreadyServed" };
    return {
      outcome: "Stop",
      code: "name-in-use",
      words: "stores/" + opening.name + " 已经是另一家门店的目录。" + NOTHING_CHANGED,
    };
  }
  return undefined;
}

const openingFolder = (runtime, name) => join(runtime, "merchant-openings", name);

/**
 * Each line is written whole in one append, so a line that does not parse is one torn by a crash
 * mid-append: it is skipped and that step runs again (every step finds its own earlier result).
 */
export async function readProgress(folder) {
  let text;
  try {
    text = await readFile(join(folder, "progress.jsonl"), "utf8");
  } catch (error) {
    if (error?.code === "ENOENT") return new Map();
    throw error;
  }
  const done = new Map();
  for (const line of text.split("\n")) {
    if (line.trim() === "") continue;
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }
    if (entry?.outcome === "Done" && OPENING_STEPS.includes(entry.step))
      done.set(entry.step, entry.status);
  }
  return done;
}

/** Append-only: one line per finished or stopped step, never rewritten. */
async function record(folder, entry) {
  const file = join(folder, "progress.jsonl");
  // A torn last line is ended first, so the new entry starts on its own line.
  const before = await readFile(file, "utf8").catch(() => "");
  const start = before === "" || before.endsWith("\n") ? "" : "\n";
  await appendFile(file, start + JSON.stringify(entry) + "\n", {
    mode: 0o600,
    flag: "a",
  });
}

async function installationMode(runtime) {
  let installation;
  try {
    installation = await readJson(join(runtime, "installation.json"));
  } catch {
    return refuse(
      "installation-unreadable",
      "读不到 " + runtime + "/installation.json。" + NOTHING_CHANGED,
    );
  }
  if (installation?.environment === "InternalTest") return { mode: "Test", installation };
  if (installation?.environment === "Pilot") return { mode: "Real", installation };
  return refuse(
    "installation-unknown",
    "这个运行目录既不是测试安装也不是正式安装。" + NOTHING_CHANGED,
  );
}

const operatorAccount = () => "uid:" + (process.getuid?.() ?? "unknown");

/** Paths as every step's command reads them: relative to the repository root. */
const fromRoot = (file) => resolve(ROOT, file);

export async function planCommand(
  { directory, values: given },
  { now = () => Date.now(), generate = () => uuidV7() } = {},
) {
  const runtime = fromRoot(directory);
  const values = {
    ...given,
    storeRoles: fromRoot(given.storeRoles),
    brandRoles: fromRoot(given.brandRoles),
  };
  const { mode, installation } = await installationMode(runtime);
  if (installation.database !== values.database)
    refuse("database-mismatch", "--database 和这个运行目录的数据库不一致。" + NOTHING_CHANGED);
  if (!values.confirmTarget.endsWith(":" + values.database))
    refuse(
      "confirm-target-mismatch",
      "--confirm-target 要写成 <环境>:" + values.database + "。" + NOTHING_CHANGED,
    );
  const trust = async (folder) => {
    try {
      return await readJson(join(folder, "trust.json"));
    } catch {
      return refuse("trust-unreadable", "读不到 " + folder + "/trust.json。" + NOTHING_CHANGED);
    }
  };
  const staff = await readJson(join(runtime, "internal-test-merchant.json")).catch(() => null);
  const testStaff = new Set(
    (Array.isArray(staff?.actors) ? staff.actors : []).map((actor) => actor?.actorReference),
  );
  const opening = planMerchantOpening(values, {
    mode,
    now: now(),
    generate,
    storeTrust: await trust(values.storeRoles),
    brandTrust: await trust(values.brandRoles),
    testStaff,
    testKeys: {
      store: await exists(join(values.storeRoles, TEST_KEY)),
      brand: await exists(join(values.brandRoles, TEST_KEY)),
    },
  });
  const folder = openingFolder(runtime, opening.name);
  const file = join(folder, "opening.json");
  if (await exists(file)) {
    // The same opening planned again: the given inputs must be the recorded ones.
    const recorded = await readJson(file);
    const differs = Object.entries(values).some(([key, value]) => recorded[key] !== value);
    if (differs)
      refuse(
        "opening-differs",
        "这个名字已经有一份开店计划，这次给的内容和它不一样。用原来的内容，或者换一个名字。" +
          NOTHING_CHANGED,
      );
    return Object.freeze({ status: "AlreadyPlanned", ...(await summary(runtime, recorded)) });
  }
  const list = await readJson(join(runtime, "stores.json")).catch(() => null);
  if (Array.isArray(list?.stores) && list.stores.includes("stores/" + opening.name))
    refuse("name-in-use", "stores/" + opening.name + " 已经有门店在用。" + NOTHING_CHANGED);
  for (const roles of [opening.storeRoles, opening.brandRoles])
    if (await exists(join(roles, opening.name)))
      refuse(
        "role-folder-in-use",
        roles +
          "/" +
          opening.name +
          " 已经存在，可能是另一次开店留下的。换一个名字。" +
          NOTHING_CHANGED,
      );
  await mkdir(join(runtime, "merchant-openings"), { recursive: true, mode: 0o700 });
  await mkdir(folder, { mode: 0o700 });
  const planned = {
    ...opening,
    plannedAt: new Date(now()).toISOString(),
    plannedBy: operatorAccount(),
  };
  await writeFile(file, JSON.stringify(planned, null, 2) + "\n", { mode: 0o600, flag: "wx" });
  return Object.freeze({ status: "Planned", ...(await summary(runtime, planned)) });
}

async function referencesOf(opening) {
  const { merchantOpeningReferences } = await import("../../apps/api/dist/merchant-opening.js");
  return merchantOpeningReferences(opening.operationReference);
}

async function summary(runtime, opening) {
  const references = await referencesOf(opening);
  const done = await readProgress(openingFolder(runtime, opening.name));
  return {
    mode: opening.mode,
    name: opening.name,
    operationReference: opening.operationReference,
    tenantReference: references.tenantReference,
    brandReference: references.brandReference,
    storeReference: references.storeReference,
    ownerActorReference: opening.ownerActorReference,
    steps: OPENING_STEPS.map((step) => ({
      step,
      words: STEP_WORDS[step],
      state: done.has(step) ? "Done" : "Remaining",
    })),
  };
}

/** Runs a step's command from the repository root, as the operator runs any of them. */
export function runStepCommand({ script, args }) {
  return new Promise((done, failed) => {
    const child = spawn(
      process.execPath,
      [
        "--import",
        "./tooling/environment/register-workspace-typescript.mjs",
        join("tooling/environment", script),
        ...args,
      ],
      { cwd: ROOT, env: process.env, stdio: ["ignore", "pipe", "pipe"] },
    );
    const out = [],
      err = [];
    const keep = (into) => (chunk) => {
      if (into.reduce((size, part) => size + part.length, 0) < 1_048_576) into.push(chunk);
    };
    child.stdout.on("data", keep(out));
    child.stderr.on("data", keep(err));
    child.on("error", failed);
    child.on("close", (code) =>
      done({
        code: code ?? 1,
        stdout: Buffer.concat(out).toString("utf8"),
        stderr: Buffer.concat(err).toString("utf8"),
      }),
    );
  });
}

export async function runCommand(
  { directory, values, dryRun },
  {
    exec = runStepCommand,
    now = () => Date.now(),
    generate = () => uuidV7(),
    report = (line) => process.stderr.write(line + "\n"),
  } = {},
) {
  const runtime = fromRoot(directory);
  const { mode } = await installationMode(runtime);
  const folder = openingFolder(runtime, values.name);
  let opening;
  try {
    opening = await readJson(join(folder, "opening.json"));
  } catch {
    return refuse(
      "not-planned",
      "还没有这家商家的开店计划。先运行 plan（只检查、不改数据库），确认无误后再运行 run。" +
        NOTHING_CHANGED,
    );
  }
  if (opening.schemaVersion !== 1 || opening.name !== values.name || opening.mode !== mode)
    refuse("opening-invalid", "开店计划和这个运行目录对不上。" + NOTHING_CHANGED);
  if (mode === "Real")
    refuse(
      "real-opening-waits-on-external-gates",
      "真实商家开店还要等平台登录（Cognito）、独立批准人签名（B2）和商家自己的 Stripe 账户接好。" +
        NOTHING_CHANGED,
    );
  const references = await referencesOf(opening);
  const done = await readProgress(folder);
  const context = { opening, runtime, references };
  const steps = [];
  for (const step of OPENING_STEPS) {
    if (done.has(step)) {
      steps.push({ step, state: "Done", status: done.get(step) });
      continue;
    }
    const command = stepCommand(step, { ...context, now: now(), generate });
    if (dryRun) {
      steps.push({
        step,
        state: "WouldRun",
        words: STEP_WORDS[step],
        command: ["tooling/environment/" + command.script, ...command.args],
      });
      continue;
    }
    if (step.endsWith("-prepare"))
      await mkdir(
        join(step.startsWith("store") ? opening.storeRoles : opening.brandRoles, opening.name),
        { recursive: true, mode: 0o700 },
      );
    const found = await probe(step, context);
    const result = found ?? outcomeOf(step, await exec(command));
    const at = new Date(now()).toISOString();
    if (result.outcome === "Done") {
      await record(folder, {
        step,
        outcome: "Done",
        status: result.status,
        at,
        by: operatorAccount(),
      });
      report(step + ": " + result.status);
      steps.push({ step, state: "Done", status: result.status });
      continue;
    }
    await record(folder, {
      step,
      outcome: result.outcome === "Wait" ? "Waiting" : "Stopped",
      code: result.code,
      at,
      by: operatorAccount(),
    });
    return Object.freeze({
      status: result.outcome === "Wait" ? "Waiting" : "Stopped",
      step,
      code: result.code,
      words: result.words,
      steps,
    });
  }
  if (dryRun) return Object.freeze({ status: "DryRun", steps });
  return Object.freeze({
    status: "Opened",
    storeReference: references.storeReference,
    words:
      "BOP 这边的步骤都做完了。接下来由 Owner 在产品里做：门店设置页按「发布我的门店设置」、建菜单、加桌码（见运行手册）。",
    steps,
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const options = parseMerchantOpeningArguments(process.argv.slice(2));
    const result =
      options.command === "plan" ? await planCommand(options) : await runCommand(options);
    process.stdout.write(JSON.stringify(result, null, 2) + "\n");
    if (result.status === "Stopped" || result.status === "Waiting") {
      process.stderr.write(
        `MERCHANT_OPENING_${result.status.toUpperCase()} (${result.code}): ${result.words}\n`,
      );
      process.exitCode = result.status === "Waiting" ? 2 : 1;
    }
  } catch (error) {
    if (error instanceof MerchantOpeningRefusal)
      process.stderr.write(`MERCHANT_OPENING_REFUSED (${error.code}): ${error.words}\n`);
    else process.stderr.write("MERCHANT_OPENING_FAILED (unexpected-error)\n");
    process.exitCode = 1;
  }
}
