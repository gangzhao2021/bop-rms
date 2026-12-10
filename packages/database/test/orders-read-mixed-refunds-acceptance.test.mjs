import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import pg from "pg";
import { it, vi } from "vitest";
import { withPaidBatchAcceptance } from "../../../apps/api/src/merchant-card-machine-payment.ts";
import { createMerchantCardMachineCancellationRefund } from "../../../apps/api/src/merchant-card-machine-refund.ts";
import { createMerchantDiningTableClosePlan } from "../../../apps/api/src/merchant-dining-table-close-plan.ts";
import { createMerchantOrderStaffCancellation } from "../../../apps/api/src/merchant-order-staff-cancellation.ts";
import { createMerchantRefundPaymentContext } from "../../../apps/api/src/merchant-refund-payment-context.ts";
import { createPersistentMerchantOrderQueue } from "../../../apps/api/src/persistent-merchant-order-queue.ts";
import {
  parseCurrentOrderDetail,
  parseCurrentOrderQueue,
} from "../../../apps/merchant-web/src/current-order-queue-client.ts";
import {
  orderAmountRefunded,
  orderAmountTaken,
} from "../../../apps/merchant-web/src/CurrentOrderQueuePage.tsx";
import { loadOutboxEnvelope } from "../../bop/eventing/src/index.ts";
import { createInternalPaidOutcome } from "../../../tooling/environment/pilot-paid-outcome.mjs";
import { withIsolatedDatabase } from "../test-support/isolated-database.mjs";
import { prepareRealStaffRoundStore } from "../test-support/real-staff-round-store.mjs";
import { createPilotApiRole } from "../test-support/sole-operator-brand-gate.mjs";

const { Client } = pg;
const label = (n) => "01a0fc74-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const hash = (value) => "sha256:" + createHash("sha256").update(value).digest("hex");

/**
 * WP-2423 batch 74 (v15 batch 73 live, DEMO Store 2 order 10, BLOCKER). A pay-first table paid one
 * round on the card machine ($8.90 with the guest's tip), one in cash ($7.77, the drawer took
 * $7.75) and one on the guest's phone ($7.35). The guests left; staff cancelled the rounds and gave
 * the money back one way at a time. Live, the moment the cash given back was recorded, Orders hid
 * the order ("can't be shown here right now"), Tables could not read the table's order and the
 * card refund could not be recorded from any screen: the order's payment position covered every
 * tender at the Order's amounts ($7.35 + $7.77 back) and the Orders page held it to the $7.35 paid
 * online. Here, after each step, the Orders list and the order's own read (parsed by the real
 * Orders client, as the routes answer them), the Tables close plan and each payment's page read
 * the order, and the figures add up to what each tender took and gave back. Every command and
 * read runs as the restricted NOBYPASSRLS API role holding the rendered pilot ACL. TEST-ONLY: the
 * guest's online payment rows and its status projection are seeded by the database owner (every
 * trigger runs); synthetic references only.
 */
it("a table paid on the phone, the card machine and in cash stays readable while each refund is recorded", async () => {
  await withIsolatedDatabase({ caseId: "wp2423_ormr" }, async (context) => {
    const admin = new Client(context.clientConfig);
    await admin.connect();
    vi.stubEnv("NODE_ENV", "development");
    const api = await createPilotApiRole(admin, context, "wp2423_ormr");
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

      /** TEST-ONLY: the guest's online payment for the round, as Payment records it (owner seed). */
      let seeded = 0;
      const seedPhonePayment = async (round, outcome) => {
        const n = (seeded += 1) * 0x40;
        const refs = {
          intent: label(0x1000 + n),
          attempt: label(0x1001 + n),
          observation: label(0x1002 + n),
          webhook: label(0x1003 + n),
          transaction: label(0x1004 + n),
          event: label(0x1005 + n),
          providerIntent: "pi_test" + String(n).padStart(8, "0"),
          providerEvent: "evt_test" + String(n).padStart(8, "0"),
        };
        const requestedAt = new Date(Date.now() - 60_000).toISOString();
        await admin.query(
          "INSERT INTO rms_payment.payment_intent (payment_intent_id,brand_id,store_id,payment_operation_id,order_id,order_batch_id,submission_id,guest_session_id,source_cart_id,source_cart_version,quote_id,preparation_id,capacity_allocation_id,intent_digest,preparation_source_digest,order_allocation_minor,tip_minor,total_minor,currency_code,payment_method,capture_mode,aggregate_version,creation_status,prepared_at,capacity_expires_at,created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,735,$16,$17,'CAD','OnlineCard','Automatic',1,'ProviderCreatePending',$18,$18::timestamptz+interval '30 minutes',$18)",
          [
            refs.intent,
            store.scope.brandReference,
            store.scope.storeReference,
            round.operation,
            round.order,
            round.batch,
            round.submission,
            round.guest,
            round.cart,
            round.cartVersion,
            round.quote,
            label(0x1006 + n),
            label(0x1007 + n),
            hash("intent" + n),
            hash("preparation" + n),
            Number(round.total) - 735,
            round.total,
            requestedAt,
          ],
        );
        await admin.query(
          "INSERT INTO rms_payment.payment_attempt (payment_attempt_id,brand_id,store_id,payment_intent_id,attempt_number,provider,provider_environment,provider_idempotency_digest,created_at) VALUES ($1,$2,$3,$4,1,'Stripe','Test',$5,$6)",
          [
            refs.attempt,
            store.scope.brandReference,
            store.scope.storeReference,
            refs.intent,
            hash("key" + n),
            requestedAt,
          ],
        );
        if (outcome === "CreateUnknown" || outcome === "CreateRefused") {
          // The guest tapped Pay and the card provider never created the payment: down or timed
          // out (the answer is unknown), or it refused the create. Payment records what the
          // creation service records; no card form was handed to the guest.
          await admin.query(
            "INSERT INTO rms_payment.payment_provider_observation (provider_observation_id,brand_id,store_id,payment_intent_id,payment_attempt_id,observation_kind,failure_code,retry_disposition,safe_reason_code,recorded_at) VALUES ($1,$2,$3,$4,$5,'Failure',$6,$7,$8,$9)",
            [
              refs.observation,
              store.scope.brandReference,
              store.scope.storeReference,
              refs.intent,
              refs.attempt,
              outcome === "CreateUnknown" ? "Unknown" : "InvalidRequest",
              outcome === "CreateUnknown" ? "Unknown" : "Never",
              outcome === "CreateUnknown" ? "CREATE_RESULT_UNKNOWN" : "CREATE_REFUSED",
              requestedAt,
            ],
          );
          return refs;
        }
        await handOff(refs, round, requestedAt);
        if (outcome !== "Open") await endPhonePayment(round, refs, outcome);
        return refs;
      };
      /** TEST-ONLY: the card provider created the attempt; its card form can reach the guest. */
      const handOff = (refs, round, at, client = admin, observation = refs.observation) =>
        client.query(
          "INSERT INTO rms_payment.payment_provider_observation (provider_observation_id,brand_id,store_id,payment_intent_id,payment_attempt_id,observation_kind,normalized_status,provider_intent_reference,requested_minor,authorized_minor,captured_minor,refunded_minor,currency_code,evidence_digest,provider_observed_at,recorded_at) VALUES ($1,$2,$3,$4,$5,'Snapshot','RequiresCustomerAction',$6,$7,0,0,0,'CAD',$8,$9,$9)",
          [
            observation,
            store.scope.brandReference,
            store.scope.storeReference,
            refs.intent,
            refs.attempt,
            refs.providerIntent,
            round.total,
            hash("observation" + observation),
            at,
          ],
        );
      /** TEST-ONLY: the card provider's terminal answer for the attempt (declined or succeeded). */
      const endPhonePayment = async (round, refs, outcome) => {
        const at = new Date(Date.now() - 1000).toISOString();
        const succeeded = outcome === "Succeeded";
        await admin.query(
          "INSERT INTO rms_payment.provider_webhook_record (webhook_receipt_id,brand_id,store_id,provider,provider_environment,provider_account_id,provider_event_id,provider_event_type,provider_created_at,received_at,signature_timestamp,evidence_digest,accepted_at,raw_evidence_expires_at,dedupe_expires_at) VALUES ($1,$2,$3,'Stripe','Test',$4,$5,$6,$7,$7,$7,$8,$7,$7::timestamptz+interval '30 days',$7::timestamptz+interval '90 days')",
          [
            refs.webhook,
            store.scope.brandReference,
            store.scope.storeReference,
            store.providerAccountReference,
            refs.providerEvent,
            succeeded ? "payment_intent.succeeded" : "payment_intent.payment_failed",
            at,
            hash("webhook" + refs.intent),
          ],
        );
        await admin.query(
          "INSERT INTO rms_payment.payment_terminal_fact (payment_transaction_id,brand_id,store_id,payment_intent_id,payment_attempt_id,order_id,webhook_receipt_id,provider_event_id,provider_account_id,provider_environment,provider_intent_reference,provider_observation_id,authoritative_source,terminal_outcome,amount_minor,currency_code,failure_reason,retry_disposition,occurred_at,recorded_at,evidence_digest,event_id,causation_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'Test',$10,$11,'VerifiedWebhook',$12,$13,$14,$15,$16,$17,$17,$18,$19,$7)",
          [
            refs.transaction,
            store.scope.brandReference,
            store.scope.storeReference,
            refs.intent,
            refs.attempt,
            round.order,
            refs.webhook,
            refs.providerEvent,
            store.providerAccountReference,
            refs.providerIntent,
            refs.observation,
            outcome,
            succeeded ? round.total : null,
            succeeded ? "CAD" : null,
            succeeded ? null : "Declined",
            succeeded ? null : "NewOperation",
            at,
            hash("terminal" + refs.intent),
            refs.event,
          ],
        );
      };
      /** TEST-ONLY: Payment's status projection of the succeeded phone payment (owner seed). */
      const projectSucceeded = (round, refs) =>
        admin.query(
          "INSERT INTO rms_payment.payment_status_projection (projection_generation_id,brand_id,store_id,payment_intent_id,payment_transaction_id,payment_attempt_id,order_id,terminal_status,amount_minor,currency_code,failure_reason,retry_disposition,terminal_occurred_at,source_event_id,source_aggregate_version,projection_name,projection_version,projected_at,last_rebuilt_at,freshness_status,is_active) VALUES ($1,$2,$3,$4,$5,$6,$7,'Succeeded',$8,'CAD',NULL,NULL,now(),$9,2,'payment_status_v1',1,now(),NULL,'Fresh',true)",
          [
            label(0x2000),
            store.scope.brandReference,
            store.scope.storeReference,
            refs.intent,
            refs.transaction,
            refs.attempt,
            round.order,
            round.total,
            refs.event,
          ],
        );

      // ── Round 1 on the card machine with the guest's tip (7.35 + 1.55 = 8.90).
      const first = await placeGuestRound(155);
      const card = await record(first, { slipReference: "AUTH 8901" });
      assert.deepEqual([card.status, card.acceptance], ["Recorded", "Accepted"]);
      // ── Round 2: the card was declined on the phone; staff take cash. 7.77 rounds to 7.75.
      const second = await placeGuestRound(42);
      assert.equal(second.order, first.order, "a later round of the table's order");
      await seedPhonePayment(second, "Failed");
      const cash = await record(second, { tenderedMinor: "1000" });
      assert.deepEqual(
        [cash.status, cash.cash.cashTotalMinor, cash.cash.roundingMinor],
        ["Recorded", "775", "-2"],
      );
      // ── Round 3 paid on the guest's phone (7.35).
      const third = await placeGuestRound(0);
      assert.equal(third.order, first.order);
      const phonePaid = await seedPhonePayment(third, "Succeeded");
      await projectSucceeded(third, phonePaid);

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
      const queue = createPersistentMerchantOrderQueue({
        persistence,
        quoteVersion: 1,
        acceptanceConfigured: true,
        resolveRefundConfiguration: refundConfiguration,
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
      const ways = (position) =>
        Object.fromEntries(
          Object.entries(position.tenders).map(([way, figures]) => [
            way,
            [figures.takenMinor, figures.refundedMinor, figures.refundPendingMinor],
          ]),
        );

      /**
       * Every screen staff work the table from, read now: the Orders list and the order's page (as
       * the routes answer them, parsed by the Orders client), the Tables close plan and the two
       * payments' pages. The order is never left out, and what each tender took and gave back adds
       * up: `given` is what the card machine and the drawer have given back so far.
       */
      const readEverything = async (given) => {
        const listed = JSON.parse(
          JSON.stringify(
            await queue({ sessionCookie: server.sessionCookie, afterOrderReference: null }),
          ),
        );
        const row = listed.items.find((item) => item.orderReference === first.order);
        assert.ok(row !== undefined, "the table's order is listed");
        delete row.earlierDay;
        const list = parseCurrentOrderQueue({ items: [row], nextAfterOrderReference: null });
        assert.deepEqual(list.unreadable, [], "Orders shows the order");
        const opened = JSON.parse(
          JSON.stringify(
            await queue({
              sessionCookie: server.sessionCookie,
              afterOrderReference: null,
              orderReference: first.order,
            }),
          ),
        );
        const own = { ...opened.items[0] };
        delete own.earlierDay;
        // The order's own page, and the Tables panel's order (the same read).
        const detail = parseCurrentOrderDetail(
          {
            screenId: "OPS-ORDER-DETAIL",
            order: own,
            lines: opened.lines,
            pickupContact: opened.pickupContact,
            ...(opened.paymentPosition === undefined
              ? {}
              : { paymentPosition: opened.paymentPosition }),
          },
          first.order,
        );
        assert.deepEqual(detail.order.paidOnline, { amountMinor: "735", currencyCode: "CAD" });
        const position = detail.paymentPosition;
        assert.ok(position !== null, "Payment's position is read");
        // Each tender as the money moved: the phone's 7.35, the machine's 8.90, the drawer's 7.75.
        assert.deepEqual(ways(position), {
          online: ["735", "0", "0"],
          cardMachine: ["890", given.card, "0"],
          cash: ["775", given.cash, "0"],
        });
        const back = BigInt(given.card) + BigInt(given.cash);
        assert.equal(position.refundedMinor, String(back));
        assert.equal(list.items[0].paymentPosition?.refundedMinor ?? null, null);
        // What was taken (8.90 + 7.75 + 7.35 = 24.00) and what went back of it add up.
        assert.equal(orderAmountTaken(detail.order).amountMinor, "2400");
        assert.equal(orderAmountRefunded(detail.order, position), back);
        // Tables: the close plan reads the table's order.
        const tables = await plan();
        assert.equal(tables.orderReference, first.order);
        // Payments and refunds: each staff-taken payment's own page reads it.
        const pages = {};
        for (const [tender, intent] of Object.entries(intents)) {
          const page = await paymentPage({
            ...as(server),
            query: { paymentIntentReference: intent },
          });
          assert.equal(page.orderReference, first.order);
          pages[tender] = [
            page.capturedAmountMinor,
            page.confirmedRefundMinor,
            page.cashGivenBackMinor,
          ];
        }
        return { tables, pages };
      };

      // ── Before anything was served or cancelled.
      const before = await readEverything({ card: "0", cash: "0" });
      assert.deepEqual(before.pages, {
        CardMachine: ["890", "0", null],
        Cash: ["777", "0", "0"],
      });

      // ── The guests left: the rounds staff took are cancelled one at a time from the plan, each
      // with the reason "Guests left" (the phone round's online refund is the staff-order-
      // cancellation acceptance's).
      for (const batch of [first.batch, second.batch]) {
        const current = await plan();
        const round = current.rounds.find((entry) => entry.orderBatchReference === batch);
        assert.equal(round?.state, "NotStarted");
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
      const cancelled = await readEverything({ card: "0", cash: "0" });
      assert.deepEqual(
        cancelled.tables.rounds
          .filter((round) => [first.batch, second.batch].includes(round.orderBatchReference))
          .map((round) => [round.state, round.refund]),
        [
          ["RefundOnCardMachine", { method: "CardMachine", amountMinor: "890" }],
          ["GiveBackCash", { method: "Cash", amountMinor: "775" }],
        ],
      );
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

      // ── The $7.75 given back from the drawer (live, Orders and Tables lost the order here).
      assert.equal((await refund(second, null)).amountMinor, "775");
      const afterCash = await readEverything({ card: "0", cash: "775" });
      assert.deepEqual(afterCash.pages, {
        CardMachine: ["890", "0", null],
        Cash: ["777", "777", "775"],
      });
      // The card round is still to refund, from the screens.
      assert.deepEqual(
        afterCash.tables.rounds
          .filter((round) => round.orderBatchReference === first.batch)
          .map((round) => round.state),
        ["RefundOnCardMachine"],
      );

      // ── The $8.90 refunded on the card machine, recorded with its slip.
      assert.equal((await refund(first, "REF 890")).amountMinor, "890");
      const afterCard = await readEverything({ card: "890", cash: "775" });
      assert.deepEqual(afterCard.pages, {
        CardMachine: ["890", "890", null],
        Cash: ["777", "777", "775"],
      });
      assert.deepEqual(
        afterCard.tables.rounds.filter((round) =>
          [first.batch, second.batch].includes(round.orderBatchReference),
        ),
        [],
      );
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
