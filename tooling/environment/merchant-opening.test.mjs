import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, expect, it, vi } from "vitest";
import {
  classifyFailure,
  MerchantOpeningRefusal,
  OPENING_STEPS,
  OUTAGE_CODES,
  outcomeOf,
  REFUSAL_CODES,
  refusalCodeOf,
  parseMerchantOpeningArguments,
  planCommand,
  readProgress,
  runCommand,
  stepCommand,
  uuidV7,
} from "./merchant-opening.mjs";
import { parseStoreOpenArguments } from "./pilot-internal-test-store-open.mjs";
import { parseCommand as parseStoreRoleCommand } from "./store-role-provisioning.mjs";
import { parseCommand as parseBrandRoleCommand } from "./brand-role-provisioning.mjs";
import { parseArguments as parseWorkflowArguments } from "./workflow-release-install.mjs";

const NOW = Date.parse("2026-12-10T12:00:00.000Z");
const APPROVER = "01a11726-3567-78f5-b840-057240c9b5bd";
const ENVIRONMENT = "01a11731-bad4-7326-9a7b-a1f3576bd0c0";
const DEMO_STAFF = "00000000-0000-7000-8000-000000000101";
/** A TEST merchant's Owner on the installation's staff file (a UUIDv7, not a synthetic one). */
const TEST_OWNER = "01a1a99d-6ae2-7b8d-9742-135020265099";
const trust = (purposeCode, keyReference) => ({
  profile: "StoreRoleProvisioningTrustV1",
  keys: [
    {
      keyReference,
      approvedByReference: APPROVER,
      environmentReference: ENVIRONMENT,
      purposeCode,
      notBefore: "2026-10-01T00:00:00.000Z",
      validUntil: "2027-10-01T00:00:00.000Z",
      publicKeySpki: "synthetic",
    },
  ],
  revokedApprovalEvidenceReferences: [],
});
const folders = [];
afterEach(async () => {
  for (const folder of folders.splice(0)) await rm(folder, { recursive: true, force: true });
});
/** An installation runtime and its two role folders, as on v15 (TEST-ONLY synthetic content). */
async function installation(environment, { testKeys = environment === "InternalTest" } = {}) {
  const base = await mkdtemp(join(tmpdir(), "merchant-opening-"));
  folders.push(base);
  const runtime = join(base, "pilot"),
    storeRoles = join(base, "store-roles"),
    brandRoles = join(base, "brand-roles");
  for (const folder of [runtime, storeRoles, brandRoles]) await mkdir(folder, { mode: 0o700 });
  const json = (file, value) => writeFile(file, JSON.stringify(value), { mode: 0o600 });
  await json(join(runtime, "installation.json"), {
    schemaVersion: 1,
    environment,
    database: "bop_rms_pilot_v15",
  });
  await json(join(runtime, "internal-test-merchant.json"), {
    actors: [
      { selector: "manager", actorReference: DEMO_STAFF },
      { selector: "owner-tea", actorReference: TEST_OWNER },
    ],
  });
  await json(join(runtime, "stores.json"), { schemaVersion: 1, stores: ["stores/tea"] });
  await json(
    join(storeRoles, "trust.json"),
    trust("STORE_ROLE_PROVISIONING", "01a11731-bad5-7c5b-a6f0-66b4faa1a0a7"),
  );
  await json(
    join(brandRoles, "trust.json"),
    trust("BRAND_ROLE_PROVISIONING", "01a11865-448f-7780-a842-9c1cefba631d"),
  );
  if (testKeys)
    for (const folder of [storeRoles, brandRoles])
      await writeFile(join(folder, "approver-test-only.pem"), "TEST-ONLY", { mode: 0o600 });
  return { runtime, storeRoles, brandRoles };
}
const planArgs = ({ runtime, storeRoles, brandRoles }, extra = [], names = {}) => [
  "plan",
  runtime,
  "--name",
  "noodle",
  "--database",
  "bop_rms_pilot_v15",
  "--migration-env",
  ".local/migrate-v14/migrate-v15.env",
  "--confirm-target",
  "InternalTest:bop_rms_pilot_v15",
  "--brand-code",
  "NOODLE",
  "--brand-name",
  names.brand ?? "Noodle House - not production",
  "--store-code",
  "MAIN",
  "--store-name",
  names.store ?? "Noodle House Main - not production",
  "--time-zone",
  "America/Toronto",
  "--locale",
  "en-CA",
  "--store-roles",
  storeRoles,
  "--brand-roles",
  brandRoles,
  "--reason",
  "TEST merchant opening",
  "--approved-by",
  "Owner",
  "--approval",
  "Coordinator 2026-12-10, TEST-ONLY",
  ...extra,
];
const plan = (args) =>
  planCommand(parseMerchantOpeningArguments(args), { now: () => NOW, generate: () => uuidV7(NOW) });
const refusal = async (work) => {
  try {
    await work();
  } catch (error) {
    if (error instanceof MerchantOpeningRefusal) return error;
    throw error;
  }
  throw new Error("expected a refusal");
};
const exists = (file) =>
  stat(file).then(
    () => true,
    () => false,
  );

it("DEC-MERCHANT-OPENING-COMMAND: a real merchant names its Owner, operator, approver and approval, or nothing is changed", async () => {
  const real = await installation("Pilot");
  const base = planArgs(real, [], {
    brand: "Noodle House",
    store: "Noodle House Main",
  });
  const missing = await refusal(() => plan(base));
  expect(missing.code).toBe("real-identity-missing");
  // Plain words, naming each missing person, and never offering a TEST stand-in.
  expect(missing.words).toContain("真实 Owner 的身份（--owner）");
  expect(missing.words).toContain("独立批准人（--approver）");
  expect(missing.words).toContain("不能用测试身份或测试批准代替");
  const owner = uuidV7(NOW),
    operator = uuidV7(NOW),
    evidence = uuidV7(NOW);
  const people = (who) => [
    "--owner",
    who.owner ?? owner,
    "--operator",
    who.operator ?? operator,
    "--approver",
    who.approver ?? APPROVER,
    "--approval-evidence",
    evidence,
  ];
  expect((await refusal(() => plan([...base, ...people({ owner: TEST_OWNER })]))).code).toBe(
    "identity-is-test",
  );
  expect(
    (
      await refusal(() =>
        plan([...base, ...people({ owner: "00000000-0000-7000-8000-000000000042" })]),
      )
    ).code,
  ).toBe("identity-is-test");
  expect((await refusal(() => plan([...base, ...people({ approver: operator })]))).code).toBe(
    "approver-not-independent",
  );
  expect((await refusal(() => plan([...base, ...people({ approver: uuidV7(NOW) })]))).code).toBe(
    "approver-not-trusted",
  );
  expect((await refusal(() => plan([...planArgs(real), ...people({})]))).code).toBe(
    "name-labelled-test",
  );
  // Everything given: checked, then refused until Cognito, B2 and Stripe exist.
  const gate = await refusal(() => plan([...base, ...people({})]));
  expect(gate.code).toBe("real-opening-waits-on-external-gates");
  expect(gate.words).toContain("Cognito");
  expect(await exists(join(real.runtime, "merchant-openings"))).toBe(false);
  // No TEST key may sit in a real merchant's role folder.
  const keyed = await installation("Pilot", { testKeys: true });
  expect(
    (
      await refusal(() =>
        plan([
          ...planArgs(keyed, [], { brand: "Noodle House", store: "Noodle House Main" }),
          ...people({}),
        ]),
      )
    ).code,
  ).toBe("test-key-present");
});

it("DEC-MERCHANT-OPENING-COMMAND: a TEST merchant's plan records its inputs once and refuses different ones", async () => {
  const test = await installation("InternalTest");
  expect(
    (
      await refusal(() =>
        plan(planArgs(test, [], { brand: "Noodle House", store: "Noodle House Main" })),
      )
    ).code,
  ).toBe("name-not-labelled-test");
  const planned = await plan(planArgs(test));
  expect(planned).toMatchObject({ status: "Planned", mode: "Test", name: "noodle" });
  expect(planned.steps.map((step) => step.step)).toEqual(OPENING_STEPS);
  const file = join(test.runtime, "merchant-openings", "noodle", "opening.json");
  expect((await stat(file)).mode & 0o777).toBe(0o600);
  const opening = JSON.parse(await readFile(file, "utf8"));
  // The TEST approver is the role trust files' one; the TEST people are generated.
  expect(opening).toMatchObject({ approverActorReference: APPROVER, mode: "Test" });
  expect(opening.ownerActorReference).not.toBe(opening.operatorActorReference);
  expect(await plan(planArgs(test))).toMatchObject({ status: "AlreadyPlanned" });
  expect(
    (await refusal(() => plan(planArgs(test, [], { brand: "Other - not production" })))).code,
  ).toBe("opening-differs");
  const taken = await refusal(() => plan(planArgs(test).map((v) => (v === "noodle" ? "tea" : v))));
  expect(taken.code).toBe("name-in-use");
  expect(
    (
      await refusal(() =>
        plan(
          planArgs(test, ["--approver", uuidV7(NOW)]).map((v) => (v === "noodle" ? "noodle-2" : v)),
        ),
      )
    ).code,
  ).toBe("approver-not-trusted");
});

it("DEC-MERCHANT-OPENING-COMMAND: every step's command is one its own tool accepts", async () => {
  const test = await installation("InternalTest");
  await plan(planArgs(test));
  const opening = JSON.parse(
    await readFile(join(test.runtime, "merchant-openings", "noodle", "opening.json"), "utf8"),
  );
  const { merchantOpeningReferences } = await import("../../apps/api/dist/merchant-opening.js");
  const references = merchantOpeningReferences(opening.operationReference);
  for (const step of OPENING_STEPS) {
    const { script, args } = stepCommand(step, {
      opening,
      runtime: test.runtime,
      references,
      now: NOW,
      generate: () => uuidV7(NOW),
    });
    if (script === "pilot-internal-test-store-open.mjs") {
      const parsed = parseStoreOpenArguments(args);
      expect(parsed.merchantOperation ?? parsed.operationReference).toBe(
        opening.operationReference,
      );
      if (step !== "merchant") expect(parsed.storeReference).toBe(references.storeReference);
      expect(parsed.dryRun).toBe(step === "setup-rehearsal");
    } else if (script === "store-role-provisioning.mjs") {
      const { get } = parseStoreRoleCommand(args);
      if (step.endsWith("prepare")) expect(get("--owner-actor")).toBe(opening.ownerActorReference);
    } else if (script === "brand-role-provisioning.mjs") {
      const { get } = parseBrandRoleCommand(args);
      if (step.endsWith("sign")) expect(get("--private-key")).toMatch(/approver-test-only\.pem$/u);
    } else {
      const parsed = parseWorkflowArguments(args);
      expect(parsed).toMatchObject({
        storeReference: references.storeReference,
        approvedByReference: APPROVER,
        runtimeEnvironment: "InternalTest",
      });
      expect(parsed.output.startsWith(join(test.runtime, "stores", "noodle"))).toBe(true);
    }
  }
});

it("DEC-MERCHANT-OPENING-COMMAND: an interrupted opening resumes where it stopped, its progress only appended", async () => {
  const test = await installation("InternalTest");
  await plan(planArgs(test));
  const folder = join(test.runtime, "merchant-openings", "noodle");
  const ran = [];
  let failAt = "directory",
    taxReady = false;
  const exec = vi.fn(async ({ script, args }) => {
    const step = script.startsWith("workflow")
      ? "workflow-" + args[args.indexOf("--workflow") + 1]
      : script === "pilot-internal-test-store-open.mjs"
        ? args.includes("--dry-run")
          ? "setup-rehearsal"
          : args[0]
        : (script.startsWith("store") ? "store-roles-" : "brand-roles-") + args[0];
    ran.push(step);
    if (step === failAt) return { code: 1, stdout: "", stderr: "connect ECONNREFUSED\n" };
    if (step === "tax" && !taxReady)
      return {
        code: 1,
        stdout: "",
        stderr:
          "PILOT_INTERNAL_TEST_STORE_OPEN_UNAVAILABLE (store-address-not-set-in-store-setup): …\n",
      };
    return { code: 0, stdout: JSON.stringify({ status: "Opened" }), stderr: "" };
  });
  const run = (dryRun = false) =>
    runCommand(
      parseMerchantOpeningArguments([
        "run",
        test.runtime,
        "--name",
        "noodle",
        ...(dryRun ? ["--dry-run"] : []),
      ]),
      { exec, now: () => NOW, generate: () => uuidV7(NOW), report: () => undefined },
    );
  // A rehearsal runs nothing and records nothing.
  const rehearsal = await run(true);
  expect(rehearsal.status).toBe("DryRun");
  expect(rehearsal.steps.every((step) => step.state === "WouldRun")).toBe(true);
  expect(exec).not.toHaveBeenCalled();
  expect(await exists(join(folder, "progress.jsonl"))).toBe(false);

  const stopped = await run();
  expect(stopped).toMatchObject({ status: "Stopped", step: "directory" });
  // A failure without a refusal reads as a failure, not as a refusal.
  expect(stopped.words).toContain("没有给出拒绝原因");
  const index = OPENING_STEPS.indexOf("directory");
  expect([...(await readProgress(folder)).keys()]).toEqual(OPENING_STEPS.slice(0, index));
  const before = await readFile(join(folder, "progress.jsonl"), "utf8");

  failAt = undefined;
  ran.length = 0;
  const waiting = await run();
  expect(waiting).toMatchObject({ status: "Waiting", step: "tax" });
  expect(waiting.words).toContain("保存我的资料");
  // Nothing finished is run again.
  expect(ran).toEqual(OPENING_STEPS.slice(index));
  const after = await readFile(join(folder, "progress.jsonl"), "utf8");
  expect(after.startsWith(before)).toBe(true);

  taxReady = true;
  ran.length = 0;
  const opened = await run();
  expect(opened.status).toBe("Opened");
  expect(ran).toEqual(["tax"]);
  expect((await readFile(join(folder, "progress.jsonl"), "utf8")).startsWith(after)).toBe(true);
  expect([...(await readProgress(folder)).keys()]).toEqual(OPENING_STEPS);
  // The progress names steps, statuses, codes and the operator account, nothing else.
  for (const line of (await readFile(join(folder, "progress.jsonl"), "utf8")).trim().split("\n"))
    expect(Object.keys(JSON.parse(line)).sort()).toEqual(
      expect.arrayContaining(["at", "by", "outcome", "step"]),
    );
  expect(await run()).toMatchObject({ status: "Opened" });
  expect(ran).toEqual(["tax"]);
});

it("DEC-MERCHANT-OPENING-COMMAND: run refuses without a plan, and finds its own earlier result", async () => {
  const test = await installation("InternalTest");
  const run = () =>
    runCommand(parseMerchantOpeningArguments(["run", test.runtime, "--name", "noodle"]), {
      exec: async () => ({ code: 0, stdout: "{}", stderr: "" }),
      report: () => undefined,
    });
  expect((await refusal(run)).code).toBe("not-planned");
  expect(
    outcomeOf("setup", {
      code: 1,
      stdout: "",
      stderr: "PILOT_INTERNAL_TEST_STORE_OPEN_UNAVAILABLE (store-already-set-up): …",
    }),
  ).toEqual({ outcome: "Done", status: "AlreadySetUp" });
  expect(
    outcomeOf("workflow-OrderFulfillmentPickup", {
      code: 1,
      stdout: "",
      stderr: "WORKFLOW_RELEASE_BINDING_CONFLICT\n",
    }),
  ).toMatchObject({ outcome: "Stop", code: "WORKFLOW_RELEASE_BINDING_CONFLICT" });
  expect(() => parseMerchantOpeningArguments(["run", test.runtime, "--name", "../x"])).toThrow(
    MerchantOpeningRefusal,
  );
});

it("DEC-MERCHANT-OPENING-COMMAND: a database, network or container failure never reads as a refusal", () => {
  const FAILURE = "没有给出拒绝原因";
  // What the role and Workflow tools print when node pg cannot reach the database, or PostgreSQL
  // ends the session, or the tool fails without a code.
  for (const stderr of [
    "ECONNREFUSED\n",
    "ETIMEDOUT\n",
    "ECONNRESET\n",
    "ENOTFOUND\n",
    "57P01\n",
    "FAILED\n",
    "",
  ])
    for (const step of [
      "store-roles-apply",
      "brand-roles-apply",
      "workflow-OrderFulfillmentPickup",
    ])
      expect(outcomeOf(step, { code: 1, stdout: "", stderr }), stderr).toMatchObject({
        outcome: "Stop",
        words: expect.stringContaining(FAILURE),
      });
  for (const step of ["merchant", "setup", "stock-site", "directory", "tax"])
    expect(
      outcomeOf(step, {
        code: 1,
        stdout: "",
        stderr: "PILOT_INTERNAL_TEST_STORE_OPEN_UNAVAILABLE (unexpected-error): …\n",
      }),
    ).toMatchObject({ outcome: "Stop", words: expect.stringContaining(FAILURE) });
  expect(outcomeOf("store-roles-apply", { code: 1, stdout: "", stderr: "ETIMEDOUT\n" }).code).toBe(
    "ETIMEDOUT",
  );
  // The tools' own refusals still read as refusals.
  for (const [step, stderr, code] of [
    [
      "store-roles-apply",
      "STORE_ROLE_PROVISIONING_APPROVAL_UNAVAILABLE\n",
      "STORE_ROLE_PROVISIONING_APPROVAL_UNAVAILABLE",
    ],
    ["brand-roles-apply", "BRAND_ROLE_PROVISIONING_TARGET_NOT_CONFIRMED\n", undefined],
    ["store-roles-apply", "ROLE_ASSIGNMENT_NOT_PENDING\n", undefined],
    ["workflow-OrderFulfillmentDineIn", "WORKFLOW_RELEASE_BINDING_CONFLICT Rule\n", undefined],
    [
      "stock-site",
      "PILOT_INTERNAL_TEST_STORE_OPEN_UNAVAILABLE (database-mismatch): …\n",
      undefined,
    ],
  ]) {
    const outcome = outcomeOf(step, { code: 1, stdout: "", stderr });
    expect(outcome.words, stderr).toContain("这一步被拒绝");
    if (code !== undefined) expect(outcome.code).toBe(code);
  }
});

it("DEC-MERCHANT-OPENING-COMMAND: plan labels a TEST merchant exactly as its merchant step checks it", async () => {
  const test = await installation("InternalTest");
  // pilot-internal-test-store-open.mjs checks /not production/u: "Not Production" stops there.
  expect(
    (
      await refusal(() =>
        plan(
          planArgs(test, [], {
            brand: "Noodle House - Not Production",
            store: "Noodle House Main - Not Production",
          }),
        ),
      )
    ).code,
  ).toBe("name-not-labelled-test");
  expect(await exists(join(test.runtime, "merchant-openings", "noodle"))).toBe(false);
  // A real merchant's name may not carry the label in any case.
  const real = await installation("Pilot");
  expect(
    (await refusal(() => plan(planArgs(real, [], { brand: "Noodle - NOT PRODUCTION" })))).code,
  ).not.toBe("name-not-labelled-test");
});

it("DEC-MERCHANT-OPENING-COMMAND: a progress line torn by a crash does not stop the opening", async () => {
  const test = await installation("InternalTest");
  await plan(planArgs(test));
  const folder = join(test.runtime, "merchant-openings", "noodle");
  const file = join(folder, "progress.jsonl");
  const done = (step) =>
    JSON.stringify({ step, outcome: "Done", status: "Done", at: "x", by: "y" }) + "\n";
  // The append of the second step stopped half way.
  await writeFile(file, done("merchant") + '{"step":"store-roles-prepare","outc', { mode: 0o600 });
  expect([...(await readProgress(folder)).keys()]).toEqual(["merchant"]);
  const ran = [];
  const result = await runCommand(
    parseMerchantOpeningArguments(["run", test.runtime, "--name", "noodle"]),
    {
      exec: async ({ args }) => {
        ran.push(args[0]);
        return ran.length === 1
          ? { code: 0, stdout: "{}", stderr: "" }
          : { code: 1, stdout: "", stderr: "ECONNREFUSED\n" };
      },
      now: () => NOW,
      generate: () => uuidV7(NOW),
      report: () => undefined,
    },
  );
  expect(result).toMatchObject({ status: "Stopped", step: "store-roles-sign" });
  // The torn step ran again; the torn text stays (append-only) and every new entry is whole.
  expect([...(await readProgress(folder)).keys()]).toEqual(["merchant", "store-roles-prepare"]);
  const text = await readFile(file, "utf8");
  expect(text.startsWith(done("merchant") + '{"step":"store-roles-prepare","outc\n')).toBe(true);
});

const REFUSED = "这一步被拒绝";
const FAILED = "没有给出拒绝原因";
const failure = (step, stderr) => outcomeOf(step, { code: 1, stdout: "", stderr });
const storeOpenLine = (reason) =>
  "PILOT_INTERNAL_TEST_STORE_OPEN_UNAVAILABLE (" + reason + "): InternalTest only; …\n";

it("DEC-MERCHANT-OPENING-COMMAND: the store-open tool's own refusals stay refusals, its database failures are outages", () => {
  // A reason the merchant step prints when another opening already took the Brand code.
  expect(failure("merchant", storeOpenLine("merchant-codetaken"))).toMatchObject({
    outcome: "Stop",
    code: "merchant-codetaken",
    words: expect.stringContaining(REFUSED),
  });
  expect(refusalCodeOf("stock-site", storeOpenLine("store-has-other-stock-sites"))).toBe(
    "store-has-other-stock-sites",
  );
  // The setup/stock-site/tax catch-all for a PostgreSQL error, and a database that cannot be reached.
  for (const reason of ["database-check-failed", "database-unreachable"])
    for (const step of ["setup", "stock-site", "tax"])
      expect(failure(step, storeOpenLine(reason)), step + " " + reason).toMatchObject({
        outcome: "Stop",
        code: reason,
        words: expect.stringContaining(FAILED),
      });
});

it("DEC-MERCHANT-OPENING-COMMAND: Store role refusals from the permission and tenant Domains stay refusals", () => {
  for (const code of ["PERMISSION_CATALOG_VERSION_CONFLICT", "TENANT_CONTEXT_STORE_DENIED"])
    expect(failure("store-roles-apply", code + "\n"), code).toMatchObject({
      outcome: "Stop",
      code,
      words: expect.stringContaining(REFUSED),
    });
  // The tool's plain refusal of an input, printed without a code.
  expect(classifyFailure("store-roles-sign", "the approver must not be the operator\n")).toEqual({
    kind: "refusal",
    code: "input-refused",
  });
  for (const code of ["ECONNREFUSED", "57P01", "53300", "AUDIT_PERSISTENCE_FAILED"])
    expect(failure("store-roles-apply", code + "\n"), code).toMatchObject({
      outcome: "Stop",
      code,
      words: expect.stringContaining(FAILED),
    });
  expect(classifyFailure("store-roles-apply", "Connection terminated unexpectedly\n")).toEqual({
    kind: "outage",
    code: "step-failed",
  });
});

it("DEC-MERCHANT-OPENING-COMMAND: Brand role refusals from the permission and tenant Domains stay refusals", () => {
  for (const code of ["ROLE_ADMIN_VERSION_CONFLICT", "TENANT_CONTEXT_BRAND_DENIED"])
    expect(failure("brand-roles-apply", code + "\n"), code).toMatchObject({
      outcome: "Stop",
      code,
      words: expect.stringContaining(REFUSED),
    });
  for (const code of ["ETIMEDOUT", "08006", "COMMIT_OUTCOME_UNKNOWN"])
    expect(failure("brand-roles-apply", code + "\n"), code).toMatchObject({
      outcome: "Stop",
      code,
      words: expect.stringContaining(FAILED),
    });
});

it("DEC-MERCHANT-OPENING-COMMAND: a Workflow rule's refusal stays a refusal, a failed dependency is an outage", () => {
  // workflow-release-install.mjs failureLine: code, rule, then what failed for a Dependency.
  expect(
    failure(
      "workflow-OrderFulfillmentPickup",
      "WORKFLOW_DEFINITION_UNAVAILABLE FamilyAlreadyExists\n",
    ),
  ).toMatchObject({
    outcome: "Stop",
    code: "WORKFLOW_DEFINITION_UNAVAILABLE FamilyAlreadyExists",
    words: expect.stringContaining(REFUSED),
  });
  expect(failure("workflow-OrderFulfillmentDineIn", "PUBLISHING_RELEASE_DENIED\n")).toMatchObject({
    outcome: "Stop",
    code: "PUBLISHING_RELEASE_DENIED",
    words: expect.stringContaining(REFUSED),
  });
  expect(
    failure(
      "workflow-OrderFulfillmentPickup",
      "WORKFLOW_DEFINITION_UNAVAILABLE Dependency 57P01\n",
    ),
  ).toMatchObject({
    outcome: "Stop",
    code: "WORKFLOW_DEFINITION_UNAVAILABLE Dependency 57P01",
    words: expect.stringContaining(FAILED),
  });
  expect(classifyFailure("workflow-OrderFulfillmentPickup", "PUBLISHING_COMMIT_FAILED\n")).toEqual({
    kind: "outage",
    code: "PUBLISHING_COMMIT_FAILED",
  });
});

const REPOSITORY = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const source = (file) => readFile(join(REPOSITORY, file), "utf8");
const all = (pattern, text) => [...text.matchAll(pattern)].map((match) => match[1]);
/** The codes a source can throw: literal Error codes, error classes' code unions and code arrays. */
function thrownCodes(text) {
  const codes = all(/new \w*Error\("([A-Z][A-Z0-9_]+)"/gu, text);
  codes.push(...all(/readonly code = "([A-Z][A-Z0-9_]+)"/gu, text));
  for (const block of all(/class \w+Error extends Error \{([\s\S]*?)super\(/gu, text))
    codes.push(...all(/"([A-Z][A-Z0-9_]+)"/gu, block));
  for (const block of all(/\w+ErrorCodes = \[([\s\S]*?)\]/gu, text))
    codes.push(...all(/"([A-Z][A-Z0-9_]+)"/gu, block));
  return codes;
}
/** The fixed reasons a store-open source can print (a prefix such as "merchant-" is completed below). */
function storeOpenReasons(text) {
  const reasons = all(/(?:unavailable|refuse|fail)\(\s*"([a-z][a-z0-9-]*[a-z0-9])"/gu, text);
  for (const block of all(/Reasons = Object\.freeze\(\{([\s\S]*?)\}\)/gu, text))
    reasons.push(...all(/:\s*"([a-z][a-z0-9-]+)"/gu, block));
  return reasons;
}

it("DEC-MERCHANT-OPENING-COMMAND: every code a child tool's sources throw is listed as a refusal or an outage", async () => {
  const listed = (tool) => new Set([...REFUSAL_CODES[tool], ...OUTAGE_CODES[tool]]);
  const missing = [];
  const check = (tool, codes) => {
    for (const code of new Set(codes)) if (!listed(tool).has(code)) missing.push(tool + " " + code);
  };
  const storeOpen = [];
  for (const file of [
    "pilot-internal-test-store-open",
    "pilot-internal-test-store-setup",
    "pilot-internal-test-stock-site",
    "pilot-internal-test-store-tax",
    "pilot-internal-test-renew-database",
    "pilot-internal-test-store-directory",
  ])
    storeOpen.push(...storeOpenReasons(await source("tooling/environment/" + file + ".mjs")));
  const opening = await source("apps/api/src/merchant-opening.ts");
  const merchantCodes = /readonly code: ((?:\s*\|?\s*"[A-Za-z]+")+)/u.exec(opening)[1];
  storeOpen.push(
    ...all(/"([A-Za-z]+)"/gu, merchantCodes).map((code) => "merchant-" + code.toLowerCase()),
  );
  expect(storeOpen.length).toBeGreaterThan(50);
  check("pilot-internal-test-store-open.mjs", storeOpen);
  const domain = [
    "packages/bop/permission/src/contracts/store-role-provisioning.ts",
    "packages/bop/permission/src/contracts/brand-role-provisioning.ts",
    "packages/bop/permission/src/contracts/role-assignment-approval.ts",
    "packages/bop/permission/src/infrastructure/persistence/store-role-provisioning-store.ts",
    "packages/bop/permission/src/infrastructure/persistence/brand-role-provisioning-store.ts",
    "packages/bop/permission/src/infrastructure/persistence/role-assignment-store.ts",
    "packages/bop/tenant/src/domain/brand-store.ts",
    "packages/bop/audit/src/infrastructure/persistence/append-audit-record.ts",
    "packages/database/src/config.ts",
  ];
  for (const tool of ["store-role-provisioning.mjs", "brand-role-provisioning.mjs"]) {
    const codes = thrownCodes(await source("tooling/environment/" + tool));
    for (const file of domain) codes.push(...thrownCodes(await source(file)));
    check(tool, codes);
  }
  const workflow = thrownCodes(await source("tooling/environment/workflow-release-install.mjs"));
  for (const file of [
    "packages/bop/workflow/src/domain/workflow-definition.ts",
    "packages/bop/publishing/src/contracts/publishing.ts",
    "packages/bop/publishing/src/application/publishing-service.ts",
    "packages/bop/tenant/src/domain/brand-store.ts",
    "packages/bop/audit/src/infrastructure/persistence/append-audit-record.ts",
    "packages/database/src/config.ts",
  ])
    workflow.push(...thrownCodes(await source(file)));
  expect(workflow).toContain("WORKFLOW_DEFINITION_UNAVAILABLE");
  check("workflow-release-install.mjs", workflow);
  expect(missing).toEqual([]);
  // Every Workflow rule but Dependency is a rule's refusal.
  const rules = all(
    /\|\s*"([A-Za-z]+)"/gu,
    /type WorkflowDefinitionRule =([\s\S]*?);/u.exec(
      await source("packages/bop/workflow/src/domain/workflow-definition.ts"),
    )[1],
  );
  expect(rules).toContain("FamilyAlreadyExists");
  for (const rule of rules)
    expect(
      classifyFailure("workflow-OrderFulfillmentPickup", "WORKFLOW_DEFINITION_UNAVAILABLE " + rule)
        .kind,
      rule,
    ).toBe(rule === "Dependency" ? "outage" : "refusal");
});
