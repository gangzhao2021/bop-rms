import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import pg from "pg";
import { it, vi } from "vitest";
import { withPaidBatchAcceptance } from "../../../apps/api/src/merchant-card-machine-payment.ts";
import { brandKitchenCapabilityReference } from "../../../apps/api/src/merchant-kitchen-setup.ts";
import { loadOutboxEnvelope } from "../../bop/eventing/src/index.ts";
import { listKitchenBatchUnfinishedWork } from "../../rms/kitchen/src/index.ts";
import { createInternalKitchen } from "../../../tooling/environment/pilot-kitchen.mjs";
import { createInternalOrderConfirmation } from "../../../tooling/environment/pilot-order-confirmation.mjs";
import { createInternalPaidOutcome } from "../../../tooling/environment/pilot-paid-outcome.mjs";
import { createPilotPaperHandover } from "../../../tooling/environment/pilot-paper-handover.mjs";
import { createInternalPickupProof } from "../../../tooling/environment/pilot-pickup-proof.mjs";
import { createInternalPickupReadiness } from "../../../tooling/environment/pilot-pickup-readiness.mjs";
import { withIsolatedDatabase } from "../test-support/isolated-database.mjs";
import { bootstrapKitchenRecipe } from "../test-support/kitchen-recipe-bootstrap.mjs";
import { prepareRealStaffRoundStore } from "../test-support/real-staff-round-store.mjs";
import { createPilotApiRole } from "../test-support/sole-operator-brand-gate.mjs";

const id = (n) => "01a0fe70-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const hash = (value) => "sha256:" + createHash("sha256").update(value).digest("hex");

/**
 * WP-2423 batch 70 final check (DEC-PAPER-SLIP-AMOUNT, runbook gap G5). A table round taken on
 * paper during an outage, already made and served then, is entered afterwards by a server who ticks
 * "already made and served". Through the pilot's real compositions, under the restricted NOBYPASSRLS
 * API role holding the rendered pilot ACL: the server sends the paper round and records its card
 * machine slip (accepted as paid), the paid round reaches the kitchen through the pilot's kitchen
 * consumer, and the server's handover mark is recorded. Then the business worker's paper-handover
 * loop (createPilotPaperHandover, as the worker composes it, run as the System on the same
 * restricted runner) finishes the round's dishes in the Kitchen and serves them on the table in
 * Dining, in the server's name. Before this, the loop's steps had only unit tests: no restricted
 * role had ever run them on a real ticket and table. Synthetic TEST references only.
 */
it("a paper table round already served is finished by the kitchen and served on its table by the System, in the server's name", async () => {
  await withIsolatedDatabase({ caseId: "wp2423_paper_follow" }, async (context) => {
    const admin = new pg.Client(context.clientConfig);
    await admin.connect();
    vi.stubEnv("NODE_ENV", "development");
    const api = await createPilotApiRole(admin, context, "wp2423_ppf");
    const worker = api + "_w";
    let store = null;
    try {
      store = await prepareRealStaffRoundStore({ admin, context, api, paymentTiming: "PayFirst" });
      const { soup, tableReference, reference, scope } = store;
      const rows = async (sql, values = []) => (await admin.query(sql, values)).rows;
      const serverActor = id(0x710);
      const server = await store.staff(serverActor, [
        "ordering.order.create_staff",
        "dining.operate",
        "dining.session.close",
      ]);
      const counter = await store.counterFor(server);
      const pay = withPaidBatchAcceptance(counter.cardMachinePayment, {
        accept: await store.acceptanceFor(server),
        nextReference: reference,
      });
      const as = { sessionCookie: server.sessionCookie, csrf: server.csrf };

      // TEST-ONLY owner setup: the soup's kitchen preparation on the Store's own recipe.
      const ownerRun = async (work) => {
        const client = new pg.Client(context.clientConfig);
        await client.connect();
        try {
          await client.query("BEGIN");
          await client.query(
            "SELECT set_config('bop.tenant_id',$1,true),set_config('bop.brand_id',$2,true),set_config('bop.store_id',$3,true)",
            [store.tenantReference, scope.brandReference, scope.storeReference],
          );
          const value = await work({ query: (sql, values) => client.query(sql, values) });
          await client.query("COMMIT");
          return value;
        } catch (error) {
          await client.query("ROLLBACK").catch(() => undefined);
          throw error;
        } finally {
          await client.end();
        }
      };
      await bootstrapKitchenRecipe({
        admin,
        role: context.clientConfig.user,
        runner: () => ({ run: ownerRun }),
        scope,
        orderRecord: { items: [{ catalog: { skuReference: soup.skuReference, options: [] } }] },
        at: new Date(Date.parse(store.now()) - 3600_000).toISOString(),
        hash,
        references: { derive: (purpose, identity) => id(0x9000 + identity.length) },
        capability: brandKitchenCapabilityReference(scope.brandReference),
        reuseInventoryRecipe: true,
      });

      // ── The paper round: two soups, sent after the outage and paid on the card machine then.
      const placed = await counter.staffDiningRound({
        ...as,
        command: {
          operationReference: reference(),
          tableReference,
          tip: { kind: "None" },
          recordedAfterOutage: true,
          lines: [
            { sellableReference: soup.skuReference, quantity: 2, optionSelections: [], note: null },
          ],
        },
      });
      assert.deepEqual([placed.status, placed.recordedAfterOutage], ["Placed", true]);
      const [{ at: enteredAt }] = await rows(
        "SELECT min(created_at) AS at FROM rms_ordering.staff_dining_round_entry",
      );
      // The slip's time: a minute before the round was entered (after the Store's records begin).
      const slipAt = new Date(enteredAt.getTime() - 60_000).toISOString();
      const paid = await pay({
        ...as,
        command: {
          operationReference: reference(),
          orderReference: placed.orderReference,
          orderBatchReference: placed.orderBatchReference,
          expectedTotalMinor: placed.totalMinor,
          slipReference: "AUTH 700501",
          takenAt: slipAt,
        },
      });
      assert.deepEqual([paid.status, paid.acceptance], ["Recorded", "Accepted"]);

      // The pilot's paid-outcome consumer confirms the paid, accepted round (OrderConfirmed).
      const pilotWorkflow = {
        environment: "InternalTest",
        database: context.clientConfig.database,
        scope: store.ownerScope,
        workflow: store.workflow,
      };
      const paidOutcome = await createInternalPaidOutcome(
        store.resources,
        {},
        {
          loadPickupWorkflow: async () => pilotWorkflow,
          loadDiningWorkflow: async () => pilotWorkflow,
          loadAdditionalWorkflow: async () => pilotWorkflow,
          providerAccountReference: store.providerAccountReference,
          actorReference: id(0x720),
        },
      );
      for (const { event } of await rows(
        "SELECT event_id::text AS event FROM platform_eventing.outbox_event WHERE event_type='PaymentSucceeded' ORDER BY recorded_at",
      ))
        await store.restricted.run(async (tx) =>
          paidOutcome.consume(tx, await loadOutboxEnvelope(tx, event)),
        );
      // The pilot's kitchen consumer takes the confirmed round: it is on the kitchen board.
      const kitchen = createInternalKitchen(store.resources);
      const confirmed = await rows(
        "SELECT event_id::text AS event FROM platform_eventing.outbox_event WHERE aggregate_id=$1 AND event_type='OrderConfirmed'",
        [placed.orderReference],
      );
      assert.equal(confirmed.length, 1);
      assert.deepEqual(
        await store.restricted.run(async (tx) =>
          kitchen.worker.consume(tx, await loadOutboxEnvelope(tx, confirmed[0].event)),
        ),
        { status: "processed" },
      );
      const unfinished = () =>
        store.restricted.run((tx) =>
          listKitchenBatchUnfinishedWork(tx, scope, placed.orderBatchReference),
        );
      const waiting = await unfinished();
      assert.ok(waiting.length > 0, "the paper round is on the kitchen board");

      // ── The server says it was already made and served during the outage, at the slip's time.
      const marked = await counter.paperOrderHandover({
        ...as,
        orderReference: placed.orderReference,
        orderBatchReference: placed.orderBatchReference,
        handedOverAt: slipAt,
      });
      assert.deepEqual(marked, { status: "Created", handedOverAt: slipAt });

      // ── The business worker's loop, as the worker composes it, as the System.
      const account = { providerAccountReference: store.providerAccountReference };
      const follow = createPilotPaperHandover(store.resources, {
        createProof: (r, current = null) =>
          createInternalPickupProof(r, current, {
            createReadiness: (r2, c2 = null) =>
              createInternalPickupReadiness(r2, c2, {
                createConfirmation: (r3) => createInternalOrderConfirmation(r3, account),
              }),
          }),
        loadWorkstation: async () => {
          throw new Error("a table round never needs the pickup workstation");
        },
      });
      const startedAt = (await rows("SELECT clock_timestamp() AS at"))[0].at;
      const failures = [];
      const cycle = await follow.runOnce({ limit: 50, onFailure: (e) => failures.push(e) });
      assert.deepEqual(failures, []);
      assert.deepEqual(cycle, { followed: 1, done: 1 });

      // The kitchen finished every dish of the round, in the server's name.
      assert.deepEqual(await unfinished(), []);
      // Dining served the two soups on the table, in the server's name.
      const served = await rows(
        `SELECT s.order_item_id::text AS item, s.quantity, a.actor_reference::text AS actor, a.actor_type
         FROM rms_dining.dining_item_service_record s
         JOIN platform_audit.audit_record a ON a.audit_id=s.audit_id
         WHERE s.order_batch_id=$1`,
        [placed.orderBatchReference],
      );
      assert.equal(
        served.reduce((sum, row) => sum + Number(row.quantity), 0),
        2,
      );
      for (const row of served) assert.equal(row.actor, serverActor);
      // Every record the loop wrote names the server, never someone else.
      const written = await rows(
        `SELECT action_code, actor_type, actor_reference::text AS actor
         FROM platform_audit.audit_record WHERE occurred_at>=$1 AND actor_type<>'System'
         ORDER BY occurred_at`,
        [startedAt],
      );
      assert.ok(written.length > 0);
      for (const row of written) assert.equal(row.actor, serverActor, JSON.stringify(row));

      // The next cycle does not follow the finished round again, and nothing is written twice.
      const servedCount = served.length;
      assert.deepEqual(await follow.runOnce({ limit: 50 }), { followed: 0, done: 0 });
      // A restarted worker (a fresh loop) finds it finished and writes nothing.
      const restarted = createPilotPaperHandover(store.resources, {
        createProof: (r, current = null) =>
          createInternalPickupProof(r, current, {
            createReadiness: (r2, c2 = null) =>
              createInternalPickupReadiness(r2, c2, {
                createConfirmation: (r3) => createInternalOrderConfirmation(r3, account),
              }),
          }),
        loadWorkstation: async () => {
          throw new Error("a table round never needs the pickup workstation");
        },
      });
      assert.deepEqual(await restarted.runOnce({ limit: 50 }), { followed: 1, done: 1 });
      assert.equal(
        (
          await rows(
            "SELECT count(*)::int AS n FROM rms_dining.dining_item_service_record WHERE order_batch_id=$1",
            [placed.orderBatchReference],
          )
        )[0].n,
        servedCount,
      );

      // The restricted role is what ran all this.
      assert.equal(
        (
          await store.restricted.run((tx) =>
            tx.query(
              "SELECT (SELECT rolbypassrls FROM pg_roles WHERE rolname=current_user) AS bypass",
              [],
            ),
          )
        ).rows[0].bypass,
        false,
      );
    } finally {
      vi.unstubAllEnvs();
      if (store !== null) await store.close();
      for (const name of [api, worker]) {
        await admin.query("DROP OWNED BY " + name).catch(() => undefined);
        await admin.query("DROP ROLE " + name).catch(() => undefined);
      }
      await admin.end();
    }
  });
});
