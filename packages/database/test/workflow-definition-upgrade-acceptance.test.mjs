import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path, { join } from "node:path";
import { URL } from "node:url";
import pg from "pg";
import { it } from "vitest";
import { createPostgresWorkflowDefinitionStore } from "../../bop/workflow/src/index.ts";
import { renderPilotAclSql } from "../../../tooling/environment/pilot-acl-render.mjs";
import { startPlannedMaintenance } from "../../../tooling/environment/pilot-ops-maintenance.mjs";
import { readInternalWorkflowReadiness } from "../../../tooling/environment/pilot-workflow-readiness.mjs";
import { withIsolatedDatabase } from "../test-support/isolated-database.mjs";
import {
  commitPlannedRelease,
  planWorkflowRelease,
  runtimeFileName,
  workflowRuntimeFile,
} from "../../../tooling/environment/workflow-release-install.mjs";
import {
  countRoundsInFlight,
  runWorkflowDefinitionUpgrade,
} from "../../../tooling/environment/workflow-definition-upgrade.mjs";
import {
  matchesPlatformWorkflow,
  platformWorkflows,
} from "../../../tooling/environment/platform-workflows.mjs";

/**
 * WP-2423 / DEC-WORKFLOW-DEFINITION-UPGRADE: after a release changes a Platform Workflow, the
 * operator command moves the Brand to the new version and rebinds its Stores in one planned update
 * window, and the services' restricted role serves exactly what the new binding files name.
 */
const { Client } = pg;
const id = (n) => "0190999a-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const tenant = id(1);
const root = path.resolve(import.meta.dirname, "../../..");
const operationAt = (at, n) => {
  const hex = at.toString(16).padStart(12, "0");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-7000-8000-${n.toString(16).padStart(12, "0")}`;
};
async function inTransaction(client, work) {
  await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
  try {
    const result = await work();
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}
const count = async (client, table) =>
  (await client.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n;
const counts = async (client) => [
  await count(client, "bop_workflow.workflow_definition_version"),
  await count(client, "bop_publishing.publishing_mutation_record"),
  await count(client, "platform_audit.audit_record"),
];
/** Roles holding exactly the rendered pilot ACL; the services' reads run as `api`. */
async function pilotRoles(admin, runId) {
  const api = "wp2423_wfu_" + runId,
    worker = "wp2423_wfu_w_" + runId;
  for (const name of [api, worker])
    await admin.query(
      "CREATE ROLE " + name + " NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE",
    );
  const spec = new URL("../../../docs/spec/", import.meta.url);
  const matrices = await Promise.all(
    ["pilot-acl-matrix.json", "pilot-acl-additions.json"].map(async (file) =>
      JSON.parse(await readFile(new URL(file, spec), "utf8")),
    ),
  );
  await admin.query(renderPilotAclSql(matrices, { api, worker }));
  return {
    api,
    drop: async () => {
      for (const name of [api, worker]) {
        await admin.query("DROP OWNED BY " + name).catch(() => undefined);
        await admin.query("DROP ROLE IF EXISTS " + name).catch(() => undefined);
      }
    },
  };
}
const restrictedRunner = (context, role) => ({
  async run(work) {
    const client = new Client(context.clientConfig);
    await client.connect();
    try {
      await client.query("BEGIN");
      await client.query("SET LOCAL ROLE " + role);
      await client.query("SET LOCAL statement_timeout = '20s'");
      const result = await work({
        query: (sql, values) => client.query(sql, values && [...values]),
      });
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      await client.end();
    }
  },
});
/** The definitions as an earlier release shipped them: no payment while an order is Ready. */
const earlier = (release) => ({
  ...platformWorkflows[release],
  transitions: platformWorkflows[release].transitions.filter(
    (t) => !(t.currentState === "Ready" && t.action === "CreatePaymentIntent"),
  ),
});

/**
 * A runtime directory serving `stores` (the first is the installation's own, the rest under
 * `stores/`), each with its profile and the binding files of the installed releases.
 */
async function runtime(directory, database, brand, stores, installed) {
  const relatives = stores.slice(1).map((_, index) => "stores/s" + (index + 1));
  await writeFile(
    join(directory, "stores.json"),
    JSON.stringify({ schemaVersion: 1, stores: relatives }),
  );
  const folders = [directory, ...relatives.map((relative) => join(directory, relative))];
  for (const [index, folder] of folders.entries()) {
    await mkdir(folder, { recursive: true });
    const scope = { tenantReference: tenant, brandReference: brand, storeReference: stores[index] };
    await writeFile(
      join(folder, "internal-test-profile.json"),
      JSON.stringify({ environment: "InternalTest", database, binding: scope }),
    );
    for (const [release, plan] of Object.entries(installed))
      await writeFile(
        join(folder, runtimeFileName(release)),
        JSON.stringify(
          workflowRuntimeFile(plan, {
            environment: "InternalTest",
            database,
            scope,
            operationReference: id(90),
            release,
          }),
        ),
        { mode: 0o600 },
      );
  }
  return folders;
}

const named = async (file) => {
  const value = JSON.parse(await readFile(file, "utf8"));
  return value.workflow?.payment?.workflowVersionReference ?? value.definition.versionReference;
};

it("moves a Brand to the changed definitions in the update window, rebinds every Store, and the restricted role serves only the new version", async () => {
  await withIsolatedDatabase({ caseId: "wp2423_wfupgrade" }, async (context) => {
    const admin = new Client(context.clientConfig);
    await admin.connect();
    const roles = await pilotRoles(admin, context.runId);
    const directory = await mkdtemp(join(tmpdir(), "bop-workflow-upgrade-"));
    try {
      const envFile = join(root, ".local", "wp0024-" + context.runId, "upgrade-migrate.env");
      writeFileSync(
        envFile,
        readFileSync(context.clientConfig.envFile, "utf8").replace(
          /^BOP_RMS_POSTGRES_DB=.*$/mu,
          "BOP_RMS_POSTGRES_DB=" + context.databaseName,
        ),
        { mode: 0o600 },
      );
      const brand = id(2),
        stores = [id(3), id(4)];
      // Installed ten minutes ago: Pickup and DineIn as an earlier release shipped them, the
      // further round and the cancellation as the repository has them now.
      const installedAt = Date.now() - 10 * 60_000;
      const installed = {};
      for (const [n, release] of Object.keys(platformWorkflows).entries()) {
        const planned = {
          release,
          tenantReference: tenant,
          brandReference: brand,
          operatorReference: id(5),
          approvedByReference: id(6),
          approvalEvidenceReference: id(7),
          operationReference: operationAt(installedAt + n, n + 1),
        };
        const workflow =
          release.startsWith("OrderFulfillment") && release !== "OrderFulfillmentAdditionalRound"
            ? earlier(release)
            : platformWorkflows[release];
        installed[release] = (
          await inTransaction(admin, () =>
            commitPlannedRelease(admin, planWorkflowRelease(planned, workflow), planned),
          )
        ).plan;
      }
      assert.equal(matchesPlatformWorkflow(installed.OrderFulfillmentPickup.published), false);
      const folders = await runtime(directory, context.databaseName, brand, stores, installed);
      // Another Brand served by the same installation is never touched.
      await mkdir(join(directory, "stores", "other"), { recursive: true });
      await writeFile(
        join(directory, "stores.json"),
        JSON.stringify({ schemaVersion: 1, stores: ["stores/s1", "stores/other"] }),
      );
      await writeFile(
        join(directory, "stores", "other", "internal-test-profile.json"),
        JSON.stringify({
          environment: "InternalTest",
          database: context.databaseName,
          binding: { tenantReference: tenant, brandReference: id(30), storeReference: id(31) },
        }),
      );

      const operation = operationAt(Date.now(), 50);
      const command = (mode, op = operation) =>
        runWorkflowDefinitionUpgrade([
          mode,
          directory,
          ...Object.entries({
            "--env-file": envFile,
            "--confirm-target": "test:" + context.databaseName,
            "--tenant": tenant,
            "--brand": brand,
            "--operator": id(5),
            "--approved-by": id(6),
            "--approval-evidence": id(8),
            "--operation": op,
          }).flat(),
        ]);
      const pickupFile = (folder) => join(folder, runtimeFileName("OrderFulfillmentPickup"));
      const oldPickup = installed.OrderFulfillmentPickup.published.versionReference;
      const before = await counts(admin);
      const originals = await Promise.all(folders.map((f) => readFile(pickupFile(f), "utf8")));

      // The plan says what would change and changes nothing.
      const plan = await command("plan");
      assert.equal(plan.mode, "DryRun");
      assert.deepEqual(
        plan.releases.map((r) => [r.release, r.status]),
        [
          ["UnpaidDineInBatchCancellation", "UpToDate"],
          ["OrderFulfillmentPickup", "Upgraded"],
          ["OrderFulfillmentDineIn", "Upgraded"],
          ["OrderFulfillmentAdditionalRound", "UpToDate"],
        ],
      );
      assert.equal(plan.releases[1].fromVersion, oldPickup);
      assert.deepEqual(
        plan.stores.map((s) => [s.store, s.files.map((f) => [f.file, f.action])]),
        [".", "stores/s1"].map((store) => [
          store,
          [
            ["cancellation-workflow-draft-result.json", "Unchanged"],
            ["internal-test-workflow-Pickup.json", "Rewrite"],
            ["internal-test-workflow-DineIn.json", "Rewrite"],
            ["internal-test-workflow-AdditionalRelease.json", "Unchanged"],
          ],
        ]),
      );
      assert.equal(plan.restartRequired, true);
      assert.deepEqual(await counts(admin), before);
      assert.deepEqual(
        await Promise.all(folders.map((f) => readFile(pickupFile(f), "utf8"))),
        originals,
      );

      // Only inside a planned update window.
      await assert.rejects(command("apply"), { message: "WORKFLOW_UPGRADE_NOT_IN_UPDATE_WINDOW" });
      assert.deepEqual(await counts(admin), before);
      await startPlannedMaintenance(directory, { reason: "workflow upgrade" });

      const applied = await command("apply");
      assert.equal(applied.mode, "Applied");
      assert.equal(applied.restartRequired, true);
      const newPickup = applied.releases[1].toVersion;
      assert.notEqual(newPickup, oldPickup);
      // Two versions and four Publishing steps per moved family; history is only added to.
      const after = await counts(admin);
      assert.deepEqual(after.slice(0, 2), [before[0] + 4, before[1] + 8]);
      assert.ok(after[2] > before[2]);
      for (const folder of folders) {
        assert.equal(await named(pickupFile(folder)), newPickup);
        assert.equal((await stat(pickupFile(folder))).mode & 0o777, 0o600);
      }
      assert.equal(
        (await readFile(join(directory, "stores", "other", "internal-test-profile.json"), "utf8"))
          .length > 0,
        true,
      );
      // The previous files are kept with a record, and one log line is added.
      const record = join(directory, applied.record);
      assert.equal((await stat(record)).mode & 0o777, 0o700);
      const kept = JSON.parse(await readFile(join(record, "record.json"), "utf8"));
      assert.equal(kept.files.length, 4);
      assert.equal(kept.approvalEvidenceReference, id(8));
      const keptPickup = kept.files.find(
        (f) => f.store === "." && f.file === "internal-test-workflow-Pickup.json",
      );
      assert.equal(await readFile(join(record, keptPickup.previous), "utf8"), originals[0]);
      const log = (await readFile(join(directory, "workflow-upgrade-log.jsonl"), "utf8"))
        .trim()
        .split("\n");
      assert.equal(log.length, 1);

      // What the services do after the restart, under their restricted role: each Store resolves
      // the new version, the new binding is served and the old one is refused.
      const restricted = restrictedRunner(context, roles.api);
      const allow = {
        authorizeResource: async () => true,
        authorizeAction: async () => true,
        evaluateRule: async () => true,
        authorizeOverride: async () => false,
      };
      const observedAt = () => new Date().toISOString();
      for (const store of stores) {
        const owner = createPostgresWorkflowDefinitionStore(restricted, {
          tenantReference: tenant,
          brandReference: brand,
          storeReference: store,
        });
        const current = await owner.resolveCurrent({
          purposeCode: "OrderFulfillment",
          applicabilityCode: "Pickup",
          observedAt: observedAt(),
        });
        assert.equal(current.definition.versionReference, newPickup);
        assert.equal(matchesPlatformWorkflow(current.definition), true);
        const acting = (version, currentState, action) =>
          owner.evaluatePublishedAction(
            {
              tenantReference: tenant,
              brandReference: brand,
              storeReference: store,
              actorReference: id(40),
              resourceReference: id(41),
              resourceVersion: 1,
              purposeCode: "OrderFulfillment",
              applicabilityCode: "Pickup",
              expectedVersionReference: version,
              currentState,
              action,
              observedAt: observedAt(),
            },
            allow,
          );
        // A paid pickup order is accepted on the new binding; the step the change added works.
        assert.equal((await acting(newPickup, "Submitted", "Accept")).transition.action, "Accept");
        assert.equal(
          (await acting(newPickup, "Ready", "CreatePaymentIntent")).transition.nextState,
          "Ready",
        );
        // A service still holding the old file is refused: why the restart follows at once.
        await assert.rejects(acting(oldPickup, "Submitted", "Accept"), {
          rule: "ExpectedVersionChanged",
        });
      }
      // The order rules check the monitor runs, as the services' role, passes on the new files and
      // still raises the old one.
      const readiness = (folder, store, override = {}) =>
        readInternalWorkflowReadiness(
          {
            publicProfile: { binding: { tenantReference: tenant } },
            scope: { brandReference: brand, storeReference: store },
            now: () => new Date().toISOString(),
            transactions: restricted,
          },
          {
            loadWorkflow: async (kind) =>
              override[kind] ??
              JSON.parse(
                await readFile(join(folder, `internal-test-workflow-${kind}.json`), "utf8"),
              ),
            loadCancellationWorkflow: async () =>
              JSON.parse(
                await readFile(join(folder, "cancellation-workflow-draft-result.json"), "utf8"),
              ),
          },
        );
      for (const [index, folder] of folders.entries())
        assert.deepEqual(await readiness(folder, stores[index]), { ready: true });
      const stale = await readiness(folders[0], stores[0], { Pickup: JSON.parse(originals[0]) });
      assert.deepEqual(stale.refusals, [{ binding: "Pickup", rule: "ExpectedVersionChanged" }]);

      // Rerunning the same operation after an interruption: nothing new, a lost file comes back.
      const afterApply = await counts(admin);
      await rm(pickupFile(folders[1]));
      await writeFile(pickupFile(folders[1]), originals[1], { mode: 0o600 });
      const replay = await command("apply");
      assert.deepEqual(
        replay.releases.map((r) => r.status),
        ["UpToDate", "AlreadyApplied", "AlreadyApplied", "UpToDate"],
      );
      assert.deepEqual(
        replay.stores[1].files.filter((f) => f.action === "Rewritten").map((f) => f.file),
        ["internal-test-workflow-Pickup.json"],
      );
      assert.equal(await named(pickupFile(folders[1])), newPickup);
      assert.deepEqual(await counts(admin), afterApply);
      // A new operation finds everything current and writes nothing at all.
      const again = await command("apply", operationAt(Date.now(), 51));
      assert.deepEqual(
        again.releases.map((r) => r.status),
        ["UpToDate", "UpToDate", "UpToDate", "UpToDate"],
      );
      assert.equal(again.restartRequired, false);
      assert.equal(again.record, undefined);
      assert.deepEqual(await counts(admin), afterApply);
      assert.equal(
        (await readdir(directory)).filter((name) => name.startsWith("workflow-upgrade-2")).length,
        2,
      );
    } finally {
      await rm(directory, { recursive: true, force: true });
      await roles.drop();
      await admin.end();
    }
  });
});

it("refuses, writing nothing, when the change would strand orders, a round still waits on the old version, or a Store's file names something else", async () => {
  await withIsolatedDatabase({ caseId: "wp2423_wfuprefuse" }, async (context) => {
    const admin = new Client(context.clientConfig);
    await admin.connect();
    const roles = await pilotRoles(admin, context.runId);
    const directory = await mkdtemp(join(tmpdir(), "bop-workflow-upgrade-refuse-"));
    try {
      const envFile = join(root, ".local", "wp0024-" + context.runId, "upgrade-migrate.env");
      writeFileSync(
        envFile,
        readFileSync(context.clientConfig.envFile, "utf8").replace(
          /^BOP_RMS_POSTGRES_DB=.*$/mu,
          "BOP_RMS_POSTGRES_DB=" + context.databaseName,
        ),
        { mode: 0o600 },
      );
      let n = 0;
      const install = async (brand, release, workflow) => {
        const planned = {
          release,
          tenantReference: tenant,
          brandReference: brand,
          operatorReference: id(5),
          approvedByReference: id(6),
          approvalEvidenceReference: id(7),
          operationReference: operationAt(Date.now() - 10 * 60_000 + ++n, n),
        };
        return (
          await inTransaction(admin, () =>
            commitPlannedRelease(admin, planWorkflowRelease(planned, workflow), planned),
          )
        ).plan;
      };
      const upgrade = (folder, brand, mode = "plan") =>
        runWorkflowDefinitionUpgrade([
          mode,
          folder,
          ...Object.entries({
            "--env-file": envFile,
            "--confirm-target": "test:" + context.databaseName,
            "--tenant": tenant,
            "--brand": brand,
            "--operator": id(5),
            "--approved-by": id(6),
            "--approval-evidence": id(8),
            "--operation": operationAt(Date.now(), ++n),
          }).flat(),
        ]);
      const folderFor = async (name) => {
        const folder = join(directory, name);
        await mkdir(folder);
        return folder;
      };

      // A family holding a step the repository no longer has: an order in that state would stop.
      const extraBrand = id(20);
      const pickup = platformWorkflows.OrderFulfillmentPickup;
      const extra = await install(extraBrand, "OrderFulfillmentPickup", {
        ...pickup,
        transitions: [
          ...pickup.transitions,
          {
            currentState: "Ready",
            action: "HandOver",
            nextState: "Fulfilled",
            permissionCode: "order.fulfill",
            ruleReferences: [],
            effects: [],
          },
        ],
      });
      const extraFolder = await folderFor("extra");
      await runtime(extraFolder, context.databaseName, extraBrand, [id(21)], {
        OrderFulfillmentPickup: extra,
      });
      const before = await counts(admin);
      await assert.rejects(upgrade(extraFolder, extraBrand), (error) => {
        assert.equal(error.message, "WORKFLOW_UPGRADE_WOULD_STRAND_ORDERS");
        assert.deepEqual(error.details, {
          release: "OrderFulfillmentPickup",
          steps: ["Ready HandOver"],
        });
        return true;
      });
      assert.deepEqual(await counts(admin), before);

      // A round taken under the old version in the last 48 hours, not yet accepted, closed or
      // cancelled: its guest's payment start would be refused after the change.
      const waitingBrand = id(22),
        waitingStores = [id(23), id(24)];
      const older = await install(
        waitingBrand,
        "OrderFulfillmentPickup",
        earlier("OrderFulfillmentPickup"),
      );
      const waitingFolder = await folderFor("waiting");
      const folders = await runtime(
        waitingFolder,
        context.databaseName,
        waitingBrand,
        waitingStores,
        {
          OrderFulfillmentPickup: older,
        },
      );
      const round = async (store, observedAt, k) => {
        const v = {
          schemaVersion: 1,
          validationReference: id(k),
          operationReference: id(k + 1),
          actorReference: id(k + 2),
          auditReference: id(k + 3),
          tenantReference: tenant,
          brandReference: waitingBrand,
          storeReference: store,
          orderReference: id(k + 4),
          submissionReference: id(k + 5),
          cartReference: id(k + 6),
          cartVersion: 1,
          quoteReference: id(k + 7),
          demandReference: id(k + 8),
          demandDigest: "sha256:" + "b".repeat(64),
          workflowReference: older.published.workflowReference,
          workflowVersionReference: older.published.versionReference,
          workflowVersion: older.published.versionNumber,
          transitionReference: older.published.transitions[0].transitionReference,
          observedAt,
          items: [],
          reservationSet: null,
        };
        await inTransaction(admin, async () => {
          await admin.query(
            "SELECT set_config('bop.tenant_id',$1,true),set_config('bop.brand_id',$2,true),set_config('bop.store_id',$3,true)",
            [tenant, waitingBrand, store],
          );
          await admin.query(
            "INSERT INTO rms_inventory.submission_final_validation (tenant_id,brand_id,store_id,validation_id,operation_id,actor_id,audit_id,order_id,submission_id,cart_id,cart_version,quote_id,demand_id,demand_digest,workflow_id,workflow_version_id,workflow_version,transition_id,reservation_set_id,observed_at,record_digest,record_json) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,NULL,$19,$20,$21)",
            [
              tenant,
              waitingBrand,
              store,
              v.validationReference,
              v.operationReference,
              v.actorReference,
              v.auditReference,
              v.orderReference,
              v.submissionReference,
              v.cartReference,
              v.cartVersion,
              v.quoteReference,
              v.demandReference,
              v.demandDigest,
              v.workflowReference,
              v.workflowVersionReference,
              v.workflowVersion,
              v.transitionReference,
              v.observedAt,
              "sha256:" + "c".repeat(64),
              v,
            ],
          );
        });
      };
      const iso = (ms) => new Date(Math.floor(ms)).toISOString();
      await round(waitingStores[0], iso(Date.now() - 5 * 60_000), 100);
      // Three days old: its payment window closed long ago, so it holds nothing up.
      await round(waitingStores[1], iso(Date.now() - 72 * 3_600_000), 200);
      const waitingBefore = await counts(admin);
      await assert.rejects(upgrade(waitingFolder, waitingBrand), (error) => {
        assert.equal(error.message, "WORKFLOW_UPGRADE_ORDERS_IN_FLIGHT");
        assert.deepEqual(error.details, { stores: [{ store: ".", rounds: 1 }] });
        return true;
      });
      assert.deepEqual(await counts(admin), waitingBefore);
      // The same count under the services' role, with only that Store selected (RLS applies).
      const restricted = restrictedRunner(context, roles.api);
      const scope = { tenantReference: tenant, brandReference: waitingBrand };
      const now = new Date().toISOString();
      for (const [store, expected] of [
        [waitingStores[0], 1],
        [waitingStores[1], 0],
      ])
        assert.equal(
          await restricted.run((tx) =>
            countRoundsInFlight(tx, scope, store, [older.published.workflowReference], now),
          ),
          expected,
        );
      // Another family's rounds do not count.
      assert.equal(
        await restricted.run((tx) =>
          countRoundsInFlight(tx, scope, waitingStores[0], [id(999)], now),
        ),
        0,
      );

      // A Store whose file names another version of anything, or another purpose: a person looks.
      const conflictBrand = id(25);
      const conflicting = await install(
        conflictBrand,
        "OrderFulfillmentPickup",
        earlier("OrderFulfillmentPickup"),
      );
      const conflictFolder = await folderFor("conflict");
      await runtime(conflictFolder, context.databaseName, conflictBrand, [id(26)], {
        OrderFulfillmentPickup: conflicting,
      });
      const file = join(conflictFolder, runtimeFileName("OrderFulfillmentPickup"));
      const original = JSON.parse(await readFile(file, "utf8"));
      await writeFile(
        file,
        JSON.stringify({
          ...original,
          workflow: {
            ...original.workflow,
            payment: { ...original.workflow.payment, workflowVersionReference: id(998) },
          },
        }),
      );
      const conflictBefore = await counts(admin);
      await assert.rejects(upgrade(conflictFolder, conflictBrand, "plan"), {
        message: "WORKFLOW_UPGRADE_BINDING_CONFLICT",
      });
      await writeFile(
        file,
        JSON.stringify({
          ...original,
          release: undefined,
          workflow: { ...original.workflow, purposeCode: "InternalTestSubmissionInventory" },
        }),
      );
      await assert.rejects(upgrade(conflictFolder, conflictBrand, "plan"), {
        message: "WORKFLOW_UPGRADE_STORE_ON_OTHER_PURPOSE",
      });
      assert.deepEqual(await counts(admin), conflictBefore);
      // A Brand this installation does not serve has nothing to rebind.
      await assert.rejects(upgrade(conflictFolder, id(27), "plan"), {
        message: "WORKFLOW_UPGRADE_NO_STORE",
      });
      assert.equal(folders.length, 2);
    } finally {
      await rm(directory, { recursive: true, force: true });
      await roles.drop();
      await admin.end();
    }
  });
});
