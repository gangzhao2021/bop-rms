import { t } from "./i18n/i18n.js";
import { sharedRead, type SharedReadScope } from "./shared-read.js";
import { parsePaidOrderWatch } from "./paid-order-watch.js";
export class CurrentOrderQueueError extends Error {
  constructor(readonly code: "PermissionDenied" | "NotFound" | "Unavailable" | "ServerProblem") {
    super(t("Current orders could not be loaded"));
    this.name = "CurrentOrderQueueError";
  }
}
const fail = (): never => {
  throw new CurrentOrderQueueError("Unavailable");
};
const ref = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const minorAmount = /^(0|[1-9][0-9]{0,17})$/u;
type TableBill = NonNullable<ReturnType<typeof parseTableBillBody>> & {
  /**
   * v15 batch 9 (DEC-TAX-WHOLE-RECEIPT): on an Order's detail, its share of the bill's tax
   * rounding as checkout takes it (after any comps), signed and never "0" (absent: none, or not a
   * detail). The Order's Total is as ordered and leaves it out; the bill to pay (or paid) has it.
   */
  readonly taxRoundingMinor?: string;
  /**
   * v15 b15 (DEC-TAX-WHOLE-RECEIPT): on an Order's detail, each of its pay-at-end rounds as the
   * table's bill charges it — after comps, its tax holding its share of the bill's tax rounding —
   * the figures checkout, the guest and the saved offline bill read (absent: an older server, or
   * not a detail).
   */
  readonly rounds?: readonly OrderBillRound[];
  /**
   * b40 review: on a table with tables merged into it (this Order's, or the one it was merged
   * into), each round's number on the whole bill by round reference, as checkout numbers it; a
   * round waiting for staff OK follows the bill's. Absent: the Order's own numbers.
   */
  readonly billRoundNumbers?: ReadonlyMap<string, number>;
  /**
   * b64 (v15 b62 live, S62 E): the bill is paid and its table is still checking out (the guests
   * may still be seated). Absent once the table is closed, or from an older server.
   */
  readonly checkingOut?: true;
  /**
   * v15 b19 (DEC-TAX-WHOLE-RECEIPT): on an Order's detail, what the dishes taken off its bill
   * before it was paid took off it — the bill with them less the bill without them, to the cent,
   * open, paid, split, merged or written off (absent: none, an older server, or not a detail).
   */
  readonly removedMinor?: string;
};
export interface OrderBillRound {
  readonly orderBatchReference: string;
  readonly subtotalMinor: string;
  readonly taxMinor: string;
  readonly totalMinor: string;
}
function parseBillRounds(value: unknown): readonly OrderBillRound[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > 500) return fail();
  const seen = new Set<string>();
  return Object.freeze(
    value.map((entry: unknown) => {
      if (entry === null || typeof entry !== "object" || Array.isArray(entry)) return fail();
      const raw = entry as Record<string, unknown>;
      const keys = ["orderBatchReference", "subtotalMinor", "taxMinor", "totalMinor"];
      if (Object.keys(raw).length !== keys.length || keys.some((key) => !Object.hasOwn(raw, key)))
        return fail();
      const { orderBatchReference, subtotalMinor, taxMinor, totalMinor } = raw;
      if (
        typeof orderBatchReference !== "string" ||
        !ref.test(orderBatchReference) ||
        seen.has(orderBatchReference) ||
        typeof subtotalMinor !== "string" ||
        !minorAmount.test(subtotalMinor) ||
        typeof taxMinor !== "string" ||
        !minorAmount.test(taxMinor) ||
        typeof totalMinor !== "string" ||
        !minorAmount.test(totalMinor)
      )
        return fail();
      seen.add(orderBatchReference);
      return Object.freeze({ orderBatchReference, subtotalMinor, taxMinor, totalMinor });
    }),
  );
}
function parseBillRoundNumbers(value: unknown): ReadonlyMap<string, number> {
  if (!Array.isArray(value) || value.length > 500) return fail();
  const numbers = new Map<string, number>();
  const used = new Set<number>();
  for (const entry of value as unknown[]) {
    const round = exact(entry, ["orderBatchReference", "roundNumber"]);
    if (
      typeof round.orderBatchReference !== "string" ||
      !ref.test(round.orderBatchReference) ||
      numbers.has(round.orderBatchReference) ||
      typeof round.roundNumber !== "number" ||
      !Number.isSafeInteger(round.roundNumber) ||
      round.roundNumber < 1 ||
      used.has(round.roundNumber)
    )
      return fail();
    numbers.set(round.orderBatchReference, round.roundNumber);
    used.add(round.roundNumber);
  }
  return numbers;
}
function parseTableBill(value: unknown, orderType: unknown): TableBill | null {
  if (
    value === null ||
    typeof value !== "object" ||
    !(
      Object.hasOwn(value, "taxRoundingMinor") ||
      Object.hasOwn(value, "rounds") ||
      Object.hasOwn(value, "removedMinor") ||
      Object.hasOwn(value, "billRoundNumbers") ||
      Object.hasOwn(value, "checkingOut")
    )
  )
    return parseTableBillBody(value, orderType);
  const { taxRoundingMinor, rounds, removedMinor, billRoundNumbers, checkingOut, ...rest } =
    value as Record<string, unknown>;
  if (
    (checkingOut !== undefined && checkingOut !== true) ||
    (taxRoundingMinor !== undefined &&
      (typeof taxRoundingMinor !== "string" || !/^-?[1-9][0-9]{0,5}$/u.test(taxRoundingMinor))) ||
    (removedMinor !== undefined &&
      (typeof removedMinor !== "string" || !minorAmount.test(removedMinor)))
  )
    return fail();
  const body = parseTableBillBody(rest, orderType);
  return body === null
    ? fail()
    : Object.freeze({
        ...body,
        ...(taxRoundingMinor === undefined ? {} : { taxRoundingMinor: taxRoundingMinor as string }),
        ...(rounds === undefined ? {} : { rounds: parseBillRounds(rounds) }),
        ...(removedMinor === undefined ? {} : { removedMinor: removedMinor as string }),
        ...(billRoundNumbers === undefined
          ? {}
          : { billRoundNumbers: parseBillRoundNumbers(billRoundNumbers) }),
        // b64: only a paid bill's table is said to be checking out.
        ...(checkingOut === true && body.paid !== null ? { checkingOut: true as const } : {}),
      });
}
/**
 * b60 review: what a table's payment (or its paid parts) took besides the rounds, and what went
 * back. Each figure is absent while it is zero (or from an older server).
 */
export interface TableBillTaken {
  /**
   * Owner 2026-11-03: what went back. b60: cash, card-machine refunds and refunds to a guest's
   * card the Provider answered Succeeded.
   */
  readonly refundedMinor?: string;
  /** b60: refunds to a guest's card still on their way. */
  readonly refundPendingMinor?: string;
  /** b60 review: the tip taken with the bill. */
  readonly tipMinor?: string;
  /** b60 review: the cash rounding taken with the bill (can be below zero). */
  readonly roundingMinor?: string;
}
const takenFields = ["refundedMinor", "refundPendingMinor", "tipMinor", "roundingMinor"] as const;
const signedMinorAmount = /^(0|-?[1-9][0-9]{0,17})$/u;
function takenKeys(value: unknown): readonly string[] {
  return value !== null && typeof value === "object"
    ? takenFields.filter((key) => Object.hasOwn(value, key))
    : [];
}
function parseTaken(value: Record<string, unknown>): TableBillTaken | null {
  const taken: Record<string, string> = {};
  for (const key of takenFields) {
    if (!Object.hasOwn(value, key)) continue;
    const figure = value[key];
    if (
      typeof figure !== "string" ||
      !(key === "roundingMinor" ? signedMinorAmount : minorAmount).test(figure)
    )
      return null;
    taken[key] = figure;
  }
  return taken;
}
function parseTableBillBody(
  value: unknown,
  orderType: unknown,
): {
  readonly totalMinor: string;
  /** Owner 2026-11-04 walkthrough: the guests left without paying; the amount written off. */
  readonly writtenOffMinor?: string;
  /** v15 M176: merged into another table; its dishes are on that bill, paid there or not yet. */
  readonly mergedInto?: { readonly tableLabel: string | null; readonly paid: boolean };
  readonly partlyPaid?: {
    readonly remainingMinor: string;
    readonly paidParts: number;
    /** Null: guests are paying by dish (a part per payment, no fixed count). */
    readonly partCount: number | null;
  } & TableBillTaken;
  readonly paid:
    | ({
        readonly amountMinor: string;
        /** WP-2423 item 8 ④: "Split" — paid part by part, every part paid. */
        readonly method: "CardMachine" | "Cash" | "Online" | "Split";
      } & TableBillTaken)
    | null;
} | null {
  if (value === null) return null;
  const withParts =
    value !== null && typeof value === "object" && Object.hasOwn(value, "partlyPaid");
  const withWriteOff =
    value !== null && typeof value === "object" && Object.hasOwn(value, "writtenOffMinor");
  const withMerge =
    value !== null && typeof value === "object" && Object.hasOwn(value, "mergedInto");
  const bill = exact(value, [
    "totalMinor",
    "paid",
    ...(withParts ? ["partlyPaid"] : []),
    ...(withWriteOff ? ["writtenOffMinor"] : []),
    ...(withMerge ? ["mergedInto"] : []),
  ]);
  if (
    orderType !== "DineIn" ||
    typeof bill.totalMinor !== "string" ||
    !minorAmount.test(bill.totalMinor)
  )
    return fail();
  if (bill.paid === null) {
    if (withMerge) {
      const into = exact(bill.mergedInto, ["tableLabel", "paid"]);
      if (
        (into.tableLabel !== null &&
          (typeof into.tableLabel !== "string" || into.tableLabel.length > 100)) ||
        typeof into.paid !== "boolean"
      )
        return fail();
      return Object.freeze({
        totalMinor: bill.totalMinor,
        paid: null,
        mergedInto: Object.freeze({
          tableLabel: into.tableLabel as string | null,
          paid: into.paid,
        }),
      });
    }
    if (withWriteOff) {
      if (typeof bill.writtenOffMinor !== "string" || !minorAmount.test(bill.writtenOffMinor))
        return fail();
      return Object.freeze({
        totalMinor: bill.totalMinor,
        paid: null,
        writtenOffMinor: bill.writtenOffMinor,
      });
    }
    if (!withParts) return Object.freeze({ totalMinor: bill.totalMinor, paid: null });
    const parts = exact(bill.partlyPaid, [
      "remainingMinor",
      "paidParts",
      "partCount",
      ...takenKeys(bill.partlyPaid),
    ]);
    const partsTaken = parseTaken(parts);
    if (
      partsTaken === null ||
      typeof parts.remainingMinor !== "string" ||
      !minorAmount.test(parts.remainingMinor) ||
      !Number.isSafeInteger(parts.paidParts) ||
      (parts.partCount !== null && !Number.isSafeInteger(parts.partCount))
    )
      return fail();
    return Object.freeze({
      totalMinor: bill.totalMinor,
      partlyPaid: Object.freeze({
        remainingMinor: parts.remainingMinor,
        paidParts: parts.paidParts as number,
        partCount: parts.partCount as number | null,
        ...partsTaken,
      }),
      paid: null,
    });
  }
  const paid = exact(bill.paid, ["amountMinor", "method", ...takenKeys(bill.paid)]);
  const taken = parseTaken(paid);
  if (
    taken === null ||
    typeof paid.amountMinor !== "string" ||
    !minorAmount.test(paid.amountMinor) ||
    (paid.method !== "CardMachine" &&
      paid.method !== "Cash" &&
      paid.method !== "Online" &&
      paid.method !== "Split")
  )
    return fail();
  return Object.freeze({
    totalMinor: bill.totalMinor,
    paid: Object.freeze({
      amountMinor: paid.amountMinor,
      method: paid.method,
      ...taken,
    }),
  });
}
/**
 * b62/b64 (v15 b61 and b62 live): a paid table bill all of whose money went back (given back, and
 * nothing still on its way to a guest's card), so no screen says only "Paid" for it.
 */
export function tablePaidFullyRefunded(
  paid: { readonly amountMinor: string } & TableBillTaken,
): boolean {
  const given = BigInt(paid.refundedMinor ?? "0");
  return (
    given > 0n && given >= BigInt(paid.amountMinor) && BigInt(paid.refundPendingMinor ?? "0") === 0n
  );
}
/**
 * Batch 65 (v15 b64 live, S64 B): what went back of a paid table bill, from Payment's figures —
 * nothing, part of it, all of it, or all of it with some still on its way to the guest's card — so
 * the Tables row, its panel and the Orders row never call a part-refunded bill "paid in full"
 * (已付清). The same rule as the checkout panel's heading (tableBillRefundState).
 */
export type TablePaidRefundState = "None" | "Part" | "Full" | "AllOnItsWay";
export function tablePaidRefundState(
  paid: { readonly amountMinor: string } & TableBillTaken,
): TablePaidRefundState {
  const given = BigInt(paid.refundedMinor ?? "0");
  const onItsWay = BigInt(paid.refundPendingMinor ?? "0");
  if (given + onItsWay <= 0n) return "None";
  if (given + onItsWay < BigInt(paid.amountMinor)) return "Part";
  return onItsWay === 0n ? "Full" : "AllOnItsWay";
}
function reference(value: unknown): string {
  if (typeof value !== "string" || !ref.test(value)) return fail();
  return value;
}
function exact(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (
    !value ||
    Object.getPrototypeOf(value) !== Object.prototype ||
    Reflect.ownKeys(value).length !== keys.length
  )
    return fail();
  return Object.fromEntries(
    keys.map((key) => {
      const d = Object.getOwnPropertyDescriptor(value, key);
      if (!d || !("value" in d) || !d.enumerable) return fail();
      return [key, d.value as unknown];
    }),
  );
}
function instant(value: unknown): string {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString() !== value
  )
    return fail();
  return value;
}
function date(value: unknown): string {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(Date.parse(`${value}T00:00:00.000Z`)) ||
    new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) !== value
  )
    return fail();
  return value;
}
/** WP-2423 Q6: why the Store cancelled a paid order or batch before the kitchen started. */
export const staffCancellationReasons = [
  "CUSTOMER_REQUEST",
  "SOLD_OUT",
  "STORE_ERROR",
  "DUPLICATE_ORDER",
  // DEC-TABLE-CLOSE-GUESTS-LEFT: a manager closed the table after the guests left.
  "GUEST_LEFT",
] as const;
export type StaffCancellationReason = (typeof staffCancellationReasons)[number];
const minorPattern = /^(0|[1-9][0-9]{0,17})$/;
function parseStaffCancellation(value: unknown, submittedAt: string) {
  if (value === null) return null;
  // WP-2423 Q7: how the refund is made; older servers without the keys refund online.
  const withMethod =
    value !== null && typeof value === "object" && Object.hasOwn(value, "refundMethod");
  const raw = exact(value, [
    "reasonCode",
    "cancelledAt",
    "refundStatus",
    ...(withMethod ? ["refundMethod", "refundAmountMinor"] : []),
  ]);
  const cancelledAt = instant(raw.cancelledAt);
  const refundMethod = withMethod ? raw.refundMethod : "Online";
  const refundAmountMinor = withMethod ? raw.refundAmountMinor : null;
  if (
    !staffCancellationReasons.includes(raw.reasonCode as StaffCancellationReason) ||
    (raw.refundStatus !== "Pending" && raw.refundStatus !== "Refunded") ||
    cancelledAt < submittedAt ||
    (refundMethod !== "Online" && refundMethod !== "CardMachine") ||
    // 46940b76 L2: an online refund's amount once Payment's compensation case is open (else null).
    (refundMethod === "Online"
      ? refundAmountMinor !== null &&
        (typeof refundAmountMinor !== "string" || !minorPattern.test(refundAmountMinor))
      : typeof refundAmountMinor !== "string" || !minorPattern.test(refundAmountMinor))
  )
    return fail();
  return Object.freeze({
    reasonCode: raw.reasonCode as StaffCancellationReason,
    cancelledAt,
    refundStatus: raw.refundStatus as "Pending" | "Refunded",
    /** WP-2423 Q7: CardMachine — staff refund it on the Store's card machine and record it.
     * refundAmountMinor: the card-machine amount; online, what the refund returns (46940b76 L2),
     * null until Payment opens its refund. */
    refundMethod: refundMethod as "Online" | "CardMachine",
    refundAmountMinor: refundAmountMinor as string | null,
  });
}
/** WP-2423 Q7 slice 2: a dine-in round staff entered for the table, and its card-machine payment. */
function parseStaffRound(value: unknown, orderType: unknown) {
  if (value === null) return null;
  // WP-2423 D5: what to charge while unpaid (older servers don't send it).
  const withDue =
    value !== null && typeof value === "object" && Object.hasOwn(value, "amountDueMinor");
  const raw = exact(value, [
    "recordedAfterOutage",
    "paidOnCardMachine",
    ...(withDue ? ["amountDueMinor"] : []),
  ]);
  if (typeof raw.recordedAfterOutage !== "boolean" || orderType !== "DineIn") return fail();
  let paid = null;
  if (raw.paidOnCardMachine !== null) {
    // WP-2423: what was refunded on the machine for the round (older servers don't send it).
    const withRefunded =
      typeof raw.paidOnCardMachine === "object" &&
      Object.hasOwn(raw.paidOnCardMachine, "refundedMinor");
    const p = exact(raw.paidOnCardMachine, [
      "amountMinor",
      "takenAt",
      ...(withRefunded ? ["refundedMinor"] : []),
    ]);
    const refunded = withRefunded ? p.refundedMinor : "0";
    if (
      typeof p.amountMinor !== "string" ||
      !minorPattern.test(p.amountMinor) ||
      typeof refunded !== "string" ||
      !minorPattern.test(refunded) ||
      BigInt(refunded) > BigInt(p.amountMinor)
    )
      return fail();
    paid = Object.freeze({
      amountMinor: p.amountMinor,
      takenAt: instant(p.takenAt),
      refundedMinor: refunded,
    });
  }
  const due = raw.amountDueMinor ?? null;
  if (
    due !== null &&
    (typeof due !== "string" || !minorPattern.test(due) || due === "0" || paid !== null)
  )
    return fail();
  return Object.freeze({
    recordedAfterOutage: raw.recordedAfterOutage,
    paidOnCardMachine: paid,
    amountDueMinor: due as string | null,
  });
}
/**
 * Batch 72 (v15 b70 live, DEC-UNPAID-ROUND-STAFF-PAYMENT): a guest's round of a pay-first table
 * that staff took at the table on the card machine or in cash — how, what it took (the cash total,
 * rounding included), when, and what went back since. Null for any other round.
 */
function parsePaidWithStaff(value: unknown, orderType: unknown) {
  if (value === null) return null;
  // Batch 73: the cash rounding of the round (absent from an older server: then "0").
  const withRounding =
    typeof value === "object" && value !== null && Object.hasOwn(value, "roundingMinor");
  const raw = exact(value, [
    "method",
    "amountMinor",
    "takenAt",
    "refundedMinor",
    ...(withRounding ? ["roundingMinor"] : []),
  ]);
  const roundingMinor = withRounding ? raw.roundingMinor : "0";
  if (
    orderType !== "DineIn" ||
    (raw.method !== "CardMachine" && raw.method !== "Cash") ||
    typeof roundingMinor !== "string" ||
    !signedMinorAmount.test(roundingMinor) ||
    // Only cash is rounded to the nickel, by at most 2 cents.
    (raw.method !== "Cash" && roundingMinor !== "0") ||
    BigInt(roundingMinor) > 2n ||
    BigInt(roundingMinor) < -2n ||
    typeof raw.amountMinor !== "string" ||
    !minorPattern.test(raw.amountMinor) ||
    typeof raw.refundedMinor !== "string" ||
    !minorPattern.test(raw.refundedMinor) ||
    BigInt(raw.refundedMinor) > BigInt(raw.amountMinor)
  )
    return fail();
  return Object.freeze({
    method: raw.method as "CardMachine" | "Cash",
    amountMinor: raw.amountMinor,
    /** What rounding the cash to the nickel moved the round by ("0" on the card machine). */
    roundingMinor,
    takenAt: instant(raw.takenAt),
    refundedMinor: raw.refundedMinor,
  });
}
const counterCancelReasons = [
  "COUNTER_GUEST_CHANGED_MIND",
  "COUNTER_ENTERED_WRONG",
  "COUNTER_GUEST_LEFT_UNPAID",
  // DEC-PAPER-ORDER-NEVER-RELEASED: a paper order entered again from its slip as a new order.
  "COUNTER_PAPER_REENTERED",
] as const;
export type CounterCancelReason = (typeof counterCancelReasons)[number];
function counterCancelled(value: unknown) {
  if (value === null) return null;
  // DEC-PAPER-ORDER-NEVER-RELEASED: a paper order closed as entered again names the new order's
  // number (absent from an older server).
  const withReentry = typeof value === "object" && Object.hasOwn(value, "reenteredOrderNumber");
  const raw = exact(value, [
    "reasonCode",
    "cancelledAt",
    ...(withReentry ? ["reenteredOrderNumber"] : []),
  ]);
  const reasonCode = counterCancelReasons.find((code) => code === raw.reasonCode);
  if (reasonCode === undefined) return fail();
  if (
    withReentry &&
    (reasonCode !== "COUNTER_PAPER_REENTERED" ||
      typeof raw.reenteredOrderNumber !== "string" ||
      !/^[1-9][0-9]{0,18}$/u.test(raw.reenteredOrderNumber))
  )
    return fail();
  return Object.freeze({
    reasonCode,
    cancelledAt: instant(raw.cancelledAt),
    /** The new order now carrying this paper order's sale, else null. */
    reenteredOrderNumber: withReentry ? (raw.reenteredOrderNumber as string) : null,
  });
}
/** WP-2423 Q7: a pickup order staff took at the counter, and its card-machine payment. */
function parseCounter(value: unknown, sourceChannel: unknown) {
  if (value === null || value === undefined) return null;
  // WP-2423 (v15 751dd768): while unpaid, when it is released and (one-order read) what to charge
  // (older servers send neither, or only the amount).
  const withPayBy = typeof value === "object" && Object.hasOwn(value, "payBy");
  const withDue = typeof value === "object" && Object.hasOwn(value, "amountDueMinor");
  // WP-2423 M127: absent from an older server (no cancel action then).
  const withCancel = typeof value === "object" && Object.hasOwn(value, "canCancelUnpaid");
  // DEC-PAPER-ORDER-NEVER-RELEASED: absent from an older server (no close-as-entered-again then).
  const withReentry = typeof value === "object" && Object.hasOwn(value, "canCloseAsReentered");
  const raw = exact(value, [
    "recordedAfterOutage",
    "paidOnCardMachine",
    ...(withPayBy ? ["payBy"] : []),
    ...(withDue ? ["amountDueMinor"] : []),
    ...(withCancel ? ["canCancelUnpaid", "cancelledBeforePayment"] : []),
    ...(withReentry ? ["canCloseAsReentered"] : []),
  ]);
  if (withCancel && typeof raw.canCancelUnpaid !== "boolean") return fail();
  if (withReentry && typeof raw.canCloseAsReentered !== "boolean") return fail();
  if (typeof raw.recordedAfterOutage !== "boolean" || sourceChannel !== "Pos") return fail();
  let paid = null;
  if (raw.paidOnCardMachine !== null) {
    // WP-2423 M52: a counter order paid in cash (amountMinor is then the cash taken).
    const inCash =
      typeof raw.paidOnCardMachine === "object" && Object.hasOwn(raw.paidOnCardMachine, "cash");
    const p = exact(raw.paidOnCardMachine, [
      "amountMinor",
      "takenAt",
      "recordedAfterOutage",
      "refundedMinor",
      ...(inCash ? ["cash"] : []),
    ]);
    const c = inCash ? exact(p.cash, ["tenderedMinor", "changeMinor", "roundingMinor"]) : null;
    if (
      (c !== null &&
        (typeof c.tenderedMinor !== "string" ||
          !minorPattern.test(c.tenderedMinor) ||
          typeof c.changeMinor !== "string" ||
          !minorPattern.test(c.changeMinor) ||
          typeof c.roundingMinor !== "string" ||
          !signedMinorAmount.test(c.roundingMinor))) ||
      typeof p.amountMinor !== "string" ||
      !minorPattern.test(p.amountMinor) ||
      typeof p.refundedMinor !== "string" ||
      !minorPattern.test(p.refundedMinor) ||
      BigInt(p.refundedMinor) > BigInt(p.amountMinor) ||
      typeof p.recordedAfterOutage !== "boolean"
    )
      return fail();
    paid = Object.freeze({
      amountMinor: p.amountMinor,
      /** When the card machine took it (a paper order's actual time). */
      takenAt: instant(p.takenAt),
      recordedAfterOutage: p.recordedAfterOutage,
      refundedMinor: p.refundedMinor,
      /** WP-2423 M52: paid in cash — what the guest handed over and the change (else null). */
      cash:
        c === null
          ? null
          : Object.freeze({
              tenderedMinor: c.tenderedMinor as string,
              changeMinor: c.changeMinor as string,
              /**
               * b68 (v15 b67 live, TM2 order 8): what rounding the cash to 5 cents moved the order
               * total by (−2: $3.67 taken as $3.65), so the detail's Total is the cash taken.
               */
              roundingMinor: c.roundingMinor as string,
            }),
    });
  }
  const payBy = withPayBy && raw.payBy !== null ? instant(raw.payBy) : null;
  const due = withDue ? raw.amountDueMinor : null;
  if (
    due !== null &&
    (typeof due !== "string" ||
      !minorPattern.test(due) ||
      due === "0" ||
      paid !== null ||
      (withPayBy && payBy === null))
  )
    return fail();
  if (paid !== null && payBy !== null) return fail();
  return Object.freeze({
    recordedAfterOutage: raw.recordedAfterOutage,
    paidOnCardMachine: paid,
    /** While unpaid: when the order is released if it is not paid (null when paid or unknown). */
    payBy,
    /** While unpaid, on the one-order read: what to charge on the card machine (else null). */
    amountDueMinor: due as string | null,
    /** WP-2423 M127: the caller may cancel this unpaid counter order now. */
    canCancelUnpaid: withCancel ? raw.canCancelUnpaid === true && payBy !== null : false,
    /**
     * DEC-PAPER-ORDER-NEVER-RELEASED: the caller may close this unpaid paper order as entered
     * again (once its pay-by time has passed), naming the new paper order.
     */
    canCloseAsReentered:
      withReentry && raw.recordedAfterOutage === true
        ? raw.canCloseAsReentered === true && payBy !== null
        : false,
    /** WP-2423 M127: staff cancelled it before payment: why and when (else null). */
    cancelledBeforePayment: withCancel ? counterCancelled(raw.cancelledBeforePayment) : null,
  });
}
/** WP-2423: the sum of an Order's succeeded online payments, from Payment. */
function parsePaidOnline(value: unknown) {
  if (value === null || value === undefined) return null;
  const raw = exact(value, ["amountMinor", "currencyCode"]);
  if (
    typeof raw.amountMinor !== "string" ||
    !minorPattern.test(raw.amountMinor) ||
    raw.amountMinor === "0" ||
    raw.currencyCode !== "CAD"
  )
    return fail();
  return Object.freeze({ amountMinor: raw.amountMinor, currencyCode: "CAD" as const });
}
/**
 * Batch 74 (v15 b73 live, DEMO Store 2 order 10): one tender's own figures in Payment's position —
 * what it took and what of it went back or is on its way back, as the money moved (cash after its
 * rounding). Never more back than it took.
 */
function parseTenderPosition(value: unknown) {
  const raw = exact(value, ["takenMinor", "refundedMinor", "refundPendingMinor"]);
  if (
    typeof raw.takenMinor !== "string" ||
    !minorPattern.test(raw.takenMinor) ||
    typeof raw.refundedMinor !== "string" ||
    !minorPattern.test(raw.refundedMinor) ||
    typeof raw.refundPendingMinor !== "string" ||
    !minorPattern.test(raw.refundPendingMinor) ||
    BigInt(raw.refundedMinor) + BigInt(raw.refundPendingMinor) > BigInt(raw.takenMinor)
  )
    return fail();
  return Object.freeze({
    takenMinor: raw.takenMinor,
    refundedMinor: raw.refundedMinor,
    refundPendingMinor: raw.refundPendingMinor,
  });
}
/**
 * WP-2423: how much of an Order's payments Payment has refunded or is refunding. Batch 74: with
 * each tender apart (online, card machine, cash), the order's figures are their sums.
 */
export interface OrderTenderPosition {
  readonly takenMinor: string;
  readonly refundedMinor: string;
  readonly refundPendingMinor: string;
}
export interface OrderPaymentPosition {
  readonly refundedMinor: string;
  readonly refundPendingMinor: string;
  /** Recorded online refunds never sent to the card company. */
  readonly refundNotSentMinor: string;
  /** Card-machine refunds still to be made on the machine (or given back in cash) and recorded. */
  readonly refundOnMachineMinor: string;
  /**
   * Batch 74: each tender's own figures (null or absent from an older server, whose figures were
   * the online payment's alone or, since v15 3cd0f8dd, every tender's at the Order's amounts).
   */
  readonly tenders?: {
    readonly online: OrderTenderPosition;
    readonly cardMachine: OrderTenderPosition;
    readonly cash: OrderTenderPosition;
  } | null;
}
function parsePaymentPosition(value: unknown): OrderPaymentPosition | null {
  if (value === null || value === undefined) return null;
  // WP-2423 M16: of the pending refund, what was never sent and what is still to be made on the
  // card machine. A server from before them answers neither (nothing is called unsent).
  const split =
    value !== null && typeof value === "object" && Object.hasOwn(value, "refundNotSentMinor");
  // Batch 74: each tender's own figures (absent from an older server: then null).
  const withTenders =
    value !== null && typeof value === "object" && Object.hasOwn(value, "tenders");
  const raw = exact(value, [
    "refundedMinor",
    "refundPendingMinor",
    ...(split ? ["refundNotSentMinor", "refundOnMachineMinor"] : []),
    ...(withTenders ? ["tenders"] : []),
  ]);
  const notSent = split ? raw.refundNotSentMinor : "0",
    onMachine = split ? raw.refundOnMachineMinor : "0";
  if (
    typeof raw.refundedMinor !== "string" ||
    !minorPattern.test(raw.refundedMinor) ||
    typeof raw.refundPendingMinor !== "string" ||
    !minorPattern.test(raw.refundPendingMinor) ||
    typeof notSent !== "string" ||
    !minorPattern.test(notSent) ||
    typeof onMachine !== "string" ||
    !minorPattern.test(onMachine) ||
    BigInt(notSent) + BigInt(onMachine) > BigInt(raw.refundPendingMinor)
  )
    return fail();
  let tenders: OrderPaymentPosition["tenders"] = null;
  if (withTenders) {
    const ways = exact(raw.tenders, ["online", "cardMachine", "cash"]);
    tenders = Object.freeze({
      online: parseTenderPosition(ways.online),
      cardMachine: parseTenderPosition(ways.cardMachine),
      cash: parseTenderPosition(ways.cash),
    });
    const all = [tenders.online, tenders.cardMachine, tenders.cash] as const;
    const sum = (pick: (way: (typeof all)[number]) => string) =>
      all.reduce((total, way) => total + BigInt(pick(way)), 0n);
    // The order's figures are the tenders' sums; what was never sent is online, and what is
    // still to make on the card machine or give back from the drawer is theirs.
    if (
      sum((way) => way.refundedMinor) !== BigInt(raw.refundedMinor) ||
      sum((way) => way.refundPendingMinor) !== BigInt(raw.refundPendingMinor) ||
      BigInt(notSent) > BigInt(tenders.online.refundPendingMinor) ||
      BigInt(onMachine) >
        BigInt(tenders.cardMachine.refundPendingMinor) + BigInt(tenders.cash.refundPendingMinor)
    )
      return fail();
  }
  return Object.freeze({
    refundedMinor: raw.refundedMinor,
    refundPendingMinor: raw.refundPendingMinor,
    refundNotSentMinor: notSent,
    refundOnMachineMinor: onMachine,
    // Absent from an older server's position.
    ...(tenders === null ? {} : { tenders }),
  });
}
/**
 * Batch 74: what went back, and is on its way back, of the online payment alone — the tender's own
 * figures; from an older server, the position's (then the online payment's on its own).
 */
export function onlinePositionOf(position: OrderPaymentPosition): {
  readonly refundedMinor: string;
  readonly refundPendingMinor: string;
  readonly refundNotSentMinor: string;
  readonly refundOnMachineMinor: string;
} {
  if (position.tenders == null) return position;
  return {
    refundedMinor: position.tenders.online.refundedMinor,
    refundPendingMinor: position.tenders.online.refundPendingMinor,
    refundNotSentMinor: position.refundNotSentMinor,
    refundOnMachineMinor: "0",
  };
}
/**
 * WP-2423: an unpaid dine-in round. When its payment failed it is cancelled automatically at
 * cancelsAt; the key is optional so older servers without it read as nothing due.
 */
function parsePaymentDue(
  value: unknown,
  submittedAt: string,
): null | {
  readonly status: "Failed" | "Awaiting";
  readonly cancelsAt: string | null;
  /**
   * Batch 77 (b76 live): staff stopped the guest's phone payment to take it at the table (the
   * server's own record, so every view and device says so after a language switch, the full page
   * or a reload). Present only then, on a failed round.
   */
  readonly phonePaymentStopped?: true;
} {
  if (value === null || value === undefined) return null;
  const stopped = typeof value === "object" && Object.hasOwn(value, "phonePaymentStopped");
  const raw = exact(value, ["status", "cancelsAt", ...(stopped ? ["phonePaymentStopped"] : [])]);
  if (raw.status !== "Failed" && raw.status !== "Awaiting") return fail();
  if (stopped && (raw.phonePaymentStopped !== true || raw.status !== "Failed")) return fail();
  // An awaiting round has a cancellation time only when no payment was started (WP-2423 item 5).
  if (raw.status === "Awaiting" && raw.cancelsAt === null)
    return Object.freeze({ status: "Awaiting" as const, cancelsAt: null as string | null });
  const cancelsAt = instant(raw.cancelsAt);
  if (cancelsAt <= submittedAt) return fail();
  return Object.freeze({
    status: raw.status as "Failed" | "Awaiting",
    cancelsAt,
    ...(stopped ? { phonePaymentStopped: true as const } : {}),
  });
}
/** WP-2423 Q9-G1: a held order (paid while the Store was offline). */
function parseAcceptanceHold(
  value: unknown,
  orderType: unknown,
  currentPhase: unknown,
  acceptBy: string | null,
) {
  if (value === null) return null;
  const raw = exact(value, [
    "holdReference",
    "orderBatchReference",
    "heldAt",
    "lapsedDeadline",
    "storeLastSeenAt",
    "decideBy",
    "refundChosen",
    "canRefund",
  ]);
  const decideBy = raw.decideBy === null ? null : instant(raw.decideBy);
  const lapsedDeadline = instant(raw.lapsedDeadline);
  const heldAt = instant(raw.heldAt);
  const storeLastSeenAt = raw.storeLastSeenAt === null ? null : instant(raw.storeLastSeenAt);
  if (
    orderType !== "Pickup" ||
    currentPhase !== "Submitted" ||
    typeof raw.refundChosen !== "boolean" ||
    typeof raw.canRefund !== "boolean" ||
    (raw.refundChosen && raw.canRefund) ||
    acceptBy !== decideBy ||
    heldAt < lapsedDeadline ||
    (storeLastSeenAt !== null && storeLastSeenAt >= lapsedDeadline)
  )
    return fail();
  return Object.freeze({
    holdReference: reference(raw.holdReference),
    orderBatchReference: reference(raw.orderBatchReference),
    heldAt,
    lapsedDeadline,
    storeLastSeenAt,
    /** Null while the Store is still offline; then back online + 15 minutes. */
    decideBy,
    refundChosen: raw.refundChosen,
    canRefund: raw.canRefund,
  });
}
export interface HeldStock {
  readonly since: string;
  readonly state: "Open" | "Ended";
  readonly orderBatchReference: string;
  readonly productionStarted: boolean;
}
function parseHeldStock(value: unknown): HeldStock | null {
  if (value === null) return null;
  const raw = exact(value, ["since", "state", "orderBatchReference", "productionStarted"]);
  if ((raw.state !== "Open" && raw.state !== "Ended") || typeof raw.productionStarted !== "boolean")
    return fail();
  return Object.freeze({
    since: instant(raw.since),
    state: raw.state,
    orderBatchReference: reference(raw.orderBatchReference),
    productionStarted: raw.productionStarted,
  });
}
/** Orders v2: a list row's summary — strict, so an unexpected field fails closed. */
function parseOrderSummary(value: unknown, orderType: unknown) {
  if (value === null) return null;
  const raw = exact(value, ["items", "lineCount", "pickupName", "tableLabel"]);
  const text = (entry: unknown, max: number) =>
    typeof entry === "string" &&
    entry.length <= max &&
    entry.trim() === entry &&
    !/[\p{Cc}\p{Cf}]/u.test(entry)
      ? entry
      : fail();
  if (!Array.isArray(raw.items) || raw.items.length === 0 || raw.items.length > 3) return fail();
  const items = raw.items.map((entry: unknown) => {
    const line = exact(entry, ["name", "option", "quantity"]);
    if (!Number.isSafeInteger(line.quantity) || Number(line.quantity) < 1) return fail();
    return Object.freeze({
      name: text(line.name, 200),
      option: line.option === null ? null : text(line.option, 200),
      quantity: Number(line.quantity),
    });
  });
  if (!Number.isSafeInteger(raw.lineCount) || Number(raw.lineCount) < items.length) return fail();
  const pickupName = raw.pickupName === null ? null : text(raw.pickupName, 120);
  const tableLabel = raw.tableLabel === null ? null : text(raw.tableLabel, 40);
  if (
    (pickupName !== null && orderType !== "Pickup") ||
    (tableLabel !== null && orderType !== "DineIn")
  )
    return fail();
  return Object.freeze({
    items: Object.freeze(items),
    lineCount: Number(raw.lineCount),
    pickupName,
    tableLabel,
  });
}
/** An Order left out of the list because this page couldn't read it (only what names it). */
export interface UnreadableQueuedOrder {
  readonly orderNumber: string | null;
  readonly orderType: "DineIn" | "Pickup" | null;
  readonly phase: string | null;
}
/**
 * DEC-CHECKOUT-SESSION-OUTAGE (review): online pickup this hour, as staff are told it on Orders —
 * full (counter orders still go through) until `endsAt`, and how many online guests it turned away.
 */
export interface PickupHourNotice {
  readonly full: boolean;
  readonly endsAt: string;
  readonly turnedAway: number;
}
function parsePickupHour(value: unknown): PickupHourNotice {
  const raw = exact(value, ["full", "endsAt", "turnedAway"]);
  if (
    typeof raw.full !== "boolean" ||
    typeof raw.endsAt !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u.test(raw.endsAt) ||
    !Number.isSafeInteger(raw.turnedAway) ||
    (raw.turnedAway as number) < 0
  )
    return fail();
  return Object.freeze({
    full: raw.full,
    endsAt: raw.endsAt,
    turnedAway: raw.turnedAway as number,
  });
}
/**
 * Batch 69 (inventory 2026-11-30): the server lists a table still seated from an earlier business
 * day with the first page, however many newer orders the Store has. Unlike the earlier-day orders
 * listed under today, it keeps its own day, so it is placed where that day's orders are (newest
 * day first, after today's), and the list never shows the same day heading twice.
 */
export function placeEarlierDayOrders<
  T extends { readonly businessDate: string | null; readonly listedBusinessDate: string | null },
>(earlier: readonly T[], page: readonly T[]): T[] {
  const ownDay = (order: T) =>
    order.businessDate !== null && order.listedBusinessDate === order.businessDate;
  const result = [...page];
  const seated = earlier
    .filter(ownDay)
    .map((order, index) => ({ order, index }))
    .sort((a, b) =>
      (a.order.businessDate ?? "") > (b.order.businessDate ?? "")
        ? -1
        : (a.order.businessDate ?? "") < (b.order.businessDate ?? "")
          ? 1
          : a.index - b.index,
    );
  for (const { order } of seated) {
    const day = order.businessDate ?? "";
    const at = result.findIndex((other) => (other.listedBusinessDate ?? "") < day);
    result.splice(at === -1 ? result.length : at, 0, order);
  }
  return [...earlier.filter((order) => !ownDay(order)), ...result];
}
/** The Orders read answers 50 Orders a page. */
const ordersPageLimit = 50;
/**
 * Batch 76: earlier-day Orders listed with the first page, at most: the tables still seated from
 * an earlier day (at most a page) and up to a page of other earlier-day Orders.
 */
export const earlierDayListLimit = 2 * ordersPageLimit;
export function parseCurrentOrderQueue(value: unknown, after: string | null = null) {
  // WP-2423 (2026-10-16 v15): earlier-day Orders listed with today's (older tables with a round
  // today, Orders still holding stock) come apart from the page (absent from an older server).
  const withEarlier =
    value !== null && typeof value === "object" && Object.hasOwn(value, "earlierDayItems");
  // DEC-PAID-ORDER-AUTO-ACCEPT: only at a Store that has it on or has orders from it.
  const withWatch =
    value !== null && typeof value === "object" && Object.hasOwn(value, "paidOrderWatch");
  // DEC-CHECKOUT-SESSION-OUTAGE: only while online pickup is full or has turned guests away.
  const withPickupHour =
    value !== null && typeof value === "object" && Object.hasOwn(value, "pickupHour");
  // Batch 56: the Store's Orders on its current business day (absent from an older server, or
  // while the server can't count them).
  const withTodayCount =
    value !== null && typeof value === "object" && Object.hasOwn(value, "todayOrderCount");
  // Batch 76: the earlier days' unfinished Orders the first page could not list (absent: none, or
  // an older server).
  const withNotListed =
    value !== null && typeof value === "object" && Object.hasOwn(value, "earlierDayNotListedCount");
  const raw = exact(value, [
    ...(withEarlier ? ["earlierDayItems"] : []),
    ...(withWatch ? ["paidOrderWatch"] : []),
    ...(withPickupHour ? ["pickupHour"] : []),
    ...(withTodayCount ? ["todayOrderCount"] : []),
    ...(withNotListed ? ["earlierDayNotListedCount"] : []),
    "items",
    "nextAfterOrderReference",
  ]);
  if (
    withTodayCount &&
    (typeof raw.todayOrderCount !== "number" ||
      !Number.isSafeInteger(raw.todayOrderCount) ||
      raw.todayOrderCount < 0)
  )
    return fail();
  if (
    withNotListed &&
    (after !== null ||
      typeof raw.earlierDayNotListedCount !== "number" ||
      !Number.isSafeInteger(raw.earlierDayNotListedCount) ||
      raw.earlierDayNotListedCount < 1)
  )
    return fail();
  const paidOrderWatch = parsePaidOrderWatch(raw.paidOrderWatch);
  const pickupHour = withPickupHour ? parsePickupHour(raw.pickupHour) : null;
  // The page holds up to 50 Orders. Earlier-day Orders (first page only): every table still
  // seated from an earlier day (Dining names at most 50) beside up to 50 others, so up to 100
  // (batch 76; b77 live, Test Merchant 2: 5 seated tables and 50 open pickups were refused at 50,
  // and Orders showed "Orders unavailable" with nothing). An older server mixed both in `items`.
  if (
    !Array.isArray(raw.items) ||
    raw.items.length > (withEarlier ? ordersPageLimit : 100) ||
    (withEarlier &&
      (!Array.isArray(raw.earlierDayItems) ||
        raw.earlierDayItems.length > earlierDayListLimit ||
        (after !== null && raw.earlierDayItems.length > 0)))
  )
    return fail();
  let previous = after;
  // Orders of the page in their newest-first sequence (earlier-day Orders are outside it).
  let paged = 0;
  const seen = new Set<string>();
  // The list itself is wrong (out of order, an Order twice): nothing in it can be relied on.
  let brokenAnswer = false;
  const parseItem = (value: unknown, earlierDay: boolean) => {
    const withCounter =
      value !== null && typeof value === "object" && Object.hasOwn(value, "counter");
    const withHold =
      value !== null && typeof value === "object" && Object.hasOwn(value, "acceptanceHold");
    // WP-2423 Q21: the Store business day the Order belongs to (order numbers restart daily).
    const withBusinessDate =
      value !== null && typeof value === "object" && Object.hasOwn(value, "businessDate");
    // WP-2423 D4: the day the Order is listed under (absent from an older server).
    const withListedDate =
      withBusinessDate &&
      value !== null &&
      typeof value === "object" &&
      Object.hasOwn(value, "listedBusinessDate");
    // WP-2423: what the Order was paid online (absent from an older server).
    const withPaidOnline =
      value !== null && typeof value === "object" && Object.hasOwn(value, "paidOnline");
    // WP-2423: the refunds of that online payment on a list row (absent from an older server).
    const withPosition =
      value !== null && typeof value === "object" && Object.hasOwn(value, "paymentPosition");
    // WP-2423 (2026-10-16): stock still set aside for an earlier-day Order (absent from an older server).
    const withHeldStock =
      value !== null && typeof value === "object" && Object.hasOwn(value, "heldStock");
    // WP-2423 (2026-11-03): an accepted pickup of an earlier day that never ended (absent from an
    // older server).
    const withEarlierOpen =
      value !== null && typeof value === "object" && Object.hasOwn(value, "earlierOpenPickup");
    // WP-2423 item 8 ⑤: a dine-in Order's table session (absent from an older server).
    const withSession =
      value !== null && typeof value === "object" && Object.hasOwn(value, "diningSessionReference");
    // DEC-DINING-GUEST-TABLE-START: sent only for a table a guest started.
    const withGuestStart =
      value !== null && typeof value === "object" && Object.hasOwn(value, "startedByGuest");
    const withReady =
      value !== null && typeof value === "object" && Object.hasOwn(value, "readyToServeItemCount");
    // WP-2423 (2026-10-18): dine-in portions the kitchen is remaking (absent from an older server).
    const withRemaking =
      value !== null && typeof value === "object" && Object.hasOwn(value, "remakingItemCount");
    // WP-2423 (v15 2026-10-18): a pickup's kitchen state on the detail (absent from an older server).
    const withKitchen =
      value !== null && typeof value === "object" && Object.hasOwn(value, "kitchenPhase");
    // Orders v2 (2026-10-26): what the order is and who it is for (absent from an older server).
    const withSummary =
      value !== null && typeof value === "object" && Object.hasOwn(value, "summary");
    // WP-2423 (v15 751dd768): what this person may do with the payment (absent from an older server).
    const withCapabilities =
      value !== null && typeof value === "object" && Object.hasOwn(value, "canViewPayments");
    // DEC-DINE-IN-PAY-LATER: a pay-later table's bill (absent from an older server).
    const withTableBill =
      value !== null && typeof value === "object" && Object.hasOwn(value, "tableBill");
    // WP-2423 (M23): a dish in it sold out or came off the menu since it was ordered (only then).
    const withSoldOutNow =
      value !== null && typeof value === "object" && Object.hasOwn(value, "soldOutNow");
    const item = exact(value, [
      ...(withSoldOutNow ? ["soldOutNow"] : []),
      ...(withSummary ? ["summary"] : []),
      ...(withTableBill ? ["tableBill"] : []),
      ...(withCapabilities ? ["canRecordCardMachinePayment", "canViewPayments"] : []),
      ...(withReady ? ["readyToServeItemCount"] : []),
      ...(withRemaking ? ["remakingItemCount"] : []),
      ...(withKitchen ? ["kitchenPhase"] : []),
      ...(withHeldStock ? ["heldStock"] : []),
      ...(withEarlierOpen ? ["earlierOpenPickup"] : []),
      ...(withSession ? ["diningSessionReference"] : []),
      ...(withGuestStart ? ["startedByGuest"] : []),
      ...(withCounter ? ["counter"] : []),
      ...(withPaidOnline ? ["paidOnline"] : []),
      ...(withPosition ? ["paymentPosition"] : []),
      ...(withHold ? ["acceptanceHold"] : []),
      ...(withBusinessDate ? ["businessDate"] : []),
      ...(withListedDate ? ["listedBusinessDate"] : []),
      "orderReference",
      "orderNumber",
      "orderType",
      "sourceChannel",
      "submittedAt",
      "initialBatchReference",
      "canRequestAcceptance",
      "unfulfillable",
      "pickupNotCollected",
      "acceptBy",
      "awaitingPayment",
      "currentPhase",
      "currentVersion",
      "observedAt",
      "batches",
    ]);
    const orderReference = reference(item.orderReference);
    const businessDate = withBusinessDate ? date(item.businessDate) : null;
    const listedBusinessDate = withListedDate ? date(item.listedBusinessDate) : businessDate;
    // WP-2423 D4: an Order opened on an earlier day with a round today is listed later than it
    // was opened (first, with today's orders); it is outside the newest-first sequence.
    const carriedOver =
      businessDate !== null && listedBusinessDate !== null && listedBusinessDate > businessDate;
    // An Order listed twice is a broken answer.
    if (seen.has(orderReference)) {
      brokenAnswer = true;
      return fail();
    }
    seen.add(orderReference);
    // WP-2423: newest first; a following page continues with older Orders.
    if (!earlierDay && !carriedOver) {
      if (previous !== null && orderReference >= previous) {
        brokenAnswer = true;
        return fail();
      }
      previous = orderReference;
      paged += 1;
    }
    if (
      typeof item.pickupNotCollected !== "boolean" ||
      (item.unfulfillable !== null &&
        !["CapacityExpired", "SubmissionCancelled", "OrderNoLongerFulfillable"].includes(
          String(item.unfulfillable),
        )) ||
      (item.unfulfillable !== null && item.canRequestAcceptance !== false) ||
      typeof item.canRequestAcceptance !== "boolean" ||
      (item.canRequestAcceptance === true &&
        (item.currentPhase !== "Submitted" || item.currentVersion !== 1)) ||
      typeof item.orderNumber !== "string" ||
      !/^[A-Z0-9][A-Z0-9-]{0,39}$/.test(item.orderNumber) ||
      (item.orderType !== "DineIn" && item.orderType !== "Pickup") ||
      !["Api", "Pos", "Qr", "Web"].includes(String(item.sourceChannel)) ||
      (item.currentPhase !== null &&
        ![
          "Submitted",
          "Accepted",
          "InProgress",
          "Ready",
          "Rejected",
          "Cancelled",
          "Fulfilled",
        ].includes(String(item.currentPhase))) ||
      (item.currentPhase === null) !== (item.currentVersion === null) ||
      (item.currentVersion !== null &&
        (typeof item.currentVersion !== "number" ||
          !Number.isInteger(item.currentVersion) ||
          item.currentVersion < 1 ||
          item.currentVersion > 2147483647))
    )
      return fail();
    // WP-2423: dine-in items ready at the pass and not yet served (null from an older server).
    if (
      withReady &&
      (!Number.isSafeInteger(item.readyToServeItemCount) ||
        Number(item.readyToServeItemCount) < 0 ||
        (item.orderType !== "DineIn" && item.readyToServeItemCount !== 0))
    )
      return fail();
    const readyToServeItemCount = withReady ? Number(item.readyToServeItemCount) : null;
    if (
      withRemaking &&
      (!Number.isSafeInteger(item.remakingItemCount) ||
        Number(item.remakingItemCount) < 0 ||
        (item.orderType !== "DineIn" && item.remakingItemCount !== 0))
    )
      return fail();
    const remakingItemCount = withRemaking ? Number(item.remakingItemCount) : 0;
    const kitchenPhase = withKitchen ? item.kitchenPhase : null;
    if (
      kitchenPhase !== null &&
      (!(kitchenPhase === "InProgress" || kitchenPhase === "Ready") ||
        item.orderType !== "Pickup" ||
        item.currentPhase !== "Accepted")
    )
      return fail();
    const submittedAt = instant(item.submittedAt),
      observedAt = instant(item.observedAt);
    const heldStock = withHeldStock ? parseHeldStock(item.heldStock) : null;
    const earlierOpenPickup = withEarlierOpen ? item.earlierOpenPickup : false;
    if (
      typeof earlierOpenPickup !== "boolean" ||
      (earlierOpenPickup && item.orderType !== "Pickup")
    )
      return fail();
    const summary = withSummary ? parseOrderSummary(item.summary, item.orderType) : null;
    if (observedAt < submittedAt) return fail();
    // WP-2423 Q1: only a paid pickup still awaiting acceptance has a deadline.
    const acceptBy = item.acceptBy === null ? null : instant(item.acceptBy);
    if (
      acceptBy !== null &&
      (item.orderType !== "Pickup" ||
        item.currentPhase !== "Submitted" ||
        item.unfulfillable !== null ||
        acceptBy <= submittedAt)
    )
      return fail();
    // WP-2423 Q9-G1: paid while the Store was offline and held for a manager's decision.
    const acceptanceHold = withHold
      ? parseAcceptanceHold(item.acceptanceHold, item.orderType, item.currentPhase, acceptBy)
      : null;
    // WP-2423 Q1: no payment recorded yet — the customer has not paid, so nothing is acceptable.
    if (
      typeof item.awaitingPayment !== "boolean" ||
      (item.awaitingPayment &&
        (item.currentPhase !== "Submitted" ||
          item.unfulfillable !== null ||
          item.canRequestAcceptance !== false ||
          acceptBy !== null))
    )
      return fail();
    if (!Array.isArray(item.batches) || item.batches.length > 10000) return fail();
    const seenBatches = new Set<string>();
    let previousSequence = 0;
    const batches = item.batches.map((value) => {
      const withPaymentDue =
        value !== null && typeof value === "object" && Object.hasOwn(value, "paymentDue");
      const withStaffRound =
        value !== null && typeof value === "object" && Object.hasOwn(value, "staffRound");
      // Batch 72: a guest's round staff took at the table (absent from an older server).
      const withPaidWithStaff =
        value !== null && typeof value === "object" && Object.hasOwn(value, "paidWithStaff");
      // WP-2423 abandoned payment: absent from an older server (no cancel action then).
      const withCancelUnpaid =
        value !== null && typeof value === "object" && Object.hasOwn(value, "canCancelUnpaid");
      // WP-2423 (v15 2026-10-16): absent from an older server (no wait warning then).
      const withWaitingSince =
        value !== null &&
        typeof value === "object" &&
        Object.hasOwn(value, "awaitingAcceptanceSince");
      // Orders v3 (Owner 2026-10-26): when the round was sent (absent from an older server).
      const withSubmittedAt =
        value !== null && typeof value === "object" && Object.hasOwn(value, "submittedAt");
      // DEC-DINE-IN-PAY-LATER (rule 2): absent from an older server (no removal then).
      const withUnpaidRemoval =
        value !== null && typeof value === "object" && Object.hasOwn(value, "unpaidRemovableItems");
      // WP-2423 item 8 ① segment 2: absent from an older server (no comps then).
      const withComps =
        value !== null && typeof value === "object" && Object.hasOwn(value, "compableItems");
      // DEC-PAID-ORDER-AUTO-ACCEPT: only on a batch it applies to.
      const withAutomatic =
        value !== null &&
        typeof value === "object" &&
        Object.hasOwn(value, "acceptedAutomaticallyAt");
      const withNotSent =
        value !== null && typeof value === "object" && Object.hasOwn(value, "notSentAutomatically");
      // WP-2423 M10/M14: "Can't make it" on a paid batch not accepted yet (no automatic facts).
      const withCantMakeOnly =
        !withAutomatic &&
        value !== null &&
        typeof value === "object" &&
        Object.hasOwn(value, "canCantMake");
      // Whether it reached the kitchen and "Making it by hand": absent from an earlier server.
      const automaticExtras = withAutomatic
        ? (["reachedKitchen", "kept", "canKeep"] as const).filter((key) =>
            Object.hasOwn(value as object, key),
          )
        : [];
      // DEC-KITCHEN-ONE-TAP: absent from an older server (no warning then).
      const withKitchenReceived =
        value !== null && typeof value === "object" && Object.hasOwn(value, "kitchenReceivedAt");
      // WP-2423 M04: absent from an older server (no "sending to the kitchen" then).
      const withKitchenRelease =
        value !== null && typeof value === "object" && Object.hasOwn(value, "kitchenRelease");
      const withRefundLate =
        value !== null && typeof value === "object" && Object.hasOwn(value, "automaticRefundLate");
      // WP-2423 item 8 ⑤: a guest round waiting for staff OK (absent from an older server).
      const withWaitingForStaff =
        value !== null && typeof value === "object" && Object.hasOwn(value, "waitingForStaff");
      // b40: dishes taken off because they sold out (the API always sends it, empty when none;
      // absent from an older server).
      const withSoldOut =
        value !== null && typeof value === "object" && Object.hasOwn(value, "unpaidSoldOutItems");
      // Batch 70 (DEC-COMP-REVERSAL): comps undone on this round (absent from an older server).
      const withCompReversals =
        value !== null && typeof value === "object" && Object.hasOwn(value, "compReversals");
      const batch = exact(value, [
        "orderBatchReference",
        "sequence",
        ...(withAutomatic ? ["acceptedAutomaticallyAt", "canCantMake", ...automaticExtras] : []),
        ...(withCantMakeOnly ? ["canCantMake"] : []),
        ...(withNotSent ? ["notSentAutomatically"] : []),
        ...(withSubmittedAt ? ["submittedAt"] : []),
        "acceptanceStatus",
        "canRequestAcceptance",
        "canCancel",
        "staffCancellation",
        "canCancelItems",
        ...(withPaymentDue ? ["paymentDue"] : []),
        ...(withStaffRound ? ["staffRound"] : []),
        ...(withPaidWithStaff ? ["paidWithStaff"] : []),
        ...(withCancelUnpaid ? ["canCancelUnpaid"] : []),
        ...(withWaitingSince ? ["awaitingAcceptanceSince"] : []),
        ...(withUnpaidRemoval ? ["unpaidRemovableItems", "unpaidRemovedItems"] : []),
        ...(withComps ? ["compableItems", "compedItems"] : []),
        ...(withCompReversals ? ["compReversals"] : []),
        ...(withKitchenReceived ? ["kitchenReceivedAt"] : []),
        ...(withKitchenRelease ? ["kitchenRelease"] : []),
        ...(withRefundLate ? ["automaticRefundLate"] : []),
        ...(withWaitingForStaff ? ["waitingForStaff"] : []),
        ...(withSoldOut ? ["unpaidSoldOutItems"] : []),
      ]);
      const references = (list: unknown) =>
        Array.isArray(list) && list.length <= 500
          ? Object.freeze(list.map((entry) => reference(entry)))
          : fail();
      const unpaidRemovableItems = withUnpaidRemoval
        ? references(batch.unpaidRemovableItems)
        : Object.freeze([] as string[]);
      const unpaidRemovedItems = withUnpaidRemoval
        ? references(batch.unpaidRemovedItems)
        : Object.freeze([] as string[]);
      if (
        // Only an accepted dine-in round, never cancelled by the Store, has dishes to take off.
        (unpaidRemovableItems.length > 0 &&
          (item.orderType !== "DineIn" ||
            batch.acceptanceStatus !== "Accepted" ||
            item.currentVersion === null)) ||
        (unpaidRemovedItems.length > 0 && item.orderType !== "DineIn") ||
        unpaidRemovableItems.some((line) => unpaidRemovedItems.includes(line))
      )
        return fail();
      const unpaidSoldOutItems = withSoldOut
        ? references(batch.unpaidSoldOutItems)
        : Object.freeze([] as string[]);
      // Only a dish that was taken off can have been taken off because it sold out.
      if (unpaidSoldOutItems.some((line) => !unpaidRemovedItems.includes(line))) return fail();
      const compableItems = withComps ? references(batch.compableItems) : Object.freeze([]);
      const compedItems = withComps
        ? Array.isArray(batch.compedItems) && batch.compedItems.length <= 500
          ? Object.freeze(
              batch.compedItems.map((entry: unknown) => {
                // v15 M87/M161: why, when and by whom (read strictly when the server sends them).
                const recorded =
                  entry !== null && typeof entry === "object" && Object.hasOwn(entry, "reasonCode");
                // Batch 60: how many of the line's dishes the comp covers (older server: absent).
                const counted =
                  entry !== null &&
                  typeof entry === "object" &&
                  Object.hasOwn(entry, "compedQuantity");
                // Batch 70: the comp's record and whether this reader may undo it now.
                const undoable =
                  entry !== null &&
                  typeof entry === "object" &&
                  Object.hasOwn(entry, "reductionReference");
                const comp = exact(entry, [
                  ...(undoable ? ["reductionReference", "reversible"] : []),
                  "orderItemReference",
                  "kind",
                  "percent",
                  "amountMinor",
                  ...(recorded ? ["reasonCode", "decidedAt", "byLabel"] : []),
                  ...(counted ? ["compedQuantity", "lineQuantity"] : []),
                ]);
                const dishCount = (value: unknown) =>
                  Number.isSafeInteger(value) && (value as number) >= 1 && (value as number) <= 999;
                if (
                  counted &&
                  (!dishCount(comp.lineQuantity) ||
                    (comp.compedQuantity !== null &&
                      (comp.kind !== "Comp" ||
                        !dishCount(comp.compedQuantity) ||
                        (comp.compedQuantity as number) > (comp.lineQuantity as number))))
                )
                  return fail();
                if (
                  recorded &&
                  (typeof comp.reasonCode !== "string" ||
                    !/^[A-Z][A-Z0-9_]{0,63}$/u.test(comp.reasonCode) ||
                    typeof comp.decidedAt !== "string" ||
                    !Number.isFinite(Date.parse(comp.decidedAt)) ||
                    (comp.byLabel !== null &&
                      (typeof comp.byLabel !== "string" || comp.byLabel.length > 120)))
                )
                  return fail();
                if (
                  (comp.kind !== "Comp" && comp.kind !== "Percent" && comp.kind !== "Amount") ||
                  (comp.kind === "Percent"
                    ? typeof comp.percent !== "number" ||
                      !Number.isInteger(comp.percent) ||
                      comp.percent < 1 ||
                      comp.percent > 99
                    : comp.percent !== null) ||
                  typeof comp.amountMinor !== "string" ||
                  !/^[1-9][0-9]{0,15}$/u.test(comp.amountMinor)
                )
                  return fail();
                return Object.freeze({
                  orderItemReference: reference(comp.orderItemReference),
                  kind: comp.kind as "Comp" | "Percent" | "Amount",
                  percent: comp.percent as number | null,
                  amountMinor: comp.amountMinor,
                  ...(recorded
                    ? {
                        reasonCode: comp.reasonCode as string,
                        decidedAt: comp.decidedAt as string,
                        byLabel: comp.byLabel as string | null,
                      }
                    : {}),
                  ...(counted
                    ? {
                        compedQuantity: comp.compedQuantity as number | null,
                        lineQuantity: comp.lineQuantity as number,
                      }
                    : {}),
                  ...(undoable
                    ? {
                        reductionReference: reference(comp.reductionReference),
                        reversible: typeof comp.reversible === "boolean" ? comp.reversible : fail(),
                      }
                    : {}),
                });
              }),
            )
          : fail()
        : Object.freeze([]);
      const compReversals = withCompReversals
        ? Array.isArray(batch.compReversals) && batch.compReversals.length <= 500
          ? Object.freeze(
              batch.compReversals.map((entry: unknown) => {
                const undone = exact(entry, [
                  "orderItemReference",
                  "kind",
                  "percent",
                  "compedQuantity",
                  "lineQuantity",
                  "amountMinor",
                  "reasonCode",
                  "reversalReasonCode",
                  "reversedAt",
                  "byLabel",
                ]);
                const code = (value: unknown) =>
                  typeof value === "string" && /^[A-Z][A-Z0-9_]{0,63}$/u.test(value);
                const dishCount = (value: unknown) =>
                  Number.isSafeInteger(value) && (value as number) >= 1 && (value as number) <= 999;
                if (
                  (undone.kind !== "Comp" &&
                    undone.kind !== "Percent" &&
                    undone.kind !== "Amount") ||
                  (undone.percent !== null &&
                    (typeof undone.percent !== "number" ||
                      !Number.isInteger(undone.percent) ||
                      undone.percent < 1 ||
                      undone.percent > 99)) ||
                  (undone.compedQuantity !== null && !dishCount(undone.compedQuantity)) ||
                  !dishCount(undone.lineQuantity) ||
                  typeof undone.amountMinor !== "string" ||
                  !/^[1-9][0-9]{0,15}$/u.test(undone.amountMinor) ||
                  !code(undone.reasonCode) ||
                  !code(undone.reversalReasonCode) ||
                  typeof undone.reversedAt !== "string" ||
                  !Number.isFinite(Date.parse(undone.reversedAt)) ||
                  (undone.byLabel !== null &&
                    (typeof undone.byLabel !== "string" || undone.byLabel.length > 120))
                )
                  return fail();
                return Object.freeze({
                  orderItemReference: reference(undone.orderItemReference),
                  kind: undone.kind as "Comp" | "Percent" | "Amount",
                  percent: undone.percent as number | null,
                  compedQuantity: undone.compedQuantity as number | null,
                  lineQuantity: undone.lineQuantity as number,
                  amountMinor: undone.amountMinor,
                  reasonCode: undone.reasonCode as string,
                  reversalReasonCode: undone.reversalReasonCode as string,
                  reversedAt: undone.reversedAt as string,
                  byLabel: undone.byLabel as string | null,
                });
              }),
            )
          : fail()
        : Object.freeze(
            [] as {
              readonly orderItemReference: string;
              readonly kind: "Comp" | "Percent" | "Amount";
              readonly percent: number | null;
              readonly compedQuantity: number | null;
              readonly lineQuantity: number;
              readonly amountMinor: string;
              readonly reasonCode: string;
              readonly reversalReasonCode: string;
              readonly reversedAt: string;
              readonly byLabel: string | null;
            }[],
          );
      if ((compableItems.length > 0 || compedItems.length > 0) && item.orderType !== "DineIn")
        return fail();
      const awaitingAcceptanceSince = withWaitingSince ? batch.awaitingAcceptanceSince : null;
      const canCancelUnpaid = withCancelUnpaid ? batch.canCancelUnpaid : false;
      const staffRound = parseStaffRound(batch.staffRound ?? null, item.orderType);
      const paidWithStaff = parsePaidWithStaff(batch.paidWithStaff ?? null, item.orderType);
      // One way to pay a round: never a staff-entered round and a guest round at once.
      if (paidWithStaff !== null && staffRound !== null) return fail();
      const orderBatchReference = reference(batch.orderBatchReference);
      const staffCancellation = parseStaffCancellation(batch.staffCancellation, submittedAt);
      if (withPaymentDue && batch.paymentDue === undefined) return fail();
      const paymentDue = parsePaymentDue(batch.paymentDue, submittedAt);
      if (
        // WP-2423: only an unpaid, not accepted, not cancelled dine-in round has a payment due.
        (paymentDue !== null &&
          (item.orderType !== "DineIn" ||
            batch.acceptanceStatus !== "NotAccepted" ||
            staffCancellation !== null ||
            batch.canRequestAcceptance !== false ||
            batch.canCancel !== false ||
            batch.canCancelItems !== false)) ||
        (item.awaitingPayment === true && batch.canRequestAcceptance !== false) ||
        typeof canCancelUnpaid !== "boolean" ||
        // Only a paid dine-in round staff can accept now says when it was paid.
        (awaitingAcceptanceSince !== null &&
          (typeof awaitingAcceptanceSince !== "string" ||
            !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u.test(awaitingAcceptanceSince) ||
            !Number.isFinite(Date.parse(awaitingAcceptanceSince)) ||
            item.orderType !== "DineIn" ||
            batch.canRequestAcceptance !== true)) ||
        (canCancelUnpaid && paymentDue === null) ||
        typeof batch.sequence !== "number" ||
        !Number.isSafeInteger(batch.sequence) ||
        batch.sequence <= previousSequence ||
        seenBatches.has(orderBatchReference) ||
        (batch.sequence === 1) !== (orderBatchReference === item.initialBatchReference) ||
        !["Accepted", "NotAccepted", "Cancelled"].includes(String(batch.acceptanceStatus)) ||
        typeof batch.canRequestAcceptance !== "boolean" ||
        (batch.canRequestAcceptance &&
          (item.unfulfillable !== null ||
            batch.acceptanceStatus !== "NotAccepted" ||
            item.currentVersion === null ||
            !["Submitted", "Accepted", "InProgress", "Ready"].includes(String(item.currentPhase)) ||
            // WP-2423: a table's first round stays acceptable after later rounds changed the
            // Order (any order of acceptance); a pickup order's only round only as submitted.
            (batch.sequence === 1 &&
              item.orderType !== "DineIn" &&
              (item.currentVersion !== 1 || item.currentPhase !== "Submitted")))) ||
        typeof batch.canCancel !== "boolean" ||
        // WP-2423 Q6: a paid, accepted batch the kitchen has not started can be cancelled; v15
        // 2026-11-01: one paid and waiting for acceptance can be refused directly.
        (batch.canCancel &&
          (staffCancellation !== null ||
            (batch.acceptanceStatus !== "Accepted" && !batch.canRequestAcceptance) ||
            (batch.acceptanceStatus === "Accepted" && batch.canRequestAcceptance) ||
            item.unfulfillable !== null ||
            item.pickupNotCollected !== false ||
            item.currentVersion === null ||
            !(item.orderType === "Pickup"
              ? item.currentPhase === (batch.canRequestAcceptance ? "Submitted" : "Accepted")
              : ["Submitted", "Accepted", "InProgress", "Ready"].includes(
                  String(item.currentPhase),
                )))) ||
        typeof batch.canCancelItems !== "boolean" ||
        // WP-2423 Q6: items can be cancelled only in a paid, accepted batch the Store has not cancelled.
        (batch.canCancelItems &&
          (staffCancellation !== null ||
            batch.acceptanceStatus !== "Accepted" ||
            batch.canRequestAcceptance ||
            item.unfulfillable !== null ||
            item.pickupNotCollected !== false ||
            item.currentVersion === null)) ||
        // A pickup cancelled by the Store is a cancelled Order, or a Rejected one when the Store
        // refused it before accepting (v15 2026-11-01); a dine-in batch is a cancelled batch.
        (staffCancellation !== null &&
          (batch.canRequestAcceptance ||
            (item.orderType === "DineIn"
              ? batch.acceptanceStatus !== "Cancelled"
              : item.currentPhase !== "Cancelled" &&
                !(item.currentPhase === "Rejected" && batch.acceptanceStatus === "NotAccepted"))))
      )
        return fail();
      const kitchenRelease = withKitchenRelease
        ? parseKitchenRelease(batch.kitchenRelease, batch.acceptanceStatus)
        : null;
      if (
        withRefundLate &&
        (typeof batch.automaticRefundLate !== "boolean" ||
          (batch.automaticRefundLate &&
            (item.orderType !== "Pickup" || batch.canRequestAcceptance !== true)))
      )
        return fail();
      const waiting =
        withWaitingForStaff && batch.waitingForStaff !== null
          ? exact(batch.waitingForStaff, ["heldAt"])
          : null;
      // Only an unpaid guest round of a table not yet accepted waits for staff (no payment due).
      if (
        waiting !== null &&
        (item.orderType !== "DineIn" ||
          batch.acceptanceStatus !== "NotAccepted" ||
          paymentDue !== null ||
          staffCancellation !== null)
      )
        return fail();
      const waitingForStaff =
        waiting === null ? null : Object.freeze({ heldAt: instant(waiting.heldAt) });
      previousSequence = batch.sequence;
      seenBatches.add(orderBatchReference);
      const batchSubmittedAt = withSubmittedAt ? instant(batch.submittedAt) : null;
      const notSent = withNotSent
        ? exact(batch.notSentAutomatically, ["reason", "itemCount"])
        : null;
      if (
        ((withAutomatic || withCantMakeOnly) && typeof batch.canCantMake !== "boolean") ||
        automaticExtras.some((key) => typeof batch[key] !== "boolean") ||
        (notSent !== null &&
          (typeof notSent.reason !== "string" ||
            (notSent.itemCount !== null && !Number.isSafeInteger(notSent.itemCount))))
      )
        return fail();
      return Object.freeze({
        orderBatchReference,
        sequence: batch.sequence,
        /** DEC-PAID-ORDER-AUTO-ACCEPT: the System accepted it; null otherwise. */
        acceptedAutomaticallyAt: withAutomatic ? instant(batch.acceptedAutomaticallyAt) : null,
        /** Whoever can accept may give it back while the kitchen has not started it. */
        canCantMake: (withAutomatic || withCantMakeOnly) && batch.canCantMake === true,
        /** False only when it was sent but no ticket reached the kitchen. */
        reachedKitchen: !withAutomatic || batch.reachedKitchen !== false,
        /** Someone said it is being made by hand: a pickup's automatic refund is stopped. */
        kept: withAutomatic && batch.kept === true,
        /** Whoever can accept may say it is being made by hand (a pickup not yet marked). */
        canKeep: withAutomatic && batch.canKeep === true,
        /** Why a paid batch at a Store with the switch on is still here; null otherwise. */
        notSentAutomatically:
          notSent === null
            ? null
            : Object.freeze({
                reason: notSent.reason as string,
                itemCount: notSent.itemCount as number | null,
              }),
        /** Orders v3: when this round was sent; null from an older server. */
        submittedAt: batchSubmittedAt,
        acceptanceStatus: batch.acceptanceStatus as "Accepted" | "NotAccepted" | "Cancelled",
        canRequestAcceptance: batch.canRequestAcceptance,
        /** WP-2423 Q6: the caller may cancel this paid batch before the kitchen starts. */
        canCancel: batch.canCancel,
        /** WP-2423 Q6: the Store cancelled this batch; the payment is refunded in full. */
        staffCancellation,
        /** WP-2423 Q6 step 2: at least one item of this batch can be cancelled on its own now. */
        canCancelItems: batch.canCancelItems,
        /** WP-2423: this dine-in round is unpaid; when its payment failed, when it is cancelled. */
        paymentDue,
        /** WP-2423 abandoned payment: the caller may cancel this unpaid round now. */
        canCancelUnpaid: canCancelUnpaid as boolean,
        /** WP-2423 Q7 slice 2: staff entered this round for the table; its card-machine payment. */
        staffRound,
        /**
         * Batch 72 (DEC-UNPAID-ROUND-STAFF-PAYMENT): a guest's round staff took at the table on
         * the card machine or in cash (null otherwise, or from an older server).
         */
        paidWithStaff,
        /** WP-2423: when this paid dine-in round, awaiting acceptance, was paid (else null). */
        awaitingAcceptanceSince: awaitingAcceptanceSince as string | null,
        /** DEC-DINE-IN-PAY-LATER: dishes of this unpaid pay-later round staff may take off now. */
        unpaidRemovableItems,
        /** DEC-DINE-IN-PAY-LATER: dishes taken off this round's bill before the table paid. */
        unpaidRemovedItems,
        /** b40: of those, the dishes taken off because they sold out (staff read why). */
        unpaidSoldOutItems,
        /** WP-2423 item 8 ① segment 2: dishes a manager may comp or discount now. */
        compableItems,
        /** Comps and discounts on this round (tax included), never removed. */
        compedItems,
        /** Batch 70 (DEC-COMP-REVERSAL): comps undone on this round, with why, when and who. */
        compReversals,
        /**
         * WP-2423 M04: paid and accepted, still on its way to the kitchen (null once there, or from
         * an older server). "NotInKitchen": a minute after acceptance it has not arrived.
         */
        kitchenRelease,
        /** WP-2423 M04: a paid pickup past its deadline whose automatic refund has not happened. */
        automaticRefundLate: withRefundLate && batch.automaticRefundLate === true,
        /**
         * WP-2423 item 8 ⑤: a guest round waiting for staff OK — not in the kitchen and not on
         * the bill until staff send it (never cancelled by time); null otherwise.
         */
        waitingForStaff,
        /** DEC-KITCHEN-ONE-TAP: when this round reached the kitchen; null: not yet or unknown. */
        kitchenReceivedAt:
          withKitchenReceived && typeof batch.kitchenReceivedAt === "string"
            ? batch.kitchenReceivedAt
            : null,
      });
    });
    const counter = parseCounter(item.counter, item.sourceChannel);
    if (
      withCapabilities &&
      (typeof item.canRecordCardMachinePayment !== "boolean" ||
        typeof item.canViewPayments !== "boolean")
    )
      return fail();
    const paidOnline = parsePaidOnline(item.paidOnline);
    if (paidOnline !== null && counter !== null) return fail();
    const paymentPosition = parsePaymentPosition(item.paymentPosition);
    // Batch 74 (v15 b73 live, DEMO Store 2 order 10): Payment's position is read for an order paid
    // online; each tender was held to what it took in parsePaymentPosition. It covers every tender
    // (a position without tenders too, at the Order's amounts), so it is never held to the online
    // payment alone: that hid a valid table order from Orders and Tables after its first cash
    // refund ($22.04 back across three tenders against $5.37 paid online).
    if (paymentPosition !== null && paidOnline === null) return fail();
    if (
      item.currentVersion !== null &&
      batches[0]?.sequence !== 1 &&
      !(item.currentPhase === "Cancelled" && batches.length === 0)
    )
      return fail();
    return Object.freeze({
      batches: Object.freeze(batches),
      /** WP-2423 Q7: staff took this pickup at the counter (null for customer orders). */
      counter,
      /** WP-2423: what the customer paid online (null when unpaid, a counter order, or unknown). */
      paidOnline,
      /**
       * WP-2423: Payment's refunded and refunding amounts of that payment — the same position the
       * order detail reads — on a list row whose order has a refund (null when none or not read).
       */
      paymentPosition,
      orderReference,
      orderNumber: item.orderNumber,
      orderType: item.orderType,
      sourceChannel: item.sourceChannel as string,
      /** WP-2423 Q21: the Store business date of the Order (null from an older server). */
      businessDate,
      /**
       * WP-2423 D4: the business date the Order is listed under — today for an Order opened on an
       * earlier day that had a round today; otherwise its own business date.
       */
      listedBusinessDate,
      /**
       * WP-2423 (2026-10-16): this Order is from an earlier business day and still has stock set
       * aside — Open (still to make and hand over, or cancel) or Ended (only the stock is left).
       */
      heldStock,
      /** WP-2423 (2026-11-03): an accepted pickup of an earlier day that never ended. */
      earlierOpenPickup,
      /**
       * Batch 80 (b78 live, DEMO Store 2 "12/1 · 32"): the server listed this Order of an earlier
       * day with the first page under its own day, which it does only for a table still seated
       * (its dining session neither closed nor cancelled, batch 69). At a pay-first Store such a
       * table's bill reads paid and not checking out, yet its guests are still in the room.
       */
      ...(earlierDay && businessDate !== null && listedBusinessDate === businessDate
        ? { seatedFromEarlierDay: true as const }
        : {}),
      /** WP-2423 item 8 ⑤: the table's session of a dine-in Order (which phone sent each round). */
      diningSessionReference:
        !withSession || item.diningSessionReference === null || item.orderType !== "DineIn"
          ? null
          : reference(item.diningSessionReference),
      ...(withGuestStart && item.startedByGuest === true ? { startedByGuest: true as const } : {}),
      // b9: the reason its marked lines share, or Several (an older server sent only true).
      ...(withSoldOutNow
        ? item.soldOutNow === true
          ? { soldOutNow: "Several" as const }
          : item.soldOutNow === "SoldOut" ||
              item.soldOutNow === "Hidden" ||
              item.soldOutNow === "ChoiceSoldOut" ||
              item.soldOutNow === "Several"
            ? { soldOutNow: item.soldOutNow as "SoldOut" | "Hidden" | "ChoiceSoldOut" | "Several" }
            : fail()
        : {}),
      submittedAt,
      observedAt,
      initialBatchReference: reference(item.initialBatchReference),
      canRequestAcceptance: item.canRequestAcceptance,
      /** WP-2423: paid but no longer fulfillable; Payment refunds it (never accepted). */
      unfulfillable: item.unfulfillable as
        "CapacityExpired" | "SubmissionCancelled" | "OrderNoLongerFulfillable" | null,
      /** WP-2423: the Store closed this pickup as not collected (not refunded automatically). */
      pickupNotCollected: item.pickupNotCollected as boolean,
      /** WP-2423 Q1: when this paid pickup stops being acceptable (then Payment refunds it). */
      acceptBy,
      /** WP-2423 Q9-G1: paid while the Store was offline; a manager accepts or refunds it. */
      acceptanceHold,
      /** WP-2423 Q1: submitted but the customer's payment is not recorded yet. */
      awaitingPayment: item.awaitingPayment as boolean,
      /**
       * WP-2423 (v15 751dd768): this person may record a card-machine payment (counter order,
       * staff-entered round) and open Payments and refunds. An older server leaves them out: the
       * actions are offered and the server's refusal is explained.
       */
      canRecordCardMachinePayment: withCapabilities
        ? (item.canRecordCardMachinePayment as boolean)
        : true,
      canViewPayments: withCapabilities ? (item.canViewPayments as boolean) : true,
      /** DEC-DINE-IN-PAY-LATER: what a pay-later table owes on its bill, or what it paid. */
      tableBill: withTableBill ? parseTableBill(item.tableBill, item.orderType) : null,
      currentPhase: item.currentPhase as string | null,
      currentVersion: item.currentVersion as number | null,
      /**
       * WP-2423: dine-in items the kitchen marked ready that nobody served yet, in any round (the
       * Tables close dialog's rule); null from an older server.
       */
      readyToServeItemCount,
      /** WP-2423 (2026-10-18): dine-in portions the kitchen is remaking (0 when none or unknown). */
      remakingItemCount,
      /**
       * WP-2423 (v15 2026-10-18): what the kitchen shows for an accepted pickup ("InProgress" or
       * "Ready") before Ordering records it — on the list and the detail; null otherwise.
       */
      kitchenPhase: kitchenPhase as "InProgress" | "Ready" | null,
      /**
       * Orders v2: the first items (name, first option, quantity), how many lines, and who it is for
       * — the pickup name or the table; never a phone or email. Null from an older server.
       */
      summary,
    });
  };
  // v15 2026-11-01: one Order this page can't read is left out and named; it never takes the other
  // Orders away from staff for the shift. A row that doesn't even name its Order, or an answer with
  // nothing readable (a server and page out of step), is still refused whole.
  const unreadable: UnreadableQueuedOrder[] = [];
  const readable = (value: unknown, earlierDay: boolean) => {
    try {
      return [parseItem(value, earlierDay)];
    } catch (error) {
      if (brokenAnswer) throw error;
      const row = (value ?? {}) as Record<string, unknown>;
      const orderReference = reference(row.orderReference);
      seen.add(orderReference);
      const carriedOver =
        typeof row.businessDate === "string" &&
        typeof row.listedBusinessDate === "string" &&
        row.listedBusinessDate > row.businessDate;
      if (
        !earlierDay &&
        !carriedOver &&
        orderReference !== previous &&
        (previous === null || orderReference < previous)
      ) {
        previous = orderReference;
        paged += 1;
      }
      unreadable.push(
        Object.freeze({
          orderNumber:
            typeof row.orderNumber === "string" && /^[A-Za-z0-9-]{1,32}$/u.test(row.orderNumber)
              ? row.orderNumber
              : null,
          orderType:
            row.orderType === "DineIn" || row.orderType === "Pickup" ? row.orderType : null,
          phase:
            typeof row.currentPhase === "string" && /^[A-Za-z]{1,20}$/u.test(row.currentPhase)
              ? row.currentPhase
              : null,
        }),
      );
      return [];
    }
  };
  const earlier = withEarlier
    ? (raw.earlierDayItems as unknown[]).flatMap((value) => readable(value, true))
    : [];
  const page = raw.items.flatMap((value) => readable(value, false));
  if (unreadable.length > 0 && earlier.length + page.length === 0) return fail();
  const next = raw.nextAfterOrderReference === null ? null : reference(raw.nextAfterOrderReference);
  // A following page continues after the page's last Order. The current server answers exactly 50
  // Orders then; an older one left earlier-day Orders out of a fetched page (fewer than 50).
  if (
    next !== null &&
    (withEarlier
      ? raw.items.length !== ordersPageLimit || paged !== ordersPageLimit || next !== previous
      : paged > ordersPageLimit || previous === null || next > previous)
  )
    return fail();
  // Earlier-day Orders listed with today's come first; a table still seated from an earlier day
  // goes where its own day's orders are (batch 69).
  return Object.freeze({
    items: Object.freeze(placeEarlierDayOrders(earlier, page)),
    nextAfterOrderReference: next,
    /** DEC-PAID-ORDER-AUTO-ACCEPT: absent at a Store that does not use it. */
    ...(paidOrderWatch === null ? {} : { paidOrderWatch }),
    ...((pickupHour === null ? {} : { pickupHour }) as { readonly pickupHour?: PickupHourNotice }),
    ...((withTodayCount ? { todayOrderCount: raw.todayOrderCount } : {}) as {
      readonly todayOrderCount?: number;
    }),
    ...((withNotListed ? { earlierDayNotListedCount: raw.earlierDayNotListedCount } : {}) as {
      /** Batch 76: earlier days' unfinished Orders left off the first page (first page only). */
      readonly earlierDayNotListedCount?: number;
    }),
    unreadable: Object.freeze(unreadable),
  });
}
/** WP-2423 M04: how long a healthy Store takes at most to get an accepted paid round to the kitchen. */
export const KITCHEN_RELEASE_LATE_MS = 60_000;
function parseKitchenRelease(value: unknown, acceptanceStatus: unknown) {
  if (value === null) return null;
  const raw = exact(value, ["state", "acceptedAt"]);
  if ((raw.state !== "Sending" && raw.state !== "NotInKitchen") || acceptanceStatus !== "Accepted")
    return fail();
  return Object.freeze({
    state: raw.state as "Sending" | "NotInKitchen",
    acceptedAt: instant(raw.acceptedAt),
  });
}
/** Whether an accepted paid round should have reached the kitchen by now and has not. */
export function notInKitchen(
  release: { readonly state: "Sending" | "NotInKitchen"; readonly acceptedAt: string } | null,
  now: number,
): boolean {
  return (
    release !== null &&
    (release.state === "NotInKitchen" ||
      now - Date.parse(release.acceptedAt) >= KITCHEN_RELEASE_LATE_MS)
  );
}
/**
 * WP-2423 M04: paid orders that need a person — accepted rounds that did not reach the kitchen, and
 * pickups whose automatic refund did not go through. Home's attention line counts them.
 */
export function paidOrdersStuck(view: Pick<CurrentOrderQueue, "items">, now: number): number {
  return view.items.filter((order) =>
    order.batches.some(
      (batch) => notInKitchen(batch.kitchenRelease, now) || batch.automaticRefundLate,
    ),
  ).length;
}
export type CurrentOrderQueue = ReturnType<typeof parseCurrentOrderQueue>;
/**
 * WP-2423 follow-up: an order waits for acceptance when any of its rounds does (a pickup's only
 * round, or a table's later round). Home, the Orders page, its tab title and its chime all use this.
 */
export function isAwaitingAcceptance(order: CurrentOrderQueue["items"][number]): boolean {
  return order.batches.some((batch) => batch.canRequestAcceptance);
}
export function ordersAwaitingAcceptance(view: Pick<CurrentOrderQueue, "items">): number {
  return view.items.filter(isAwaitingAcceptance).length;
}
/**
 * WP-2423 (v15 2026-10-16): rounds awaiting acceptance across the orders, and how many of them are
 * paid dine-in rounds that waited `urgentMinutes` or longer (Home's count).
 */
export function roundsAwaitingAcceptance(
  view: Pick<CurrentOrderQueue, "items">,
  now: number,
  urgentMinutes: number,
): {
  readonly rounds: number;
  readonly urgentRounds: number;
  /** Batch 63 (F24): how long the longest-waiting paid round has waited, in whole minutes. */
  readonly longestWaitMinutes: number | null;
} {
  const batches = view.items.flatMap((order) =>
    order.batches.filter((batch) => batch.canRequestAcceptance),
  );
  const waits = batches
    .map((batch) =>
      batch.awaitingAcceptanceSince === null
        ? null
        : Math.floor((now - Date.parse(batch.awaitingAcceptanceSince)) / 60_000),
    )
    .filter((minutes): minutes is number => minutes !== null && Number.isFinite(minutes));
  return {
    rounds: batches.length,
    urgentRounds: waits.filter((minutes) => minutes >= urgentMinutes).length,
    longestWaitMinutes: waits.length === 0 ? null : Math.max(...waits),
  };
}
const money = (value: unknown) => {
  const raw = exact(value, ["amountMinor", "currencyCode"]);
  if (
    typeof raw.amountMinor !== "string" ||
    !/^-?(0|[1-9][0-9]{0,17})$/.test(raw.amountMinor) ||
    typeof raw.currencyCode !== "string" ||
    !/^[A-Z]{3}$/.test(raw.currencyCode)
  )
    return fail();
  return Object.freeze({ amountMinor: raw.amountMinor, currencyCode: raw.currencyCode });
};
const text = (value: unknown, max: number) =>
  typeof value === "string" && value.length <= max ? value : fail();
/**
 * WP-2423 Q6 step 2: the Store cancelled this item line; refund is the line's net + tax (never the
 * tip). The cancellation reference is present when the server exposes it (used to check the refund).
 */
function parseItemCancellation(value: unknown, submittedAt: string, currencyCode: string) {
  if (value === null) return null;
  const withReference =
    value !== null && typeof value === "object" && Object.hasOwn(value, "cancellationReference");
  const raw = exact(value, [
    "reasonCode",
    "cancelledAt",
    "refundStatus",
    "refund",
    ...(withReference ? ["cancellationReference"] : []),
  ]);
  const cancelledAt = instant(raw.cancelledAt);
  const refund = money(raw.refund);
  if (
    !staffCancellationReasons.includes(raw.reasonCode as StaffCancellationReason) ||
    (raw.refundStatus !== "Pending" && raw.refundStatus !== "Refunded") ||
    cancelledAt < submittedAt ||
    refund.amountMinor.startsWith("-") ||
    refund.currencyCode !== currencyCode
  )
    return fail();
  return Object.freeze({
    reasonCode: raw.reasonCode as StaffCancellationReason,
    cancelledAt,
    refundStatus: raw.refundStatus as "Pending" | "Refunded",
    refund,
    cancellationReference: withReference ? reference(raw.cancellationReference) : null,
  });
}
/** WP-2423 OPS-ORDER-DETAIL: one Order with what was ordered (names, options, notes, amounts). */
/**
 * WP-2423 Q10: the contact a pickup customer gave so the Store can reach them about this order
 * (detail only), or that it was removed after the retention period, or that none was given.
 */
export type OrderPickupContact =
  | {
      readonly status: "Available";
      readonly name: string;
      readonly channel: "Phone" | "Email";
      readonly value: string;
    }
  | {
      readonly status: "Removed";
      readonly removedAt: string;
      /**
       * v15 b12: the retention period, the guest's own request, or staff at their request; batch
       * 81: or the merchant left BOP.
       */
      readonly because: "Retention" | "GuestAsked" | "StaffOnGuestRequest" | "MerchantRetired";
    }
  | { readonly status: "NotGiven" };
function parsePickupContact(value: unknown, orderType: string): OrderPickupContact | null {
  if (value === null) return null;
  if (orderType !== "Pickup") return fail();
  const status =
    value !== null && typeof value === "object" ? (value as { status?: unknown }).status : null;
  if (status === "NotGiven") {
    exact(value, ["status"]);
    return Object.freeze({ status: "NotGiven" });
  }
  if (status === "Removed") {
    const raw = exact(value, ["status", "removedAt", "because"]);
    if (typeof raw.removedAt !== "string" || !Number.isFinite(Date.parse(raw.removedAt)))
      return fail();
    if (
      raw.because !== "Retention" &&
      raw.because !== "GuestAsked" &&
      raw.because !== "StaffOnGuestRequest" &&
      raw.because !== "MerchantRetired"
    )
      return fail();
    return Object.freeze({ status: "Removed", removedAt: raw.removedAt, because: raw.because });
  }
  const raw = exact(value, ["status", "name", "channel", "value"]);
  if (raw.status !== "Available" || (raw.channel !== "Phone" && raw.channel !== "Email"))
    return fail();
  const contact = text(raw.value, 254);
  if (
    raw.channel === "Phone"
      ? !/^\+[1-9][0-9]{6,14}$/u.test(contact)
      : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(contact)
  )
    return fail();
  const name = text(raw.name, 120);
  if (name.length < 1) return fail();
  return Object.freeze({ status: "Available", name, channel: raw.channel, value: contact });
}
/** WP-2423 M61: who did what on one order (names as staff screens show them, never an id). */
export interface OrderRecordPeople {
  readonly accepted: readonly {
    readonly round: number;
    readonly by: string | null;
    readonly at: string;
  }[];
  readonly handedOver: readonly { readonly name: string; readonly at: string }[];
  readonly payments: readonly {
    readonly method: "CardMachine" | "Cash" | "Online";
    readonly part: number | null;
    readonly round: number | null;
    readonly by: string | null;
    readonly at: string;
  }[];
  readonly cancellations: readonly {
    readonly what: "Order" | "Round" | "Items";
    readonly by: string;
    readonly at: string;
  }[];
  readonly refunds: readonly {
    readonly method: "CardMachine" | "Cash" | "Online";
    readonly amountMinor: string;
    readonly by: string;
    readonly approvedBy: string | null;
    readonly at: string;
    /**
     * v15 b15: the cash the drawer gave back for it (whole nickels) when not its amount; null or
     * absent (an older server) otherwise.
     */
    readonly cashGivenBackMinor?: string | null;
    /**
     * Batch 65 (v15 b64 live, order 79): why its refund request was asked — a counter refund given
     * back on the card machine or in cash for a request (absent otherwise, or an older server).
     */
    readonly reasonCode?: string;
  }[];
  readonly writeOff: {
    readonly amountMinor: string;
    readonly by: string;
    readonly approvedBy: string;
    readonly at: string;
  } | null;
  readonly paidOnlineByGuest: boolean;
}
const personName = (value: unknown) => {
  const name = text(value, 120);
  return name.trim().length === 0 ? fail() : name;
};
const optionalName = (value: unknown) => (value === null ? null : personName(value));
const count = (value: unknown, max: number) =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= max
    ? value
    : fail();
const list = (value: unknown, max: number): readonly unknown[] =>
  Array.isArray(value) && value.length <= max ? value : fail();
const payMethod = (value: unknown) =>
  value === "CardMachine" || value === "Cash" || value === "Online" ? value : fail();
export function parseOrderRecordPeople(value: unknown): OrderRecordPeople | null {
  if (value === null) return null;
  const raw = exact(value, [
    "accepted",
    "handedOver",
    "payments",
    "cancellations",
    "refunds",
    "writeOff",
    "paidOnlineByGuest",
  ]);
  if (typeof raw.paidOnlineByGuest !== "boolean") return fail();
  const writeOff =
    raw.writeOff === null
      ? null
      : (() => {
          const w = exact(raw.writeOff, ["amountMinor", "by", "approvedBy", "at"]);
          if (typeof w.amountMinor !== "string" || !minorAmount.test(w.amountMinor)) return fail();
          return Object.freeze({
            amountMinor: w.amountMinor,
            by: personName(w.by),
            approvedBy: personName(w.approvedBy),
            at: instant(w.at),
          });
        })();
  return Object.freeze({
    accepted: Object.freeze(
      list(raw.accepted, 500).map((entry) => {
        const a = exact(entry, ["round", "by", "at"]);
        return Object.freeze({
          round: count(a.round, 500),
          by: optionalName(a.by),
          at: instant(a.at),
        });
      }),
    ),
    handedOver: Object.freeze(
      list(raw.handedOver, 100).map((entry) => {
        const h = exact(entry, ["name", "at"]);
        return Object.freeze({ name: personName(h.name), at: instant(h.at) });
      }),
    ),
    payments: Object.freeze(
      list(raw.payments, 200).map((entry) => {
        const p = exact(entry, ["method", "part", "round", "by", "at"]);
        const method = payMethod(p.method);
        const by = optionalName(p.by);
        // A guest's own online payment names no staff member; a staff payment always does.
        if ((method === "Online") !== (by === null)) return fail();
        return Object.freeze({
          method,
          part: p.part === null ? null : count(p.part, 20),
          round: p.round === null ? null : count(p.round, 500),
          by,
          at: instant(p.at),
        });
      }),
    ),
    cancellations: Object.freeze(
      list(raw.cancellations, 200).map((entry) => {
        const c = exact(entry, ["what", "by", "at"]);
        if (c.what !== "Order" && c.what !== "Round" && c.what !== "Items") return fail();
        return Object.freeze({ what: c.what, by: personName(c.by), at: instant(c.at) });
      }),
    ),
    refunds: Object.freeze(
      list(raw.refunds, 200).map((entry) => {
        const withCash =
          entry !== null && typeof entry === "object" && Object.hasOwn(entry, "cashGivenBackMinor");
        const withReason =
          entry !== null && typeof entry === "object" && Object.hasOwn(entry, "reasonCode");
        const r = exact(entry, [
          "method",
          "amountMinor",
          "by",
          "approvedBy",
          "at",
          ...(withCash ? ["cashGivenBackMinor"] : []),
          ...(withReason ? ["reasonCode"] : []),
        ]);
        if (typeof r.amountMinor !== "string" || !minorAmount.test(r.amountMinor)) return fail();
        if (
          withReason &&
          (typeof r.reasonCode !== "string" || !/^[A-Z][A-Z0-9_]{0,63}$/u.test(r.reasonCode))
        )
          return fail();
        const cash = withCash ? r.cashGivenBackMinor : null;
        if (
          cash !== null &&
          (r.method !== "Cash" || typeof cash !== "string" || !minorAmount.test(cash))
        )
          return fail();
        return Object.freeze({
          method: payMethod(r.method),
          amountMinor: r.amountMinor,
          by: personName(r.by),
          approvedBy: optionalName(r.approvedBy),
          at: instant(r.at),
          ...(cash === null ? {} : { cashGivenBackMinor: cash as string }),
          ...(withReason ? { reasonCode: r.reasonCode as string } : {}),
        });
      }),
    ),
    writeOff,
    paidOnlineByGuest: raw.paidOnlineByGuest,
  });
}
function parseMoneyTakenBack(value: unknown) {
  if (!Array.isArray(value) || value.length > 100) return fail();
  return Object.freeze(
    value.map((entry: unknown) => {
      const raw = exact(entry, ["method", "amountMinor", "currencyCode", "recordedAt"]);
      if (
        (raw.method !== "Cash" && raw.method !== "CardMachine") ||
        typeof raw.amountMinor !== "string" ||
        !minorPattern.test(raw.amountMinor) ||
        raw.amountMinor === "0" ||
        raw.currencyCode !== "CAD" ||
        typeof raw.recordedAt !== "string" ||
        !Number.isFinite(Date.parse(raw.recordedAt))
      )
        return fail();
      return Object.freeze({
        method: raw.method as "Cash" | "CardMachine",
        amountMinor: raw.amountMinor,
        currencyCode: "CAD" as const,
        recordedAt: raw.recordedAt,
      });
    }),
  );
}
/**
 * WP-2423 batch 70 review (DEC-PAPER-SLIP-AMOUNT): a paper slip that took another amount than the
 * order, as recorded: what it took, the order's amount, the signed difference, why, whether a
 * manager recorded it and who (a name or role, never an identifier).
 */
export interface PaperSlipDifferenceEntry {
  readonly method: "Cash" | "CardMachine";
  readonly slipTakenMinor: string;
  readonly orderTakenMinor: string;
  readonly differenceMinor: string;
  readonly reason: "PriceChanged" | "ChargedWrongAmount";
  readonly byManager: boolean;
  readonly recordedBy: string;
  readonly recordedAt: string;
}
function parsePaperSlipDifferences(value: unknown): readonly PaperSlipDifferenceEntry[] {
  if (!Array.isArray(value) || value.length > 20) return fail();
  return Object.freeze(
    value.map((entry) => {
      const raw = exact(entry, [
        "method",
        "slipTakenMinor",
        "orderTakenMinor",
        "differenceMinor",
        "reason",
        "byManager",
        "recordedBy",
        "recordedAt",
      ]);
      const amount = (v: unknown, sign: boolean) =>
        typeof v === "string" && (sign ? /^-?[1-9][0-9]{0,10}$/u : /^[1-9][0-9]{0,10}$/u).test(v);
      if (
        (raw.method !== "Cash" && raw.method !== "CardMachine") ||
        !amount(raw.slipTakenMinor, false) ||
        !amount(raw.orderTakenMinor, false) ||
        !amount(raw.differenceMinor, true) ||
        BigInt(raw.differenceMinor as string) !==
          BigInt(raw.slipTakenMinor as string) - BigInt(raw.orderTakenMinor as string) ||
        (raw.reason !== "PriceChanged" && raw.reason !== "ChargedWrongAmount") ||
        typeof raw.byManager !== "boolean" ||
        typeof raw.recordedBy !== "string" ||
        raw.recordedBy.trim() === "" ||
        raw.recordedBy.length > 120 ||
        typeof raw.recordedAt !== "string" ||
        !Number.isFinite(Date.parse(raw.recordedAt))
      )
        return fail();
      return Object.freeze({
        method: raw.method,
        slipTakenMinor: raw.slipTakenMinor as string,
        orderTakenMinor: raw.orderTakenMinor as string,
        differenceMinor: raw.differenceMinor as string,
        reason: raw.reason,
        byManager: raw.byManager,
        recordedBy: raw.recordedBy,
        recordedAt: raw.recordedAt,
      });
    }),
  );
}
export function parseCurrentOrderDetail(value: unknown, orderReference: string) {
  // WP-2423: refunds of the online payment (absent from an older server).
  const withPosition =
    value !== null && typeof value === "object" && Object.hasOwn(value, "paymentPosition");
  // WP-2423 M61: who did what (absent from an older server).
  const withRecord = value !== null && typeof value === "object" && Object.hasOwn(value, "record");
  // WP-2423 M163: money taken back on the order (absent: not read, or an older server).
  const withTakenBack =
    value !== null && typeof value === "object" && Object.hasOwn(value, "moneyTakenBack");
  // WP-2423 batch 70 review: paper slip differences (absent: not read, or an older server).
  const withSlips =
    value !== null && typeof value === "object" && Object.hasOwn(value, "paperSlipDifferences");
  const raw = exact(value, [
    "screenId",
    "order",
    "lines",
    "pickupContact",
    ...(withPosition ? ["paymentPosition"] : []),
    ...(withRecord ? ["record"] : []),
    ...(withTakenBack ? ["moneyTakenBack"] : []),
    ...(withSlips ? ["paperSlipDifferences"] : []),
  ]);
  if (raw.screenId !== "OPS-ORDER-DETAIL") return fail();
  const queue = parseCurrentOrderQueue({ items: [raw.order], nextAfterOrderReference: null });
  const order = queue.items[0];
  if (!order || order.orderReference !== orderReference) return fail();
  const lines = exact(raw.lines, ["items", "totals"]);
  if (!Array.isArray(lines.items) || lines.items.length < 1 || lines.items.length > 100)
    return fail();
  const batches = new Set(order.batches.map((batch) => batch.orderBatchReference));
  const items = lines.items.map((value) => {
    // WP-2423 DEC-ALCOHOL: a line that contains alcohol says so (absent otherwise).
    const ageCheck =
      value !== null && typeof value === "object" && Object.hasOwn(value, "ageCheck");
    // WP-2423 (M23): sold out or off the menu here since it was ordered (absent otherwise).
    const withUnavailable =
      value !== null && typeof value === "object" && Object.hasOwn(value, "unavailableNow");
    const item = exact(value, [
      ...(ageCheck ? ["ageCheck"] : []),
      ...(withUnavailable ? ["unavailableNow"] : []),
      "orderItemReference",
      "orderBatchReference",
      "name",
      "options",
      "quantity",
      "customerNote",
      "unitPrice",
      "subtotal",
      "discount",
      "tax",
      "fee",
      "total",
      "canCancel",
      "cancellation",
    ]);
    if (
      typeof item.quantity !== "number" ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > 999 ||
      !Array.isArray(item.options) ||
      item.options.length > 100 ||
      typeof item.canCancel !== "boolean"
    )
      return fail();
    const total = money(item.total);
    const cancellation = parseItemCancellation(
      item.cancellation,
      order.submittedAt,
      total.currencyCode,
    );
    const batch = order.batches.find(
      (entry) => entry.orderBatchReference === item.orderBatchReference,
    );
    // WP-2423 Q6 step 2: only an uncancelled item of a batch that offers item cancellation.
    if (item.canCancel && (cancellation !== null || batch?.canCancelItems !== true)) return fail();
    return Object.freeze({
      orderItemReference: reference(item.orderItemReference),
      orderBatchReference: reference(item.orderBatchReference),
      /** Sequence of the batch the item was submitted in, when the Order still has that batch. */
      batchKnown: batches.has(String(item.orderBatchReference)),
      name: text(item.name, 500),
      options: Object.freeze(
        item.options.map((option: unknown) => {
          const o = exact(option, ["name", "quantity"]);
          if (typeof o.quantity !== "number" || !Number.isInteger(o.quantity) || o.quantity < 1)
            return fail();
          return Object.freeze({ name: text(o.name, 500), quantity: o.quantity });
        }),
      ),
      quantity: item.quantity,
      customerNote: item.customerNote === null ? null : text(item.customerNote, 2000),
      ageCheck: item.ageCheck === true,
      ...(withUnavailable
        ? ["SoldOut", "Hidden", "ChoiceSoldOut"].includes(String(item.unavailableNow))
          ? { unavailableNow: item.unavailableNow as "SoldOut" | "Hidden" | "ChoiceSoldOut" }
          : fail()
        : {}),
      unitPrice: money(item.unitPrice),
      subtotal: money(item.subtotal),
      discount: money(item.discount),
      tax: money(item.tax),
      fee: money(item.fee),
      total,
      /** WP-2423 Q6 step 2: this line may be cancelled now (kitchen not started, caller allowed). */
      canCancel: item.canCancel,
      cancellation,
    });
  });
  // A batch offers item cancellation exactly when one of its lines can be cancelled.
  for (const batch of order.batches)
    if (
      batch.canCancelItems !==
      items.some((item) => item.canCancel && item.orderBatchReference === batch.orderBatchReference)
    )
      return fail();
  // WP-2423 (3cd0f8dd M1): the tip the order's payments carried (absent from an older server).
  const withTip =
    lines.totals !== null && typeof lines.totals === "object" && Object.hasOwn(lines.totals, "tip");
  // WP-2423 DEC-TAX-WHOLE-RECEIPT: this Order's share of its table bill's tax rounding, signed
  // (absent from an older server: none). The total already includes it.
  const withTaxRounding =
    lines.totals !== null &&
    typeof lines.totals === "object" &&
    Object.hasOwn(lines.totals, "taxRounding");
  const totals = exact(lines.totals, [
    "subtotal",
    "discount",
    "tax",
    "fee",
    "total",
    ...(withTip ? ["tip"] : []),
    ...(withTaxRounding ? ["taxRounding"] : []),
  ]);
  const tip = withTip ? money(totals.tip) : null;
  if (
    tip !== null &&
    (tip.amountMinor.startsWith("-") || tip.currencyCode !== money(totals.total).currencyCode)
  )
    return fail();
  const taxRounding = withTaxRounding
    ? money(totals.taxRounding)
    : Object.freeze({ amountMinor: "0", currencyCode: money(totals.total).currencyCode });
  if (
    taxRounding.currencyCode !== money(totals.total).currencyCode ||
    taxRounding.amountMinor === "-0"
  )
    return fail();
  const paymentPosition = parsePaymentPosition(raw.paymentPosition);
  // Batch 74: as on the list (each tender held to what it took, never to the online payment alone).
  if (paymentPosition !== null && order.paidOnline === null) return fail();
  return Object.freeze({
    view: queue,
    order,
    /** WP-2423: refunded and refunding amounts of the online payment (null when not read). */
    paymentPosition,
    /** WP-2423 M163: money taken back after a refund made by mistake (null: not read). */
    moneyTakenBack: withTakenBack ? parseMoneyTakenBack(raw.moneyTakenBack) : null,
    /** WP-2423 batch 70 review: paper slips that took another amount (null: not read). */
    paperSlipDifferences: withSlips ? parsePaperSlipDifferences(raw.paperSlipDifferences) : null,
    pickupContact: parsePickupContact(raw.pickupContact, order.orderType),
    /** WP-2423 M61: who did what (null when not read or from an older server). */
    record: withRecord ? parseOrderRecordPeople(raw.record) : null,
    lines: Object.freeze({
      items: Object.freeze(items),
      totals: Object.freeze({
        subtotal: money(totals.subtotal),
        discount: money(totals.discount),
        tax: money(totals.tax),
        fee: money(totals.fee),
        total: money(totals.total),
        /** This Order's share of its table bill's tax rounding ("0" when none), in the total. */
        taxRounding,
        /** What the order's payments carried as tip (null from an older server). */
        tip,
      }),
    }),
  });
}
export type CurrentOrderDetail = ReturnType<typeof parseCurrentOrderDetail>;
export type CurrentOrderLine = CurrentOrderDetail["lines"]["items"][number];
/** WP-2423 Q6 step 2: what the cancelled items refund in total (null when nothing was cancelled). */
export function cancelledItemsRefund(items: readonly CurrentOrderLine[]) {
  const refunds = items.flatMap((item) => (item.cancellation ? [item.cancellation.refund] : []));
  const first = refunds[0];
  if (first === undefined) return null;
  if (refunds.some((refund) => refund.currencyCode !== first.currencyCode)) return null;
  return Object.freeze({
    amountMinor: refunds.reduce((sum, refund) => sum + BigInt(refund.amountMinor), 0n).toString(),
    currencyCode: first.currencyCode,
  });
}
export function createCurrentOrderQueueClient(fetcher: typeof fetch = fetch) {
  return Object.freeze({
    /** Tells the operator's log that Orders were left out (kinds only; best effort). */
    async reportUnreadable(csrf: string, rows: readonly UnreadableQueuedOrder[]) {
      await fetcher("/merchant/orders/unreadable-report", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        redirect: "error",
        headers: { "Content-Type": "application/json", "X-BOP-CSRF": csrf },
        body: JSON.stringify({
          count: rows.length,
          kinds: [...new Set(rows.map((row) => (row.orderType ?? "") + (row.phase ?? "")))],
        }),
      }).catch(() => undefined);
    },
    load(
      after: string | null,
      signal: AbortSignal,
      /** Batch 36: may join the same read already on its way (opening reads only). */
      share?: SharedReadScope,
    ) {
      if (after !== null) reference(after);
      const path =
        "/merchant/orders" + (after === null ? "" : "?after=" + encodeURIComponent(after));
      // Batch 36: the frame's refund warning and Home ask for the first page together.
      return sharedRead(
        fetcher,
        share,
        "GET " + path,
        signal,
        (shared) =>
          get(fetcher, path, shared, (value) => parseCurrentOrderQueue(value, after), {
            // Batch 56: the Store's orders on its business day, for the Orders header.
            "X-Bop-Orders-Count": "today",
            // Batch 76: and how many earlier days' unfinished orders the first page left off.
            "X-Bop-Orders-Earlier": "count",
            // Batch 77: and which rounds' phone payment staff stopped to take it at the table.
            "X-Bop-Orders-Stopped": "mark",
          }),
        // A cancelled read is refused as before, never shown.
        () => new CurrentOrderQueueError("Unavailable"),
      );
    },
    /**
     * WP-2423 (reads-under-burst): an opaque mark of what changed last among the Store's Orders.
     * Orders compares it every few seconds and reads its whole list when it moved.
     */
    loadChanges(signal: AbortSignal) {
      return get(fetcher, "/merchant/orders/changes", signal, (value) => {
        const raw = value as { schemaVersion?: unknown; mark?: unknown } | null;
        if (
          raw === null ||
          typeof raw !== "object" ||
          raw.schemaVersion !== 1 ||
          typeof raw.mark !== "string" ||
          !/^[0-9a-f]{32}$/u.test(raw.mark)
        )
          return fail();
        return raw.mark;
      });
    },
    /** WP-2423 OPS-ORDER-DETAIL; NotFound when the Order is not at the selected Store. */
    loadDetail(orderReference: string, signal: AbortSignal) {
      reference(orderReference);
      return get(
        fetcher,
        "/merchant/orders/detail?order=" + encodeURIComponent(orderReference),
        signal,
        (value) => parseCurrentOrderDetail(value, orderReference),
        // Batch 77: which rounds' phone payment staff stopped to take it at the table.
        { "X-Bop-Orders-Stopped": "mark" },
      );
    },
  });
}
/**
 * Batch 78: the first page lists up to 150 Orders (50 seated tables, 50 other earlier-day Orders
 * and the newest 50); a page of long tables passes 1 MiB (TM2's real page: 186 KB for 101 Orders,
 * 5.3 KB for a 7-round table). The bound stops only a runaway body.
 */
export const orderQueueMaximumResponseBytes = 4 * 1048576;
async function get<T>(
  fetcher: typeof fetch,
  path: string,
  signal: AbortSignal,
  parse: (value: unknown) => T,
  headers: Readonly<Record<string, string>> = {},
): Promise<T> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal.addEventListener("abort", abort, { once: true });
  if (signal.aborted) controller.abort();
  const timer = setTimeout(abort, 15000);
  try {
    if (controller.signal.aborted) return fail();
    const response = await fetcher(path, {
      method: "GET",
      credentials: "same-origin",
      redirect: "error",
      cache: "no-store",
      signal: controller.signal,
      headers: { Accept: "application/json", ...headers },
    });
    if (response.status === 401 || response.status === 403)
      throw new CurrentOrderQueueError("PermissionDenied");
    if (response.status === 404) throw new CurrentOrderQueueError("NotFound");
    // WP-2423 item 10: the server answered, and failed: the restaurant's wifi is fine.
    if (response.status >= 500) throw new CurrentOrderQueueError("ServerProblem");
    if (
      !response.ok ||
      response.headers.get("cache-control") !== "no-store" ||
      !response.headers.get("content-type")?.toLowerCase().startsWith("application/json")
    )
      return fail();
    const text = await response.text();
    // A full page (50 Orders, each with its rounds and up to three summary lines) passes 64 KiB on
    // an ordinary busy day (v15 2026-10-27: 67,530 bytes); the bound only stops a runaway body.
    if (controller.signal.aborted || text.length > orderQueueMaximumResponseBytes) return fail();
    return parse(JSON.parse(text) as unknown);
  } catch (error) {
    if (error instanceof CurrentOrderQueueError) throw error;
    return fail();
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", abort);
  }
}
