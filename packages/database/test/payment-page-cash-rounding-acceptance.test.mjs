import assert from "node:assert/strict";
import pg from "pg";
import { it, vi } from "vitest";
import { withPaidBatchAcceptance } from "../../../apps/api/src/merchant-card-machine-payment.ts";
import { createMerchantCardMachineCancellationRefund } from "../../../apps/api/src/merchant-card-machine-refund.ts";
import { createMerchantDiningTableClosePlan } from "../../../apps/api/src/merchant-dining-table-close-plan.ts";
import { createMerchantOrderStaffCancellation } from "../../../apps/api/src/merchant-order-staff-cancellation.ts";
import { createMerchantRefundPaymentContext } from "../../../apps/api/src/merchant-refund-payment-context.ts";
import { createOrdinaryRefundClient } from "../../../apps/merchant-web/src/ordinary-refund-client.ts";
import {
  paymentStateLabel,
  paymentSummaryLines,
  paymentWaitingText,
} from "../../../apps/merchant-web/src/RefundPaymentPage.tsx";
import { loadOutboxEnvelope } from "../../bop/eventing/src/index.ts";
import { createInternalPaidOutcome } from "../../../tooling/environment/pilot-paid-outcome.mjs";
import { withIsolatedDatabase } from "../test-support/isolated-database.mjs";
import { prepareRealStaffRoundStore } from "../test-support/real-staff-round-store.mjs";
import { createPilotApiRole } from "../test-support/sole-operator-brand-gate.mjs";

const { Client } = pg;
const label = (n) => "01a0fc75-0000-7000-8000-" + n.toString(16).padStart(12, "0");

/**
 * WP-2423 batch 75 (v15 batch 74 live, orders-read-mixed-refunds, DEMO Store 2 order 13). A
 * pay-first table paid one round on the card machine ($8.90 with the guest's tip) and one in cash
 * ($7.77, the drawer took $7.75). The guests left and staff cancelled both rounds with the reason
 * "Guests left". Live, the cash round's payment page read "Paid in cash $7.75" but "Being refunded
 * $7.77 / A refund of $7.77 is being made", and after the $7.75 was given back "Refunded $7.77";
 * the card round's page said "A refund of $8.90 is being made" while it was waiting for staff to
 * refund it on the machine. Here each payment's page is read (as the route answers it, parsed by
 * the real Payments client, and said by the page's own figures and words) before and after each
 * refund is recorded, and its figures are what the card machine and the drawer took and gave back.
 * Every command and read runs as the restricted NOBYPASSRLS API role holding the rendered pilot
 * ACL. TEST-ONLY: synthetic references only.
 */
it("a cancelled table's card-machine and rounded cash payment pages say what each takes and gives back", async () => {
  await withIsolatedDatabase({ caseId: "wp2423_ppcr" }, async (context) => {
    const admin = new Client(context.clientConfig);
    await admin.connect();
    vi.stubEnv("NODE_ENV", "development");
    const api = await createPilotApiRole(admin, context, "wp2423_ppcr");
    let store = null;
    try {
      store = await prepareRealStaffRoundStore({ admin, context, api, paymentTiming: "PayFirst" });
      const { soup, tableReference, reference, now } = store;
      const rows = async (sql, values = []) => (await admin.query(sql, values)).rows;
      // A manager: takes payment at the table and closes out a table whose guests left.
      const server = await store.staff(label(0x700), [
        "ordering.order.create_staff",
        "dining.operate",
        "dining.session.close",
        "ordering.order.cancel",
        // The payment's page (Payments and refunds), as a manager reads it.
        "payment.refund.request",
        "payment.refund.execute",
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
      const record = (round, overrides = {}) =>
        pay({
          ...as(server),
          command: {
            operationReference: reference(),
            orderReference: round.order,
            orderBatchReference: round.batch,
            expectedTotalMinor: round.total,
            slipReference: null,
            takenAt: null,
            ...overrides,
          },
        });

      // The table is seated; each round comes from a guest's phone at it (a guest who joined).
      const table = await pipeline.openTable(as(server), { tableReference });
      assert.equal(table.status, "Opened");
      const joinPhone = async () => {
        const entered = await pipeline.enter({ tableReference, requestedAt: now() });
        const issued = await pipeline.openTable(as(server), { tableReference });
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
      const placeGuestRound = async (tipMinor) => {
        const phone = await joinPhone();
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
          `SELECT b.order_batch_id::text AS batch,b.order_id::text AS "order",b.submission_id::text AS submission,
             b.source_cart_id::text AS cart,b.source_cart_version AS "cartVersion",b.quote_id::text AS quote,
             l.payment_operation_id::text AS operation,s.guest_session_id::text AS guest
           FROM rms_ordering.order_batch b
           JOIN rms_ordering.order_capacity_link l ON l.order_batch_id=b.order_batch_id AND l.link_json->>'owner'='Dining'
           JOIN rms_ordering.order_submission_record s ON s.submission_id=b.submission_id
           ORDER BY b.submitted_at DESC LIMIT 1`,
        );
        // The soup (6.50) and 13 % tax is 7.35; the guest's tip on top.
        return { ...row, total: String(735 + tipMinor) };
      };

      // ── Round 1 on the card machine with the guest's tip (7.35 + 1.55 = 8.90).
      const first = await placeGuestRound(155);
      const card = await record(first, { slipReference: "AUTH 8901" });
      assert.deepEqual([card.status, card.acceptance], ["Recorded", "Accepted"]);
      // ── Round 2 in cash: 7.77 rounds to 7.75 in the drawer.
      const second = await placeGuestRound(42);
      assert.equal(second.order, first.order, "a later round of the table's order");
      const cash = await record(second, { tenderedMinor: "1000" });
      assert.deepEqual(
        [cash.status, cash.cash.cashTotalMinor, cash.cash.roundingMinor],
        ["Recorded", "775", "-2"],
      );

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
      for (const { event } of await rows(
        "SELECT event_id::text AS event FROM platform_eventing.outbox_event WHERE event_type='PaymentSucceeded' ORDER BY recorded_at",
      ))
        await store.restricted.run(async (tx) =>
          paidOutcome.consume(tx, await loadOutboxEnvelope(tx, event)),
        );

      const [{ session: diningSessionReference }] = await rows(
        "SELECT dining_session_id::text AS session FROM rms_ordering.order_header WHERE order_id=$1",
        [first.order],
      );
      const persistence = { ...server.persistence, now };
      // The pilot's refund configuration: the staff member's role is a Store Manager's.
      const roleCodes = (await rows("SELECT to_jsonb(r) AS r FROM bop_permission.role r")).flatMap(
        ({ r }) =>
          Object.values(r).filter(
            (value) => typeof value === "string" && value.startsWith("synthetic_acceptance_"),
          ),
      );
      const refundConfiguration = async () => ({
        providerAccountReference: store.providerAccountReference,
        environment: "Test",
      });
      // The pilot's compositions (tooling/environment/pilot-merchant.mjs).
      const plan = () =>
        createMerchantDiningTableClosePlan({
          persistence,
          authentication: server.authentication,
          resolveRefundConfiguration: refundConfiguration,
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
        resolveRefundConfiguration: refundConfiguration,
      });
      const recordRefund = createMerchantCardMachineCancellationRefund({
        persistence,
        authentication: server.authentication,
        nextReference: reference,
      });
      const paymentPage = createMerchantRefundPaymentContext({
        persistence,
        authentication: server.authentication,
        resolveConfiguration: async () => ({
          ...(await refundConfiguration()),
          roleMapping: { Manager: roleCodes, Owner: [], Finance: [] },
        }),
      });
      const intents = Object.fromEntries(
        (
          await rows(
            "SELECT tender,payment_intent_id::text AS intent FROM rms_payment.card_machine_payment ORDER BY recorded_at",
          )
        ).map((row) => [row.tender, row.intent]),
      );
      /**
       * Each payment's page as staff read it: the reply as JSON, parsed by the real Payments
       * client, then the page's state, its summary lines and why nothing more can be refunded.
       */
      const readPages = async () => {
        const pages = {};
        for (const [tender, intent] of Object.entries(intents)) {
          const reply = JSON.parse(
            JSON.stringify(
              await paymentPage({ ...as(server), query: { paymentIntentReference: intent } }),
            ),
          );
          assert.equal(reply.orderReference, first.order);
          const parsed = await createOrdinaryRefundClient(
            async () =>
              new globalThis.Response(JSON.stringify(reply), {
                status: 200,
                headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
              }),
          ).context(intent, "a".repeat(43));
          const [stateLine, ...lines] = paymentSummaryLines(parsed);
          assert.deepEqual(stateLine, ["State", paymentStateLabel(parsed)]);
          pages[tender] = {
            state: paymentStateLabel(parsed),
            lines,
            waiting: paymentWaitingText(parsed),
          };
        }
        return pages;
      };

      // ── Before anything was cancelled: paid, nothing to give back.
      assert.deepEqual(await readPages(), {
        CardMachine: {
          state: "Paid",
          lines: [
            ["Paid", "$8.90"],
            ["Refunded", "$0.00"],
            ["Being refunded", "$0.00"],
          ],
          waiting: null,
        },
        Cash: {
          state: "Paid",
          lines: [
            ["Before cash rounding", "$7.77"],
            ["Cash rounding", "−$0.02"],
            ["Paid in cash", "$7.75"],
            ["Refunded", "$0.00"],
            ["Being refunded", "$0.00"],
          ],
          waiting: null,
        },
      });

      // b76 (v15 b75 live): the cash round was taken at the table (it is no counter order), so
      // its page says so and that its refunds are recorded on the order; a card payment says
      // nothing about it. Read as the pilot API role (an unreadable entry would say nothing).
      for (const [tender, intent] of Object.entries(intents))
        assert.equal(
          (await paymentPage({ ...as(server), query: { paymentIntentReference: intent } }))
            .cashTakenAt,
          tender === "Cash" ? "Table" : null,
        );

      // ── The guests left: both rounds are cancelled from the Tables plan, "Guests left".
      for (const batch of [first.batch, second.batch]) {
        const current = await plan();
        const reply = await cancelRound({
          ...as(server),
          command: {
            orderReference: first.order,
            orderBatchReference: batch,
            expectedOrderVersion: current.orderVersion,
            operationReference: reference(),
            reasonCode: "GUEST_LEFT",
          },
        });
        assert.equal(reply.status, "Cancelled");
      }
      // Waiting for staff: refund $8.90 on the machine, give back the $7.75 the drawer took.
      assert.deepEqual(await readPages(), {
        CardMachine: {
          state: "Paid, to refund on the card machine",
          lines: [
            ["Paid", "$8.90"],
            ["Refunded", "$0.00"],
            ["To refund on the card machine", "$8.90"],
          ],
          waiting:
            "Waiting for staff to refund $8.90 on the card machine and record it on the order.",
        },
        Cash: {
          state: "Paid, to give back in cash",
          lines: [
            ["Before cash rounding", "$7.77"],
            ["Cash rounding", "−$0.02"],
            ["Paid in cash", "$7.75"],
            ["Refunded", "$0.00"],
            ["To give back in cash", "$7.75"],
          ],
          waiting:
            "Waiting for staff to give back $7.75 in cash from the drawer and record it on the order.",
        },
      });
      const refund = (round, slipReference) =>
        recordRefund({
          ...as(server),
          command: {
            operationReference: reference(),
            orderReference: first.order,
            orderBatchReference: round.batch,
            slipReference,
            refundedAt: null,
          },
        });

      // ── The $7.75 given back from the drawer.
      assert.equal((await refund(second, null)).amountMinor, "775");
      const afterCash = await readPages();
      assert.deepEqual(afterCash.Cash, {
        state: "Refunded",
        lines: [
          ["Before cash rounding", "$7.77"],
          ["Cash rounding", "−$0.02"],
          ["Paid in cash", "$7.75"],
          ["Refunded", "$7.75"],
          ["Being refunded", "$0.00"],
        ],
        waiting: null,
      });
      assert.equal(afterCash.CardMachine.state, "Paid, to refund on the card machine");

      // ── The $8.90 refunded on the card machine, recorded with its slip.
      assert.equal((await refund(first, "REF 890")).amountMinor, "890");
      const afterCard = await readPages();
      assert.deepEqual(afterCard.CardMachine, {
        state: "Refunded",
        lines: [
          ["Paid", "$8.90"],
          ["Refunded", "$8.90"],
          ["Being refunded", "$0.00"],
        ],
        waiting: null,
      });
      assert.deepEqual(afterCard.Cash, afterCash.Cash);
      // Append-only: the payments are unchanged; one refund each, as recorded.
      assert.deepEqual(
        await rows(
          "SELECT p.tender,p.total_minor::text AS total,p.rounding_minor::text AS rounding,r.amount_minor::text AS refunded FROM rms_payment.card_machine_payment p JOIN rms_payment.card_machine_refund r ON r.card_machine_payment_id=p.card_machine_payment_id ORDER BY p.recorded_at",
        ),
        [
          { tender: "CardMachine", total: "890", rounding: "0", refunded: "890" },
          { tender: "Cash", total: "777", rounding: "-2", refunded: "775" },
        ],
      );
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
