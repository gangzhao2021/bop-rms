/**
 * WP-2423 DEC-DINE-IN-PAY-LATER: a pay-later table's bill, its one payment (card machine or cash)
 * and a manager's "left without paying" decision. Amounts are minor units as strings; the server
 * prices everything (the browser sends intent only: method, tip choice, cash handed over).
 */
export type TableCheckoutErrorCode =
  /** WP-2423 item 8 ⑦ (Owner decision 11): the Store turned tips off; nothing was recorded. */
  | "TipsOff"
  /** The tip percentage is not one the Store offers now (the bill is read again). */
  | "TipChoicesChanged"
  /** WP-2423 M160: the paid-at time is before the Store started recording sales here. */
  | "TakenBeforeRecords"
  /** WP-2423 (v15 fabf0261): a paper paid-at well before the last round it pays was ordered. */
  | "TakenBeforeOrdered"
  | "PermissionDenied"
  | "NotStarted"
  | "NotPayLater"
  | "NothingOwed"
  | "BillChanged"
  | "TenderShort"
  | "AlreadyPaid"
  /** S4: a guest is paying the whole table on their phone right now. */
  | "GuestPaying"
  /** WP-2423 item 8 ④: the split can't change once a part was paid or a guest started paying. */
  | "SplitLocked"
  /** WP-2423 item 8 ⑤: a guest round still waits for staff OK; nothing was recorded. */
  | "RoundsWaiting"
  /**
   * WP-2423 batch 72 (DEC-PAPER-SLIP-AMOUNT for table bills): the paper slip took another amount
   * than the bill and no reason was given; nothing was recorded (`totalMinor` is the bill's).
   */
  | "SlipAmountDiffers"
  /** Batch 72: the slip differs by more than $5.00; a manager records it. Nothing was recorded. */
  | "SlipDifferenceNeedsManager"
  /** Batch 72: the slip amount can't be right (more than twice the bill, or cash not in 5 cents). */
  | "SlipAmountInvalid"
  | "NotReady"
  | "Unavailable"
  | "OutcomeUnknown"
  /** WP-2423 item 10: the server answered 5xx: a lost COMMIT looks the same as nothing saved. */
  | "ServerProblem";
export class TableCheckoutError extends Error {
  constructor(
    readonly code: TableCheckoutErrorCode,
    readonly reasons: readonly string[] = [],
    /** Batch 72: for a paper slip refusal, what the bill takes (the card charge, or the cash total). */
    readonly totalMinor: string | null = null,
  ) {
    super("table checkout " + code);
    this.name = "TableCheckoutError";
  }
}

export interface TableBill {
  /**
   * b62 (v15 b61 live): what went back from the table's payments: given back (cash, card machine,
   * a guest's card once the Provider answered) and still on its way to a guest's card. Both "0"
   * while nothing was refunded (or from an older server).
   */
  readonly refunds?: { readonly givenMinor: string; readonly onItsWayMinor: string };
  readonly diningSessionReference: string;
  readonly sessionPhase: "Active" | "Closing" | "Closed" | "Cancelled";
  readonly sessionVersion: number;
  readonly paymentTiming: "PayFirst" | "PayLater";
  readonly tableLabel: string | null;
  readonly orderReference: string | null;
  readonly rounds: readonly {
    readonly roundNumber: number;
    /**
     * b40: the round's own reference, so a screen showing one order's rounds can number them as
     * the bill does (absent from an older server).
     */
    readonly orderBatchReference?: string;
    readonly items: readonly {
      readonly orderItemReference: string;
      readonly quantity: number;
      readonly displayName: string;
      /** b63 review (T15): the options chosen ("Hot"); empty when none (or an older server). */
      readonly options: readonly { readonly name: string; readonly quantity: number }[];
      readonly subtotalMinor: string;
      readonly totalMinor: string;
      /** WP-2423 item 8 ① segment 2: a manager's comp or discount (tax included), or null. */
      readonly reduction: null | {
        readonly kind: "Comp" | "Percent" | "Amount";
        readonly percent: number | null;
        readonly amountMinor: string;
        /** The same reduction before tax (null from an older server), for the printed bill. */
        readonly netMinor: string | null;
        /** Taken off with a guest's points, not by staff. */
        readonly points?: boolean;
        /** Batch 60: comps cover this many of the line's dishes, not all (absent: all). */
        readonly compedQuantity?: number;
      };
    }[];
    /**
     * b25 (live24): the round's dishes taken off the bill before the table paid; not charged, in
     * none of the amounts (older server: none).
     */
    readonly takenOffDishes: readonly {
      readonly orderItemReference: string;
      readonly quantity: number;
      readonly displayName: string;
      /** b40: taken off because it sold out (staff read why, as guests do). */
      readonly soldOut?: true;
    }[];
    readonly subtotalMinor: string;
    /** Includes the round's share of the bill's tax rounding. */
    readonly taxMinor: string;
    readonly totalMinor: string;
    /** WP-2423 DEC-TAX-WHOLE-RECEIPT: the round's share of the bill's tax rounding (older: 0). */
    readonly taxRoundingMinor: string;
    readonly paid: boolean;
    /** WP-2423 item 8 ④: which phone sent the round (1, 2, …), or null for staff (older: null). */
    readonly orderedBy: number | null;
    /** WP-2423 item 8 ⑨: the table the round came from when merged in (null: this table). */
    readonly fromTableLabel: string | null;
    /**
     * WP-2423 (v15 fabf0261): when the round was sent in the system, or null for one taken on paper
     * during an outage (absent or null from an older server).
     */
    readonly liveOrderedAt?: string | null;
  }[];
  readonly owed: {
    readonly subtotalMinor: string;
    readonly taxMinor: string;
    readonly totalMinor: string;
  };
  /**
   * WP-2423 item 8 ⑤: guest rounds waiting for staff OK — not on this bill until sent to the
   * kitchen; no payment is taken while any waits (older server: none).
   */
  readonly waitingRounds: readonly {
    readonly orderReference: string;
    readonly orderBatchReference: string;
    readonly heldAt: string;
    readonly reason: "FirstOrder" | "PhoneRapid" | "TableRapid";
    readonly itemCount: number;
    readonly totalMinor: string;
    readonly orderedBy: number | null;
  }[];
  /**
   * WP-2423 DEC-TAX-WHOLE-RECEIPT: the bill's tax rounding (whole-bill tax less what the rounds
   * were charged; positive or negative), already in the rounds' tax (older server: 0).
   */
  readonly taxRoundingMinor: string;
  readonly consistent: boolean;
  /**
   * v15 b12: with a stale split (`consistent` is then false), whether the bill otherwise matches
   * the Order (no change waiting, totals agree). Absent (older server, no stale split): false.
   */
  readonly matchesOrderApartFromSplit?: boolean;
  /**
   * WP-2423 item 8 ⑦ (Owner decision 11): the Store's tip percentages (of the subtotal before
   * tax), or tips off. An older server sends none: 10 / 15 / 18 %.
   */
  readonly tips: { readonly enabled: boolean; readonly tierPercents: readonly number[] };
  readonly settlement: null | {
    /** S4: "Online" — a guest paid the whole table on their phone. */
    readonly method: "CardMachine" | "Cash" | "Online";
    readonly roundsMinor: string;
    readonly tipMinor: string;
    readonly roundingMinor: string;
    readonly totalMinor: string;
    readonly tenderedMinor: string | null;
    readonly changeMinor: string | null;
    readonly recordedAt: string;
    readonly recordedAfterOutage: boolean;
  };
  /**
   * WP-2423 item 8 ④ DEC-DINE-IN-SPLIT-BILL: the bill split into parts paid one by one (null: one
   * payment for the table, or an older server). `stale`: split it again (the bill changed).
   */
  readonly split: null | TableSplit;
  /** DEC-DINE-IN-PAY-LATER: written off by a manager when the guests left (null from older). */
  readonly writeOff: null | { readonly amountMinor: string; readonly decidedAt: string };
  /** S4: the guests' latest phone payment for the table (null from older servers). */
  readonly onlinePayment: null | {
    readonly status: "InProgress" | "Captured" | "Failed" | "Cancelled";
    readonly totalMinor: string;
    readonly startedAt: string;
  };
}

export interface TableSplitPart {
  readonly partNumber: number;
  readonly amountMinor: string;
  readonly subtotalMinor: string;
  readonly taxMinor: string;
  readonly roundNumbers: readonly number[];
  /** By dish: the dishes this part pays for, those all the parts share marked as shared. */
  readonly dishes: readonly {
    readonly displayName: string;
    readonly quantity: number;
    readonly shared: boolean;
  }[];
  readonly payment: null | {
    readonly method: "CardMachine" | "Cash" | "Online";
    readonly tipMinor: string;
    readonly roundingMinor: string;
    readonly totalMinor: string;
    readonly tenderedMinor: string | null;
    readonly changeMinor: string | null;
    readonly recordedAt: string;
    readonly recordedAfterOutage: boolean;
  };
  readonly guestPaying: boolean;
  /** By dish: staff took this part at the counter (otherwise a guest on a phone). */
  readonly byStaff: boolean;
}
export interface TableSplit {
  /** ByGuests (WP-2423 同桌结账): guests pay by dish on their phones; staff take the rest. */
  readonly mode: "Even" | "ByRounds" | "ByItems" | "ByGuests";
  readonly stale: boolean;
  /** Every part paid (by dish: the parts cover the whole bill). */
  readonly paidInFull: boolean;
  /** By dish: what the dishes nobody pays for yet come to, and before tax (null: none). */
  readonly restMinor: string | null;
  readonly restSubtotalMinor: string | null;
  /** By dish: dishes are left but what they come to couldn't be read (never "all chosen"). */
  readonly restUnavailable: boolean;
  /** By dish: which part each unit of each dish went to (null: all the parts share it). */
  readonly dishChoices: readonly {
    readonly orderItemReference: string;
    readonly unit: number;
    readonly partNumber: number | null;
  }[];
  readonly parts: readonly TableSplitPart[];
  readonly paidParts: number;
  readonly remainingMinor: string;
}

const minor = /^-?(?:0|[1-9][0-9]{0,18})$/u;
const reference = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const invalid = (): never => {
  throw new TableCheckoutError("Unavailable");
};
const amount = (value: unknown) =>
  typeof value === "string" && minor.test(value) ? value : invalid();
const text = (value: unknown) =>
  typeof value === "string" && value.length > 0 && value.length <= 200 ? value : invalid();
/** A signed amount (the tax rounding can be negative); absent from an older server: 0. */
const signed = (value: unknown) =>
  value === undefined
    ? "0"
    : typeof value === "string" && /^-?(0|[1-9][0-9]{0,17})$/u.test(value) && value !== "-0"
      ? value
      : invalid();

/**
 * b40 review (v15 b39 live, a merged table): each round's number on the whole bill by round
 * reference, as checkout numbers it; a round still waiting for staff OK (not on the bill yet)
 * follows the bill's rounds in the order it was held, so no two rounds share a number. The API's
 * order reads number them the same way (diningTableBillRoundNumbers).
 */
export function tableBillRoundNumbers(
  bill: Pick<TableBill, "rounds" | "waitingRounds">,
): ReadonlyMap<string, number> {
  const numbers = new Map<string, number>();
  let last = 0;
  for (const round of bill.rounds)
    if (round.orderBatchReference !== undefined) {
      numbers.set(round.orderBatchReference, round.roundNumber);
      last = Math.max(last, round.roundNumber);
    }
  for (const round of [...bill.waitingRounds].sort((a, b) =>
    a.heldAt < b.heldAt ? -1 : a.heldAt > b.heldAt ? 1 : 0,
  ))
    if (!numbers.has(round.orderBatchReference)) {
      last += 1;
      numbers.set(round.orderBatchReference, last);
    }
  return numbers;
}

export function parseTableBill(value: unknown): TableBill {
  if (value === null || typeof value !== "object") return invalid();
  const raw = value as Record<string, unknown>;
  if (
    typeof raw.diningSessionReference !== "string" ||
    !reference.test(raw.diningSessionReference) ||
    !["Active", "Closing", "Closed", "Cancelled"].includes(String(raw.sessionPhase)) ||
    !Number.isSafeInteger(raw.sessionVersion) ||
    (raw.paymentTiming !== "PayFirst" && raw.paymentTiming !== "PayLater") ||
    typeof raw.consistent !== "boolean" ||
    !Array.isArray(raw.rounds) ||
    raw.rounds.length > 200
  )
    return invalid();
  const owed = raw.owed as Record<string, unknown>;
  const settlement = raw.settlement as Record<string, unknown> | null;
  // The server's refundedMinor counts a refund on its way too; refundPendingMinor is that part.
  const refunded = raw.refundedMinor === undefined ? 0n : BigInt(amount(raw.refundedMinor));
  const onItsWay =
    raw.refundPendingMinor === undefined ? 0n : BigInt(amount(raw.refundPendingMinor));
  if (onItsWay > refunded) return invalid();
  return Object.freeze({
    refunds: Object.freeze({
      givenMinor: (refunded - onItsWay).toString(),
      onItsWayMinor: onItsWay.toString(),
    }),
    diningSessionReference: raw.diningSessionReference,
    sessionPhase: raw.sessionPhase as TableBill["sessionPhase"],
    sessionVersion: raw.sessionVersion as number,
    paymentTiming: raw.paymentTiming,
    tableLabel: raw.tableLabel === null ? null : text(raw.tableLabel),
    orderReference:
      raw.orderReference === null
        ? null
        : typeof raw.orderReference === "string" && reference.test(raw.orderReference)
          ? raw.orderReference
          : invalid(),
    rounds: Object.freeze(
      raw.rounds.map((value: unknown) => {
        const round = value as Record<string, unknown>;
        if (
          !Number.isSafeInteger(round.roundNumber) ||
          typeof round.paid !== "boolean" ||
          !Array.isArray(round.items)
        )
          return invalid();
        return Object.freeze({
          roundNumber: round.roundNumber as number,
          ...(round.orderBatchReference === undefined
            ? {}
            : {
                orderBatchReference:
                  typeof round.orderBatchReference === "string" &&
                  reference.test(round.orderBatchReference)
                    ? round.orderBatchReference
                    : invalid(),
              }),
          items: Object.freeze(
            round.items.map((item: Record<string, unknown>) =>
              Object.freeze({
                orderItemReference:
                  typeof item.orderItemReference === "string" &&
                  reference.test(item.orderItemReference)
                    ? item.orderItemReference
                    : invalid(),
                quantity:
                  Number.isSafeInteger(item.quantity) && (item.quantity as number) >= 1
                    ? (item.quantity as number)
                    : invalid(),
                displayName: text(item.displayName),
                options:
                  item.options === undefined
                    ? Object.freeze([])
                    : Array.isArray(item.options) && item.options.length <= 50
                      ? Object.freeze(
                          item.options.map((option: Record<string, unknown>) =>
                            Object.freeze({
                              name: text(option.name),
                              quantity:
                                Number.isSafeInteger(option.quantity) &&
                                (option.quantity as number) >= 1
                                  ? (option.quantity as number)
                                  : invalid(),
                            }),
                          ),
                        )
                      : invalid(),
                subtotalMinor: amount(item.subtotalMinor),
                totalMinor: amount(item.totalMinor),
                reduction: reductionOf(item.reduction),
              }),
            ),
          ),
          takenOffDishes:
            round.takenOffDishes === undefined
              ? Object.freeze([])
              : Array.isArray(round.takenOffDishes) && round.takenOffDishes.length <= 200
                ? Object.freeze(
                    round.takenOffDishes.map((item: Record<string, unknown>) =>
                      Object.freeze({
                        orderItemReference:
                          typeof item.orderItemReference === "string" &&
                          reference.test(item.orderItemReference)
                            ? item.orderItemReference
                            : invalid(),
                        quantity:
                          Number.isSafeInteger(item.quantity) && (item.quantity as number) >= 1
                            ? (item.quantity as number)
                            : invalid(),
                        displayName: text(item.displayName),
                        ...(item.soldOut === undefined
                          ? {}
                          : item.soldOut === true
                            ? { soldOut: true as const }
                            : invalid()),
                      }),
                    ),
                  )
                : invalid(),
          subtotalMinor: amount(round.subtotalMinor),
          taxMinor: amount(round.taxMinor),
          totalMinor: amount(round.totalMinor),
          taxRoundingMinor: signed(round.taxRoundingMinor),
          paid: round.paid,
          orderedBy:
            round.orderedBy === undefined || round.orderedBy === null
              ? null
              : Number.isSafeInteger(round.orderedBy) && (round.orderedBy as number) >= 1
                ? (round.orderedBy as number)
                : invalid(),
          fromTableLabel:
            round.fromTableLabel === undefined || round.fromTableLabel === null
              ? null
              : typeof round.fromTableLabel === "string" &&
                  /^[^\p{Cc}\p{Cf}<>{}$]{1,40}$/u.test(round.fromTableLabel)
                ? round.fromTableLabel
                : invalid(),
          liveOrderedAt:
            round.liveOrderedAt === undefined || round.liveOrderedAt === null
              ? null
              : typeof round.liveOrderedAt === "string" &&
                  Number.isFinite(Date.parse(round.liveOrderedAt))
                ? new Date(Date.parse(round.liveOrderedAt)).toISOString()
                : invalid(),
        });
      }),
    ),
    owed: Object.freeze({
      subtotalMinor: amount(owed?.subtotalMinor),
      taxMinor: amount(owed?.taxMinor),
      totalMinor: amount(owed?.totalMinor),
    }),
    taxRoundingMinor: signed(raw.taxRoundingMinor),
    waitingRounds: waitingRoundsOf(raw.waitingRounds),
    consistent: raw.consistent,
    matchesOrderApartFromSplit: raw.matchesOrderApartFromSplit === true,
    settlement:
      settlement === null
        ? null
        : Object.freeze({
            method:
              settlement.method === "Cash" ||
              settlement.method === "CardMachine" ||
              settlement.method === "Online"
                ? settlement.method
                : invalid(),
            roundsMinor: amount(settlement.roundsMinor),
            tipMinor: amount(settlement.tipMinor),
            roundingMinor: amount(settlement.roundingMinor),
            totalMinor: amount(settlement.totalMinor),
            tenderedMinor:
              settlement.tenderedMinor === null ? null : amount(settlement.tenderedMinor),
            changeMinor: settlement.changeMinor === null ? null : amount(settlement.changeMinor),
            recordedAt: text(settlement.recordedAt),
            recordedAfterOutage: settlement.recordedAfterOutage === true,
          }),
    tips: tipsOf(raw.tips),
    split: splitOf(raw.split),
    writeOff: writeOffOf(raw.writeOff),
    onlinePayment: onlinePaymentOf(raw.onlinePayment),
  });
}

function splitOf(value: unknown): TableSplit | null {
  if (value === undefined || value === null) return null;
  const raw = value as Record<string, unknown>;
  const byGuests = raw.mode === "ByGuests";
  if (
    (raw.mode !== "Even" &&
      raw.mode !== "ByRounds" &&
      raw.mode !== "ByItems" &&
      raw.mode !== "ByGuests") ||
    typeof raw.stale !== "boolean" ||
    !Array.isArray(raw.dishChoices) ||
    !Array.isArray(raw.parts) ||
    // Guests paying by dish add a part each time one pays (a failed one is left out).
    raw.parts.length < (byGuests ? 0 : 2) ||
    raw.parts.length > (byGuests ? 100 : 20) ||
    !Number.isSafeInteger(raw.paidParts)
  )
    return invalid();
  const optionalAmount = (entry: unknown) =>
    entry === undefined || entry === null ? null : amount(entry);
  let previous = 0;
  return Object.freeze({
    mode: raw.mode,
    stale: raw.stale,
    paidInFull:
      typeof raw.paidInFull === "boolean"
        ? raw.paidInFull
        : raw.parts.length > 0 && raw.paidParts === raw.parts.length,
    restMinor: optionalAmount(raw.restMinor),
    restSubtotalMinor: optionalAmount(raw.restSubtotalMinor),
    restUnavailable: raw.restUnavailable === true,
    dishChoices: Object.freeze(
      raw.dishChoices.map((value: unknown) => {
        const choice = value as Record<string, unknown>;
        if (
          typeof choice.orderItemReference !== "string" ||
          !reference.test(choice.orderItemReference) ||
          !Number.isSafeInteger(choice.unit) ||
          (choice.partNumber !== null && !Number.isSafeInteger(choice.partNumber))
        )
          return invalid();
        return Object.freeze({
          orderItemReference: choice.orderItemReference,
          unit: choice.unit as number,
          partNumber: choice.partNumber as number | null,
        });
      }),
    ),
    paidParts: raw.paidParts as number,
    remainingMinor: amount(raw.remainingMinor),
    parts: Object.freeze(
      raw.parts.map((value: unknown, index: number) => {
        const part = value as Record<string, unknown>;
        const numbered = byGuests
          ? Number.isSafeInteger(part.partNumber) && Number(part.partNumber) > previous
          : part.partNumber === index + 1;
        if (
          !numbered ||
          !Array.isArray(part.roundNumbers) ||
          !Array.isArray(part.dishes) ||
          typeof part.guestPaying !== "boolean"
        )
          return invalid();
        const payment = part.payment as Record<string, unknown> | null;
        return Object.freeze({
          partNumber: (previous = Number(part.partNumber)),
          byStaff: part.byStaff === true,
          amountMinor: amount(part.amountMinor),
          subtotalMinor: amount(part.subtotalMinor),
          taxMinor: amount(part.taxMinor),
          roundNumbers: Object.freeze(
            part.roundNumbers.map((round: unknown) =>
              Number.isSafeInteger(round) ? (round as number) : invalid(),
            ),
          ),
          dishes: Object.freeze(
            part.dishes.map((value: unknown) => {
              const dish = value as Record<string, unknown>;
              if (!Number.isSafeInteger(dish.quantity) || typeof dish.shared !== "boolean")
                return invalid();
              return Object.freeze({
                displayName: text(dish.displayName),
                quantity: dish.quantity as number,
                shared: dish.shared,
              });
            }),
          ),
          payment:
            payment === null
              ? null
              : Object.freeze({
                  method:
                    payment.method === "Cash" ||
                    payment.method === "CardMachine" ||
                    payment.method === "Online"
                      ? payment.method
                      : invalid(),
                  tipMinor: amount(payment.tipMinor),
                  roundingMinor: amount(payment.roundingMinor),
                  totalMinor: amount(payment.totalMinor),
                  tenderedMinor:
                    payment.tenderedMinor === null ? null : amount(payment.tenderedMinor),
                  changeMinor: payment.changeMinor === null ? null : amount(payment.changeMinor),
                  recordedAt: text(payment.recordedAt),
                  recordedAfterOutage: payment.recordedAfterOutage === true,
                }),
          guestPaying: part.guestPaying,
        });
      }),
    ),
  });
}

function onlinePaymentOf(value: unknown): TableBill["onlinePayment"] {
  if (value === undefined || value === null) return null;
  const raw = value as Record<string, unknown>;
  if (
    !["InProgress", "Captured", "Failed", "Cancelled"].includes(String(raw.status)) ||
    typeof raw.totalMinor !== "string" ||
    !minor.test(raw.totalMinor) ||
    typeof raw.startedAt !== "string"
  )
    throw new TableCheckoutError("OutcomeUnknown");
  return Object.freeze({
    status: raw.status as "InProgress" | "Captured" | "Failed" | "Cancelled",
    totalMinor: raw.totalMinor,
    startedAt: raw.startedAt,
  });
}

function writeOffOf(value: unknown): TableBill["writeOff"] {
  if (value === undefined || value === null) return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.amountMinor !== "string" || !minor.test(raw.amountMinor))
    throw new TableCheckoutError("OutcomeUnknown");
  if (typeof raw.decidedAt !== "string") throw new TableCheckoutError("OutcomeUnknown");
  return Object.freeze({ amountMinor: raw.amountMinor, decidedAt: raw.decidedAt });
}

/** Canada's cash rounding (as the server applies it): to the nearest 5 cents by the last digit. */
export function cashTotalMinor(totalMinor: bigint): bigint {
  const digit = totalMinor % 10n;
  if (digit === 0n || digit === 5n) return totalMinor;
  if (digit <= 2n) return totalMinor - digit;
  if (digit <= 7n) return totalMinor + 5n - digit;
  return totalMinor + 10n - digit;
}

const codes: Readonly<Record<string, TableCheckoutErrorCode>> = {
  not_started: "NotStarted",
  not_pay_later: "NotPayLater",
  nothing_owed: "NothingOwed",
  bill_changed: "BillChanged",
  tender_short: "TenderShort",
  already_paid: "AlreadyPaid",
  guest_paying: "GuestPaying",
  split_locked: "SplitLocked",
  rounds_waiting: "RoundsWaiting",
  tips_off: "TipsOff",
  tip_choices_changed: "TipChoicesChanged",
  taken_before_records: "TakenBeforeRecords",
  taken_before_ordered: "TakenBeforeOrdered",
  slip_amount_differs: "SlipAmountDiffers",
  slip_difference_needs_manager: "SlipDifferenceNeedsManager",
  slip_amount_invalid: "SlipAmountInvalid",
  idempotency_conflict: "BillChanged",
  not_ready: "NotReady",
  not_at_checkout: "NotStarted",
  version_conflict: "BillChanged",
  already_closed: "AlreadyPaid",
};

function tipsOf(value: unknown): TableBill["tips"] {
  if (value === undefined) return Object.freeze({ enabled: true, tierPercents: [10, 15, 18] });
  const raw = (value ?? {}) as Record<string, unknown>;
  const tiers = raw.tierPercents;
  if (
    typeof raw.enabled !== "boolean" ||
    !Array.isArray(tiers) ||
    tiers.length !== 3 ||
    tiers.some((n) => !Number.isSafeInteger(n) || Number(n) < 1 || Number(n) > 50) ||
    !(Number(tiers[0]) < Number(tiers[1]) && Number(tiers[1]) < Number(tiers[2]))
  )
    return invalid();
  return Object.freeze({ enabled: raw.enabled, tierPercents: Object.freeze(tiers.map(Number)) });
}

function waitingRoundsOf(value: unknown): TableBill["waitingRounds"] {
  if (value === undefined) return Object.freeze([]);
  if (!Array.isArray(value) || value.length > 200) return invalid();
  return Object.freeze(
    value.map((entry: unknown) => {
      const round = (entry ?? {}) as Record<string, unknown>;
      const ref = (candidate: unknown) =>
        typeof candidate === "string" && reference.test(candidate) ? candidate : invalid();
      return Object.freeze({
        orderReference: ref(round.orderReference),
        orderBatchReference: ref(round.orderBatchReference),
        heldAt:
          typeof round.heldAt === "string" && Number.isFinite(Date.parse(round.heldAt))
            ? round.heldAt
            : invalid(),
        reason:
          round.reason === "FirstOrder" ||
          round.reason === "PhoneRapid" ||
          round.reason === "TableRapid"
            ? round.reason
            : invalid(),
        itemCount:
          Number.isSafeInteger(round.itemCount) && (round.itemCount as number) >= 0
            ? (round.itemCount as number)
            : invalid(),
        totalMinor: amount(round.totalMinor),
        orderedBy:
          round.orderedBy === null || round.orderedBy === undefined
            ? null
            : Number.isSafeInteger(round.orderedBy) && (round.orderedBy as number) >= 1
              ? (round.orderedBy as number)
              : invalid(),
      });
    }),
  );
}

function reductionOf(value: unknown) {
  // Absent from an older server: no comps then.
  if (value === undefined || value === null) return null;
  if (typeof value !== "object") return invalid();
  const entry = value as Record<string, unknown>;
  if (
    (entry.kind !== "Comp" && entry.kind !== "Percent" && entry.kind !== "Amount") ||
    (entry.kind === "Percent" ? typeof entry.percent !== "number" : entry.percent !== null)
  )
    return invalid();
  return Object.freeze({
    kind: entry.kind,
    percent: entry.percent as number | null,
    amountMinor: amount(entry.amountMinor),
    netMinor: entry.netMinor === undefined ? null : amount(entry.netMinor),
    ...(entry.points === true ? { points: true } : {}),
    ...(entry.compedQuantity === undefined
      ? {}
      : entry.kind === "Comp" &&
          Number.isSafeInteger(entry.compedQuantity) &&
          (entry.compedQuantity as number) >= 1 &&
          (entry.compedQuantity as number) <= 999
        ? { compedQuantity: entry.compedQuantity as number }
        : invalid()),
  });
}

export function createTableCheckoutClient(fetcher: typeof fetch = fetch) {
  const post = async (path: string, csrf: string, body: unknown, signal?: AbortSignal) => {
    if (!/^[A-Za-z0-9_-]{43}$/u.test(csrf)) throw new TableCheckoutError("Unavailable");
    let response: Response;
    try {
      response = await fetcher(path, {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        redirect: "error",
        signal: signal ?? null,
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-BOP-CSRF": csrf,
        },
        body: JSON.stringify(body),
      });
    } catch {
      throw new TableCheckoutError("OutcomeUnknown");
    }
    if (response.status === 401 || response.status === 403)
      throw new TableCheckoutError("PermissionDenied");
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const body = (payload ?? {}) as { error?: unknown; reasons?: unknown; totalMinor?: unknown };
      const code = typeof body.error === "string" ? codes[body.error] : undefined;
      if (response.status >= 500 && (code === undefined || code === "Unavailable"))
        throw new TableCheckoutError("ServerProblem");
      throw new TableCheckoutError(
        code ?? "Unavailable",
        Array.isArray(body.reasons)
          ? body.reasons.filter((r): r is string => typeof r === "string")
          : [],
        typeof body.totalMinor === "string" && /^[1-9][0-9]{0,11}$/u.test(body.totalMinor)
          ? body.totalMinor
          : null,
      );
    }
    if (response.headers.get("cache-control") !== "no-store")
      throw new TableCheckoutError("Unavailable");
    return payload;
  };
  return Object.freeze({
    async bill(csrf: string, diningSessionReference: string, signal?: AbortSignal) {
      return parseTableBill(
        await post("/merchant/dining/table-bill", csrf, { diningSessionReference }, signal),
      );
    },
    async settle(
      csrf: string,
      command: {
        readonly operationReference: string;
        readonly diningSessionReference: string;
        readonly method: "CardMachine" | "Cash";
        readonly tip:
          | { readonly kind: "None" }
          | { readonly kind: "Percent"; readonly percent: number }
          | { readonly kind: "Amount"; readonly amountMinor: string };
        readonly tenderedMinor: string | null;
        readonly slipReference: string | null;
        /** Paid while the system was down (paper), at this instant; null when paid now. */
        readonly takenAt: string | null;
        /** WP-2423 item 8 ④: the part of a split bill this payment is (null: the whole table). */
        readonly partNumber?: number | null;
        /**
         * What the bill (or the part) came to on screen when staff took the payment: the server
         * refuses it ("bill changed") when the bill changed meanwhile.
         */
        readonly owedMinor?: string;
        /**
         * WP-2423 batch 72 (DEC-PAPER-SLIP-AMOUNT): paid on paper, what the slip took (card) or the
         * cash taken, and why it differs from the bill. Left out when staff entered no amount.
         */
        readonly slipAmountMinor?: string;
        readonly slipDifferenceReason?: "PriceChanged" | "ChargedWrongAmount" | null;
      },
    ) {
      const { partNumber, ...rest } = command;
      const raw = (await post("/merchant/dining/table-settle", csrf, {
        ...rest,
        ...(partNumber === undefined || partNumber === null ? {} : { partNumber }),
        recordedAfterOutage: command.takenAt !== null,
      })) as { status?: unknown; bill?: unknown } | null;
      if (raw?.status !== "Recorded" && raw?.status !== "AlreadyRecorded") return invalid();
      return Object.freeze({ status: raw.status, bill: parseTableBill(raw.bill) });
    },
    /**
     * WP-2423 item 8 ④: split the table's bill evenly (2–20 people) or by rounds (each round to a
     * part), or go back to one payment ("Whole"). The server computes every part.
     */
    async split(
      csrf: string,
      command: {
        readonly operationReference: string;
        readonly diningSessionReference: string;
        readonly mode: "Whole" | "Even" | "ByRounds" | "ByItems";
        readonly people: number | null;
        readonly rounds:
          readonly { readonly roundNumber: number; readonly partNumber: number }[] | null;
        readonly dishes:
          | readonly {
              readonly orderItemReference: string;
              readonly unit: number;
              readonly partNumber: number | null;
            }[]
          | null;
      },
    ) {
      const raw = (await post("/merchant/dining/table-split", csrf, command)) as {
        status?: unknown;
        bill?: unknown;
      } | null;
      if (raw?.status !== "Recorded" && raw?.status !== "AlreadyRecorded") return invalid();
      return parseTableBill(raw.bill);
    },
    /** S4: stop a phone payment a guest gave up on (the Provider is asked first). */
    async stopOnlinePayment(csrf: string, diningSessionReference: string, signal?: AbortSignal) {
      const raw = (await post(
        "/merchant/dining/table-online-payment/stop",
        csrf,
        { diningSessionReference },
        signal,
      )) as { status?: unknown; bill?: unknown } | null;
      if (raw?.status !== "Stopped") return invalid();
      // M89: the stop was recorded but the bill could not be read with the answer: read it again.
      if (raw.bill === null) return null;
      return parseTableBill(raw.bill);
    },
    async leftWithoutPaying(
      csrf: string,
      command: {
        readonly orderReference: string;
        readonly operationReference: string;
        readonly expectedOrderVersion: number;
        readonly expectedClosureVersion: number;
      },
    ) {
      const raw = (await post("/merchant/orders/close-unpaid-departure", csrf, command)) as {
        status?: unknown;
        writtenOffMinor?: unknown;
      } | null;
      if (raw?.status !== "Recorded" && raw?.status !== "AlreadyRecorded") return invalid();
      return Object.freeze({ status: raw.status, writtenOffMinor: amount(raw.writtenOffMinor) });
    },
  });
}
