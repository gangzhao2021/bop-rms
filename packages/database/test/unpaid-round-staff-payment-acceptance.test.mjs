import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import pg from "pg";
import { it, vi } from "vitest";
import { withPaidBatchAcceptance } from "../../../apps/api/src/merchant-card-machine-payment.ts";
import { readOrderBatchPaidAtStore } from "../../../packages/rms/payment/src/index.ts";
import { isPaidAtStoreRefusal } from "../../../packages/rms/payment/src/infrastructure/persistence/payment-intent-creation-store.ts";
import { createPersistentMerchantOrderQueue } from "../../../apps/api/src/persistent-merchant-order-queue.ts";
import { withIsolatedDatabase } from "../test-support/isolated-database.mjs";
import { prepareRealStaffRoundStore } from "../test-support/real-staff-round-store.mjs";
import { createPilotApiRole } from "../test-support/sole-operator-brand-gate.mjs";

const { Client } = pg;
const label = (n) => "01a0fc70-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const hash = (value) => "sha256:" + createHash("sha256").update(value).digest("hex");

/**
 * WP-2423 batch 70 (DEC-UNPAID-ROUND-STAFF-PAYMENT, runbook gap G13). At a pay-first table a guest
 * places a round from their phone and doesn't pay it there (the phone payment can't start, the card
 * is declined, or they'd rather pay staff). Staff take that same round on the Store's card machine
 * or in cash from Orders: no cancellation, no retyping, and the round goes to the kitchen paid.
 * Everything under test runs through the pilot's real compositions (QR entry, join, binding, the
 * table's Cart, quote, checkout, the guest's payment preparation; the staff card-machine record with
 * the server's acceptance) as the restricted NOBYPASSRLS API role holding the rendered pilot ACL.
 * One way to pay a round: a phone payment that ended (declined, or cancelled with the card provider)
 * no longer blocks the record; one that may still take money is ended with the provider first, or
 * refused; a phone payment that succeeded wins; once recorded, the phone can't open another
 * attempt. TEST-ONLY: the guest's online payment rows are seeded by the database owner (every
 * trigger runs) and the card provider's answer is a stand-in; synthetic references only.
 */
it("staff take a guest's unpaid round on the card machine or in cash and the phone can't pay it too", async () => {
  await withIsolatedDatabase({ caseId: "wp2423_usp" }, async (context) => {
    const admin = new Client(context.clientConfig);
    await admin.connect();
    vi.stubEnv("NODE_ENV", "development");
    const api = await createPilotApiRole(admin, context, "wp2423_usp");
    let store = null;
    try {
      store = await prepareRealStaffRoundStore({ admin, context, api, paymentTiming: "PayFirst" });
      const { soup, tableReference, reference, now } = store;
      const rows = async (sql, values = []) => (await admin.query(sql, values)).rows;
      const server = await store.staff(label(0x700), [
        "ordering.order.create_staff",
        "dining.operate",
        "dining.session.close",
      ]);
      const tablesOnly = await store.staff(label(0x701), ["dining.operate"]);
      const as = (who) => ({ sessionCookie: who.sessionCookie, csrf: who.csrf });
      // The card provider's answer when staff record a round whose phone payment is still open.
      let provider = async () => ({ status: "Unavailable" });
      const asked = [];
      let pipeline = null;
      const counter = await store.counterFor(server, {
        decorateStaffRoundPipeline: (real) => (pipeline = real),
        resolveOnlinePayment: async (operation) => {
          asked.push(operation);
          return provider(operation);
        },
      });
      const denied = await store.counterFor(tablesOnly);
      const notAccepted = [];
      const pay = withPaidBatchAcceptance(counter.cardMachinePayment, {
        accept: await store.acceptanceFor(server),
        nextReference: reference,
        onNotAccepted: (error) => notAccepted.push(error),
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
      const preview = (who, round, composed = counter) =>
        composed.roundPaymentPreview({
          ...as(who),
          command: { orderReference: round.order, orderBatchReference: round.batch },
        });
      // Batch 72: staff's own "Stop the phone payment" (the only way staff end it before taking it).
      const stopPhone = (who, round, composed = counter) =>
        composed.roundPaymentPreview({
          ...as(who),
          command: { orderReference: round.order, orderBatchReference: round.batch },
          stopPhonePayment: true,
        });
      /** What Payment has for the phone attempt: its terminal outcome and reason, or nothing. */
      const phoneOutcome = async (refs) =>
        (
          await rows(
            "SELECT terminal_outcome AS outcome,failure_reason AS reason FROM rms_payment.payment_terminal_fact WHERE payment_intent_id=$1 ORDER BY recorded_at",
            [refs.intent],
          )
        ).map((row) => ({ ...row }));
      /** Batch 72: the guest's payment result asks Payment whether staff took the round (API role). */
      const paidAtTable = (round) =>
        store.asApi((tx) => readOrderBatchPaidAtStore(tx, store.scope, round.order, round.batch));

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
      /**
       * TEST-ONLY: the card provider's terminal answer for the attempt (declined, cancelled with the
       * provider, or succeeded).
       */
      const endPhonePayment = async (round, refs, outcome, reason = "Declined") => {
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
            succeeded ? null : reason,
            succeeded ? null : "NewOperation",
            at,
            hash("terminal" + refs.intent),
            refs.event,
          ],
        );
      };
      /**
       * Batch 77: Payment's status projection of an attempt's terminal outcome (as its consumer
       * writes it from the fact a few seconds later; the Orders read uses the projection).
       */
      const projectPhonePayment = (refs) =>
        admin.query(
          "INSERT INTO rms_payment.payment_status_projection (projection_generation_id,brand_id,store_id,payment_intent_id,payment_transaction_id,payment_attempt_id,order_id,terminal_status,amount_minor,currency_code,failure_reason,retry_disposition,terminal_occurred_at,source_event_id,source_aggregate_version,projection_name,projection_version,projected_at,last_rebuilt_at,freshness_status,is_active) SELECT $2,brand_id,store_id,payment_intent_id,payment_transaction_id,payment_attempt_id,order_id,terminal_outcome,amount_minor,currency_code,failure_reason,retry_disposition,occurred_at,event_id,2,'payment_status_v1',1,recorded_at,NULL,'Fresh',true FROM rms_payment.payment_terminal_fact WHERE payment_intent_id=$1",
          [refs.intent, label(0x1e00 + (seeded += 1))],
        );
      const recorded = async () =>
        (
          await rows(
            `SELECT p.order_batch_id::text AS batch,p.total_minor::text AS total,p.tip_minor::text AS tip,
               p.tender,p.rounding_minor::text AS rounding,p.tendered_minor::text AS tendered,p.change_minor::text AS change,
               p.slip_reference AS slip,p.recording_reason AS reason,p.actor_id::text AS actor,a.action_code AS audit,
               a.actor_reference::text AS audit_actor,
               (SELECT count(*)::int FROM platform_eventing.outbox_event e WHERE e.event_id=p.event_id AND e.event_type='PaymentSucceeded') AS events
             FROM rms_payment.card_machine_payment p JOIN platform_audit.audit_record a ON a.audit_id=p.audit_id
             ORDER BY p.recorded_at`,
          )
        ).map((row) => ({ ...row }));
      const acceptance = async (batch) =>
        (
          await rows(
            "SELECT count(*)::int AS n FROM rms_ordering.order_acceptance_record WHERE order_batch_id=$1",
            [batch],
          )
        )[0].n;

      // ── 1. The guest's phone payment never started: staff take it on the card machine.
      const first = await placeGuestRound(110);
      // Staff without the order-taking permission can't see the amount or record it.
      await assert.rejects(preview(tablesOnly, first, denied), {
        code: "CARD_MACHINE_PERMISSION_DENIED",
      });
      const shown = await preview(server, first);
      assert.deepEqual(
        [
          shown.orderMinor,
          shown.tipMinor,
          shown.totalMinor,
          shown.cashTotalMinor,
          shown.enteredByStaff,
          shown.cashAllowed,
          shown.phonePayment,
        ],
        ["735", "110", "845", "845", false, true, "None"],
      );
      assert.ok(Date.parse(shown.payBy) > Date.now());
      // What the phone showed: a different amount is refused with the amount to charge.
      await assert.rejects(record(first, { expectedTotalMinor: "735" }), {
        code: "CARD_MACHINE_AMOUNT_CHANGED",
        totalMinor: "845",
      });
      // A back-dated paid-at time is only for paper rounds.
      await assert.rejects(
        record(first, { takenAt: new Date(Date.now() - 60_000).toISOString() }),
        {
          code: "CARD_MACHINE_INPUT_INVALID",
        },
      );
      assert.deepEqual(await recorded(), []);
      const operation = reference();
      const paid = await record(first, {
        operationReference: operation,
        slipReference: "AUTH 5521",
      });
      assert.deepEqual(
        [paid.status, paid.amountMinor, paid.recordingReason, paid.acceptance],
        ["Recorded", "845", "AtCounter", "Accepted"],
      );
      assert.deepEqual(await recorded(), [
        {
          batch: first.batch,
          total: "845",
          tip: "110",
          tender: "CardMachine",
          rounding: "0",
          tendered: null,
          change: null,
          slip: "AUTH 5521",
          reason: "AtCounter",
          actor: label(0x700),
          audit: "PAYMENT_CARD_MACHINE_RECORDED",
          audit_actor: label(0x700),
          events: 1,
        },
      ]);
      // It went to the kitchen with the payment (accepted by the server), never cancelled.
      assert.equal(await acceptance(first.batch), 1);
      assert.equal(
        (
          await rows(
            "SELECT count(*)::int AS n FROM rms_ordering.order_batch_checkout_cancellation WHERE order_batch_id=$1",
            [first.batch],
          )
        )[0].n,
        0,
      );
      // The same tap again answers the same record; another one is refused (paid once).
      assert.equal(
        (await record(first, { operationReference: operation, slipReference: "AUTH 5521" })).status,
        "AlreadyRecorded",
      );
      await assert.rejects(record(first), { code: "CARD_MACHINE_ALREADY_PAID" });
      await assert.rejects(preview(server, first), { code: "CARD_MACHINE_ALREADY_PAID" });
      assert.equal((await recorded()).length, 1);
      // The phone can't start paying it now (one way to pay a round).
      await assert.rejects(seedPhonePayment(first, "Open"), /batch was paid on the card machine/u);
      // Orders shows it paid and in the kitchen: nothing due, no "cancelled automatically".
      const queue = createPersistentMerchantOrderQueue({
        persistence: { ...server.persistence, now },
        quoteVersion: 1,
        acceptanceConfigured: true,
      });
      const detail = async (order) =>
        (
          await queue({
            sessionCookie: server.sessionCookie,
            afterOrderReference: null,
            orderReference: order,
          })
        ).items[0];
      const afterFirst = (await detail(first.order)).batches.find(
        (batch) => batch.orderBatchReference === first.batch,
      );
      assert.deepEqual([afterFirst.acceptanceStatus, afterFirst.paymentDue], ["Accepted", null]);

      // ── 2. The guest's card was declined on the phone; they pay staff in cash instead.
      const second = await placeGuestRound(0);
      assert.equal(second.order, first.order, "a later round of the table's order");
      const declined = await seedPhonePayment(second, "Failed");
      // Batch 77 (b76 live): a phone payment declined by itself reads as failed, with no "stopped"
      // mark.
      await projectPhonePayment(declined);
      const roundDue = async (round) =>
        (await detail(round.order)).batches.find(
          (batch) => batch.orderBatchReference === round.batch,
        ).paymentDue;
      const declinedDue = await roundDue(second);
      assert.deepEqual(
        [declinedDue?.status, declinedDue?.phonePaymentStopped],
        ["Failed", undefined],
      );
      const secondShown = await preview(server, second);
      assert.deepEqual(
        [secondShown.totalMinor, secondShown.cashTotalMinor, secondShown.phonePayment],
        ["735", "735", "Started"],
      );
      // Less cash than the total is refused, nothing recorded.
      await assert.rejects(record(second, { tenderedMinor: "700" }), {
        code: "CARD_MACHINE_CASH_TENDER_SHORT",
      });
      const cash = await record(second, { tenderedMinor: "1000" });
      assert.deepEqual(
        [cash.status, cash.amountMinor, cash.cash, cash.acceptance],
        [
          "Recorded",
          "735",
          { cashTotalMinor: "735", roundingMinor: "0", tenderedMinor: "1000", changeMinor: "265" },
          "Accepted",
        ],
      );
      assert.deepEqual(
        (await recorded()).slice(1).map((row) => [row.batch, row.tender, row.tendered, row.change]),
        [[second.batch, "Cash", "1000", "265"]],
      );
      assert.deepEqual(asked, [], "an ended phone payment needs no question to the card provider");
      assert.deepEqual(notAccepted, []);
      // A card retry on the phone is refused now: it can't charge the round a second time.
      await assert.rejects(
        admin.query(
          "INSERT INTO rms_payment.payment_attempt (payment_attempt_id,brand_id,store_id,payment_intent_id,attempt_number,provider,provider_environment,provider_idempotency_digest,created_at) VALUES ($1,$2,$3,$4,2,'Stripe','Test',$5,clock_timestamp())",
          [
            label(0x1e00),
            store.scope.brandReference,
            store.scope.storeReference,
            declined.intent,
            hash("retry"),
          ],
        ),
        /batch was paid on the card machine/u,
      );

      // ── 3. The guest started paying on the phone and has the card form open (not confirmed).
      const third = await placeGuestRound(0);
      const open = await seedPhonePayment(third, "Open");
      // Batch 72 (v15 b70 live): opening "Take payment at the table" only reads. The card provider
      // is not asked, and the guest's phone payment is untouched, so staff who open it and press
      // Cancel leave the guest able to pay on the phone.
      assert.equal((await preview(server, third)).phonePayment, "Open");
      assert.equal((await preview(server, third)).phonePayment, "Open");
      assert.deepEqual(asked, [], "opening the form never asks the card provider");
      assert.deepEqual(await phoneOutcome(open), [], "the guest's phone payment is untouched");
      assert.equal(await paidAtTable(third), null);
      // The database refuses a card-machine record while the phone payment may still take money,
      // whatever the caller read before (the race the record's own check can't see).
      await assert.rejects(
        admin.query(
          "INSERT INTO rms_payment.card_machine_payment (tenant_id,brand_id,store_id,card_machine_payment_id,payment_intent_id,payment_attempt_id,payment_operation_id,operation_id,intent_digest,order_id,order_batch_id,submission_id,preparation_json,order_allocation_minor,tip_minor,total_minor,currency_code,payment_environment,recording_reason,taken_at,recorded_at,actor_id,event_id,audit_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'{}'::jsonb,735,0,735,'CAD','Test','AtCounter',date_trunc('milliseconds',now()),date_trunc('milliseconds',now()),$13,$14,$15)",
          [
            store.tenantReference,
            store.scope.brandReference,
            store.scope.storeReference,
            label(0x1f00),
            label(0x1f01),
            label(0x1f02),
            third.operation,
            label(0x1f03),
            hash("x"),
            third.order,
            third.batch,
            third.submission,
            label(0x700),
            label(0x1f04),
            label(0x1f05),
          ],
        ),
        /batch already has an online payment/u,
      );
      // Staff without the order-taking permission can't stop it either.
      await assert.rejects(stopPhone(tablesOnly, third, denied), {
        code: "CARD_MACHINE_PERMISSION_DENIED",
      });
      assert.deepEqual(asked, []);
      // Staff choose "Stop the phone payment"; the card provider can't answer yet: still open,
      // nothing charged here, and recording is refused (asked once more).
      provider = async () => ({ status: "Processing" });
      assert.equal((await stopPhone(server, third)).phonePayment, "Open");
      assert.deepEqual(asked, [third.operation]);
      await assert.rejects(record(third), { code: "CARD_MACHINE_PHONE_PAYMENT_OPEN" });
      assert.deepEqual(asked, [third.operation, third.operation]);
      assert.equal((await recorded()).length, 2);
      assert.equal(await acceptance(third.batch), 0);
      // "Check again": the provider cancels the attempt the guest never confirmed (as Payment
      // records it), so the form says it ended before staff charge; the record needs no question.
      provider = async () => {
        await endPhonePayment(third, open, "Failed", "Cancelled");
        return { status: "Failed", notCompleted: true };
      };
      assert.equal((await stopPhone(server, third)).phonePayment, "Started");
      assert.deepEqual(asked, [third.operation, third.operation, third.operation]);
      assert.deepEqual(await phoneOutcome(open), [{ outcome: "Failed", reason: "Cancelled" }]);
      // Batch 77 (b76 live): Orders reads that staff stopped it from Payment's own record, so a
      // language switch, the full page, a reload or another device say "Taking payment at the
      // table", never "Payment failed" (it was kept only in the panel that stopped it).
      await projectPhonePayment(open);
      const stoppedDue = await roundDue(third);
      assert.deepEqual([stoppedDue?.status, stoppedDue?.phonePaymentStopped], ["Failed", true]);
      const viaProvider = await record(third);
      assert.deepEqual([viaProvider.status, viaProvider.acceptance], ["Recorded", "Accepted"]);
      assert.equal(asked.length, 3);
      assert.equal((await recorded()).length, 3);
      // The guest's payment page now reads "staff took payment at your table" (Payment's record,
      // read as the restricted API role), never "not finished, not sent to the kitchen".
      assert.equal(await paidAtTable(third), "Paid");

      // ── 3b. Batch 72: staff take the round without stopping the phone payment first (the guest
      // hands over cash while the card form is still open on the phone). Recording settles the
      // phone payment with the card provider in the same step, then records exactly one payment.
      const handed = await placeGuestRound(0);
      const handedOpen = await seedPhonePayment(handed, "Open");
      assert.equal((await preview(server, handed)).phonePayment, "Open");
      assert.equal(asked.length, 3, "opening the form asked nothing");
      assert.deepEqual(await phoneOutcome(handedOpen), []);
      provider = async () => {
        await endPhonePayment(handed, handedOpen, "Failed", "Cancelled");
        return { status: "Failed", notCompleted: true };
      };
      const settled = await record(handed, { tenderedMinor: "1000" });
      assert.deepEqual([settled.status, settled.acceptance], ["Recorded", "Accepted"]);
      assert.deepEqual(asked.slice(3), [handed.operation]);
      assert.deepEqual(await phoneOutcome(handedOpen), [
        { outcome: "Failed", reason: "Cancelled" },
      ]);
      assert.equal((await recorded()).length, 4);
      assert.equal(await paidAtTable(handed), "Paid");

      // ── 4. The guest's phone payment goes through while staff take the card machine: the
      // phone's wins, staff are told and nothing is recorded (the machine charge is reversed there).
      const fourth = await placeGuestRound(0);
      const racing = await seedPhonePayment(fourth, "Open");
      provider = async () => {
        await endPhonePayment(fourth, racing, "Succeeded");
        return { status: "Paid" };
      };
      await assert.rejects(record(fourth), { code: "CARD_MACHINE_PAID_ONLINE" });
      // Asked again later (a second tap), Payment's own record already says paid.
      await assert.rejects(record(fourth), { code: "CARD_MACHINE_PAID_ONLINE" });
      assert.equal((await preview(server, fourth)).phonePayment, "Paid");
      assert.equal((await recorded()).length, 4);

      // ── 5. The card provider is down (review G13): the guest tapped Pay, the create got no
      // answer, and the provider still can't be reached. No card form ever reached the guest, so
      // staff take the round on the card machine without asking the provider anything.
      provider = async () => ({ status: "Unavailable" });
      const before = asked.length;
      const down = await placeGuestRound(0);
      const unanswered = await seedPhonePayment(down, "CreateUnknown");
      assert.equal((await preview(server, down)).phonePayment, "Started");
      const duringOutage = await record(down, { slipReference: "AUTH 7001" });
      assert.deepEqual(
        [duringOutage.status, duringOutage.amountMinor, duringOutage.acceptance],
        ["Recorded", "735", "Accepted"],
      );
      assert.equal(asked.length, before, "the card provider was not needed");
      assert.equal(await acceptance(down.batch), 1);
      // The provider comes back and the old create's payment surfaces: its card form is never
      // recorded for the guest any more (one way to pay a round), as the restricted API role.
      const late = await store
        .asApi((tx) => handOff(unanswered, down, new Date().toISOString(), tx, label(0x1d00)))
        .then(
          () => null,
          (error) => error,
        );
      assert.ok(late !== null, "a late card form for a round paid on the machine is refused");
      assert.equal(late.constraint ?? late.cause?.constraint, "card_machine_payment_recorded");
      assert.equal(isPaidAtStoreRefusal(late), true, "the guest is told staff took payment");
      // A refused create (the provider said no) is just as closable: cash at the table.
      const refusedCreate = await placeGuestRound(0);
      await seedPhonePayment(refusedCreate, "CreateRefused");
      const refusedCash = await record(refusedCreate, { tenderedMinor: "735" });
      assert.deepEqual([refusedCash.status, refusedCash.acceptance], ["Recorded", "Accepted"]);
      assert.equal(asked.length, before);
      assert.equal((await recorded()).length, 6);

      // ── 6. Exactly one wins, with two transactions at once (the Batch lock). Two other
      // database sessions stand in for the guest's phone and a slow staff write.
      const phone = new Client(context.clientConfig);
      const hold = new Client(context.clientConfig);
      await phone.connect();
      await hold.connect();
      try {
        for (const client of [phone, hold]) await client.query("SET lock_timeout = '60s'");
        const waiting = async (sql, values) => {
          for (let tries = 0; tries < 300; tries += 1) {
            if ((await admin.query(sql, values)).rows[0].n > 0) return;
            await sleep(50);
          }
          throw new Error("never waited: " + sql);
        };
        const advisoryWaiters =
          "SELECT count(*)::int AS n FROM pg_locks WHERE locktype='advisory' AND NOT granted AND pid=$1";
        const pidOf = async (client) =>
          (await client.query("SELECT pg_backend_pid() AS p")).rows[0].p;

        // a. The guest's phone is handing over a new card's form (retry after a decline, created
        // by the provider) while staff record: staff wait for the phone, then are refused.
        const raceA = await placeGuestRound(0);
        const declinedA = await seedPhonePayment(raceA, "Failed");
        const retryA = { ...declinedA, attempt: label(0x1d10), providerIntent: "pi_testrace0001" };
        await phone.query("BEGIN");
        await phone.query(
          "INSERT INTO rms_payment.payment_attempt (payment_attempt_id,brand_id,store_id,payment_intent_id,attempt_number,provider,provider_environment,provider_idempotency_digest,created_at) VALUES ($1,$2,$3,$4,2,'Stripe','Test',$5,clock_timestamp())",
          [
            retryA.attempt,
            store.scope.brandReference,
            store.scope.storeReference,
            retryA.intent,
            hash("raceA"),
          ],
        );
        await handOff(retryA, raceA, new Date().toISOString(), phone, label(0x1d11));
        const staffA = record(raceA).then(
          (value) => ({ value }),
          (error) => ({ error }),
        );
        await waiting(
          "SELECT count(*)::int AS n FROM pg_locks WHERE locktype='advisory' AND NOT granted",
          [],
        );
        await phone.query("COMMIT");
        const outcomeA = await staffA;
        assert.equal(outcomeA.error?.code, "CARD_MACHINE_PHONE_PAYMENT_OPEN");
        assert.equal((await recorded()).length, 6);
        assert.equal(await acceptance(raceA.batch), 0);

        // b. Staff record first (their write is held open after the card-machine row): the
        // phone's card retry waits for staff, then is refused; staff's record stands.
        const raceB = await placeGuestRound(0);
        const declinedB = await seedPhonePayment(raceB, "Failed");
        await hold.query("BEGIN");
        await hold.query("LOCK TABLE platform_audit.audit_record IN SHARE MODE");
        const staffB = record(raceB).then(
          (value) => ({ value }),
          (error) => ({ error }),
        );
        // Staff's transaction holds the Batch lock (its card-machine row is written) and waits
        // to write its audit record.
        await waiting(
          "SELECT count(*)::int AS n FROM pg_locks l JOIN pg_locks r ON r.pid=l.pid WHERE l.locktype='advisory' AND l.granted AND r.locktype='relation' AND NOT r.granted",
          [],
        );
        const phonePid = await pidOf(phone);
        const retryB = phone
          .query(
            "INSERT INTO rms_payment.payment_attempt (payment_attempt_id,brand_id,store_id,payment_intent_id,attempt_number,provider,provider_environment,provider_idempotency_digest,created_at) VALUES ($1,$2,$3,$4,2,'Stripe','Test',$5,clock_timestamp())",
            [
              label(0x1d20),
              store.scope.brandReference,
              store.scope.storeReference,
              declinedB.intent,
              hash("raceB"),
            ],
          )
          .then(
            () => null,
            (error) => error,
          );
        await waiting(advisoryWaiters, [phonePid]);
        await hold.query("COMMIT");
        const outcomeB = await staffB;
        assert.deepEqual(
          [outcomeB.value?.status, outcomeB.value?.acceptance],
          ["Recorded", "Accepted"],
        );
        const refusedRetry = await retryB;
        assert.equal(refusedRetry?.constraint, "card_machine_payment_recorded");
        assert.equal(isPaidAtStoreRefusal(refusedRetry), true);
        assert.equal((await recorded()).length, 7);
      } finally {
        await phone.query("ROLLBACK").catch(() => undefined);
        await hold.query("ROLLBACK").catch(() => undefined);
        await phone.end();
        await hold.end();
      }
      // Batch 72 review: staff later give back the payment they took for round 3 at the table.
      // A partial refund (one dish) leaves it paid; once the round is cancelled with its refund,
      // the guest's result reads it as refunded, never "paid at your table, going to the kitchen".
      // TEST-ONLY: the refund rows are written by the database owner (every trigger runs).
      const [taken] = await rows(
        "SELECT tenant_id,card_machine_payment_id,order_allocation_minor::int AS allocation FROM rms_payment.card_machine_payment WHERE order_batch_id=$1",
        [third.batch],
      );
      const refund = (n, kind, amount) =>
        admin.query(
          "INSERT INTO rms_payment.card_machine_refund (tenant_id,brand_id,store_id,card_machine_refund_id,card_machine_payment_id,order_id,operation_id,intent_digest,source_kind,source_id,amount_minor,currency_code,refunded_at,recorded_at,actor_id,audit_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'CAD',date_trunc('milliseconds',now()),date_trunc('milliseconds',now()),$12,$13)",
          [
            taken.tenant_id,
            store.scope.brandReference,
            store.scope.storeReference,
            label(0x1e00 + n),
            taken.card_machine_payment_id,
            third.order,
            label(0x1e10 + n),
            hash("refund" + n),
            kind,
            label(0x1e20 + n),
            amount,
            label(0x700),
            label(0x1e30 + n),
          ],
        );
      await refund(1, "ItemCancellation", 100);
      assert.equal(await paidAtTable(third), "Paid");
      await refund(2, "StaffCancellation", taken.allocation - 100);
      assert.equal(await paidAtTable(third), "Refunded");
      assert.equal(await paidAtTable(handed), "Paid");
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
