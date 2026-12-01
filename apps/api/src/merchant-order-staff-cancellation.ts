import type { ConsumerTransaction } from "@bop/eventing";
import { readClosedRecord } from "@bop/identity";
import {
  createPostgresKitchenBatchCancellation,
  KitchenBatchCancellationError,
  listStoreKitchenBatchesNotPrepared,
  loadKitchenBatchPreparationDecision,
} from "@rms/kitchen";
import {
  createPostgresStaffOrderCancellationStore,
  listStoreOrderAutoAcceptanceFacts,
  parseOrderingInstant,
  parseOrderingReference,
  readStaffBatchLineSources,
  staffOrderCancellationReasonAllowed,
  staffOrderCancellationReasonCodes,
  type StaffOrderCancellationPlan,
  type StaffOrderCancellationReasonCode,
  type StaffOrderCancellationRecord,
} from "@rms/ordering";
import {
  cardMachinePaymentTakenMinor,
  createPostgresCardMachinePaymentStore,
  createPostgresPaymentCompensationRefundPositionSource,
  readPaymentRemainingRefundable,
} from "@rms/payment";
import { createMerchantStoreScope } from "./merchant-store-scope.js";
import { withMerchantTransactionAuthorization } from "./merchant-transaction-authorization.js";
import type { MerchantBffService } from "./merchant-bff.js";
import type { PersistentMerchantBffOptions } from "./persistent-merchant-bff.js";
import { createSubmissionInventoryRelease } from "./submission-inventory-release.js";
import { keepingCause, onlyRefusal } from "./merchant-failure.js";

/** DEC-ORDER-CANCELLATION-PILOT: store managers and owners hold it; front of house does not. */
export const staffOrderCancellationPermission = "ordering.order.cancel" as const;

export const staffOrderCancellationErrorCodes = [
  "ORDER_CANCELLATION_INPUT_INVALID",
  "ORDER_CANCELLATION_PERMISSION_DENIED",
  "ORDER_CANCELLATION_NOT_FOUND",
  "ORDER_CANCELLATION_VERSION_CONFLICT",
  "ORDER_CANCELLATION_PREPARATION_STARTED",
  /** WP-2423 item 8a: a pickup with nothing for the kitchen to prepare is handed over or refunded. */
  "ORDER_CANCELLATION_NOTHING_TO_PREPARE",
  "ORDER_CANCELLATION_NOT_CANCELLABLE",
  "ORDER_CANCELLATION_STOCK_NOT_RELEASABLE",
  "ORDER_CANCELLATION_UNAVAILABLE",
] as const;
export type StaffOrderCancellationErrorCode = (typeof staffOrderCancellationErrorCodes)[number];
export class StaffOrderCancellationError extends Error {
  readonly code: StaffOrderCancellationErrorCode;
  constructor(code: StaffOrderCancellationErrorCode) {
    super("staff order cancellation is unavailable");
    this.name = "StaffOrderCancellationError";
    this.code = code;
  }
}
const fail = (code: StaffOrderCancellationErrorCode): never => {
  throw new StaffOrderCancellationError(code);
};

export type StaffOrderRefundStatus = "Pending" | "Refunded";
export interface StaffOrderCancellationResult {
  readonly status: "Cancelled" | "AlreadyCancelled";
  readonly orderReference: string;
  readonly orderBatchReference: string;
  readonly cancelledAt: string;
  readonly refundStatus: StaffOrderRefundStatus;
  /** WP-2423 Q7: a payment taken on the Store's card machine is refunded on that machine by staff. */
  readonly refundMethod: "Online" | "CardMachine";
  /**
   * CardMachine: the amount staff refund (pending) or refunded on the machine. Online: Can't make it's
   * first answer says what is left of the payment that it refunds ("0" when nothing was left);
   * otherwise, and on a replay, null.
   */
  readonly refundAmountMinor: string | null;
}

/**
 * WP-2423 Q7: refund of a staff-cancelled Batch paid on the Store's card machine (whole remaining
 * payment, tip included, as for an online payment). Null when the Batch was paid online.
 */
export async function readCardMachineCancellationRefund(
  transaction: ConsumerTransaction,
  scope: { brandReference: string; storeReference: string },
  record: Pick<
    StaffOrderCancellationRecord,
    "orderReference" | "orderBatchReference" | "cancellationReference"
  > &
    Partial<Pick<StaffOrderCancellationRecord, "refundDisposition">>,
  authorize: () => Promise<boolean>,
): Promise<{
  readonly status: StaffOrderRefundStatus;
  readonly amountMinor: string;
  readonly cardMachinePaymentReference: string;
  /** Batch 73: paid in cash (at the counter or the table): it goes back from the drawer. */
  readonly inCash: boolean;
} | null> {
  const store = createPostgresCardMachinePaymentStore({
    scope,
    authorize: async (_tx, value) =>
      value.orderReference === String(record.orderReference) && (await authorize()),
  });
  const payment = await store.loadByBatch(
    transaction,
    String(record.orderReference),
    String(record.orderBatchReference),
  );
  if (payment === null) return null;
  const refunds = await store.refunds(transaction, payment.cardMachinePaymentReference);
  const own = refunds.find(
    (refund) =>
      refund.sourceKind === "StaffCancellation" &&
      refund.sourceReference === String(record.cancellationReference),
  );
  const refunded = refunds.reduce((sum, refund) => sum + refund.amountMinor, 0n);
  // DEC-TABLE-CLOSE-GUESTS-LEFT: refunded on the machine in full before the round was cancelled.
  if (record.refundDisposition === "AlreadyRefunded")
    return Object.freeze({
      status: "Refunded" as const,
      amountMinor: refunded.toString(),
      cardMachinePaymentReference: payment.cardMachinePaymentReference,
      inCash: payment.cash !== undefined,
    });
  // Nothing left on the machine payment (refunded in full item by item before an older record
  // without AlreadyRefunded): there is no 0.00 refund to make or record.
  // WP-2423 M52: a counter cash payment gives back what the drawer took (rounding included).
  const taken = cardMachinePaymentTakenMinor(payment);
  if (own === undefined && taken - refunded <= 0n)
    return Object.freeze({
      status: "Refunded" as const,
      amountMinor: refunded.toString(),
      cardMachinePaymentReference: payment.cardMachinePaymentReference,
      inCash: payment.cash !== undefined,
    });
  return Object.freeze({
    status: own === undefined ? ("Pending" as const) : ("Refunded" as const),
    amountMinor: (own?.amountMinor ?? taken - refunded).toString(),
    cardMachinePaymentReference: payment.cardMachinePaymentReference,
    inCash: payment.cash !== undefined,
  });
}

/** WP-2423 Q8: how much of a staff-cancelled batch's capture is refunded and still pending. */
export async function readStaffCancellationRefundPosition(
  transaction: ConsumerTransaction,
  scope: { brandReference: string; storeReference: string },
  record: Pick<
    StaffOrderCancellationRecord,
    "orderReference" | "paymentTransactionReference" | "paymentAttemptReference"
  >,
  authorize: () => Promise<boolean>,
): Promise<{ readonly confirmedMinor: bigint; readonly pendingMinor: bigint }> {
  const position = await createPostgresPaymentCompensationRefundPositionSource({
    scope,
    authorize: async (tx, input) =>
      tx === transaction &&
      input.orderReference === String(record.orderReference) &&
      input.paymentAttemptReference === String(record.paymentAttemptReference) &&
      (await authorize()),
  })(transaction, {
    orderReference: String(record.orderReference),
    paymentTransactionReference: String(record.paymentTransactionReference),
    paymentAttemptReference: String(record.paymentAttemptReference),
  });
  return { confirmedMinor: position.confirmedMinor, pendingMinor: position.pendingMinor };
}

/**
 * b62 (v15 b61 live, TM2 orders 67, 69 and 79): what a staff cancellation's online refund gives
 * back before Payment's compensation workload opens its case (10 to 55 s live): what is left of the
 * payment (tip included), the same figure the cancel dialog and the command said, read from
 * Payment's remaining refundable amount. Null when nothing is left to give back.
 */
export async function readStaffCancellationRefundToCome(
  transaction: ConsumerTransaction,
  scope: {
    tenantReference: string;
    brandReference: string;
    storeReference: string;
    providerAccountReference: string;
    environment: "Test" | "Live";
  },
  record: Pick<
    StaffOrderCancellationRecord,
    | "orderReference"
    | "paymentTransactionReference"
    | "paymentIntentReference"
    | "paymentAttemptReference"
  >,
  observedAt: string,
  authorize: () => Promise<boolean>,
): Promise<bigint | null> {
  const orderReference = String(record.orderReference);
  const position = await readPaymentRemainingRefundable(transaction, {
    scope,
    orderReference,
    paymentTransactionReference: String(record.paymentTransactionReference),
    paymentIntentReference: String(record.paymentIntentReference),
    paymentAttemptReference: String(record.paymentAttemptReference),
    observedAt,
    authorize: async (tx, query) =>
      tx === transaction && query.orderReference === orderReference && (await authorize()),
  });
  return position.remainingMinor > 0n ? position.remainingMinor : null;
}

/**
 * WP-2423 Q6: refund status of a staff cancellation from Payment's compensation-owned amounts for
 * its payment attempt. Refunded only once a Provider-confirmed refund fact exists and nothing is
 * still claimed; until the compensation workload opens its case, the refund is pending.
 */
export async function readStaffCancellationRefundStatus(
  transaction: ConsumerTransaction,
  scope: { brandReference: string; storeReference: string },
  record: Pick<
    StaffOrderCancellationRecord,
    "orderReference" | "paymentTransactionReference" | "paymentAttemptReference"
  > &
    Partial<Pick<StaffOrderCancellationRecord, "refundDisposition">>,
  authorize: () => Promise<boolean>,
): Promise<StaffOrderRefundStatus> {
  // DEC-TABLE-CLOSE-GUESTS-LEFT: an ordinary refund had already returned it in full.
  if (record.refundDisposition === "AlreadyRefunded") return "Refunded";
  const position = await readStaffCancellationRefundPosition(transaction, scope, record, authorize);
  return position.confirmedMinor > 0n && position.pendingMinor === 0n ? "Refunded" : "Pending";
}

/**
 * What a staff cancellation of this Batch still refunds, read under the caller's Order fence: the
 * card-machine payment less what was refunded on the machine, or Payment's remaining refundable
 * amount of the online capture (tip included). Null when the Batch was paid online and the Store's
 * Provider account is not configured here (an accepted Batch is then refunded by compensation).
 */
async function readStaffCancellationRemaining(
  tx: ConsumerTransaction,
  options: {
    resolveRefundConfiguration?: StaffOrderCancellationOptions["resolveRefundConfiguration"];
    now(): string;
  },
  selected: { tenantReference: string; brandReference: string; storeReference: string },
  plan: StaffOrderCancellationPlan,
  allowed: () => Promise<boolean>,
): Promise<{
  readonly refundMethod: "Online" | "CardMachine";
  readonly paidInCash: boolean;
  readonly paidMinor: bigint;
  readonly remainingMinor: bigint;
} | null> {
  const orderReference = String(plan.orderReference);
  // The staff member was resolved at the start of this transaction and is again before the
  // commit; these Payment reads only confirm they run in it, for this Order.
  const cardStore = createPostgresCardMachinePaymentStore({
    scope: selected,
    authorize: async (t, value) =>
      t === tx && value.orderReference === orderReference && (await allowed()),
  });
  const card = await cardStore.loadByBatch(tx, orderReference, String(plan.orderBatchReference));
  let result: {
    refundMethod: "Online" | "CardMachine";
    paidInCash: boolean;
    paidMinor: bigint;
    remainingMinor: bigint;
  } | null = null;
  if (card !== null) {
    const refunds = await cardStore.refunds(tx, card.cardMachinePaymentReference);
    result = {
      refundMethod: "CardMachine",
      // A counter cash payment: what is left goes back from the drawer in whole nickels (the
      // cash taken and every cash refund are whole nickels, so the rest is too).
      paidInCash: card.cash !== undefined,
      paidMinor: cardMachinePaymentTakenMinor(card),
      remainingMinor:
        cardMachinePaymentTakenMinor(card) -
        refunds.reduce((sum, refund) => sum + refund.amountMinor, 0n),
    };
  } else if (options.resolveRefundConfiguration !== undefined) {
    const configuration = await options.resolveRefundConfiguration(tx, selected);
    const position = await readPaymentRemainingRefundable(tx, {
      scope: {
        ...selected,
        providerAccountReference: configuration.providerAccountReference,
        environment: configuration.environment,
      },
      orderReference,
      paymentTransactionReference: String(plan.payment.paymentTransactionReference),
      paymentIntentReference: String(plan.payment.paymentIntentReference),
      paymentAttemptReference: String(plan.payment.paymentAttemptReference),
      observedAt: parseOrderingInstant(options.now()),
      authorize: async (t, query) => t === tx && query.orderReference === orderReference,
    });
    result = {
      refundMethod: "Online",
      paidInCash: false,
      paidMinor: position.capturedMinor,
      remainingMinor: position.remainingMinor,
    };
  }
  if (result !== null && result.remainingMinor < 0n) return fail("ORDER_CANCELLATION_UNAVAILABLE");
  return result === null ? null : Object.freeze(result);
}

function databaseCode(error: unknown) {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" ? code : null;
}

/**
 * "Can't make it" and the System close are for a batch the System accepted and the kitchen still has
 * to make. A round the kitchen does not prepare was served once ordered (a bottled drink, in the
 * guest's hand), so it is not theirs to give back; it stays with a manager's refund. Past that, the
 * command needs no phase of its own: any kitchen step is refused by the Kitchen cancel, a completed
 * or closed Order by the Ordering fence, whichever the queue happened to show.
 *
 * WP-2423 M10/M14 (DEC-OWNER-DEFAULTS-2026-11-06 item 2): a person's "Can't make it" is also for a
 * batch paid and not accepted yet, at any Store (accepted by hand or automatically): whoever may
 * accept may decline. It needs no automatic acceptance fact. The Ordering fence and the database
 * (2000_420) keep it to a batch with its payment wait and no acceptance or disposition, so a batch
 * the acceptance deadline or an outage hold's refund already closed is never refunded again. The
 * System close (`bySystem`) stays with automatically accepted batches.
 */
async function autoAcceptedOnlyRefusal(
  tx: ConsumerTransaction,
  selected: { tenantReference: string; brandReference: string; storeReference: string },
  plan: StaffOrderCancellationPlan,
  bySystem = false,
): Promise<StaffOrderCancellationErrorCode | null> {
  const orderReference = String(plan.orderReference);
  const orderBatchReference = String(plan.orderBatchReference);
  if (plan.previousPhase === "Submitted")
    return bySystem ? "ORDER_CANCELLATION_NOT_CANCELLABLE" : null;
  const fact = (await listStoreOrderAutoAcceptanceFacts(tx, selected, [orderReference])).get(
    orderBatchReference,
  );
  if (fact?.kind !== "Accepted") return "ORDER_CANCELLATION_NOT_CANCELLABLE";
  const served = await listStoreKitchenBatchesNotPrepared(tx, selected, [orderBatchReference]);
  return served.has(orderBatchReference) ? "ORDER_CANCELLATION_NOT_CANCELLABLE" : null;
}

/**
 * One cancellation, under the caller's authorization: Ordering fence and eligibility, what is left to
 * refund, every Kitchen item still unstarted, the append-only record, and the reserved stock
 * released, all or nothing. The Payment compensation workload refunds from the record.
 */
export async function cancelPaidBatch(
  tx: ConsumerTransaction,
  input: {
    options: {
      resolveRefundConfiguration?: StaffOrderCancellationOptions["resolveRefundConfiguration"];
      now(): string;
      nextReference(): string;
    };
    selected: { tenantReference: string; brandReference: string; storeReference: string };
    ordering: ReturnType<typeof createPostgresStaffOrderCancellationStore>;
    owned(
      t: ConsumerTransaction,
      identity: { orderReference: string; orderBatchReference: string; actorReference: string },
    ): Promise<boolean>;
    allowed(): Promise<boolean>;
    orderReference: string;
    orderBatchReference: string;
    expectedOrderVersion: number;
    operationReference: string;
    actorReference: string;
    reasonCode: StaffOrderCancellationReasonCode;
    /** DEC-PAID-ORDER-AUTO-ACCEPT: "Can't make it" records the permission it used. */
    permissionCode?: "ordering.order.accept";
    /** Only a batch the System accepted ("Can't make it", the System close). */
    autoAcceptedOnly?: boolean;
    /** What is left of the payment this cancellation gives back, read under the Order's fence. */
    onRefundDecided?: (remainingMinor: bigint) => void;
    /** The System closed it: the actor is the reserved System actor and the audit says System. */
    bySystem?: boolean;
  },
): Promise<StaffOrderCancellationRecord> {
  const {
    options,
    selected,
    ordering,
    owned,
    allowed,
    orderReference,
    orderBatchReference,
    expectedOrderVersion,
    operationReference,
    actorReference,
    reasonCode,
  } = input;
  const prepared = await ordering.prepare(tx, {
    orderReference,
    orderBatchReference,
    expectedOrderVersion,
    actorReference,
  });
  if (prepared.status === "NotEligible")
    return fail(
      prepared.reason === "NotFound"
        ? "ORDER_CANCELLATION_NOT_FOUND"
        : prepared.reason === "VersionConflict"
          ? "ORDER_CANCELLATION_VERSION_CONFLICT"
          : "ORDER_CANCELLATION_NOT_CANCELLABLE",
    );
  const plan = prepared.plan;
  // WP-2423 (v15 2026-10-18): "Guests left" is a table's reason. A pickup customer who
  // never came is closed as not collected after the pickup hold, not cancelled.
  if (!staffOrderCancellationReasonAllowed(plan.orderType, reasonCode))
    return fail("ORDER_CANCELLATION_INPUT_INVALID");
  // DEC-TABLE-CLOSE-GUESTS-LEFT: a round whose payment ordinary refunds already returned in full
  // (never accepted, or accepted and refunded item by item) owes nothing more; otherwise
  // Payment refunds what is left (all of it, tip included).
  const position = await readStaffCancellationRemaining(tx, options, selected, plan, allowed);
  if (position === null && plan.previousPhase === "Submitted")
    return fail("ORDER_CANCELLATION_NOT_CANCELLABLE");
  const refundDisposition: "Refund" | "AlreadyRefunded" =
    position?.remainingMinor === 0n ? "AlreadyRefunded" : "Refund";
  if (position !== null) input.onRefundDecided?.(position.remainingMinor);
  if (input.autoAcceptedOnly === true) {
    const refusal = await autoAcceptedOnlyRefusal(tx, selected, plan, input.bySystem === true);
    if (refusal !== null) return fail(refusal);
  }
  const cancellationReference = String(parseOrderingReference(options.nextReference()));
  const cancelledAt = parseOrderingInstant(options.now());
  // Kitchen after the Ordering fence (foreign owner fences first): every item still unstarted.
  const kitchen = await createPostgresKitchenBatchCancellation({
    ...selected,
    authorize: owned,
  }).cancel(tx, {
    orderReference,
    orderBatchReference,
    operationReference,
    orderCancellationReference: cancellationReference,
    actorReference,
    cancelledAt,
    auditReference: options.nextReference(),
    eventReference: options.nextReference(),
    nextReference: options.nextReference,
    ...(input.bySystem === true ? { bySystem: true } : {}),
  });
  if (kitchen.status === "AlreadyCancelled") return fail("ORDER_CANCELLATION_UNAVAILABLE");
  // WP-2423 item 8a: a pickup round with nothing for the kitchen to prepare (a bottle, a bag) was
  // ready for collection the moment it reached the kitchen, so staff never take it off "before
  // preparation": they hand it over or refund it, as for a served dish.
  if (
    input.bySystem !== true &&
    kitchen.status === "NoKitchenWork" &&
    plan.orderType === "Pickup" &&
    (await loadKitchenBatchPreparationDecision(tx as never, selected, orderBatchReference))
      ?.allNotPrepared === true
  )
    return fail("ORDER_CANCELLATION_NOTHING_TO_PREPARE");
  const created = await ordering.commit(tx, {
    plan,
    cancellationReference,
    operationReference,
    actorReference,
    reasonCode,
    kitchenEvidenceDigest: kitchen.evidenceDigest,
    auditReference: options.nextReference(),
    terminationAuditReference: options.nextReference(),
    cancelledAt,
    refundDisposition,
    ...(input.permissionCode === undefined ? {} : { permissionCode: input.permissionCode }),
    ...(input.bySystem === true ? { bySystem: true } : {}),
  });
  const record = created.record;
  // Stock reserved at submission returns in the same transaction, or nothing is cancelled.
  // The ledger movement names the cancelling staff member; the release audit is System-owned.
  const releaser = createSubmissionInventoryRelease({
    scope: selected,
    systemActorReference: actorReference,
    reasonCode: "STAFF_CANCELLED_BEFORE_PREPARATION",
    now: options.now,
  });
  const request = {
    source: {
      kind: "StaffOrderCancellationInventory/v1",
      reference: String(record.cancellationReference),
      submissionReference: String(record.submissionReference),
      orderReference: String(record.orderReference),
      occurredAt: String(record.cancelledAt),
    },
    releasedAt: String(record.cancelledAt),
    authorize: allowed,
  };
  // WP-2423 Q6 step 2a: once lines of this Batch were cancelled (and their stock released),
  // the remaining lines are released line by line.
  const lines = await readStaffBatchLineSources(tx, selected, orderReference, orderBatchReference);
  const inventory = lines.some((line) => line.itemCancelled)
    ? await releaser.releaseLines(tx, {
        ...request,
        cartLineReferences: lines
          .filter((line) => !line.itemCancelled)
          .map((line) => String(line.sourceCartLineReference)),
      })
    : await releaser.release(tx, request);
  if (inventory.status === "NotReleasable") return fail("ORDER_CANCELLATION_STOCK_NOT_RELEASABLE");
  return record;
}

/**
 * WP-2423 Q6 (DEC-ORDER-CANCELLATION-PILOT, implementation decision 2): staff cancel a paid,
 * accepted Order (pickup) or batch (dine-in) before the kitchen starts it. One transaction:
 * permission and reason → Ordering fence, order version and Confirmed payment → Kitchen row locks,
 * every work item still not started → Kitchen items Cancelled → Ordering append-only staff
 * cancellation (termination for pickup, batch revision for dine-in) with audit → the submission's
 * reserved stock released (all or nothing). The Ordering record is the durable compensation source:
 * the Payment compensation workload opens the case and refunds the whole remaining capture,
 * including tip, outside this transaction (lease, retrieve before refund, unknown → query only).
 * The browser sends intent only; staff identity, time and eligibility are server-owned. A retry with
 * the same operation reference returns the original outcome without writing.
 */
export function createMerchantOrderStaffCancellation(options: {
  persistence: PersistentMerchantBffOptions;
  authentication: Pick<MerchantBffService, "authorize">;
  installContext(
    transaction: ConsumerTransaction,
    scope: { tenantReference: string; brandReference: string; storeReference: string },
  ): Promise<void>;
  nextReference(): string;
  /**
   * WP-2423 DEC-PAID-ORDER-AUTO-ACCEPT: "Can't make it · refund". Whoever can accept may give back an
   * automatically accepted batch the kitchen has not marked started: what is left of its payment, to
   * the card that paid; the general cancellation stays with managers. Not behind the PIN step-up: the
   * money only goes back to the card it came from, and it is attributed and listed for the manager.
   */
  autoAcceptedOnly?: boolean;
  /**
   * DEC-TABLE-CLOSE-GUESTS-LEFT: the Store's Provider account, to read what is left to refund of a
   * round paid online. Without it a never-accepted round is not cancellable here, and an accepted
   * one is always refunded by compensation.
   */
  resolveRefundConfiguration?(
    transaction: ConsumerTransaction,
    scope: { tenantReference: string; brandReference: string; storeReference: string },
  ): Promise<{ providerAccountReference: string; environment: "Test" | "Live" }>;
}) {
  const resolveScope = createMerchantStoreScope(options.persistence);
  return async (input: {
    sessionCookie: unknown;
    csrf: unknown;
    command: unknown;
  }): Promise<StaffOrderCancellationResult> => {
    const session = await options.authentication.authorize(input);
    let intent: Readonly<Record<string, unknown>>;
    let orderReference: string, orderBatchReference: string, operationReference: string;
    try {
      intent = readClosedRecord(input.command, [
        "orderReference",
        "orderBatchReference",
        "expectedOrderVersion",
        "operationReference",
        "reasonCode",
      ]);
      orderReference = String(parseOrderingReference(intent.orderReference));
      orderBatchReference = String(parseOrderingReference(intent.orderBatchReference));
      operationReference = String(parseOrderingReference(intent.operationReference));
    } catch {
      return fail("ORDER_CANCELLATION_INPUT_INVALID");
    }
    const expectedOrderVersion = intent.expectedOrderVersion;
    if (
      typeof expectedOrderVersion !== "number" ||
      !Number.isSafeInteger(expectedOrderVersion) ||
      expectedOrderVersion < 1 ||
      expectedOrderVersion > 2147483646 ||
      typeof intent.reasonCode !== "string" ||
      !(staffOrderCancellationReasonCodes as readonly string[]).includes(intent.reasonCode)
    )
      return fail("ORDER_CANCELLATION_INPUT_INVALID");
    const reasonCode = intent.reasonCode as StaffOrderCancellationReasonCode;
    try {
      // WP-2423: one authorized run. The staff member and `ordering.order.cancel` are resolved
      // in full once at the start and once more before the commit (inside this transaction: a
      // permission withdrawn or Session ended meanwhile cancels nothing). The Ordering, Kitchen,
      // Payment and Inventory owner checks in between, which run while the Order fence, Kitchen
      // rows and stock reservations are locked, take the run's no-query guard.
      return await options.persistence.transactions.run((transaction) =>
        withMerchantTransactionAuthorization(
          {
            transaction,
            resolve: async () => {
              const current = await resolveScope(
                transaction,
                input.sessionCookie,
                options.autoAcceptedOnly === true
                  ? "order.accept"
                  : staffOrderCancellationPermission,
                session.sessionReference,
              ).catch(onlyRefusal(() => fail("ORDER_CANCELLATION_PERMISSION_DENIED")));
              if ((await current.allowed()) !== true)
                return fail("ORDER_CANCELLATION_PERMISSION_DENIED");
              return current;
            },
            recheck: async (current) => (await current.allowed()) === true,
            denied: () => fail("ORDER_CANCELLATION_PERMISSION_DENIED"),
          },
          async (authority) => {
            const scope = authority.scope;
            const allowed = () => authority.guard();
            const tx = transaction as unknown as ConsumerTransaction;
            const selected = {
              tenantReference: String(scope.selected.tenantReference),
              brandReference: String(scope.context.brand.brandReference),
              storeReference: String(scope.store.storeReference),
            };
            const actorReference = String(scope.actorReference);
            await options.installContext(tx, selected);
            const owned = async (
              t: ConsumerTransaction,
              identity: {
                orderReference: string;
                orderBatchReference: string;
                actorReference: string;
              },
            ) =>
              t === tx &&
              identity.orderReference === orderReference &&
              identity.orderBatchReference === orderBatchReference &&
              identity.actorReference === actorReference &&
              (await allowed());
            const ordering = createPostgresStaffOrderCancellationStore({
              brandReference: selected.brandReference,
              storeReference: selected.storeReference,
              authorize: owned,
            });
            // What this cancellation gives back online, decided before the commit (the refund
            // itself follows); a replay does not know it here.
            let decidedMinor: bigint | null = null;
            const replied = async (
              status: "Cancelled" | "AlreadyCancelled",
              record: StaffOrderCancellationRecord,
            ) => {
              const card = await readCardMachineCancellationRefund(tx, selected, record, allowed);
              const refundStatus =
                card !== null
                  ? card.status
                  : status === "Cancelled" && record.refundDisposition !== "AlreadyRefunded"
                    ? ("Pending" as const)
                    : await readStaffCancellationRefundStatus(tx, selected, record, allowed);
              return Object.freeze({
                status,
                orderReference,
                orderBatchReference,
                cancelledAt: String(record.cancelledAt),
                refundStatus,
                refundMethod: card === null ? ("Online" as const) : ("CardMachine" as const),
                refundAmountMinor:
                  card?.amountMinor ??
                  (status === "Cancelled" && decidedMinor !== null
                    ? decidedMinor.toString()
                    : null),
              });
            };
            // Replay of the same staff command: the original outcome, nothing written.
            const prior = await ordering.loadByOperation(tx, operationReference);
            if (prior !== null) {
              if (
                String(prior.orderReference) !== orderReference ||
                String(prior.orderBatchReference) !== orderBatchReference ||
                prior.reasonCode !== reasonCode ||
                String(prior.actorReference) !== actorReference ||
                prior.expectedOrderVersion !== expectedOrderVersion
              )
                return fail("ORDER_CANCELLATION_NOT_CANCELLABLE");
              return replied("AlreadyCancelled", prior);
            }
            const record = await cancelPaidBatch(tx, {
              options: { ...options, now: options.persistence.now },
              selected,
              ordering,
              owned,
              allowed,
              orderReference,
              orderBatchReference,
              expectedOrderVersion,
              operationReference,
              actorReference,
              reasonCode,
              ...(options.autoAcceptedOnly === true
                ? { permissionCode: "ordering.order.accept" as const, autoAcceptedOnly: true }
                : {}),
              // Can't make it tells staff what goes back (they repeat it to the guest).
              ...(options.autoAcceptedOnly === true
                ? {
                    onRefundDecided: (remainingMinor: bigint) => {
                      decidedMinor = remainingMinor;
                    },
                  }
                : {}),
            });
            return replied("Cancelled", record);
          },
        ),
      );
    } catch (error) {
      if (error instanceof StaffOrderCancellationError) throw error;
      if (error instanceof KitchenBatchCancellationError && error.code === "KITCHEN_WORK_STARTED")
        return fail("ORDER_CANCELLATION_PREPARATION_STARTED");
      // A concurrent kitchen start or order change: the staff member refreshes and decides again.
      const code = databaseCode(error);
      if (code === "40P01" || code === "40001" || code === "55P03")
        return fail("ORDER_CANCELLATION_VERSION_CONFLICT");
      if (code === "STORE_SERVICE_PERMISSION_DENIED")
        return fail("ORDER_CANCELLATION_PERMISSION_DENIED");
      return keepingCause(() => fail("ORDER_CANCELLATION_UNAVAILABLE"))(error);
    }
  };
}

export type StaffOrderCancellationOptions = Parameters<
  typeof createMerchantOrderStaffCancellation
>[0];

export interface StaffOrderCancellationPreview {
  readonly orderReference: string;
  readonly orderBatchReference: string;
  readonly refundMethod: "Online" | "CardMachine";
  /**
   * v15 batch 8: a counter order paid in cash goes back in cash from the drawer (whole nickels),
   * never on the card machine; the cancel dialog says so.
   */
  readonly paidInCash: boolean;
  /** What the customer paid for this order (pickup) or round (dine-in), tip included. */
  readonly paidMinor: string;
  /** What the cancellation refunds now: the payment less every refund already made or on its way. */
  readonly refundMinor: string;
  readonly currencyCode: "CAD";
}

/**
 * WP-2423 (v15 2026-10-18): what cancelling this order (pickup) or round (dine-in) would refund,
 * read the same way the cancellation decides it, so the dialog says "refunded in full", "the
 * remaining $X" or "nothing more is refunded" truthfully. Read-only: it writes nothing, and the
 * cancellation still decides the refund again under its own fence when staff confirm.
 */
export function createMerchantOrderStaffCancellationPreview(
  options: StaffOrderCancellationOptions,
) {
  const resolveScope = createMerchantStoreScope(options.persistence);
  return async (input: {
    sessionCookie: unknown;
    csrf: unknown;
    command: unknown;
  }): Promise<StaffOrderCancellationPreview> => {
    const session = await options.authentication.authorize(input);
    let orderReference: string, orderBatchReference: string;
    let intent: Readonly<Record<string, unknown>>;
    try {
      intent = readClosedRecord(input.command, [
        "orderReference",
        "orderBatchReference",
        "expectedOrderVersion",
      ]);
      orderReference = String(parseOrderingReference(intent.orderReference));
      orderBatchReference = String(parseOrderingReference(intent.orderBatchReference));
    } catch {
      return fail("ORDER_CANCELLATION_INPUT_INVALID");
    }
    const expectedOrderVersion = intent.expectedOrderVersion;
    if (
      typeof expectedOrderVersion !== "number" ||
      !Number.isSafeInteger(expectedOrderVersion) ||
      expectedOrderVersion < 1 ||
      expectedOrderVersion > 2147483646
    )
      return fail("ORDER_CANCELLATION_INPUT_INVALID");
    try {
      return await options.persistence.transactions.run((transaction) =>
        withMerchantTransactionAuthorization(
          {
            transaction,
            resolve: async () => {
              const current = await resolveScope(
                transaction,
                input.sessionCookie,
                options.autoAcceptedOnly === true
                  ? "order.accept"
                  : staffOrderCancellationPermission,
                session.sessionReference,
              ).catch(onlyRefusal(() => fail("ORDER_CANCELLATION_PERMISSION_DENIED")));
              if ((await current.allowed()) !== true)
                return fail("ORDER_CANCELLATION_PERMISSION_DENIED");
              return current;
            },
            recheck: async (current) => (await current.allowed()) === true,
            denied: () => fail("ORDER_CANCELLATION_PERMISSION_DENIED"),
          },
          async (authority) => {
            const scope = authority.scope;
            const allowed = () => authority.guard();
            const tx = transaction as unknown as ConsumerTransaction;
            const selected = {
              tenantReference: String(scope.selected.tenantReference),
              brandReference: String(scope.context.brand.brandReference),
              storeReference: String(scope.store.storeReference),
            };
            const actorReference = String(scope.actorReference);
            await options.installContext(tx, selected);
            const prepared = await createPostgresStaffOrderCancellationStore({
              brandReference: selected.brandReference,
              storeReference: selected.storeReference,
              authorize: async (t, identity) =>
                t === tx &&
                identity.orderReference === orderReference &&
                identity.orderBatchReference === orderBatchReference &&
                identity.actorReference === actorReference &&
                (await allowed()),
            }).prepare(tx, {
              orderReference,
              orderBatchReference,
              expectedOrderVersion,
              actorReference,
            });
            if (prepared.status === "NotEligible")
              return fail(
                prepared.reason === "NotFound"
                  ? "ORDER_CANCELLATION_NOT_FOUND"
                  : prepared.reason === "VersionConflict"
                    ? "ORDER_CANCELLATION_VERSION_CONFLICT"
                    : "ORDER_CANCELLATION_NOT_CANCELLABLE",
              );
            if (options.autoAcceptedOnly === true) {
              const refusal = await autoAcceptedOnlyRefusal(tx, selected, prepared.plan);
              if (refusal !== null) return fail(refusal);
            }
            const position = await readStaffCancellationRemaining(
              tx,
              { ...options, now: options.persistence.now },
              selected,
              prepared.plan,
              allowed,
            );
            if (position === null) return fail("ORDER_CANCELLATION_UNAVAILABLE");
            return Object.freeze({
              orderReference,
              orderBatchReference,
              refundMethod: position.refundMethod,
              paidInCash: position.paidInCash,
              paidMinor: position.paidMinor.toString(),
              refundMinor: position.remainingMinor.toString(),
              currencyCode: "CAD" as const,
            });
          },
        ),
      );
    } catch (error) {
      if (error instanceof StaffOrderCancellationError) throw error;
      const code = databaseCode(error);
      if (code === "40P01" || code === "40001" || code === "55P03")
        return fail("ORDER_CANCELLATION_VERSION_CONFLICT");
      if (code === "STORE_SERVICE_PERMISSION_DENIED")
        return fail("ORDER_CANCELLATION_PERMISSION_DENIED");
      return keepingCause(() => fail("ORDER_CANCELLATION_UNAVAILABLE"))(error);
    }
  };
}
