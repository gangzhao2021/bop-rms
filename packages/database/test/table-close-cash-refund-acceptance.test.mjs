import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import pg from "pg";
import { it, vi } from "vitest";
import { withPaidBatchAcceptance } from "../../../apps/api/src/merchant-card-machine-payment.ts";
import { createMerchantCardMachineCancellationRefund } from "../../../apps/api/src/merchant-card-machine-refund.ts";
import { createMerchantDiningTableClosePlan } from "../../../apps/api/src/merchant-dining-table-close-plan.ts";
import { createMerchantOrderStaffCancellation } from "../../../apps/api/src/merchant-order-staff-cancellation.ts";
import { loadOutboxEnvelope } from "../../bop/eventing/src/index.ts";
import { createInternalPaidOutcome } from "../../../tooling/environment/pilot-paid-outcome.mjs";
import { withIsolatedDatabase } from "../test-support/isolated-database.mjs";
import { prepareRealStaffRoundStore } from "../test-support/real-staff-round-store.mjs";
import { createPilotApiRole } from "../test-support/sole-operator-brand-gate.mjs";

const { Client } = pg;
const label = (n) => "01a0fc73-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const hash = (value) => "sha256:" + createHash("sha256").update(value).digest("hex");

/**
 * WP-2423 batch 73 (v15 batch 72 live, DEMO Store 2 order 5, MAJOR money finding). A pay-first
 * table: round 1 taken at the table on the card machine ($8.90 with the guest's tip), round 2 in
 * cash ($7.77, the drawer took $7.75); live, a third round was paid on the guest's phone. The
 * guests left before anything was served. The Tables "If the guests have left" plan said to refund the cash round "on
 * the card machine" for $7.77, and "$16.67 to refund on the card machine" in all: the close plan
 * read every table payment slip as card machine at its total before cash rounding. Here the plan
 * and the close itself — the same staff cancellations with the reason "Guests left", then the
 * refund records — give back each round the way it was paid and for what was taken: $8.90 on the
 * card machine, $7.75 in cash from the drawer (recorded as cash, no slip). A phone round's online
 * refund is unchanged and stays covered by the staff-order-cancellation acceptance. Every
 * command and read runs as the restricted NOBYPASSRLS API role holding the rendered pilot ACL.
 * TEST-ONLY: the guest's online payment rows and its status projection are seeded by the database
 * owner (every trigger runs); synthetic references only.
 */
it("a table whose guests left gives back each round the way it was paid, for what was taken", async () => {
  await withIsolatedDatabase({ caseId: "wp2423_tccr" }, async (context) => {
    const admin = new Client(context.clientConfig);
    await admin.connect();
    vi.stubEnv("NODE_ENV", "development");
    const api = await createPilotApiRole(admin, context, "wp2423_tccr");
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
      // ── Round 1: staff take it on the card machine with the guest's tip (7.35 + 1.55 = 8.90).
      const first = await placeGuestRound(155);
      const card = await record(first, { slipReference: "AUTH 8901" });
      assert.deepEqual([card.status, card.acceptance], ["Recorded", "Accepted"]);
      // ── Round 2: the card was declined on the phone; staff take cash. 7.77 rounds to 7.75.
      const second = await placeGuestRound(42);
      assert.equal(second.order, first.order, "a later round of the table's order");
      await seedPhonePayment(second, "Failed");
      const cash = await record(second, { tenderedMinor: "1000" });
      assert.deepEqual(
        [cash.status, cash.cash.cashTotalMinor, cash.cash.roundingMinor, cash.acceptance],
        ["Recorded", "775", "-2", "Accepted"],
      );

      // The pilot business worker's paid-outcome consumer confirms each paid, accepted round
      // (OrderConfirmed) from the PaymentSucceeded its card-machine or cash record published.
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
      const byRound = (view) =>
        Object.fromEntries(
          view.rounds.map((round) => [
            round.sequence,
            [round.state, round.refund, round.paidAtTable],
          ]),
        );

      // ── The close dialog before anything was served: each round goes back the way it came.
      const open = await plan();
      assert.deepEqual(byRound(open), {
        1: ["NotStarted", { method: "CardMachine", amountMinor: "890" }, "CardMachine"],
        // The cash the drawer took (7.77 rounded to 7.75), given back in cash.
        2: ["NotStarted", { method: "Cash", amountMinor: "775" }, "Cash"],
      });
      assert.deepEqual(open.totals, {
        onlineMinor: "0",
        cardMachineMinor: "890",
        cashMinor: "775",
      });

      // ── "Cancel 2 rounds and refund": one round at a time from the plan as it is now (as the
      // Tables dialog does), each with the reason "Guests left".
      const replies = new Map();
      for (let step = 0; step < 5; step += 1) {
        const current = await plan();
        const next = current.rounds.find((round) => round.state === "NotStarted");
        if (next === undefined) break;
        replies.set(
          next.sequence,
          await cancelRound({
            ...as(server),
            command: {
              orderReference: first.order,
              orderBatchReference: next.orderBatchReference,
              expectedOrderVersion: current.orderVersion,
              operationReference: reference(),
              reasonCode: "GUEST_LEFT",
            },
          }),
        );
      }
      assert.deepEqual(
        [...replies.entries()].map(([sequence, reply]) => [
          sequence,
          reply.status,
          reply.refundStatus,
          reply.refundAmountMinor,
        ]),
        [
          [1, "Cancelled", "Pending", "890"],
          [2, "Cancelled", "Pending", "775"],
        ],
      );

      // ── What is left to give back: the card machine's on the machine, the drawer's in cash.
      const cancelled = await plan();
      assert.deepEqual(byRound(cancelled), {
        1: ["RefundOnCardMachine", { method: "CardMachine", amountMinor: "890" }, "CardMachine"],
        2: ["GiveBackCash", { method: "Cash", amountMinor: "775" }, "Cash"],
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
      // Cash has no machine slip: a slip for it is refused and nothing is recorded.
      await assert.rejects(refund(second, "REF 775"), {
        code: "CARD_MACHINE_REFUND_INPUT_INVALID",
      });
      assert.deepEqual(
        [(await refund(first, "REF 890")).amountMinor, (await refund(second, null)).amountMinor],
        ["890", "775"],
      );
      assert.deepEqual(
        await rows(
          `SELECT p.order_batch_id::text AS batch,p.tender,r.amount_minor::text AS amount,r.slip_reference AS slip,
             a.reason_code AS reason,a.after_summary_json->>'tender' AS "auditTender"
           FROM rms_payment.card_machine_refund r
           JOIN rms_payment.card_machine_payment p ON p.card_machine_payment_id=r.card_machine_payment_id
           JOIN platform_audit.audit_record a ON a.audit_id=r.audit_id
           ORDER BY r.recorded_at`,
        ),
        [
          {
            batch: first.batch,
            tender: "CardMachine",
            amount: "890",
            slip: "REF 890",
            reason: "REFUNDED_ON_CARD_MACHINE",
            auditTender: null,
          },
          {
            batch: second.batch,
            tender: "Cash",
            amount: "775",
            slip: null,
            reason: "CASH_GIVEN_BACK",
            auditTender: "Cash",
          },
        ],
      );
      // Nothing more is owed at the table.
      assert.deepEqual(byRound(await plan()), {});
      // Append-only: the payments themselves are unchanged.
      assert.deepEqual(
        await rows(
          "SELECT tender,total_minor::text AS total,rounding_minor::text AS rounding FROM rms_payment.card_machine_payment ORDER BY recorded_at",
        ),
        [
          { tender: "CardMachine", total: "890", rounding: "0" },
          { tender: "Cash", total: "777", rounding: "-2" },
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
