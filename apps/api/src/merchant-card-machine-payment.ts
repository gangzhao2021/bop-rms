import { canonicalizeRfc8785, sha256Hex } from "@bop/audit";
import type { ConsumerTransaction } from "@bop/eventing";
import { readClosedRecord } from "@bop/identity";
import { createHash } from "node:crypto";
import { createPostgresDiningTableStore, parseDiningReference } from "@rms/dining";
import {
  createPostgresCounterOrderEntryStore,
  createPostgresStaffDiningRoundEntryStore,
  listStoreOrderNumbers,
  loadDiningRoundPaymentIdentity,
  parseOrderingReference,
  type OrderPaymentPreparationEvidence,
} from "@rms/ordering";
import {
  cardMachineBackEntryWindowMs,
  cardMachinePaymentIntentView,
  CardMachinePaymentError,
  createPostgresCardMachinePaymentStore,
  findLatestPaymentTipSelection,
  parseCardMachinePaymentRecord,
  parseCardMachineSlipConfirmation,
  parseCardMachineSlipReference,
  parsePaymentDigest,
  planCounterCashTender,
  cardMachinePaymentTakenMinor,
  parsePaymentInstant,
  roundCashTotal,
  paperSlipDifferenceReasons,
  planPaperSlipDifference,
  type CardMachinePaymentRecord,
  type PaperSlipDifference,
  type PaperSlipDifferenceReason,
  type CardMachineSlipConfirmation,
  type PaymentIntentClaimAdmission,
} from "@rms/payment";
import { readStoreFirstConfigurationGoverningFrom } from "@rms/store";
import { createMerchantStoreScope } from "./merchant-store-scope.js";
import { withMerchantTransactionAuthorization } from "./merchant-transaction-authorization.js";
import type { MerchantBffService } from "./merchant-bff.js";
import type { PersistentMerchantBffOptions } from "./persistent-merchant-bff.js";
import { readCounterPaymentPreparation } from "./counter-payment-preparation.js";
import { readStaffDiningRoundPaymentPreparation } from "./staff-dining-round-payment-preparation.js";
import { counterOrderPermission } from "./merchant-counter-order.js";
import { keepingCause, onlyRefusal } from "./merchant-failure.js";
import type { OpenPaymentAttemptResolution } from "./open-payment-attempt-resolution.js";

export const cardMachinePaymentCommandErrorCodes = [
  "CARD_MACHINE_INPUT_INVALID",
  "CARD_MACHINE_PERMISSION_DENIED",
  "CARD_MACHINE_NOT_FOUND",
  "CARD_MACHINE_NOT_PAYABLE",
  "CARD_MACHINE_AMOUNT_CHANGED",
  "CARD_MACHINE_PAYMENT_WINDOW_CLOSED",
  "CARD_MACHINE_ALREADY_PAID",
  "CARD_MACHINE_IDEMPOTENCY_CONFLICT",
  /**
   * WP-2423 M160: a paid-at time entered after an outage that is before the Store started using
   * the system (its first configuration governed). Nothing was recorded; the slip time is checked.
   */
  "CARD_MACHINE_TAKEN_BEFORE_RECORDS",
  /**
   * WP-2423 M52: the cash handed over is less than the cash total (rounded to 5 cents). Nothing
   * was recorded.
   */
  "CARD_MACHINE_CASH_TENDER_SHORT",
  /**
   * DEC-PAPER-SEND-IDEMPOTENT (b11): the paper slip is already recorded with another paper order
   * or round of the Store (named by its order number when known). Nothing was recorded.
   */
  "CARD_MACHINE_SLIP_ALREADY_RECORDED",
  /**
   * WP-2423 batch 70 (DEC-UNPAID-ROUND-STAFF-PAYMENT): the guest paid this round on their phone
   * (the card provider took it). Nothing was recorded; a card-machine charge for it is reversed on
   * the machine.
   */
  "CARD_MACHINE_PAID_ONLINE",
  /**
   * WP-2423 batch 70: the guest's phone payment for this round may still take money (the card
   * provider has not answered, or the guest is confirming it). Nothing was recorded.
   */
  "CARD_MACHINE_PHONE_PAYMENT_OPEN",
  /**
   * WP-2423 batch 70 (DEC-PAPER-SLIP-AMOUNT): the paper slip took another amount than the order
   * (the order's amount in `totalMinor`) and staff did not say why. Nothing was recorded.
   */
  "CARD_MACHINE_SLIP_AMOUNT_DIFFERS",
  /**
   * WP-2423 batch 70: the slip differs from the order by more than 5 dollars; a manager records it
   * (`payment.refund.approve`). Nothing was recorded; the order's amount is in `totalMinor`.
   */
  "CARD_MACHINE_SLIP_DIFFERENCE_NEEDS_MANAGER",
  "CARD_MACHINE_UNAVAILABLE",
] as const;
export type CardMachinePaymentCommandErrorCode =
  (typeof cardMachinePaymentCommandErrorCodes)[number];
export class CardMachinePaymentCommandError extends Error {
  readonly code: CardMachinePaymentCommandErrorCode;
  /** For CARD_MACHINE_AMOUNT_CHANGED: the amount to charge now. */
  readonly totalMinor: string | null;
  /** For CARD_MACHINE_SLIP_ALREADY_RECORDED: the Store's number of the order holding the slip. */
  slipOrderNumber: string | null = null;
  /** For CARD_MACHINE_PHONE_PAYMENT_OPEN: the round's payment operation (asked of the provider). */
  paymentOperationReference: string | null = null;
  constructor(code: CardMachinePaymentCommandErrorCode, totalMinor: string | null = null) {
    super("card machine payment is unavailable");
    this.name = "CardMachinePaymentCommandError";
    this.code = code;
    this.totalMinor = totalMinor;
  }
}
const fail = (
  code: CardMachinePaymentCommandErrorCode,
  totalMinor: string | null = null,
): never => {
  throw new CardMachinePaymentCommandError(code, totalMinor);
};

export interface CardMachinePaymentResult {
  readonly status: "Recorded" | "AlreadyRecorded";
  readonly orderReference: string;
  readonly orderBatchReference: string;
  readonly amountMinor: string;
  readonly recordingReason: CardMachinePaymentRecord["recordingReason"];
  readonly takenAt: string;
  readonly recordedAt: string;
  /**
   * WP-2423 M52: a counter order paid in cash — the cash total (rounded to 5 cents), what the
   * guest handed over and the change to give back. Null for the card machine.
   */
  readonly cash?: {
    readonly cashTotalMinor: string;
    readonly roundingMinor: string;
    readonly tenderedMinor: string;
    readonly changeMinor: string;
  } | null;
  /**
   * WP-2423 batch 70 (DEC-PAPER-SLIP-AMOUNT): a paper payment whose slip took another amount: what
   * the slip took, the difference against the order (signed) and why. Null otherwise.
   */
  readonly slipDifference?: {
    readonly slipTakenMinor: string;
    readonly differenceMinor: string;
    readonly reason: PaperSlipDifferenceReason;
    readonly approval: PaperSlipDifference["approval"];
  } | null;
}

/** WP-2423 batch 70: who may record a paper slip difference above the staff limit. */
export const paperSlipDifferenceManagerPermission = "payment.refund.approve" as const;

export function parseCardMachinePaymentCommand(value: unknown) {
  try {
    // WP-2423 M52: a cash payment at the counter also says what the guest handed over.
    const inCash =
      value !== null &&
      typeof value === "object" &&
      Object.prototype.hasOwnProperty.call(value, "tenderedMinor");
    // DEC-PAPER-SEND-IDEMPOTENT (b11 review): staff confirmed a paper slip already recorded with
    // another order (sent only then).
    const confirmed =
      value !== null &&
      typeof value === "object" &&
      Object.prototype.hasOwnProperty.call(value, "slipConfirmation");
    // WP-2423 batch 70 (DEC-PAPER-SLIP-AMOUNT): a paper payment may say what its slip took, and why
    // that differs from the order (null until staff know it differs).
    const slipAmount =
      value !== null &&
      typeof value === "object" &&
      Object.prototype.hasOwnProperty.call(value, "slipAmountMinor");
    const raw = readClosedRecord(value, [
      ...(slipAmount ? ["slipAmountMinor", "slipDifferenceReason"] : []),
      "operationReference",
      "orderReference",
      "orderBatchReference",
      "expectedTotalMinor",
      "slipReference",
      "takenAt",
      ...(inCash ? ["tenderedMinor"] : []),
      ...(confirmed ? ["slipConfirmation"] : []),
    ]);
    const slipConfirmation = confirmed
      ? parseCardMachineSlipConfirmation(raw.slipConfirmation)
      : null;
    if (
      confirmed &&
      (slipConfirmation === null || raw.takenAt === null || raw.slipReference === null || inCash)
    )
      return fail("CARD_MACHINE_INPUT_INVALID");
    if (
      typeof raw.expectedTotalMinor !== "string" ||
      !/^[1-9][0-9]{0,15}$/u.test(raw.expectedTotalMinor)
    )
      return fail("CARD_MACHINE_INPUT_INVALID");
    if (
      slipAmount &&
      (typeof raw.slipAmountMinor !== "string" ||
        !/^[1-9][0-9]{0,8}$/u.test(raw.slipAmountMinor) ||
        raw.takenAt === null ||
        (raw.slipDifferenceReason !== null &&
          !(paperSlipDifferenceReasons as readonly unknown[]).includes(raw.slipDifferenceReason)))
    )
      return fail("CARD_MACHINE_INPUT_INVALID");
    const tendered = inCash ? raw.tenderedMinor : null;
    if (
      tendered !== null &&
      (typeof tendered !== "string" ||
        !/^[1-9][0-9]{0,15}$/u.test(tendered) ||
        raw.slipReference !== null)
    )
      return fail("CARD_MACHINE_INPUT_INVALID");
    return Object.freeze({
      operationReference: String(parseOrderingReference(raw.operationReference)),
      orderReference: String(parseOrderingReference(raw.orderReference)),
      orderBatchReference: String(parseOrderingReference(raw.orderBatchReference)),
      expectedTotalMinor: raw.expectedTotalMinor,
      slipReference:
        raw.slipReference === null ? null : parseCardMachineSlipReference(raw.slipReference),
      /** A back-entered paper order: when it was actually paid. Null at the counter. */
      takenAt: raw.takenAt === null ? null : String(parsePaymentInstant(raw.takenAt)),
      /** WP-2423 M52: cash handed over (exact cents); null when paid on the card machine. */
      tenderedMinor: tendered as string | null,
      /**
       * b11 review: a paper slip already recorded with another order, confirmed by staff (never part
       * of the payment's identity: a refused try recorded nothing).
       */
      slipConfirmation,
      /** WP-2423 batch 70: what the paper slip took and why it differs; null when not said. */
      slip: slipAmount
        ? Object.freeze({
            takenMinor: raw.slipAmountMinor as string,
            reason: raw.slipDifferenceReason as PaperSlipDifferenceReason | null,
          })
        : null,
    });
  } catch (error) {
    if (error instanceof CardMachinePaymentCommandError) throw error;
    return fail("CARD_MACHINE_INPUT_INVALID");
  }
}

/**
 * WP-2423 batch 70: the database refused a card-machine record because the round's phone payment
 * may still take money (2001_004 names the constraint `card_machine_payment_online_exclusive`),
 * through however many wrappers carry the database's answer (its diagnostic keeps only the state
 * and constraint).
 */
export function isOnlinePaymentRefusal(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 8 && current !== null && typeof current === "object"; depth += 1) {
    const value = current as {
      code?: unknown;
      constraint?: unknown;
      diagnostic?: { sqlState?: unknown; constraint?: unknown } | null;
      cause?: unknown;
    };
    if (
      (value.code === "23514" && value.constraint === "card_machine_payment_online_exclusive") ||
      (value.diagnostic?.sqlState === "23514" &&
        value.diagnostic.constraint === "card_machine_payment_online_exclusive")
    )
      return true;
    current = value.cause;
  }
  return false;
}

/** The answer's view of a recorded paper slip difference. */
function slipDifferenceView(difference: PaperSlipDifference | null) {
  return difference === null
    ? null
    : Object.freeze({
        slipTakenMinor: difference.slipTakenMinor.toString(),
        differenceMinor: difference.differenceMinor.toString(),
        reason: difference.reason,
        approval: difference.approval,
      });
}

export type StaffCardMachineOrderKind = "CounterPickup" | "DiningInitial" | "DiningAdditional";

/**
 * The staff entry behind an order batch and its current payment preparation: a counter pickup
 * order (DEC-COUNTER-PAYMENT-RECORD) or a dine-in round staff entered (DEC-STAFF-DINE-IN-ROUND).
 * Null when no staff member entered this batch.
 */
/**
 * b12 (DEC-PAPER-SLIP-SAME-TABLE): the dining session seated at a table now, read under the caller's
 * Store authority; null for a free table or a reference that is not a table of this Store (a
 * malformed one included, which then names no seating). A failed read is an outage.
 */
async function currentSeating(
  tx: ConsumerTransaction,
  resolved: {
    readonly selected: { readonly tenantReference: unknown };
    readonly context: { readonly brand: { readonly brandReference: unknown } };
    readonly store: { readonly storeReference: unknown };
  },
  tableReference: string,
): Promise<string | null> {
  let table: ReturnType<typeof parseDiningReference>;
  try {
    table = parseDiningReference(tableReference);
  } catch {
    return null;
  }
  const found = await createPostgresDiningTableStore(
    { run: (work) => work(tx as never) },
    {
      tenantReference: String(resolved.selected.tenantReference),
      brandReference: String(resolved.context.brand.brandReference),
      storeReference: String(resolved.store.storeReference),
    },
    {
      hashIntent: (value: string) => "sha256:" + createHash("sha256").update(value).digest("hex"),
      equals: (a, b) => a === b,
    },
  ).loadTable(table);
  const session = found?.activeDiningSessionReference ?? null;
  return session === null ? null : String(session);
}

/**
 * DEC-PAPER-SEND-IDEMPOTENT (b11): refuses a paper slip already recorded with another order of the
 * Store, naming that order, so the same slip never reaches the day's takings twice by mistake.
 * Another round of the same order (`exceptOrder`, or `sameOrder` when the order is not known yet)
 * may carry it, and staff may confirm that it also paid this order or is another slip with the
 * same reference (`confirmed`). A held payment with this send's own payment operation on another
 * order is always refused: it can only be recorded on the order it was sent with.
 */
async function refuseHeldPaperSlip(
  tx: ConsumerTransaction,
  scope: { brandReference: string; storeReference: string },
  payments: Pick<ReturnType<typeof createPostgresCardMachinePaymentStore>, "findPaperSlip">,
  slipReference: string,
  takenAt: string,
  options: {
    readonly exceptOrder: string | null;
    readonly confirmed: CardMachineSlipConfirmation | null;
    readonly paymentOperationReference?: string;
    readonly sameOrder?: (orderReference: string) => Promise<boolean>;
  },
): Promise<void> {
  const held = await payments.findPaperSlip(
    tx as never,
    slipReference,
    takenAt,
    options.exceptOrder,
  );
  if (held === null) return;
  const ownOperation =
    options.paymentOperationReference !== undefined &&
    held.operationReference === options.paymentOperationReference;
  if (!ownOperation) {
    if (options.confirmed !== null) return;
    if (options.sameOrder !== undefined && (await options.sameOrder(held.orderReference))) return;
  }
  const numbers = await listStoreOrderNumbers(tx, scope, [held.orderReference]);
  const refused = new CardMachinePaymentCommandError("CARD_MACHINE_SLIP_ALREADY_RECORDED");
  refused.slipOrderNumber = numbers.get(held.orderReference) ?? null;
  throw refused;
}

async function resolveStaffEntry(
  tx: ConsumerTransaction,
  scope: { tenantReference: string; brandReference: string; storeReference: string },
  allowed: () => Promise<boolean>,
  command: { orderReference: string; orderBatchReference: string },
  options: { now(): string; nextReference(): string },
) {
  const owners = {
    brandReference: scope.brandReference,
    storeReference: scope.storeReference,
    authorize: allowed,
  };
  const counter = createPostgresCounterOrderEntryStore(owners);
  const entry = (await counter.listByOrders(tx, [command.orderReference])).get(
    command.orderReference,
  );
  if (entry !== undefined) {
    const order = await counter.loadOrder(tx, String(entry.cartReference));
    if (
      order === null ||
      String(order.orderReference) !== command.orderReference ||
      String(order.orderBatchReference) !== command.orderBatchReference
    )
      return null;
    const current = await readCounterPaymentPreparation(
      tx,
      {
        scope,
        now: options.now,
        nextPreparationReference: options.nextReference,
        authorize: allowed,
      },
      {
        submissionReference: String(order.submissionReference),
        guestSessionReference: String(entry.guestSessionReference),
        tipSelectionReference: String(entry.tipSelectionReference),
      },
    );
    return {
      kind: "CounterPickup" as const,
      submissionReference: String(order.submissionReference),
      recordedAfterOutage: entry.recordedAfterOutage,
      current,
      guestRound: false,
    };
  }
  const round = (
    await createPostgresStaffDiningRoundEntryStore(owners).listByOrders(tx, [
      command.orderReference,
    ])
  ).get(command.orderBatchReference);
  if (round === undefined) return resolveGuestRound(tx, scope, allowed, command, options);
  if (round.orderReference !== command.orderReference) return null;
  const batch = await createPostgresStaffDiningRoundEntryStore(owners).loadBatch(
    tx,
    String(round.entry.guestSessionReference),
  );
  if (
    batch === null ||
    String(batch.orderReference) !== command.orderReference ||
    String(batch.orderBatchReference) !== command.orderBatchReference
  )
    return null;
  const current = await readStaffDiningRoundPaymentPreparation(
    tx,
    {
      scope,
      now: options.now,
      nextPreparationReference: options.nextReference,
      authorize: allowed,
    },
    {
      submissionReference: String(batch.submissionReference),
      guestSessionReference: String(round.entry.guestSessionReference),
      tipSelectionReference: String(round.entry.tipSelectionReference),
    },
  );
  return {
    kind: current?.additional === true ? ("DiningAdditional" as const) : ("DiningInitial" as const),
    submissionReference: String(batch.submissionReference),
    recordedAfterOutage: round.entry.recordedAfterOutage,
    current,
    guestRound: false,
  };
}

/**
 * WP-2423 batch 70 (DEC-UNPAID-ROUND-STAFF-PAYMENT, runbook gap G13): a round a guest placed from
 * their phone at a pay-first table and has not paid (the phone payment could not start, failed, or
 * the guest prefers to pay staff). Its payment is the one the phone would take: the same Dining
 * payment clock, order allocation and the tip the guest last chose, rebuilt from owner records.
 * Null when the batch is not such a round (pickup, pay-later, unknown).
 */
async function resolveGuestRound(
  tx: ConsumerTransaction,
  scope: { tenantReference: string; brandReference: string; storeReference: string },
  allowed: () => Promise<boolean>,
  command: { orderReference: string; orderBatchReference: string },
  options: { now(): string; nextReference(): string },
) {
  const identity = await loadDiningRoundPaymentIdentity(tx, scope, command);
  if (identity === null) return null;
  const selection = await findLatestPaymentTipSelection(tx as never, scope, {
    paymentOperationReference: String(identity.paymentOperationReference),
    submissionReference: String(identity.submissionReference),
  });
  if (selection === null) return null;
  const current = await readStaffDiningRoundPaymentPreparation(
    tx,
    {
      scope,
      now: options.now,
      nextPreparationReference: options.nextReference,
      authorize: allowed,
    },
    {
      submissionReference: String(identity.submissionReference),
      guestSessionReference: selection.guestSessionReference,
      tipSelectionReference: selection.selectionReference,
    },
  );
  return {
    kind: current?.additional === true ? ("DiningAdditional" as const) : ("DiningInitial" as const),
    submissionReference: String(identity.submissionReference),
    recordedAfterOutage: false,
    current,
    guestRound: true,
  };
}

/**
 * WP-2423 Q7 (DEC-COUNTER-PAYMENT-RECORD decision 1–2): after the Store's card machine approved the
 * payment, staff record it. The amount is the server's payment preparation total (quote with tax
 * plus the tip choice), checked against what staff charged; the same payment admission as an
 * online payment (order still payable, capacity clock open, reserved stock intact) applies; the
 * Payment record, its PaymentSucceeded event and audit are one transaction, so the order reaches
 * acceptance and the kitchen through the ordinary consumers. Counter orders, dine-in rounds staff
 * entered for a table (WP-2423 Q7 slice 2, DEC-STAFF-DINE-IN-ROUND) and, since batch 70
 * (DEC-UNPAID-ROUND-STAFF-PAYMENT), a guest's unpaid round of a pay-first table take this payment.
 * For such a round whose phone payment may still take money, Payment first asks the card provider
 * (`resolveOnlinePayment`, no transaction held): an attempt the guest never confirmed is cancelled
 * there, so the phone can't pay it any more, and the record is tried once more; one paid there is
 * refused, one still being confirmed is refused until it ends.
 */
export function createMerchantCardMachinePayment(options: {
  persistence: PersistentMerchantBffOptions;
  authentication: Pick<MerchantBffService, "authorize">;
  /** The same owner admission an online payment of a pickup Order passes, built for this staff
   * member's authority. */
  admission(input: {
    scope: { tenantReference: string; brandReference: string; storeReference: string };
    preparation: OrderPaymentPreparationEvidence;
    allowed(): Promise<boolean>;
    /** Which online payment admission applies: a counter pickup order, or a staff-entered
     * dine-in round (the table Order's first round or a later one). */
    kind: StaffCardMachineOrderKind;
  }): PaymentIntentClaimAdmission;
  environment: "Test" | "Live";
  nextReference(): string;
  /** Told the original error of an unexpected failure (the pilot logs code and frames only). */
  onUnexpected?(error: unknown): void;
  /**
   * Batch 70: Payment's open-attempt resolution with the Store's card provider (cancels an attempt
   * the guest never confirmed). Without it, a round whose phone payment may still take money is
   * refused as open.
   */
  resolveOnlinePayment?(paymentOperationReference: string): Promise<OpenPaymentAttemptResolution>;
}) {
  const resolveScope = createMerchantStoreScope(options.persistence);
  const now = () => options.persistence.now();
  const once = async (input: {
    sessionCookie: unknown;
    csrf: unknown;
    command: unknown;
  }): Promise<CardMachinePaymentResult> => {
    const session = await options.authentication.authorize(input);
    const command = parseCardMachinePaymentCommand(input.command);
    const intentDigest = parsePaymentDigest(
      "sha256:" +
        sha256Hex(
          canonicalizeRfc8785({
            kind: "CardMachinePayment/v1",
            orderReference: command.orderReference,
            orderBatchReference: command.orderBatchReference,
            expectedTotalMinor: command.expectedTotalMinor,
            slipReference: command.slipReference,
            takenAt: command.takenAt,
            // A cash payment is a different intent (the card one's digest is unchanged).
            ...(command.tenderedMinor === null ? {} : { tenderedMinor: command.tenderedMinor }),
            // Batch 70: what the slip took is part of the payment (a payment without it is unchanged).
            ...(command.slip === null
              ? {}
              : { slipTakenMinor: command.slip.takenMinor, slipReason: command.slip.reason }),
          }),
        ),
    );
    const reply = (
      status: CardMachinePaymentResult["status"],
      record: CardMachinePaymentRecord,
      slipDifference: PaperSlipDifference | null,
    ) =>
      Object.freeze({
        status,
        orderReference: record.orderReference,
        orderBatchReference: record.orderBatchReference,
        amountMinor: record.preparation.total.amountMinor.toString(),
        recordingReason: record.recordingReason,
        takenAt: String(record.takenAt),
        recordedAt: String(record.recordedAt),
        cash:
          record.cash === undefined
            ? null
            : Object.freeze({
                cashTotalMinor: cardMachinePaymentTakenMinor(record).toString(),
                roundingMinor: record.cash.roundingMinor.toString(),
                tenderedMinor: record.cash.tenderedMinor.toString(),
                changeMinor: record.cash.changeMinor.toString(),
              }),
        slipDifference: slipDifferenceView(slipDifference),
      });
    try {
      // Batch 70: whether this staff member may record a paper slip difference above the limit.
      let manager = false;
      // WP-2423: one authorized run. The staff member and the counter-order permission are
      // resolved in full once at the start and once more before the commit (inside this
      // transaction, so a permission withdrawn or Session ended meanwhile records nothing). The
      // Payment, Ordering and admission owner reads in between take the run's no-query guard
      // instead of re-resolving the caller (~30 statements each) while their rows are locked.
      return await options.persistence.transactions.run((transaction) =>
        withMerchantTransactionAuthorization(
          {
            transaction,
            resolve: async () => {
              const current = await resolveScope(
                transaction,
                input.sessionCookie,
                counterOrderPermission,
                session.sessionReference,
              ).catch(onlyRefusal(() => fail("CARD_MACHINE_PERMISSION_DENIED")));
              if ((await current.allowed()) !== true) return fail("CARD_MACHINE_PERMISSION_DENIED");
              // Batch 70: a paper slip's amount above the staff limit is a manager's to record;
              // asked only when the payment says what its slip took.
              manager =
                command.slip !== null &&
                (await current.authorizeAction(paperSlipDifferenceManagerPermission))?.effect ===
                  "Allow";
              return current;
            },
            // Batch 70 review: a manager's right to record a slip difference above the staff limit
            // is asked again before the commit, as the counter-order permission is. Withdrawn
            // meanwhile, nothing is recorded (the staff member tries again and is told to fetch a
            // manager).
            recheck: async (current) =>
              (await current.allowed()) === true &&
              (!manager ||
                (await current.authorizeAction(paperSlipDifferenceManagerPermission))?.effect ===
                  "Allow"),
            denied: () => fail("CARD_MACHINE_PERMISSION_DENIED"),
          },
          async (authority) => {
            const resolved = authority.scope;
            const allowed = () => authority.guard();
            const tx = transaction as unknown as ConsumerTransaction;
            const scope = {
              tenantReference: String(resolved.selected.tenantReference),
              brandReference: String(resolved.context.brand.brandReference),
              storeReference: String(resolved.store.storeReference),
            };
            const actorReference = String(resolved.actorReference);
            const payments = createPostgresCardMachinePaymentStore({
              scope,
              authorize: async (_tx, value) =>
                value.orderReference === command.orderReference && (await allowed()),
            });
            const prior = await payments.loadByOperation(tx, command.operationReference);
            if (prior !== null) {
              if (
                prior.intentDigest !== intentDigest ||
                prior.actorReference !== actorReference ||
                prior.orderBatchReference !== command.orderBatchReference
              )
                return fail("CARD_MACHINE_IDEMPOTENCY_CONFLICT");
              // The digest names the slip's amount: only a payment sent with one can carry one.
              return reply(
                "AlreadyRecorded",
                prior,
                command.slip === null
                  ? null
                  : await payments.slipDifference(tx, prior.cardMachinePaymentReference),
              );
            }
            const recordedAt = parsePaymentInstant(now());
            const takenAt =
              command.takenAt === null ? recordedAt : parsePaymentInstant(command.takenAt);
            if (
              takenAt > recordedAt ||
              Date.parse(recordedAt) - Date.parse(takenAt) > cardMachineBackEntryWindowMs
            )
              return fail("CARD_MACHINE_INPUT_INVALID");
            // WP-2423 M160: the Store's reports and settlement begin when it started using the
            // system; a payment entered with an earlier time would be in no day. An outage is
            // always after that, so such a time is a mistake: refuse it before anything is written.
            if (command.takenAt !== null) {
              const opening = await readStoreFirstConfigurationGoverningFrom(tx, scope);
              // A Store with no published configuration has no business day yet; its readers
              // refuse until one exists, so there is nothing to compare with here.
              if (opening !== null && takenAt < opening)
                return fail("CARD_MACHINE_TAKEN_BEFORE_RECORDS");
            }
            if (
              (await payments.loadByBatch(
                tx,
                command.orderReference,
                command.orderBatchReference,
              )) !== null
            )
              return fail("CARD_MACHINE_ALREADY_PAID");
            // DEC-PAPER-SEND-IDEMPOTENT (b11): a paper slip is recorded once, on one order or round.
            if (command.takenAt !== null && command.slipReference !== null)
              await refuseHeldPaperSlip(tx, scope, payments, command.slipReference, takenAt, {
                exceptOrder: command.orderReference,
                confirmed: command.slipConfirmation,
              });
            // Only an order staff took at the counter, or a dine-in round staff entered for a table,
            // is paid on the Store's card machine.
            const staffEntry = await resolveStaffEntry(tx, scope, allowed, command, {
              now,
              nextReference: options.nextReference,
            });
            if (staffEntry === null) return fail("CARD_MACHINE_NOT_FOUND");
            // WP-2423 (v15 fabf0261): only an order or round taken on paper during an outage is
            // paid at an earlier time. One sent live in the system is paid as it is recorded
            // (the counter and Orders never send a time for it), so a back-dated time for it is
            // refused before anything is written.
            if (command.takenAt !== null && !staffEntry.recordedAfterOutage)
              return fail("CARD_MACHINE_INPUT_INVALID");
            // WP-2423 M52: cash is taken at the counter (walk-up and pickup); a table's cash is
            // taken with its bill at checkout. Batch 70: a guest's unpaid round of a pay-first
            // table is paid by itself, so staff may take it in cash at the table too.
            if (
              command.tenderedMinor !== null &&
              staffEntry.kind !== "CounterPickup" &&
              !staffEntry.guestRound
            )
              return fail("CARD_MACHINE_INPUT_INVALID");
            // Batch 70 (DEC-UNPAID-ROUND-STAFF-PAYMENT): the guest's phone payment for the round.
            // Paid there: nothing is recorded. One that may still take money: refused here (the
            // caller asks the card provider to end it, then tries once more). The database refuses
            // the record the same way if a phone payment starts after this read (one Batch lock).
            const online = await payments.readOnlinePayment(
              tx,
              command.orderReference,
              command.orderBatchReference,
            );
            if (online.state === "Paid") return fail("CARD_MACHINE_PAID_ONLINE");
            if (online.state === "Open") {
              const open = new CardMachinePaymentCommandError("CARD_MACHINE_PHONE_PAYMENT_OPEN");
              open.paymentOperationReference = online.paymentOperationReference;
              throw open;
            }
            const order = { submissionReference: staffEntry.submissionReference };
            const current = staffEntry.current;
            if (current === null) return fail("CARD_MACHINE_NOT_PAYABLE");
            const preparation = current.preparation;
            const total = preparation.total.amountMinor.toString();
            if (total !== command.expectedTotalMinor)
              return fail("CARD_MACHINE_AMOUNT_CHANGED", total);
            if (recordedAt >= String(preparation.capacityExpiresAt))
              return fail("CARD_MACHINE_PAYMENT_WINDOW_CLOSED");
            // The table's cash rules: rounded to 5 cents, at least that handed over, the change.
            const cash =
              command.tenderedMinor === null
                ? null
                : planCounterCashTender(preparation, BigInt(command.tenderedMinor));
            // WP-2423 batch 70 (DEC-PAPER-SLIP-AMOUNT): what the paper slip took against what the
            // order takes (the card charge, or the cash total); the payment stays the order's.
            const systemTakenMinor = preparation.total.amountMinor + (cash?.roundingMinor ?? 0n);
            let slipDifference: PaperSlipDifference | null = null;
            if (command.slip !== null)
              try {
                slipDifference = planPaperSlipDifference({
                  slipTakenMinor: BigInt(command.slip.takenMinor),
                  systemTakenMinor,
                  reason: command.slip.reason,
                  tender: cash === null ? "CardMachine" : "Cash",
                  manager,
                });
              } catch (error) {
                if (error instanceof CardMachinePaymentError) {
                  if (error.code === "CARD_MACHINE_SLIP_AMOUNT_DIFFERS")
                    return fail("CARD_MACHINE_SLIP_AMOUNT_DIFFERS", systemTakenMinor.toString());
                  if (error.code === "CARD_MACHINE_SLIP_DIFFERENCE_NEEDS_MANAGER")
                    return fail(
                      "CARD_MACHINE_SLIP_DIFFERENCE_NEEDS_MANAGER",
                      systemTakenMinor.toString(),
                    );
                }
                throw error;
              }
            const record = parseCardMachinePaymentRecord({
              tenantReference: scope.tenantReference,
              brandReference: scope.brandReference,
              storeReference: scope.storeReference,
              cardMachinePaymentReference: options.nextReference(),
              paymentIntentReference: options.nextReference(),
              paymentAttemptReference: options.nextReference(),
              paymentOperationReference: current.paymentOperationReference,
              operationReference: command.operationReference,
              intentDigest,
              orderReference: command.orderReference,
              orderBatchReference: command.orderBatchReference,
              submissionReference: String(order.submissionReference),
              preparation,
              environment: options.environment,
              slipReference: command.slipReference,
              recordingReason: command.takenAt === null ? "AtCounter" : "RecordedAfterOutage",
              takenAt,
              recordedAt,
              actorReference,
              eventReference: options.nextReference(),
              auditReference: options.nextReference(),
              ...(cash === null ? {} : { cash }),
            });
            const admitted = await options
              .admission({ scope, preparation, allowed, kind: staffEntry.kind })
              .admit(tx, cardMachinePaymentIntentView(record), recordedAt);
            if (admitted === false || (admitted !== true && admitted.validUntil <= recordedAt))
              return fail("CARD_MACHINE_NOT_PAYABLE");
            const saved = await payments.record(tx, record, {
              slipConfirmation: command.slipConfirmation,
              slipDifference:
                slipDifference === null
                  ? null
                  : { difference: slipDifference, auditReference: options.nextReference() },
            });
            return reply(
              saved.status === "Created" ? "Recorded" : "AlreadyRecorded",
              saved.record,
              saved.status === "Created" || command.slip === null
                ? slipDifference
                : await payments.slipDifference(tx, saved.record.cardMachinePaymentReference),
            );
          },
        ),
      );
    } catch (error) {
      if (error instanceof CardMachinePaymentCommandError) throw error;
      if (error instanceof CardMachinePaymentError) {
        if (error.code === "CARD_MACHINE_IDEMPOTENCY_CONFLICT")
          return fail("CARD_MACHINE_IDEMPOTENCY_CONFLICT");
        if (error.code === "CARD_MACHINE_ALREADY_PAID") return fail("CARD_MACHINE_ALREADY_PAID");
        if (error.code === "CARD_MACHINE_INPUT_INVALID") return fail("CARD_MACHINE_INPUT_INVALID");
        if (error.code === "CARD_MACHINE_PERMISSION_DENIED")
          return fail("CARD_MACHINE_PERMISSION_DENIED");
        if (error.code === "CARD_MACHINE_CASH_TENDER_SHORT")
          return fail("CARD_MACHINE_CASH_TENDER_SHORT");
        if (error.code === "CARD_MACHINE_SLIP_ALREADY_RECORDED")
          return fail("CARD_MACHINE_SLIP_ALREADY_RECORDED");
      }
      const code = (error as { code?: unknown } | null)?.code;
      if (code === "STORE_SERVICE_PERMISSION_DENIED") return fail("CARD_MACHINE_PERMISSION_DENIED");
      if (code === "23505") return fail("CARD_MACHINE_ALREADY_PAID");
      // Batch 70: a phone payment of the round started after the read above (2001_004).
      if (isOnlinePaymentRefusal(error)) return fail("CARD_MACHINE_PHONE_PAYMENT_OPEN");
      try {
        options.onUnexpected?.(error);
      } catch {
        // Reporting never changes the answer.
      }
      return keepingCause(() => fail("CARD_MACHINE_UNAVAILABLE"))(error);
    }
  };
  return async (input: {
    sessionCookie: unknown;
    csrf: unknown;
    command: unknown;
  }): Promise<CardMachinePaymentResult> => {
    try {
      return await once(input);
    } catch (error) {
      if (
        !(error instanceof CardMachinePaymentCommandError) ||
        error.code !== "CARD_MACHINE_PHONE_PAYMENT_OPEN" ||
        error.paymentOperationReference === null ||
        options.resolveOnlinePayment === undefined
      )
        throw error;
      let resolved: OpenPaymentAttemptResolution;
      try {
        resolved = await options.resolveOnlinePayment(error.paymentOperationReference);
      } catch (cause) {
        // The card provider could not be asked: the phone payment stays open (staff try again).
        try {
          options.onUnexpected?.(cause);
        } catch {
          // Reporting never changes the answer.
        }
        resolved = Object.freeze({ status: "Unavailable" });
      }
      if (resolved.status === "Paid") return fail("CARD_MACHINE_PAID_ONLINE");
      if (resolved.status !== "Failed" && resolved.status !== "NoPayment") throw error;
      // The phone payment ended (declined, or cancelled with the provider just now): once more.
      return once(input);
    }
  };
}

export interface RoundPaymentPreview {
  readonly orderReference: string;
  readonly orderBatchReference: string;
  /** The round with tax, the tip the guest (or staff) chose, and what to charge on the machine. */
  readonly orderMinor: string;
  readonly tipMinor: string;
  readonly totalMinor: string;
  /** In cash: the total rounded to 5 cents. */
  readonly cashTotalMinor: string;
  /** The payment window's end: after it the round can't be recorded as paid. */
  readonly payBy: string;
  /** Staff entered it (Q7), or a guest placed it from their phone (batch 70). */
  readonly enteredByStaff: boolean;
  /** Cash may be recorded for it here (a guest's round; staff rounds keep the card machine). */
  readonly cashAllowed: boolean;
  /**
   * The guest's phone payment as Payment has it now: `None` never started; `Started` tried on the
   * phone and ended there (declined, stopped with the card provider, or never reached a card form),
   * so the phone can't take money for it; `Open` may still take money (the guest has the card form
   * or is confirming it): staff don't charge until it is stopped; `Paid` paid on the phone.
   */
  readonly phonePayment: "None" | "Started" | "Open" | "Paid";
}

/**
 * WP-2423 batch 70 (DEC-UNPAID-ROUND-STAFF-PAYMENT): what staff charge for an unpaid dine-in round
 * before they take it on the card machine or in cash, from the same owner records the record
 * checks (amount, payment window, the phone payment). Same permission as recording it.
 *
 * Batch 72 (v15 b70 live): opening "Take payment at the table" only reads. It never asks the card
 * provider anything and never touches the guest's phone payment, so staff who open it and close
 * it again leave the guest able to pay on their phone. Only when staff choose "Stop the phone
 * payment" (`stopPhonePayment`, its own route) does Payment ask the card provider to end a phone
 * payment that may still take money (`resolveOnlinePayment`, no transaction held: an attempt the
 * guest never confirmed is cancelled there); the round is then read again, so staff learn before
 * they charge the machine whether the phone payment ended, went through, or can't be stopped yet.
 */
export function createMerchantRoundPaymentPreview(options: {
  persistence: PersistentMerchantBffOptions;
  authentication: Pick<MerchantBffService, "authorize">;
  nextReference(): string;
  onUnexpected?(error: unknown): void;
  /** Payment's open-attempt resolution with the Store's card provider (as for the record). */
  resolveOnlinePayment?(paymentOperationReference: string): Promise<OpenPaymentAttemptResolution>;
}) {
  const resolveScope = createMerchantStoreScope(options.persistence);
  const now = () => options.persistence.now();
  return async (input: {
    sessionCookie: unknown;
    csrf: unknown;
    command: unknown;
    /** Batch 72: staff chose to stop the guest's phone payment before taking it here. */
    stopPhonePayment?: boolean;
  }): Promise<RoundPaymentPreview> => {
    const session = await options.authentication.authorize(input);
    let command: { orderReference: string; orderBatchReference: string };
    try {
      const raw = readClosedRecord(input.command, ["orderReference", "orderBatchReference"]);
      command = {
        orderReference: String(parseOrderingReference(raw.orderReference)),
        orderBatchReference: String(parseOrderingReference(raw.orderBatchReference)),
      };
    } catch {
      return fail("CARD_MACHINE_INPUT_INVALID");
    }
    const first = await readPreview(input, session, command);
    // Batch 72: opening the form has no side effect on the guest's phone payment.
    if (
      input.stopPhonePayment !== true ||
      first.preview.phonePayment !== "Open" ||
      first.openOperation === null ||
      options.resolveOnlinePayment === undefined
    )
      return first.preview;
    let resolved: OpenPaymentAttemptResolution;
    try {
      resolved = await options.resolveOnlinePayment(first.openOperation);
    } catch (cause) {
      try {
        options.onUnexpected?.(cause);
      } catch {
        // Reporting never changes the answer.
      }
      return first.preview;
    }
    // Ended (declined, cancelled with the provider just now) or paid there: read it as it is now.
    if (
      resolved.status === "Failed" ||
      resolved.status === "NoPayment" ||
      resolved.status === "Paid"
    )
      return (await readPreview(input, session, command)).preview;
    return first.preview;
  };
  async function readPreview(
    input: { sessionCookie: unknown; csrf: unknown },
    session: Awaited<ReturnType<MerchantBffService["authorize"]>>,
    command: { orderReference: string; orderBatchReference: string },
  ): Promise<{ preview: RoundPaymentPreview; openOperation: string | null }> {
    let openOperation: string | null = null;
    try {
      const preview: RoundPaymentPreview = await options.persistence.transactions.run(
        (transaction) =>
          withMerchantTransactionAuthorization(
            {
              transaction,
              resolve: async () => {
                const current = await resolveScope(
                  transaction,
                  input.sessionCookie,
                  counterOrderPermission,
                  session.sessionReference,
                ).catch(onlyRefusal(() => fail("CARD_MACHINE_PERMISSION_DENIED")));
                if ((await current.allowed()) !== true)
                  return fail("CARD_MACHINE_PERMISSION_DENIED");
                return current;
              },
              recheck: async (current) => (await current.allowed()) === true,
              denied: () => fail("CARD_MACHINE_PERMISSION_DENIED"),
            },
            async (authority) => {
              const resolved = authority.scope;
              const allowed = () => authority.guard();
              const tx = transaction as unknown as ConsumerTransaction;
              const scope = {
                tenantReference: String(resolved.selected.tenantReference),
                brandReference: String(resolved.context.brand.brandReference),
                storeReference: String(resolved.store.storeReference),
              };
              const payments = createPostgresCardMachinePaymentStore({
                scope,
                authorize: async (_tx, value) =>
                  value.orderReference === command.orderReference && (await allowed()),
              });
              if (
                (await payments.loadByBatch(
                  tx,
                  command.orderReference,
                  command.orderBatchReference,
                )) !== null
              )
                return fail("CARD_MACHINE_ALREADY_PAID");
              const entry = await resolveStaffEntry(tx, scope, allowed, command, {
                now,
                nextReference: options.nextReference,
              });
              if (entry === null || entry.kind === "CounterPickup")
                return fail("CARD_MACHINE_NOT_FOUND");
              if (entry.current === null) return fail("CARD_MACHINE_NOT_PAYABLE");
              const preparation = entry.current.preparation;
              if (String(parsePaymentInstant(now())) >= String(preparation.capacityExpiresAt))
                return fail("CARD_MACHINE_PAYMENT_WINDOW_CLOSED");
              const online = await payments.readOnlinePayment(
                tx,
                command.orderReference,
                command.orderBatchReference,
              );
              const total = preparation.total.amountMinor;
              openOperation = online.state === "Open" ? online.paymentOperationReference : null;
              return Object.freeze({
                orderReference: command.orderReference,
                orderBatchReference: command.orderBatchReference,
                orderMinor: preparation.orderAllocation.amountMinor.toString(),
                tipMinor: preparation.tip.amountMinor.toString(),
                totalMinor: total.toString(),
                cashTotalMinor: roundCashTotal(total).roundedMinor.toString(),
                payBy: String(preparation.capacityExpiresAt),
                enteredByStaff: !entry.guestRound,
                cashAllowed: entry.guestRound,
                phonePayment:
                  online.state === "Paid"
                    ? ("Paid" as const)
                    : online.state === "None"
                      ? ("None" as const)
                      : online.state === "Open"
                        ? ("Open" as const)
                        : ("Started" as const),
              });
            },
          ),
      );
      return { preview, openOperation };
    } catch (error) {
      if (error instanceof CardMachinePaymentCommandError) throw error;
      if (
        error instanceof CardMachinePaymentError &&
        error.code === "CARD_MACHINE_PERMISSION_DENIED"
      )
        return fail("CARD_MACHINE_PERMISSION_DENIED");
      const code = (error as { code?: unknown } | null)?.code;
      if (code === "STORE_SERVICE_PERMISSION_DENIED") return fail("CARD_MACHINE_PERMISSION_DENIED");
      try {
        options.onUnexpected?.(error);
      } catch {
        // Reporting never changes the answer.
      }
      return keepingCause(() => fail("CARD_MACHINE_UNAVAILABLE"))(error);
    }
  }
}

/** Whether the paid order or round went on to the kitchen (accepted) with its payment record. */
export type CardMachinePaymentAcceptance = "Accepted" | "NotAccepted";

/**
 * WP-2423 (D1, DEC-STAFF-DINE-IN-ROUND decision 4): a counter order or a staff-entered table round
 * paid on the Store's card machine is accepted by the server as part of recording that payment —
 * by the staff member who recorded it, at the Order version the Order is at now (a table Order's
 * version moves with every other round) — so it reaches the kitchen whether or not the page that
 * sent it stays open. A retry of the same payment record (same operation) retries the acceptance;
 * an acceptance already made by anyone is reported as accepted. When the order cannot be accepted
 * now (no acceptance permission, acceptance time passed, stock changed) the payment stays recorded
 * and staff are told to accept it in Orders.
 */
export function withPaidBatchAcceptance(
  record: ReturnType<typeof createMerchantCardMachinePayment>,
  options: {
    accept(
      input: { sessionCookie: unknown; csrf: unknown; command: unknown },
      mode: "CurrentVersion",
    ): Promise<{ status: "Created" | "AlreadyCommitted"; acceptedOrderVersion: number }>;
    nextReference(): string;
    /** Told the original error of an acceptance that did not happen (code and frames only). */
    onNotAccepted?(error: unknown): void;
  },
) {
  return async (input: {
    sessionCookie: unknown;
    csrf: unknown;
    command: unknown;
  }): Promise<CardMachinePaymentResult & { readonly acceptance: CardMachinePaymentAcceptance }> => {
    const paid = await record(input);
    const attempt = () =>
      options.accept(
        {
          sessionCookie: input.sessionCookie,
          csrf: input.csrf,
          command: {
            acceptanceReference: options.nextReference(),
            operationReference: options.nextReference(),
            orderReference: paid.orderReference,
            orderBatchReference: paid.orderBatchReference,
          },
        },
        "CurrentVersion",
      );
    let acceptance: CardMachinePaymentAcceptance;
    try {
      await attempt().catch(async (error: unknown) => {
        // Another acceptance of the same round may have won a race (a retry, or Orders): read
        // again; it then reports the acceptance already made.
        const code = (error as { code?: unknown } | null)?.code;
        if (code === "ORDER_ACCEPTANCE_NOT_ACCEPTABLE") throw error;
        return attempt();
      });
      acceptance = "Accepted";
    } catch (error) {
      try {
        options.onNotAccepted?.(error);
      } catch {
        // Reporting never changes the answer.
      }
      acceptance = "NotAccepted";
    }
    return Object.freeze({ ...paid, acceptance });
  };
}

/**
 * WP-2423 (DEC-PAPER-ORDER-PAID-AT-SEND, v15 batch-5 review): the paid-at time a paper order says
 * it was paid at during the outage, checked as its payment record will check it — not after the
 * server's own now, within the back-entry window, and not before the Store's records begin —
 * before the order is placed. A refusal the payment record would certainly make then never leaves
 * a placed, unpaid paper order behind (a sale that would otherwise be released at its pickup hold
 * unless staff entered it again). Nothing is written; an outage of this read refuses the send as
 * unavailable (never as no permission), so staff send again.
 */
export function createMerchantPaperPaidAtCheck(options: {
  persistence: PersistentMerchantBffOptions;
  authentication: Pick<MerchantBffService, "authorize">;
  onUnexpected?(error: unknown): void;
}) {
  const resolveScope = createMerchantStoreScope(options.persistence);
  return async (input: {
    sessionCookie: unknown;
    csrf: unknown;
    takenAt: string;
    /**
     * DEC-PAPER-SEND-IDEMPOTENT (b11): the slip the paper order's payment carries, its payment
     * operation and the order (or round) operation it is sent with. A slip already recorded with
     * another paper order is refused before anything is placed, unless this is the same send again
     * (that order operation was recorded before: its own replay answers it).
     */
    paperSlip?: {
      readonly slipReference: string | null;
      readonly paymentOperationReference: string;
      readonly orderOperationReference: unknown;
      /** b11 review: staff confirmed the slip also paid this order, or is another slip. */
      readonly slipConfirmation?: CardMachineSlipConfirmation | null;
      /**
       * b11 review: a table round's table and seating (when the send names the seating): another
       * round of that seating's order may carry the same slip (one swipe for several rounds).
       */
      readonly tableReference?: unknown;
      readonly diningSessionReference?: unknown;
    };
  }): Promise<void> => {
    const session = await options.authentication.authorize(input);
    let takenAt: string;
    try {
      takenAt = String(parsePaymentInstant(input.takenAt));
    } catch {
      return fail("CARD_MACHINE_INPUT_INVALID");
    }
    try {
      await options.persistence.transactions.run((transaction) =>
        withMerchantTransactionAuthorization(
          {
            transaction,
            resolve: async () => {
              const current = await resolveScope(
                transaction,
                input.sessionCookie,
                counterOrderPermission,
                session.sessionReference,
              ).catch(onlyRefusal(() => fail("CARD_MACHINE_PERMISSION_DENIED")));
              if ((await current.allowed()) !== true) return fail("CARD_MACHINE_PERMISSION_DENIED");
              return current;
            },
            recheck: async (current) => (await current.allowed()) === true,
            denied: () => fail("CARD_MACHINE_PERMISSION_DENIED"),
          },
          async (authority) => {
            const resolved = authority.scope;
            const owners = {
              brandReference: String(resolved.context.brand.brandReference),
              storeReference: String(resolved.store.storeReference),
            };
            const allowed = () => authority.guard();
            const tx = transaction as unknown as ConsumerTransaction;
            const paper = input.paperSlip;
            // b12: the same send again (its order or round was placed before) is answered by its
            // own replay with the order's number, even once its paid-at has passed the window.
            const operation = paper?.orderOperationReference;
            if (
              typeof operation === "string" &&
              /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u.test(operation) &&
              ((await createPostgresCounterOrderEntryStore({
                ...owners,
                authorize: allowed,
              }).loadByOperation(tx as never, operation)) !== null ||
                (await createPostgresStaffDiningRoundEntryStore({
                  ...owners,
                  authorize: allowed,
                }).loadByOperation(tx as never, operation)) !== null)
            )
              return;
            const now = String(parsePaymentInstant(options.persistence.now()));
            if (
              takenAt > now ||
              Date.parse(now) - Date.parse(takenAt) > cardMachineBackEntryWindowMs
            )
              return fail("CARD_MACHINE_INPUT_INVALID");
            const opening = await readStoreFirstConfigurationGoverningFrom(
              transaction as unknown as ConsumerTransaction,
              {
                brandReference: String(resolved.context.brand.brandReference),
                storeReference: String(resolved.store.storeReference),
              },
              // The caller's permission was resolved above: this read failing is an outage.
            ).catch(keepingCause(() => fail("CARD_MACHINE_UNAVAILABLE")));
            if (opening !== null && takenAt < opening)
              return fail("CARD_MACHINE_TAKEN_BEFORE_RECORDS");
            if (paper === undefined || paper.slipReference === null) return;
            const table = paper.tableReference;
            // b12 (DEC-PAPER-SLIP-SAME-TABLE): a table that pays each round on one slip is normal.
            // The seating is the one the send names, or else the table's current seating (staff
            // send "Another order for this table" without one), so a later round of that seating's
            // order goes through with its slip and no question; any other order still asks.
            const seating =
              typeof paper.diningSessionReference === "string"
                ? paper.diningSessionReference
                : typeof table === "string"
                  ? await currentSeating(tx, resolved, table)
                  : null;
            await refuseHeldPaperSlip(
              tx,
              owners,
              createPostgresCardMachinePaymentStore({
                scope: owners,
                authorize: async () => allowed(),
              }),
              paper.slipReference,
              takenAt,
              {
                exceptOrder: null,
                confirmed: paper.slipConfirmation ?? null,
                // b11 review: a payment operation already recorded on another order is never
                // this send's (that order operation was not sent before): refused, not placed.
                paymentOperationReference: paper.paymentOperationReference,
                ...(typeof table === "string" && typeof seating === "string"
                  ? {
                      sameOrder: async (orderReference: string) =>
                        [
                          ...(
                            await createPostgresStaffDiningRoundEntryStore({
                              ...owners,
                              authorize: allowed,
                            }).listByOrders(tx as never, [orderReference])
                          ).values(),
                        ].some(
                          (found) =>
                            String(found.entry.tableReference) === table &&
                            String(found.entry.diningSessionReference) === seating,
                        ),
                    }
                  : {}),
              },
            );
          },
        ),
      );
    } catch (error) {
      if (
        error instanceof CardMachinePaymentCommandError &&
        error.code !== "CARD_MACHINE_UNAVAILABLE"
      )
        throw error;
      try {
        options.onUnexpected?.(error);
      } catch {
        // Reporting never changes the answer.
      }
      if (error instanceof CardMachinePaymentCommandError) throw error;
      return keepingCause(() => fail("CARD_MACHINE_UNAVAILABLE"))(error);
    }
  };
}
