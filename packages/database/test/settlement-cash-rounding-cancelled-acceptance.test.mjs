import assert from "node:assert/strict";
import pg from "pg";
import { it, vi } from "vitest";
import { withPaidBatchAcceptance } from "../../../apps/api/src/merchant-card-machine-payment.ts";
import { createMerchantBusinessDayWindows } from "../../../apps/api/src/merchant-business-day-window.ts";
import { createMerchantCardMachineCancellationRefund } from "../../../apps/api/src/merchant-card-machine-refund.ts";
import { createMerchantDiningTableClosePlan } from "../../../apps/api/src/merchant-dining-table-close-plan.ts";
import { createMerchantOrderStaffCancellation } from "../../../apps/api/src/merchant-order-staff-cancellation.ts";
import { createPersistentMerchantSettlement } from "../../../apps/api/src/persistent-merchant-settlement.ts";
import { createPersistentMerchantStoreReports } from "../../../apps/api/src/persistent-merchant-store-reports.ts";
import {
  loadCashRefundRoundingMinor,
  netCashRoundingMinor,
  parseSettlementView,
} from "../../../apps/merchant-web/src/settlement-client.ts";
import { loadOutboxEnvelope } from "../../bop/eventing/src/index.ts";
import { createInternalPaidOutcome } from "../../../tooling/environment/pilot-paid-outcome.mjs";
import { withIsolatedDatabase } from "../test-support/isolated-database.mjs";
import { prepareRealStaffRoundStore } from "../test-support/real-staff-round-store.mjs";
import { createPilotApiRole } from "../test-support/sole-operator-brand-gate.mjs";

const { Client } = pg;
const label = (n) => "01a0fc77-0000-7000-8000-" + n.toString(16).padStart(12, "0");

/**
 * WP-2423 batch 77 (v15 batch 76 live, polish-payments-settlement-counter, DEMO Store 2 Dec 1,
 * MAJOR money finding). Settlement said "Cash rounding −$0.22" under Net cash where the drawer
 * held −$0.04 of rounding (Reports: −$0.04; sales and tax after refunds $155.74 against Net taken
 * $155.70). The day's cash refunds were table rounds of $7.77 taken in cash as $7.75, cancelled
 * when the guests left and given back $7.75 the same day. Their payments' rounding counted in
 * Settlement; the matching rounding of the give-backs did not, because Settlement took the
 * refunds' rounding from Reports and Reports lists those orders apart, with no refunds.
 *
 * Here a pay-first table pays three rounds in cash ($7.77 each, $7.75 in the drawer), the guests
 * leave, staff cancel the rounds ("Guests left") and give back $7.75 for each from the drawer.
 * A party at the next table pays its round in cash ($8.23, $8.25 in the drawer) and stays. The
 * day's Settlement and Reports are read as the routes answer them, through the real Settlement
 * and Reports clients, and the rounding Settlement says is in Net cash is +$0.02: sales, tax and
 * tips after refunds plus the cash rounding are the Net cash, to the cent. Every command and read
 * runs as the restricted NOBYPASSRLS API role holding the rendered pilot ACL. TEST-ONLY:
 * synthetic references only.
 */
it("Settlement's cash rounding leaves out what same-day cancelled cash rounds handed back", async () => {
  await withIsolatedDatabase({ caseId: "wp2423_sccr" }, async (context) => {
    const admin = new Client(context.clientConfig);
    await admin.connect();
    vi.stubEnv("NODE_ENV", "development");
    const api = await createPilotApiRole(admin, context, "wp2423_sccr");
    let store = null;
    try {
      store = await prepareRealStaffRoundStore({
        admin,
        context,
        api,
        paymentTiming: "PayFirst",
        otherTables: 1,
      });
      const { soup, tableReference, reference, now } = store;
      const rows = async (sql, values = []) => (await admin.query(sql, values)).rows;
      // A manager: takes payment at the table, closes out a table whose guests left, and reads
      // the day's Settlement and Reports.
      const server = await store.staff(label(0x700), [
        "ordering.order.create_staff",
        "dining.operate",
        "dining.session.close",
        "ordering.order.cancel",
        "payment.refund.request",
        "payment.refund.execute",
        "payment.settlement.read",
        "reporting.sales.read",
      ]);
      const as = (who) => ({ sessionCookie: who.sessionCookie, csrf: who.csrf });
      let pipeline = null;
      const counter = await store.counterFor(server, {
        decorateStaffRoundPipeline: (real) => (pipeline = real),
        resolveOnlinePayment: async () => ({ status: "Unavailable" }),
      });
      const pay = withPaidBatchAcceptance(counter.cardMachinePayment, {
        accept: await store.acceptanceFor(server),
        nextReference: reference,
        onNotAccepted: (error) => {
          throw error;
        },
      });
      const payInCash = async (round) => {
        const paid = await pay({
          ...as(server),
          command: {
            operationReference: reference(),
            orderReference: round.order,
            orderBatchReference: round.batch,
            expectedTotalMinor: round.total,
            slipReference: null,
            takenAt: null,
            tenderedMinor: "1000",
          },
        });
        assert.equal(paid.status, "Recorded");
        return paid.cash;
      };

      const joinPhone = async (atTable) => {
        const entered = await pipeline.enter({ tableReference: atTable, requestedAt: now() });
        const issued = await pipeline.openTable(as(server), { tableReference: atTable });
        const joined = await pipeline.join(entered.credentials, {
          joinCredential: issued.joinCredential,
          operationReference: reference(),
        });
        return (
          await pipeline.bind(entered.credentials, {
            operationReference: reference(),
            admissionReference: joined.admissionReference,
          })
        ).credentials;
      };
      /** A guest adds a soup and presses "Continue to payment" with a tip: placed, not paid. */
      const placeGuestRound = async (tipMinor, atTable = tableReference) => {
        const phone = await joinPhone(atTable);
        const cart = await pipeline.selectCart(phone, {
          operationReference: reference(),
          requestedAt: now(),
        });
        const added = await pipeline.addItem(phone, {
          operationReference: reference(),
          cartReference: cart.cartReference,
          expectedCartVersion: cart.cartVersion,
          sellableReference: soup.skuReference,
          quantity: 1,
          optionSelections: [],
          customerNote: null,
          requestedAt: now(),
        });
        assert.equal(added.status, "Applied");
        const current = await pipeline.selectCart(phone, {
          operationReference: reference(),
          requestedAt: now(),
        });
        const quoted = await pipeline.quote(phone, {
          operationReference: reference(),
          cartReference: current.cartReference,
          cartVersion: current.cartVersion,
          requestedAt: now(),
        });
        await pipeline.saveDetails(phone, {
          operationReference: reference(),
          detailsReference: reference(),
          cartReference: current.cartReference,
          cartVersion: current.cartVersion,
          quoteReference: quoted.quoteReference,
        });
        const checkout = await pipeline.startCheckout(phone, {
          createOperationReference: reference(),
          cartReference: current.cartReference,
          cartVersion: current.cartVersion,
          quoteReference: quoted.quoteReference,
        });
        assert.equal(checkout.status, "Started");
        await pipeline.preparePayment(phone, {
          checkoutSessionReference: checkout.checkoutSessionReference,
          selectionReference: reference(),
          tip: { amountMinor: BigInt(tipMinor), currencyCode: "CAD" },
          recordedAfterOutage: false,
        });
        const [row] = await rows(
          `SELECT b.order_batch_id::text AS batch,b.order_id::text AS "order"
           FROM rms_ordering.order_batch b ORDER BY b.submitted_at DESC LIMIT 1`,
        );
        // The soup (6.50) and 13 % tax is 7.35; the guest's tip on top.
        return { ...row, total: String(735 + tipMinor) };
      };

      // ── The first party: three rounds paid in cash, $7.77 each, $7.75 in the drawer.
      await pipeline.openTable(as(server), { tableReference });
      const cancelled = [];
      for (let n = 0; n < 3; n++) {
        const round = await placeGuestRound(42);
        const taken = await payInCash(round);
        assert.deepEqual([taken.cashTotalMinor, taken.roundingMinor], ["775", "-2"]);
        cancelled.push(round);
      }
      assert.equal(new Set(cancelled.map((round) => round.order)).size, 1, "one table order");
      const [first] = cancelled;

      // The pilot business worker's paid-outcome consumer confirms the rounds staff took.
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
          actorReference: label(0x720),
        },
      );
      const consumed = new Set();
      const confirmPaid = async () => {
        for (const { event } of await rows(
          "SELECT event_id::text AS event FROM platform_eventing.outbox_event WHERE event_type='PaymentSucceeded' ORDER BY recorded_at",
        ))
          if (!consumed.has(event)) {
            consumed.add(event);
            await store.restricted.run(async (tx) =>
              paidOutcome.consume(tx, await loadOutboxEnvelope(tx, event)),
            );
          }
      };
      await confirmPaid();

      const [{ session: diningSessionReference }] = await rows(
        "SELECT dining_session_id::text AS session FROM rms_ordering.order_header WHERE order_id=$1",
        [first.order],
      );
      const persistence = { ...server.persistence, now };
      const configuration = async () => ({
        providerAccountReference: store.providerAccountReference,
        environment: "Test",
      });
      const plan = () =>
        createMerchantDiningTableClosePlan({
          persistence,
          authentication: server.authentication,
          resolveRefundConfiguration: configuration,
        })({ ...as(server), query: { orderReference: first.order, diningSessionReference } });
      const cancelRound = createMerchantOrderStaffCancellation({
        persistence,
        authentication: server.authentication,
        installContext: async (tx, selected) => {
          await tx.query(
            "SELECT set_config('bop.tenant_id',$1,true),set_config('bop.brand_id',$2,true),set_config('bop.store_id',$3,true)",
            [selected.tenantReference, selected.brandReference, selected.storeReference],
          );
        },
        nextReference: reference,
        resolveRefundConfiguration: configuration,
      });
      const recordRefund = createMerchantCardMachineCancellationRefund({
        persistence,
        authentication: server.authentication,
        nextReference: reference,
      });

      // ── The guests left: each round cancelled ("Guests left"), $7.75 given back from the drawer.
      for (const round of cancelled) {
        const current = await plan();
        const reply = await cancelRound({
          ...as(server),
          command: {
            orderReference: first.order,
            orderBatchReference: round.batch,
            expectedOrderVersion: current.orderVersion,
            operationReference: reference(),
            reasonCode: "GUEST_LEFT",
          },
        });
        assert.equal(reply.status, "Cancelled");
      }
      for (const round of cancelled) {
        const given = await recordRefund({
          ...as(server),
          command: {
            operationReference: reference(),
            orderReference: first.order,
            orderBatchReference: round.batch,
            slipReference: null,
            refundedAt: null,
          },
        });
        assert.equal(given.amountMinor, "775");
      }

      // ── A party at the next table pays its round in cash: $8.23, $8.25 in the drawer.
      const [nextTable] = store.otherTableReferences;
      await pipeline.openTable(as(server), { tableReference: nextTable });
      const kept = await placeGuestRound(88, nextTable);
      assert.notEqual(kept.order, first.order, "the other table's own order");
      const keptCash = await payInCash(kept);
      assert.deepEqual([keptCash.cashTotalMinor, keptCash.roundingMinor], ["825", "2"]);
      await confirmPaid();

      // Append-only: every payment and give-back as recorded.
      assert.deepEqual(
        await rows(
          `SELECT p.total_minor::text AS total,p.rounding_minor::text AS rounding,
             coalesce(sum(r.amount_minor),0)::text AS given
           FROM rms_payment.card_machine_payment p
           LEFT JOIN rms_payment.card_machine_refund r ON r.card_machine_payment_id=p.card_machine_payment_id
           WHERE p.tender='Cash' GROUP BY p.card_machine_payment_id,p.total_minor,p.rounding_minor,p.recorded_at ORDER BY p.recorded_at`,
        ),
        [
          { total: "777", rounding: "-2", given: "775" },
          { total: "777", rounding: "-2", given: "775" },
          { total: "777", rounding: "-2", given: "775" },
          { total: "823", rounding: "2", given: "0" },
        ],
      );

      // ── The day's Settlement and Reports, as their routes answer them and the pages read them.
      // The Store's published configuration (its business day), as the pilot reads it.
      const readPersistence = {
        ...persistence,
        publication: {
          configurationType: "STORE_CONFIGURATION",
          purposeCode: "STORE_CONFIGURATION",
          requiredLiveGateRequirementCodes: ["SYNTHETIC_STORE_READY"],
        },
      };
      const settlementRead = createPersistentMerchantSettlement({
        persistence: readPersistence,
        resolveConfiguration: configuration,
        settlementRunReference: async () => null,
      });
      const reportsRead = createPersistentMerchantStoreReports({
        persistence: readPersistence,
        resolveConfiguration: configuration,
      });
      // The business day the drawer took and gave back this money in, by the Store's own
      // business-day owner: asked by date, not "the last closed day" (null), which is the day
      // before whenever the Store's setup began before today's 04:00 start (CI 2026-12-10 at
      // 05:01 Toronto read the empty day before).
      const businessDays = createMerchantBusinessDayWindows({
        persistence: readPersistence,
        scope: store.ownerScope,
        timeZone: "America/Toronto",
        authorize: async () => true,
      });
      const paidDays = await store.asApi(async (tx) => {
        const recorded = await tx.query(
          "SELECT recorded_at AS at FROM rms_payment.card_machine_payment WHERE tender='Cash' UNION ALL SELECT recorded_at FROM rms_payment.card_machine_refund",
          [],
        );
        const dates = new Set();
        for (const { at } of recorded.rows)
          dates.add((await businessDays.dayOf(tx, new Date(at).toISOString())).businessDate);
        return [...dates];
      });
      assert.equal(paidDays.length, 1, "every payment and give-back in one business day");
      const [businessDate] = paidDays;
      const day = parseSettlementView(
        JSON.parse(
          JSON.stringify(
            await settlementRead({ sessionCookie: server.sessionCookie, businessDate }),
          ),
        ),
      );
      assert.equal(day.businessDate, businessDate);
      const report = JSON.parse(
        JSON.stringify(
          await reportsRead.read({
            sessionCookie: server.sessionCookie,
            from: day.businessDate,
            to: day.businessDate,
          }),
        ),
      );
      assert.ok(day.cash);
      assert.deepEqual(
        {
          received: day.cash.received,
          rounding: day.cash.roundingMinor,
          refunded: day.cash.refunded,
          net: day.cash.netMinor,
        },
        {
          received: { count: 4, amountMinor: "3150", currencyCode: "CAD" },
          rounding: "-4",
          refunded: { count: 3, amountMinor: "2325", currencyCode: "CAD" },
          net: "825",
        },
      );
      // Reports lists the cancelled table apart: its payments, their rounding, given back.
      assert.deepEqual(day.reportsLeftOut, [
        {
          channel: "Cash",
          orderCount: 1,
          amountMinor: "2325",
          cashRoundingMinor: "-6",
          currencyCode: "CAD",
        },
      ]);
      const cash = report.byChannel.find((entry) => entry.channel === "Cash");
      assert.deepEqual(
        [cash.cashRoundingMinor, cash.refunds.cashRoundingMinor, report.summary.refundCount],
        ["2", "0", 0],
      );
      // The page's own figure: the refunds' rounding read from Reports' day by the real client.
      const refundRounding = await loadCashRefundRoundingMinor(
        async () =>
          new globalThis.Response(JSON.stringify(report), {
            status: 200,
            headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
          }),
        day.businessDate,
        new globalThis.AbortController().signal,
      );
      assert.equal(refundRounding, "0");
      const rounding = netCashRoundingMinor(day.cash, refundRounding, day.reportsLeftOut);
      assert.equal(rounding, "2", "the +$0.02 the drawer took on the party that stayed");
      // Sales, tax and tips after refunds plus the cash rounding are the Net cash, to the cent.
      const summary = report.summary;
      assert.equal(
        BigInt(summary.netSalesAfterRefundsMinor) +
          BigInt(summary.taxAfterRefundsMinor) +
          BigInt(summary.tipsMinor) -
          BigInt(summary.refunds.tipsMinor) +
          BigInt(rounding),
        BigInt(day.cash.netMinor),
      );
      assert.equal(summary.netCollectedMinor, day.cash.netMinor);

      assert.deepEqual(
        await store.asApi(async (tx) => {
          const seen = await tx.query(
            "SELECT current_user AS who, (SELECT rolbypassrls FROM pg_roles WHERE rolname=current_user) AS bypass",
            [],
          );
          return seen.rows[0];
        }),
        { who: api, bypass: false },
      );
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
});
