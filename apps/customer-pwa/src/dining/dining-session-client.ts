import { boundedFetch } from "../network/bounded-fetch.js";
import { withNameLocale } from "../i18n/i18n.js";
import {
  captureCustomerCsrfContext,
  getCustomerCsrfCredential,
  getMovedTableLabel,
  getMovedTableMerged,
  getMovedTableNothingOrdered,
  getSettledTableLabel,
  getEmptyTableLabel,
  getEmptyTableClosedByStaff,
  setTablePaymentTiming,
} from "../session/customer-transaction-context.js";

/** WP-2423 Q8 (CUST-DINE-IN-SESSION): the table's shared, read-only view for a joined guest. */
export interface DiningMoney {
  readonly amountMinor: string;
  readonly currencyCode: string;
}
export type DiningRoundStatus =
  | "AwaitingPayment"
  | "PaymentFailed"
  | "NotPaidCancelled"
  | "StoreCancelled"
  | "Received"
  | "Queued"
  | "Preparing"
  | "Ready"
  | "Serving"
  | "Served"
  /** WP-2423 item 8 ⑤: waits for staff before it goes to the kitchen (not owed yet). */
  | "WaitingForStaff";
export type DiningRoundPayment =
  | "Paid"
  | "Awaiting"
  | "Failed"
  | "NotCharged"
  | "Refunded"
  | "RefundPending"
  /** DEC-DINE-IN-PAY-LATER: in the kitchen; paid with the table's bill at the end. */
  | "OnTableBill";
export type DiningWaitingReason = "FirstOrder" | "PhoneRapid" | "TableRapid";
export type DiningCancellationReason =
  "CustomerRequest" | "SoldOut" | "StoreError" | "DuplicateOrder" | "GuestLeft";

/** b13: a bill or one round of it, as printed; the lines add up (checked when read). */
export interface DiningBillLines {
  readonly items: DiningMoney;
  readonly takenOff: DiningMoney;
  readonly pointsUsed: DiningMoney;
  readonly subtotal: DiningMoney;
  readonly tax: DiningMoney;
  readonly total: DiningMoney;
}
export interface DiningRound {
  readonly roundNumber: number;
  /** WP-2423 Q7 slice 2: "Staff" — a round staff entered for the table. */
  readonly orderedBy: "You" | "AnotherGuest" | "Staff";
  readonly submittedAt: string;
  readonly status: DiningRoundStatus;
  readonly payment: DiningRoundPayment;
  readonly cancelsAt: string | null;
  readonly storeCancellationReason: DiningCancellationReason | null;
  /** WP-2423 item 8 ⑤: why the round waits for staff (status WaitingForStaff). */
  readonly waitingReason?: DiningWaitingReason;
  /** v15 2026-10-29: the round is only the per-head tea staff added (absent: not). */
  readonly tea?: true;
  /** b39 review: a merged table's round — the table it was ordered at (absent: this table). */
  readonly fromTable?: string;
  /** WP-2423 item 8b: every item of the round is a charge, not a dish (absent: not). */
  readonly charge?: true;
  /** M41: a paid round the store has not accepted yet (absent: not). */
  readonly awaitingStore?: true;
  /**
   * v15 batch-5: present (true) for a round cancelled unpaid because the guest paying for it
   * stopped before paying; its dishes went back to the table's cart.
   */
  readonly stoppedBeforePaying?: true;
  readonly items: readonly {
    readonly displayName: string;
    readonly quantity: number;
    readonly servedQuantity: number;
    readonly cancelled: boolean;
    readonly lineTotal: DiningMoney;
    /** WP-2423 D5: the item's price before tax (every item has it, or none does). */
    readonly priceBeforeTax?: DiningMoney;
    /** WP-2423 Q26: the kitchen is making this item again. */
    readonly beingRemade?: boolean;
    /** b25 final: staff took this dish off the table's bill before it was charged. */
    readonly takenOff?: true;
    /** b39: taken off because it sold out (only with `takenOff`). */
    readonly soldOut?: true;
    /** M91: where the dish is (absent for a cancelled dish or a charge). */
    readonly progress?: "Waiting" | "Making" | "Ready" | "Served";
    /**
     * WP-2423 item 8 ③ (Owner decision 13): the published menu item and options "Order again"
     * adds to this guest's own cart; absent when it can't be read.
     */
    readonly orderAgain?: DiningOrderAgain;
  }[];
  /** WP-2423 D5: the round's items before tax and their tax (with priceBeforeTax). */
  readonly subtotal?: DiningMoney;
  readonly tax?: DiningMoney;
  readonly itemsTotal: DiningMoney;
  /** b13: a round on the table's bill, as the bill prints it (after comps, tax worked once). */
  readonly bill?: DiningBillLines;
  /**
   * v15 b20: what went back for this round's dishes staff cancelled after it was paid — confirmed
   * (`refunded`) or on its way (`refundPending`); each absent while nothing.
   */
  readonly refunded?: DiningMoney;
  readonly refundPending?: DiningMoney;
  /**
   * Batch 60 (v15 b58/b59 known limit): a Paid round whose own payment (by dish, or the whole
   * table's one payment) staff then gave back, all of it or some of this round's money (a payment
   * for several rounds only partly given back marks no round). `yourPaidAfterRefunds`: only on the
   * phone whose own payment for this round was given back, what it came to after refunds.
   */
  /**
   * Batch 75 (v15 b74 live, B74G A): staff took this round at the table on the card machine or in
   * cash; a cancelled one is refunded on the machine or given back in cash, never to a card
   * online. Absent: paid on a phone (or not paid).
   */
  readonly paidWith?: "CardMachine" | "Cash";
  /** Batch 75: a cash round's rounding to the nickel (never zero): what the drawer took. */
  readonly cashRounding?: DiningMoney;
  readonly paymentRefund?: {
    readonly state: "Partly" | "Full";
    readonly yourPaidAfterRefunds?: DiningMoney;
  };
  /**
   * Batch 61 (v15 b60 live, CRT60 D): on a bill staff closed, a round still on it that guests
   * paying by dish paid some of (absent: nobody paid any of it).
   */
  readonly partlyPaid?: true;
}

export interface DiningOrderAgain {
  readonly sellableReference: string;
  readonly optionSelections: readonly {
    readonly optionReference: string;
    readonly quantity: number;
  }[];
}

const menuReference = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;

function orderAgain(value: unknown): DiningOrderAgain {
  const entry = record(value, ["sellableReference", "optionSelections"]);
  if (
    typeof entry.sellableReference !== "string" ||
    !menuReference.test(entry.sellableReference) ||
    !Array.isArray(entry.optionSelections) ||
    entry.optionSelections.length > 50
  )
    return invalid();
  return Object.freeze({
    sellableReference: entry.sellableReference,
    optionSelections: Object.freeze(
      entry.optionSelections.map((raw: unknown) => {
        const option = record(raw, ["optionReference", "quantity"]);
        if (
          typeof option.optionReference !== "string" ||
          !menuReference.test(option.optionReference)
        )
          return invalid();
        return Object.freeze({
          optionReference: option.optionReference,
          quantity: count(option.quantity, 1),
        });
      }),
    ),
  });
}

export interface DiningSessionView {
  readonly tableLabel: string | null;
  readonly orderNumber: string | null;
  readonly checkedAt: string;
  /**
   * DEC-DINE-IN-PAY-LATER: PayLater — rounds go to the kitchen when sent and the table pays once
   * at the end; PayFirst — each round is paid as it is sent (also from an older server).
   */
  readonly paymentTiming: "PayFirst" | "PayLater";
  /** DEC-DINING-GUEST-TABLE-START: a guest started this table; nobody brings the dishes over. */
  readonly startedByGuest?: true;
  /** WP-2423 table-move-payment: staff moved the party after this phone joined (a label). */
  readonly movedFromTableLabel?: string;
  readonly rounds: readonly DiningRound[];
  readonly summary: null | {
    readonly paid: DiningMoney;
    /**
     * Batch 58 (v15 b57 live): once staff gave back any of the table's payments, what the table
     * paid after those refunds (a table fact, never whose refund); absent before.
     */
    readonly paidAfterRefunds?: DiningMoney;
    readonly refunded: DiningMoney;
    readonly refundPending: DiningMoney;
    /**
     * Batch 75 (v15 b74 live, B74G A): of `refundPending`, the cash staff still give back and the
     * card-machine refunds they still make (each absent while nothing); the rest is on its way.
     */
    readonly cashToGiveBack?: DiningMoney;
    readonly cardMachineToRefund?: DiningMoney;
    /**
     * Batch 76 (polish 75): of `refunded`, the cash staff gave back from the drawer (absent while
     * nothing); said as "Cash given back", never "Refunded".
     */
    readonly cashGivenBack?: DiningMoney;
    /**
     * WP-2423 item 8 ⑦ 4b-3: the per-head tea on the bill (staff's; guests don't add it); item 8b:
     * the Store's own name for it, when sent.
     */
    readonly teaCharge?: {
      readonly perGuest: DiningMoney;
      readonly guests: number;
      readonly name?: string;
    };
    readonly due: DiningMoney;
    /** DEC-DINE-IN-PAY-LATER: the tip and cash rounding of the table's one payment, once paid. */
    readonly tableTip?: DiningMoney;
    readonly cashRounding?: DiningMoney;
    /**
     * WP-2423 item 8 ④: the table pays in parts — how many, and how many are paid. Count null:
     * guests are paying by dish (no fixed number of parts).
     */
    readonly splitParts?: {
      readonly count: number | null;
      readonly paid: number;
      /**
       * Batch 59 (v15 b58 live): of the parts paid, how many staff gave back in full (absent:
       * none). Such a part is not called paid.
       */
      readonly refunded?: number;
    };
    /** WP-2423 取舍 18: what points took off the bill, tax included. */
    readonly pointsUsed?: DiningMoney;
    /** v15 2026-11-02: what staff took off (comps, discounts), tax included. */
    readonly takenOff?: DiningMoney;
    readonly closedByStaff?: true;
    /** v15 2026-11-02: the bill's tax rounding, so the lines add up to what is to pay. */
    readonly taxRounding?: DiningMoney;
    /**
     * b13 (DEC-TAX-WHOLE-RECEIPT): the whole bill as staff checkout and the paid bill print it:
     * dishes before tax, what was taken off and points (before tax), subtotal, one tax, total.
     */
    readonly bill?: DiningBillLines;
    /** WP-2423 D5: what the table ordered: items before tax, tax and total including tax. */
    readonly ordered?: {
      readonly subtotal: DiningMoney;
      readonly tax: DiningMoney;
      readonly total: DiningMoney;
    };
  };
}

/** "processing": the table's first round was just sent and its order is still being prepared. */
/** "moved" (WP-2423 item 8 ⑧): staff moved the party to `tableLabel` after this phone joined. */
/** "settled": the table was closed and its bill settled while this phone's guest sat at it. */
/** "ended-empty" (batch 45): staff closed the table with nothing ordered; nothing was charged. */
/** "ended-closed" (batch 55 review): staff closed the bill when the guests left (no receipt). */
export type DiningSessionClientErrorCode =
  | "not-joined"
  | "processing"
  | "moved"
  | "settled"
  | "ended-empty"
  | "ended-closed"
  | "unavailable";
export class DiningSessionClientError extends Error {
  constructor(
    readonly code: DiningSessionClientErrorCode,
    readonly tableLabel: string | null = null,
    /** WP-2423 item 8 ⑨: staff merged the party into the party at `tableLabel`. */
    readonly merged = false,
    /** v15 b17 review: "processing": how long the server asked to wait before reading again. */
    readonly retryAfterSeconds = 2,
    /** Batch 46: "moved": the party had ordered nothing at its own table. */
    readonly nothingOrdered = false,
    /** Batch 55 review: "ended-closed": whether anything was paid before staff closed it. */
    readonly closedPaid: "Nothing" | "Some" | "Refunded" = "Nothing",
  ) {
    super("dining session is " + code);
    this.name = "DiningSessionClientError";
  }
}

export interface DiningSessionClient {
  load(signal?: AbortSignal): Promise<DiningSessionView>;
}

/**
 * Batch 41 (v15 b40 live): a round is written when its payment starts, and the table's order
 * view takes it within about a second; a read in between is answered "still being prepared"
 * (503, Retry-After). A page that reads the table once (how it pays, what it has ordered, where
 * staff moved it) waits as asked and reads again, quietly, a few times, instead of taking that
 * one answer as a failure. Any other answer, or an aborted read, ends it at once.
 */
export async function loadTableQuietly(
  client: DiningSessionClient,
  signal: AbortSignal,
  tries = 5,
): Promise<DiningSessionView> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await client.load(signal);
    } catch (error) {
      if (
        attempt >= tries ||
        signal.aborted ||
        !(error instanceof DiningSessionClientError) ||
        error.code !== "processing"
      )
        throw error;
      const waitMs = error.retryAfterSeconds * 1000;
      await new Promise<void>((resolve, reject) => {
        const done = () => {
          clearTimeout(timer);
          reject(new DOMException("The table read was stopped.", "AbortError"));
        };
        const timer = setTimeout(() => {
          signal.removeEventListener("abort", done);
          resolve();
        }, waitMs);
        signal.addEventListener("abort", done, { once: true });
      });
    }
  }
}

const credential = /^[A-Za-z0-9_-]{43}$/u;
const instant = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/u;
const safeText = /^[^\p{Cc}\p{Cf}<>]{1,200}$/u;
const statuses: readonly DiningRoundStatus[] = [
  "AwaitingPayment",
  "PaymentFailed",
  "NotPaidCancelled",
  "StoreCancelled",
  "Received",
  "Queued",
  "Preparing",
  "Ready",
  "Serving",
  "Served",
  "WaitingForStaff",
];
const payments: readonly DiningRoundPayment[] = [
  "Paid",
  "Awaiting",
  "Failed",
  "NotCharged",
  "Refunded",
  "RefundPending",
  "OnTableBill",
];
const reasons: readonly DiningCancellationReason[] = [
  "CustomerRequest",
  "SoldOut",
  "StoreError",
  "DuplicateOrder",
  "GuestLeft",
];

function invalid(): never {
  throw new DiningSessionClientError("unavailable");
}
function record(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (
    value === null ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Object.prototype
  )
    return invalid();
  const own = Object.keys(value);
  if (own.length !== keys.length || own.some((key) => !keys.includes(key))) return invalid();
  return value as Record<string, unknown>;
}
function text(value: unknown): string {
  return typeof value === "string" && safeText.test(value) ? value : invalid();
}
function time(value: unknown): string {
  return typeof value === "string" && instant.test(value) && Number.isFinite(Date.parse(value))
    ? value
    : invalid();
}
function count(value: unknown, minimum: number): number {
  return Number.isSafeInteger(value) && (value as number) >= minimum && (value as number) <= 999
    ? (value as number)
    : invalid();
}
function money(value: unknown): DiningMoney {
  const raw = record(value, ["amountMinor", "currencyCode"]);
  if (
    typeof raw.amountMinor !== "string" ||
    !/^(?:0|-?[1-9][0-9]{0,18})$/u.test(raw.amountMinor) ||
    typeof raw.currencyCode !== "string" ||
    !/^[A-Z]{3}$/u.test(raw.currencyCode)
  )
    return invalid();
  return Object.freeze({ amountMinor: raw.amountMinor, currencyCode: raw.currencyCode });
}
/**
 * b13: a bill's lines as printed. A malformed value fails the read; lines that do not add up are
 * not shown (null: the page says the bill as before), never the whole table page unavailable.
 */
function billLines(value: unknown): DiningBillLines | null {
  const entry = record(value, ["items", "takenOff", "pointsUsed", "subtotal", "tax", "total"]);
  const lines = Object.freeze({
    items: money(entry.items),
    takenOff: money(entry.takenOff),
    pointsUsed: money(entry.pointsUsed),
    subtotal: money(entry.subtotal),
    tax: money(entry.tax),
    total: money(entry.total),
  });
  const minor = (key: keyof DiningBillLines) => BigInt(lines[key].amountMinor);
  if (Object.values(lines).some((line) => BigInt(line.amountMinor) < 0n)) return invalid();
  if (
    minor("items") - minor("takenOff") - minor("pointsUsed") !== minor("subtotal") ||
    minor("subtotal") + minor("tax") !== minor("total")
  )
    return null;
  return lines;
}
function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T {
  return allowed.includes(value as T) ? (value as T) : invalid();
}

export function parseDiningSessionView(value: unknown): DiningSessionView {
  const root = record(value, ["schemaVersion", "session"]);
  if (root.schemaVersion !== 1) return invalid();
  const timed =
    root.session !== null &&
    typeof root.session === "object" &&
    Object.hasOwn(root.session, "paymentTiming");
  const session = record(root.session, [
    "tableLabel",
    "orderNumber",
    "checkedAt",
    ...(timed ? ["paymentTiming"] : []),
    ...(root.session !== null &&
    typeof root.session === "object" &&
    Object.hasOwn(root.session, "startedByGuest")
      ? ["startedByGuest"]
      : []),
    ...(root.session !== null &&
    typeof root.session === "object" &&
    Object.hasOwn(root.session, "movedFromTableLabel")
      ? ["movedFromTableLabel"]
      : []),
    "rounds",
    "summary",
  ]);
  if (session.startedByGuest !== undefined && session.startedByGuest !== true) return invalid();
  if (
    session.movedFromTableLabel !== undefined &&
    (typeof session.movedFromTableLabel !== "string" ||
      session.movedFromTableLabel.length < 1 ||
      session.movedFromTableLabel.length > 80)
  )
    return invalid();
  if (!Array.isArray(session.rounds) || session.rounds.length > 100) return invalid();
  const rounds = session.rounds.map((value: unknown, index): DiningRound => {
    const priced = value !== null && typeof value === "object" && Object.hasOwn(value, "subtotal");
    const waiting =
      value !== null && typeof value === "object" && Object.hasOwn(value, "waitingReason");
    const tea = value !== null && typeof value === "object" && Object.hasOwn(value, "tea");
    const fromTable =
      value !== null && typeof value === "object" && Object.hasOwn(value, "fromTable");
    const charge = value !== null && typeof value === "object" && Object.hasOwn(value, "charge");
    const awaitingStore =
      value !== null && typeof value === "object" && Object.hasOwn(value, "awaitingStore");
    const stopped =
      value !== null && typeof value === "object" && Object.hasOwn(value, "stoppedBeforePaying");
    const billed = value !== null && typeof value === "object" && Object.hasOwn(value, "bill");
    const refunded =
      value !== null && typeof value === "object" && Object.hasOwn(value, "refunded");
    const refundPending =
      value !== null && typeof value === "object" && Object.hasOwn(value, "refundPending");
    const paymentRefund =
      value !== null && typeof value === "object" && Object.hasOwn(value, "paymentRefund");
    const partlyPaid =
      value !== null && typeof value === "object" && Object.hasOwn(value, "partlyPaid");
    const paidWith =
      value !== null && typeof value === "object" && Object.hasOwn(value, "paidWith");
    const roundCashRounding =
      value !== null && typeof value === "object" && Object.hasOwn(value, "cashRounding");
    const round = record(value, [
      ...(paidWith ? ["paidWith"] : []),
      ...(roundCashRounding ? ["cashRounding"] : []),
      ...(paymentRefund ? ["paymentRefund"] : []),
      ...(partlyPaid ? ["partlyPaid"] : []),
      ...(billed ? ["bill"] : []),
      ...(refunded ? ["refunded"] : []),
      ...(refundPending ? ["refundPending"] : []),
      ...(stopped ? ["stoppedBeforePaying"] : []),
      ...(priced ? ["subtotal", "tax"] : []),
      ...(awaitingStore ? ["awaitingStore"] : []),
      ...(waiting ? ["waitingReason"] : []),
      ...(tea ? ["tea"] : []),
      ...(fromTable ? ["fromTable"] : []),
      ...(charge ? ["charge"] : []),
      "roundNumber",
      "orderedBy",
      "submittedAt",
      "status",
      "payment",
      "cancelsAt",
      "storeCancellationReason",
      "items",
      "itemsTotal",
    ]);
    if (round.roundNumber !== index + 1) return invalid();
    if (!Array.isArray(round.items) || round.items.length < 1 || round.items.length > 100)
      return invalid();
    const itemsTotal = money(round.itemsTotal);
    const items = Object.freeze(
      round.items.map((value: unknown) => {
        const remade =
          value !== null && typeof value === "object" && Object.hasOwn(value, "beingRemade");
        const takenOff =
          value !== null && typeof value === "object" && Object.hasOwn(value, "takenOff");
        const soldOut =
          value !== null && typeof value === "object" && Object.hasOwn(value, "soldOut");
        const again =
          value !== null && typeof value === "object" && Object.hasOwn(value, "orderAgain");
        const progressed =
          value !== null && typeof value === "object" && Object.hasOwn(value, "progress");
        const item = record(value, [
          "displayName",
          "quantity",
          "servedQuantity",
          "cancelled",
          "lineTotal",
          ...(priced ? ["priceBeforeTax"] : []),
          ...(remade ? ["beingRemade"] : []),
          ...(takenOff ? ["takenOff"] : []),
          ...(soldOut ? ["soldOut"] : []),
          ...(again ? ["orderAgain"] : []),
          ...(progressed ? ["progress"] : []),
        ]);
        if (remade && item.beingRemade !== true) return invalid();
        // b25 final: only a cancelled dish can have been taken off the bill.
        if (takenOff && (item.takenOff !== true || item.cancelled !== true)) return invalid();
        if (soldOut && (item.soldOut !== true || !takenOff)) return invalid();
        const quantity = count(item.quantity, 1);
        const servedQuantity = count(item.servedQuantity, 0);
        if (servedQuantity > quantity || typeof item.cancelled !== "boolean") return invalid();
        const lineTotal = money(item.lineTotal);
        const priceBeforeTax = priced ? money(item.priceBeforeTax) : null;
        if (
          priceBeforeTax !== null &&
          (priceBeforeTax.currencyCode !== lineTotal.currencyCode ||
            BigInt(priceBeforeTax.amountMinor) < 0n)
        )
          return invalid();
        return Object.freeze({
          displayName: text(item.displayName),
          quantity,
          servedQuantity,
          cancelled: item.cancelled,
          lineTotal,
          ...(priceBeforeTax === null ? {} : { priceBeforeTax }),
          ...(remade ? { beingRemade: true } : {}),
          ...(takenOff ? { takenOff: true as const } : {}),
          ...(soldOut ? { soldOut: true as const } : {}),
          ...(again ? { orderAgain: orderAgain(item.orderAgain) } : {}),
          ...(progressed
            ? {
                progress: oneOf(item.progress, ["Waiting", "Making", "Ready", "Served"] as const),
              }
            : {}),
        });
      }),
    );
    // WP-2423 D5: the round's subtotal is its items before tax; with its tax it stays within the
    // round total (any difference is a discount or fee the items carried).
    let breakdown: { subtotal: DiningMoney; tax: DiningMoney } | null = null;
    if (priced) {
      const subtotal = money(round.subtotal),
        tax = money(round.tax);
      if (
        subtotal.currencyCode !== itemsTotal.currencyCode ||
        tax.currencyCode !== itemsTotal.currencyCode ||
        BigInt(tax.amountMinor) < 0n ||
        BigInt(subtotal.amountMinor) !==
          items.reduce((sum, item) => sum + BigInt(item.priceBeforeTax?.amountMinor ?? "0"), 0n)
      )
        return invalid();
      breakdown = { subtotal, tax };
    }
    return Object.freeze({
      roundNumber: index + 1,
      orderedBy: oneOf(round.orderedBy, ["You", "AnotherGuest", "Staff"] as const),
      submittedAt: time(round.submittedAt),
      status: oneOf(round.status, statuses),
      payment: oneOf(round.payment, payments),
      cancelsAt: round.cancelsAt === null ? null : time(round.cancelsAt),
      storeCancellationReason:
        round.storeCancellationReason === null
          ? null
          : oneOf(round.storeCancellationReason, reasons),
      ...(waiting
        ? {
            waitingReason: oneOf(round.waitingReason, [
              "FirstOrder",
              "PhoneRapid",
              "TableRapid",
            ] as const),
          }
        : {}),
      ...(tea ? { tea: round.tea === true ? (true as const) : invalid() } : {}),
      ...(fromTable
        ? {
            fromTable:
              typeof round.fromTable === "string" &&
              /^[^\p{Cc}\p{Cf}<>{}$]{1,40}$/u.test(round.fromTable)
                ? round.fromTable
                : invalid(),
          }
        : {}),
      ...(charge ? { charge: round.charge === true ? (true as const) : invalid() } : {}),
      ...(awaitingStore
        ? { awaitingStore: round.awaitingStore === true ? (true as const) : invalid() }
        : {}),
      ...(stopped
        ? {
            stoppedBeforePaying:
              round.stoppedBeforePaying === true && round.status === "NotPaidCancelled"
                ? (true as const)
                : invalid(),
          }
        : {}),
      items,
      ...(breakdown === null ? {} : breakdown),
      itemsTotal,
      ...(() => {
        const bill = billed ? billLines(round.bill) : null;
        return bill === null ? {} : { bill };
      })(),
      ...(() => {
        // v15 b20: what went back for the round's cancelled dishes: never zero, never more than
        // the round came to, in its currency.
        const back = (field: unknown) => {
          const amount = money(field);
          return amount.currencyCode === itemsTotal.currencyCode && BigInt(amount.amountMinor) > 0n
            ? amount
            : invalid();
        };
        const confirmed = refunded ? back(round.refunded) : null;
        const pending = refundPending ? back(round.refundPending) : null;
        if (
          BigInt(confirmed?.amountMinor ?? "0") + BigInt(pending?.amountMinor ?? "0") >
          BigInt(itemsTotal.amountMinor)
        )
          return invalid();
        return {
          ...(confirmed === null ? {} : { refunded: confirmed }),
          ...(pending === null ? {} : { refundPending: pending }),
        };
      })(),
      ...(() => {
        // Batch 60: only a Paid round's payment went back; the amount only with "Partly".
        if (!paymentRefund) return {};
        if (round.payment !== "Paid") return invalid();
        const yours =
          round.paymentRefund !== null &&
          typeof round.paymentRefund === "object" &&
          Object.hasOwn(round.paymentRefund, "yourPaidAfterRefunds");
        const entry = record(round.paymentRefund, [
          "state",
          ...(yours ? ["yourPaidAfterRefunds"] : []),
        ]);
        const state = oneOf(entry.state, ["Partly", "Full"] as const);
        const amount = yours ? money(entry.yourPaidAfterRefunds) : null;
        if (
          amount !== null &&
          (state !== "Partly" ||
            amount.currencyCode !== itemsTotal.currencyCode ||
            BigInt(amount.amountMinor) < 0n)
        )
          return invalid();
        return {
          paymentRefund: Object.freeze({
            state,
            ...(amount === null ? {} : { yourPaidAfterRefunds: amount }),
          }),
        };
      })(),
      // Batch 61: only true, and only on a round still on the table's bill.
      ...(!partlyPaid
        ? {}
        : round.partlyPaid === true && round.payment === "OnTableBill"
          ? { partlyPaid: true as const }
          : invalid()),
      // Batch 75: how staff took it at the table; a cash round's rounding is never zero and
      // moves it by less than a nickel, in its currency.
      ...(paidWith ? { paidWith: oneOf(round.paidWith, ["CardMachine", "Cash"] as const) } : {}),
      ...(() => {
        if (!roundCashRounding) return {};
        const rounding = money(round.cashRounding);
        const minor = BigInt(rounding.amountMinor);
        if (
          round.paidWith !== "Cash" ||
          rounding.currencyCode !== itemsTotal.currencyCode ||
          minor === 0n ||
          minor < -2n ||
          minor > 2n
        )
          return invalid();
        return { cashRounding: rounding };
      })(),
    });
  });
  let summary: DiningSessionView["summary"] = null;
  if (session.summary !== null) {
    const withOrdered =
      session.summary !== null &&
      typeof session.summary === "object" &&
      Object.hasOwn(session.summary, "ordered");
    const withSettlement =
      session.summary !== null &&
      typeof session.summary === "object" &&
      Object.hasOwn(session.summary, "cashRounding");
    const withSplit =
      session.summary !== null &&
      typeof session.summary === "object" &&
      Object.hasOwn(session.summary, "splitParts");
    const withTea =
      session.summary !== null &&
      typeof session.summary === "object" &&
      Object.hasOwn(session.summary, "teaCharge");
    const withPoints =
      session.summary !== null &&
      typeof session.summary === "object" &&
      Object.hasOwn(session.summary, "pointsUsed");
    const has = (key: string) =>
      session.summary !== null &&
      typeof session.summary === "object" &&
      Object.hasOwn(session.summary, key);
    const withTakenOff = has("takenOff");
    const closedByStaff = has("closedByStaff");
    const withTaxRounding = has("taxRounding");
    const withBill = has("bill");
    const withPaidAfterRefunds = has("paidAfterRefunds");
    const withCashToGiveBack = has("cashToGiveBack");
    const withCardMachineToRefund = has("cardMachineToRefund");
    const withCashGivenBack = has("cashGivenBack");
    const raw = record(session.summary, [
      ...(withCashGivenBack ? ["cashGivenBack"] : []),
      ...(withCashToGiveBack ? ["cashToGiveBack"] : []),
      ...(withCardMachineToRefund ? ["cardMachineToRefund"] : []),
      ...(withPaidAfterRefunds ? ["paidAfterRefunds"] : []),
      ...(withBill ? ["bill"] : []),
      ...(withPoints ? ["pointsUsed"] : []),
      ...(withTakenOff ? ["takenOff"] : []),
      ...(closedByStaff ? ["closedByStaff"] : []),
      ...(withTaxRounding ? ["taxRounding"] : []),
      ...(withTea ? ["teaCharge"] : []),
      ...(withSettlement ? ["tableTip", "cashRounding"] : []),
      ...(withSplit ? ["splitParts"] : []),
      "paid",
      "refunded",
      "refundPending",
      "due",
      ...(withOrdered ? ["ordered"] : []),
    ]);
    let ordered: { subtotal: DiningMoney; tax: DiningMoney; total: DiningMoney } | null = null;
    if (withOrdered) {
      // Only with every round priced; the table's subtotal is the priced rounds' (never a guess).
      if (rounds.some((round) => round.subtotal === undefined)) return invalid();
      const entry = record(raw.ordered, ["subtotal", "tax", "total"]);
      ordered = Object.freeze({
        subtotal: money(entry.subtotal),
        tax: money(entry.tax),
        total: money(entry.total),
      });
      if (BigInt(ordered.subtotal.amountMinor) < 0n || BigInt(ordered.tax.amountMinor) < 0n)
        return invalid();
    } else if (rounds.some((round) => round.subtotal !== undefined)) return invalid();
    const paidAfterRefunds = withPaidAfterRefunds ? money(raw.paidAfterRefunds) : null;
    // Never more than was paid (a refund gives back at most what was paid).
    if (
      paidAfterRefunds !== null &&
      BigInt(paidAfterRefunds.amountMinor) > BigInt(money(raw.paid).amountMinor)
    )
      return invalid();
    // Batch 75: the cash and card-machine refunds still to make are part of what is on its way.
    const cashToGiveBack = withCashToGiveBack ? money(raw.cashToGiveBack) : null;
    const cardMachineToRefund = withCardMachineToRefund ? money(raw.cardMachineToRefund) : null;
    if (
      [cashToGiveBack, cardMachineToRefund].some(
        (amount) => amount !== null && BigInt(amount.amountMinor) <= 0n,
      ) ||
      BigInt(cashToGiveBack?.amountMinor ?? "0") + BigInt(cardMachineToRefund?.amountMinor ?? "0") >
        BigInt(money(raw.refundPending).amountMinor)
    )
      return invalid();
    // Batch 76: the cash given back is part of what went back.
    const cashGivenBack = withCashGivenBack ? money(raw.cashGivenBack) : null;
    if (
      cashGivenBack !== null &&
      (BigInt(cashGivenBack.amountMinor) <= 0n ||
        BigInt(cashGivenBack.amountMinor) > BigInt(money(raw.refunded).amountMinor))
    )
      return invalid();
    summary = Object.freeze({
      ...(cashGivenBack === null ? {} : { cashGivenBack }),
      ...(cashToGiveBack === null ? {} : { cashToGiveBack }),
      ...(cardMachineToRefund === null ? {} : { cardMachineToRefund }),
      paid: money(raw.paid),
      ...(paidAfterRefunds === null ? {} : { paidAfterRefunds }),
      refunded: money(raw.refunded),
      refundPending: money(raw.refundPending),
      due: money(raw.due),
      ...(ordered === null ? {} : { ordered }),
      ...(withPoints ? { pointsUsed: money(raw.pointsUsed) } : {}),
      ...(closedByStaff
        ? { closedByStaff: raw.closedByStaff === true ? (true as const) : invalid() }
        : {}),
      ...(withTakenOff ? { takenOff: money(raw.takenOff) } : {}),
      ...(withTaxRounding ? { taxRounding: money(raw.taxRounding) } : {}),
      ...(() => {
        const bill = withBill ? billLines(raw.bill) : null;
        return bill === null ? {} : { bill };
      })(),
      ...(withSettlement
        ? { tableTip: money(raw.tableTip), cashRounding: money(raw.cashRounding) }
        : {}),
      ...(withTea
        ? (() => {
            const named =
              raw.teaCharge !== null &&
              typeof raw.teaCharge === "object" &&
              Object.hasOwn(raw.teaCharge, "name");
            const tea = record(raw.teaCharge, ["perGuest", "guests", ...(named ? ["name"] : [])]);
            return {
              teaCharge: Object.freeze({
                perGuest: money(tea.perGuest),
                guests: count(tea.guests, 1),
                ...(named ? { name: text(tea.name) } : {}),
              }),
            };
          })()
        : {}),
      ...(withSplit
        ? (() => {
            const withRefunded =
              raw.splitParts !== null &&
              typeof raw.splitParts === "object" &&
              Object.hasOwn(raw.splitParts, "refunded");
            const parts = record(raw.splitParts, [
              "count",
              "paid",
              ...(withRefunded ? ["refunded"] : []),
            ]);
            // 同桌结账: guests paying by dish add a part with each payment, so there is no count
            // (null); staff's split always has 2 parts or more.
            const total = parts.count === null ? null : count(parts.count, 2),
              paid = count(parts.paid, 0),
              refunded = withRefunded ? count(parts.refunded, 1) : 0;
            if (total !== null && paid > total) return invalid();
            if (refunded > paid) return invalid();
            return {
              splitParts: Object.freeze({
                count: total,
                paid,
                ...(withRefunded ? { refunded } : {}),
              }),
            };
          })()
        : {}),
    });
  }
  if ((summary === null) !== (rounds.length === 0)) return invalid();
  return Object.freeze({
    tableLabel:
      session.tableLabel === null
        ? null
        : typeof session.tableLabel === "string" && session.tableLabel.length <= 40
          ? text(session.tableLabel)
          : invalid(),
    orderNumber:
      session.orderNumber === null
        ? null
        : typeof session.orderNumber === "string" &&
            /^[0-9A-Za-z-]{1,20}$/u.test(session.orderNumber)
          ? session.orderNumber
          : invalid(),
    checkedAt: time(session.checkedAt),
    paymentTiming: timed
      ? oneOf(session.paymentTiming, ["PayFirst", "PayLater"] as const)
      : "PayFirst",
    ...(session.startedByGuest === true ? { startedByGuest: true as const } : {}),
    ...(typeof session.movedFromTableLabel === "string"
      ? { movedFromTableLabel: session.movedFromTableLabel }
      : {}),
    rounds: Object.freeze(rounds),
    summary,
  });
}

/**
 * Batch 47 (v15 b46 live): one table read answered 503 while four guests joined and ordered at
 * once, and the next read a moment later answered the table. A read that fails for a reason the
 * server can't name (a 5xx without "still being prepared", or a dropped connection while online)
 * is read once more after this wait, quietly, before the page says it couldn't load the table.
 * Refusals (any 4xx, an answer that isn't the table) are never read again, and neither is a read
 * that ran out its own time: the guest is told after one wait, not two.
 */
const quietRetryMs = 1000;

export function createHttpDiningSessionClient(
  request: typeof globalThis.fetch = globalThis.fetch,
  /**
   * Batch 47: a tab that only checks whether the phone is still at its table (table-visit-watch)
   * reads without changing what the page knows of how the table pays.
   * quietRetryMs: batch 47 wait before the one quiet re-read (tests shorten it).
   */
  options: { readonly learnsTiming?: boolean; readonly quietRetryMs?: number } = {},
): DiningSessionClient {
  const retryWaitMs = options.quietRetryMs ?? quietRetryMs;
  // Only these failures (the server's own fault, or a connection that dropped) are read again.
  const readAgain = new WeakSet<DiningSessionClientError>();
  const outage = () => {
    const error = new DiningSessionClientError("unavailable");
    readAgain.add(error);
    return error;
  };
  const once = async (signal?: AbortSignal) => {
    const csrf = getCustomerCsrfCredential();
    const current = captureCustomerCsrfContext();
    // Without this browser's session there is no table to show (not an error to retry), unless
    // staff moved its party since it joined (v15 2026-10-30: told on restoring the visit).
    if (csrf === null || !credential.test(csrf)) {
      const moved = getMovedTableLabel();
      if (moved !== null)
        throw new DiningSessionClientError(
          "moved",
          moved,
          getMovedTableMerged(),
          2,
          getMovedTableNothingOrdered(),
        );
      const settled = getSettledTableLabel();
      if (settled !== null) throw new DiningSessionClientError("settled", settled);
      const empty = getEmptyTableLabel();
      const closed = getEmptyTableClosedByStaff();
      if (empty !== null && closed !== null)
        throw new DiningSessionClientError("ended-closed", empty, false, 2, false, closed);
      if (empty !== null) throw new DiningSessionClientError("ended-empty", empty);
      throw new DiningSessionClientError("not-joined");
    }
    let response: Response;
    try {
      response = await boundedFetch(request, withNameLocale("/api/v1/dine-in/session"), {
        method: "GET",
        credentials: "include",
        cache: "no-store",
        redirect: "error",
        headers: { accept: "application/json", "x-csrf-token": csrf },
        ...(signal === undefined ? {} : { signal }),
      });
    } catch (error) {
      // An abort here, with the page still open, is this read's own 15 s limit: not read again.
      const timedOut =
        error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError");
      throw timedOut ? new DiningSessionClientError("unavailable") : outage();
    }
    if (!current()) throw new DiningSessionClientError("not-joined");
    if (response.status === 404 || response.status === 403 || response.status === 401)
      throw new DiningSessionClientError("not-joined");
    if (response.status === 409) {
      const body = (await response.json().catch(() => null)) as {
        error?: { code?: unknown };
        tableLabel?: unknown;
      } | null;
      if (
        body?.error?.code === "dining_table_moved" &&
        typeof body.tableLabel === "string" &&
        /^[^\p{Cc}\p{Cf}<>{}$]{1,40}$/u.test(body.tableLabel)
      )
        throw new DiningSessionClientError(
          "moved",
          body.tableLabel,
          (body as { merged?: unknown }).merged === true,
        );
    }
    if (response.status === 503) {
      const body = (await response.json().catch(() => null)) as {
        error?: { code?: unknown };
      } | null;
      if (body?.error?.code === "dining_session_order_processing") {
        // v15 b17 review: read again when the server asks (2 s after a first round, 5 s while a
        // table changes under a burst), within 1 to 30 seconds; 2 s when it does not say.
        const seconds = Number(response.headers.get("retry-after"));
        throw new DiningSessionClientError(
          "processing",
          null,
          false,
          Number.isSafeInteger(seconds) && seconds > 0 ? Math.min(seconds, 30) : 2,
        );
      }
    }
    if (response.status >= 500) throw outage();
    if (response.status !== 200) throw new DiningSessionClientError("unavailable");
    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new DiningSessionClientError("unavailable");
    }
    if (!current()) throw new DiningSessionClientError("not-joined");
    const view = parseDiningSessionView(payload);
    // WP-2423 item 6: a table's timing is fixed when it opens, so the menu has learned it for the cart.
    if (options.learnsTiming !== false) setTablePaymentTiming(view.paymentTiming);
    return view;
  };
  const readQuietly = async (signal?: AbortSignal) => {
    try {
      return await once(signal);
    } catch (error) {
      if (
        !(error instanceof DiningSessionClientError) ||
        !readAgain.has(error) ||
        signal?.aborted === true ||
        (typeof navigator !== "undefined" && navigator.onLine === false)
      )
        throw error;
      const waited = await new Promise<boolean>((resolve) => {
        const stop = () => {
          clearTimeout(timer);
          resolve(false);
        };
        const timer = setTimeout(() => {
          signal?.removeEventListener("abort", stop);
          resolve(true);
        }, retryWaitMs);
        signal?.addEventListener("abort", stop, { once: true });
      });
      if (!waited) throw error;
      return once(signal);
    }
  };
  return Object.freeze({
    async load(signal?: AbortSignal) {
      const started = captureCustomerCsrfContext();
      try {
        return await readQuietly(signal);
      } catch (error) {
        // WP-2423 (v15 2026-10-27): the browser's session credential was replaced while this read
        // ran (right after a round was sent): read again with the current one, never "not joined".
        if (
          error instanceof DiningSessionClientError &&
          error.code === "not-joined" &&
          !started() &&
          signal?.aborted !== true
        )
          return once(signal);
        throw error;
      }
    },
  });
}
