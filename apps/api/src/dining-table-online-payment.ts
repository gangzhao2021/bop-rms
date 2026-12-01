import { createHash } from "node:crypto";
import type { ConsumerTransaction } from "@bop/eventing";
import { canonicalizeRfc8785 } from "@bop/audit";
import {
  createCancelIntentRequest,
  createCreateIntentRequest,
  createPostgresDiningTableSettlementStore,
  createRetrieveIntentRequest,
  diningTablePartsPaidBy,
  recordDiningTableOnlinePaymentStartFailure,
  type OnlinePaymentStartFailureCode,
  type DiningTableOnlinePaymentRecord,
  type DiningTableOnlineRefundRecord,
  type PaymentProviderAdapter,
  type PaymentProviderOutcome,
} from "@rms/payment";
import {
  diningTableFreeUnits,
  diningTableGuestPart,
  publicBill as publicBillOf,
  readDiningTableBill,
  roundOrdersOf,
  tableTipMinor,
  type DiningTableBill,
  type DiningTableTip,
} from "./merchant-dining-table-checkout.js";
import { tipRefusal } from "./merchant-store-features.js";
import { closeReadyToPayCallWhenPaid } from "./dining-staff-call-paid.js";

/**
 * WP-2423 DEC-DINE-IN-PAY-LATER S4 (decisions 3-5): a guest pays the whole table on their phone.
 * One attempt is one Provider transaction for the table's bill and the tip chosen once. It is
 * created with the Provider first (its own idempotency key, so a retry finds the same one) and
 * then recorded; the database refuses it when another attempt is open or the table already paid
 * or was written off — then the Provider transaction is cancelled. The outcome is what the
 * Provider reports: captured → the table's one settlement (method Online, split by round under its
 * settlement number, tip on the last round); failed or cancelled → the guest may try again.
 * Staff "stop" an attempt a guest gave up on: whatever the Provider says is recorded (a payment
 * the guest did finish becomes the settlement; an unfinished one is cancelled).
 * Provider calls never run inside a database transaction.
 */
export type DiningTableOnlinePaymentErrorCode =
  | "TABLE_ONLINE_PAYMENT_NOT_CHECKING_OUT"
  | "TABLE_ONLINE_PAYMENT_NOTHING_OWED"
  | "TABLE_ONLINE_PAYMENT_ALREADY_PAID"
  | "TABLE_ONLINE_PAYMENT_BILL_CHANGED"
  | "TABLE_ONLINE_PAYMENT_ANOTHER_GUEST_PAYING"
  | "TABLE_ONLINE_PAYMENT_STILL_PROCESSING"
  | "TABLE_ONLINE_PAYMENT_INPUT_INVALID"
  /** WP-2423 item 8 ⑦ (Owner decision 11): the Store turned tips off; pay with no tip. */
  | "TABLE_ONLINE_PAYMENT_TIPS_OFF"
  /** The tip percentage is not one the Store offers now: the bill is read again. */
  | "TABLE_ONLINE_PAYMENT_TIP_CHOICES_CHANGED"
  /** WP-2423 item 8 ⑤ D4: some of the table's dishes wait for staff to confirm them first. */
  | "TABLE_ONLINE_PAYMENT_ROUNDS_WAITING"
  /** WP-2423 同桌结账: someone at the table just started paying for some of these dishes. */
  | "TABLE_ONLINE_PAYMENT_DISHES_TAKEN"
  /** WP-2423 同桌结账: staff split this bill; a guest pays one of its parts. */
  | "TABLE_ONLINE_PAYMENT_SPLIT_BY_STAFF"
  | "TABLE_ONLINE_PAYMENT_UNAVAILABLE";
export class DiningTableOnlinePaymentError extends Error {
  constructor(readonly code: DiningTableOnlinePaymentErrorCode) {
    super(code);
    this.name = "DiningTableOnlinePaymentError";
  }
}
const startFailureCodes: ReadonlySet<string> = new Set([
  "AuthenticationRequired",
  "InvalidRequest",
  "Conflict",
  "RateLimited",
  "Unavailable",
  "Unknown",
  "NoAnswer",
]);
const fail = (code: DiningTableOnlinePaymentErrorCode): never => {
  throw new DiningTableOnlinePaymentError(code);
};

export interface TableOnlinePaymentAuthority {
  readonly diningSessionReference: string;
  /** The guest paying (a staff stop uses the guest who started the attempt). */
  readonly guestSessionReference: string | null;
  /** Rechecks the caller in this transaction (guest or staff). */
  allowed(tx: ConsumerTransaction): Promise<boolean>;
  /** The guest's chosen language for dish names on what they read (absent: as stored). */
  readonly displayLocale?: string | null | undefined;
  /** WP-2423 同桌结账: the guest's place at the table ("only what I added"); absent for staff. */
  readonly participantReference?: string | null | undefined;
}

/**
 * WP-2423 同桌结账 (DEC-OWNER-DEFAULTS-2026-11-06): which dishes a guest pays on their phone at a
 * table that pays at the end — "only what I added", dishes they choose (also for others), or the
 * rest of the table once others paid some. Absent: the whole table (or a part staff split).
 */
export type DiningTableGuestPayChoice =
  | { readonly kind: "Mine" }
  | { readonly kind: "Rest" }
  | {
      readonly kind: "Chosen";
      readonly dishes: readonly {
        readonly orderItemReference: string;
        readonly quantity: number;
      }[];
    };
interface Scope {
  readonly tenantReference: string;
  readonly brandReference: string;
  readonly storeReference: string;
}
export interface DiningTableOnlinePaymentOptions {
  readonly scope: Scope;
  readonly providerAccountReference: string;
  readonly environment: "Test" | "Live";
  readonly provider: Pick<
    PaymentProviderAdapter,
    "createIntent" | "retrieveIntent" | "cancelIntent"
  >;
  readonly transactions: { run<T>(work: (tx: ConsumerTransaction) => Promise<T>): Promise<T> };
  readonly now: () => string;
  readonly nextReference: () => string;
}

/** The guest-facing state of the table's payment. */
export interface DiningTableOnlinePaymentView {
  readonly bill: DiningTableBill;
  /** The open attempt this guest can finish (pay with a card, or come back to). */
  readonly attempt: null | {
    readonly onlinePaymentReference: string;
    /** The guest's operation the Provider transaction was created under (internal only). */
    readonly operationReference: string;
    readonly providerIntentReference: string;
    readonly totalMinor: string;
    readonly tipMinor: string;
    readonly mine: boolean;
    /** WP-2423 item 8 ④: the part of a split bill this payment is for (null: the whole table). */
    readonly partNumber: number | null;
  };
  /**
   * M92: this guest's latest finished phone payment, when it was declined (null otherwise), and
   * which part it was for (null: the whole table) — so a declined part is said, not silent.
   */
  readonly lastOwnDeclined?: null | { readonly partNumber: number | null };
  /**
   * WP-2423 同桌结账: what this guest may pay by dish now (null: the table is paid, split by staff,
   * or not at checkout) — the dishes still to pay (those this phone added marked), and what "only
   * what I added" comes to (null when nothing of theirs is left to pay).
   */
  /** WP-2423 同桌结账: the parts of the bill this phone paid for (by dish), by part number. */
  readonly paidByMe: readonly number[];
  /**
   * Batch 56 (v15 b55 live): the payments this phone made on this bill that Payment captured,
   * oldest first — so a guest who paid part of a bill (their dishes, or one of staff's parts) keeps
   * a record of their own payment, also once staff closed the rest. Only this phone's: never
   * another guest's amounts. `samePlan`: the part belongs to the bill's current split.
   */
  readonly ownPayments?: readonly {
    readonly partNumber: number | null;
    readonly samePlan: boolean;
    readonly roundsMinor: string;
    readonly tipMinor: string;
    readonly totalMinor: string;
    readonly paidAt: string;
    /**
     * Batch 57 (WP-2423 Q36): every refund of this payment back to its card, as Payment recorded
     * it, oldest first (append-only: a refused one stays, and a later one is its own entry).
     * Pending: approved, the Provider has not given its final answer; Refunded: the Provider
     * confirmed it; Failed: the Provider refused it, so nothing went back.
     */
    readonly refunds: readonly {
      readonly amountMinor: string;
      readonly status: "Pending" | "Refunded" | "Failed";
      readonly requestedAt: string;
      /** When Payment recorded the Provider's final answer (null while pending). */
      readonly answeredAt: string | null;
    }[];
  }[];
  readonly choices: null | {
    /** The Store's setting: the whole table, or only what this phone added, chosen to start. */
    readonly defaultScope: "WholeTable" | "OwnDishes";
    readonly mine: null | { readonly count: number; readonly amountMinor: string };
    /**
     * v15 b49 live: whether this phone added any dish on the bill (paid, being paid or not), so
     * "only what I added" with nothing left says why: none were theirs, or theirs are taken care of.
     */
    readonly addedAny: boolean;
    /**
     * batch 50: this phone has dishes still to pay, but what they come to can't be worked out on
     * this read (the bill changed under parts already paid), so "only what I added" is off for that
     * reason, not because nothing of theirs is left.
     */
    readonly mineUnavailable: boolean;
    readonly dishes: readonly {
      readonly orderItemReference: string;
      readonly displayName: string;
      readonly roundNumber: number;
      readonly mine: boolean;
      readonly unitMinor: readonly string[];
      readonly unitSubtotalMinor: readonly string[];
    }[];
    /** What is left of each round (a choice taking its last dishes pays exactly this). */
    readonly rounds: readonly {
      readonly roundNumber: number;
      readonly restMinor: string;
      readonly restSubtotalMinor: string;
    }[];
  };
}

/**
 * M92: this guest's latest finished phone payment when it was declined, and which part it was for
 * (null: the whole table). A declined part belongs to the split it was tried on: staff splitting
 * again make a new plan whose parts may reuse the number, and that new part was never tried, so
 * nothing is said about it.
 */
export function lastOwnDeclinedOf(
  attempts: readonly Pick<
    DiningTableOnlinePaymentRecord,
    "outcome" | "guestSessionReference" | "createdAt" | "part"
  >[],
  guestSessionReference: string | null,
  currentSplitPlanReference: string | null,
): { readonly partNumber: number | null } | null {
  if (guestSessionReference === null) return null;
  const lastOwn = attempts
    .filter(
      (attempt) =>
        attempt.outcome !== null && attempt.guestSessionReference === guestSessionReference,
    )
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))[0];
  if (lastOwn?.outcome?.status !== "Failed") return null;
  if (lastOwn.part !== null && lastOwn.part.splitPlanReference !== currentSplitPlanReference)
    return null;
  return Object.freeze({ partNumber: lastOwn.part?.partNumber ?? null });
}

/**
 * WP-2423 同桌结账, batch 64 (v15 b63 live): the parts of the bill's current split that are paid and
 * that this phone paid itself (Payment's rule: its own captured payments for a part of that split),
 * by part number — for every split mode. Another phone's parts are never named.
 */
export function paidByMeOf(
  parts: readonly { readonly partNumber: number; readonly payment: unknown }[],
  attempts: readonly Pick<
    DiningTableOnlinePaymentRecord,
    "guestSessionReference" | "part" | "outcome"
  >[],
  guestSessionReference: string | null,
  splitPlanReference: string | null,
): readonly number[] {
  const mine = diningTablePartsPaidBy(attempts, guestSessionReference, splitPlanReference);
  return Object.freeze(
    parts
      .filter((part) => part.payment !== null && mine.has(part.partNumber))
      .map((part) => part.partNumber),
  );
}

const sha = (value: unknown) =>
  "sha256:" + createHash("sha256").update(canonicalizeRfc8785(value)).digest("hex");
/** The attempt's reference, derived from the guest's operation (a retry finds the same one). */
function attemptReference(operationReference: string) {
  const digest = createHash("sha256")
    .update("DiningTableOnlinePayment:" + operationReference)
    .digest("hex");
  return (
    operationReference.slice(0, 14) +
    "7" +
    digest.slice(0, 3) +
    "-" +
    (8 + (parseInt(digest.slice(3, 4), 16) & 3)).toString(16) +
    digest.slice(4, 7) +
    "-" +
    digest.slice(7, 19)
  );
}
const milliseconds = (value: string) => new Date(Date.parse(value)).toISOString();

export function createDiningTableOnlinePayments(options: DiningTableOnlinePaymentOptions) {
  const scope = options.scope;
  const store = (authority: TableOnlinePaymentAuthority) =>
    createPostgresDiningTableSettlementStore({
      scope,
      authorize: async (tx) =>
        (await authority.allowed(tx as unknown as ConsumerTransaction)) === true,
    });
  const context = (attempt: { onlinePaymentReference: string; operationReference: string }) => ({
    provider: "Stripe" as const,
    environment: options.environment,
    brandReference: scope.brandReference,
    storeReference: scope.storeReference,
    paymentAttemptReference: attempt.onlinePaymentReference,
    operationReference: attempt.operationReference,
  });
  const snapshot = (outcome: PaymentProviderOutcome, attempt: DiningTableOnlinePaymentRecord) =>
    outcome.kind === "Snapshot" &&
    String(outcome.providerIntentReference) === attempt.providerIntentReference
      ? outcome
      : null;
  const bill = async (
    tx: ConsumerTransaction,
    authority: TableOnlinePaymentAuthority,
    record = false,
    lockForPayment = false,
  ): Promise<Awaited<ReturnType<typeof readDiningTableBill>>> =>
    readDiningTableBill(tx, scope, {
      diningSessionReference: authority.diningSessionReference,
      observedAt: milliseconds(options.now()),
      authorize: () => authority.allowed(tx),
      ...(authority.displayLocale ? { displayLocales: [authority.displayLocale] } : {}),
      // WP-2423 DEC-TAX-WHOLE-RECEIPT: before a payment is started, the bill's tax rounding is
      // recorded (system rule).
      ...(record ? { recordTaxRounding: { nextReference: () => options.nextReference() } } : {}),
      ...(lockForPayment ? { lockForPayment: true } : {}),
    });
  const attemptsOf = async (
    tx: ConsumerTransaction,
    authority: TableOnlinePaymentAuthority,
    orderReference: string,
  ) => store(authority).listOnlinePaymentsByOrders(tx, [orderReference]);
  const choicesOf = (
    current: Awaited<ReturnType<typeof readDiningTableBill>>,
    authority: TableOnlinePaymentAuthority,
  ): DiningTableOnlinePaymentView["choices"] => {
    if (
      current.guestChoices === null ||
      current.guestChoices.dishes.length === 0 ||
      current.sessionPhase !== "Closing" ||
      current.waitingRounds.length > 0
    )
      return null;
    const participant = authority.participantReference ?? null;
    const mineUnits = participant === null ? [] : diningTableFreeUnits(current, participant);
    let mine: { count: number; amountMinor: string } | null = null;
    let mineUnavailable = false;
    if (mineUnits.length > 0)
      try {
        mine = {
          count: mineUnits.length,
          amountMinor: diningTableGuestPart(current, mineUnits).part.amountMinor.toString(),
        };
      } catch {
        // Their dishes are unpaid; they just can't be priced as a part on this read.
        mine = null;
        mineUnavailable = true;
      }
    return Object.freeze({
      defaultScope: current.guestChoices.defaultScope,
      mine: mine === null ? null : Object.freeze(mine),
      addedAny:
        participant !== null &&
        [...current.dishAdders.values()].some((adder) => adder === participant),
      mineUnavailable,
      dishes: Object.freeze(
        current.guestChoices.dishes.map((dish) =>
          Object.freeze({
            orderItemReference: dish.orderItemReference,
            displayName: dish.displayName,
            roundNumber: dish.roundNumber,
            mine:
              participant !== null &&
              current.dishAdders.get(dish.orderItemReference) === participant,
            unitMinor: dish.unitMinor,
            unitSubtotalMinor: dish.unitSubtotalMinor,
          }),
        ),
      ),
      rounds: current.guestChoices.rounds,
    });
  };
  const viewOf = (
    current: Awaited<ReturnType<typeof readDiningTableBill>>,
    attempts: readonly DiningTableOnlinePaymentRecord[],
    authority: TableOnlinePaymentAuthority,
    refunds: readonly DiningTableOnlineRefundRecord[] = [],
  ): DiningTableOnlinePaymentView => {
    // This guest's own open payment first; otherwise a whole-table one another guest started.
    const open =
      attempts.find(
        (attempt) =>
          attempt.outcome === null &&
          attempt.guestSessionReference === authority.guestSessionReference,
      ) ?? attempts.find((attempt) => attempt.outcome === null && attempt.part === null);
    // M89 (v15 batch 8): the bill's public fields only, as every staff read sends them. The
    // owner's working rows (the dishes a split is worked out from) hold bigint amounts, which no
    // JSON answer can carry: the staff stop was recorded, then failed to answer.
    const { splitPlanRecord } = current;
    const publicBill = publicBillOf(current);
    return Object.freeze({
      lastOwnDeclined: lastOwnDeclinedOf(
        attempts,
        authority.guestSessionReference,
        splitPlanRecord?.splitPlanReference ?? null,
      ),
      bill: publicBill,
      // Batch 64 (v15 b63 live, M63 A): the paid parts this phone paid itself, from its own
      // captured payments (staff's even split records no guest claim of a part).
      paidByMe: paidByMeOf(
        publicBill.split?.parts ?? [],
        attempts,
        authority.guestSessionReference,
        splitPlanRecord?.splitPlanReference ?? null,
      ),
      choices: choicesOf(current, authority),
      ownPayments: Object.freeze(
        attempts.flatMap((attempt) =>
          authority.guestSessionReference !== null &&
          attempt.guestSessionReference === authority.guestSessionReference &&
          attempt.outcome?.status === "Captured"
            ? [
                Object.freeze({
                  partNumber: attempt.part?.partNumber ?? null,
                  samePlan:
                    attempt.part === null ||
                    attempt.part.splitPlanReference ===
                      (splitPlanRecord?.splitPlanReference ?? null),
                  roundsMinor: attempt.roundsMinor.toString(),
                  tipMinor: attempt.tipMinor.toString(),
                  totalMinor: (attempt.outcome.capturedMinor ?? attempt.totalMinor).toString(),
                  paidAt: attempt.outcome.occurredAt,
                  refunds: Object.freeze(
                    refunds
                      .filter(
                        (refund) =>
                          refund.onlinePaymentReference === attempt.onlinePaymentReference,
                      )
                      .map((refund) =>
                        Object.freeze({
                          amountMinor: refund.amountMinor.toString(),
                          status:
                            refund.outcome === null
                              ? ("Pending" as const)
                              : refund.outcome.status === "Succeeded"
                                ? ("Refunded" as const)
                                : ("Failed" as const),
                          requestedAt: refund.requestedAt,
                          answeredAt: refund.outcome?.recordedAt ?? null,
                        }),
                      ),
                  ),
                }),
              ]
            : [],
        ),
      ),
      attempt:
        open === undefined
          ? null
          : Object.freeze({
              onlinePaymentReference: open.onlinePaymentReference,
              operationReference: open.operationReference,
              providerIntentReference: open.providerIntentReference,
              totalMinor: open.totalMinor.toString(),
              tipMinor: open.tipMinor.toString(),
              mine: open.guestSessionReference === authority.guestSessionReference,
              partNumber: open.part?.partNumber ?? null,
            }),
    });
  };

  /** The owed rounds and what the table pays now (the same rule as staff use at the table). */
  /**
   * WP-2423 item 8 ④: a split bill is paid part by part — the guest's chosen part, its own amount
   * and its tip on its own share before tax; a bill paid whole, the whole table.
   */
  const owedPlan = (
    current: Awaited<ReturnType<typeof readDiningTableBill>>,
    tip: DiningTableTip,
    partNumber: number | null,
    choice: DiningTableGuestPayChoice | null = null,
    participantReference: string | null = null,
  ) => {
    if (current.paymentTiming !== "PayLater" || current.sessionPhase !== "Closing")
      return fail("TABLE_ONLINE_PAYMENT_NOT_CHECKING_OUT");
    if (current.settlement !== null || current.writeOff !== null)
      return fail("TABLE_ONLINE_PAYMENT_ALREADY_PAID");
    // A guest round still waiting for staff is not on the bill yet: staff decide it first.
    if (current.waitingRounds.length > 0) return fail("TABLE_ONLINE_PAYMENT_ROUNDS_WAITING");
    if (!current.consistent) return fail("TABLE_ONLINE_PAYMENT_BILL_CHANGED");
    if (choice !== null) return guestPlan(current, tip, choice, participantReference);
    // WP-2423 同桌结账: another guest started paying by dish while this phone showed the whole
    // table. The table changed: the guest is shown the dishes left (and "the rest of the table").
    if (partNumber === null && current.split?.mode === "ByGuests")
      return fail("TABLE_ONLINE_PAYMENT_BILL_CHANGED");
    if ((current.split === null) !== (partNumber === null))
      return fail("TABLE_ONLINE_PAYMENT_INPUT_INVALID");
    const part =
      current.split === null
        ? null
        : (current.split.parts.find((entry) => entry.partNumber === partNumber) ??
          fail("TABLE_ONLINE_PAYMENT_INPUT_INVALID"));
    if (part !== null && part.payment !== null) return fail("TABLE_ONLINE_PAYMENT_ALREADY_PAID");
    const plan = current.splitPlanRecord ?? null;
    if (part !== null && plan === null) return fail("TABLE_ONLINE_PAYMENT_BILL_CHANGED");
    const owed = current.rounds.filter((round) => !round.paid && round.totalMinor !== "0");
    if (current.orderReference === null || owed.length === 0)
      return fail("TABLE_ONLINE_PAYMENT_NOTHING_OWED");
    const refused = tipRefusal(current.tips, tip);
    if (refused === "TipsOff") return fail("TABLE_ONLINE_PAYMENT_TIPS_OFF");
    if (refused === "TipChoicesChanged") return fail("TABLE_ONLINE_PAYMENT_TIP_CHOICES_CHANGED");
    let tipMinor: bigint;
    try {
      tipMinor = tableTipMinor(
        tip,
        BigInt(part === null ? current.owed.subtotalMinor : part.subtotalMinor),
      );
    } catch {
      return fail("TABLE_ONLINE_PAYMENT_INPUT_INVALID");
    }
    return {
      orderReference: current.orderReference,
      owed,
      roundsMinor: BigInt(part === null ? current.owed.totalMinor : part.amountMinor),
      tipMinor,
      part:
        part === null || plan === null
          ? null
          : { splitPlanReference: plan.splitPlanReference, partNumber: part.partNumber },
      guestPart: null,
    };
  };

  /**
   * WP-2423 同桌结账: the next part guests paying by dish append — this guest's own dishes, the
   * dishes they chose, or the rest — priced on the bill as it stands (DEC-TAX-WHOLE-RECEIPT: the
   * part taking the last of a round takes its rounding), the tip on the part's own share before
   * tax. A bill staff split another way is paid by its parts only.
   */
  const guestPlan = (
    current: Awaited<ReturnType<typeof readDiningTableBill>>,
    tip: DiningTableTip,
    choice: DiningTableGuestPayChoice,
    participantReference: string | null,
  ) => {
    if (current.split !== null && current.split.mode !== "ByGuests")
      return fail("TABLE_ONLINE_PAYMENT_SPLIT_BY_STAFF");
    if (current.split?.paidInFull === true) return fail("TABLE_ONLINE_PAYMENT_ALREADY_PAID");
    const owed = current.rounds.filter((round) => !round.paid && round.totalMinor !== "0");
    if (current.orderReference === null || owed.length === 0 || current.guestChoices === null)
      return fail("TABLE_ONLINE_PAYMENT_NOTHING_OWED");
    let units: { orderItemReference: string; unit: number }[];
    if (choice.kind === "Mine") {
      if (participantReference === null) return fail("TABLE_ONLINE_PAYMENT_INPUT_INVALID");
      units = diningTableFreeUnits(current, participantReference);
    } else if (choice.kind === "Rest") units = diningTableFreeUnits(current, null);
    else {
      const free = diningTableFreeUnits(current, null);
      units = [];
      for (const dish of choice.dishes) {
        const left = free.filter((unit) => unit.orderItemReference === dish.orderItemReference);
        // Someone at the table took some of these dishes meanwhile (or they are not on the bill).
        if (left.length < dish.quantity) return fail("TABLE_ONLINE_PAYMENT_DISHES_TAKEN");
        units.push(...left.slice(0, dish.quantity));
      }
    }
    if (units.length === 0) return fail("TABLE_ONLINE_PAYMENT_NOTHING_OWED");
    let chosen: ReturnType<typeof diningTableGuestPart>;
    try {
      chosen = diningTableGuestPart(current, units);
    } catch {
      return fail("TABLE_ONLINE_PAYMENT_BILL_CHANGED");
    }
    const refused = tipRefusal(current.tips, tip);
    if (refused === "TipsOff") return fail("TABLE_ONLINE_PAYMENT_TIPS_OFF");
    if (refused === "TipChoicesChanged") return fail("TABLE_ONLINE_PAYMENT_TIP_CHOICES_CHANGED");
    let tipMinor: bigint;
    try {
      tipMinor = tableTipMinor(tip, chosen.part.subtotalMinor);
    } catch {
      return fail("TABLE_ONLINE_PAYMENT_INPUT_INVALID");
    }
    return {
      orderReference: current.orderReference,
      owed,
      roundsMinor: chosen.part.amountMinor,
      tipMinor,
      part: null,
      guestPart: {
        choice: choice.kind,
        chosen,
        plan: current.splitPlanRecord,
        billMinor: BigInt(current.owed.totalMinor),
      },
    };
  };

  /**
   * Records what the Provider reports for an attempt; a capture becomes the table's settlement.
   * Returns false when the Provider has no final answer yet.
   */
  const recordOutcome = async (
    authority: TableOnlinePaymentAuthority,
    attempt: DiningTableOnlinePaymentRecord,
    outcome: NonNullable<ReturnType<typeof snapshot>>,
    actor: { type: "System" } | { type: "User"; reference: string },
  ) => {
    const status =
      outcome.status === "Captured"
        ? ("Captured" as const)
        : outcome.status === "Failed"
          ? ("Failed" as const)
          : outcome.status === "Cancelled"
            ? ("Cancelled" as const)
            : null;
    if (status === null) return false;
    if (
      status === "Captured" &&
      (outcome.capturedAmount.amountMinor !== attempt.totalMinor ||
        outcome.capturedAmount.currencyCode !== "CAD" ||
        outcome.providerTransactionReference === null)
    )
      return fail("TABLE_ONLINE_PAYMENT_UNAVAILABLE");
    await options.transactions.run(async (tx) => {
      const recordedAt = milliseconds(options.now());
      const occurredAt =
        milliseconds(outcome.observedAt) > recordedAt
          ? recordedAt
          : milliseconds(outcome.observedAt);
      const owner = store(authority);
      await owner.recordOnlinePaymentOutcome(tx, {
        onlinePaymentReference: attempt.onlinePaymentReference,
        orderReference: attempt.orderReference,
        status,
        capturedMinor: status === "Captured" ? attempt.totalMinor : null,
        providerTransactionReference:
          status === "Captured" ? String(outcome.providerTransactionReference) : null,
        occurredAt,
        recordedAt,
        auditReference: options.nextReference(),
        correlationReference: attempt.operationReference,
        actor,
      });
      if (status !== "Captured") return;
      const current = await bill(tx, authority);
      if (current.settlement !== null) return;
      const owed = current.rounds.filter((round) => !round.paid && round.totalMinor !== "0");
      // WP-2423 item 8 ④: a part's capture pays exactly that part's slices of the rounds.
      const planPart =
        attempt.part === null
          ? null
          : ((current.splitPlanRecord?.splitPlanReference === attempt.part.splitPlanReference
              ? current.splitPlanRecord.parts.find(
                  (entry) => entry.partNumber === attempt.part?.partNumber,
                )
              : undefined) ?? fail("TABLE_ONLINE_PAYMENT_BILL_CHANGED"));
      if (
        planPart === null
          ? BigInt(current.owed.totalMinor) !== attempt.roundsMinor
          : planPart.amountMinor !== attempt.roundsMinor
      )
        return fail("TABLE_ONLINE_PAYMENT_BILL_CHANGED");
      const roundOf = new Map(current.rounds.map((round) => [round.orderBatchReference, round]));
      const [saved] = await owner
        .listOnlinePaymentsByOrders(tx, [attempt.orderReference])
        .then((all) =>
          all.filter((entry) => entry.onlinePaymentReference === attempt.onlinePaymentReference),
        );
      await owner.record(tx, {
        // WP-2423 item 8 ⑨: a merged table's rounds stay on their own Order.
        roundOrders: roundOrdersOf(current.rounds),
        settlementReference: options.nextReference(),
        operationReference: attempt.operationReference,
        intentDigest: attempt.intentDigest,
        diningSessionReference: attempt.diningSessionReference,
        orderReference: attempt.orderReference,
        method: "Online",
        rounds:
          planPart === null
            ? owed.map((round) => ({
                orderBatchReference: round.orderBatchReference,
                submissionReference: round.submissionReference,
                sequence: round.roundNumber,
                roundMinor: BigInt(round.totalMinor),
              }))
            : planPart.slices.map((slice) => {
                const round =
                  roundOf.get(slice.orderBatchReference) ??
                  fail("TABLE_ONLINE_PAYMENT_BILL_CHANGED");
                return {
                  orderBatchReference: slice.orderBatchReference,
                  submissionReference: round.submissionReference,
                  sequence: round.roundNumber,
                  roundMinor: slice.roundMinor,
                };
              }),
        ...(attempt.part === null ? {} : { part: attempt.part }),
        tipMinor: attempt.tipMinor,
        tenderedMinor: null,
        environment: options.environment,
        slipReference: null,
        recordingReason: "AtTable",
        takenAt: saved?.outcome?.occurredAt ?? occurredAt,
        recordedAt,
        // The guest's online payment is recorded by the System; the guest is not a staff actor.
        actorReference: attempt.guestSessionReference,
        auditReference: options.nextReference(),
        correlationReference: attempt.operationReference,
        onlinePaymentReference: attempt.onlinePaymentReference,
      });
      // b39: the table's "ready to pay" call closes with the payment that completed the bill
      // (the guest paid on their phone: closed by the System, no staff member named).
      await closeReadyToPayCallWhenPaid(
        tx,
        scope,
        await bill(tx, authority),
        {
          diningSessionReference: attempt.diningSessionReference,
          operationReference: attempt.operationReference,
          actorReference: null,
          observedAt: recordedAt,
        },
        () => authority.allowed(tx),
      );
    });
    return true;
  };

  /** Asks the Provider about the open attempt and records any final answer. */
  const refreshOpen = async (
    authority: TableOnlinePaymentAuthority,
    stop: { actor: { type: "System" } | { type: "User"; reference: string } } | null,
  ) => {
    // WP-2423 item 8 ④: guests may be paying different parts at once — ask about each.
    const open = await options.transactions.run(async (tx) => {
      const current = await bill(tx, authority);
      if (current.orderReference === null) return [];
      return (await attemptsOf(tx, authority, current.orderReference)).filter(
        (attempt) => attempt.outcome === null,
      );
    });
    for (const found of open) await refreshOne(authority, found, stop);
  };
  const refreshOne = async (
    authority: TableOnlinePaymentAuthority,
    found: DiningTableOnlinePaymentRecord,
    stop: { actor: { type: "System" } | { type: "User"; reference: string } } | null,
  ) => {
    const request = {
      context: context(found),
      providerIntentReference: found.providerIntentReference,
    };
    let reported = snapshot(
      await options.provider.retrieveIntent(
        createRetrieveIntentRequest({
          operation: "RetrieveIntent",
          purpose: "RetrievePaymentIntent",
          ...request,
        } as never),
      ),
      found,
    );
    const actor = stop?.actor ?? { type: "System" as const };
    if (reported !== null && (await recordOutcome(authority, found, reported, actor))) return;
    if (stop === null) return;
    // Staff stop an attempt the guest gave up on: cancel it with the Provider, then record what
    // the Provider says (a payment the guest did finish meanwhile is still recorded as paid).
    reported = snapshot(
      await options.provider.cancelIntent(
        createCancelIntentRequest({
          operation: "CancelIntent",
          purpose: "CancelPaymentIntent",
          idempotencyKey: "dining-table-online-cancel:" + found.onlinePaymentReference,
          ...request,
        } as never),
      ),
      found,
    );
    if (reported === null || !(await recordOutcome(authority, found, reported, actor)))
      return fail("TABLE_ONLINE_PAYMENT_STILL_PROCESSING");
  };

  const read = (authority: TableOnlinePaymentAuthority) =>
    options.transactions.run(async (tx) => {
      const current = await bill(tx, authority);
      const attempts =
        current.orderReference === null
          ? []
          : await attemptsOf(tx, authority, current.orderReference);
      // Batch 57 (Q36): refunds of this phone's own captured payments (Payment's table refund
      // records, the same the table's receipt and staff read), only when it paid something here.
      const paidHere =
        current.orderReference !== null &&
        authority.guestSessionReference !== null &&
        attempts.some(
          (attempt) =>
            attempt.guestSessionReference === authority.guestSessionReference &&
            attempt.outcome?.status === "Captured",
        );
      const refunds =
        paidHere && current.orderReference !== null
          ? await store(authority).listOnlineRefundsByOrders(tx, [current.orderReference])
          : [];
      return viewOf(current, attempts, authority, refunds);
    });

  return Object.freeze({
    read,
    /**
     * The guest pays the whole table: the bill as it stands and the tip chosen once. Coming back
     * (same operation, or this guest's own open attempt) returns the same attempt.
     */
    async start(
      authority: TableOnlinePaymentAuthority,
      command: {
        readonly operationReference: string;
        readonly tip: DiningTableTip;
        /** WP-2423 item 8 ④: the part of a split bill this guest pays (null: the whole table). */
        readonly partNumber?: number | null;
        /** WP-2423 同桌结账: the dishes this guest pays (absent: the whole table or a part). */
        readonly choice?: DiningTableGuestPayChoice | null;
      },
    ): Promise<DiningTableOnlinePaymentView> {
      const partNumber = command.partNumber ?? null;
      const choice = command.choice ?? null;
      if (choice !== null && partNumber !== null) return fail("TABLE_ONLINE_PAYMENT_INPUT_INVALID");
      const participant = authority.participantReference ?? null;
      if (authority.guestSessionReference === null)
        return fail("TABLE_ONLINE_PAYMENT_INPUT_INVALID");
      // An earlier attempt may have finished with the Provider meanwhile.
      await refreshOpen(authority, null);
      const intentDigest = sha({
        kind: "DiningTableOnlinePayment/v1",
        diningSessionReference: authority.diningSessionReference,
        tip: command.tip,
        ...(partNumber === null ? {} : { partNumber }),
        ...(choice === null ? {} : { choice }),
      });
      const plan = await options.transactions.run(async (tx) => {
        const current = await bill(tx, authority, true);
        const attempts =
          current.orderReference === null
            ? []
            : await attemptsOf(tx, authority, current.orderReference);
        const same = attempts.find(
          (attempt) => attempt.operationReference === command.operationReference,
        );
        if (same !== undefined) {
          if (same.intentDigest !== intentDigest) return fail("TABLE_ONLINE_PAYMENT_INPUT_INVALID");
          return { view: viewOf(current, attempts, authority) };
        }
        // This guest finishes (or comes back to) their own open payment first. Another guest's
        // open payment blocks the same part, or everything when either is for the whole table.
        const open = attempts.filter((attempt) => attempt.outcome === null);
        if (
          open.some((attempt) => attempt.guestSessionReference === authority.guestSessionReference)
        )
          return { view: viewOf(current, attempts, authority) };
        // Guests paying by dish: another guest's part takes only its own dishes.
        if (
          open.some(
            (attempt) =>
              attempt.part === null ||
              (choice === null && (partNumber === null || attempt.part.partNumber === partNumber)),
          )
        )
          return fail("TABLE_ONLINE_PAYMENT_ANOTHER_GUEST_PAYING");
        return { plan: owedPlan(current, command.tip, partNumber, choice, participant) };
      });
      if ("view" in plan) return plan.view;
      const onlinePaymentReference = attemptReference(command.operationReference);
      const attempt = { onlinePaymentReference, operationReference: command.operationReference };
      const totalMinor = plan.plan.roundsMinor + plan.plan.tipMinor;
      // DEC-PAYMENT-START-FAILURE-ALERT (gap G14): a start the provider did not create is recorded
      // (when, and its normalized answer), so the Store's alert board can tell staff when guests'
      // phone payments keep failing. Nothing was charged; recording it never changes the answer.
      const startFailed = (code: string) =>
        options.transactions
          .run((tx) =>
            recordDiningTableOnlinePaymentStartFailure(tx, options.scope, {
              startFailureReference: options.nextReference(),
              failureCode: startFailureCodes.has(code)
                ? (code as OnlinePaymentStartFailureCode)
                : "Unknown",
              occurredAt: milliseconds(options.now()),
            }),
          )
          .catch(() => undefined);
      let created: PaymentProviderOutcome;
      try {
        created = await options.provider.createIntent(
          createCreateIntentRequest({
            operation: "CreateIntent",
            purpose: "CreatePaymentIntent",
            context: context(attempt),
            idempotencyKey: "dining-table-online:" + onlinePaymentReference,
            paymentMethod: "OnlineCard",
            captureMode: "Automatic",
            amount: { amountMinor: totalMinor, currencyCode: "CAD" },
          } as never),
        );
      } catch (error) {
        await startFailed("NoAnswer");
        throw error;
      }
      if (created.kind !== "Snapshot") {
        // A card the bank declined is the guest's, not the Store's.
        if (created.code !== "Declined") await startFailed(created.code);
        return fail("TABLE_ONLINE_PAYMENT_UNAVAILABLE");
      }
      try {
        await options.transactions.run(async (tx) => {
          // The bill may have changed while the Provider answered: what is owed must still be it
          // (read under the bill's fence, so a staff "Send to kitchen" can't change it meanwhile).
          const current = await bill(tx, authority, false, true);
          const again = owedPlan(current, command.tip, partNumber, choice, participant);
          // WP-2423 同桌结账: the dishes are still the ones the guest saw (no one took them meanwhile).
          if (
            again.guestPart !== null &&
            JSON.stringify(plan.plan.guestPart?.chosen.units ?? null) !==
              JSON.stringify(again.guestPart.chosen.units)
          )
            return fail("TABLE_ONLINE_PAYMENT_DISHES_TAKEN");
          if (again.roundsMinor !== plan.plan.roundsMinor || again.tipMinor !== plan.plan.tipMinor)
            return fail("TABLE_ONLINE_PAYMENT_BILL_CHANGED");
          let part = again.part;
          if (again.guestPart !== null) {
            const existing = again.guestPart.plan;
            const appended = await store(authority).appendGuestSplitPart(tx, {
              createPlan: existing === null ? { billMinor: again.guestPart.billMinor } : null,
              splitPlanReference: existing?.splitPlanReference ?? options.nextReference(),
              operationReference: command.operationReference,
              intentDigest,
              diningSessionReference: authority.diningSessionReference,
              orderReference: again.orderReference,
              part: again.guestPart.chosen.part,
              units: again.guestPart.chosen.units,
              completesBill: again.guestPart.chosen.completesBill,
              choice: again.guestPart.choice,
              actor: {
                type: "Guest",
                guestSessionReference: authority.guestSessionReference as string,
              },
              roundOrders: roundOrdersOf(current.rounds),
              recordedAt: milliseconds(options.now()),
              auditReference: options.nextReference(),
              correlationReference: command.operationReference,
            });
            part = appended.part;
          }
          await store(authority).recordOnlinePayment(tx, {
            onlinePaymentReference,
            operationReference: command.operationReference,
            intentDigest,
            diningSessionReference: authority.diningSessionReference,
            orderReference: again.orderReference,
            guestSessionReference: authority.guestSessionReference as string,
            roundsMinor: again.roundsMinor,
            tipMinor: again.tipMinor,
            providerAccountReference: options.providerAccountReference,
            environment: options.environment,
            providerIntentReference: String(created.providerIntentReference),
            createdAt: milliseconds(options.now()),
            auditReference: options.nextReference(),
            ...(part === null ? {} : { part }),
          });
        });
      } catch (error) {
        // Staff took a payment, another guest started paying, or the bill changed meanwhile:
        // nothing may be charged on this Provider transaction.
        await options.provider
          .cancelIntent(
            createCancelIntentRequest({
              operation: "CancelIntent",
              purpose: "CancelPaymentIntent",
              context: context(attempt),
              idempotencyKey: "dining-table-online-cancel:" + onlinePaymentReference,
              providerIntentReference: created.providerIntentReference,
            } as never),
          )
          .catch(() => undefined);
        if (error instanceof DiningTableOnlinePaymentError) throw error;
        const message = String((error as { message?: unknown } | null)?.message ?? "");
        return fail(
          /already paid|written off/u.test(message)
            ? "TABLE_ONLINE_PAYMENT_ALREADY_PAID"
            : /already paying/u.test(message)
              ? "TABLE_ONLINE_PAYMENT_ANOTHER_GUEST_PAYING"
              : // Two phones chose the same dishes at once: the database kept the first.
                choice !== null &&
                  /split plan parts do not match|not the plan's next part|current split/u.test(
                    message,
                  )
                ? "TABLE_ONLINE_PAYMENT_DISHES_TAKEN"
                : "TABLE_ONLINE_PAYMENT_UNAVAILABLE",
        );
      }
      return read(authority);
    },
    /** What the Provider says about the open attempt (after the guest paid, failed or came back). */
    async refresh(authority: TableOnlinePaymentAuthority) {
      await refreshOpen(authority, null);
      return read(authority);
    },
    /**
     * Staff stop the attempt a guest gave up on (recording a payment the guest did finish). M89:
     * only the record; it resolves once what the Provider said is recorded, so a caller can tell
     * a stop that was recorded from one that was not before it reads the bill again.
     */
    async stopAndRecord(authority: TableOnlinePaymentAuthority, actorReference: string) {
      const stop = { actor: { type: "User" as const, reference: actorReference } };
      const openOf = () =>
        options.transactions.run(async (tx) => {
          const current = await bill(tx, authority);
          if (current.orderReference === null) return [];
          return (await attemptsOf(tx, authority, current.orderReference))
            .filter((attempt) => attempt.outcome === null)
            .map((attempt) => attempt.onlinePaymentReference);
        });
      const open = await options.transactions.run(async (tx) => {
        const current = await bill(tx, authority);
        if (current.orderReference === null) return [];
        return (await attemptsOf(tx, authority, current.orderReference)).filter(
          (attempt) => attempt.outcome === null,
        );
      });
      // M89 (v15 batch 5): each open phone payment is stopped on its own; one whose answer was lost
      // does not keep the others open.
      let failure: unknown = null;
      for (const found of open)
        await refreshOne(authority, found, stop).catch((error: unknown) => {
          failure ??= error;
        });
      if (failure === null) return;
      // Still being processed: the guest may be paying right now (staff try again shortly).
      if (
        failure instanceof DiningTableOnlinePaymentError &&
        failure.code === "TABLE_ONLINE_PAYMENT_STILL_PROCESSING"
      )
        throw failure;
      // The Provider's reply was lost or a step after it failed. What counts is the record: when
      // every payment that was open now has its outcome (stopped by staff, by the guest's phone or
      // by the Provider, or paid meanwhile), the stop is done. Otherwise it is "try again".
      const after = await openOf().catch(() => null);
      if (after === null) throw failure;
      const stillOpen = new Set(after);
      if (open.some((found) => stillOpen.has(found.onlinePaymentReference))) throw failure;
    },
    /** The record, then the bill. */
    async stop(authority: TableOnlinePaymentAuthority, actorReference: string) {
      await refreshOpen(authority, { actor: { type: "User", reference: actorReference } });
      return read(authority);
    },
  });
}
