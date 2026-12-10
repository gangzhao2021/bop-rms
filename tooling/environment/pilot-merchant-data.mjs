import { Buffer } from "node:buffer";
import { createHash, randomBytes } from "node:crypto";
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import fs from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import process from "node:process";
import { Readable } from "node:stream";
import console from "node:console";
import { fileURLToPath, pathToFileURL, URL } from "node:url";
import { encryptStream, readOffsiteKey } from "./pilot-ops-backup.mjs";
import { loadPilotOpsConfig } from "./pilot-ops-config.mjs";
import { tarHeader } from "./pilot-runtime-archive.mjs";
import { uuidV7 } from "./permission-catalog-install.mjs";

/**
 * WP-2423 item 13 ② (DEC-MERCHANT-DATA-EXPORT-RETIRE, coordinator decision 2026-12-10): BOP's
 * operator command to export everything that belongs to one merchant (one Brand and all its
 * Stores) and to retire that merchant when it leaves BOP.
 *
 *   node --import ./tooling/environment/register-workspace-typescript.mjs \
 *     tooling/environment/pilot-merchant-data.mjs export <runtime> --store stores/<name> \
 *     --database <db> --migration-env <file> --operator "<who>" --reason "<why>" --out <folder>
 *
 *   … retire <runtime> --store stores/<name> --database <db> --migration-env <file> \
 *     --operator "<who>" --reason "<why>" --export-manifest <manifest.json> [--apply --confirm <BRAND CODE>]
 *
 * Isolation is the database's: each command creates (or re-restricts) its own NOLOGIN NOBYPASSRLS
 * role and works only as that role inside the transaction, with only this merchant's Tenant, Brand
 * and Store scope set, so row security never lets it read or change another merchant. The export
 * role holds SELECT only (plus the audit append); the retire role only the columns it writes.
 *
 * `retire` is a dry run unless `--apply` and the Brand's code in `--confirm` are both given: the
 * whole change is made and rolled back, and the counts printed. Nothing is ever deleted from
 * orders, payments, refunds, receipts, settlements or audit; retirement removes personal data and
 * archives the Brand and its Stores (terminal). Output never contains personal data or secrets.
 */
const require = createRequire(new URL("../../packages/database/package.json", import.meta.url));
const pg = require("pg");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

/** The operator command itself, as the audit and evidence rows name it (a synthetic Service). */
export const MERCHANT_DATA_OPERATOR_ACTOR = "01902423-0000-7000-8000-0000000013d2";
/** After a pause, the merchant keeps one full day to finish its open orders, refunds and day end. */
export const RETIRE_AFTER_PAUSE_MS = 24 * 60 * 60_000;
const IDENTIFIER = /^[a-z_][a-z0-9_]{0,62}$/u;
const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const ROUTINE = /^[a-z_][a-z0-9_]*\.[a-z_][a-z0-9_]*\([a-z0-9_ ,.[\]]*\)$/u;
/** The relative runtime path ops.json needs (`.local/pilot-v15`), as pilot-ops-config reads it. */
const RUNTIME_PATH = /^\.local\/[a-z0-9][a-z0-9_-]{0,63}$/u;
const SYSTEM_SCHEMAS = ["pg_catalog", "information_schema", "pg_toast", "public"];

/** A plain refusal (the operator does something first) or an outage (nothing changed; retry). */
export class MerchantDataError extends Error {
  constructor(kind, reason, message, details = {}) {
    super(message);
    this.name = "MerchantDataError";
    this.kind = kind;
    this.reason = reason;
    Object.assign(this, details);
  }
}
const refuse = (reason, message, details) => {
  throw new MerchantDataError("Refused", reason, message, details);
};
const outage = (reason, message, details) => {
  throw new MerchantDataError("Unavailable", reason, message, details);
};
const quoteIdentifier = (value) =>
  IDENTIFIER.test(value) ? '"' + value + '"' : outage("identifier-invalid", "内部名称无效。");

export function merchantExportRoleName(database) {
  return quoteIdentifier(database + "_merchant_export").slice(1, -1);
}
export function merchantRetireRoleName(database) {
  return quoteIdentifier(database + "_merchant_retire").slice(1, -1);
}

/**
 * The last day financial and tax records of a merchant that left at `at` are kept: 31 December of
 * the seventh year after (Income Tax Act s.230(4), Excise Tax Act s.286: six years after the end
 * of the last tax year they relate to, which ends at the latest in the year after leaving).
 */
export function merchantRecordsRetainedUntil(at) {
  const year = new Date(at).getUTCFullYear();
  if (!Number.isSafeInteger(year)) return outage("clock-invalid", "时间无效。");
  return `${year + 7}-12-31`;
}

// ------------------------------------------------------------------ arguments

const COMMON = {
  "--store": "store",
  "--database": "database",
  "--migration-env": "envFile",
  "--operator": "operator",
  "--reason": "reason",
};
export function parseMerchantDataArguments(args) {
  const [command, directory, ...rest] = args;
  const usage =
    "用法：export|retire <运行目录> --store stores/<名称> --database <库名> --migration-env <文件> --operator <谁> --reason <为什么> …";
  if (!["export", "retire"].includes(command) || typeof directory !== "string")
    refuse("arguments-invalid", usage);
  const known = { ...COMMON };
  if (command === "export") known["--out"] = "out";
  else {
    known["--export-manifest"] = "exportManifest";
    known["--confirm"] = "confirm";
  }
  const options = { command, directory, apply: false };
  for (let i = 0; i < rest.length; i++) {
    if (command === "retire" && rest[i] === "--apply") {
      if (options.apply) refuse("arguments-invalid", usage);
      options.apply = true;
      continue;
    }
    const name = known[rest[i]];
    if (!name || typeof rest[i + 1] !== "string" || Object.hasOwn(options, name))
      refuse("arguments-invalid", usage);
    options[name] = rest[i + 1];
    i++;
  }
  for (const name of Object.values(COMMON))
    if (typeof options[name] !== "string" || options[name].trim() === "")
      refuse("arguments-invalid", usage);
  if (command === "export" && !options.out)
    refuse("arguments-invalid", "导出要给出 --out <文件夹>。");
  if (command === "retire" && !options.exportManifest)
    refuse(
      "export-missing",
      "退出前要先导出这个商家的数据，并用 --export-manifest 给出那次导出的 manifest.json。",
    );
  if (command === "retire" && options.apply && !options.confirm)
    refuse("confirm-missing", "真正退出要同时给出 --apply 和 --confirm <品牌代码>。");
  if (command === "retire" && !options.apply && options.confirm !== undefined)
    refuse("arguments-invalid", "--confirm 只和 --apply 一起用。");
  if (!/^(?:\.|stores\/[a-z0-9][a-z0-9-]{0,62})$/u.test(options.store))
    refuse("arguments-invalid", "--store 要写 stores/<名称>（安装目录里的门店目录）。");
  for (const name of ["operator", "reason"]) {
    options[name] = options[name].trim();
    if (options[name].length > 200 || /[\p{Cc}]/u.test(options[name]))
      refuse("arguments-invalid", "--operator 和 --reason 最多 200 个字，不含控制字符。");
  }
  return Object.freeze(options);
}

/**
 * The merchant the store directory names (its Tenant, Brand and Store from its own runtime
 * record, never from the operator), refusing the installation's own merchant.
 */
export async function readMerchantOfStoreDirectory(runtimeDirectory, storeDirectory, database) {
  const json = async (directory, file) => {
    try {
      return JSON.parse(await fs.readFile(path.join(directory, file), "utf8"));
    } catch {
      return refuse("store-not-found", `在 ${storeDirectory} 找不到门店的运行记录（${file}）。`);
    }
  };
  const installation = await json(runtimeDirectory, "installation.json");
  if (installation.database !== database)
    refuse("database-mismatch", "--database 和这个安装使用的数据库不一致，什么都没有做。");
  const own = (await json(runtimeDirectory, "internal-test-profile.json")).binding ?? {};
  const profile =
    (await json(path.join(runtimeDirectory, storeDirectory), "internal-test-profile.json"))
      .binding ?? {};
  for (const key of ["tenantReference", "brandReference", "storeReference"])
    if (!UUID_V7.test(profile[key] ?? "")) refuse("store-not-found", "门店的运行记录不完整。");
  if (storeDirectory === "." || profile.brandReference === own.brandReference)
    refuse(
      "installation-merchant",
      "这是本安装自己的商家，不能单独退出或按商家导出；整套安装停用另按运行手册处理。",
    );
  return Object.freeze({
    tenantReference: profile.tenantReference,
    brandReference: profile.brandReference,
  });
}

// ------------------------------------------------------------------ roles

async function policyRoutines(client, tables) {
  const { rows } = await client.query(
    `SELECT DISTINCT p.oid::regprocedure::text AS routine
     FROM pg_policy pol
     JOIN pg_depend d ON d.classid='pg_policy'::regclass AND d.objid=pol.oid AND d.refclassid='pg_proc'::regclass
     JOIN pg_proc p ON p.oid=d.refobjid
     WHERE pol.polrelid = ANY($1::regclass[]) ORDER BY 1`,
    [tables],
  );
  return rows.map((row) => String(row.routine)).filter((routine) => ROUTINE.test(routine));
}

/**
 * Every table that belongs to merchants: row security forced and a Brand or Store column. Columns
 * of type bytea are withheld (hashes, salts, encrypted values: security material, never exported).
 */
export async function readMerchantTables(client) {
  const { rows } = await client.query(
    `SELECT n.nspname AS schema, c.relname AS name,
       array_agg(a.attname::text ORDER BY a.attnum) FILTER (WHERE COALESCE(NULLIF(t.typbasetype,0),t.oid) NOT IN ('bytea'::regtype,'bytea[]'::regtype)) AS columns,
       COALESCE(array_agg(a.attname::text ORDER BY a.attnum) FILTER (WHERE COALESCE(NULLIF(t.typbasetype,0),t.oid) IN ('bytea'::regtype,'bytea[]'::regtype)),'{}') AS withheld,
       bool_or(a.attname='brand_id') AS brand, bool_or(a.attname='store_id') AS store,
       COALESCE((SELECT array_agg(k.attname::text ORDER BY array_position(i.indkey::int2[],k.attnum))
         FROM pg_index i JOIN pg_attribute k ON k.attrelid=i.indrelid AND k.attnum=ANY(i.indkey)
         WHERE i.indrelid=c.oid AND i.indisprimary),'{}') AS key
     FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
     JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped
     JOIN pg_type t ON t.oid=a.atttypid
     WHERE c.relkind IN ('r','p') AND NOT c.relispartition AND c.relrowsecurity AND c.relforcerowsecurity
       AND n.nspname <> ALL($1::text[])
     GROUP BY n.nspname,c.relname,c.oid
     HAVING bool_or(a.attname='brand_id') OR bool_or(a.attname='store_id')
     ORDER BY 1,2`,
    [SYSTEM_SCHEMAS],
  );
  return rows.map((row) => {
    if (![row.schema, row.name].every((value) => IDENTIFIER.test(value)))
      outage("catalog-invalid", "数据库目录里有无法识别的表名。");
    for (const column of [...row.columns, ...row.withheld, ...row.key])
      if (!IDENTIFIER.test(column)) outage("catalog-invalid", "数据库目录里有无法识别的列名。");
    return Object.freeze({
      schema: row.schema,
      name: row.name,
      columns: Object.freeze([...row.columns]),
      withheld: Object.freeze([...row.withheld]),
      brand: row.brand === true,
      store: row.store === true,
      key: Object.freeze([...row.key]),
    });
  });
}

function restrictRole(role) {
  const quoted = quoteIdentifier(role);
  return [
    `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='${role}') THEN CREATE ROLE ${quoted} NOLOGIN NOSUPERUSER NOBYPASSRLS NOINHERIT NOCREATEDB NOCREATEROLE; END IF; END $$`,
    `ALTER ROLE ${quoted} NOLOGIN NOSUPERUSER NOBYPASSRLS NOINHERIT NOCREATEDB NOCREATEROLE`,
  ];
}
// Every reference column is the uuid_v7 domain, whose check calls this function.
const referenceType = (quoted) => [
  `GRANT USAGE ON TYPE platform_helpers.uuid_v7 TO ${quoted}`,
  `GRANT EXECUTE ON FUNCTION platform_helpers.is_uuid_v7(uuid) TO ${quoted}`,
];
const qualified = (table) => quoteIdentifier(table.schema) + "." + quoteIdentifier(table.name);

/** SELECT on every merchant table, the policies' helper functions, and the audit append. */
export async function renderMerchantExportRoleSql(client, role, tables) {
  const quoted = quoteIdentifier(role);
  const routines = await policyRoutines(
    client,
    tables.map((table) => table.schema + "." + table.name),
  );
  const schemas = [
    ...new Set([
      ...tables.map((table) => table.schema),
      ...routines.map((routine) => routine.split(".")[0]),
      "platform_audit",
      "platform_helpers",
    ]),
  ].sort();
  const statements = restrictRole(role);
  // A role left from an earlier run may hold broader grants: reset first.
  for (const schema of schemas)
    statements.push(`REVOKE ALL ON ALL TABLES IN SCHEMA ${quoteIdentifier(schema)} FROM ${quoted}`);
  for (const schema of schemas)
    statements.push(`GRANT USAGE ON SCHEMA ${quoteIdentifier(schema)} TO ${quoted}`);
  statements.push(...referenceType(quoted));
  for (const routine of routines)
    statements.push(`GRANT EXECUTE ON FUNCTION ${routine} TO ${quoted}`);
  for (const table of tables)
    statements.push(`GRANT SELECT ON TABLE ${qualified(table)} TO ${quoted}`);
  statements.push(
    `GRANT SELECT,INSERT ON TABLE platform_audit.audit_record TO ${quoted}`,
    `GRANT SELECT,INSERT ON TABLE platform_audit.audit_chain_head TO ${quoted}`,
    `GRANT UPDATE (next_sequence,last_record_hash) ON TABLE platform_audit.audit_chain_head TO ${quoted}`,
  );
  return statements;
}

/**
 * Least privilege of the retire role: what each owner's retirement function reads and writes.
 * Append-only history is SELECT (and INSERT for new evidence and ledger rows) only; an UPDATE is
 * granted only on the columns written. The session table without row security is reached only
 * through the Store's own tablet sessions (row security on that join table).
 */
export const merchantRetireGrants = Object.freeze([
  ["bop_tenant.brand", "SELECT"],
  ["bop_tenant.brand", "UPDATE", ["lifecycle", "version", "updated_at"]],
  ["bop_tenant.store", "SELECT"],
  ["bop_tenant.store", "UPDATE", ["lifecycle", "version", "updated_at"]],
  ["bop_tenant.store_reference_projection", "SELECT"],
  ["bop_tenant.brand_guest_intake", "SELECT"],
  ["bop_membership.membership", "SELECT"],
  [
    "bop_membership.membership",
    "UPDATE",
    ["lifecycle", "effective_until", "version", "updated_at"],
  ],
  ["bop_membership.store_assignment", "SELECT"],
  [
    "bop_membership.store_assignment",
    "UPDATE",
    ["lifecycle", "effective_until", "version", "updated_at"],
  ],
  ["bop_membership.member_profile_version", "SELECT"],
  ["bop_membership.member_profile_version", "UPDATE", ["display_name"]],
  ["bop_membership.member_profile_erasure", "SELECT,INSERT"],
  [
    "bop_identity.authentication_session",
    "SELECT",
    ["session_id", "actor_id", "status", "created_at", "version"],
  ],
  // Batch 81: which merchant a staff member's own sign-in is bound to (each read in its own
  // session scope, row security on both).
  ["bop_identity.browser_session_selection", "SELECT"],
  ["bop_identity.browser_brand_session_selection", "SELECT"],
  [
    "bop_identity.authentication_session",
    "UPDATE",
    ["status", "revocation_reason", "revoked_at", "version"],
  ],
  ["bop_identity.staff_pin_session", "SELECT"],
  ["bop_identity.store_sign_in_device", "SELECT"],
  [
    "bop_identity.store_sign_in_device",
    "UPDATE",
    ["status", "version", "revoked_by_actor_id", "revoked_at"],
  ],
  ["bop_identity.staff_pin_credential", "SELECT"],
  [
    "bop_identity.staff_pin_credential",
    "UPDATE",
    [
      "credential_version",
      "status",
      "kdf_algorithm",
      "kdf_memory_kib",
      "kdf_passes",
      "kdf_parallelism",
      "pepper_version",
      "pin_salt",
      "pin_hash",
      "changed_by_actor_id",
      "changed_at",
    ],
  ],
  ["bop_identity.store_staff_invitation", "SELECT"],
  [
    "bop_identity.store_staff_invitation",
    "UPDATE",
    ["status", "revoked_at", "revoked_by_actor_id", "version", "updated_at"],
  ],
  ["bop_identity.guest_session", "SELECT"],
  [
    "bop_identity.guest_session",
    "UPDATE",
    ["status", "revocation_reason", "revoked_at", "version"],
  ],
  ["rms_ordering.checkout_details_record", "SELECT"],
  ["rms_ordering.checkout_details_record", "UPDATE", ["snapshot_json"]],
  ["rms_ordering.checkout_contact_redaction", "SELECT,INSERT"],
  ["rms_dining.dining_session", "SELECT"],
  // Batch 81: read only, before leaving: pickups not handed over, paid rounds never accepted.
  ["rms_ordering.order_header", "SELECT"],
  ["rms_ordering.order_batch", "SELECT"],
  ["rms_ordering.order_acceptance_record", "SELECT"],
  ["rms_ordering.order_termination_record", "SELECT"],
  ["rms_ordering.order_fulfillment_completion_record", "SELECT"],
  ["rms_ordering.order_closure_version", "SELECT"],
  ["rms_ordering.order_staff_cancellation", "SELECT"],
  ["rms_ordering.order_payment_acceptance_wait", "SELECT"],
  ["rms_ordering.order_payment_disposition_record", "SELECT"],
  ["rms_fulfillment.fulfillment", "SELECT"],
  ["rms_fulfillment.pickup_not_collected_record", "SELECT"],
  // Batch 81: read only, before leaving: refunds still in progress.
  ["rms_payment.ordinary_refund_request", "SELECT"],
  ["rms_payment.ordinary_refund_decline", "SELECT"],
  ["rms_payment.ordinary_refund_operation", "SELECT"],
  ["rms_payment.ordinary_refund_observation", "SELECT"],
  ["rms_payment.card_machine_refund", "SELECT"],
  ["rms_payment.dining_table_online_refund", "SELECT"],
  ["rms_payment.dining_table_online_refund_outcome", "SELECT"],
  ["rms_payment.unmatched_capture_refund_approval", "SELECT"],
  ["rms_payment.unmatched_capture_refund_outcome", "SELECT"],
  ["rms_payment.card_machine_payment", "SELECT"],
  ["rms_payment.payment_compensation_case_history", "SELECT"],
  ["rms_payment.payment_compensation_refund", "SELECT"],
  ["rms_loyalty.loyalty_account", "SELECT"],
  [
    "rms_loyalty.loyalty_account",
    "UPDATE",
    [
      "status",
      "available_points",
      "points_debt",
      "lifetime_earned_points",
      "aggregate_version",
      "updated_at",
      "last_activity_at",
    ],
  ],
  ["rms_loyalty.loyalty_rule_version", "SELECT"],
  ["rms_loyalty.loyalty_marketing_consent", "SELECT"],
  ["rms_loyalty.loyalty_points_transaction", "SELECT,INSERT"],
  ["rms_loyalty.loyalty_member_contact", "SELECT,DELETE"],
  ["rms_loyalty.loyalty_member_session", "SELECT,DELETE"],
  ["rms_loyalty.loyalty_phone_challenge", "SELECT,DELETE"],
  ["platform_audit.audit_record", "SELECT,INSERT"],
  ["platform_audit.audit_chain_head", "SELECT,INSERT"],
  ["platform_audit.audit_chain_head", "UPDATE", ["next_sequence", "last_record_hash"]],
]);
export async function renderMerchantRetireRoleSql(client, role) {
  const quoted = quoteIdentifier(role);
  const tables = [...new Set(merchantRetireGrants.map(([table]) => table))];
  const routines = await policyRoutines(client, tables);
  const schemas = [
    ...new Set([
      ...tables.map((table) => table.split(".")[0]),
      ...routines.map((routine) => routine.split(".")[0]),
      "platform_helpers",
    ]),
  ].sort();
  const statements = restrictRole(role);
  for (const schema of schemas)
    statements.push(`REVOKE ALL ON ALL TABLES IN SCHEMA ${quoteIdentifier(schema)} FROM ${quoted}`);
  for (const schema of schemas)
    statements.push(`GRANT USAGE ON SCHEMA ${quoteIdentifier(schema)} TO ${quoted}`);
  statements.push(...referenceType(quoted));
  for (const routine of routines)
    statements.push(`GRANT EXECUTE ON FUNCTION ${routine} TO ${quoted}`);
  for (const [table, privileges, columns] of merchantRetireGrants) {
    const [schema, name] = table.split(".");
    const target = quoteIdentifier(schema) + "." + quoteIdentifier(name);
    statements.push(
      columns === undefined
        ? `GRANT ${privileges} ON TABLE ${target} TO ${quoted}`
        : `GRANT ${privileges} (${columns.map(quoteIdentifier).join(",")}) ON TABLE ${target} TO ${quoted}`,
    );
  }
  return statements;
}

// ------------------------------------------------------------------ shared steps

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const at = (now) => new Date(now()).toISOString();
const scopeTo = (tx, merchant, store) =>
  tx.query(
    "SELECT set_config('bop.tenant_id',$1,true),set_config('bop.brand_id',$2,true),set_config('bop.store_id',$3,true)",
    [merchant.tenantReference, merchant.brandReference, store ?? ""],
  );

async function loadDomains() {
  const [tenant, audit] = await Promise.all([
    import("../../packages/bop/tenant/src/index.ts"),
    import("../../packages/bop/audit/src/index.ts"),
  ]);
  return { tenant, audit };
}

async function readMerchant(tx, merchant, tenant) {
  await scopeTo(tx, merchant, null);
  const organization = await tenant.readMerchantOrganizationForRetirement(
    tx,
    merchant.brandReference,
  );
  if (organization === null) refuse("merchant-not-found", "数据库里没有这个商家；请检查 --store。");
  return organization;
}

function auditRecord(merchant, input) {
  return {
    auditId: input.auditId,
    brandId: merchant.brandReference,
    actor: { type: "Service", reference: MERCHANT_DATA_OPERATOR_ACTOR },
    actionCode: input.actionCode,
    targetType: "Brand",
    targetId: merchant.brandReference,
    afterSummary: input.summary,
    reasonCode: input.reasonCode,
    correlationId: input.auditId,
    occurredAt: input.occurredAt,
    sourceChannel: "OPERATOR_COMMAND",
    dataClassification: "Restricted",
    retentionPolicyCode: "AUDIT_DEFAULT",
    retentionPolicyVersion: 1,
  };
}

// ------------------------------------------------------------------ export

const README = `BOP 商家数据导出 / BOP merchant data export

中文
- manifest.json：本次导出的清单：商家和门店、导出时间、每个文件的行数和 SHA-256、没有导出的内容及原因。
- tables/<库>.<表>.jsonl：每张表一个文件，每行一个 JSON 对象，列名与数据库相同。
  时间是 UTC（ISO-8601），金额是整数分（加元），编号是 UUID。
- 订单、付款、退款、日结、小票、菜单、门店、员工、客人联系方式（仍保存的）和审计记录都在里面。
- 会话、PIN、验证码的哈希和加密值没有导出（只有安全用途）。会员手机号只有后 4 位。
- 用 manifest.json 里的 SHA-256 核对每个文件没有改动。

English
- manifest.json lists the merchant and Stores, when it was exported, each file's row count and
  SHA-256, and what is not included and why.
- tables/<schema>.<table>.jsonl: one file per table, one JSON object per line, database column names.
  Times are UTC (ISO-8601), money is integer cents (CAD), references are UUIDs.
- Orders, payments, refunds, day-end settlements, receipts, menu, Stores, staff, guest contacts still
  held, and the audit trail are included.
- Hashes and encrypted values of sessions, PINs and codes are not exported (security use only).
  Member phone numbers appear as their last 4 digits only.
- Check each file against its SHA-256 in manifest.json.
`;

const NOT_INCLUDED = Object.freeze([
  {
    what: "bytea columns (session, PIN and code hashes, salts, encrypted phone numbers, audit hash chain)",
    why: "security material; useless outside BOP and a risk if copied",
  },
  {
    what: "full member phone numbers",
    why: "kept encrypted for codes and points notices only; moving them to another system needs each member's consent (last 4 digits are included)",
  },
  {
    what: "platform records (BOP support people, platform approvals, the tenant agreement)",
    why: "they belong to BOP, not to the merchant",
  },
  {
    what: "bop_operating_entity.operating_entity (the merchant's current legal and operating name, tax and settlement references)",
    why: "the table has no brand column; every version of it is exported in bop_operating_entity.operating_entity_profile_version",
  },
  {
    what: "sign-in sessions held per person rather than per merchant",
    why: "short-lived security records, not merchant data",
  },
]);

/**
 * Batch 81: merges files of `<key>\t<row JSON>` lines, each sorted by key (bytes, as PostgreSQL's
 * "C" collation), calling `emit` once per key in key order. A key seen in several files is one row
 * (the same row seen in two scopes); a key with different rows is an outage, never a guess. Only
 * one line per file is held at a time.
 */
export async function mergeKeyedPassFiles(files, emit) {
  const readers = files.map((file) =>
    createInterface({ input: createReadStream(file, "utf8"), crlfDelay: Infinity })[
      Symbol.asyncIterator
    ](),
  );
  const split = (line) => {
    const tab = line.indexOf("\t");
    if (tab < 1) outage("export-inconsistent", "导出时读到的行无法识别，什么都没有导出。");
    return { key: Buffer.from(line.slice(0, tab), "utf8"), row: line.slice(tab + 1) };
  };
  const heads = [];
  const advance = async (index) => {
    const next = await readers[index].next();
    if (next.done) {
      heads[index] = null;
      return;
    }
    const head = split(next.value);
    const previous = heads[index];
    if (previous && Buffer.compare(previous.key, head.key) >= 0)
      outage("export-inconsistent", "导出时读到的行顺序不对，什么都没有导出。");
    heads[index] = head;
  };
  try {
    for (let i = 0; i < readers.length; i++) await advance(i);
    for (;;) {
      let least = null;
      for (const head of heads)
        if (head && (least === null || Buffer.compare(head.key, least.key) < 0)) least = head;
      if (least === null) return;
      const key = least.key,
        row = least.row;
      for (let i = 0; i < heads.length; i++)
        if (heads[i] && Buffer.compare(heads[i].key, key) === 0) {
          if (heads[i].row !== row)
            outage("export-inconsistent", "同一行在两次读取中内容不同，什么都没有导出。");
          await advance(i);
        }
      await emit(row);
    }
  } finally {
    for (const reader of readers) await reader.return?.();
  }
}

const BLOCK = 512;
const tarPadding = (size) => Buffer.alloc((BLOCK - (size % BLOCK)) % BLOCK);
async function* archiveChunks(entries) {
  for (const entry of entries) {
    const size = entry.bytes?.length ?? (await fs.stat(entry.file)).size;
    yield tarHeader({ name: entry.name, mode: 0o600, size, mtime: entry.mtime, type: "0" });
    if (entry.bytes) yield entry.bytes;
    else for await (const chunk of createReadStream(entry.file)) yield chunk;
    yield tarPadding(size);
  }
  yield Buffer.alloc(BLOCK * 2);
}

/**
 * Exports one merchant in one consistent read-only snapshot, as the export role, into
 * `<out>/<name>.tar.enc` (AES-256-GCM, the off-site backup format and key) and the plain
 * `<out>/<name>.manifest.json` (counts and checksums, no personal data), then records the export
 * in the merchant's audit. Returns the manifest's SHA-256 and the file names.
 */
export async function exportMerchantData({
  client,
  role,
  merchant,
  key,
  out,
  operator,
  reason,
  now = Date.now,
  nextReference = () => uuidV7(),
  fetchSize = 2000,
}) {
  const { tenant, audit } = await loadDomains();
  const exportedAt = at(now);
  const migrationHead = (
    await client.query(
      "SELECT migration_id::text AS id FROM platform_core.migration_history ORDER BY migration_id DESC LIMIT 1",
    )
  ).rows[0]?.id;
  const tables = await readMerchantTables(client);
  await client.query("BEGIN");
  try {
    // Two exports at once must not change the role's grants at the same time.
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
      "MerchantExportRole:" + role,
    ]);
    for (const statement of await renderMerchantExportRoleSql(client, role, tables))
      await client.query(statement);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  }
  await fs.mkdir(out, { recursive: true, mode: 0o700 });
  const staging = await fs.mkdtemp(path.join(out, ".merchant-export-"));
  await fs.chmod(staging, 0o700);
  try {
    const files = [];
    let organization;
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    try {
      await client.query(`SET LOCAL ROLE ${quoteIdentifier(role)}`);
      await client.query("SET LOCAL statement_timeout='600s'");
      await client.query("SET LOCAL TimeZone='UTC'");
      const tx = { query: (sql, values = []) => client.query(sql, values) };
      organization = await readMerchant(tx, merchant, tenant);
      const stores = organization.stores.map((store) => store.storeReference);
      for (const table of tables) {
        const name = `tables/${table.schema}.${table.name}.jsonl`;
        const file = path.join(staging, `${table.schema}.${table.name}.jsonl`);
        const columns = table.columns.map((column) => "t." + quoteIdentifier(column)).join(",");
        // Batch 81: a row may be visible in more than one scope (a Brand-level row with a Store
        // column, or a Brand table visible under each Store); it is written once, found by its
        // primary key (a table without one: its row identity in this snapshot). Each scope's rows
        // go to their own file in key order and the files are merged, so nothing per row is kept
        // in memory and two rows with the same content are two rows.
        const key =
          table.key.length > 0
            ? table.key.map((column) => "t." + quoteIdentifier(column)).join(",")
            : "t.tableoid::oid::bigint,t.ctid::text";
        const passes = [];
        // In the Brand scope (no Store set): every row of the Brand its policy shows there.
        if (table.brand)
          passes.push({ store: null, where: "t.brand_id=$1", values: [merchant.brandReference] });
        // In each Store's own scope: that Store's rows (and a Brand table's, in case its policy
        // shows them only with a Store set).
        for (const store of stores)
          if (table.store)
            passes.push({
              store,
              where: table.brand ? "t.brand_id=$1 AND t.store_id=$2" : "t.store_id=$1",
              values: table.brand ? [merchant.brandReference, store] : [store],
            });
          else passes.push({ store, where: "t.brand_id=$1", values: [merchant.brandReference] });
        const passFiles = [];
        for (const [index, pass] of passes.entries()) {
          const passFile = path.join(staging, `${table.schema}.${table.name}.${index}.keyed`);
          passFiles.push(passFile);
          const handle = await fs.open(passFile, "wx", 0o600);
          try {
            await scopeTo(tx, merchant, pass.store);
            const sql = `DECLARE merchant_export NO SCROLL CURSOR FOR SELECT k,line FROM (SELECT json_build_array(${key})::text AS k,(SELECT row_to_json(x) FROM (SELECT ${columns}) x)::text AS line FROM ${qualified(table)} t WHERE ${pass.where}) s ORDER BY k COLLATE "C"`;
            await client.query(sql, pass.values);
            for (;;) {
              const batch = (await client.query(`FETCH ${fetchSize} FROM merchant_export`)).rows;
              if (batch.length === 0) break;
              let text = "";
              for (const row of batch) text += String(row.k) + "\t" + String(row.line) + "\n";
              await handle.write(text);
            }
            await client.query("CLOSE merchant_export");
          } finally {
            await handle.close();
          }
        }
        const handle = await fs.open(file, "wx", 0o600);
        const hash = createHash("sha256");
        let rows = 0;
        try {
          let text = "";
          await mergeKeyedPassFiles(passFiles, async (line) => {
            text += line + "\n";
            rows++;
            if (text.length >= 1 << 20) {
              const bytes = Buffer.from(text, "utf8");
              hash.update(bytes);
              await handle.write(bytes);
              text = "";
            }
          });
          const bytes = Buffer.from(text, "utf8");
          hash.update(bytes);
          await handle.write(bytes);
        } finally {
          await handle.close();
          for (const passFile of passFiles) await fs.rm(passFile, { force: true });
        }
        files.push({
          table: `${table.schema}.${table.name}`,
          file: name,
          rows,
          sha256: hash.digest("hex"),
          withheldColumns: table.withheld,
          staged: file,
        });
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    }
    const base = `${organization.code.toLowerCase().replaceAll("_", "-")}-${exportedAt.replaceAll(/[-:]/gu, "").replace(/\.\d{3}/u, "")}.merchant-export`;
    const manifest = {
      schemaVersion: 1,
      kind: "MerchantDataExport",
      decision: "DEC-MERCHANT-DATA-EXPORT-RETIRE",
      merchant: {
        tenantReference: merchant.tenantReference,
        brandReference: merchant.brandReference,
        brandCode: organization.code,
        brandName: organization.displayName,
        lifecycle: organization.lifecycle,
        stores: organization.stores,
      },
      exportedAt,
      databaseMigration: migrationHead ?? null,
      operator,
      reason,
      format:
        "JSON Lines, one object per row with the database column names; times UTC ISO-8601; money integer cents CAD",
      tables: files.map(({ table, file, rows, sha256: digest, withheldColumns }) => ({
        table,
        file,
        rows,
        sha256: digest,
        withheldColumns,
      })),
      totalRows: files.reduce((sum, entry) => sum + entry.rows, 0),
      notIncluded: NOT_INCLUDED,
    };
    const manifestBytes = Buffer.from(JSON.stringify(manifest, null, 2) + "\n", "utf8");
    const manifestSha256 = sha256(manifestBytes);
    const mtime = Date.parse(exportedAt) / 1000;
    const archiveName = base + ".tar";
    const target = path.join(out, archiveName + ".enc");
    await encryptStream(
      Readable.from(
        archiveChunks([
          { name: "README.txt", bytes: Buffer.from(README, "utf8"), mtime },
          { name: "manifest.json", bytes: manifestBytes, mtime },
          ...files.map((entry) => ({ name: entry.file, file: entry.staged, mtime })),
        ]),
      ),
      target,
      key,
      archiveName,
    );
    const manifestFile = path.join(out, base + ".manifest.json");
    // The export is recorded before the files are handed over; a failed record removes them.
    try {
      await client.query("BEGIN");
      await client.query(`SET LOCAL ROLE ${quoteIdentifier(role)}`);
      await client.query("SET LOCAL statement_timeout='30s'");
      const tx = { query: (sql, values = []) => client.query(sql, values) };
      await scopeTo(tx, merchant, null);
      await audit.appendAuditRecordInTransaction(
        tx,
        auditRecord(merchant, {
          auditId: nextReference(),
          actionCode: "MERCHANT_DATA_EXPORTED",
          reasonCode: "MERCHANT_DATA_EXPORT",
          occurredAt: exportedAt,
          summary: {
            manifestSha256,
            archive: archiveName + ".enc",
            tables: files.length,
            rows: manifest.totalRows,
            operator,
            reason,
          },
        }),
      );
      await fs.writeFile(manifestFile, manifestBytes, { mode: 0o600, flag: "wx" });
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      await fs.rm(target, { force: true });
      await fs.rm(manifestFile, { force: true });
      throw error;
    }
    return Object.freeze({
      status: "Exported",
      archive: target,
      manifest: manifestFile,
      manifestSha256,
      tables: files.length,
      rows: manifest.totalRows,
    });
  } finally {
    await fs.rm(staging, { recursive: true, force: true });
  }
}

// ------------------------------------------------------------------ retire

/**
 * Batch 81: the Store's orders a guest is still owed: accepted pickups neither handed over,
 * cancelled nor closed as not collected, and paid rounds staff never accepted (owed the food or a
 * refund). Ordering's and Fulfillment's own reads, every business day up to the day after `at`.
 */
async function readOrdersStillOwed(tx, scope, at, { ordering, fulfillment }) {
  const through = new Date(Date.parse(at) + 2 * 24 * 60 * 60_000).toISOString().slice(0, 10);
  const pickups = await ordering.listStoreEarlierOpenPickupOrders(tx, scope, {
    beforeBusinessDate: through,
    limit: 500,
  });
  const uncollected =
    pickups.length === 0
      ? new Set()
      : await fulfillment.listStoreUncollectedPickupOrders(tx, scope, pickups);
  const paid = await ordering.listStoreEarlierOrdersWithPaidRoundsAwaitingAcceptance(tx, scope, {
    beforeBusinessDate: through,
    limit: 500,
  });
  const owed = new Set(pickups.filter((order) => !uncollected.has(order)));
  for (const order of paid) owed.add(order);
  return owed.size;
}

/**
 * Retires one merchant as the retire role, in one transaction: refusals first (paused for a full
 * day, no open table, the export recorded and the given manifest the one recorded), then every
 * owner's own retirement step, then the audit. A dry run (`apply` false) makes it all and rolls
 * back. Returns what was (or would be) changed and kept.
 */
export async function retireMerchantData({
  client,
  role,
  merchant,
  exportManifest,
  operator,
  reason,
  apply = false,
  confirm,
  now = Date.now,
  nextReference = () => uuidV7(),
}) {
  const { tenant, audit } = await loadDomains();
  const [membership, identity, ordering, loyalty, dining, fulfillment, payment] = await Promise.all(
    [
      import("../../packages/bop/membership/src/index.ts"),
      import("../../packages/bop/identity/src/index.ts"),
      import("../../packages/rms/ordering/src/index.ts"),
      import("../../packages/rms/customer-loyalty/src/index.ts"),
      import("../../packages/rms/dining/src/index.ts"),
      import("../../packages/rms/fulfillment/src/index.ts"),
      import("../../packages/rms/payment/src/index.ts"),
    ],
  );
  const retiredAt = at(now);
  let manifestSha256;
  try {
    manifestSha256 = sha256(await fs.readFile(exportManifest));
  } catch {
    refuse(
      "export-missing",
      "读不到 --export-manifest 给出的文件；请给出这个商家导出时生成的 manifest.json。",
    );
  }
  await client.query("BEGIN");
  try {
    // One retirement at a time (they are rare): the role's grants are never changed by two at
    // once, and a second operator retiring the same merchant waits, then finds it retired.
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
      "MerchantRetire:" + role,
    ]);
    for (const statement of await renderMerchantRetireRoleSql(client, role))
      await client.query(statement);
    await client.query(`SET LOCAL ROLE ${quoteIdentifier(role)}`);
    await client.query("SET LOCAL statement_timeout='300s'");
    await client.query("SET LOCAL lock_timeout='10s'");
    const tx = { query: (sql, values = []) => client.query(sql, values) };
    const organization = await readMerchant(tx, merchant, tenant);
    const stores = organization.stores.map((store) => store.storeReference);
    const summary = {
      brandCode: organization.code,
      stores: organization.stores.map((store) => store.code),
      retentionUntil: merchantRecordsRetainedUntil(retiredAt),
    };
    if (organization.lifecycle === "Archived") {
      await client.query("ROLLBACK");
      return Object.freeze({ status: "AlreadyRetired", ...summary });
    }
    // Refusals, in the order the operator meets them.
    await scopeTo(tx, merchant, null);
    const intake = await tenant.readBrandGuestIntake(tx, merchant.brandReference);
    if (intake.state !== "Paused")
      refuse(
        "not-paused",
        "这个商家还在接新客人。请先在平台支持页暂停新客人，让员工做完已有的单、处理退款和日结，满 24 小时后再退出。",
      );
    const readyAt = Date.parse(intake.since) + RETIRE_AFTER_PAUSE_MS;
    if (Date.parse(retiredAt) < readyAt)
      refuse(
        "paused-too-recently",
        `暂停还不到 24 小时（暂停于 ${intake.since}）。请在 ${new Date(readyAt).toISOString()} 之后再退出，先让员工做完已有的单、处理退款和日结。`,
      );
    const openTables = [];
    for (const store of organization.stores) {
      await scopeTo(tx, merchant, store.storeReference);
      const open = await dining.countOpenDiningTables(tx, {
        brandReference: merchant.brandReference,
        storeReference: store.storeReference,
      });
      if (open > 0) openTables.push(`${store.displayName}：${open} 张`);
    }
    if (openTables.length > 0)
      refuse(
        "open-tables",
        `还有桌开着（${openTables.join("，")}）。请先让员工结完账、关桌，再退出。`,
      );
    // Batch 81 (DEC-MERCHANT-RETIRE-ACCESS): no guest is still owed food or money. Read only:
    // nothing about an order or a refund is changed here.
    const openOrders = [];
    const openRefunds = [];
    for (const store of organization.stores) {
      const scope = {
        brandReference: merchant.brandReference,
        storeReference: store.storeReference,
      };
      await scopeTo(tx, merchant, store.storeReference);
      const owed = await readOrdersStillOwed(tx, scope, retiredAt, { ordering, fulfillment });
      if (owed > 0) openOrders.push(`${store.displayName}：${owed} 单`);
      await scopeTo(tx, merchant, store.storeReference);
      const staffCancellations = await ordering.listStoreStaffOrderCancellations(tx, scope);
      await scopeTo(tx, merchant, store.storeReference);
      const refunds = await payment.countStoreRefundsInProgress(tx, scope, {
        staffCancellations: staffCancellations.map((record) => ({
          cancellationReference: String(record.cancellationReference),
          orderReference: String(record.orderReference),
          orderBatchReference: String(record.orderBatchReference),
          paymentAttemptReference: String(record.paymentAttemptReference),
          refundDisposition: record.refundDisposition,
        })),
      });
      if (refunds > 0) openRefunds.push(`${store.displayName}：${refunds} 笔`);
    }
    if (openOrders.length > 0)
      refuse(
        "open-orders",
        `还有客人在等的单（${openOrders.join("，")}）：自取单还没交给客人，或客人付了钱还没接单。请先让员工交付、取消并退款，或按没来取关单，再退出。`,
      );
    if (openRefunds.length > 0)
      refuse(
        "refunds-in-progress",
        `还有退款没有处理完（${openRefunds.join("，")}）：在等批准，取消后还没在刷卡机上退或退现金，或还在等付款服务商的结果。请先让员工批准或拒绝、在刷卡机上退款或退现金并记下来，等线上退款有了结果，再退出。`,
      );
    await scopeTo(tx, merchant, null);
    // Only an export made during this pause holds what staff did in it (last orders, refunds,
    // the day close); an older one is refused even though its manifest matches.
    const exported = (
      await tx.query(
        "SELECT after_summary_json->>'manifestSha256' AS sha,occurred_at>=$2::timestamptz AS current FROM platform_audit.audit_record WHERE brand_id=$1 AND store_id IS NULL AND action_code='MERCHANT_DATA_EXPORTED'",
        [merchant.brandReference, intake.since],
      )
    ).rows;
    if (exported.length === 0)
      refuse(
        "export-missing",
        "这个商家还没有导出过数据。退出前请先运行 export，并把它的 manifest.json 交给 --export-manifest。",
      );
    const matching = exported.filter((row) => row.sha === manifestSha256);
    if (matching.length === 0)
      refuse(
        "export-mismatch",
        "给出的清单和审计里记录的导出对不上。请用这个商家导出时生成的 manifest.json（不要改动它）。",
      );
    if (!matching.some((row) => row.current === true))
      refuse(
        "export-stale",
        `这份导出是暂停新客人（${intake.since}）之前做的，不含暂停后员工做的单、退款和日结。请现在重新运行 export，再用新的 manifest.json 退出。`,
      );
    if (apply && confirm !== organization.code)
      refuse(
        "confirm-mismatch",
        `确认用的品牌代码不对。要退出的是 ${organization.code}（${organization.displayName}）；请用 --confirm ${organization.code}。`,
      );

    // Every owner's own step. Guests first, then staff, then the organization.
    const removed = {
      guestContacts: 0,
      guestVisitsEnded: 0,
      membersLeft: 0,
      memberCodesDeleted: 0,
      staffNamesRemoved: 0,
      membershipsEnded: 0,
      storePlacesEnded: 0,
      pinsCleared: 0,
      tabletsRevoked: 0,
      staffSignInsEnded: 0,
      staffOwnSignInsEnded: 0,
      invitationsWithdrawn: 0,
      storesArchived: 0,
    };
    for (const store of stores) {
      const scope = { brandReference: merchant.brandReference, storeReference: store };
      await scopeTo(tx, merchant, store);
      for (;;) {
        const { redacted } = await ordering.removeCheckoutContactsOfRetiredMerchant(tx, scope, {
          observedAt: retiredAt,
          actorReference: MERCHANT_DATA_OPERATOR_ACTOR,
          limit: 500,
          generateRedactionReference: nextReference,
        });
        removed.guestContacts += redacted;
        if (redacted < 500) break;
      }
      await scopeTo(tx, merchant, store);
      const access = await identity.endRetiredStoreAccess(tx, scope, {
        actorReference: MERCHANT_DATA_OPERATOR_ACTOR,
        observedAt: retiredAt,
      });
      removed.tabletsRevoked += access.devicesRevoked;
      removed.pinsCleared += access.pinsCleared;
      removed.invitationsWithdrawn += access.invitationsWithdrawn;
      removed.staffSignInsEnded += access.staffSessionsEnded;
      removed.guestVisitsEnded += access.guestSessionsEnded;
    }
    if (stores.length > 0) {
      await scopeTo(tx, merchant, stores[0]);
      const members = loyalty.createMemberPointsStore({
        brandReference: merchant.brandReference,
        storeReference: stores[0],
        nextReference,
        now: () => retiredAt,
        // Leaving never reads or writes a phone number; the key is never used.
        protector: loyalty.createMemberPhoneProtector(randomBytes(32)),
      });
      removed.memberCodesDeleted += await members.forgetWaitingCodes(tx);
      for (;;) {
        const active = await members.listMembers(tx, 200);
        for (const member of active) await members.leave(tx, member.accountReference);
        removed.membersLeft += active.length;
        if (active.length < 200) break;
      }
    }
    // Batch 81 (DEC-MERCHANT-RETIRE-ACCESS): sign-ins staff hold on their own devices end when
    // bound to this merchant; a sign-in bound to another merchant stays. Membership names who.
    const people = new Set();
    for (const store of stores) {
      const scope = { brandReference: merchant.brandReference, storeReference: store };
      for (const member of await membership.listStoreMembers(tx, scope))
        people.add(member.actorReference);
    }
    if (stores.length > 0)
      for (const member of await membership.listBrandMembersNotAtStore(tx, {
        brandReference: merchant.brandReference,
        storeReference: stores[0],
      }))
        people.add(member.actorReference);
    await scopeTo(tx, merchant, null);
    removed.staffOwnSignInsEnded = (
      await identity.endRetiredMerchantSignIns(tx, {
        brandReference: merchant.brandReference,
        actorReferences: [...people],
        observedAt: retiredAt,
      })
    ).personalSessionsEnded;
    await scopeTo(tx, merchant, null);
    const staff = await membership.retireMerchantMembers(tx, {
      brandReference: merchant.brandReference,
      storeReferences: stores,
      at: retiredAt,
      actorReference: MERCHANT_DATA_OPERATOR_ACTOR,
      nextReference,
    });
    removed.staffNamesRemoved = staff.namesRemoved;
    removed.membershipsEnded = staff.membershipsEnded;
    removed.storePlacesEnded = staff.assignmentsEnded;
    await scopeTo(tx, merchant, null);
    const archived = await tenant.archiveRetiredMerchantOrganization(tx, {
      brandReference: merchant.brandReference,
      storeReferences: stores,
      at: retiredAt,
    });
    removed.storesArchived = archived.storesArchived;
    await scopeTo(tx, merchant, null);
    await audit.appendAuditRecordInTransaction(
      tx,
      auditRecord(merchant, {
        auditId: nextReference(),
        actionCode: "MERCHANT_RETIRED",
        reasonCode: "MERCHANT_LEFT_BOP",
        occurredAt: retiredAt,
        summary: { ...summary, removed, exportManifestSha256: manifestSha256, operator, reason },
      }),
    );
    const result = Object.freeze({
      status: apply ? "Retired" : "Planned",
      ...summary,
      removed: Object.freeze(removed),
      kept:
        "订单、付款、退款、日结、小票、税务、菜单、门店资料和审计记录原样保留到 " +
        summary.retentionUntil,
    });
    await client.query(apply ? "COMMIT" : "ROLLBACK");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  }
}

// ------------------------------------------------------------------ command

async function connect(envFile, database) {
  const { loadMigrationConnectionConfig } = await import("../../packages/database/src/config.ts");
  let config;
  try {
    config = await loadMigrationConnectionConfig(root, envFile);
  } catch {
    return refuse("env-file-invalid", "读不到 --migration-env 文件。");
  }
  if (config.database !== database)
    refuse("database-mismatch", "--migration-env 指向的数据库和 --database 不一致，什么都没有做。");
  const client = new pg.Client({
    application_name: "bop-rms-merchant-data",
    connectionTimeoutMillis: 10_000,
    database: config.database,
    host: config.host,
    password: config.password,
    port: config.port,
    ssl: config.ssl,
    user: config.user,
  });
  try {
    await client.connect();
  } catch {
    return outage("database-unreachable", "连不上数据库，什么都没有做。稍后重试。");
  }
  return client;
}

/**
 * The export's ops.json and off-site key, read before anything connects. A wrong configuration
 * (e.g. an absolute runtime path, which ops.json's backup.directory refuses) is a refusal naming
 * the field, never a database error: nothing was read or changed.
 */
async function readExportKey(directory) {
  const hint = RUNTIME_PATH.test(directory)
    ? ""
    : `运行目录要写相对路径 .local/<名称>（例如 .local/pilot-v15），不要写 ${directory}。`;
  let config;
  try {
    config = await loadPilotOpsConfig(directory);
  } catch (error) {
    if (error?.message === "PILOT_OPS_CONFIG_INVALID")
      return refuse(
        "config-invalid",
        `配置不对：ops.json 的 ${error.reason} 无效，什么都没有做。` + hint,
        { field: error.reason },
      );
    if (error?.message === "PILOT_OPS_FILE_INVALID")
      return refuse(
        "config-invalid",
        "ops.json 要是本用户自己的私有文件（权限 0600），什么都没有做。",
        { field: "ops.json" },
      );
    throw error;
  }
  if (!config.backup?.offsite)
    refuse(
      "offsite-key-missing",
      "这个安装还没有配置离站备份密钥（ops.json 的 backup.offsite）；导出包用同一把密钥加密。",
    );
  try {
    return await readOffsiteKey(directory, config.backup.offsite.keyFile);
  } catch {
    return refuse(
      "offsite-key-invalid",
      `读不到离站备份密钥（ops.json 的 backup.offsite.keyFile），什么都没有做。` + hint,
      { field: "backup.offsite.keyFile" },
    );
  }
}

export async function runMerchantDataCommand(options) {
  const merchant = await readMerchantOfStoreDirectory(
    options.directory,
    options.store,
    options.database,
  );
  const key = options.command === "export" ? await readExportKey(options.directory) : null;
  const client = await connect(options.envFile, options.database);
  try {
    if (options.command === "export")
      return await exportMerchantData({
        client,
        role: merchantExportRoleName(options.database),
        merchant,
        key,
        out: options.out,
        operator: options.operator,
        reason: options.reason,
      });
    return await retireMerchantData({
      client,
      role: merchantRetireRoleName(options.database),
      merchant,
      exportManifest: options.exportManifest,
      operator: options.operator,
      reason: options.reason,
      apply: options.apply,
      confirm: options.confirm,
    });
  } finally {
    await client.end().catch(() => undefined);
  }
}

/**
 * The one line the operator sees for a failure, and its exit code. Only a PostgreSQL error (a
 * five-character SQLSTATE) is called a database error; anything else is unexpected and does not
 * send the operator to the database log. Codes only, never values.
 */
export function describeMerchantDataFailure(error) {
  if (error instanceof MerchantDataError)
    return {
      line:
        (error.kind === "Refused"
          ? "PILOT_MERCHANT_DATA_REFUSED"
          : "PILOT_MERCHANT_DATA_UNAVAILABLE") + ` (${error.reason}) ${error.message}`,
      exitCode: error.kind === "Refused" ? 2 : 1,
    };
  if (typeof error?.code === "string" && /^[0-9A-Z]{5}$/u.test(error.code))
    return {
      line: `PILOT_MERCHANT_DATA_UNAVAILABLE (database-error ${error.code}) 数据库出错，什么都没有改。稍后重试；仍然失败请查看数据库日志。`,
      exitCode: 1,
    };
  return {
    line: "PILOT_MERCHANT_DATA_UNAVAILABLE (unexpected) 命令意外中止，什么都没有改。检查命令和运行目录后重试。",
    exitCode: 1,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(
      JSON.stringify(
        await runMerchantDataCommand(parseMerchantDataArguments(process.argv.slice(2))),
        null,
        2,
      ),
    );
  } catch (error) {
    const { line, exitCode } = describeMerchantDataFailure(error);
    console.error(line);
    process.exitCode = exitCode;
  }
}
