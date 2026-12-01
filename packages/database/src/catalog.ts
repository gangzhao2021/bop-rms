import { createHash } from "node:crypto";
import { lstat, readFile, readdir, realpath } from "node:fs/promises";
import path from "node:path";
import {
  compareDiagnostics,
  type MigrationDiagnostic,
  MigrationOperationalError,
} from "./diagnostics.ts";

const expectedNamespaces = [
  ["0000", "0000-platform"],
  ["0100", "0100-bop-common"],
  ["0200", "0200-bop-identity-tenancy"],
  ["0300", "0300-bop-governance"],
  ["0400", "0400-bop-operations"],
  ["1000", "1000-rms-store"],
  ["1001", "1001-rms-dining"],
  ["1100", "1100-rms-catalog"],
  ["1101", "1101-rms-catalog-category-menu"],
  ["1102", "1102-rms-catalog-option-set"],
  ["1103", "1103-rms-catalog-availability"],
  ["1104", "1104-rms-catalog-menu-publishing"],
  ["1105", "1105-rms-catalog-published-menu-projection"],
  ["1106", "1106-rms-catalog-allergen-provenance"],
  ["1107", "1107-rms-catalog-bundle"],
  ["1200", "1200-rms-pricing"],
  ["1250", "1250-rms-recipe"],
  ["1300", "1300-rms-ordering"],
  ["1400", "1400-rms-payment"],
  ["1500", "1500-rms-kitchen"],
  ["1600", "1600-rms-device"],
  ["1700", "1700-rms-fulfillment"],
  ["1800", "1800-rms-reporting"],
  ["1900", "1900-rms-inventory"],
  ["2000", "2000-release-001"],
  ["2001", "2001-release-002"],
] as const;
/**
 * DEC-MIGRATION-RELEASE-ORDER: the module namespaces are closed at their last pre-release sequence.
 * Every later migration, whatever its owner, goes into the current release namespace (2000 and up),
 * so the global (namespace, sequence) order is the release order and an upgraded database never
 * meets a pending migration below its applied high-water mark. Ownership still comes from the
 * header owner and schema, never from the namespace.
 */
const closedModuleNamespaceCeilings = new Map<number, number>([
  [0, 24],
  [100, 0],
  [200, 34],
  [300, 10],
  [400, 19],
  [1000, 13],
  [1001, 13],
  [1100, 18],
  [1101, 3],
  [1102, 8],
  [1103, 2],
  [1104, 4],
  [1105, 1],
  [1106, 3],
  [1107, 3],
  [1200, 17],
  [1250, 10],
  [1300, 36],
  [1400, 24],
  [1500, 11],
  [1600, 8],
  [1700, 12],
  [1800, 6],
  [1900, 16],
  // Release 001 is applied on the v15 pilot up to 2000_998 (2026-12-01): later migrations go to 2001.
  [2000, 998],
]);
const namespaceByDirectory = new Map<string, string>(
  expectedNamespaces.map(([namespace, directory]) => [directory, namespace]),
);
const allowedActions = new Set([
  "create",
  "alter",
  "backfill",
  "contract",
  "index",
  "constraint",
  "seed",
]);
const platformOwners = new Map([
  ["platform_audit", "shared-infrastructure/audit"],
  ["platform_core", "shared-infrastructure/platform-core"],
  ["platform_eventing", "shared-infrastructure/eventing"],
  ["platform_helpers", "shared-infrastructure/helpers"],
  ["platform_jobs", "shared-infrastructure/jobs"],
  ["platform_projection", "shared-infrastructure/projection"],
  ["security", "shared-infrastructure/security"],
]);
const businessOwners = new Map([
  ["bop_feature_control", "@bop/feature-control"],
  ["bop_publishing", "@bop/publishing"],
  ["bop_media", "@bop/media"],
  ["bop_task", "@bop/task"],
  ["bop_notification", "@bop/notification"],
  ["bop_identity", "@bop/identity"],
  ["bop_membership", "@bop/membership"],
  ["bop_permission", "@bop/permission"],
  ["rms_loyalty", "@rms/customer-loyalty"],
  ["bop_workflow", "@bop/workflow"],
  ["bop_tenant", "@bop/tenant"],
  ["bop_operating_entity", "@bop/operating-entity"],
  ["rms_store", "@rms/store"],
  ["rms_dining", "@rms/dining"],
  ["rms_catalog", "@rms/catalog"],
  ["rms_pricing", "@rms/pricing"],
  ["rms_recipe", "@rms/recipe"],
  ["rms_ordering", "@rms/ordering"],
  ["rms_payment", "@rms/payment"],
  ["rms_kitchen", "@rms/kitchen"],
  ["rms_device", "@rms/printing-device"],
  ["rms_fulfillment", "@rms/fulfillment"],
  ["rms_reporting", "@rms/business-intelligence"],
  ["rms_inventory", "@rms/inventory"],
]);
const metadataKeys = [
  "bop-rms-migration",
  "owner",
  "schema",
  "phase",
  "risk",
  "transaction",
  "lock-timeout-ms",
  "statement-timeout-ms",
  "recovery",
] as const;
const fileNamePattern = /^(\d{4})_(\d{3})_([a-z]+)_([a-z][a-z0-9]*(?:_[a-z0-9]+)*)\.sql$/u;
const snakeCase = /^[a-z][a-z0-9_]*$/u;
const ownerPattern = /^[a-z0-9@][a-z0-9@/._-]*$/u;

export interface MigrationMetadata {
  readonly lockTimeoutMs: number;
  readonly owner: string;
  readonly phase: "expand" | "migrate" | "contract";
  readonly recovery: "forward-fix" | "restore";
  readonly risk: "low" | "medium" | "high";
  readonly schema: string;
  readonly statementTimeoutMs: number;
}

export interface MigrationFile {
  readonly checksumSha256: string;
  readonly id: string;
  readonly metadata: MigrationMetadata;
  readonly namespace: number;
  readonly relativePath: string;
  readonly sequence: number;
  readonly sql: string;
}

export interface MigrationCatalog {
  readonly diagnostics: readonly MigrationDiagnostic[];
  readonly migrations: readonly MigrationFile[];
}

export function findCaseFoldConflicts(names: readonly string[]): ReadonlyMap<string, string> {
  const firstByFoldedName = new Map<string, string>();
  const conflicts = new Map<string, string>();
  for (const name of names) {
    const foldedName = name.toLowerCase();
    const first = firstByFoldedName.get(foldedName);
    if (first && first !== name) conflicts.set(name, first);
    else firstByFoldedName.set(foldedName, name);
  }
  return conflicts;
}

const diagnostic = (
  code: MigrationDiagnostic["code"],
  file: string,
  message: string,
  line = 1,
  column = 1,
): MigrationDiagnostic => ({ code, column, file: file.replaceAll("\\", "/"), line, message });

async function safeState(target: string) {
  try {
    return await lstat(target);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

function validateNamespaceRegistry(value: unknown, diagnostics: MigrationDiagnostic[]): void {
  const file = "migrations/namespaces.json";
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    diagnostics.push(
      diagnostic("MIGRATION_NAMESPACE_UNKNOWN", file, "namespace registry must be an object"),
    );
    return;
  }
  const record = value as Record<string, unknown>;
  if (Object.keys(record).sort().join(",") !== "namespaces,version" || record.version !== 1) {
    diagnostics.push(
      diagnostic(
        "MIGRATION_NAMESPACE_UNKNOWN",
        file,
        "namespace registry must use the exact version-1 shape",
      ),
    );
    return;
  }
  if (!Array.isArray(record.namespaces) || record.namespaces.length !== expectedNamespaces.length) {
    diagnostics.push(
      diagnostic(
        "MIGRATION_NAMESPACE_UNKNOWN",
        file,
        "namespace registry does not contain the closed namespace set",
      ),
    );
    return;
  }
  const actual = record.namespaces.map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [null, null];
    const entry = item as Record<string, unknown>;
    if (Object.keys(entry).sort().join(",") !== "directory,namespace") return [null, null];
    return [entry.namespace, entry.directory];
  });
  if (JSON.stringify(actual) !== JSON.stringify(expectedNamespaces))
    diagnostics.push(
      diagnostic(
        "MIGRATION_NAMESPACE_UNKNOWN",
        file,
        "namespace registry differs from the Canonical ordered set",
      ),
    );
}

function parsePositiveInteger(
  raw: string,
  maximum: number,
  file: string,
  line: number,
  diagnostics: MigrationDiagnostic[],
): number | null {
  if (!/^[1-9][0-9]*$/u.test(raw)) {
    diagnostics.push(
      diagnostic("MIGRATION_METADATA_INVALID", file, "timeout must be a positive integer", line),
    );
    return null;
  }
  const value = Number.parseInt(raw, 10);
  if (value > maximum) {
    diagnostics.push(
      diagnostic(
        "MIGRATION_METADATA_INVALID",
        file,
        `timeout exceeds the ${maximum}ms bound`,
        line,
      ),
    );
    return null;
  }
  return value;
}

/** Preserve executable tokens while masking quoted data and SQL comments. */
function executableSql(sql: string): string {
  const output = sql.split("");
  const blank = (from: number, to: number) => {
    for (let index = from; index < to; index++) if (output[index] !== "\n") output[index] = " ";
  };
  let index = 0;
  while (index < sql.length) {
    const start = index;
    if (sql.startsWith("--", index)) {
      while (index < sql.length && sql[index] !== "\n") index++;
      blank(start, index);
    } else if (sql.startsWith("/*", index)) {
      let depth = 1;
      index += 2;
      while (index < sql.length && depth > 0) {
        if (sql.startsWith("/*", index)) {
          depth++;
          index += 2;
        } else if (sql.startsWith("*/", index)) {
          depth--;
          index += 2;
        } else index++;
      }
      blank(start, index);
    } else if (sql[index] === "'" || sql[index] === '"') {
      const quote = sql[index];
      const escaped = quote === "'" && /(?:^|[^A-Za-z0-9_$])[eE]$/u.test(sql.slice(0, index));
      index++;
      while (index < sql.length) {
        if (escaped && sql[index] === "\\") index += 2;
        else if (sql[index] === quote && sql[index + 1] === quote) index += 2;
        else if (sql[index++] === quote) break;
      }
      blank(start, Math.min(index, sql.length));
    } else index++;
  }
  return output.join("");
}

function validateSql(
  sql: string,
  file: string,
  metadata: MigrationMetadata,
  diagnostics: MigrationDiagnostic[],
): void {
  const body = sql.split("\n").slice(metadataKeys.length).join("\n");
  const unsupported = [
    /\bCREATE\s+(?:UNIQUE\s+)?INDEX\s+CONCURRENTLY\b/iu,
    /\bDROP\s+INDEX\s+CONCURRENTLY\b/iu,
    /\bREINDEX\s+(?:INDEX|TABLE|SCHEMA|DATABASE|SYSTEM)?\s*CONCURRENTLY\b/iu,
    /\bREFRESH\s+MATERIALIZED\s+VIEW\s+CONCURRENTLY\b/iu,
    /\bSET\s+ROLE\b/iu,
    /\bSET\s+SESSION\s+AUTHORIZATION\b/iu,
    /\b(?:VACUUM|ALTER\s+SYSTEM)\b/iu,
    /^\s*\\/mu,
  ];
  if (unsupported.some((pattern) => pattern.test(body)))
    diagnostics.push(
      diagnostic(
        "MIGRATION_TRANSACTION_UNSUPPORTED",
        file,
        "migration contains transaction-prohibited or runner-owned SQL",
        metadataKeys.length + 1,
      ),
    );
  const withoutFunctionBodies = body.replace(
    /\bCREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\b[\s\S]*?\bAS\s+(\$[A-Za-z0-9_]*\$)[\s\S]*?\1\s*;/giu,
    "CREATE FUNCTION AS $$function-body$$;",
  );
  let caseDepth = 0;
  const transactionTokens = executableSql(withoutFunctionBodies).replace(
    /\bCASE\b|\bEND(?:\s+CASE)?\b/giu,
    (token) => {
      if (token.toUpperCase() === "CASE") caseDepth++;
      else if (caseDepth > 0) {
        caseDepth--;
        return " ".repeat(token.length);
      }
      return token;
    },
  );
  if (
    /(?:^|;)\s*DO\b/iu.test(transactionTokens) ||
    /\b(?:BEGIN|START\s+TRANSACTION|COMMIT|ROLLBACK|ABORT|SAVEPOINT)\b|\bEND(?:\s+(?:WORK|TRANSACTION))?\s*(?:;|$)/iu.test(
      transactionTokens,
    )
  )
    diagnostics.push(
      diagnostic(
        "MIGRATION_TRANSACTION_UNSUPPORTED",
        file,
        "migration contains transaction-prohibited or runner-owned SQL",
        metadataKeys.length + 1,
      ),
    );
  for (const match of body.matchAll(/\bSET\s+(?:LOCAL\s+|SESSION\s+)?search_path\b[^\n;]*/giu)) {
    const statement = match[0].trim();
    const currentStatement = body.slice(body.lastIndexOf(";", match.index) + 1, match.index);
    const acceptedFunctionSetting =
      statement === "SET search_path = pg_catalog" &&
      /\bCREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\b/iu.test(currentStatement);
    if (!acceptedFunctionSetting)
      diagnostics.push(
        diagnostic(
          "MIGRATION_TRANSACTION_UNSUPPORTED",
          file,
          "migration contains transaction-prohibited or runner-owned SQL",
          metadataKeys.length + 1,
        ),
      );
  }
  if (/\b(?:CREATE|ALTER|DROP)\s+(?:DATABASE|ROLE|USER|TABLESPACE|EXTENSION)\b/iu.test(body))
    diagnostics.push(
      diagnostic(
        "MIGRATION_METADATA_INVALID",
        file,
        "database, role, tablespace, and extension DDL is outside the migration contract",
        metadataKeys.length + 1,
      ),
    );
  if (/\$\{|\{\{/u.test(body) || /(?<!:):[A-Za-z][A-Za-z0-9_]*/u.test(executableSql(body)))
    diagnostics.push(
      diagnostic(
        "MIGRATION_METADATA_INVALID",
        file,
        "migration SQL must not contain template substitution",
        metadataKeys.length + 1,
      ),
    );
  const qualifiedTargets = [
    /\b(?:CREATE|ALTER|DROP)\s+TABLE\s+(?:IF\s+(?:NOT\s+)?EXISTS\s+)?([^\s(;,]+)/giu,
    /\bCREATE\s+(?:UNIQUE\s+)?INDEX\s+[^\s]+\s+ON\s+([^\s(;,]+)/giu,
    /\b(?:ALTER|DROP)\s+INDEX\s+(?:IF\s+EXISTS\s+)?([^\s(;,]+)/giu,
    /\b(?:CREATE|ALTER|DROP)\s+SEQUENCE\s+(?:IF\s+(?:NOT\s+)?EXISTS\s+)?([^\s(;,]+)/giu,
  ];
  for (const pattern of qualifiedTargets)
    for (const match of body.matchAll(pattern))
      if (!(match[1] ?? "").replaceAll('"', "").startsWith(`${metadata.schema}.`))
        diagnostics.push(
          diagnostic(
            "MIGRATION_SCHEMA_MISMATCH",
            file,
            "DDL target must be fully qualified by the declared schema",
            metadataKeys.length + 1,
          ),
        );
  const acceptedForeignReferences = new Set([
    "platform_helpers.current_brand_id",
    "platform_helpers.current_store_id",
    "platform_helpers.uuid_v7",
  ]);
  for (const match of body.matchAll(/\b((?:platform|bop|rms)_[a-z0-9_]+)\s*\.([a-z][a-z0-9_]*)/gu))
    if (
      match[1] !== metadata.schema &&
      !(
        ((file ===
          "migrations/0200-bop-identity-tenancy/0200_030_create_brand_template_reference_read.sql" &&
          metadata.owner === "@bop/tenant" &&
          metadata.schema === "bop_tenant") ||
          ([
            "migrations/0200-bop-identity-tenancy/0200_031_create_membership_brand_discovery_read.sql",
            "migrations/2000-release-001/2000_166_create_membership_brand_fence.sql",
          ].includes(file) &&
            metadata.owner === "@bop/membership" &&
            metadata.schema === "bop_membership") ||
          (file ===
            "migrations/0400-bop-operations/0400_019_create_brand_template_publication_read.sql" &&
            metadata.owner === "@bop/publishing" &&
            metadata.schema === "bop_publishing")) &&
        match[1] === "platform_helpers" &&
        match[2] === "is_uuid_v7" &&
        /^\s*\(/u.test(body.slice(match.index + match[0].length))
      ) &&
      !(
        file ===
          "migrations/0400-bop-operations/0400_018_create_platform_publishing_mutation.sql" &&
        metadata.owner === "@bop/publishing" &&
        metadata.schema === "bop_publishing" &&
        match[1] === "platform_audit" &&
        match[2] === "matches_platform_template_publishing_audit" &&
        /^\s*\(/u.test(body.slice(match.index + match[0].length))
      ) &&
      !(
        file ===
          "migrations/0200-bop-identity-tenancy/0200_027_create_platform_actor_directory.sql" &&
        metadata.owner === "@bop/identity" &&
        metadata.schema === "bop_identity" &&
        match[1] === "platform_audit" &&
        match[2] === "matches_platform_actor_directory_audit" &&
        /^\s*\(/u.test(body.slice(match.index + match[0].length))
      ) &&
      !(
        [
          "migrations/0200-bop-identity-tenancy/0200_028_create_workforce_account_binding.sql",
          "migrations/0200-bop-identity-tenancy/0200_033_alter_workforce_account_binding_acceptance.sql",
        ].includes(file) &&
        metadata.owner === "@bop/identity" &&
        metadata.schema === "bop_identity" &&
        match[1] === "platform_audit" &&
        match[2] === "matches_workforce_account_binding_audit" &&
        /^\s*\(/u.test(body.slice(match.index + match[0].length))
      ) &&
      !(
        file ===
          "migrations/0200-bop-identity-tenancy/0200_032_create_workforce_onboarding_operation.sql" &&
        metadata.owner === "@bop/identity" &&
        metadata.schema === "bop_identity" &&
        match[1] === "platform_audit" &&
        match[2] === "matches_workforce_onboarding_operation_audit" &&
        /^\s*\(/u.test(body.slice(match.index + match[0].length))
      ) &&
      !(
        // WP-2423 item 8 ⑥ DEC-SINGLE-STORE-MENU: the single-store listing guard calls the
        // Organization owner's database read of the Brand's stores (2000_108), never its table.
        ((file === "migrations/2000-release-001/2000_109_create_menu_single_store_listing.sql" &&
          metadata.owner === "@rms/catalog" &&
          metadata.schema === "rms_catalog") ||
          (file ===
            "migrations/2000-release-001/2000_110_create_pricing_single_store_listing.sql" &&
            metadata.owner === "@rms/pricing" &&
            metadata.schema === "rms_pricing") ||
          (file ===
            "migrations/2000-release-001/2000_111_alter_recipe_review_single_store_listing.sql" &&
            metadata.owner === "@rms/recipe" &&
            metadata.schema === "rms_recipe") ||
          (file === "migrations/2000-release-001/2000_115_create_bundle_single_store_combo.sql" &&
            metadata.owner === "@rms/catalog" &&
            metadata.schema === "rms_catalog")) &&
        match[1] === "bop_tenant" &&
        match[2] === "brand_has_single_store" &&
        /^\s*\(/u.test(body.slice(match.index + match[0].length))
      ) &&
      !(
        // WP-2423 DEC-BRAND-MULTI-STORE-ONE-INSTALLATION segment 9: the listing guards call the
        // Organization owner's single-store read (2000_108) and the Permission owner's Brand Owner
        // authority read (2000_134), never their tables.
        [
          "migrations/2000-release-001/2000_135_alter_catalog_brand_owner_listing.sql:@rms/catalog:rms_catalog",
          "migrations/2000-release-001/2000_136_alter_pricing_brand_owner_listing.sql:@rms/pricing:rms_pricing",
          "migrations/2000-release-001/2000_137_alter_recipe_brand_owner_listing.sql:@rms/recipe:rms_recipe",
        ].includes(`${file}:${metadata.owner}:${metadata.schema}`) &&
        ((match[1] === "bop_tenant" && match[2] === "brand_has_single_store") ||
          (match[1] === "bop_permission" && match[2] === "actor_holds_brand_owner_authority")) &&
        /^\s*\(/u.test(body.slice(match.index + match[0].length))
      ) &&
      !(
        // WP-2423 (v15 2026-10-16): the sole-operator approval guards call the Organization
        // owner's database read of the Brand's sole-operator setting (2000_066), never its table.
        ((file ===
          "migrations/2000-release-001/2000_067_alter_store_configuration_sole_operator_setting_guard.sql" &&
          metadata.owner === "@rms/store" &&
          metadata.schema === "rms_store") ||
          (file ===
            "migrations/2000-release-001/2000_068_alter_receipt_template_sole_operator_setting_guard.sql" &&
            metadata.owner === "@rms/printing-device" &&
            metadata.schema === "rms_device") ||
          (file ===
            "migrations/2000-release-001/2000_070_alter_price_book_sole_operator_setting_guard.sql" &&
            metadata.owner === "@rms/pricing" &&
            metadata.schema === "rms_pricing") ||
          (file ===
            "migrations/2000-release-001/2000_071_alter_catalog_sole_operator_setting_guard.sql" &&
            metadata.owner === "@rms/catalog" &&
            metadata.schema === "rms_catalog") ||
          (file ===
            "migrations/2000-release-001/2000_072_alter_recipe_review_sole_operator_setting_guard.sql" &&
            metadata.owner === "@rms/recipe" &&
            metadata.schema === "rms_recipe") ||
          (file ===
            "migrations/2000-release-001/2000_073_alter_ordinary_refund_sole_operator_setting_guard.sql" &&
            metadata.owner === "@rms/payment" &&
            metadata.schema === "rms_payment") ||
          (file ===
            "migrations/2000-release-001/2000_074_create_option_price_sole_operator_approval.sql" &&
            metadata.owner === "@rms/pricing" &&
            metadata.schema === "rms_pricing") ||
          // WP-2423 M07: a sole owner's own staff role approval.
          (file ===
            "migrations/2000-release-001/2000_240_create_role_assignment_sole_operator_approval.sql" &&
            metadata.owner === "@bop/permission" &&
            metadata.schema === "bop_permission") ||
          // WP-2423 role presets: a sole owner's own role change approval.
          (file ===
            "migrations/2000-release-001/2000_321_create_role_administration_sole_operator_approval.sql" &&
            metadata.owner === "@bop/permission" &&
            metadata.schema === "bop_permission")) &&
        match[1] === "bop_tenant" &&
        (match[2] === "hold_brand_sole_operator_on" || match[2] === "brand_sole_operator_was_on") &&
        /^\s*\(/u.test(body.slice(match.index + match[0].length))
      ) &&
      !(
        file === "migrations/0300-bop-governance/0300_010_create_platform_permission.sql" &&
        metadata.owner === "@bop/permission" &&
        metadata.schema === "bop_permission" &&
        match[1] === "platform_audit" &&
        match[2] === "matches_platform_permission_audit" &&
        /^\s*\(/u.test(body.slice(match.index + match[0].length))
      ) &&
      !(
        [
          "platform_projection",
          "platform_audit",
          "platform_eventing",
          "bop_feature_control",
          "bop_publishing",
          "bop_media",
          "bop_task",
          "bop_notification",
          "bop_identity",
          "bop_membership",
          "bop_permission",
          "bop_workflow",
          "bop_tenant",
          "bop_operating_entity",
          "rms_catalog",
          "rms_fulfillment",
          "rms_kitchen",
          "rms_pricing",
          "rms_recipe",
          "rms_ordering",
          "rms_payment",
          "rms_device",
          "rms_reporting",
          "rms_store",
          "rms_dining",
          "rms_inventory",
          "rms_loyalty",
        ].includes(metadata.schema) && acceptedForeignReferences.has(`${match[1]}.${match[2]}`)
      )
    )
      diagnostics.push(
        diagnostic(
          "MIGRATION_SCHEMA_MISMATCH",
          file,
          `SQL references foreign schema ${match[1]}`,
          metadataKeys.length + 1,
        ),
      );
  for (const match of body.matchAll(
    /\bCREATE\s+SCHEMA\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-z][a-z0-9_]*)\b/giu,
  ))
    if (match[1] !== metadata.schema)
      diagnostics.push(
        diagnostic(
          "MIGRATION_SCHEMA_MISMATCH",
          file,
          `SQL creates foreign schema ${match[1]}`,
          metadataKeys.length + 1,
        ),
      );
}

function parseMigration(
  bytes: Buffer,
  relativePath: string,
  directoryNamespace: string,
  diagnostics: MigrationDiagnostic[],
): MigrationFile | null {
  const fileName = path.posix.basename(relativePath);
  const match = fileNamePattern.exec(fileName);
  if (!match || match[1] !== directoryNamespace || !allowedActions.has(match[3] ?? "")) {
    diagnostics.push(
      diagnostic(
        "MIGRATION_FILENAME_INVALID",
        relativePath,
        "migration filename does not match its namespace and closed grammar",
      ),
    );
    return null;
  }
  const sequence = Number.parseInt(match[2] ?? "0", 10);
  if (sequence < 1 || sequence > 999) {
    diagnostics.push(
      diagnostic(
        "MIGRATION_FILENAME_INVALID",
        relativePath,
        "migration sequence must be 001 through 999",
      ),
    );
    return null;
  }
  if (
    bytes.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf])) ||
    bytes.includes(0x0d) ||
    bytes.at(-1) !== 0x0a
  ) {
    diagnostics.push(
      diagnostic(
        "MIGRATION_METADATA_INVALID",
        relativePath,
        "migration must be UTF-8 without BOM, LF-only, and final-newline terminated",
      ),
    );
    return null;
  }
  let sql: string;
  try {
    sql = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    diagnostics.push(
      diagnostic("MIGRATION_METADATA_INVALID", relativePath, "migration is not valid UTF-8"),
    );
    return null;
  }
  const lines = sql.split("\n");
  const values = new Map<string, string>();
  for (const [index, key] of metadataKeys.entries()) {
    const header = /^-- ([a-z-]+): (.+)$/u.exec(lines[index] ?? "");
    if (!header || header[1] !== key) {
      diagnostics.push(
        diagnostic(
          "MIGRATION_METADATA_INVALID",
          relativePath,
          `expected ordered metadata field ${key}`,
          index + 1,
        ),
      );
      return null;
    }
    values.set(key, header[2] ?? "");
  }
  const owner = values.get("owner") ?? "";
  const schema = values.get("schema") ?? "";
  const phase = values.get("phase") ?? "";
  const risk = values.get("risk") ?? "";
  const recovery = values.get("recovery") ?? "";
  const lockTimeoutMs = parsePositiveInteger(
    values.get("lock-timeout-ms") ?? "",
    60_000,
    relativePath,
    7,
    diagnostics,
  );
  const statementTimeoutMs = parsePositiveInteger(
    values.get("statement-timeout-ms") ?? "",
    900_000,
    relativePath,
    8,
    diagnostics,
  );
  if (
    values.get("bop-rms-migration") !== "1" ||
    !ownerPattern.test(owner) ||
    !snakeCase.test(schema) ||
    !["expand", "migrate", "contract"].includes(phase) ||
    !["low", "medium", "high"].includes(risk) ||
    values.get("transaction") !== "required" ||
    !["forward-fix", "restore"].includes(recovery) ||
    lockTimeoutMs === null ||
    statementTimeoutMs === null
  ) {
    diagnostics.push(
      diagnostic(
        "MIGRATION_METADATA_INVALID",
        relativePath,
        "migration metadata contains an invalid closed value",
      ),
    );
    return null;
  }
  const expectedOwner = platformOwners.get(schema) ?? businessOwners.get(schema);
  if (schema === "public" || !expectedOwner) {
    diagnostics.push(
      diagnostic(
        "MIGRATION_OWNER_MISMATCH",
        relativePath,
        "business or public migrations require their separately authorized persistence contract",
        2,
      ),
    );
    return null;
  }
  if (expectedOwner !== owner)
    diagnostics.push(
      diagnostic(
        "MIGRATION_OWNER_MISMATCH",
        relativePath,
        `owner does not match the platform registry for ${schema}`,
        2,
      ),
    );
  const metadata: MigrationMetadata = {
    lockTimeoutMs,
    owner,
    phase: phase as MigrationMetadata["phase"],
    recovery: recovery as MigrationMetadata["recovery"],
    risk: risk as MigrationMetadata["risk"],
    schema,
    statementTimeoutMs,
  };
  validateSql(sql, relativePath, metadata, diagnostics);
  return {
    checksumSha256: createHash("sha256").update(bytes).digest("hex"),
    id: fileName.slice(0, -4),
    metadata,
    namespace: Number.parseInt(directoryNamespace, 10),
    relativePath,
    sequence,
    sql,
  };
}

export async function readMigrationCatalog(root: string): Promise<MigrationCatalog> {
  let canonicalRoot: string;
  try {
    canonicalRoot = await realpath(root);
  } catch {
    throw new MigrationOperationalError(
      "MIGRATION_ROOT_UNREADABLE",
      "repository root is not readable",
    );
  }
  const migrationsRoot = path.join(canonicalRoot, "migrations");
  const diagnostics: MigrationDiagnostic[] = [];
  const migrations: MigrationFile[] = [];
  const rootState = await safeState(migrationsRoot);
  if (rootState?.isSymbolicLink()) {
    diagnostics.push(
      diagnostic("SYMLINK_PATH", "migrations", "migration catalog must not be symbolic"),
    );
    return { diagnostics, migrations };
  }
  if (!rootState?.isDirectory()) {
    diagnostics.push(
      diagnostic("MIGRATION_BOOTSTRAP_MISSING", "migrations", "root migration catalog is missing"),
    );
    return { diagnostics, migrations };
  }
  const registryPath = path.join(migrationsRoot, "namespaces.json");
  try {
    if ((await lstat(registryPath)).isSymbolicLink())
      diagnostics.push(
        diagnostic(
          "SYMLINK_PATH",
          "migrations/namespaces.json",
          "namespace registry must not be symbolic",
        ),
      );
    else validateNamespaceRegistry(JSON.parse(await readFile(registryPath, "utf8")), diagnostics);
  } catch {
    diagnostics.push(
      diagnostic(
        "MIGRATION_NAMESPACE_UNKNOWN",
        "migrations/namespaces.json",
        "namespace registry is missing, unreadable, or invalid JSON",
      ),
    );
  }
  const entries = (await readdir(migrationsRoot, { withFileTypes: true })).sort((left, right) =>
    left.name.localeCompare(right.name, "en"),
  );
  const rootCaseConflicts = findCaseFoldConflicts(entries.map((entry) => entry.name));
  for (const entry of entries) {
    const previous = rootCaseConflicts.get(entry.name);
    if (previous)
      diagnostics.push(
        diagnostic(
          "CASE_CONFLICT",
          `migrations/${entry.name}`,
          `catalog entry conflicts with ${previous}`,
        ),
      );
    if (entry.name === "namespaces.json") continue;
    const directoryNamespace = namespaceByDirectory.get(entry.name);
    if (entry.isSymbolicLink()) {
      diagnostics.push(
        diagnostic(
          "SYMLINK_PATH",
          `migrations/${entry.name}`,
          "namespace directory must not be symbolic",
        ),
      );
      continue;
    }
    if (!directoryNamespace || !entry.isDirectory()) {
      diagnostics.push(
        diagnostic(
          "MIGRATION_NAMESPACE_UNKNOWN",
          `migrations/${entry.name}`,
          "catalog entry is not a closed namespace directory",
        ),
      );
      continue;
    }
    const directory = path.join(migrationsRoot, entry.name);
    const children = (await readdir(directory, { withFileTypes: true })).sort((left, right) =>
      left.name.localeCompare(right.name, "en"),
    );
    const childCaseConflicts = findCaseFoldConflicts(children.map((child) => child.name));
    for (const child of children) {
      const relativePath = `migrations/${entry.name}/${child.name}`;
      const previousChild = childCaseConflicts.get(child.name);
      if (previousChild)
        diagnostics.push(
          diagnostic(
            "CASE_CONFLICT",
            relativePath,
            `migration filename conflicts with ${previousChild}`,
          ),
        );
      if (child.isSymbolicLink()) {
        diagnostics.push(
          diagnostic("SYMLINK_PATH", relativePath, "migration file must not be symbolic"),
        );
        continue;
      }
      if (!child.isFile() || path.extname(child.name) !== ".sql") {
        diagnostics.push(
          diagnostic(
            "MIGRATION_FILENAME_INVALID",
            relativePath,
            "namespace entries must be .sql files",
          ),
        );
        continue;
      }
      try {
        const target = path.join(directory, child.name);
        const resolved = await realpath(target);
        if (!resolved.startsWith(`${migrationsRoot}${path.sep}`)) {
          diagnostics.push(
            diagnostic("PATH_ESCAPE", relativePath, "migration resolves outside the root catalog"),
          );
          continue;
        }
        const migration = parseMigration(
          await readFile(target),
          relativePath,
          directoryNamespace,
          diagnostics,
        );
        if (migration) migrations.push(migration);
      } catch {
        diagnostics.push(
          diagnostic("UNREADABLE_MIGRATION", relativePath, "migration file is unreadable"),
        );
      }
    }
  }
  migrations.sort(
    (left, right) =>
      left.namespace - right.namespace ||
      left.sequence - right.sequence ||
      left.relativePath.localeCompare(right.relativePath, "en"),
  );
  for (const migration of migrations) {
    const ceiling = closedModuleNamespaceCeilings.get(migration.namespace);
    if (ceiling !== undefined && migration.sequence > ceiling)
      diagnostics.push(
        diagnostic(
          "MIGRATION_NAMESPACE_CLOSED",
          migration.relativePath,
          "module namespaces are closed; add the migration to the current release namespace",
        ),
      );
  }
  const orders = new Map<string, string>();
  for (const migration of migrations) {
    const order = `${migration.namespace}:${migration.sequence}`;
    const previous = orders.get(order);
    if (previous)
      diagnostics.push(
        diagnostic(
          "MIGRATION_DUPLICATE_ORDER",
          migration.relativePath,
          `migration order duplicates ${previous}`,
        ),
      );
    else orders.set(order, migration.relativePath);
  }
  const bootstrap = migrations[0];
  if (
    !bootstrap ||
    bootstrap.id !== "0000_001_create_migration_history" ||
    bootstrap.relativePath !== "migrations/0000-platform/0000_001_create_migration_history.sql" ||
    bootstrap.metadata.owner !== "shared-infrastructure/platform-core" ||
    bootstrap.metadata.schema !== "platform_core"
  )
    diagnostics.push(
      diagnostic(
        "MIGRATION_BOOTSTRAP_MISSING",
        "migrations/0000-platform/0000_001_create_migration_history.sql",
        "the exact first migration-history bootstrap is required",
      ),
    );
  diagnostics.sort(compareDiagnostics);
  return { diagnostics, migrations };
}

export const canonicalMigrationNamespaces = expectedNamespaces;
