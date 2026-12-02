import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import pg from "pg";
import { it, vi } from "vitest";
import { withPaidBatchAcceptance } from "../../../apps/api/src/merchant-card-machine-payment.ts";
import { createPersistentMerchantOrderQueue } from "../../../apps/api/src/persistent-merchant-order-queue.ts";
import { withIsolatedDatabase } from "../test-support/isolated-database.mjs";
import { prepareRealStaffRoundStore } from "../test-support/real-staff-round-store.mjs";
import { createPilotApiRole } from "../test-support/sole-operator-brand-gate.mjs";

const { Client } = pg;
const label = (n) => "01a0fc72-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const hash = (value) => "sha256:" + createHash("sha256").update(value).digest("hex");

/**
 * WP-2423 batch 72 (v15 batch 70 live, DEC-UNPAID-ROUND-STAFF-PAYMENT). DEMO Store 2 order 1: round
 * 1 taken at the table on the card machine ($8.90), round 2 in cash ($7.77, $7.75 in the drawer),
 * round 3 paid on the guest's phone ($5.37). Its Orders row said "—" ("No payment recorded"), then
 * $5.37: the list read card-machine payments only for rounds staff entered. Here a pay-first table's
 * order gets a card-machine round (with the guest's tip), a cash round that rounds to the nickel and
 * a round paid on the phone, all through the pilot's real compositions, and the Orders list and the
 * order's own read (as the restricted NOBYPASSRLS API role holding the rendered pilot ACL) carry
 * every one of them: how, what was taken (the cash total, rounding included), when, and what went
 * back. TEST-ONLY: the guest's online payment rows and its status projection are seeded by the
 * database owner (every trigger runs); synthetic references only.
 */
it("the Orders row of a pay-first table counts rounds taken on the card machine, in cash and on the phone", async () => {
  await withIsolatedDatabase({ caseId: "wp2423_ortp" }, async (context) => {
    const admin = new Client(context.clientConfig);
    await admin.connect();
    vi.stubEnv("NODE_ENV", "development");
    const api = await createPilotApiRole(admin, context, "wp2423_ortp");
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

      // ── Round 1: the guest's phone payment never started; staff take it on the card machine
      // with the guest's tip (the soup 7.35 and 1.55 tip: 8.90).
      const first = await placeGuestRound(155);
      assert.equal(first.total, "890");
      const card = await record(first, { slipReference: "AUTH 8901" });
      assert.deepEqual([card.status, card.acceptance], ["Recorded", "Accepted"]);
      // ── Round 2: the card was declined on the phone; staff take cash. 7.77 rounds down to 7.75.
      const second = await placeGuestRound(42);
      assert.equal(second.order, first.order, "a later round of the table's order");
      assert.equal(second.total, "777");
      await seedPhonePayment(second, "Failed");
      const cash = await record(second, { tenderedMinor: "1000" });
      assert.deepEqual(
        [cash.status, cash.cash, cash.acceptance],
        [
          "Recorded",
          { cashTotalMinor: "775", roundingMinor: "-2", tenderedMinor: "1000", changeMinor: "225" },
          "Accepted",
        ],
      );
      // ── Round 3: paid on the guest's phone (7.35).
      const third = await placeGuestRound(0);
      assert.equal(third.order, first.order);
      const phonePaid = await seedPhonePayment(third, "Succeeded");
      await projectSucceeded(third, phonePaid);
      assert.deepEqual(
        await rows(
          "SELECT order_batch_id::text AS batch,tender,total_minor::text AS total,rounding_minor::text AS rounding FROM rms_payment.card_machine_payment ORDER BY recorded_at",
        ),
        [
          { batch: first.batch, tender: "CardMachine", total: "890", rounding: "0" },
          { batch: second.batch, tender: "Cash", total: "777", rounding: "-2" },
        ],
      );

      const queue = createPersistentMerchantOrderQueue({
        persistence: { ...server.persistence, now },
        quoteVersion: 1,
        acceptanceConfigured: true,
      });
      const listed = async (orderReference) => {
        const view = await queue({
          sessionCookie: server.sessionCookie,
          afterOrderReference: null,
          ...(orderReference === undefined ? {} : { orderReference }),
        });
        const order = view.items.find((item) => item.orderReference === first.order);
        assert.ok(order !== undefined, "the table's order is listed");
        return order;
      };
      for (const read of [undefined, first.order]) {
        // The Orders list (polled by every tablet), then the order's own read.
        const order = await listed(read);
        const byBatch = new Map(order.batches.map((batch) => [batch.orderBatchReference, batch]));
        const taken = (batch) => {
          const paid = byBatch.get(batch).paidWithStaff;
          assert.notEqual(paid, undefined, "the read says how each round was paid with staff");
          return paid === null ? null : { ...paid, takenAt: typeof paid.takenAt };
        };
        assert.deepEqual(taken(first.batch), {
          method: "CardMachine",
          amountMinor: "890",
          roundingMinor: "0",
          takenAt: "string",
          refundedMinor: "0",
        });
        // The cash the drawer took: the round's 7.77 rounded to 7.75.
        assert.deepEqual(taken(second.batch), {
          method: "Cash",
          amountMinor: "775",
          // Batch 73: the rounding, so Orders and Tables say it in the Total ($22.04 → $22.02).
          roundingMinor: "-2",
          takenAt: "string",
          refundedMinor: "0",
        });
        assert.equal(taken(third.batch), null, "paid on the phone, not with staff");
        for (const batch of [first.batch, second.batch, third.batch])
          assert.equal(byBatch.get(batch).staffRound, null, "guest rounds, not entered by staff");
        assert.deepEqual(order.paidOnline, { amountMinor: "735", currencyCode: "CAD" });
        // Everything taken for the order: 8.90 + 7.75 + 7.35 = 24.00.
        assert.equal(
          [byBatch.get(first.batch), byBatch.get(second.batch)].reduce(
            (sum, batch) => sum + BigInt(batch.paidWithStaff.amountMinor),
            BigInt(order.paidOnline.amountMinor),
          ),
          2400n,
        );
      }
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
