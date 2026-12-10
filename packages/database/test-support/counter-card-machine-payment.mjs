import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { exerciseCapturedOrderKitchen } from "./captured-order-kitchen.mjs";
import { createPostgresCounterOrderEntryStore } from "../../rms/ordering/src/index.ts";
import {
  createCardMachinePaymentEnvelope,
  createPaymentStatusEventConsumerService,
  createPostgresCardMachinePaymentStore,
  createPostgresPaymentStatusStore,
  roundCashTotal,
} from "../../rms/payment/src/index.ts";
import { createOrderPaidContextSource } from "../../../apps/api/src/order-paid-context-source.ts";
import { createOrderCapturedPaymentSource } from "../../../apps/api/src/order-captured-payment-source.ts";
import { createCustomerOrderPaymentClaimAdmission } from "../../../apps/api/src/customer-order-payment-admission.ts";
import { createCustomerIntactReservationPaymentAction } from "../../../apps/api/src/customer-payment-workflow-action.ts";
import { createCustomerInventoryPaymentClaimAdmission } from "../../../apps/api/src/customer-inventory-payment-admission.ts";
import { createCustomerCapacityPaymentClaimAdmission } from "../../../apps/api/src/customer-capacity-payment-admission.ts";
import {
  createMerchantCardMachinePayment,
  createMerchantPaperPaidAtCheck,
} from "../../../apps/api/src/merchant-card-machine-payment.ts";
import { recordPaperOrderPayment } from "../../../apps/api/src/merchant-paper-order-payment.ts";
import { createMerchantPaperOrderHandover } from "../../../apps/api/src/merchant-paper-order-handover.ts";
import { listPaperOrderHandovers } from "../../rms/ordering/src/index.ts";
import { createPaperPickupHandOver } from "../../../apps/api/src/paper-handover-follow-through.ts";
import { appendAuditRecordInTransaction } from "../../bop/audit/src/index.ts";
import { pickupHandoffAuditDetails } from "../../rms/fulfillment/src/index.ts";
import {
  counterOrderIntentHash,
  createMerchantCounterOrder,
  parseCounterOrderCommand,
} from "../../../apps/api/src/merchant-counter-order.ts";
import { readStoreFirstConfigurationGoverningFrom } from "../../rms/store/src/index.ts";
import { createMerchantCounterOrderCancellation } from "../../../apps/api/src/merchant-counter-order-cancellation.ts";
import { createPersistentMerchantOrderQueue } from "../../../apps/api/src/persistent-merchant-order-queue.ts";
import { seedMerchantAcceptanceSession } from "./merchant-acceptance-session.mjs";

/**
 * WP-2423 Q7: a counter (Pos) pickup Order that went through the ordinary customer checkout is paid
 * on the Store's card machine. The staff command (real code; only the merchant session/permission
 * resolution is the caller's test double, `merchant`) rebuilds the payment preparation from owner
 * records, applies the online payment admission, records the payment with its PaymentSucceeded
 * event, and the Order then goes through the ordinary acceptance, release and kitchen path.
 */
export async function exerciseCounterCardMachinePayment({
  admin,
  runner,
  role,
  scope,
  order,
  clock,
  amounts,
  selection,
  quoteVersion,
  paymentWorkflow,
  authorize,
  stock,
  merchant,
  at,
  positive,
  /**
   * WP-2423 M127: when given, the order is a live (not paper) counter order nobody paid for, and a
   * manager cancels it as the pilot API role (exactly the rendered pilot ACL). The journey ends there.
   */
  pilot = null,
  /**
   * DEC-PAPER-ORDER-PAID-AT-SEND: how the paper order was paid during the outage. Its payment is
   * recorded the way the counter send records it (the paid-at checked before placing, then the
   * payment command the send composes at the server's total; cash at the cash total, no change).
   */
  paperTender = "CardMachine",
}) {
  const paperCash = paperTender === "Cash";
  const id = (n) => "01909995-0000-7000-8000-" + n.toString(16).padStart(12, "0");
  let sequence = 0x5000;
  const next = () => id(++sequence);
  const sha = (value) => "sha256:" + createHash("sha256").update(value).digest("hex");
  await admin.query("GRANT USAGE ON SCHEMA rms_payment,rms_fulfillment TO " + role);
  // Row fences the owner reads take (as the pilot API role holds them).
  await admin.query("GRANT UPDATE(order_id) ON rms_ordering.order_header TO " + role);
  await admin.query("GRANT UPDATE(order_batch_id) ON rms_ordering.order_batch TO " + role);
  await admin.query(
    "GRANT SELECT ON rms_payment.payment_intent,rms_payment.payment_attempt,rms_payment.payment_intent_operation_record,rms_payment.payment_provider_observation,rms_payment.payment_terminal_fact,rms_payment.payment_tip_selection TO " +
      role,
  );
  await admin.query(
    "GRANT SELECT ON rms_fulfillment.capacity_asap_commitment,rms_fulfillment.capacity_slot TO " +
      role,
  );
  // The pilot grants these to the API role (pilot-acl-additions, WP-2423 Q7).
  // Batch 72: the paper slip list reads table bills' slips beside counter slips (pilot api SELECT).
  await admin.query("GRANT SELECT ON rms_payment.dining_table_settlement TO " + role);
  await admin.query(
    "GRANT SELECT,INSERT ON rms_payment.card_machine_payment,rms_payment.card_machine_refund,rms_payment.paper_slip_difference,rms_payment.dining_table_paper_slip_difference,rms_ordering.counter_order_entry TO " +
      role,
  );
  // WP-2423 batch 70 review (G5): a paper order already handed over (pilot-acl-additions, api
  // SELECT/INSERT).
  await admin.query("GRANT SELECT,INSERT ON rms_ordering.paper_order_handover TO " + role);
  // WP-2423 Q7 slice 2: the staff record of a dine-in round (pilot-acl-additions, api SELECT).
  await admin.query("GRANT SELECT ON rms_ordering.staff_dining_round_entry TO " + role);
  // v15 batch 7 (merged tables' rounding on the order read; pilot-acl-additions, api SELECT).
  await admin.query("GRANT SELECT ON rms_ordering.order_merge TO " + role);
  // DEC-PAPER-ORDER-NEVER-RELEASED: Orders reads which new order a closed paper order was entered
  // again as (pilot-acl-additions, api SELECT on counter_paper_reentry).
  await admin.query("GRANT SELECT ON rms_ordering.counter_paper_reentry TO " + role);
  // WP-2423 M160: a back-entered paid-at time is checked against when the Store's records begin
  // (pilot api SELECT grants).
  await admin.query("GRANT USAGE ON SCHEMA rms_store TO " + role);
  await admin.query(
    "GRANT SELECT ON rms_store.store_configuration_version,rms_store.store_configuration_publication_content TO " +
      role,
  );
  // DEC-DINE-IN-PAY-LATER: the order queue reads which rounds were sent unpaid (pilot ACL: api
  // SELECT on order_pay_later_confirmation, docs/spec/pilot-acl-additions.json).
  await admin.query("GRANT SELECT ON rms_ordering.order_pay_later_confirmation TO " + role);
  // DEC-TAX-WHOLE-RECEIPT (merged bills): an Order's tax-rounding share first asks whether it was
  // merged into another table's bill (pilot ACL: api SELECT on order_merge, DEC-DINING-TABLE-MERGE).
  await admin.query("GRANT SELECT ON rms_ordering.order_merge TO " + role);
  await admin.query(
    "GRANT SELECT ON rms_ordering.order_acceptance_record,rms_ordering.order_acceptance_hold,rms_ordering.order_acceptance_hold_resolution,rms_ordering.order_termination_record,rms_ordering.order_fulfillment_completion_record,rms_ordering.order_item_staff_cancellation,rms_ordering.order_staff_cancellation,rms_ordering.order_batch_checkout_cancellation TO " +
      role,
  );
  const batch = order.order.batches[0];
  const ownerScope = { brandReference: scope.brandReference, storeReference: scope.storeReference };

  // The counter entry: the staff member who took the order on the walk-up guest's counter Cart.
  const entries = createPostgresCounterOrderEntryStore({
    ...ownerScope,
    authorize: async () => true,
  });
  // DEC-PAPER-SEND-IDEMPOTENT: the send staff made (its dishes, tip and paper flag), so the same
  // send can be sent again below as the counter page does after a lost answer.
  const sentCommand = {
    operationReference: next(),
    lines: [{ sellableReference: next(), quantity: 1, optionSelections: [] }],
    tip: { kind: "None" },
    recordedAfterOutage: pilot === null,
  };
  const entry = {
    ...ownerScope,
    operationReference: sentCommand.operationReference,
    intentHash: counterOrderIntentHash(parseCounterOrderCommand(sentCommand)),
    actorReference: merchant.actorReference,
    guestSessionReference: order.guestSessionReference,
    cartReference: batch.sourceCartReference,
    tipSelectionReference: selection.selectionReference,
    recordedAfterOutage: pilot === null,
    createdAt: at,
    auditReference: next(),
  };
  const created = await runner.run((tx) => entries.record(tx, entry));
  assert.equal(created.status, "Created");
  assert.equal((await runner.run((tx) => entries.record(tx, entry))).status, "AlreadyRecorded");
  const found = await runner.run((tx) => entries.loadOrder(tx, batch.sourceCartReference));
  assert.equal(String(found.orderReference), String(order.order.orderReference));

  const admission = ({ scope: selected, preparation, allowed }) =>
    createCustomerOrderPaymentClaimAdmission({
      scope: { brandReference: selected.brandReference, storeReference: selected.storeReference },
      quoteVersion,
      capacityForOrder: (currentOrder) =>
        createCustomerCapacityPaymentClaimAdmission({
          scope: selected,
          owner: "AsapPickup",
          inventory: createCustomerInventoryPaymentClaimAdmission({
            scope: selected,
            authorize: async (tx, input) =>
              input.submissionReference === String(preparation.submissionReference) &&
              input.actorReference === String(preparation.guestSessionReference) &&
              (await allowed()) &&
              (await authorize(tx, input)),
            resolveExpiryCutoff: (tx, input) => stock.resolveExpiryCutoff(tx, input),
            evaluate: createCustomerIntactReservationPaymentAction({
              scope: selected,
              currentOrder,
              quoteVersion,
              workflow: paymentWorkflow,
              authorize: async (tx, input) => (await allowed()) && (await authorize(tx, input)),
              authorizeOverride: async () => false,
            }),
          }),
        }),
    });
  const command = createMerchantCardMachinePayment({
    persistence: { transactions: runner, now: () => new Date().toISOString() },
    authentication: { authorize: async () => ({ sessionReference: merchant.sessionReference }) },
    admission,
    environment: "Test",
    nextReference: next,
  });
  const payInput = (overrides = {}) => ({
    sessionCookie: merchant.cookie,
    csrf: "synthetic-csrf",
    command: {
      operationReference: id(1),
      orderReference: String(order.order.orderReference),
      orderBatchReference: String(batch.orderBatchReference),
      expectedTotalMinor: amounts.total.amountMinor.toString(),
      slipReference: paperCash ? null : "AUTH 482913",
      // A paper order paid during an outage, entered once the system was back.
      takenAt: new Date(Date.parse(at) - 20 * 60_000).toISOString(),
      // Paid in cash during the outage: the cash total was taken and the change given then.
      ...(paperCash
        ? { tenderedMinor: roundCashTotal(amounts.total.amountMinor).roundedMinor.toString() }
        : {}),
      ...overrides,
    },
  });
  const counts = async () =>
    (
      await admin.query(
        "SELECT (SELECT count(*)::int FROM rms_payment.card_machine_payment) AS payments," +
          "(SELECT count(*)::int FROM platform_eventing.outbox_event WHERE event_type='PaymentSucceeded') AS events," +
          "(SELECT count(*)::int FROM platform_audit.audit_record WHERE action_code IN ('PAYMENT_CARD_MACHINE_RECORDED','PAYMENT_COUNTER_CASH_RECORDED')) AS audits",
      )
    ).rows[0];
  const before = await counts();
  // WP-2423 (v15 751dd768): before it is paid, the sent counter order is read from the server (a
  // reload of the counter page or another tablet loses nothing): Orders lists when it is released
  // if unpaid, the one-order read what to charge (the amount the payment record checks), and what
  // this person may do with its payment. A counter staff member (front of house) may record it but
  // may not open payments and refunds.
  const counterSession = await seedMerchantAcceptanceSession({
    admin,
    runner,
    role,
    scope,
    actor: next(),
    at,
    extraPermissions: ["ordering.order.create_staff"],
    referencePrefix: "01909983",
    sessionReferencePrefix: "01909984",
  });
  // The Orders read asks which dishes contain alcohol (the pilot api role reads it).
  await admin.query("GRANT USAGE ON SCHEMA rms_catalog TO " + role);
  await admin.query("GRANT SELECT ON rms_catalog.sku,rms_catalog.product_alcohol_mark TO " + role);
  // The Orders read's Payment status projection (the pilot api role reads it).
  await admin.query("GRANT SELECT ON rms_payment.payment_status_projection TO " + role);
  // The one-order read's pickup contact (pilot api SELECT grants).
  await admin.query(
    "GRANT SELECT ON rms_ordering.checkout_contact_redaction,rms_ordering.checkout_details_record,rms_ordering.digital_receipt_record,rms_ordering.order_checkout_details_link,rms_ordering.order_submission_record TO " +
      role,
  );
  // WP-2423 M61: the one-order read's record of who did what reads who handed a pickup over, who
  // asked for and approved each refund, and the members' names (pilot api SELECT grants).
  await admin.query("GRANT USAGE ON SCHEMA rms_fulfillment,bop_membership TO " + role);
  await admin.query(
    "GRANT SELECT ON rms_fulfillment.pickup_handoff_record,rms_fulfillment.fulfillment,rms_payment.ordinary_refund_request,rms_payment.ordinary_refund_decline,rms_payment.ordinary_refund_operation,rms_payment.ordinary_refund_observation,rms_payment.ordinary_refund_approval,bop_membership.membership,bop_membership.member_profile_version TO " +
      role,
  );
  // ... and the Store's role assignments that label staff by role when they have no name.
  await admin.query("GRANT USAGE ON SCHEMA bop_permission TO " + role);
  await admin.query(
    "GRANT SELECT ON bop_permission.role_administration_version,bop_permission.role,bop_permission.role_assignment,bop_permission.role_assignment_change,bop_permission.role_assignment_change_decision,bop_permission.role_assignment_sole_operator_approval TO " +
      role,
  );
  const unpaidQueue = createPersistentMerchantOrderQueue({
    persistence: { ...counterSession.persistence, now: () => new Date().toISOString() },
    quoteVersion,
    acceptanceConfigured: true,
  });
  const orderReference = String(order.order.orderReference);
  const unpaidListed = (
    await unpaidQueue({ sessionCookie: counterSession.sessionCookie, afterOrderReference: null })
  ).items.find((item) => item.orderReference === orderReference);
  assert.equal(unpaidListed?.awaitingPayment, true);
  assert.equal(unpaidListed?.counter?.paidOnCardMachine, null);
  // Released at the pickup capacity expiry the checkout clock set (Fulfillment's record).
  assert.equal(Date.parse(unpaidListed.counter.payBy), Date.parse(String(clock.capacityExpiresAt)));
  // The list polled by every tablet leaves the amount out.
  assert.equal(unpaidListed.counter.amountDueMinor, null);
  assert.equal(unpaidListed.canRecordCardMachinePayment, true);
  assert.equal(unpaidListed.canViewPayments, false);
  const unpaidDetail = (
    await unpaidQueue({
      sessionCookie: counterSession.sessionCookie,
      afterOrderReference: null,
      orderReference,
    })
  ).items[0];
  assert.equal(unpaidDetail.counter.amountDueMinor, amounts.total.amountMinor.toString());
  assert.equal(unpaidDetail.counter.payBy, unpaidListed.counter.payBy);
  // WP-2423 M127: an unpaid counter order is cancelled only by someone who may cancel orders, and
  // never when it is a paper order (a sale that happened during the outage: it is recorded and
  // paid). Nothing is written by either refusal.
  assert.equal(unpaidListed.counter.canCancelUnpaid, false);
  assert.equal(unpaidListed.counter.cancelledBeforePayment, null);
  const cancelUnpaid = (session) =>
    createMerchantCounterOrderCancellation({
      persistence: { ...session.persistence, now: () => new Date().toISOString() },
      authentication: session.authentication,
      installContext: async (tx, selected) => {
        await tx.query(
          "SELECT set_config('bop.tenant_id',$1,true),set_config('bop.brand_id',$2,true),set_config('bop.store_id',$3,true)",
          [selected.tenantReference, selected.brandReference, selected.storeReference],
        );
      },
      nextReference: next,
    });
  const cancelInput = (session) => ({
    sessionCookie: session.sessionCookie,
    csrf: session.csrf,
    command: {
      operationReference: next(),
      orderReference,
      orderBatchReference: String(batch.orderBatchReference),
      expectedOrderVersion: 1,
      reasonCode: "COUNTER_GUEST_LEFT_UNPAID",
    },
  });
  const terminations = async () =>
    (
      await admin.query(
        "SELECT count(*)::int AS n FROM rms_ordering.order_termination_record WHERE order_id=$1",
        [orderReference],
      )
    ).rows[0].n;
  // Front of house (takes and charges counter orders) may not cancel one.
  await assert.rejects(cancelUnpaid(counterSession)(cancelInput(counterSession)), {
    code: "COUNTER_CANCEL_PERMISSION_DENIED",
  });
  if (pilot !== null)
    return await exerciseCounterUnpaidCancellation({
      admin,
      pilot,
      scope,
      at,
      next,
      quoteVersion,
      orderReference,
      batch,
      stock,
      cancelUnpaid,
      terminations,
      payInput,
      command,
      counts,
      before,
    });
  const managerSession = await seedMerchantAcceptanceSession({
    admin,
    runner,
    role,
    scope,
    actor: next(),
    at,
    extraPermissions: ["ordering.order.create_staff", "ordering.order.cancel"],
    referencePrefix: "01909a83",
    sessionReferencePrefix: "01909a84",
  });
  await assert.rejects(cancelUnpaid(managerSession)(cancelInput(managerSession)), {
    code: "COUNTER_CANCEL_PAPER_ORDER",
  });
  assert.equal(await terminations(), 0);
  // Staff key the amount the card machine charged; a different amount is refused with the total.
  await assert.rejects(command(payInput({ expectedTotalMinor: "1" })), {
    code: "CARD_MACHINE_AMOUNT_CHANGED",
    totalMinor: amounts.total.amountMinor.toString(),
  });
  // A card number is never accepted as the slip reference.
  await assert.rejects(command(payInput({ slipReference: "1234 5678 9012 3456" })), {
    code: "CARD_MACHINE_INPUT_INVALID",
  });
  // Staff without the ordering permission are refused before anything is read.
  merchant.allowed = false;
  await assert.rejects(command(payInput()), { code: "CARD_MACHINE_PERMISSION_DENIED" });
  merchant.allowed = true;
  assert.deepEqual(await counts(), before);

  // v15 batch-5 review: the send checks the paid-at as the payment record will, before anything is
  // placed: a time after the server's now (a device clock ahead), one past the back-entry window
  // and one before the Store's records begin are refused, and nothing is written.
  const paidAtCheck = createMerchantPaperPaidAtCheck({
    persistence: { transactions: runner, now: () => new Date().toISOString() },
    authentication: { authorize: async () => ({ sessionReference: merchant.sessionReference }) },
  });
  const auth = { sessionCookie: merchant.cookie, csrf: "synthetic-csrf" };
  const paperTakenAt = payInput().command.takenAt;
  await paidAtCheck({ ...auth, takenAt: paperTakenAt });
  await assert.rejects(
    paidAtCheck({ ...auth, takenAt: new Date(Date.now() + 5 * 60_000).toISOString() }),
    { code: "CARD_MACHINE_INPUT_INVALID" },
  );
  await assert.rejects(
    paidAtCheck({ ...auth, takenAt: new Date(Date.now() - 73 * 60 * 60_000).toISOString() }),
    { code: "CARD_MACHINE_INPUT_INVALID" },
  );
  const opening = await runner.run((tx) =>
    readStoreFirstConfigurationGoverningFrom(tx, ownerScope),
  );
  if (opening !== null && Date.now() - Date.parse(opening) < 72 * 60 * 60_000)
    await assert.rejects(
      paidAtCheck({ ...auth, takenAt: new Date(Date.parse(opening) - 1000).toISOString() }),
      { code: "CARD_MACHINE_TAKEN_BEFORE_RECORDS" },
    );
  merchant.allowed = false;
  await assert.rejects(paidAtCheck({ ...auth, takenAt: paperTakenAt }), {
    code: "CARD_MACHINE_PERMISSION_DENIED",
  });
  merchant.allowed = true;
  assert.deepEqual(await counts(), before);

  // DEC-PAPER-SEND-IDEMPOTENT: the same send sent again (the counter page after a lost answer)
  // returns the order it placed and runs nothing of the guest path again; the command runs as
  // the restricted role. Before the payment is recorded it is the order waiting for it.
  const placeOrder = createMerchantCounterOrder({
    persistence: { transactions: runner, now: () => new Date().toISOString() },
    authentication: { authorize: async () => ({ sessionReference: merchant.sessionReference }) },
    pipeline: new Proxy(
      {},
      {
        get: (_target, name) => () => {
          throw new Error("a send sent again never runs the guest path: " + String(name));
        },
      },
    ),
    nextReference: next,
  });
  const waiting = await placeOrder({ ...auth, command: sentCommand });
  const sameOrder = {
    orderReference,
    orderBatchReference: String(batch.orderBatchReference),
    orderNumber: waiting.orderNumber,
    orderVersion: waiting.orderVersion,
    orderMinor: amounts.orderAllocation.amountMinor.toString(),
    tipMinor: amounts.tip.amountMinor.toString(),
    totalMinor: amounts.total.amountMinor.toString(),
    payBy: waiting.payBy,
    recordedAfterOutage: true,
  };
  assert.deepEqual({ ...waiting }, { status: "AlreadyPlaced", ...sameOrder });
  assert.match(waiting.orderNumber, /^[1-9][0-9]*$/u);
  assert.equal(Date.parse(waiting.payBy), Date.parse(String(clock.capacityExpiresAt)));

  // WP-2423 batch 70 review (DEC-PAPER-SLIP-AMOUNT): the manager gate of the composed command, with
  // real sessions resolved under the restricted role. The slip took $7.00 more than the order.
  const slipDifferences = async () =>
    (await admin.query("SELECT count(*)::int AS n FROM rms_payment.paper_slip_difference")).rows[0]
      .n;
  const slipCommand = (session, runs = null) =>
    createMerchantCardMachinePayment({
      persistence: {
        ...session.persistence,
        ...(runs === null ? {} : { transactions: runs }),
        now: () => new Date().toISOString(),
      },
      authentication: session.authentication,
      admission,
      environment: "Test",
      nextReference: next,
    });
  const systemTaken = (
    amounts.total.amountMinor +
    (paperCash ? roundCashTotal(amounts.total.amountMinor).roundingMinor : 0n)
  ).toString();
  const slipTaken = (BigInt(systemTaken) + 700n).toString();
  const slipInput = (session, extra) => {
    const base = payInput();
    return {
      sessionCookie: session.sessionCookie,
      csrf: session.csrf,
      command: {
        ...base.command,
        slipAmountMinor: slipTaken,
        slipDifferenceReason: "PriceChanged",
        ...extra,
      },
    };
  };
  // Front of house (no payment.refund.approve): a $7.00 difference is a manager's to record, the
  // answer carries the order's amount, and nothing is written.
  await assert.rejects(slipCommand(counterSession)(slipInput(counterSession, {})), {
    code: "CARD_MACHINE_SLIP_DIFFERENCE_NEEDS_MANAGER",
    totalMinor: systemTaken,
  });
  // Without a reason it is asked for first, whoever records it.
  await assert.rejects(
    slipCommand(counterSession)(slipInput(counterSession, { slipDifferenceReason: null })),
    { code: "CARD_MACHINE_SLIP_AMOUNT_DIFFERS", totalMinor: systemTaken },
  );
  assert.deepEqual(await counts(), before);
  assert.equal(await slipDifferences(), 0);
  // A manager (payment.refund.approve) records it as a manager. The run is rolled back so the
  // journey goes on with the order unpaid; inside it, the difference was written as the manager's.
  const slipManagerActor = next();
  const slipManager = await seedMerchantAcceptanceSession({
    admin,
    runner,
    role,
    scope,
    actor: slipManagerActor,
    at,
    extraPermissions: ["ordering.order.create_staff", "payment.refund.approve"],
    referencePrefix: "01909b83",
    sessionReferencePrefix: "01909b84",
  });
  const rolledBack = Symbol("rolled back");
  let inside = null;
  const rollingBack = {
    run: async (work) => {
      let result;
      await runner
        .run(async (tx) => {
          result = await work(tx);
          inside = (
            await tx.query(
              "SELECT difference_minor::text AS difference,approval,actor_id::text AS actor FROM rms_payment.paper_slip_difference",
              [],
            )
          ).rows;
          throw rolledBack;
        })
        .catch((error) => {
          if (error !== rolledBack) throw error;
        });
      return result;
    },
  };
  const managed = await slipCommand(slipManager, rollingBack)(slipInput(slipManager, {}));
  assert.equal(managed.status, "Recorded");
  assert.deepEqual(managed.slipDifference, {
    slipTakenMinor: slipTaken,
    differenceMinor: "700",
    reason: "PriceChanged",
    approval: "Manager",
  });
  assert.equal(inside?.length, 1);
  assert.equal(inside[0].approval, "Manager");
  assert.equal(inside[0].difference, "700");
  assert.equal(inside[0].actor, slipManagerActor);
  assert.deepEqual(await counts(), before);
  assert.equal(await slipDifferences(), 0);

  // The send's own composition: the payment command at the server's total, as paid.
  const answer = await recordPaperOrderPayment(
    command,
    auth,
    {
      orderReference: String(order.order.orderReference),
      orderBatchReference: String(batch.orderBatchReference),
      totalMinor: amounts.total.amountMinor.toString(),
    },
    {
      operationReference: id(1),
      tender: paperTender,
      slipReference: paperCash ? null : "AUTH 482913",
      takenAt: paperTakenAt,
    },
  );
  assert.ok("payment" in answer, JSON.stringify(answer));
  const paid = answer.payment;
  assert.equal(paid.status, "Recorded");
  if (paperCash) {
    // The cash total (rounded to 5 cents) as taken, change 0: given during the outage.
    const cashTotal = roundCashTotal(amounts.total.amountMinor);
    assert.deepEqual(paid.cash, {
      cashTotalMinor: cashTotal.roundedMinor.toString(),
      roundingMinor: cashTotal.roundingMinor.toString(),
      tenderedMinor: cashTotal.roundedMinor.toString(),
      changeMinor: "0",
    });
  } else assert.equal(paid.cash, undefined);
  assert.equal(paid.amountMinor, amounts.total.amountMinor.toString());
  assert.equal(paid.recordingReason, "RecordedAfterOutage");
  assert.deepEqual(await counts(), {
    payments: before.payments + 1,
    events: before.events + 1,
    audits: before.audits + 1,
  });
  // WP-2423 batch 70 review (DEC-PAPER-SLIP-AMOUNT, runbook gap G5): the staff member who entered
  // it says it was already made and handed over during the outage, at the slip's time. Ordering
  // records it once, append-only, in their name (a real session under the restricted role); the
  // System then finishes the round in Kitchen and Pickup from this fact.
  const handovers = async () =>
    (await admin.query("SELECT count(*)::int AS n FROM rms_ordering.paper_order_handover")).rows[0]
      .n;
  const markHandedOver = createMerchantPaperOrderHandover({
    persistence: { ...counterSession.persistence, now: () => new Date().toISOString() },
    authentication: counterSession.authentication,
    nextReference: next,
  });
  const markInput = {
    sessionCookie: counterSession.sessionCookie,
    csrf: counterSession.csrf,
    orderReference,
    orderBatchReference: String(batch.orderBatchReference),
    handedOverAt: paperTakenAt,
  };
  // A time after now, or one past the back-entry window, is refused and nothing is written.
  for (const handedOverAt of [
    new Date(Date.now() + 5 * 60_000).toISOString(),
    new Date(Date.now() - 73 * 60 * 60_000).toISOString(),
  ])
    await assert.rejects(markHandedOver({ ...markInput, handedOverAt }), {
      code: "PAPER_ORDER_HANDOVER_INPUT_INVALID",
    });
  assert.equal(await handovers(), 0);
  assert.deepEqual(await markHandedOver(markInput), {
    status: "Created",
    handedOverAt: paperTakenAt,
  });
  // Sent again (a lost answer), it is the same record.
  assert.deepEqual(await markHandedOver(markInput), {
    status: "AlreadyRecorded",
    handedOverAt: paperTakenAt,
  });
  assert.equal(await handovers(), 1);
  const marked = await runner.run((tx) =>
    listPaperOrderHandovers(tx, ownerScope, { orderReferences: [orderReference] }),
  );
  assert.deepEqual(
    marked.map((entry) => [
      entry.orderBatchReference,
      entry.orderType,
      entry.handedOverAt,
      entry.actorReference,
    ]),
    [[String(batch.orderBatchReference), "Pickup", paperTakenAt, marked[0]?.actorReference]],
  );
  assert.notEqual(marked[0]?.actorReference, merchant.actorReference);
  assert.equal(
    (
      await admin.query(
        "SELECT count(*)::int AS n FROM platform_audit.audit_record WHERE action_code='ORDERING_PAPER_ORDER_HANDED_OVER' AND reason_code='HANDED_OVER_DURING_OUTAGE'",
      )
    ).rows[0].n,
    1,
  );
  // Append-only: never changed or removed, even by the owner.
  await assert.rejects(
    admin.query("UPDATE rms_ordering.paper_order_handover SET handed_over_at=now()"),
    /append-only/u,
  );
  await assert.rejects(
    admin.query("DELETE FROM rms_ordering.paper_order_handover"),
    /append-only/u,
  );
  // The same staff command replays; another payment of the same Batch is refused.
  assert.equal((await command(payInput())).status, "AlreadyRecorded");
  await assert.rejects(command(payInput({ operationReference: id(2), takenAt: null })), {
    code: "CARD_MACHINE_ALREADY_PAID",
  });
  // The same send sent again right after its payment is the same order, read as paid from its
  // payment record (DEC-PAPER-SEND-IDEMPOTENT: never "charge" it again).
  assert.deepEqual(
    { ...(await placeOrder({ ...auth, command: sentCommand })) },
    { status: "AlreadyPlaced", ...sameOrder, paid: true },
  );
  assert.deepEqual(await counts(), {
    payments: before.payments + 1,
    events: before.events + 1,
    audits: before.audits + 1,
  });
  // The Batch can no longer be paid online either.
  await assert.rejects(
    admin.query(
      "INSERT INTO rms_payment.payment_intent (payment_intent_id,brand_id,store_id,payment_operation_id,order_id,order_batch_id,submission_id,guest_session_id,source_cart_id,source_cart_version,quote_id,preparation_id,capacity_allocation_id,intent_digest,preparation_source_digest,order_allocation_minor,tip_minor,total_minor,currency_code,payment_method,capture_mode,aggregate_version,creation_status,prepared_at,capacity_expires_at,created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,1,$10,$11,$12,$13,$13,1,0,1,'CAD','OnlineCard','Automatic',1,'ProviderCreatePending',$14,$14::timestamptz+interval '30 minutes',$14)",
      [
        next(),
        scope.brandReference,
        scope.storeReference,
        next(),
        order.order.orderReference,
        batch.orderBatchReference,
        order.submissionReference,
        order.guestSessionReference,
        batch.sourceCartReference,
        batch.quoteReference,
        next(),
        next(),
        sha("intent"),
        at,
      ],
    ),
    /paid on the card machine/u,
  );
  const cards = createPostgresCardMachinePaymentStore({
    scope: { tenantReference: scope.tenantReference, ...ownerScope },
    authorize: async () => true,
  });
  const saved = await runner.run((tx) => cards.loadByOperation(tx, id(1)));
  assert.equal(saved.slipReference, paperCash ? null : "AUTH 482913");
  assert.equal(saved.paymentOperationReference, clock.paymentOperationReference);
  assert.equal(saved.preparation.tip.amountMinor, amounts.tip.amountMinor);
  const event = (
    await admin.query("SELECT payload_json FROM platform_eventing.outbox_event WHERE event_id=$1", [
      saved.eventReference,
    ])
  ).rows[0];
  assert.ok(event, "the PaymentSucceeded event is in the outbox");
  await assert.rejects(
    admin.query("UPDATE rms_payment.card_machine_payment SET slip_reference=NULL"),
    /append-only/u,
  );
  // Day end: the machine's takings by when the money moved, apart from online takings.
  const day = await runner.run((tx) =>
    cards.summarize(tx, {
      from: new Date(Date.parse(at) - 60 * 60_000).toISOString(),
      to: new Date(Date.now() + 60_000).toISOString(),
    }),
  );
  // WP-2423 batch 70: the paper slip took the order's amount, so no slip difference.
  const none = {
    paymentCount: 0,
    backEnteredCount: 0,
    takenMinor: 0n,
    tipMinor: 0n,
    refundCount: 0,
    refundedMinor: 0n,
    slipDifferenceCount: 0,
    slipDifferenceMinor: 0n,
  };
  const taken = {
    paymentCount: 1,
    backEnteredCount: 1,
    takenMinor: amounts.total.amountMinor,
    tipMinor: amounts.tip.amountMinor,
    refundCount: 0,
    refundedMinor: 0n,
    slipDifferenceCount: 0,
    slipDifferenceMinor: 0n,
  };
  // A paper cash sale counts in the day's cash at its cash total (its rounding apart), never on
  // the machine; a paper card sale on the machine.
  const cashRounding = roundCashTotal(amounts.total.amountMinor).roundingMinor;
  assert.deepEqual(
    day,
    paperCash
      ? {
          ...none,
          // WP-2423 M52: the counter's cash, apart from the machine.
          cash: {
            ...taken,
            takenMinor: amounts.total.amountMinor + cashRounding,
            roundingMinor: cashRounding,
          },
        }
      : {
          ...taken,
          // WP-2423 M52: the counter's cash, apart from the machine.
          cash: { ...none, roundingMinor: 0n },
        },
  );

  const paymentScope = { ...ownerScope, providerAccountReference: id(90), environment: "Test" };
  const paymentEvent = await runner.run(
    async (tx) =>
      (
        await createOrderCapturedPaymentSource({
          scope: paymentScope,
          now: () => new Date().toISOString(),
          authorize: async () => true,
        }).resolve(tx, createCardMachinePaymentEnvelope(saved))
      ).terminal.event,
  );
  assert.equal(paymentEvent.eventType, "PaymentSucceeded");
  assert.equal(paymentEvent.payload.amountMinor, amounts.total.amountMinor.toString());
  const context = createOrderPaidContextSource({
    scope: paymentScope,
    tenantReference: scope.tenantReference,
    authorizeInventory: async (_, current) =>
      current.submissionReference === String(order.submissionReference) &&
      current.actorReference === String(order.guestSessionReference),
    quoteVersion,
    now: () => new Date().toISOString(),
    authorize: async () => true,
    authorizeOrder: async () => true,
  });
  const paidContext = await runner.run((tx) => context.resolve(tx, paymentEvent));
  assert.equal(paidContext.payment.intent.paymentMethod, "StoreCardMachine");
  assert.equal(paidContext.capacity.owner, "AsapPickup");
  assert.equal(paidContext.initialExecution.phase, "Submitted");
  // No Provider status projection for a card-machine payment; the consumer still completes.
  await admin.query("GRANT SELECT,INSERT,UPDATE ON platform_eventing.consumer_inbox TO " + role);
  await admin.query("GRANT SELECT,INSERT ON rms_payment.payment_status_projection TO " + role);
  const statusConsumer = createPaymentStatusEventConsumerService({
    scope: ownerScope,
    authorization: { authorize: async () => true },
    projections: createPostgresPaymentStatusStore({
      scope: paymentScope,
      authorize: async () => true,
      authorizeOrder: async () => true,
    }),
    references: { generateGeneration: next, now: () => new Date().toISOString() },
    sha256: (value) => createHash("sha256").update(value).digest("hex"),
    cardMachine: {
      isCardMachinePayment: async (tx, value) =>
        (await cards.loadByIntent(tx, value.aggregateId)) !== null,
    },
  });
  const status = await runner.run((tx) => statusConsumer.consume(tx, paymentEvent));
  assert.equal(status.status, "processed");
  assert.equal(
    (await runner.run((tx) => statusConsumer.consume(tx, paymentEvent))).status,
    "duplicate_completed",
  );
  assert.equal(
    (
      await admin.query(
        "SELECT count(*)::int AS n FROM rms_payment.payment_status_projection WHERE payment_intent_id=$1",
        [saved.paymentIntentReference],
      )
    ).rows[0].n,
    0,
  );
  // WP-2423 batch 70 final check (G5): the paper cash order was marked handed over during the
  // outage. Once the kitchen's dishes are ready (Fulfillment's real readiness), the business
  // worker's paper-handover step hands it over as the System, under this restricted role: Pickup
  // records it HandedOverOnPaper in the name of the staff member who said so, when it catches up
  // (the slip's time stays on Ordering's mark), and a second run writes nothing.
  let paperHandedOver = false;
  const onPickupReady = !paperCash
    ? undefined
    : async ({ state, source, query, readyEvent }) => {
        const handover = marked[0];
        // The journey's own clock: its kitchen recorded the dishes ready at its time.
        const now = () =>
          new Date(Math.max(Date.now(), Date.parse(readyEvent.occurredAt) + 2000)).toISOString();
        const workstation = { deviceReference: next(), pickupLocationReference: next() };
        const step = createPaperPickupHandOver({
          scope: ownerScope,
          now,
          nextReference: next,
          authorize: async () => true,
          workstation,
          installContext: async (tx, selected) => {
            assert.deepEqual(selected, ownerScope);
            await tx.query(
              "SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)",
              [ownerScope.brandReference, ownerScope.storeReference],
            );
          },
          store: {
            sha256: sha,
            validateCurrentSource: async (transaction, orderReference) =>
              (await source.resolve({ transaction, query: { ...query, orderReference } }))
                .orderType === "Pickup",
            deriveCompletionReference: (kind, identity) => {
              const d = sha(kind + ":" + identity).slice(7);
              return [
                "0190fa39",
                d.slice(0, 4),
                "7" + d.slice(4, 7),
                "8" + d.slice(7, 10),
                d.slice(10, 22),
              ].join("-");
            },
            appendAudit: async (transaction, audit) =>
              appendAuditRecordInTransaction(transaction, {
                auditId: audit.auditReference,
                brandId: ownerScope.brandReference,
                storeId: ownerScope.storeReference,
                actor: { type: "User", reference: audit.actorReference },
                actionCode: audit.actionCode,
                targetType: "Fulfillment",
                targetId: audit.fulfillmentReference,
                ...pickupHandoffAuditDetails(audit),
                correlationId: audit.correlationReference,
                occurredAt: audit.occurredAt,
                sourceChannel: "SYSTEM",
                dataClassification: "Confidential",
                retentionPolicyCode: "FULFILLMENT_BUSINESS_RECORD",
                retentionPolicyVersion: 1,
              }),
          },
        });
        assert.equal(state.canonicalPhase, "Ready");
        const handoffs = async () =>
          (
            await admin.query(
              `SELECT h.actor_id::text AS actor, h.handed_over_at, v.identity_check, v.reason,
                v.verified_by_actor_id::text AS verified_by
               FROM rms_fulfillment.pickup_handoff_record h
               JOIN rms_fulfillment.fulfillment f ON f.brand_id=h.brand_id AND f.store_id=h.store_id
                AND f.fulfillment_id=h.fulfillment_id
               LEFT JOIN rms_fulfillment.pickup_in_person_verification v
                ON v.brand_id=h.brand_id AND v.store_id=h.store_id
                AND v.pickup_in_person_verification_id=h.pickup_in_person_verification_id
               WHERE f.order_id=$1`,
              [orderReference],
            )
          ).rows;
        assert.deepEqual(await handoffs(), []);
        assert.equal(await runner.run((tx) => step(tx, handover)), "Done");
        const recorded = await handoffs();
        assert.equal(recorded.length, 1);
        assert.deepEqual(
          [
            recorded[0].actor,
            recorded[0].identity_check,
            recorded[0].reason,
            recorded[0].verified_by,
          ],
          [handover.actorReference, "HandedOverOnPaper", "ProofNotIssued", handover.actorReference],
        );
        // Recorded when Pickup caught up, after the dishes were ready; the slip's time is the mark's.
        assert.ok(recorded[0].handed_over_at.getTime() > Date.parse(handover.handedOverAt));
        assert.deepEqual(
          (
            await admin.query(
              "SELECT o.phase_after FROM rms_fulfillment.pickup_handoff_operation o JOIN rms_fulfillment.fulfillment f ON f.brand_id=o.brand_id AND f.store_id=o.store_id AND f.fulfillment_id=o.fulfillment_id WHERE f.order_id=$1",
              [orderReference],
            )
          ).rows.map((row) => row.phase_after),
          ["Completed"],
        );
        // The next cycle finds it handed over and writes nothing.
        assert.equal(await runner.run((tx) => step(tx, handover)), "Done");
        assert.equal((await handoffs()).length, 1);
        paperHandedOver = true;
      };
  if (positive)
    await exerciseCapturedOrderKitchen({
      // WP-2423 item 11: a paid counter order reaches the kitchen of a Store set up in the product.
      kitchenRoutingThroughProduct: true,
      onPickupReady,
      admin,
      runner,
      role,
      scope,
      order,
      quoteVersion,
      paymentWorkflow,
      context,
      paymentScope,
      event: paymentEvent,
      onQueueItem: (item) => {
        assert.equal(item.sourceChannel, "Pos");
        assert.deepEqual(item.counter, {
          recordedAfterOutage: true,
          paidOnCardMachine: paperCash
            ? {
                // Orders shows the paper cash sale at its cash total, its change 0.
                amountMinor: roundCashTotal(amounts.total.amountMinor).roundedMinor.toString(),
                takenAt: String(saved.takenAt),
                recordedAfterOutage: true,
                refundedMinor: "0",
                cash: {
                  changeMinor: "0",
                  roundingMinor: roundCashTotal(amounts.total.amountMinor).roundingMinor.toString(),
                  tenderedMinor: roundCashTotal(amounts.total.amountMinor).roundedMinor.toString(),
                },
              }
            : {
                amountMinor: amounts.total.amountMinor.toString(),
                takenAt: String(saved.takenAt),
                recordedAfterOutage: true,
                refundedMinor: "0",
              },
          // Paid: nothing left to charge and no release time.
          payBy: null,
          amountDueMinor: null,
          // WP-2423 M127: paid, so it can't be cancelled unpaid; it never was.
          canCancelUnpaid: false,
          // DEC-PAPER-ORDER-NEVER-RELEASED: paid, so never closed as entered again.
          canCloseAsReentered: false,
          cancelledBeforePayment: null,
        });
      },
    });
  if (positive && paperCash) assert.equal(paperHandedOver, true, "the paper order was handed over");
  if (positive) {
    // DEC-PAPER-SEND-IDEMPOTENT (v15 batch-9 L5): the paper send's answer was lost after its
    // order and payment were recorded, and the order went on (accepted, in the kitchen). Sent
    // again, the same order is returned with its number at the amounts recorded (never "didn't
    // go through", which led staff to record the sale twice); its payment, sent again with it, is
    // the one recorded, and one sent with a corrected slip or time is answered as already
    // recorded. Sent with other dishes, the order placed is named.
    const replayed = await placeOrder({ ...auth, command: sentCommand });
    assert.deepEqual({ ...replayed }, { status: "AlreadyPlaced", ...sameOrder, paid: true });
    const replayedPayment = {
      tender: paperTender,
      slipReference: paperCash ? null : "AUTH 482913",
      takenAt: paperTakenAt,
    };
    const again = await recordPaperOrderPayment(command, auth, replayed, {
      operationReference: id(1),
      ...replayedPayment,
    });
    assert.equal(again.payment?.status, "AlreadyRecorded", JSON.stringify(again));
    assert.equal(again.payment?.amountMinor, amounts.total.amountMinor.toString());
    const corrected = await recordPaperOrderPayment(command, auth, replayed, {
      operationReference: next(),
      ...replayedPayment,
      ...(paperCash ? {} : { slipReference: "AUTH 482914" }),
      takenAt: new Date(Date.parse(paperTakenAt) - 60_000).toISOString(),
    });
    assert.deepEqual(corrected, { paymentError: "already_paid" });
    await assert.rejects(
      placeOrder({
        ...auth,
        command: { ...sentCommand, lines: [{ ...sentCommand.lines[0], quantity: 2 }] },
      }),
      { code: "COUNTER_ORDER_ALREADY_ORDERED", orderNumber: waiting.orderNumber },
    );
    if (!paperCash) {
      // DEC-PAPER-SEND-IDEMPOTENT (b11): the counter page then sent the cart as a new order with
      // the same paper slip, which recorded it a second time. A paper slip is recorded once: the
      // send's check (as the restricted role) refuses it before anything is placed, naming the
      // order it is recorded with, however the reference is spaced or cased.
      for (const slipReference of ["AUTH 482913", "auth482913"])
        await assert.rejects(
          paidAtCheck({
            ...auth,
            takenAt: paperTakenAt,
            paperSlip: {
              slipReference,
              paymentOperationReference: next(),
              orderOperationReference: next(),
            },
          }),
          { code: "CARD_MACHINE_SLIP_ALREADY_RECORDED", slipOrderNumber: waiting.orderNumber },
        );
      // The same send again (its order operation) is its own replay.
      await paidAtCheck({
        ...auth,
        takenAt: paperTakenAt,
        paperSlip: {
          slipReference: "AUTH 482913",
          paymentOperationReference: next(),
          orderOperationReference: sentCommand.operationReference,
        },
      });
      // b11 review: its payment operation with a new order operation would place a new order whose
      // payment can never be recorded (that operation is on order N): refused before placing,
      // even when staff confirm the slip.
      for (const slipConfirmation of [null, "SameSlipAlsoPaysThisOrder"])
        await assert.rejects(
          paidAtCheck({
            ...auth,
            takenAt: paperTakenAt,
            paperSlip: {
              slipReference: "AUTH 482913",
              paymentOperationReference: id(1),
              orderOperationReference: next(),
              slipConfirmation,
            },
          }),
          { code: "CARD_MACHINE_SLIP_ALREADY_RECORDED", slipOrderNumber: waiting.orderNumber },
        );
      // b11 review: one swipe paid two counter orders, or two card machines printed the same
      // reference: staff confirm it and the new order is sent (its payment then names the
      // confirmation and order N in its audit).
      for (const slipConfirmation of ["SameSlipAlsoPaysThisOrder", "DifferentSlipSameReference"])
        await paidAtCheck({
          ...auth,
          takenAt: paperTakenAt,
          paperSlip: {
            slipReference: "auth 482913",
            paymentOperationReference: next(),
            orderOperationReference: next(),
            slipConfirmation,
          },
        });
      // Another slip is another sale.
      await paidAtCheck({
        ...auth,
        takenAt: paperTakenAt,
        paperSlip: {
          slipReference: "AUTH 482915",
          paymentOperationReference: next(),
          orderOperationReference: next(),
        },
      });
    }
    assert.deepEqual(await counts(), {
      payments: before.payments + 1,
      events: before.events + 1,
      audits: before.audits + 1,
    });
  }
  return { payment: saved, event: paymentEvent };
}

/**
 * WP-2423 M127: a manager cancels a live counter order nobody paid for, as the pilot API role
 * (NOBYPASSRLS, exactly the rendered pilot ACL): the append-only User termination with its audit,
 * the reserved stock released under their name, Orders reading it as cancelled before payment with
 * the reason (and no longer cancellable), a retry answering with the first outcome, and the card
 * machine refusing a payment afterwards.
 */
async function exerciseCounterUnpaidCancellation({
  admin,
  pilot,
  scope,
  at,
  next,
  quoteVersion,
  orderReference,
  batch,
  stock,
  cancelUnpaid,
  terminations,
  payInput,
  command,
  counts,
  before,
}) {
  const manager = next();
  const seeded = await seedMerchantAcceptanceSession({
    admin,
    runner: pilot.runner,
    scope,
    actor: manager,
    at,
    extraPermissions: ["ordering.order.create_staff", "ordering.order.cancel"],
    referencePrefix: "01909a85",
    sessionReferencePrefix: "01909a86",
  });
  const managerSession = {
    ...seeded,
    persistence: { ...seeded.persistence, transactions: pilot.runner },
  };
  const queue = createPersistentMerchantOrderQueue({
    persistence: { ...managerSession.persistence, now: () => new Date().toISOString() },
    quoteVersion,
    acceptanceConfigured: true,
  });
  const listed = async () =>
    (
      await queue({ sessionCookie: managerSession.sessionCookie, afterOrderReference: null })
    ).items.find((item) => item.orderReference === orderReference);
  const reserved = async () =>
    (
      await admin.query(
        "SELECT reserved::text AS n FROM rms_inventory.stock_balance WHERE account_id=$1",
        [stock.accountReference],
      )
    ).rows[0].n;
  const releases = async () =>
    (
      await admin.query(
        "SELECT record_json FROM rms_inventory.stock_movement WHERE movement_type='Release' ORDER BY ledger_version",
      )
    ).rows.map((row) => row.record_json);
  const unpaid = await listed();
  assert.equal(unpaid?.currentPhase, "Submitted");
  assert.equal(unpaid.counter.recordedAfterOutage, false);
  // WP-2423 batch 70 review (G5): only an order entered from paper can be marked as handed over
  // during an outage; this live counter order is refused, as the pilot API role (rendered ACL), and
  // the database refuses the row even outside the product.
  await assert.rejects(
    createMerchantPaperOrderHandover({
      persistence: { ...managerSession.persistence, now: () => new Date().toISOString() },
      authentication: managerSession.authentication,
      nextReference: next,
    })({
      sessionCookie: managerSession.sessionCookie,
      csrf: managerSession.csrf,
      orderReference,
      orderBatchReference: String(batch.orderBatchReference),
      handedOverAt: new Date(Date.now() - 10 * 60_000).toISOString(),
    }),
    { code: "PAPER_ORDER_HANDOVER_NOT_PAPER" },
  );
  await assert.rejects(
    pilot.runner.run(async (tx) => {
      await tx.query(
        "SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)",
        [scope.brandReference, scope.storeReference],
      );
      return tx.query(
        "INSERT INTO rms_ordering.paper_order_handover VALUES ($1,$2,$3,$4,'Pickup',date_trunc('milliseconds',now())-interval '10 minutes',$5,date_trunc('milliseconds',now()),$6)",
        [
          scope.brandReference,
          scope.storeReference,
          orderReference,
          String(batch.orderBatchReference),
          manager,
          next(),
        ],
      );
    }),
    /not for a round entered from paper/u,
  );
  assert.equal(
    (await admin.query("SELECT count(*)::int AS n FROM rms_ordering.paper_order_handover")).rows[0]
      .n,
    0,
  );
  assert.equal(unpaid.counter.canCancelUnpaid, true);
  assert.equal(unpaid.counter.cancelledBeforePayment, null);
  const heldBefore = await reserved();
  assert.notEqual(heldBefore, "0");
  assert.deepEqual(await releases(), []);
  // DEC-CANCELLED-ORDER-FREES-PICKUP-PLACE: the unpaid order holds a pickup place until cancelled.
  const commitment = async () =>
    (
      await admin.query(
        "SELECT a.state,a.version::int AS version,a.capacity_units::int AS units," +
          "(a.state='Consumed' OR (a.state='Prepared' AND a.preparation_valid_until>clock_timestamp()) " +
          "OR (a.state='PaymentPending' AND a.capacity_expires_at>clock_timestamp())) AS holds_place " +
          "FROM rms_fulfillment.capacity_asap_commitment a WHERE a.order_id=$1 ORDER BY a.version DESC LIMIT 1",
        [orderReference],
      )
    ).rows[0];
  assert.deepEqual(
    { ...(await commitment()), units: undefined },
    { state: "PaymentPending", version: 2, units: undefined, holds_place: true },
  );

  const cancelCommand = {
    operationReference: next(),
    orderReference,
    orderBatchReference: String(batch.orderBatchReference),
    expectedOrderVersion: unpaid.currentVersion,
    reasonCode: "COUNTER_GUEST_LEFT_UNPAID",
  };
  const cancel = (overrides = {}) =>
    cancelUnpaid(managerSession)({
      sessionCookie: managerSession.sessionCookie,
      csrf: managerSession.csrf,
      command: { ...cancelCommand, ...overrides },
    });
  const cancelled = await cancel();
  assert.equal(cancelled.status, "Cancelled");
  // The append-only termination names the staff member and the reason, with its audit.
  const termination = (
    await admin.query(
      "SELECT termination_id::text AS id,actor_type,actor_id::text AS actor,reason_code,purpose_code,permission_code,previous_phase,phase FROM rms_ordering.order_termination_record WHERE order_id=$1",
      [orderReference],
    )
  ).rows;
  assert.equal(termination.length, 1);
  assert.deepEqual(
    { ...termination[0], id: undefined },
    {
      id: undefined,
      actor_type: "User",
      actor: manager,
      reason_code: "COUNTER_GUEST_LEFT_UNPAID",
      purpose_code: "CounterUnpaidCancellation",
      permission_code: "ordering.order.cancel",
      previous_phase: "Submitted",
      phase: "Cancelled",
    },
  );
  const audits = (
    await admin.query(
      "SELECT actor_type,actor_reference::text AS actor,reason_code FROM platform_audit.audit_record WHERE action_code='ORDER_TERMINATED' AND target_id=$1",
      [orderReference],
    )
  ).rows;
  assert.deepEqual(audits, [
    { actor_type: "User", actor: manager, reason_code: "COUNTER_GUEST_LEFT_UNPAID" },
  ]);
  // The reserved stock is back at once, released under the staff member's name.
  assert.equal(await reserved(), "0");
  const released = await releases();
  assert.equal(released.length, 1);
  assert.equal(released[0].performedBy, manager);
  assert.equal(released[0].reasonCode, "STAFF_CANCELLED_BEFORE_PREPARATION");
  // Released at the cancellation's instant (its references derive from the termination).
  assert.equal(Date.parse(released[0].occurredAt), Date.parse(cancelled.cancelledAt));
  assert.equal(released[0].movementReference.slice(0, 14), termination[0].id.slice(0, 14));

  // DEC-CANCELLED-ORDER-FREES-PICKUP-PLACE: its pickup place is free at once (not when its payment
  // window would have ended), with a System capacity audit linked to the termination.
  assert.deepEqual(
    { ...(await commitment()), units: undefined },
    { state: "Released", version: 3, units: undefined, holds_place: false },
  );
  const capacityAudits = (
    await admin.query(
      "SELECT actor_type,reason_code,source_channel,correlation_id::text AS correlation FROM platform_audit.audit_record " +
        "WHERE action_code='FULFILLMENT_ASAP_CAPACITY_RELEASED' AND target_id::text IN " +
        "(SELECT allocation_id::text FROM rms_fulfillment.capacity_asap_commitment WHERE order_id=$1)",
      [orderReference],
    )
  ).rows;
  assert.deepEqual(capacityAudits, [
    {
      actor_type: "System",
      reason_code: "ORDER_CANCELLED",
      source_channel: "MERCHANT_WEB",
      correlation: termination[0].id,
    },
  ]);

  // Orders: cancelled before payment by staff, with the reason; it no longer offers the cancel.
  const after = await listed();
  assert.equal(after.currentPhase, "Cancelled");
  assert.deepEqual(after.counter.cancelledBeforePayment, {
    reasonCode: "COUNTER_GUEST_LEFT_UNPAID",
    cancelledAt: cancelled.cancelledAt,
  });
  assert.equal(after.counter.canCancelUnpaid, false);
  // WP-2423 M61/M127: the order's record says who cancelled it, by name and never an id.
  const recorded = (
    await queue({
      sessionCookie: managerSession.sessionCookie,
      afterOrderReference: null,
      orderReference,
    })
  ).record;
  assert.deepEqual(
    recorded.cancellations.map((entry) => [entry.what, entry.by]),
    [["Order", "You"]],
  );
  assert.doesNotMatch(JSON.stringify(recorded), /[0-9a-f]{8}-[0-9a-f]{4}-/u);

  // A lost answer retried (even after picking another reason) answers with what was recorded;
  // nothing is written twice. Another cancellation of the same order is refused.
  const movements = async () =>
    (await admin.query("SELECT count(*)::int AS n FROM rms_inventory.stock_movement")).rows[0].n;
  const written = { terminations: await terminations(), movements: await movements() };
  for (const overrides of [{}, { reasonCode: "COUNTER_GUEST_CHANGED_MIND" }])
    assert.deepEqual(await cancel(overrides), {
      status: "AlreadyCancelled",
      cancelledAt: cancelled.cancelledAt,
    });
  await assert.rejects(cancel({ operationReference: next() }), {
    code: "COUNTER_CANCEL_NOT_CANCELLABLE",
  });
  assert.deepEqual({ terminations: await terminations(), movements: await movements() }, written);
  assert.equal(await reserved(), "0");
  assert.equal((await commitment()).version, 3);

  // The card machine can no longer record a payment for it: nothing is charged or written.
  await assert.rejects(command(payInput({ operationReference: next(), takenAt: null })), {
    code: "CARD_MACHINE_NOT_PAYABLE",
  });
  assert.deepEqual(await counts(), before);
  return { cancelled };
}
