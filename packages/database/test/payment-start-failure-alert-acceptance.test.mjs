import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { URL } from "node:url";
import pg from "pg";
import { it } from "vitest";
import {
  readOnlinePaymentStarts,
  recordDiningTableOnlinePaymentStartFailure,
} from "../../rms/payment/src/index.ts";
import { renderPilotAclSql } from "../../../tooling/environment/pilot-acl-render.mjs";
import { readInternalOnlinePaymentStarts } from "../../../tooling/environment/pilot-payment-starts.mjs";
import {
  PAYMENT_START_LOOKBACK_MS,
  readBusinessSignals,
} from "../../../tooling/environment/pilot-ops-observe.mjs";
import { evaluateStoreConditions } from "../../../tooling/environment/pilot-alerts.mjs";
import { withIsolatedDatabase } from "../test-support/isolated-database.mjs";

/**
 * WP-2423 runbook gap G14 (DEC-PAYMENT-START-FAILURE-ALERT): when guests' phone payments keep
 * failing to start, the Store's alert board says so, from Payment's own facts, read and written as
 * the restricted NOBYPASSRLS pilot API role holding exactly the rendered pilot grants. Synthetic
 * TEST-ONLY Brand/Store references; prepay attempts and their provider answers are seeded by the
 * owner client as the creation service records them.
 */
const MIN = 60_000;
const brand = "0198b700-0000-7000-8000-000000000001",
  store = "0198b700-0000-7000-8000-000000000002",
  otherStore = "0198b700-0000-7000-8000-000000000003";
const scope = Object.freeze({ brandReference: brand, storeReference: store });
const sha = (value) => "sha256:" + createHash("sha256").update(value).digest("hex");
let sequence = 0x100;
const next = () => `0198b700-0000-7000-8000-${(sequence++).toString(16).padStart(12, "0")}`;

async function restrictedRole(admin, runId) {
  const api = "wp2423_psf_" + runId,
    worker = "wp2423_psf_w_" + runId;
  for (const name of [api, worker])
    await admin.query(
      "CREATE ROLE " + name + " NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE",
    );
  const root = new URL("../../../docs/spec/", import.meta.url);
  const matrices = await Promise.all(
    ["pilot-acl-matrix.json", "pilot-acl-additions.json"].map(async (file) =>
      JSON.parse(await readFile(new URL(file, root), "utf8")),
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

/** Each unit of work: its own client and transaction, as the pilot API role, no GUCs preset. */
function runnerAs(clientConfig, role) {
  return {
    async run(work) {
      const client = new pg.Client({ ...clientConfig, query_timeout: 30000 });
      await client.connect();
      try {
        await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
        await client.query("SET LOCAL ROLE " + role);
        await client.query("SET LOCAL statement_timeout = '5s'");
        const result = await work({ query: (sql, values = []) => client.query(sql, values) });
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
      } finally {
        await client.end();
      }
    },
  };
}

/** A guest paying before ordering: the attempt, then the provider's creation answer. */
async function seedPrepayAttempt(admin, { storeReference = store, at, answer }) {
  const intent = next(),
    attempt = next();
  await admin.query(
    "INSERT INTO rms_payment.payment_intent (payment_intent_id,brand_id,store_id,payment_operation_id,order_id,order_batch_id,submission_id,guest_session_id,source_cart_id,source_cart_version,quote_id,preparation_id,capacity_allocation_id,intent_digest,preparation_source_digest,order_allocation_minor,tip_minor,total_minor,currency_code,payment_method,capture_mode,aggregate_version,creation_status,prepared_at,capacity_expires_at,created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,1,$10,$11,$12,$13,$13,1234,0,1234,'CAD','OnlineCard','Automatic',1,'ProviderCreatePending',$14,$14::timestamptz+interval '30 minutes',$14)",
    [
      intent,
      brand,
      storeReference,
      next(),
      next(),
      next(),
      next(),
      next(),
      next(),
      next(),
      next(),
      next(),
      sha("intent:" + intent),
      at,
    ],
  );
  await admin.query(
    "INSERT INTO rms_payment.payment_attempt (payment_attempt_id,brand_id,store_id,payment_intent_id,attempt_number,provider,provider_environment,provider_idempotency_digest,created_at) VALUES ($1,$2,$3,$4,1,'Stripe','Test',$5,$6)",
    [attempt, brand, storeReference, intent, sha("key:" + attempt), at],
  );
  const recordedAt = new Date(Date.parse(at) + 1500).toISOString();
  if (answer === "Snapshot")
    await admin.query(
      "INSERT INTO rms_payment.payment_provider_observation (provider_observation_id,brand_id,store_id,payment_intent_id,payment_attempt_id,observation_kind,normalized_status,provider_intent_reference,requested_minor,authorized_minor,captured_minor,refunded_minor,currency_code,evidence_digest,provider_observed_at,recorded_at) VALUES ($1,$2,$3,$4,$5,'Snapshot','RequiresCustomerAction',$6,1234,0,0,0,'CAD',$7,$8,$8)",
      [
        next(),
        brand,
        storeReference,
        intent,
        attempt,
        "pi_test" + attempt.slice(-12),
        sha("evidence:" + attempt),
        recordedAt,
      ],
    );
  else
    await admin.query(
      "INSERT INTO rms_payment.payment_provider_observation (provider_observation_id,brand_id,store_id,payment_intent_id,payment_attempt_id,observation_kind,failure_code,retry_disposition,safe_reason_code,recorded_at) VALUES ($1,$2,$3,$4,$5,'Failure',$6,'Unknown','STRIPE_RESULT_UNRESOLVED',$7)",
      [next(), brand, storeReference, intent, attempt, answer, recordedAt],
    );
  return recordedAt;
}

it("tells the Store's staff when guests' phone payments keep failing to start, and clears once one starts", async () => {
  await withIsolatedDatabase({ caseId: "wp2423_pay_start" }, async (context) => {
    const admin = new pg.Client(context.clientConfig);
    await admin.connect();
    const { api, drop } = await restrictedRole(admin, context.runId);
    try {
      const runner = runnerAs(context.clientConfig, api);
      const now = Date.parse(
        (
          await admin.query("SELECT date_trunc('milliseconds',clock_timestamp()) AS at")
        ).rows[0].at.toISOString(),
      );
      const ago = (minutes) => new Date(now - minutes * MIN).toISOString();
      const tableFailure = (minutes, failureCode = "Unknown", storeReference = store) =>
        runner.run((tx) =>
          recordDiningTableOnlinePaymentStartFailure(
            tx,
            { brandReference: brand, storeReference },
            { startFailureReference: next(), failureCode, occurredAt: ago(minutes) },
          ),
        );
      const resources = { scope, transactions: runner };
      /** The Store's board after one read, as the operations monitor composes it. */
      const board = async (at = now, previous = undefined) => {
        const business = await readBusinessSignals({
          resources: {
            ...resources,
            database: {
              transactions: () => ({
                run: async (work) =>
                  work({ query: async () => ({ rows: [{ count: 0, oldest: null }] }) }),
              }),
            },
            transactions: {
              run: (work) =>
                runner.run((tx) =>
                  work({
                    query: (sql, values) =>
                      // The update queues are not this test's: answered empty, by statement.
                      /dead_letter_item|consumer_retry_schedule|outbox_event/u.test(sql)
                        ? { rows: [{ count: 0, oldest: null, oldest_deadline: null }] }
                        : tx.query(sql, values),
                  }),
                ),
            },
          },
          installation: {},
          now: at,
          settlement: { settlementExceptions: { count: 0 }, settlementNotRun: { count: 0 } },
          dependencies: {
            createReconciliationExceptions: () => async () => ({
              items: [],
              nextAfterExceptionReference: null,
            }),
            readOnlinePaymentStarts: readInternalOnlinePaymentStarts,
          },
        });
        const conditions = evaluateStoreConditions({
          now: at,
          store: "tea",
          business,
          supervisor: { reportAgeMs: 0, attention: [] },
          probes: {},
          previous,
        });
        return { business, alert: conditions.get("payment.starts_failing") ?? null };
      };

      // 1. A guest whose card the bank declined, and one table payment that did not start: the
      //    Store is fine (a declined card is the guest's; one failure is bad luck).
      await seedPrepayAttempt(admin, { at: ago(9), answer: "Declined" });
      await tableFailure(8);
      let read = await board();
      assert.deepEqual(read.business.paymentStarts, {
        count: 1,
        burst: 1,
        oldestAgeMs: 8 * MIN,
        latestAgeMs: 8 * MIN,
      });
      assert.equal(read.alert, null);

      // 2. Two more within 10 minutes, one of them a guest paying before ordering: raised.
      await seedPrepayAttempt(admin, { at: ago(5), answer: "Unknown" });
      await tableFailure(2, "NoAnswer");
      read = await board();
      assert.equal(read.business.paymentStarts.count, 3);
      assert.equal(read.business.paymentStarts.burst, 3);
      assert.deepEqual(read.alert, {
        severity: "warning",
        params: { count: 3, oldestAgeMs: 8 * MIN },
      });

      // 3. Another Store's failures are its own: they never reach this Store's board.
      for (const minutes of [7, 6, 4, 3, 1]) await tableFailure(minutes, "Unavailable", otherStore);
      await seedPrepayAttempt(admin, { storeReference: otherStore, at: ago(1), answer: "Unknown" });
      assert.equal((await board()).business.paymentStarts.count, 3);
      // Row security: the API role reading as this Store sees none of the other Store's rows.
      const seen = await runner.run(async (tx) => {
        await tx.query(
          "SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)",
          [brand, store],
        );
        return (
          await tx.query(
            "SELECT count(*)::int AS n FROM rms_payment.dining_table_online_payment_start_failure",
          )
        ).rows[0].n;
      });
      assert.equal(seen, 2);

      // 4. A rush: six within 10 minutes is urgent.
      for (const minutes of [1.5, 1, 0.5]) await tableFailure(minutes, "RateLimited");
      read = await board();
      assert.equal(read.business.paymentStarts.burst, 6);
      assert.equal(read.alert?.severity, "critical");

      // 5. A guest's phone payment starts: nothing has failed since, so the row clears.
      await seedPrepayAttempt(admin, { at: new Date(now + 500).toISOString(), answer: "Snapshot" });
      read = await board(now + 3000);
      assert.deepEqual(read.business.paymentStarts, {
        count: 0,
        burst: 0,
        oldestAgeMs: 0,
        latestAgeMs: 0,
      });
      assert.equal(read.alert, null);
      // ...and failures after it count again from there.
      const later = await runner.run((tx) =>
        readOnlinePaymentStarts(tx, scope, {
          since: new Date(now - PAYMENT_START_LOOKBACK_MS).toISOString(),
        }),
      );
      assert.deepEqual(later.failedAt, []);
      assert.ok(later.lastStartedAt !== null);

      // 6. Append-only: the API role cannot change or remove a recorded failure, nor write one
      //    for another Store while scoped to this one.
      await assert.rejects(
        runner.run(async (tx) => {
          await tx.query(
            "SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)",
            [brand, store],
          );
          await tx.query(
            "UPDATE rms_payment.dining_table_online_payment_start_failure SET failure_code='Unknown'",
          );
        }),
        /permission denied|append-only/u,
      );
      await assert.rejects(
        runner.run(async (tx) => {
          await tx.query(
            "SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)",
            [brand, store],
          );
          await tx.query("DELETE FROM rms_payment.dining_table_online_payment_start_failure");
        }),
        /permission denied|append-only/u,
      );
      await assert.rejects(
        runner.run(async (tx) => {
          await tx.query(
            "SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)",
            [brand, store],
          );
          await tx.query(
            "INSERT INTO rms_payment.dining_table_online_payment_start_failure (start_failure_id,brand_id,store_id,failure_code,occurred_at) VALUES ($1,$2,$3,'Unknown',now())",
            [next(), brand, otherStore],
          );
        }),
        /row-level security/u,
      );
      // Nothing but when and the provider's normalized answer is kept.
      const columns = (
        await admin.query(
          "SELECT column_name FROM information_schema.columns WHERE table_schema='rms_payment' AND table_name='dining_table_online_payment_start_failure' ORDER BY ordinal_position",
        )
      ).rows.map((row) => row.column_name);
      assert.deepEqual(columns, [
        "start_failure_id",
        "brand_id",
        "store_id",
        "failure_code",
        "occurred_at",
      ]);
    } finally {
      await drop();
      await admin.end();
    }
  });
});
