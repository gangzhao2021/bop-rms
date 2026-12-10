import assert from "node:assert/strict";
import pg from "pg";
import { it } from "vitest";
import { createPostgresOrderFinancialPosition } from "../../rms/payment/src/index.ts";
import { withIsolatedDatabase } from "../test-support/isolated-database.mjs";
import { createPilotApiRole } from "../test-support/sole-operator-brand-gate.mjs";

const { Client } = pg;
const id = (n) => "01a7e576-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const digest = (n) => "sha256:" + n.toString(16).padStart(64, "0");
const tenant = id(1),
  brand = id(2),
  store = id(3),
  provider = id(4),
  session = id(5),
  host = id(10),
  merged = id(11),
  actor = id(12);

/**
 * WP-2423 batch 76 (b74 review, polish backlog 71). A merged table (DEC-DINING-TABLE-MERGE): the
 * host table's Order and the Order merged into it pay one bill on a guest's phone — the host's
 * round $10.00 on line 1, the merged Order's round $8.00 and the $2.00 tip on line 2. Confirmed
 * refunds were already shared line by line, but a refund still on its way was put whole on every
 * Order's online tender: the merged Order read $5.00 pending of a refund that falls on the host's
 * round. Here each Order reads its own part of what is pending, as it will once confirmed, and the
 * parts add up to the bill's. The position is read as the restricted NOBYPASSRLS API role holding
 * the rendered pilot ACL. TEST-ONLY: the table's phone payment, its settlement and the refunds are
 * seeded by the database owner (every trigger runs); synthetic references only.
 */
it("a merged table's pending phone refund falls on each Order's own lines, as confirmed ones do", async () => {
  await withIsolatedDatabase({ caseId: "wp2423_torps" }, async (context) => {
    const admin = new Client(context.clientConfig);
    await admin.connect();
    const clients = [];
    try {
      const api = await createPilotApiRole(admin, context, "wp2423_torps");
      const asApi = async (work) => {
        const client = new Client(context.clientConfig);
        await client.connect();
        clients.push(client);
        await client.query("BEGIN");
        try {
          await client.query("SET LOCAL ROLE " + api);
          await client.query("SET LOCAL statement_timeout = '20s'");
          const result = await work(client);
          await client.query("COMMIT");
          return result;
        } catch (error) {
          await client.query("ROLLBACK");
          throw error;
        }
      };
      const at = (offsetMs) =>
        new Date(Date.parse("2026-11-30T23:00:00.000Z") + offsetMs).toISOString();
      const paidAt = at(0);
      let n = 100;
      // The merged-in table's Order joins the host's bill before anything is paid.
      await admin.query(
        "INSERT INTO rms_payment.dining_table_bill_order (brand_id,store_id,bill_order_id,member_order_id,operation_id,recorded_at) VALUES ($1,$2,$3,$4,$5,$6)",
        [brand, store, host, merged, id(++n), at(-60_000)],
      );
      // A guest pays the whole bill on their phone: $18.00 of rounds and a $2.00 tip.
      const payment = id(++n);
      await admin.query(
        "INSERT INTO rms_payment.dining_table_online_payment (online_payment_id,tenant_id,brand_id,store_id,operation_id,intent_digest,dining_session_id,order_id,guest_session_id,rounds_minor,tip_minor,total_minor,currency_code,provider_account_id,payment_environment,provider_intent_reference,created_at,audit_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,1800,200,2000,'CAD',$10,'Test','pi_TESTb76share',$11,$12)",
        [
          payment,
          tenant,
          brand,
          store,
          id(++n),
          digest(1),
          session,
          host,
          id(++n),
          provider,
          at(-30_000),
          id(++n),
        ],
      );
      await admin.query(
        "INSERT INTO rms_payment.dining_table_online_payment_outcome (online_payment_id,brand_id,store_id,order_id,status,captured_minor,provider_transaction_reference,occurred_at,recorded_at,audit_id) VALUES ($1,$2,$3,$4,'Captured',2000,'ch_TESTb76share',$5,$5,$6)",
        [payment, brand, store, host, paidAt, id(++n)],
      );
      const settlement = id(++n);
      await admin.query("BEGIN");
      await admin.query(
        "INSERT INTO rms_payment.dining_table_settlement (settlement_id,tenant_id,brand_id,store_id,operation_id,intent_digest,dining_session_id,order_id,method,rounds_minor,tip_minor,rounding_minor,total_minor,currency_code,payment_environment,recording_reason,taken_at,recorded_at,actor_id,audit_id,online_payment_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'Online',1800,200,0,2000,'CAD','Test','AtTable',$9,$9,$10,$11,$12)",
        [
          settlement,
          tenant,
          brand,
          store,
          id(++n),
          digest(2),
          session,
          host,
          paidAt,
          actor,
          id(++n),
          payment,
        ],
      );
      for (const [line, order, roundMinor, tipMinor] of [
        [1, host, 1000, 0],
        [2, merged, 800, 200],
      ])
        await admin.query(
          "INSERT INTO rms_payment.dining_table_settlement_round (settlement_id,brand_id,store_id,order_id,order_batch_id,submission_id,line_number,round_minor,tip_minor,rounding_minor) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,0)",
          [settlement, brand, store, order, id(++n), id(++n), line, roundMinor, tipMinor],
        );
      await admin.query("COMMIT");
      /** A manager's refund to the guest's card, approved and on its way to the Provider. */
      const refund = async (amountMinor, requestedAt) => {
        const reference = id(++n);
        await admin.query(
          "INSERT INTO rms_payment.dining_table_online_refund (online_refund_id,tenant_id,brand_id,store_id,operation_id,intent_digest,settlement_id,online_payment_id,order_id,amount_minor,currency_code,reason_code,approved_by_actor_id,provider_idempotency_key,requested_at,audit_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'CAD','FOOD_ISSUE',$11,$12,$13,$14)",
          [
            reference,
            tenant,
            brand,
            store,
            id(++n),
            digest(++n),
            settlement,
            payment,
            host,
            amountMinor,
            actor,
            "TESTb76-" + reference,
            requestedAt,
            id(++n),
          ],
        );
        return reference;
      };
      const position = (orderReference) =>
        asApi((tx) =>
          createPostgresOrderFinancialPosition({
            scope: { tenantReference: tenant, brandReference: brand, storeReference: store },
            providerAccountReference: provider,
            environment: "Test",
            authorize: async () => true,
          })(tx, { orderReference, observedAt: new Date().toISOString() }),
        );
      const online = async (orderReference) => {
        const { takenMinor, refundedMinor, refundPendingMinor } = (await position(orderReference))
          .tenders.online;
        return { takenMinor, refundedMinor, refundPendingMinor };
      };

      // Paid: the host's line took $10.00, the merged Order's $8.00 and the $2.00 tip.
      assert.deepEqual(await online(host), {
        takenMinor: 1000n,
        refundedMinor: 0n,
        refundPendingMinor: 0n,
      });
      assert.deepEqual(await online(merged), {
        takenMinor: 1000n,
        refundedMinor: 0n,
        refundPendingMinor: 0n,
      });

      // $5.00 on its way: it falls on the host's round (line 1), none of it on the merged Order.
      const first = await refund(500, at(60_000));
      assert.equal((await online(host)).refundPendingMinor, 500n);
      assert.equal((await online(merged)).refundPendingMinor, 0n);

      // The Provider confirmed it; then $9.00 more is on its way: $5.00 left of the host's round,
      // then $4.00 of the merged Order's.
      await admin.query(
        "INSERT INTO rms_payment.dining_table_online_refund_outcome (online_refund_id,brand_id,store_id,status,amount_minor,provider_refund_reference,provider_created_at,provider_observed_at,evidence_digest,recorded_at,audit_id) VALUES ($1,$2,$3,'Succeeded',500,'re_TESTb76first',$4,$5,$6,$5,$7)",
        [first, brand, store, at(61_000), at(61_500), digest(++n), id(++n)],
      );
      await refund(900, at(120_000));
      const hostNow = await online(host),
        mergedNow = await online(merged);
      assert.deepEqual(hostNow, {
        takenMinor: 1000n,
        refundedMinor: 500n,
        refundPendingMinor: 500n,
      });
      assert.deepEqual(mergedNow, {
        takenMinor: 1000n,
        refundedMinor: 0n,
        refundPendingMinor: 400n,
      });
      // The parts add up to the bill's $9.00 pending, and no Order reads more than it took.
      assert.equal(hostNow.refundPendingMinor + mergedNow.refundPendingMinor, 900n);
      for (const tender of [hostNow, mergedNow])
        assert.ok(tender.refundedMinor + tender.refundPendingMinor <= tender.takenMinor);
      // The bill's own pending figure (settlement and finality) is unchanged: the whole $9.00.
      assert.equal((await position(host)).settlement.pendingRefundMinor, 900n);
    } finally {
      for (const client of clients) await client.end().catch(() => undefined);
      await admin.end();
    }
  });
});
