import assert from "node:assert/strict";
import pg from "pg";
import { it, vi } from "vitest";
import {
  createMerchantDiningTableBillRead,
  createMerchantDiningTableSettle,
} from "../../../apps/api/src/merchant-dining-table-checkout.ts";
import { createMerchantDiningClosingCommand } from "../../../apps/api/src/merchant-dining-closing-command.ts";
import {
  createPostgresCardMachinePaymentStore,
  listPaperSlipDifferences,
} from "../../rms/payment/src/index.ts";
import { prepareRealStaffRoundStore } from "../test-support/real-staff-round-store.mjs";
import { createPilotApiRole } from "../test-support/sole-operator-brand-gate.mjs";
import { withIsolatedDatabase } from "../test-support/isolated-database.mjs";

const { Client } = pg;
const id = (n) => "01a72000-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const minutes = (n) => n * 60_000;

/**
 * WP-2423 batch 72 (DEC-PAPER-SLIP-AMOUNT for table bills; v15 batch 70 live check, major): a
 * pay-at-end table paid on paper during the outage is entered afterwards from Checkout. When the
 * slip took another amount than the bill, staff say what it took and why: the table's one payment
 * stays the bill's amount, and the difference is recorded beside it in the recorder's name — up to
 * $5.00 by the staff member, more only by a manager — so the card machine batch and the drawer
 * match Settlement. Everything runs through the pilot's own table settle command as the restricted
 * NOBYPASSRLS pilot API role holding exactly the rendered pilot ACL.
 */
async function paperTable(caseId, work) {
  await withIsolatedDatabase({ caseId }, async (context) => {
    const admin = new Client(context.clientConfig);
    await admin.connect();
    vi.stubEnv("NODE_ENV", "development");
    const api = await createPilotApiRole(admin, context, caseId.slice(0, 12));
    let store = null;
    try {
      store = await prepareRealStaffRoundStore({ admin, context, api });
      const { reference: fresh, soup } = store;
      const rows = async (sql, values = []) => (await admin.query(sql, values)).rows;
      const server = await store.staff(id(0x710), [
        "ordering.order.create_staff",
        "dining.operate",
        "dining.session.close",
      ]);
      const as = (who) => ({ sessionCookie: who.sessionCookie, csrf: who.csrf });
      const seated = await store.seatTable(server);
      assert.equal(seated.status, "Issued");
      const sessionReference = String(seated.session.diningSessionReference);
      const { staffDiningRound } = await store.counterFor(server);
      const placed = await staffDiningRound({
        ...as(server),
        command: {
          operationReference: fresh(),
          tableReference: store.tableReference,
          lines: [
            { sellableReference: soup.skuReference, quantity: 2, optionSelections: [], note: null },
          ],
          tip: { kind: "None" },
          recordedAfterOutage: false,
        },
      });
      assert.deepEqual([placed.status, placed.payLater], ["Placed", true]);
      const bill = await createMerchantDiningTableBillRead({
        persistence: store.persistenceOf(server),
        authentication: server.authentication,
      })({ ...as(server), query: { diningSessionReference: sessionReference } });
      await createMerchantDiningClosingCommand({
        exceptionTaskPolicy: { synthetic: "test-only exception task policy" },
        persistence: store.persistenceOf(server),
        authentication: server.authentication,
        providerAccountReference: id(0x1),
        environment: "Test",
        newReference: fresh,
        retentionPolicyCode: "AUDIT_DEFAULT",
        retentionPolicyVersion: 1,
      })({
        ...as(server),
        command: {
          action: "Begin",
          diningSessionReference: sessionReference,
          operationReference: fresh(),
          expectedSessionVersion: bill.sessionVersion,
        },
      });
      // TEST-only seed of time: the Store started recording three hours ago, so a paper paid-at
      // a few minutes back is within its records (the records are append-only; the owner moves
      // the configuration back once with triggers off).
      await admin.query("SET session_replication_role = replica");
      try {
        await admin.query(
          "UPDATE rms_store.store_configuration_publication_content SET recorded_at=recorded_at-interval '3 hours'",
        );
        await admin.query(
          "UPDATE rms_store.store_configuration_version SET effective_from=effective_from-interval '3 hours',created_at=created_at-interval '3 hours',updated_at=updated_at-interval '3 hours'",
        );
      } finally {
        await admin.query("SET session_replication_role = origin");
      }
      const paidAt = new Date(Date.now() - minutes(10)).toISOString().replace(/\.\d+Z$/u, ".000Z");
      const settleAs = (who) => (method, slip) =>
        createMerchantDiningTableSettle({
          persistence: store.persistenceOf(who),
          authentication: who.authentication,
          environment: "Test",
          nextReference: fresh,
        })({
          ...as(who),
          command: {
            operationReference: fresh(),
            diningSessionReference: sessionReference,
            method,
            tip: { kind: "None" },
            tenderedMinor: method === "Cash" ? slip.cashTotalMinor : null,
            slipReference: null,
            recordedAfterOutage: true,
            takenAt: paidAt,
            owedMinor: bill.owed.totalMinor,
            slipAmountMinor: slip.amountMinor,
            slipDifferenceReason: slip.reason,
          },
        });
      const written = async () =>
        (
          await rows(
            "SELECT (SELECT count(*)::int FROM rms_payment.dining_table_settlement) AS settlements,(SELECT count(*)::int FROM rms_payment.dining_table_paper_slip_difference) AS differences,(SELECT count(*)::int FROM platform_audit.audit_record WHERE action_code='PAYMENT_PAPER_SLIP_DIFFERENCE_RECORDED') AS audits",
          )
        )[0];
      const day = async () => {
        const window = {
          from: new Date(Date.now() - minutes(24 * 60)).toISOString(),
          to: new Date(Date.now() + minutes(1)).toISOString(),
        };
        return store.asApi(async (tx) => ({
          summary: await createPostgresCardMachinePaymentStore({
            scope: store.ownerScope,
            authorize: async () => true,
          }).summarize(tx, window),
          listed: await listPaperSlipDifferences(tx, store.ownerScope, {
            takenFrom: window.from,
            takenTo: window.to,
          }),
          byOrder: await listPaperSlipDifferences(tx, store.ownerScope, {
            orderReferences: [bill.orderReference],
          }),
        }));
      };
      await work({
        store,
        server,
        bill,
        rows,
        written,
        day,
        settleAs,
        paidAt,
        sessionReference,
      });
    } finally {
      vi.unstubAllEnvs();
      if (store !== null) await store.close();
      for (const name of [api, api + "_w"]) {
        await admin.query("DROP OWNED BY " + name).catch(() => undefined);
        await admin.query("DROP ROLE " + name).catch(() => undefined);
      }
      await admin.end();
    }
  });
}

it("a table's card machine slip that took $0.50 more is recorded by the staff member beside the bill's payment", () =>
  paperTable(
    "wp2423_tpsd_staff",
    async ({ server, bill, rows, written, day, settleAs, paidAt }) => {
      const owed = BigInt(bill.owed.totalMinor);
      const settle = settleAs(server);
      const nothing = await written();
      // Another amount without saying why: refused with the bill's amount, nothing written.
      await assert.rejects(
        settle("CardMachine", { amountMinor: String(owed + 50n), reason: null }),
        (error) =>
          error.code === "TABLE_CHECKOUT_SLIP_AMOUNT_DIFFERS" && error.totalMinor === String(owed),
      );
      // More than twice the bill is a typing mistake on the slip amount (said as such).
      await assert.rejects(
        settle("CardMachine", { amountMinor: String(2n * owed + 1n), reason: "PriceChanged" }),
        { code: "TABLE_CHECKOUT_SLIP_AMOUNT_INVALID" },
      );
      assert.deepEqual(await written(), nothing);
      // A price changed since the slip was written: the slip took $0.50 more.
      const paid = await settle("CardMachine", {
        amountMinor: String(owed + 50n),
        reason: "PriceChanged",
      });
      assert.equal(paid.status, "Recorded");
      assert.equal(paid.bill.owed.totalMinor, "0");
      assert.equal(paid.bill.settlement.recordedAfterOutage, true);
      // The table's payment is the bill's amount; the order lines are untouched.
      assert.deepEqual(
        await rows(
          "SELECT method,total_minor::text AS total,recording_reason,taken_at FROM rms_payment.dining_table_settlement",
        ),
        [
          {
            method: "CardMachine",
            total: String(owed),
            recording_reason: "RecordedAfterOutage",
            taken_at: new Date(paidAt),
          },
        ],
      );
      assert.deepEqual(
        await rows(
          "SELECT tender,slip_taken_minor::text AS slip,system_taken_minor::text AS system,difference_minor::int AS difference,reason_code,approval,actor_id::text AS actor,order_id::text AS order FROM rms_payment.dining_table_paper_slip_difference",
        ),
        [
          {
            tender: "CardMachine",
            slip: String(owed + 50n),
            system: String(owed),
            difference: 50,
            reason_code: "PriceChanged",
            approval: "WithinStaffLimit",
            actor: id(0x710),
            order: bill.orderReference,
          },
        ],
      );
      assert.deepEqual(
        await rows(
          "SELECT reason_code,actor_reference::text AS actor,after_summary_json->>'differenceMinor' AS difference FROM platform_audit.audit_record WHERE action_code='PAYMENT_PAPER_SLIP_DIFFERENCE_RECORDED'",
        ),
        [{ reason_code: "PRICE_CHANGED", actor: id(0x710), difference: "50" }],
      );
      // Settlement's card machine section, Reports and order detail read it as a counter slip's.
      const { summary, listed, byOrder } = await day();
      assert.equal(summary.slipDifferenceCount, 1);
      assert.equal(summary.slipDifferenceMinor, 50n);
      assert.equal(summary.cash.slipDifferenceCount, 0);
      assert.deepEqual(
        listed.map((entry) => [
          entry.orderReference,
          entry.tender,
          entry.differenceMinor,
          entry.takenAt,
        ]),
        [[bill.orderReference, "CardMachine", 50n, paidAt]],
      );
      assert.deepEqual(
        byOrder.map((entry) => [entry.slipTakenMinor, entry.systemTakenMinor, entry.approval]),
        [[owed + 50n, owed, "WithinStaffLimit"]],
      );
      // Append-only, even for the owner.
      await assert.rejects(
        rows("UPDATE rms_payment.dining_table_paper_slip_difference SET difference_minor=1"),
        /append-only/u,
      );
      await assert.rejects(
        rows("DELETE FROM rms_payment.dining_table_paper_slip_difference"),
        /append-only/u,
      );
    },
  ));

it("a table's cash slip $7.00 short is refused for the staff member and recorded by a manager", () =>
  paperTable("wp2423_tpsd_mgr", async ({ store, server, bill, rows, written, day, settleAs }) => {
    const owed = BigInt(bill.owed.totalMinor);
    // The cash total, rounded to 5 cents as the drawer takes it.
    const cashTotal = ((owed + 2n) / 5n) * 5n;
    const slip = {
      amountMinor: String(cashTotal - 700n),
      reason: "ChargedWrongAmount",
      cashTotalMinor: String(cashTotal),
    };
    const nothing = await written();
    await assert.rejects(
      settleAs(server)("Cash", slip),
      (error) =>
        error.code === "TABLE_CHECKOUT_SLIP_DIFFERENCE_NEEDS_MANAGER" &&
        error.totalMinor === String(cashTotal),
    );
    assert.deepEqual(await written(), nothing);
    const manager = await store.staff(id(0x720), [
      "ordering.order.create_staff",
      "dining.operate",
      "dining.session.close",
      "payment.refund.approve",
    ]);
    const paid = await settleAs(manager)("Cash", slip);
    assert.equal(paid.status, "Recorded");
    assert.deepEqual(
      await rows(
        "SELECT s.method,s.total_minor::text AS total,d.slip_taken_minor::text AS slip,d.difference_minor::int AS difference,d.reason_code,d.approval,d.actor_id::text AS actor FROM rms_payment.dining_table_paper_slip_difference d JOIN rms_payment.dining_table_settlement s USING (settlement_id)",
      ),
      [
        {
          method: "Cash",
          total: String(cashTotal),
          slip: String(cashTotal - 700n),
          difference: -700,
          reason_code: "ChargedWrongAmount",
          approval: "Manager",
          actor: id(0x720),
        },
      ],
    );
    const { summary, byOrder } = await day();
    assert.equal(summary.slipDifferenceCount, 0);
    assert.equal(summary.cash.slipDifferenceCount, 1);
    assert.equal(summary.cash.slipDifferenceMinor, -700n);
    assert.deepEqual(
      byOrder.map((entry) => [entry.tender, entry.differenceMinor, entry.reason, entry.approval]),
      [["Cash", -700n, "ChargedWrongAmount", "Manager"]],
    );
    // The database refuses a difference that is not its table payment's, even outside the product.
    await assert.rejects(
      store.asApi(async (tx) => {
        await tx.query(
          "SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)",
          [store.ownerScope.brandReference, store.ownerScope.storeReference],
        );
        const [settlement] = (
          await tx.query(
            "SELECT settlement_id::text AS id FROM rms_payment.dining_table_settlement",
          )
        ).rows;
        return tx.query(
          `INSERT INTO rms_payment.dining_table_paper_slip_difference VALUES
           ($1,$2,$3,$4,$5,'Cash',$6,$7,100,'CAD','PriceChanged','WithinStaffLimit',$8,now(),$9)`,
          [
            store.ownerScope.tenantReference,
            store.ownerScope.brandReference,
            store.ownerScope.storeReference,
            settlement.id,
            bill.orderReference,
            String(cashTotal + 100n),
            String(cashTotal),
            id(0x720),
            id(0x799),
          ],
        );
      }),
      /duplicate key|does not match its table payment/u,
    );
    assert.equal((await written()).differences, 1);
  }));
