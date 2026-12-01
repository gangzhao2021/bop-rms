import { createHash } from "node:crypto";
import { appendFile, link, mkdir, open, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL, URL } from "node:url";
import { loadMigrationConnectionConfig } from "../../packages/database/src/index.ts";
import { createPostgresWorkflowDefinitionStore } from "../../packages/bop/workflow/src/index.ts";
import { createPostgresPublishingMutationStore } from "../../packages/bop/publishing/src/index.ts";
import { matchesPlatformWorkflow, platformWorkflows } from "./platform-workflows.mjs";
import { activePlannedMaintenance, readPlannedMaintenance } from "./pilot-ops-maintenance.mjs";
import { loadServedStoreDirectories } from "./pilot-served-stores.mjs";
import { uuidV7 } from "./permission-catalog-install.mjs";
import {
  commitPlannedRelease,
  derivedReference,
  failureLine,
  operationInstant,
  orderBinding,
  planWorkflowRelease,
  readExistingBinding,
  runtimeFileName,
  workflowRuntimeFile,
  writePrivateFileAtomically,
} from "./workflow-release-install.mjs";

/**
 * WP-2423 / DEC-WORKFLOW-DEFINITION-UPGRADE: moves a Brand's released Platform Workflows to the
 * repository's current definitions and rebinds every Store of that Brand this installation serves,
 * so a release that changes the pickup, dine-in, further-round or cancellation rules no longer
 * waits for a developer's hand patch (during which paid pickup orders refunded themselves).
 *
 *   node --import ./tooling/environment/register-workspace-typescript.mjs \
 *     tooling/environment/workflow-definition-upgrade.mjs plan|apply <runtime directory>
 *     --env-file <migration env> --confirm-target <environment>:<database> --tenant <uuid>
 *     --brand <uuid> --operator <uuid> --approved-by <uuid> --approval-evidence <uuid>
 *     --operation <uuidv7>
 *   node … workflow-definition-upgrade.mjs new-operation
 *
 * `plan` runs the whole database part in a transaction it rolls back and prints what would change:
 * each family (from → to version, or why it stays), each Store's binding files and every refusal.
 * Nothing is written. `apply` does the same, commits, and only then replaces each changed binding
 * file atomically, keeping the previous ones (hard links) and a `record.json` in a new owner-only
 * `workflow-upgrade-<time>/` directory and appending one line to `workflow-upgrade-log.jsonl`. It
 * runs only inside a planned update window (`maintenance start`); the services read their binding
 * files when they start, so the restart follows straight away.
 *
 * In one transaction, holding the Brand's Workflow fence (submission, payment, acceptance and
 * release wait for it), for each release whose family differs from the repository: the next
 * Draft and Published versions of the same family through the Workflow owner store and a new
 * Publishing release that supersedes the current one (history is never edited). Orders are not
 * pinned to a version: every later step resolves the Brand's current one, so paid, accepted and
 * in-kitchen orders and open tables carry on under the new definition. Refused, writing nothing:
 *
 * - `WORKFLOW_UPGRADE_WOULD_STRAND_ORDERS`: the new definition drops a step (state and action) the
 *   old one had, so an order already in that state could not move on.
 * - `WORKFLOW_UPGRADE_BINDING_UNAVAILABLE`: the services could not bind the new order definition.
 * - `WORKFLOW_UPGRADE_ORDERS_IN_FLIGHT`: a round taken under the old version in the last 48 hours
 *   is neither accepted, closed nor cancelled. Its guest's payment start checks the version the
 *   round was taken under, so it would be refused. Pause ordering and wait (or accept/close them).
 * - `WORKFLOW_UPGRADE_STORE_ON_OTHER_PURPOSE`, `WORKFLOW_UPGRADE_BINDING_CONFLICT`,
 *   `WORKFLOW_UPGRADE_BINDING_UNREADABLE`, `WORKFLOW_UPGRADE_PROFILE_MISMATCH`: a Store's files do
 *   not name this family; a person looks.
 * - `WORKFLOW_UPGRADE_DUPLICATE_FAMILIES`, `WORKFLOW_UPGRADE_NO_STORE`,
 *   `WORKFLOW_UPGRADE_OPERATION_NOT_FRESH`, `WORKFLOW_UPGRADE_NOT_IN_UPDATE_WINDOW`,
 *   `WORKFLOW_UPGRADE_TARGET_NOT_CONFIRMED`, `WORKFLOW_UPGRADE_APPROVER_NOT_INDEPENDENT`.
 *
 * Idempotent: rerunning the same `--operation` finds its own versions (`AlreadyApplied`) and
 * finishes any file an interruption left; a new operation finds the families current (`UpToDate`)
 * and rewrites only files still naming an earlier version of the same family.
 */
const require = createRequire(new URL("../../packages/database/package.json", import.meta.url));
const pg = require("pg");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const flagNames = Object.freeze({
  "--env-file": "envFile",
  "--confirm-target": "confirmTarget",
  "--tenant": "tenantReference",
  "--brand": "brandReference",
  "--operator": "operatorReference",
  "--approved-by": "approvedByReference",
  "--approval-evidence": "approvalEvidenceReference",
  "--operation": "operationReference",
});
const usage =
  "usage: workflow-definition-upgrade plan|apply <runtime directory> " +
  Object.keys(flagNames).join(" <value> ") +
  " <value>";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const uuidV7Pattern = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const freshnessMs = 15 * 60 * 1000;
/** Rounds older than this cannot start a payment any more (payment windows are minutes). */
export const IN_FLIGHT_LOOKBACK_HOURS = 48;
const PROFILE_FILE = "internal-test-profile.json";
const LOG_FILE = "workflow-upgrade-log.jsonl";

/** A refusal: a fixed code plus details that name only releases, files, Stores and counts. */
export class WorkflowUpgradeError extends Error {
  constructor(code, details = {}) {
    super(code);
    this.name = "WorkflowUpgradeError";
    this.details = Object.freeze(details);
  }
}
const refuse = (code, details) => {
  throw new WorkflowUpgradeError(code, details);
};

export function parseUpgradeArguments(args) {
  const [mode, directory, ...rest] = args;
  if (!["plan", "apply"].includes(mode) || typeof directory !== "string" || directory === "")
    throw new Error(usage);
  const values = {};
  for (let index = 0; index < rest.length; index += 2) {
    const name = flagNames[rest[index]],
      value = rest[index + 1];
    if (
      !Object.hasOwn(flagNames, rest[index]) ||
      typeof value !== "string" ||
      value.startsWith("--") ||
      Object.hasOwn(values, name)
    )
      throw new Error(usage);
    values[name] = value;
  }
  if (Object.keys(values).length !== Object.keys(flagNames).length) throw new Error(usage);
  if (
    [
      values.tenantReference,
      values.brandReference,
      values.operatorReference,
      values.approvedByReference,
      values.approvalEvidenceReference,
    ].some((value) => !uuid.test(value)) ||
    !uuidV7Pattern.test(values.operationReference)
  )
    throw new Error(usage);
  if (values.operatorReference === values.approvedByReference)
    refuse("WORKFLOW_UPGRADE_APPROVER_NOT_INDEPENDENT");
  return Object.freeze({ mode, directory: path.resolve(directory), ...values });
}

/** The steps (state and action) a definition lets an order take. */
const steps = (definition) =>
  new Set(definition.transitions.map((t) => JSON.stringify([t.currentState, t.action])));

/**
 * Every step of the old definition must still exist: an order sitting in a state the new one no
 * longer moves out of would be stuck for good (its next step resolves the new version). The new
 * order definition must also give the services a binding.
 */
export function requireCompatibleSuccessor(release, previous, next) {
  const kept = steps(next);
  const dropped = [...steps(previous)].filter((step) => !kept.has(step));
  if (dropped.length > 0)
    refuse("WORKFLOW_UPGRADE_WOULD_STRAND_ORDERS", {
      release,
      steps: dropped.map((step) => JSON.parse(step).join(" ")),
    });
  if (platformWorkflows[release].binding !== undefined)
    try {
      orderBinding(next);
    } catch {
      refuse("WORKFLOW_UPGRADE_BINDING_UNAVAILABLE", { release });
    }
}

/** Status of the Brand's one family against the repository, before anything is written. */
export function familyStatus(release, family, operationReference, at) {
  if (family === null) return "NotInstalled";
  const { definition } = family;
  if (
    family.operationReference ===
    derivedReference(operationReference, "upgrade:" + release + ":workflow-published")
  )
    return "AlreadyApplied";
  if (
    definition.lifecycle === "Published" &&
    definition.effectiveFrom <= at &&
    matchesPlatformWorkflow(definition)
  )
    return "UpToDate";
  return "Upgrade";
}

/**
 * The Store runtime directories of this Brand that this installation serves: its own and each in
 * `stores.json`. A Store's profile must name the database being changed.
 */
export async function brandStores(directory, { tenantReference, brandReference, database }) {
  const relatives = ["", ...(await loadServedStoreDirectories(directory))];
  const stores = [];
  for (const relative of relatives) {
    const storeDirectory = path.join(directory, relative);
    let profile;
    try {
      profile = JSON.parse(await readFile(path.join(storeDirectory, PROFILE_FILE), "utf8"));
    } catch (error) {
      if (error?.code === "ENOENT" && relative !== "") continue;
      refuse("WORKFLOW_UPGRADE_PROFILE_UNREADABLE", { store: relative || "." });
    }
    const binding = profile?.binding;
    if (binding?.tenantReference !== tenantReference || binding?.brandReference !== brandReference)
      continue;
    if (profile.database !== database || !uuid.test(String(binding.storeReference)))
      refuse("WORKFLOW_UPGRADE_PROFILE_MISMATCH", { store: relative || "." });
    stores.push(
      Object.freeze({
        directory: storeDirectory,
        name: relative || ".",
        environment: profile.environment,
        storeReference: binding.storeReference,
      }),
    );
  }
  if (stores.length === 0) refuse("WORKFLOW_UPGRADE_NO_STORE");
  return Object.freeze(stores);
}

/** The binding files of each Store as they are now (read before anything is written). */
async function readStoreFiles(stores) {
  const files = [];
  for (const store of stores)
    for (const release of Object.keys(platformWorkflows)) {
      const file = path.join(store.directory, runtimeFileName(release));
      let existing;
      try {
        existing = await readExistingBinding(file);
      } catch {
        refuse("WORKFLOW_UPGRADE_BINDING_UNREADABLE", { store: store.name, release });
      }
      files.push({ store, release, file, existing });
    }
  return files;
}

const namedVersion = (file) =>
  file?.workflow?.payment?.workflowVersionReference ?? file?.definition?.versionReference;

/**
 * What happens to one Store file: left alone when it already names the Brand's version (or the
 * Store has no such file: it does not run that order type), rewritten when it names an earlier
 * version of the same family, refused otherwise.
 */
export function classifyStoreFile(entry, family, scope) {
  const { existing, release, store } = entry;
  if (existing === null || family === null) return "Absent";
  const workflow = platformWorkflows[release];
  const purposeCode = existing.workflow?.purposeCode ?? existing.definition?.purposeCode;
  if (purposeCode !== workflow.purposeCode)
    refuse("WORKFLOW_UPGRADE_STORE_ON_OTHER_PURPOSE", { store: store.name, release });
  if (
    existing.database !== scope.database ||
    existing.scope?.tenantReference !== scope.tenantReference ||
    existing.scope?.brandReference !== scope.brandReference ||
    existing.scope?.storeReference !== store.storeReference ||
    (existing.release !== undefined && existing.release !== release)
  )
    refuse("WORKFLOW_UPGRADE_BINDING_CONFLICT", { store: store.name, release });
  const version = namedVersion(existing);
  if (version === family.target.versionReference) return "Unchanged";
  if (family.versions.includes(version)) return "Rewrite";
  return refuse("WORKFLOW_UPGRADE_BINDING_CONFLICT", { store: store.name, release });
}

const scoped = (client, tenant, brand, store = "") =>
  client.query(
    "SELECT set_config('bop.tenant_id',$1,true),set_config('bop.brand_id',$2,true),set_config('bop.store_id',$3,true)",
    [tenant, brand, store],
  );

/**
 * Rounds of this Store taken under one of these families in the last 48 hours that are neither
 * accepted, closed nor cancelled: their payment start still names the version they were taken
 * under. Read with the Store selected (every table here is Store-scoped), so a missing grant or
 * policy fails the run instead of counting nothing.
 */
export async function countRoundsInFlight(client, options, storeReference, workflowIds, at) {
  if (workflowIds.length === 0) return 0;
  await scoped(client, options.tenantReference, options.brandReference, storeReference);
  const since = new Date(Date.parse(at) - IN_FLIGHT_LOOKBACK_HOURS * 3_600_000).toISOString();
  const found = await client.query(
    "SELECT count(*)::int AS n FROM rms_inventory.submission_final_validation v " +
      "LEFT JOIN rms_ordering.order_batch b ON b.brand_id=v.brand_id AND b.store_id=v.store_id AND b.order_id=v.order_id AND b.submission_id=v.submission_id " +
      "WHERE v.tenant_id=$1 AND v.brand_id=$2 AND v.store_id=$3 AND v.workflow_id::text=ANY($4::text[]) AND v.observed_at>$5 " +
      "AND NOT EXISTS (SELECT 1 FROM rms_ordering.order_acceptance_record a WHERE a.brand_id=v.brand_id AND a.store_id=v.store_id AND a.order_batch_id=b.order_batch_id) " +
      "AND NOT EXISTS (SELECT 1 FROM rms_ordering.order_termination_record t WHERE t.brand_id=v.brand_id AND t.store_id=v.store_id AND t.order_id=v.order_id) " +
      "AND NOT EXISTS (SELECT 1 FROM rms_ordering.order_batch_checkout_cancellation c WHERE c.brand_id=v.brand_id AND c.store_id=v.store_id AND c.submission_id=v.submission_id)",
    [options.tenantReference, options.brandReference, storeReference, workflowIds, since],
  );
  return found.rows[0].n;
}

const brandOwner = (client, options) =>
  createPostgresWorkflowDefinitionStore(
    { run: (work) => work(client) },
    {
      tenantReference: options.tenantReference,
      brandReference: options.brandReference,
      storeReference: null,
    },
  );

/**
 * The database part, in the caller's transaction: what each family is, the refusals, the writes,
 * and a check that every Store of the Brand now resolves and validates the new version. Returns
 * per release the status, the version it moved from and the version it now serves.
 */
export async function upgradeBrandWorkflows(client, options, stores, now = () => Date.now()) {
  const at = operationInstant(options.operationReference),
    observedAt = new Date(now()).toISOString();
  await scoped(client, options.tenantReference, options.brandReference);
  // Purpose locks first (as every family write takes them), then the Brand's fence.
  const found = [];
  for (const [release, workflow] of Object.entries(platformWorkflows)) {
    const families = await brandOwner(client, options).familiesOfPurpose(workflow);
    if (families.length > 1) refuse("WORKFLOW_UPGRADE_DUPLICATE_FAMILIES", { release });
    const family = families[0] ?? null;
    found.push({
      release,
      family,
      status: familyStatus(release, family, options.operationReference, at),
    });
  }
  const age = now() - Date.parse(at);
  if (found.some((entry) => entry.status === "Upgrade") && (age < 0 || age > freshnessMs))
    refuse("WORKFLOW_UPGRADE_OPERATION_NOT_FRESH");
  await scoped(client, options.tenantReference, options.brandReference);
  await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
    "WorkflowDefinitionFence:" + options.tenantReference + ":" + options.brandReference,
  ]);
  const plans = new Map();
  for (const entry of found.filter((e) => e.status === "Upgrade")) {
    const previous = entry.family.definition;
    const publisher = createPostgresPublishingMutationStore(
      { run: (work) => work(client) },
      options.tenantReference,
      { kind: "Brand", brandReference: options.brandReference, storeReference: null },
    );
    const head = (
      await publisher.resolveCurrentRelease({
        familyReference: previous.workflowReference,
        configurationType: "WORKFLOW_DEFINITION",
        purposeCode: "WORKFLOW_PUBLICATION",
        observedAt,
      })
    ).release;
    const plan = planWorkflowRelease(
      { ...options, release: entry.release },
      platformWorkflows[entry.release],
      { previous, head },
    );
    requireCompatibleSuccessor(entry.release, previous, plan.published);
    plans.set(entry.release, plan);
  }
  const upgradedOrderFamilies = found
    .filter((e) => plans.has(e.release) && platformWorkflows[e.release].binding !== undefined)
    .map((e) => e.family.definition.workflowReference);
  const inFlight = [];
  for (const store of stores) {
    const rounds = await countRoundsInFlight(
      client,
      options,
      store.storeReference,
      upgradedOrderFamilies,
      observedAt,
    );
    if (rounds > 0) inFlight.push({ store: store.name, rounds });
  }
  await scoped(client, options.tenantReference, options.brandReference);
  if (inFlight.length > 0) refuse("WORKFLOW_UPGRADE_ORDERS_IN_FLIGHT", { stores: inFlight });
  for (const [release, plan] of plans)
    await commitPlannedRelease(client, plan, { ...options, release });
  const results = [];
  for (const entry of found) {
    if (entry.family === null) {
      results.push({ release: entry.release, status: "NotInstalled", family: null });
      continue;
    }
    const target = plans.get(entry.release)?.published ?? entry.family.definition;
    await scoped(client, options.tenantReference, options.brandReference);
    const versions = (
      await client.query(
        "SELECT version_id::text AS version FROM bop_workflow.workflow_definition_version WHERE tenant_id=$1 AND brand_id=$2 AND workflow_id=$3 AND lifecycle<>'Draft' ORDER BY version_number",
        [options.tenantReference, options.brandReference, target.workflowReference],
      )
    ).rows.map((row) => row.version);
    results.push({
      release: entry.release,
      status: entry.status === "Upgrade" ? "Upgraded" : entry.status,
      fromVersion: entry.family.definition.versionReference,
      family: { target, versions },
    });
  }
  // What the services will do after the restart: each Store resolves and validates the version
  // its new files name. A family that cannot serve leaves the transaction to roll back.
  for (const store of stores)
    for (const result of results.filter((r) => r.family !== null)) {
      const { purposeCode, applicabilityCode } = platformWorkflows[result.release];
      const owner = createPostgresWorkflowDefinitionStore(
        { run: (work) => work(client) },
        {
          tenantReference: options.tenantReference,
          brandReference: options.brandReference,
          storeReference: store.storeReference,
        },
      );
      const resolved = await owner.resolveCurrent({ purposeCode, applicabilityCode, observedAt });
      if (resolved.definition.versionReference !== result.family.target.versionReference)
        refuse("WORKFLOW_UPGRADE_NOT_SERVED", { store: store.name, release: result.release });
      await owner.validatePublication(result.family.target.versionReference, observedAt);
    }
  await scoped(client, options.tenantReference, options.brandReference);
  return Object.freeze(results);
}

const sha256 = (text) => "sha256:" + createHash("sha256").update(text).digest("hex");

/** Owner-only file that must not exist yet. */
async function writeNewPrivateFile(file, text) {
  const handle = await open(file, "wx", 0o600);
  try {
    await handle.writeFile(text);
    await handle.sync();
  } finally {
    await handle.close();
  }
}

/** The whole command: refusals before any write, then the database, then the files. */
export async function runWorkflowDefinitionUpgrade(args, now = () => Date.now()) {
  const options = parseUpgradeArguments(args);
  const config = await loadMigrationConnectionConfig(root, options.envFile);
  if (options.confirmTarget !== `${config.environment}:${config.database}`)
    refuse("WORKFLOW_UPGRADE_TARGET_NOT_CONFIRMED");
  if (
    options.mode === "apply" &&
    activePlannedMaintenance(await readPlannedMaintenance(options.directory), now()) === null
  )
    refuse("WORKFLOW_UPGRADE_NOT_IN_UPDATE_WINDOW");
  const scope = {
    tenantReference: options.tenantReference,
    brandReference: options.brandReference,
    database: config.database,
  };
  const stores = await brandStores(options.directory, scope);
  const files = await readStoreFiles(stores);
  const client = new pg.Client({
    application_name: "bop-rms-workflow-upgrade",
    connectionTimeoutMillis: 10_000,
    database: config.database,
    host: config.host,
    password: config.password,
    port: config.port,
    ssl: config.ssl,
    user: config.user,
  });
  await client.connect();
  let results, changes;
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    results = await upgradeBrandWorkflows(client, options, stores, now);
    const byRelease = new Map(results.map((result) => [result.release, result]));
    // Before the commit, so a refused file changes nothing in the database either.
    changes = files.map((entry) => {
      const family = byRelease.get(entry.release).family;
      const action = classifyStoreFile(entry, family, scope);
      const next =
        action === "Rewrite"
          ? JSON.stringify(
              workflowRuntimeFile(
                { published: family.target },
                {
                  environment: entry.existing.environment,
                  database: entry.existing.database,
                  scope: entry.existing.scope,
                  operationReference: options.operationReference,
                  release: entry.release,
                },
              ),
              null,
              2,
            ) + "\n"
          : null;
      return { ...entry, action, next };
    });
    await client.query(options.mode === "apply" ? "COMMIT" : "ROLLBACK");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    await client.end().catch(() => undefined);
  }
  const report = {
    mode: options.mode === "apply" ? "Applied" : "DryRun",
    releases: results.map(({ release, status, fromVersion, family }) => ({
      release,
      status,
      ...(family === null ? {} : { fromVersion, toVersion: family.target.versionReference }),
    })),
    stores: stores.map((store) => ({
      store: store.name,
      files: changes
        .filter((c) => c.store === store && c.action !== "Absent")
        .map((c) => ({
          file: path.basename(c.file),
          action:
            c.action === "Rewrite"
              ? options.mode === "apply"
                ? "Rewritten"
                : "Rewrite"
              : c.action,
          fromVersion: namedVersion(c.existing),
          toVersion: byReleaseTarget(results, c.release),
        })),
    })),
  };
  const rewrites = changes.filter((c) => c.action === "Rewrite");
  report.restartRequired = rewrites.length > 0;
  if (
    options.mode !== "apply" ||
    (rewrites.length === 0 && !results.some((result) => result.status === "Upgraded"))
  )
    return report;
  // The database is committed; files follow. Previous files are kept before any is replaced.
  const stamp = new Date(now()).toISOString().replace(/[:.]/gu, "-");
  const recordDirectory = path.join(options.directory, "workflow-upgrade-" + stamp);
  await mkdir(recordDirectory, { mode: 0o700 });
  const kept = [];
  for (const [index, change] of rewrites.entries()) {
    const copy = `${index}-${path.basename(path.dirname(change.file))}-${path.basename(change.file)}`;
    await link(change.file, path.join(recordDirectory, copy));
    kept.push({
      store: change.store.name,
      file: path.basename(change.file),
      previous: copy,
      before: sha256(await readFile(change.file, "utf8")),
      after: sha256(change.next),
    });
  }
  const record = {
    schemaVersion: 1,
    operationReference: options.operationReference,
    operatorReference: options.operatorReference,
    approvedByReference: options.approvedByReference,
    approvalEvidenceReference: options.approvalEvidenceReference,
    tenantReference: options.tenantReference,
    brandReference: options.brandReference,
    database: config.database,
    recordedAt: new Date(now()).toISOString(),
    releases: report.releases,
    files: kept,
  };
  await writeNewPrivateFile(
    path.join(recordDirectory, "record.json"),
    JSON.stringify(record, null, 2) + "\n",
  );
  for (const change of rewrites) await writePrivateFileAtomically(change.file, change.next);
  await appendFile(
    path.join(options.directory, LOG_FILE),
    JSON.stringify({
      recordedAt: record.recordedAt,
      operationReference: options.operationReference,
      brandReference: options.brandReference,
      record: path.basename(recordDirectory),
      releases: report.releases.map((r) => r.release + ":" + r.status),
      files: kept.length,
    }) + "\n",
    { mode: 0o600 },
  );
  report.record = path.basename(recordDirectory);
  return report;
}

const byReleaseTarget = (results, release) =>
  results.find((r) => r.release === release)?.family?.target.versionReference;

/** What a refusal prints: its code and its details (releases, files, Stores, counts). */
export function upgradeFailureLine(error) {
  if (error instanceof WorkflowUpgradeError)
    return [
      error.message,
      ...(Object.keys(error.details).length > 0 ? [JSON.stringify(error.details)] : []),
    ].join(" ");
  return failureLine(error);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  (process.argv.length === 3 && process.argv[2] === "new-operation"
    ? Promise.resolve({ operationReference: uuidV7() })
    : runWorkflowDefinitionUpgrade(process.argv.slice(2))
  ).then(
    (result) => process.stdout.write(JSON.stringify(result) + "\n"),
    (error) => {
      process.stderr.write(upgradeFailureLine(error) + "\n");
      process.exitCode = 1;
    },
  );
}
