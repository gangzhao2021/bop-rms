import { t, withOneSentenceEnd } from "./i18n/i18n.js";
import { orderMoney } from "./order-money.js";
import { storeDate, storeLocalInputValue, storeLocalInstant, storeTime } from "./StoreTime.js";
import type { CounterOrderClientError } from "./staff-order-entry.js";
import type { CurrentOrderQueue } from "./current-order-queue-client.js";

/**
 * WP-2423 C2: card-machine payment text and slip time shared by the counter order page and the
 * payment and refund actions on Orders, kept apart so Orders does not load the counter page.
 */
const cad = (amountMinor: string) => orderMoney({ amountMinor, currencyCode: "CAD" });

export function payErrorText(
  error: CounterOrderClientError,
  /** WP-2423 M52: the payment was cash (no slip to check). */
  inCash = false,
) {
  switch (error.code) {
    case "AmountChanged":
      return error.totalMinor === null
        ? t("The amount changed. Charge the new total before recording it.")
        : t("The amount to charge is now {totalMinor}. Charge the difference, then record it.", {
            totalMinor: cad(error.totalMinor),
          });
    case "PaymentWindowClosed":
      return t(
        "The time to pay this order has ended and it was released. Refund the card machine payment and take the order again.",
      );
    case "AlreadyPaid":
      return t("This order is already paid. Check Orders before charging again.");
    case "NotPayable":
      return t(
        "This order can no longer be paid (released or changed). Refund the card machine payment if you charged it.",
      );
    case "Invalid":
      return inCash
        ? t("Check the cash received and the paid-at time.")
        : t("Check the slip reference and the paid-at time.");
    case "CashShort":
      return t("The cash received is less than the cash total.");
    // WP-2423 batch 70 (DEC-UNPAID-ROUND-STAFF-PAYMENT): a guest's round and their phone payment.
    case "PaidOnline":
      return t(
        "The guest just paid for this round on their phone, so nothing was recorded here. If you charged the card machine for it, refund that charge on the machine.",
      );
    case "PhonePaymentOpen":
      return t(
        "The guest's phone payment for this round is still going through, so nothing was recorded. Ask the guest and try again in a minute. If their phone payment goes through, refund any card machine charge on the machine.",
      );
    // DEC-PAPER-SEND-IDEMPOTENT (b11): a paper slip is recorded once, on one order.
    case "SlipAlreadyRecorded":
      return error.placedOrderNumber !== null
        ? t(
            "This paper slip is already recorded with order {number}, so it was not recorded again. Open order {number2} in Orders. If this is a different slip, check the reference printed on it.",
            { number: error.placedOrderNumber, number2: error.placedOrderNumber },
          )
        : t(
            "This paper slip is already recorded with another paper order, so it was not recorded again. Find it in Orders. If this is a different slip, check the reference printed on it.",
          );
    case "TakenBeforeRecords":
      return t(
        "That paid-at time is before this store started recording sales in the system. Check when it was paid and enter it again.",
      );
    case "PermissionDenied":
      return t(
        "Your role can't record payments. Ask the owner or a manager, or sign in as a staff member who can.",
      );
    case "OutcomeUnknown":
      return t(
        "No answer from the system. Record again — the same payment is never counted twice.",
      );
    default:
      return t("The payment could not be recorded. Try again.");
  }
}

/**
 * One card-machine (or cash) payment as staff entered it: the same key is the same payment command
 * (a retry reuses its operation), a corrected slip, time or cash is a new one.
 */
export function payIntentKey(
  orderBatchReference: string,
  expectedTotalMinor: string,
  inCash: boolean,
  slip: string,
  takenAt: string | null,
  tenderedMinor: string | null,
  /** WP-2423 batch 70: a paper slip's amount and reason (another one is another payment). */
  paperSlip: string | null = null,
): string {
  return JSON.stringify([
    orderBatchReference,
    expectedTotalMinor,
    inCash ? "" : slip.trim(),
    takenAt,
    tenderedMinor,
    ...(paperSlip === null ? [] : [paperSlip]),
  ]);
}

/**
 * DEC-PAPER-ORDER-PAID-AT-SEND: why a paper order's payment (taken during the outage) was not
 * recorded with it, in words that never ask staff to charge the guest again.
 */
export function paperPaymentProblem(
  error: CounterOrderClientError,
  inCash = false,
  /** A table round (taken off on Orders), not a counter order (closed by a manager). */
  round = false,
  /** b76: the slip amount staff copied and what the order comes to, when both are known. */
  slip: { readonly slipAmountMinor: string; readonly totalMinor: string } | null = null,
): string {
  // b76 (v15 b70 live, DEMO order 1): a slip above twice the order is refused as invalid; staff
  // are told the slip's amount is why, never to check the reference and time.
  if (error.code === "Invalid" && slip !== null && slipAboveTwiceOrder(slip))
    return slipAboveTwiceText(slip);
  switch (error.code) {
    // b11 review: the order is in, but this slip is recorded with another order. Either the same
    // sale was entered twice (this one must not stay open) or staff confirm the slip below.
    case "SlipAlreadyRecorded": {
      const number = error.placedOrderNumber;
      if (round)
        return number === null
          ? t(
              "This round is in, but its payment wasn't recorded: this paper slip is already recorded with another order. If this round is the same sale entered twice, don't record it: take this round off on Orders. If the same slip also paid for this round, or it's another slip with the same reference, answer below and record it.",
            )
          : t(
              "This round is in, but its payment wasn't recorded: this paper slip is already recorded with order {number}. If this round is the same sale entered twice, don't record it: take this round off on Orders. If the same slip also paid for this round, or it's another slip with the same reference, answer below and record it.",
              { number },
            );
      return number === null
        ? t(
            "This order is in, but its payment wasn't recorded: this paper slip is already recorded with another order. If this order is the same sale entered twice, don't record it: tell a manager, who closes it on Orders as entered again, linked to that order, once its time to record ends. If the same slip also paid for this order, or it's another slip with the same reference, answer below and record it.",
          )
        : t(
            "This order is in, but its payment wasn't recorded: this paper slip is already recorded with order {number}. If this order is the same sale entered twice, don't record it: tell a manager, who closes it on Orders as entered again, linked to order {number2}, once its time to record ends. If the same slip also paid for this order, or it's another slip with the same reference, answer below and record it.",
            { number, number2: number },
          );
    }
    case "AmountChanged":
      return error.totalMinor === null
        ? t("The total changed. Check it against the paper slip, then record the payment.")
        : t("The total is now {totalMinor}. Check it against the paper slip, then record it.", {
            totalMinor: cad(error.totalMinor),
          });
    case "PaymentWindowClosed":
    case "NotPayable":
      // DEC-PAPER-ORDER-NEVER-RELEASED: the order is kept; only its record must be entered anew.
      return t(
        "The time to record this paper order's payment has ended, so it can't be recorded on it. Enter it again from the paper slip as a new paper order; a manager then links the new one to it. Don't charge the guest again.",
      );
    case "Unavailable":
    case "OutcomeUnknown":
      return t(
        "The order is in, but its payment from the paper slip isn't recorded yet. Record it again below: the same payment is never counted twice.",
      );
    case "AlreadyPaid":
      return paperAlreadyRecordedText();
    // WP-2423 batch 70 (DEC-PAPER-SLIP-AMOUNT): the slip took another amount than the order.
    case "SlipAmountDiffers":
      return error.totalMinor === null
        ? t(
            "The amount on the slip is different from the order. Choose why below, then record it. Don't change the dishes.",
          )
        : t(
            "The order comes to {totalMinor}, and the slip says a different amount. Choose why below, then record it. Don't change the dishes.",
            { totalMinor: cad(error.totalMinor) },
          );
    case "SlipDifferenceNeedsManager":
      return error.totalMinor === null
        ? t(
            "The slip differs from the order by more than $5.00, so a manager records it. Give the slip to a manager: they record it on Orders, under Sent, not paid yet. Don't charge the guest again.",
          )
        : t(
            "The order comes to {totalMinor}; the slip differs by more than $5.00, so a manager records it. Give the slip to a manager: they record it on Orders, under Sent, not paid yet. Don't charge the guest again.",
            { totalMinor: cad(error.totalMinor) },
          );
    case "Invalid":
      // A paper order's cash is its cash total (nothing to type); only the slip and time are entered.
      return inCash
        ? t("Check the paid-at time on the paper slip, then record it again.")
        : t("Check the slip reference and the paid-at time.");
    default:
      return payErrorText(error, inCash);
  }
}

/**
 * DEC-PAPER-ORDER-PAID-AT-SEND: a paper order whose payment is already recorded (an earlier try
 * that got no answer, or another tablet). The sale is in the day's takings; nothing is charged.
 */
export function paperAlreadyRecordedText(): string {
  return t(
    "This paper order's payment is already recorded and in the day's takings. Don't record it or charge the guest again; Orders shows it.",
  );
}

/**
 * A date-time input value ("2026-10-13T14:05") read as Store time (WP-2423 Q21: the slip's time
 * where the Store is, not the device's zone) as an instant, or null.
 */
export function paidAtInstant(
  value: string,
  now = Date.now(),
  timeZone?: string | undefined,
): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/u.test(value)) return null;
  const local = timeZone === undefined ? null : storeLocalInstant(value, timeZone);
  if (timeZone !== undefined && local === null) return null;
  const time = (local === null ? new Date(value) : new Date(local)).getTime();
  if (!Number.isFinite(time) || time > now || now - time > 72 * 60 * 60 * 1000) return null;
  return new Date(Math.floor(time / 1000) * 1000).toISOString();
}

/**
 * WP-2423 (v15 fabf0261): a refusal about the paid-at time itself (staff correct the time where they
 * typed it, then record again).
 */
export function paidAtRefusal(error: CounterOrderClientError): boolean {
  return error.code === "TakenBeforeRecords";
}

/**
 * WP-2423 (v15 fabf0261, Hotpot PC 9): a paper paid-at on another day than today where the Store
 * is: staff are asked to check the slip's date, since the payment counts on the day it was paid (a
 * typed date is the easiest mistake to miss). Null when it is today, or the time is not complete.
 */
export function paidAtDayNote(
  instant: string | null,
  now = Date.now(),
  timeZone?: string | undefined,
): string | null {
  if (instant === null) return null;
  const zone = timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const day = (at: string) => storeLocalInputValue(at, zone).slice(0, 10);
  if (day(instant) === day(new Date(now).toISOString())) return null;
  return t(
    "{date} is not today. Check the date on the paper slip: the payment counts on the day it was paid.",
    { date: storeDate(instant, zone) },
  );
}

/** WP-2423 item 5: minutes before the payment time ends when staff are warned urgently. */
export const paymentUrgentMinutes = 10;

/**
 * WP-2423 item 5 ("warn before timeouts"): what staff are told about the time left to record a
 * card-machine payment. A table round not recorded by then is cancelled automatically and never
 * reaches the kitchen; a counter order is released. Nothing is charged in the system either way.
 */
export function paymentWindowNotice(
  input: Parameters<typeof paymentWindowNoticeText>[0],
): ReturnType<typeof paymentWindowNoticeText> {
  const notice = paymentWindowNoticeText(input);
  return { ...notice, text: withOneSentenceEnd(notice.text) };
}

function paymentWindowNoticeText(input: {
  readonly payBy: string;
  readonly now: number;
  readonly tableMode: boolean;
  readonly timeZone?: string | undefined;
  /**
   * DEC-PAPER-ORDER-PAID-AT-SEND: a paper order whose payment (taken during the outage) did not
   * record with it. Staff are told it is not in the day's takings until recorded and what the
   * system does at the time, never to charge or take payment.
   */
  readonly paper?: boolean;
}): { readonly tier: "warning" | "urgent"; readonly ended: boolean; readonly text: string } {
  const at = storeTime(input.payBy, input.timeZone);
  const remainingMs = Date.parse(input.payBy) - input.now;
  if (input.paper === true) {
    if (remainingMs <= 0)
      return {
        tier: "urgent",
        ended: true,
        // DEC-PAPER-ORDER-NEVER-RELEASED: never taken off; it waits to be entered again.
        text: t(
          "Its payment wasn't recorded by {at}. The order stays in the system, but its payment can't be recorded on it now: enter it again from the paper slip as a new paper order, then a manager links the new one to it. Don't charge the guest again.",
          { at },
        ),
      };
    const minutes = Math.max(1, Math.ceil(remainingMs / 60_000));
    return {
      tier: minutes <= paymentUrgentMinutes ? "urgent" : "warning",
      ended: false,
      text:
        minutes <= paymentUrgentMinutes
          ? t(
              "{minutes} min left: record this paper order's payment by {at}. Until it is recorded the sale isn't in the day's takings; after {at} it can only be entered again from the paper slip.",
              { minutes, at },
            )
          : t(
              "Record this paper order's payment now. Until it is recorded the sale isn't in the day's takings; if it still isn't by {at}, it can only be entered again from the paper slip.",
              { at },
            ),
    };
  }
  if (remainingMs <= 0)
    return {
      tier: "urgent",
      ended: true,
      text: input.tableMode
        ? t(
            "The time to pay this round ended at {at}. It was not sent to the kitchen and is cancelled automatically; nothing was charged in the system. If you charged the card machine, refund it on the machine.",
            { at: at },
          )
        : t(
            "The time to pay this order ended at {at}. It is released and its items go back to stock. If you charged the card machine, refund it on the machine.",
            { at: at },
          ),
    };
  const minutes = Math.max(1, Math.ceil(remainingMs / 60_000));
  if (minutes <= paymentUrgentMinutes)
    return {
      tier: "urgent",
      ended: false,
      text: input.tableMode
        ? t(
            "{minutes} min left: record the payment by {at} or this round is cancelled and its items go back to stock.",
            { minutes: minutes, at: at },
          )
        : t(
            "{minutes} min left: record the payment by {at} or the order is released and its items go back to stock.",
            { minutes: minutes, at: at },
          ),
    };
  return {
    tier: "warning",
    ended: false,
    text: input.tableMode
      ? t(
          "Record the payment by {at}. The kitchen starts this round once it is recorded here; if it isn't recorded by then, the round is cancelled.",
          { at: at },
        )
      : t(
          "Record the payment by {at}. If it isn't paid by then the order is released and its items go back to stock.",
          { at: at },
        ),
  };
}

/**
 * WP-2423 (v15 751dd768): a counter order sent and not paid on the card machine yet, still payable
 * (its pickup time not released): staff charge it from Orders or the Counter order page.
 */
export function counterAwaitingCardMachine(
  order: CurrentOrderQueue["items"][number],
  now = Date.now(),
): boolean {
  return (
    order.counter !== null &&
    order.counter.paidOnCardMachine === null &&
    order.counter.payBy !== null &&
    Date.parse(order.counter.payBy) > now &&
    order.awaitingPayment &&
    order.unfulfillable === null &&
    order.batches[0]?.acceptanceStatus === "NotAccepted"
  );
}
/**
 * DEC-PAPER-ORDER-NEVER-RELEASED: a paper order whose payment was not recorded by its pay-by time.
 * It is never released: it stays listed until it is entered again from the paper slip and a
 * manager links the new order to it.
 */
export function paperAwaitingReentry(
  order: CurrentOrderQueue["items"][number],
  now = Date.now(),
): boolean {
  return (
    order.counter !== null &&
    order.counter.recordedAfterOutage &&
    order.counter.paidOnCardMachine === null &&
    order.counter.cancelledBeforePayment === null &&
    order.counter.payBy !== null &&
    Date.parse(order.counter.payBy) <= now &&
    order.currentPhase === "Submitted" &&
    order.batches[0]?.acceptanceStatus === "NotAccepted"
  );
}
/** The tier of a counter order's pay-by warning: urgent in its last minutes. */
export function counterPayByTier(payBy: string, now: number | undefined) {
  return paymentWindowNotice({ payBy, now: now ?? Date.now(), tableMode: false }).tier;
}
/** The short row text of a counter order's pay-by time (the form says what to do). */
export function counterPayByText(
  payBy: string,
  timeZone: string | undefined,
  now?: number,
  /** DEC-PAPER-ORDER-PAID-AT-SEND: a paper order, already paid during the outage. */
  paper = false,
) {
  const left = Date.parse(payBy) - (now ?? Date.now());
  const at = storeTime(payBy, timeZone);
  if (paper)
    return left <= 0
      ? t("Not recorded by {at} · enter it again from the paper slip", { at })
      : t("Paid during the outage · record it by {at}", { at });
  if (left <= 0) return t("Payment time ended at {at} · being released", { at: at });
  const minutes = Math.max(1, Math.ceil(left / 60_000));
  return minutes <= paymentUrgentMinutes
    ? t("{minutes} min left to charge · released at {at} if unpaid", { minutes: minutes, at: at })
    : t("Take payment by {at} · released if unpaid", { at: at });
}

/**
 * WP-2423 D1: what staff are told once a card-machine payment is recorded. The server accepts the
 * paid order or round with the record (it then goes to the kitchen) or leaves it for acceptance.
 * Shared by the counter's own charge step and its "Sent, not paid yet" list (v15 f971cecb).
 */
export function paidNoteText(input: {
  readonly tableMode: boolean;
  readonly recordedAfterOutage: boolean;
  readonly acceptance: "Accepted" | "NotAccepted";
  /** WP-2423 M52: paid in cash at the counter (the change to give back). */
  readonly cash?: { readonly changeMinor: string } | null | undefined;
  /**
   * WP-2423 batch 70 review (runbook gap G5): staff marked the paper order as already handed over
   * (or served) during the outage; the kitchen, Pickup and the table finish it by themselves.
   */
  readonly handedOver?: boolean;
}): string {
  if (input.recordedAfterOutage && input.handedOver === true)
    return input.tableMode
      ? t(
          "Recorded after the outage as already served. The kitchen and the table's order finish it by themselves within a minute; nothing to tap.",
        )
      : t(
          "Recorded after the outage as already handed over. The kitchen and Pickup finish it by themselves within a minute; nothing to tap.",
        );
  if (input.cash != null) {
    const change = orderMoney({ amountMinor: input.cash.changeMinor, currencyCode: "CAD" });
    // b76 (v15 b69 live, TM2 counter order 2): exact cash has no change to give, said so.
    const exact = BigInt(input.cash.changeMinor) === 0n;
    // DEC-PAPER-ORDER-PAID-AT-SEND decision 2: a paper order's change was given during the outage.
    if (input.acceptance === "NotAccepted" && input.recordedAfterOutage)
      return t(
        "Cash recorded after the outage. It is not in the kitchen yet: accept it in Orders now (or ask a manager to); an order that isn't accepted in time expires and the cash must be given back.",
      );
    if (input.acceptance === "NotAccepted")
      return exact
        ? t(
            "Cash recorded. No change. It is not in the kitchen yet: accept it in Orders now (or ask a manager to); an order that isn't accepted in time expires and the cash must be given back.",
          )
        : t(
            "Cash recorded. Give {change} change. It is not in the kitchen yet: accept it in Orders now (or ask a manager to); an order that isn't accepted in time expires and the cash must be given back.",
            { change },
          );
    return input.recordedAfterOutage
      ? t(
          "Cash recorded after the outage and accepted. If it was already made and handed over, mark it ready in Kitchen and handed over in Pickup.",
        )
      : exact
        ? t("Cash recorded. No change. Sent to the kitchen.")
        : t("Cash recorded. Give {change} change. Sent to the kitchen.", { change });
  }
  if (input.acceptance === "NotAccepted")
    return t(
      "Paid, but not sent to the kitchen yet. Accept it in Orders now (or ask a manager to): an order that isn't accepted in time expires and must be refunded on the card machine.",
    );
  // A paper order was usually made and handed over already; it still goes through the list so its
  // records close, and nothing expires or is refunded by mistake.
  if (input.tableMode)
    return input.recordedAfterOutage
      ? t(
          "Recorded after the outage and added to the table's order. If it was already made and served, mark it ready in Kitchen and served on the order.",
        )
      : t("Paid and sent to the kitchen. It shows on the table's order as entered by staff.");
  return input.recordedAfterOutage
    ? t(
        "Recorded after the outage and accepted. If it was already made and handed over, mark it ready in Kitchen and handed over in Pickup.",
      )
    : t("Paid and sent to the kitchen.");
}

/**
 * b76 (v15 b70 live): Payment refuses a paper slip that took more than twice its order (a typing
 * slip, never a price change); the page checks it first and names the amount.
 */
export function slipAboveTwiceOrder(slip: {
  readonly slipAmountMinor: string;
  readonly totalMinor: string;
}): boolean {
  return BigInt(slip.slipAmountMinor) > 2n * BigInt(slip.totalMinor);
}
export function slipAboveTwiceText(slip: {
  readonly slipAmountMinor: string;
  readonly totalMinor: string;
}): string {
  return t(
    "The payment wasn't recorded: the slip amount {slip} is more than twice the order's {totalMinor}. Check the amount copied from the slip, then record it again.",
    { slip: cad(slip.slipAmountMinor), totalMinor: cad(slip.totalMinor) },
  );
}

/**
 * WP-2423 batch 70 (DEC-PAPER-SLIP-AMOUNT): the amount staff copied from a paper slip ("23.40"),
 * in cents; null when it is not a plain dollar amount. Money is never a float.
 */
export function slipAmountMinor(value: string): string | null {
  const match = /^\$?\s*(0|[1-9][0-9]{0,6})(?:\.([0-9]{1,2}))?$/u.exec(value.trim());
  if (match === null) return null;
  const minor = BigInt(match[1] ?? "0") * 100n + BigInt((match[2] ?? "0").padEnd(2, "0"));
  return minor > 0n ? minor.toString() : null;
}
