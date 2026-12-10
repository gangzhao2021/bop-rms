import { wordGap } from "./word-gap.js";
import { keepRowRingInView } from "./row-ring-in-view.js";
import {
  systemText,
  displayLocale,
  forgetKeptThroughLanguageSwitch,
  keepThroughLanguageSwitch,
  listSeparator,
  t,
  saidTable,
  takeKeptThroughLanguageSwitch,
} from "./i18n/i18n.js";
import { formatContactPhone } from "./contact-phone.js";
import { noAccessHeading } from "./access-denied.js";
import { NoAccessNotice } from "./NoAccessNotice.js";
import { AutomaticRefundLateNotice, KitchenReleaseNotice } from "./KitchenReleaseNotice.js";
import { useRoundPhones, WithRoundPhones } from "./TablePhones.js";
import {
  AcceptanceHoldDecision,
  AcceptanceHoldNotice,
  acceptanceHoldText,
  acceptanceHoldTier,
} from "./AcceptanceHoldActions.js";
import { paidRoundWait, paidRoundWaitText } from "./paid-round-wait.js";
import { OrderPaymentLinks } from "./OrderPaymentLinks.js";
import { createRefundApprovalClient, type RefundApprovalEntry } from "./refund-approval-client.js";
import {
  DiningRoundItemState,
  DiningRoundProgressItems,
  DiningRoundServeAll,
  DiningRoundSummary,
  KitchenSendingContext,
  RoundPaymentWaitContext,
  type RoundPaymentWait,
  DiningRoundsProvider,
} from "./DiningRounds.js";
import { OrderAcceptanceAction } from "./OrderAcceptanceAction.js";
import { CantMakeRefundAction } from "./CantMakeRefundAction.js";
import { MakingByHandAction } from "./MakingByHandAction.js";
import { notSentReasonText } from "./paid-order-watch.js";
import { PaidOrderSwitchLine } from "./PaidOrderSwitchLine.js";
import { PauseOrderingControl } from "./PauseOrderingControl.js";
import {
  StaffOrderCancelAction,
  staffCancellationReasonLabel,
  staffCancellationSummary,
} from "./StaffOrderCancelAction.js";
import {
  TablePaymentPanel,
  TableRefundReasonsContext,
  reasonText as refundReasonText,
  tableRefundReasons,
  type RefundReason,
  type TablePayment,
} from "./TablePaymentPanel.js";
import { UnpaidRoundCancelAction, isPaymentUnconfirmed } from "./UnpaidRoundCancelAction.js";
import {
  refundsBehindRefunded,
  type ListedRefundPart,
  type RefundAssignmentContext,
} from "./refund-assignment.js";
import {
  earlierOpenPickupText,
  HeldStockReleaseAction,
  heldStockReleasedText,
} from "./HeldStockNotice.js";
import {
  ItemRefundCheck,
  StaffItemCancelAction,
  itemCancellationStatus,
} from "./StaffItemCancelAction.js";
import {
  PayLaterItemRemoveAction,
  PayLaterRemoveRefusalNotice,
  type PayLaterRemoveRefusal,
} from "./PayLaterItemRemoveAction.js";
import { orderMoney } from "./order-money.js";
export { orderMoney } from "./order-money.js";
import { CardMachineRefundAction } from "./CardMachineRefundAction.js";
import {
  OrderAcceptanceClientError,
  createOrderAcceptanceClient,
} from "./order-acceptance-client.js";
import { SlowWaitNotice } from "./slow-wait.js";
import { useRememberedAlertSound } from "./alert-sound.js";
import { serviceOperationReference } from "./service-control-client.js";
import { StatePanel } from "@bop-rms/ui";
import { playKitchenChime } from "./alert-chime.js";
import { orderWhen, roundWhen, storeTime, unbrokenWhen } from "./StoreTime.js";
export { orderWhen };
import { compedText, compRecordLabel, partCompedText } from "./ItemCompAction.js";
import { CompUndoAction, compUndoneText } from "./CompUndoAction.js";
import {
  counterAwaitingCardMachine,
  counterPayByText,
  counterPayByTier,
  paperAwaitingReentry,
} from "./counter-payment.js";
import { businessDateLabel, openedEarlierText, useStoreBusinessDay } from "./StoreBusinessDay.js";
import { WorkspacePage } from "./WorkspacePage.js";
import {
  earlierDayUnfinished,
  earlierDayStillOpen,
  stillOpenOnTheFloor,
  earlierDayWaiting,
  type OrdersBusinessDay,
} from "./orders-earlier-days.js";
export { earlierDayUnfinished, earlierDayWaiting, type OrdersBusinessDay };
export { storeTime } from "./StoreTime.js";
export { counterAwaitingCardMachine, counterPayByText, counterPayByTier };
import { Fragment, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { useStaffSessionLive } from "./staff-session-reads.js";
import { browserOffline, useStaleRetry } from "./stale-read.js";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { PhonePaymentStoppedContext, StaffRoundPaymentAction } from "./StaffRoundPaymentAction.js";
import { createCounterOrderClient } from "./staff-order-entry.js";
import { CounterCancelAction, counterCancelReasonText } from "./CounterCancelAction.js";
import {
  orderChannel,
  orderChannelFilterOptions,
  orderChannelLabel,
  orderTypeLabel,
} from "./order-channel.js";
import { describeRefundReason } from "./refund-reasons.js";
import {
  cancelledItemsRefund,
  createCurrentOrderQueueClient,
  CurrentOrderQueueError,
  type CurrentOrderDetail,
  type CurrentOrderQueue,
  type OrderBillRound,
  isAwaitingAcceptance,
  onlinePositionOf,
  ordersAwaitingAcceptance,
  type OrderPickupContact,
  type PickupHourNotice,
  tablePaidFullyRefunded,
  tablePaidRefundState,
  type TableBillTaken,
} from "./current-order-queue-client.js";
import {
  floorServerProblemHeading,
  floorServerProblemText,
  isServerProblem,
} from "./failure-words.js";

/** WP-2423: the list orders staff opened, and how the rows change it. */
export interface ExpandedOrders {
  readonly opened: ReadonlySet<string>;
  readonly setOpened: React.Dispatch<React.SetStateAction<ReadonlySet<string>>>;
}
export type OrderPageState =
  | { kind: "Loading" | "PermissionDenied" | "NotFound" | "Unavailable" | "ServerProblem" }
  | { kind: "Ready"; view: CurrentOrderQueue; detail?: CurrentOrderDetail };
type State = OrderPageState;
/** WP-2423: what the Orders page reads: one page of the list, or the one order with its detail. */
export function readCurrentOrders(
  client: Pick<ReturnType<typeof createCurrentOrderQueueClient>, "load" | "loadDetail">,
  after: string | null,
  orderReference: string | undefined,
  signal: AbortSignal,
): Promise<{ view: CurrentOrderQueue; detail?: CurrentOrderDetail }> {
  return orderReference === undefined
    ? client.load(after, signal).then((view) => ({ view }))
    : client.loadDetail(orderReference, signal).then((detail) => ({ view: detail.view, detail }));
}
/**
 * WP-2423: a reread in place (the background poll, or after an action such as a recorded
 * card-machine refund) replaces the orders shown without passing through Loading, so the rows
 * stay mounted: opened orders stay open and the scroll position stays where staff left it.
 */
export function refreshedOrderState(
  previous: OrderPageState,
  next: { view: CurrentOrderQueue; detail?: CurrentOrderDetail },
): OrderPageState {
  if (previous.kind !== "Ready") return previous;
  const detail = next.detail ?? previous.detail;
  return detail === undefined
    ? { kind: "Ready", view: next.view }
    : { kind: "Ready", view: next.view, detail };
}
interface CurrentOrderFilters {
  readonly orderNumber: string;
  readonly type: string;
  readonly channel: string;
  readonly phase: string;
  /**
   * Owner 2026-10-25: "Today" shows the Store's current business day, plus earlier orders that
   * still need staff (held stock, a round to accept; since batch 67 a table still open or a
   * payment still awaited); omitted or "All": every loaded day.
   */
  readonly day?: "Today" | "All";
  readonly today?: string | null;
}
export function filterCurrentOrderItems(
  items: CurrentOrderQueue["items"],
  filters: CurrentOrderFilters,
) {
  const orderNumber = filters.orderNumber.trim().toLocaleLowerCase();
  return items.filter(
    (order) =>
      (!orderNumber || order.orderNumber.toLocaleLowerCase() === orderNumber) &&
      (filters.day !== "Today" ||
        filters.today == null ||
        orderNumber !== "" ||
        order.listedBusinessDate === filters.today ||
        order.heldStock !== null ||
        order.earlierOpenPickup ||
        isAwaitingAcceptance(order) ||
        stillOpenOnTheFloor(order)) &&
      (filters.type === "All" || order.orderType === filters.type) &&
      (filters.channel === "All" || orderChannel(order) === filters.channel) &&
      (filters.phase === "All" ||
        // Figma v1 "To accept": any round staff still have to accept, whatever the order's phase.
        (filters.phase === "AwaitingAcceptance"
          ? isAwaitingAcceptance(order)
          : filters.phase === "OutageHeld"
            ? order.acceptanceHold !== null
            : filters.phase === "ReEntered"
              ? reenteredAs(order) !== null
              : filters.phase === "Expired"
                ? order.unfulfillable !== null
                : filters.phase === "NotCollected"
                  ? order.pickupNotCollected
                  : filters.phase === "AwaitingPayment"
                    ? order.awaitingPayment
                    : order.unfulfillable === null &&
                      !order.pickupNotCollected &&
                      !order.awaitingPayment &&
                      // v15 b12: paid on paper and entered again is never one of the "Cancelled".
                      reenteredAs(order) === null &&
                      // Orders v3: an accepted pickup counts where the kitchen has it (being made,
                      // ready), as its row says.
                      ((order.currentPhase === "Accepted" && order.kitchenPhase !== null
                        ? order.kitchenPhase
                        : (order.currentPhase ?? "Unavailable")) === filters.phase ||
                        // An accepted order the kitchen shows nothing for yet (every table order, whose
                        // kitchen state is per round) is still being worked on: no tab may lose it.
                        (filters.phase === "InProgress" &&
                          order.currentPhase === "Accepted" &&
                          order.kitchenPhase === null)))),
  );
}
/**
 * Batch 57 (v15 batch 56 live, Test Merchant 2, 100 orders that day): the status tabs read "All 96
 * · To accept 1 · In progress 41 · Ready 5 · Picked up / served 49" under "100 orders today": they
 * counted the loaded rows (the newest 50 of today's plus 46 earlier-day orders), and staff could
 * read 49 as the day's pickups and servings. A tab's number is only shown when it is true for what
 * the tab filters: every row is loaded (one page holds them all), or, for "All" on today's first
 * page, the server's count of today's orders plus the earlier days' orders listed with them. Any
 * other tab whose rows are partly on a later page shows no number (null). Nothing is hidden: the
 * rows and the next page stay as they are.
 */
/**
 * The Orders read answers 50 Orders a page. With the first: every table still seated from an
 * earlier day (at most 50) beside up to 50 other earlier-day Orders (batch 76).
 */
const ordersPageSize = 50;
/**
 * Batch 69 review: whether today's orders run on past this page. Only the server's own page says
 * so: its last Order is the one the next page continues after. A table still seated from an
 * earlier day is listed with the first page under its own day, below today's, so the list's last
 * row is no guide; earlier-day Orders sent with the first page are older than that last Order.
 */
export function todayContinuesOnNextPage(
  view: Pick<CurrentOrderQueue, "items" | "nextAfterOrderReference">,
  today: string | null,
): boolean {
  const next = view.nextAfterOrderReference;
  if (today === null || next === null) return false;
  const paged = view.items.filter((order) => order.orderReference >= next);
  return paged[paged.length - 1]?.listedBusinessDate === today;
}
export function statusTabCount(
  view: Pick<
    CurrentOrderQueue,
    | "items"
    | "nextAfterOrderReference"
    | "todayOrderCount"
    | "unreadable"
    | "earlierDayNotListedCount"
  >,
  after: string | null,
  filters: CurrentOrderFilters,
): number | null {
  if (after === null && view.nextAfterOrderReference === null)
    return filterCurrentOrderItems(view.items, filters).length;
  const today = filters.today ?? null;
  // With a next page the page part holds exactly 50 Orders, so the rest of the answer (readable or
  // not) is the earlier-day Orders listed with today's. An older server listed at most 50 of them;
  // at 50 more may stay on the page of the day they were opened and still show under Today there.
  const earlierListed = view.items.length + view.unreadable.length - ordersPageSize;
  // Batch 76: the server lists every table still seated beside up to 50 other earlier-day Orders,
  // and counts the others it left off (absent: none); those show under Today on later pages. An
  // older server sends no count, and at 50 listed more may have been left off.
  const notListed = view.earlierDayNotListedCount;
  if (
    (notListed === undefined && earlierListed >= ordersPageSize) ||
    after !== null ||
    today === null ||
    view.todayOrderCount === undefined ||
    filters.phase !== "All" ||
    filters.day !== "Today" ||
    filters.orderNumber.trim() !== "" ||
    filters.type !== "All" ||
    filters.channel !== "All"
  )
    return null;
  // Today's orders are the server's count; fewer than 50 earlier days' listed means all are here.
  return (
    view.todayOrderCount +
    (notListed ?? 0) +
    filterCurrentOrderItems(view.items, filters).filter(
      (order) => (order.businessDate ?? order.listedBusinessDate) !== today,
    ).length
  );
}
const ordersListPhases: ReadonlySet<string> = new Set([
  "AwaitingAcceptance",
  "InProgress",
  "Ready",
  "Fulfilled",
  "Submitted",
  "Accepted",
  "Rejected",
  "Cancelled",
  "OutageHeld",
  "Expired",
  "AwaitingPayment",
  "NotCollected",
  "ReEntered",
]);
const ordersListChannels: ReadonlySet<string> = new Set(
  orderChannelFilterOptions.map((option) => option.value),
);
type OrdersListFilters = Required<Omit<CurrentOrderFilters, "today">>;
/**
 * The list's filters live in its address, so coming back from an order, the browser's back button
 * and a reload all find the list as staff left it. Defaults stay out of the address.
 */
export function ordersListSearch(filters: OrdersListFilters): string {
  const params = new URLSearchParams();
  const number = filters.orderNumber.trim();
  if (number !== "") params.set("order", number);
  if (filters.type !== "All") params.set("type", filters.type);
  if (filters.channel !== "All") params.set("channel", filters.channel);
  if (filters.phase !== "All") params.set("status", filters.phase);
  if (filters.day !== "Today") params.set("day", filters.day);
  const search = params.toString();
  return search === "" ? "" : `?${search}`;
}
/** Reads what `ordersListSearch` wrote; anything else in the address is the default. */
export function readOrdersListSearch(search: string): OrdersListFilters {
  const params = new URLSearchParams(search);
  const type = params.get("type");
  const channel = params.get("channel");
  const phase = params.get("status");
  return {
    orderNumber: params.get("order") ?? "",
    type: type === "DineIn" || type === "Pickup" ? type : "All",
    channel: channel !== null && ordersListChannels.has(channel) ? channel : "All",
    phase: phase !== null && ordersListPhases.has(phase) ? phase : "All",
    day: params.get("day") === "All" ? "All" : "Today",
  };
}
/** WP-2423 Q6 step 2: what "Check refund" on a cancelled item needs (omitted: not offered). */
export interface ItemRefundCheckContext {
  readonly orderReference: string;
  readonly csrf: string;
  readonly fetcher?: typeof fetch | undefined;
  /** Re-read the order once the refund completed. */
  readonly onChecked: () => void;
}
/**
 * Orders v3 (Owner 2026-10-26): a table's order read round by round. `head` is what the order
 * panel says and offers for the round (its acceptance, payment, cancellation); the serving state
 * comes from `DiningRoundsProvider` around the lines.
 */
export interface OrderLineRounds {
  readonly batches: readonly QueuedOrder["batches"][number][];
  readonly head?: ((batch: QueuedOrder["batches"][number]) => React.ReactNode) | undefined;
  readonly timeZone?: string | undefined;
  /** The Store's business date: a round sent today shows its time only. */
  readonly today?: string | null | undefined;
  /** WP-2423 item 8 ⑤ decision 4: which phone sent each round (staff rounds say so already). */
  readonly phones?: ReadonlyMap<string, number | null> | undefined;
  /**
   * v15 b21: what staff can do to the round's dishes (take them off the bill), shown with the
   * round under its dishes, never stacked under the totals where no round is named.
   */
  readonly action?: ((batch: QueuedOrder["batches"][number]) => React.ReactNode) | undefined;
  /**
   * b40 (v15 b39 live): the round's number on the table's whole bill when tables were merged into
   * it, so the panel says "Round 4" where checkout and the guest do; absent: the order's own.
   */
  readonly number?: ((batch: QueuedOrder["batches"][number]) => number) | undefined;
}
/** WP-2423 OPS-ORDER-DETAIL: what was ordered — items with options and notes, and the totals. */
/** WP-2423 (M23): why a line can't be made as ordered now, in staff words. */
/**
 * v15 batch-5: what each unpaid round's dishes wait for — a round staff entered for its
 * card-machine payment, a guest's for the guest to pay — by round number. Batch 80 (b78 live,
 * DEMO Store 2): a guest round whose phone payment staff stopped (the server's record, or just now
 * on this page) is being taken at the table, never "Waiting for the guest to pay".
 */
export function roundPaymentWaits(
  batches: readonly Pick<
    QueuedOrder["batches"][number],
    "sequence" | "paymentDue" | "staffRound" | "orderBatchReference"
  >[],
  stoppedHere: ReadonlySet<string> = new Set(),
): ReadonlyMap<number, RoundPaymentWait> {
  return new Map(
    batches.flatMap((batch) =>
      batch.paymentDue === null
        ? []
        : [
            [
              batch.sequence,
              batch.staffRound !== null
                ? "CardMachine"
                : batch.paymentDue.phonePaymentStopped === true ||
                    stoppedHere.has(batch.orderBatchReference)
                  ? "AtTable"
                  : "Guest",
            ] as const,
          ],
    ),
  );
}
export function soldOutNowText(reason: "SoldOut" | "Hidden" | "ChoiceSoldOut"): string {
  return reason === "SoldOut"
    ? t("Sold out now")
    : reason === "Hidden"
      ? t("Off the menu now")
      : t("A choice is sold out now");
}

/** WP-2423 (b9): the row's tag says what the order's lines say (hidden is not sold out). */
export function orderSoldOutNowText(
  kind: "SoldOut" | "Hidden" | "ChoiceSoldOut" | "Several",
): string {
  return kind === "SoldOut"
    ? t("Has a dish sold out now")
    : kind === "Hidden"
      ? t("Has a dish off the menu now")
      : kind === "ChoiceSoldOut"
        ? t("Has a choice sold out now")
        : t("Has dishes sold out or off the menu now");
}

/**
 * b63 review (F36, T6): on the Tables rounds a comped dish is marked on its own line ("Comped
 * $0.00") with what it is charged after its comp, before tax, so the round's dishes and its Tax
 * add up to it without a separate "before tax" comp line. Each dish's share of what the comps
 * took off before tax (`off`, the bill's own figure) is exact: a dish comped whole loses its whole
 * price, and the one dish comped otherwise (in part, by percent or amount, or with points) takes
 * the rest. Null when that can't be said exactly (two such dishes in a round, or figures that do
 * not agree): the round then keeps its "before tax" comp line.
 */
export function roundDishComps(
  batch: QueuedOrder["batches"][number],
  charged: CurrentOrderDetail["lines"]["items"],
  bill: OrderBillRound | undefined,
): ReadonlyMap<string, { readonly afterMinor: bigint; readonly word: string }> | null {
  if (bill === undefined || batch.compedItems.length === 0) return null;
  const dishes = charged.reduce((sum, item) => sum + BigInt(item.subtotal.amountMinor), 0n);
  const off = dishes - BigInt(bill.subtotalMinor);
  if (off <= 0n) return null;
  const found = new Map<string, { afterMinor: bigint; word: string }>();
  let rest = off,
    open: { item: (typeof charged)[number]; word: string } | null = null;
  for (const item of charged) {
    const comps = batch.compedItems.filter(
      (comp) => comp.orderItemReference === item.orderItemReference,
    );
    if (comps.length === 0) continue;
    const comped = comps.reduce(
      (sum, comp) =>
        comp.kind === "Comp" && comp.reasonCode !== "POINTS_REDEMPTION"
          ? sum + (comp.compedQuantity ?? item.quantity)
          : sum,
      0,
    );
    const whole =
      comps.every((comp) => comp.kind === "Comp" && comp.reasonCode !== "POINTS_REDEMPTION") &&
      comped >= item.quantity;
    const word = comps.every((comp) => comp.reasonCode === "POINTS_REDEMPTION")
      ? t("Points used")
      : whole
        ? t("Comped")
        : comps.every((comp) => comp.kind === "Comp")
          ? partCompedText(Math.min(comped, item.quantity), item.quantity)
          : [...new Set(comps.map((comp) => compedText(comp.kind, comp.percent)))].join(" · ");
    if (whole) {
      rest -= BigInt(item.subtotal.amountMinor);
      found.set(item.orderItemReference, { afterMinor: 0n, word });
    } else if (open !== null) return null;
    else open = { item, word };
  }
  // Comps on dishes not charged in this round can't be placed.
  if (
    batch.compedItems.some(
      (comp) => !charged.some((item) => item.orderItemReference === comp.orderItemReference),
    )
  )
    return null;
  if (open === null) return rest === 0n ? found : null;
  const price = BigInt(open.item.subtotal.amountMinor);
  if (rest <= 0n || rest > price) return null;
  found.set(open.item.orderItemReference, { afterMinor: price - rest, word: open.word });
  return found;
}

/**
 * b26 (live25): a round on the table's bill as staff read it on Orders and Tables — its dishes
 * before tax, then what comps (or points) took off them before tax, then its Tax — so the lines add
 * up to the round's total (the bill's figure, tax and the bill's cent included). Nothing when the
 * dishes can't be read that way (an order-time discount or fee): the round's total alone stands.
 */
export function roundBillLines(
  batch: QueuedOrder["batches"][number],
  charged: CurrentOrderDetail["lines"]["items"],
  bill: OrderBillRound | undefined,
  currencyCode: string,
  /** b63 review (F36): the comped dishes already read after their comps (roundDishComps). */
  dishesAfterComps = false,
): React.ReactNode {
  if (bill === undefined || charged.length === 0) return null;
  const dishes = charged.reduce((sum, item) => sum + BigInt(item.subtotal.amountMinor), 0n);
  const off = dishes - BigInt(bill.subtotalMinor);
  const comped = batch.compedItems.length > 0;
  if (comped ? off <= 0n : off !== 0n) return null;
  if (BigInt(bill.subtotalMinor) + BigInt(bill.taxMinor) !== BigInt(bill.totalMinor)) return null;
  const money = (amountMinor: bigint) =>
    orderMoney({ amountMinor: amountMinor.toString(), currencyCode });
  return (
    <>
      {comped && !dishesAfterComps ? (
        <li className="order-line-bill">
          <span className="order-line-quantity" />
          <span className="order-line-name">
            {batch.compedItems.every((comp) => comp.reasonCode === "POINTS_REDEMPTION")
              ? t("Points used, before tax")
              : t("Comps and discounts, before tax")}
          </span>
          <span className="order-line-amount">−{money(off)}</span>
        </li>
      ) : null}
      <li className="order-line-bill">
        <span className="order-line-quantity" />
        <span className="order-line-name">{t("Tax")}</span>
        <span className="order-line-amount">{money(BigInt(bill.taxMinor))}</span>
      </li>
    </>
  );
}

export function CurrentOrderLines({
  lines,
  refundCheck,
  cancelledBatches,
  refusedBatches,
  unpaidCancelledBatches,
  failedPaymentBatches,
  phoneStoppedBatches: stoppedByServer,
  removedItems,
  soldOutItems,
  removedFromBillMinor,
  waitingBatches,
  refundRows,
  rounds,
  billRounding,
  tableTaken,
  counterCashRoundingMinor,
  compRecords,
}: {
  /**
   * b63 review (F36, T6): the Tables panel's comps and discounts, each as one record line with its
   * amount tax included, above the Total; the comped dishes are then marked on their rounds. Used
   * only with the bill's rounds (an older server keeps its own list under the order).
   */
  readonly compRecords?:
    | readonly { readonly key: string; readonly label: string; readonly amountMinor: string }[]
    | undefined;
  /**
   * v15 b15 (DEC-TAX-WHOLE-RECEIPT): an Order on a pay-at-end table — its rounds as the bill
   * charges them (after comps, each round's tax holding its share of the bill's tax rounding), for
   * the round amounts, the Tax and the Total, and the whole bill to pay. From orderBill.
   */
  readonly billRounding?: OrderBill | undefined;
  /**
   * WP-2423 item 8 ⑤: guest rounds waiting for staff OK. Not on the bill until staff send them:
   * listed with their tag, left out of the totals and shown apart under them.
   */
  readonly waitingBatches?: ReadonlySet<string> | undefined;
  /** A table's rounds: the items are listed under the round they were ordered in. */
  readonly rounds?: OrderLineRounds | undefined;
  readonly lines: CurrentOrderDetail["lines"];
  readonly refundCheck?: ItemRefundCheckContext | undefined;
  /** WP-2423 Q6: batches the store cancelled as a whole; their remaining lines read as cancelled. */
  readonly cancelledBatches?: ReadonlySet<string> | undefined;
  /** v15 2026-11-01: of those, pickups the store refused without accepting them. */
  readonly refusedBatches?: ReadonlySet<string> | undefined;
  /** WP-2423: rounds cancelled automatically because their payment failed; never owed. */
  readonly unpaidCancelledBatches?: ReadonlySet<string> | undefined;
  /** WP-2423: rounds whose payment failed and that are about to be cancelled automatically. */
  readonly failedPaymentBatches?: ReadonlySet<string> | undefined;
  /**
   * Batch 77 (b76 live): of those, rounds whose phone payment staff stopped to take it at the table
   * (the server's record, from phoneStoppedBatches).
   */
  readonly phoneStoppedBatches?: ReadonlySet<string> | undefined;
  /** DEC-DINE-IN-PAY-LATER: dishes taken off the bill before the table paid (never charged). */
  readonly removedItems?: ReadonlySet<string> | undefined;
  /** b40 (v15 b39 live): of those, dishes taken off because they sold out; staff read why. */
  readonly soldOutItems?: ReadonlySet<string> | undefined;
  /**
   * v15 b19 (DEC-TAX-WHOLE-RECEIPT): what those dishes took off the bill, from the server (the
   * bill with them less the bill now), so it equals the bill they were on to the cent. Absent:
   * their own prices added up (an older server).
   */
  readonly removedFromBillMinor?: string | undefined;
  /**
   * 46940b76 L2: every refund on the order (items, whole order or round cancellations, others),
   * from orderRefundRows. Absent: only the cancelled items' refund is listed.
   */
  readonly refundRows?: readonly OrderRefundRow[] | undefined;
  /**
   * b60 review: a table's payment (or its paid parts): the tip and cash rounding it took are in the
   * Total, as a pickup's tip is, so "Total after refunds" and the list's amount agree. From
   * orderTableTaken.
   */
  readonly tableTaken?: OrderTableTaken | null | undefined;
  /**
   * b68 (v15 b67 live, TM2 order 8): a counter order paid in cash took its Total rounded to 5
   * cents; that rounding is in the Total, as a table's is, so the Total is the cash taken and a
   * full cash refund leaves $0.00 after refunds. From orderCounterCashRoundingMinor.
   */
  readonly counterCashRoundingMinor?: string | undefined;
}) {
  const phoneStopped = useContext(PhonePaymentStoppedContext).stopped;
  // Batch 76 (b69 live): a round sent after midnight but before the business day's cutoff is
  // today's work, dated as Orders files it.
  const businessDay = useStoreBusinessDay();
  const totals = lines.totals;
  const cancelledRefund = cancelledItemsRefund(lines.items);
  const refunds: readonly OrderRefundRow[] =
    refundRows ??
    (cancelledRefund === null
      ? []
      : [{ label: t("Cancelled items refund"), amount: cancelledRefund }]);
  const unpaid = unpaidCancelledTotal(lines, unpaidCancelledBatches);
  const unpaidLine = (item: CurrentOrderDetail["lines"]["items"][number]) =>
    item.cancellation === null && unpaidCancelledBatches?.has(item.orderBatchReference) === true;
  const removedLine = (item: CurrentOrderDetail["lines"]["items"][number]) =>
    removedItems?.has(item.orderItemReference) === true;
  const removed = removedItemsTotal(lines, removedItems, removedFromBillMinor ?? null);
  const waitingLine = (item: CurrentOrderDetail["lines"]["items"][number]) =>
    item.cancellation === null &&
    !removedLine(item) &&
    waitingBatches?.has(item.orderBatchReference) === true;
  // Batch 80 (b78 live, DEMO Store 2): a round whose phone payment staff stopped, as the server
  // records it or from the moment Stop answered here (before the order is read again), while it
  // is still unpaid. Once paid it is no longer "taking payment".
  const stoppedLine = (item: CurrentOrderDetail["lines"]["items"][number]) =>
    stoppedByServer?.has(item.orderBatchReference) === true ||
    (phoneStopped.has(item.orderBatchReference) &&
      (rounds?.batches.some(
        (batch) =>
          batch.orderBatchReference === item.orderBatchReference && batch.paymentDue !== null,
      ) ??
        failedPaymentBatches?.has(item.orderBatchReference) === true));
  // The same dishes the table's bill would add for them (a dish taken off is never on it).
  const waitingMinor = lines.items
    .filter(waitingLine)
    .reduce((sum, item) => sum + BigInt(item.total.amountMinor), 0n);
  // v15 2026-10-29: the totals are what the order is charged — never the dishes taken off an
  // unpaid bill or the rounds cancelled for a failed payment (listed below as not charged), so staff
  // read the same figure the payment takes. v15 2026-11-06: nor a round waiting for staff OK.
  // v15 b15 (DEC-TAX-WHOLE-RECEIPT): one tax figure everywhere — a round on the table's bill is
  // what the bill charges for it (after comps, its share of the bill's tax rounding in its tax), as
  // checkout, the printed paid bill, the guest's page and the saved offline bill read it ($4.88 /
  // $42.38, never $4.89, "Tax rounding −$0.01" and a second total).
  const billRounds = billRounding?.rounds ?? null;
  const onBill = (item: CurrentOrderDetail["lines"]["items"][number]) =>
    billRounds?.has(item.orderBatchReference) === true;
  const charged = chargedTotals(
    lines,
    lines.items.filter(
      (item) => removedLine(item) || unpaidLine(item) || waitingLine(item) || onBill(item),
    ),
  );
  const shown = withBillRounding(charged, billRounding);
  // v15 2026-11-11 b10: with every round cancelled and refunded, the Total above still reads as
  // the money charged; what the order comes to after its refunds is said under them, so staff
  // never read a refunded total as money owed. Only when every refund's amount is known.
  // b60 review: a table's tip and cash rounding are on its payment, not its lines.
  const tableTip = BigInt(tableTaken?.tipMinor ?? "0");
  const tableRounding = BigInt(tableTaken?.roundingMinor ?? "0");
  // b61 (v15 b60 build notes): a merged table's payment is for the whole bill. This Order's Total
  // stays its own rounds; the bill paid (the rounds of the tables merged in, the tip and the cash
  // rounding) is said under it, and its refunds come off that bill, as the list's amount does.
  const mergedRounds =
    tableTaken?.mergedBillRoundsMinor === undefined
      ? null
      : BigInt(tableTaken.mergedBillRoundsMinor);
  const ownTip = mergedRounds === null ? tableTip : 0n;
  const ownRounding =
    (mergedRounds === null ? tableRounding : 0n) + BigInt(counterCashRoundingMinor ?? "0");
  const tip = BigInt(totals.tip?.amountMinor ?? "0") + ownTip;
  const total = Object.freeze({
    amountMinor: (BigInt(orderTotalWithTip(shown).amountMinor) + ownTip + ownRounding).toString(),
    currencyCode: shown.total.currencyCode,
  });
  const mergedBill =
    mergedRounds === null
      ? null
      : {
          others: mergedRounds - BigInt(shown.total.amountMinor),
          paid: Object.freeze({
            amountMinor:
              tableTaken?.mergedBillPaidMinor ??
              (mergedRounds + tableTip + tableRounding).toString(),
            currencyCode: shown.total.currencyCode,
          }),
        };
  const afterRefunds = totalAfterRefunds(mergedBill?.paid ?? total, refunds);
  const given = refunds.filter((row) => row.pending !== true);
  const onItsWay = refunds.filter((row) => row.pending === true);
  // One "Check refund" per pending cancellation, on its first line.
  const checkReferences = new Set<string>();
  const checkLines = new Map<string, string>();
  for (const item of lines.items) {
    const reference = item.cancellation?.cancellationReference ?? null;
    if (
      item.cancellation?.refundStatus !== "Pending" ||
      reference === null ||
      checkReferences.has(reference)
    )
      continue;
    checkReferences.add(reference);
    checkLines.set(item.orderItemReference, reference);
  }
  // The dishes a round charges (none cancelled, taken off or waiting for staff).
  const roundCharged = (batchReference: string) =>
    lines.items.filter(
      (item) =>
        item.orderBatchReference === batchReference &&
        item.cancellation === null &&
        !cancelledBatches?.has(item.orderBatchReference) &&
        !unpaidLine(item) &&
        !removedLine(item) &&
        !waitingLine(item),
    );
  // b63 review (F36): on the Tables rounds each comped dish reads after its comp, marked.
  const dishComps = new Map<string, { readonly afterMinor: bigint; readonly word: string }>();
  const compsPlaced = new Set<string>();
  if (compRecords !== undefined && billRounds !== null && rounds !== undefined)
    for (const batch of rounds.batches) {
      const placed = roundDishComps(
        batch,
        roundCharged(batch.orderBatchReference),
        billRounds.get(batch.orderBatchReference),
      );
      if (placed === null) continue;
      compsPlaced.add(batch.orderBatchReference);
      for (const [reference, comp] of placed) dishComps.set(reference, comp);
    }
  const lineItem = (item: CurrentOrderDetail["lines"]["items"][number]) => (
    <li
      key={item.orderItemReference}
      className={
        item.cancellation === null &&
        !cancelledBatches?.has(item.orderBatchReference) &&
        !unpaidLine(item) &&
        !removedLine(item)
          ? undefined
          : "order-line-cancelled"
      }
    >
      <span className="order-line-quantity">{item.quantity} ×</span>
      <span className="order-line-name">
        <span className="order-line-title">{item.name}</span>
        {item.options.length > 0 ? (
          <span className="order-line-options">
            {item.options
              .map((option) =>
                option.quantity > 1 ? `${option.name} × ${option.quantity}` : option.name,
              )
              .join(" · ")}
          </span>
        ) : null}
        {dishComps.has(item.orderItemReference) ? (
          <span className="order-line-options order-line-comped">
            {dishComps.get(item.orderItemReference)?.word}
          </span>
        ) : null}
        {item.ageCheck ? (
          <span className="order-line-note">
            {t("Alcohol: check ID if the guest looks under 19")}
          </span>
        ) : null}
        {item.unavailableNow !== undefined ? (
          // WP-2423 (M23): sold out or off the menu here since the guest ordered it.
          <span className="order-line-sold-out" data-tier="warning">
            {soldOutNowText(item.unavailableNow)}
          </span>
        ) : null}
        {item.customerNote !== null ? (
          <span className="order-line-note">
            {t("Note: {customerNote}", { customerNote: item.customerNote })}
          </span>
        ) : null}
        {item.cancellation === null && cancelledBatches?.has(item.orderBatchReference) ? (
          <span className="order-line-cancellation">
            <strong>
              {refusedBatches?.has(item.orderBatchReference)
                ? t("Refused by store")
                : t("Cancelled by store")}
            </strong>
          </span>
        ) : unpaidLine(item) ? (
          <span className="order-line-cancellation">
            <strong>{t("Cancelled · not paid")}</strong>
          </span>
        ) : removedLine(item) ? (
          <span className="order-line-cancellation">
            <strong>
              {soldOutItems?.has(item.orderItemReference) === true
                ? t("Sold out · taken off the bill, not charged")
                : t("Taken off the bill · not charged")}
            </strong>
          </span>
        ) : waitingLine(item) ? (
          <span className="order-line-cancellation">
            <strong>{t("Waiting for your OK · not on the bill")}</strong>
          </span>
        ) : item.cancellation === null && stoppedLine(item) ? (
          <span className="order-line-cancellation">
            {/* Batch 76 (b72 live): staff stopped the guest's phone payment to take it here. */}
            <strong>{t("Taking payment at the table · don't prepare yet")}</strong>
          </span>
        ) : item.cancellation === null &&
          failedPaymentBatches?.has(item.orderBatchReference) === true ? (
          <span className="order-line-cancellation">
            <strong>{t("Payment failed · don't prepare")}</strong>
          </span>
        ) : null}
        {item.cancellation !== null ? (
          <span className="order-line-cancellation">
            <strong>{itemCancellationStatus(item.cancellation)}</strong>
            <span>
              {t("Reason: {value}", {
                value: staffCancellationReasonLabel[item.cancellation.reasonCode],
              })}
            </span>
            {refundCheck !== undefined && checkLines.has(item.orderItemReference) ? (
              <ItemRefundCheck
                orderReference={refundCheck.orderReference}
                cancellationReference={checkLines.get(item.orderItemReference) ?? ""}
                csrf={refundCheck.csrf}
                fetcher={refundCheck.fetcher}
                onChecked={refundCheck.onChecked}
              />
            ) : null}
          </span>
        ) : null}
      </span>
      <span className="order-line-amount">
        {orderMoney(
          dishComps.has(item.orderItemReference)
            ? {
                amountMinor: String(dishComps.get(item.orderItemReference)?.afterMinor ?? 0n),
                currencyCode: item.subtotal.currencyCode,
              }
            : item.subtotal,
        )}
      </span>
      {rounds === undefined ? null : (
        <DiningRoundItemState
          orderItemReference={item.orderItemReference}
          // v15 batch 8: the line already says how it was cancelled; never "Cancelled" again.
          cancellationShown={
            item.cancellation !== null ||
            cancelledBatches?.has(item.orderBatchReference) === true ||
            unpaidLine(item) ||
            removedLine(item)
          }
          // Batch 80: the line already says the round is being taken at the table.
          paymentShown={
            item.cancellation === null &&
            cancelledBatches?.has(item.orderBatchReference) !== true &&
            !unpaidLine(item) &&
            !removedLine(item) &&
            !waitingLine(item) &&
            stoppedLine(item)
          }
        />
      )}
    </li>
  );
  const soldOutDishes = lines.items.filter((item) => item.unavailableNow !== undefined);
  return (
    <section className="order-lines" aria-label={t("Items ordered")}>
      {soldOutDishes.length > 0 ? (
        // WP-2423 (M23): the guest paid first; staff decide. Nothing is refunded by itself.
        <p className="order-sold-out-guidance" role="note">
          {t(
            "This guest ordered before {dish} sold out. Offer a swap, or cancel that dish with a refund (reason: sold out).",
            { dish: soldOutDishes.map((item) => item.name).join(listSeparator()) },
          )}
        </p>
      ) : null}
      {rounds === undefined ? (
        <>
          <h3>{t("Items")}</h3>
          <ul>{lines.items.map(lineItem)}</ul>
        </>
      ) : (
        <KitchenSendingContext.Provider
          value={
            new Set(
              rounds.batches
                .filter((batch) => batch.kitchenRelease !== null)
                .map((batch) => batch.sequence),
            )
          }
        >
          <RoundPaymentWaitContext.Provider value={roundPaymentWaits(rounds.batches, phoneStopped)}>
            {[...rounds.batches]
              .sort((a, b) => a.sequence - b.sequence)
              .map((batch) => {
                const members = lines.items.filter(
                  (item) => item.orderBatchReference === batch.orderBatchReference,
                );
                // v15 b15: what the round comes to, tax included — on the table's bill, what the
                // bill charges for it (as checkout, the guest and the saved offline bill say).
                const amount =
                  billRounds?.get(batch.orderBatchReference)?.totalMinor ??
                  members
                    .filter(
                      (item) =>
                        item.cancellation === null &&
                        !cancelledBatches?.has(item.orderBatchReference) &&
                        !unpaidLine(item) &&
                        !removedLine(item) &&
                        !waitingLine(item),
                    )
                    .reduce((sum, item) => sum + BigInt(item.total.amountMinor), 0n)
                    .toString();
                return (
                  <section
                    key={batch.orderBatchReference}
                    className="order-round order-round--lines"
                    aria-label={t("Round {sequence}", {
                      sequence: rounds.number?.(batch) ?? batch.sequence,
                    })}
                    // b23 review: where the focus goes when a confirmed take-off leaves no button.
                    data-focus-return="round"
                  >
                    <header className="order-round__head">
                      <h3>
                        {t("Round {sequence}", {
                          sequence: rounds.number?.(batch) ?? batch.sequence,
                        })}
                        {batch.staffRound !== null
                          ? t(" · Entered by staff")
                          : typeof rounds.phones?.get(batch.orderBatchReference) === "number"
                            ? t(" · Phone {number}", {
                                number: String(rounds.phones.get(batch.orderBatchReference)),
                              })
                            : ""}
                        {batch.submittedAt === null ? null : (
                          <time className="order-round__time" dateTime={batch.submittedAt}>
                            {roundWhen(
                              batch.submittedAt,
                              rounds.timeZone,
                              rounds.today ?? null,
                              businessDay,
                            )}
                          </time>
                        )}
                      </h3>
                      <DiningRoundSummary sequence={batch.sequence} />
                      <span className="order-round__amount">
                        {orderMoney({
                          amountMinor: amount,
                          currencyCode: lines.totals.total.currencyCode,
                        })}
                      </span>
                    </header>
                    {rounds.head?.(batch)}
                    {members.length === 0 ? null : (
                      <ul>
                        {members.map(lineItem)}
                        {roundBillLines(
                          batch,
                          roundCharged(batch.orderBatchReference),
                          billRounds?.get(batch.orderBatchReference),
                          lines.totals.total.currencyCode,
                          compsPlaced.has(batch.orderBatchReference),
                        )}
                      </ul>
                    )}
                    <DiningRoundServeAll sequence={batch.sequence} />
                    {rounds.action?.(batch)}
                  </section>
                );
              })}
          </RoundPaymentWaitContext.Provider>
        </KitchenSendingContext.Provider>
      )}
      {compRecords !== undefined && compRecords.length > 0 && billRounds !== null ? (
        // b63 review (F36, T6): each comp or discount once, as recorded, with its amount tax
        // included; the rounds, Tax and Total under it are already after it (never "−" again).
        <ul className="order-lines-comps" aria-label={t("Comps and discounts")}>
          {compRecords.map((record) => (
            <li key={record.key}>
              <span>{record.label}</span>
              <span className="bop-amount">
                {t("{amount} with tax", {
                  amount: orderMoney({
                    amountMinor: record.amountMinor,
                    currencyCode: lines.totals.total.currencyCode,
                  }),
                })}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <dl className="order-lines-totals">
        <div>
          {/* b15: with comps the bill's subtotal is after them, as checkout prints it. */}
          <dt>{billRounding?.comped === true ? t("Subtotal after comps") : t("Subtotal")}</dt>
          <dd>{orderMoney(shown.subtotal)}</dd>
        </div>
        {totals.discount.amountMinor !== "0" ? (
          <div>
            <dt>{t("Discount")}</dt>
            <dd>{orderMoney(totals.discount)}</dd>
          </div>
        ) : null}
        {totals.fee.amountMinor !== "0" ? (
          <div>
            <dt>{t("Fees")}</dt>
            <dd>{orderMoney(totals.fee)}</dd>
          </div>
        ) : null}
        <div>
          <dt>{t("Tax")}</dt>
          {/* WP-2423 DEC-TAX-WHOLE-RECEIPT: the table bill's tax is rounded once; the Total has it,
              and so does this one Tax figure (an older server's lines rounding included). */}
          <dd>
            {orderMoney({
              amountMinor: (
                BigInt(shown.tax.amountMinor) + BigInt(totals.taxRounding.amountMinor)
              ).toString(),
              currencyCode: shown.tax.currencyCode,
            })}
          </dd>
        </div>
        {tip !== 0n ? (
          <div>
            <dt>{t("Tip")}</dt>
            <dd>{orderMoney({ amountMinor: tip.toString(), currencyCode: total.currencyCode })}</dd>
          </div>
        ) : null}
        {ownRounding !== 0n ? (
          <div>
            <dt>{t("Cash rounding")}</dt>
            <dd>
              <span className="bop-amount">{signedCad(ownRounding.toString())}</span>
            </dd>
          </div>
        ) : null}
        <div>
          <dt>{t("Total")}</dt>
          <dd>{orderMoney(total)}</dd>
        </div>
      </dl>
      {mergedBill !== null ? (
        <dl className="order-lines-totals order-lines-merged-bill">
          {mergedBill.others > 0n ? (
            <div>
              <dt>{t("Tables merged into this one")}</dt>
              <dd>
                {orderMoney({
                  amountMinor: mergedBill.others.toString(),
                  currencyCode: total.currencyCode,
                })}
              </dd>
            </div>
          ) : null}
          {tableTip !== 0n ? (
            <div>
              <dt>{t("Tip")}</dt>
              <dd>
                {orderMoney({ amountMinor: tableTip.toString(), currencyCode: total.currencyCode })}
              </dd>
            </div>
          ) : null}
          {tableRounding !== 0n ? (
            <div>
              <dt>{t("Cash rounding")}</dt>
              <dd>
                <span className="bop-amount">{signedCad(tableRounding.toString())}</span>
              </dd>
            </div>
          ) : null}
          <div>
            <dt>{t("Whole bill paid")}</dt>
            <dd>{orderMoney(mergedBill.paid)}</dd>
          </div>
        </dl>
      ) : null}
      {/* The whole bill to pay only when it is not this Total alone (a table merged into it). */}
      {billRounding?.toPay != null &&
      (billRounding.toPay.amountMinor !== orderTotalWithTip(shown).amountMinor ||
        billRounding.toPay.label !== t("Whole bill to pay")) ? (
        <dl className="order-lines-totals">
          <div>
            <dt>{billRounding.toPay.label}</dt>
            <dd>
              {orderMoney({
                amountMinor: billRounding.toPay.amountMinor,
                currencyCode: lines.totals.total.currencyCode,
              })}
            </dd>
          </div>
        </dl>
      ) : null}
      {waitingMinor > 0n ? (
        <dl className="order-lines-totals order-lines-cancelled-refund">
          <div>
            <dt>{t("Waiting for your OK · not on the bill yet")}</dt>
            <dd>
              {orderMoney({
                amountMinor: waitingMinor.toString(),
                currencyCode: lines.totals.total.currencyCode,
              })}
            </dd>
          </div>
        </dl>
      ) : null}
      {unpaid !== null ? (
        <dl className="order-lines-totals order-lines-cancelled-refund">
          <div>
            <dt>{t("Cancelled unpaid rounds · not charged")}</dt>
            <dd>{orderMoney(unpaid.cancelled)}</dd>
          </div>
        </dl>
      ) : null}
      {removed !== null ? (
        <dl className="order-lines-totals order-lines-cancelled-refund">
          <div>
            <dt>{t("Taken off the bill · not charged")}</dt>
            <dd>{orderMoney(removed.cancelled)}</dd>
          </div>
        </dl>
      ) : null}
      {given.length > 0 ? (
        <dl className="order-lines-totals order-lines-cancelled-refund">
          {given.map((row) => (
            <div key={row.label}>
              <dt>{row.label}</dt>
              <dd>
                {row.amount === null ? (
                  t("Amount not known yet")
                ) : (
                  <span className="bop-amount">{`−${orderMoney(row.amount)}`}</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {afterRefunds !== null ? (
        <dl className="order-lines-totals">
          <div>
            <dt>{t("Total after refunds")}</dt>
            <dd>{orderMoney(afterRefunds)}</dd>
          </div>
        </dl>
      ) : null}
      {/* b60: money still on its way back, under what the order comes to, never taken off it. */}
      {onItsWay.length > 0 ? (
        <dl className="order-lines-totals order-lines-cancelled-refund">
          {onItsWay.map((row) => (
            <div key={row.label}>
              <dt>{row.label}</dt>
              <dd>
                {row.amount === null ? (
                  t("Amount not known yet")
                ) : (
                  <span className="bop-amount">{orderMoney(row.amount)}</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </section>
  );
}

/**
 * v15 2026-11-11 b10: the order's total less what was refunded on it, from orderRefundRows (one
 * row is that refund; several end with their "Total refunded"). Null while a refund's amount is not
 * known, or when the refunds do not come out of this total (never a negative figure).
 */
export function totalAfterRefunds(
  total: { readonly amountMinor: string; readonly currencyCode: string },
  rows: readonly OrderRefundRow[],
): { readonly amountMinor: string; readonly currencyCode: string } | null {
  // b60: money still on its way back is not taken off.
  const refunds = rows.filter((row) => row.pending !== true);
  if (refunds.length === 0 || refunds.some((row) => row.amount === null)) return null;
  const refunded = refunds[refunds.length - 1]?.amount;
  if (refunded == null || refunded.currencyCode !== total.currencyCode) return null;
  const left = BigInt(total.amountMinor) - BigInt(refunded.amountMinor);
  return left < 0n
    ? null
    : Object.freeze({ amountMinor: left.toString(), currencyCode: total.currencyCode });
}

/** "+$0.01" / "−$0.01": a cent the bill's tax moves by. */
export function signedCad(amountMinor: string): string {
  const value = BigInt(amountMinor);
  return (
    (value < 0n ? "−" : "+") +
    orderMoney({ amountMinor: (value < 0n ? -value : value).toString(), currencyCode: "CAD" })
  );
}
/**
 * v15 b15 (DEC-TAX-WHOLE-RECEIPT): the Order's totals as its table's bill charges them — its rounds
 * on the bill at the bill's figures (`charged` already leaves their lines out), or, from an older
 * server, its share of the bill's tax rounding in the Tax and the Total.
 */
export function withBillRounding(
  charged: CurrentOrderDetail["lines"]["totals"],
  bill: OrderBill | undefined,
): CurrentOrderDetail["lines"]["totals"] {
  if (bill === undefined) return charged;
  const rounds = bill.rounds === null ? [] : [...bill.rounds.values()];
  const plus = (
    value: { readonly amountMinor: string; readonly currencyCode: string },
    minor: bigint,
  ) =>
    Object.freeze({
      amountMinor: (BigInt(value.amountMinor) + minor).toString(),
      currencyCode: value.currencyCode,
    });
  const sum = (pick: (round: OrderBillRound) => string) =>
    rounds.reduce((total, round) => total + BigInt(pick(round)), 0n);
  const rounding = bill.rounds === null ? BigInt(bill.taxRoundingMinor) : 0n;
  return Object.freeze({
    ...charged,
    subtotal: plus(
      charged.subtotal,
      sum((round) => round.subtotalMinor),
    ),
    tax: plus(charged.tax, sum((round) => round.taxMinor) + rounding),
    total: plus(charged.total, sum((round) => round.totalMinor) + rounding),
  });
}
/** v15 b15 (DEC-TAX-WHOLE-RECEIPT): see orderBill. */
export interface OrderBill {
  /** This Order's rounds on the table's bill, by round; null from an older server. */
  readonly rounds: ReadonlyMap<string, OrderBillRound> | null;
  /** An older server only (no rounds, no comps): this Order's share of the bill's tax rounding. */
  readonly taxRoundingMinor: string;
  /** A dish of this Order was comped or discounted: the bill's subtotal is after it. */
  readonly comped: boolean;
  /** The table's whole bill still to pay; null once paid, written off or merged away. */
  readonly toPay: { readonly label: string; readonly amountMinor: string } | null;
}
/**
 * v15 batch 9 / b15 (DEC-TAX-WHOLE-RECEIPT): an Order on a pay-at-end table, as its bill charges it:
 * each round after its comps with its share of the bill's tax rounding (worked out on the whole
 * bill, here or on a table merged into it), which CurrentOrderLines shows as the round amounts, the
 * Tax and the Total (one tax figure, comps or not), and the whole bill to pay. Undefined: not on a
 * table's bill (or an older server's Order with comps or no rounding: its lines as ordered).
 */
export function orderBill(
  order: QueuedOrder,
  toPayLabel: string = t("Whole bill to pay"),
): OrderBill | undefined {
  const bill = order.tableBill;
  if (bill === null || bill === undefined) return undefined;
  const comped = order.batches.some((batch) => batch.compedItems.length > 0);
  if (bill.rounds === undefined && (bill.taxRoundingMinor === undefined || comped))
    return undefined;
  return Object.freeze({
    rounds:
      bill.rounds === undefined
        ? null
        : new Map(bill.rounds.map((round) => [round.orderBatchReference, round])),
    taxRoundingMinor: bill.taxRoundingMinor ?? "0",
    comped,
    toPay:
      bill.paid === null && bill.mergedInto === undefined && bill.writtenOffMinor === undefined
        ? Object.freeze({ label: toPayLabel, amountMinor: bill.totalMinor })
        : null,
  });
}

/**
 * b40 review (v15 b39 live, a merged table): the number staff see for a round. On a table with
 * tables merged into it, the round's number on the whole bill (as checkout, the split and the
 * guest call it), so the host's order and a merged-in order never both show "round 1"; otherwise
 * the order's own round number.
 */
export function billRoundNumber(
  order: { readonly tableBill: CurrentOrderQueue["items"][number]["tableBill"] },
  batch: { readonly orderBatchReference: string; readonly sequence: number },
): number {
  return order.tableBill?.billRoundNumbers?.get(batch.orderBatchReference) ?? batch.sequence;
}

export interface OrderRefundRow {
  readonly label: string;
  /** Null: the refund has started but Payment has not opened it yet (amount not known). */
  readonly amount: { readonly amountMinor: string; readonly currencyCode: string } | null;
  /**
   * b60: money still on its way back (a refund to a guest's card the Provider has not answered),
   * listed apart and never taken off the total after refunds.
   */
  readonly pending?: true;
}
/**
 * WP-2423 (46940b76 L2): every refund on the order, so the lines add up to what the payment line
 * says was refunded: the cancelled items' refunds, each whole-order (pickup) or round (dine-in)
 * cancellation's refund, and — when every amount is known — any other online refund (a refund at
 * the customer's request, or an automatic one), then the total when there is more than one.
 */
/** F27 final check: a refund listed by name above, as the order's record says it went back. */
export type ListedRefund = ListedRefundPart;
/**
 * Batch 63 review (F27, D62C-12/T12): the refunds behind "Refunded", each said with its own way and
 * time ("Refunded to card · 22:59", "Cash given back · 02:28"), from the order's record (money
 * Payment sent back, as the record lists it), else null, and the row stays "Refunded" (never a way
 * or time that might belong to another refund).
 *
 * F27 fix-up: which record refunds those are is decided only by refundsBehindRefunded — every
 * refund listed by name above taken out one-to-one by way and amount (each cancelled item on its
 * own), even when the record's total already equals the money shown. A table's refund also says its
 * reason when its payment lists exactly one refund of that way, amount and time.
 */
export function refundedByWay(
  record: CurrentOrderDetail["record"] | undefined,
  refundedMinor: bigint,
  listed: readonly ListedRefund[],
  when: (at: string) => string,
  reasons: readonly RefundReason[] = [],
  context: RefundAssignmentContext = { onlineMayBeOnItsWay: true },
): readonly { readonly label: string; readonly amountMinor: bigint }[] | null {
  if (record == null) return null;
  // Batch 65 (v15 b64 live, order 79): a counter cash refund is recorded at its request's amount
  // ($3.67) with what the drawer gave back beside it ($3.65, whole nickels); the money shown as
  // refunded is the drawer's, so that is what it is matched by and said at.
  const given = record.refunds.map((refund) =>
    refund.method === "Cash" && refund.cashGivenBackMinor != null
      ? { ...refund, amountMinor: refund.cashGivenBackMinor }
      : refund,
  );
  const refunds = refundsBehindRefunded(given, listed, refundedMinor, context);
  if (refunds === null) return null;
  const reasonOf = (refund: (typeof refunds)[number]) => {
    // Batch 65: a counter refund given back for a refund request says that request's reason.
    if (refund.reasonCode !== undefined) return describeRefundReason(refund.reasonCode);
    const same = reasons.filter(
      (reason) =>
        reason.method === refund.method &&
        reason.amountMinor === refund.amountMinor &&
        Date.parse(reason.at) === Date.parse(refund.at),
    );
    const code = same.length === 1 ? same[0]?.reasonCode : undefined;
    return code === undefined ? undefined : refundReasonText(code);
  };
  return [...refunds]
    .sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
    .map((refund) => {
      // Batch 67 (v15 b65 live, zh 390): "11月27日周五" and "01:32" never part across lines.
      const time = unbrokenWhen(when(refund.at));
      const reason = reasonOf(refund);
      return {
        label:
          reason === undefined
            ? refund.method === "Online"
              ? t("Refunded to card · {time}", { time })
              : refund.method === "Cash"
                ? t("Cash given back · {time}", { time })
                : t("Refunded on the card machine · {time}", { time })
            : refund.method === "Online"
              ? t("Refunded to card · {reason} · {time}", { reason, time })
              : refund.method === "Cash"
                ? t("Cash given back · {reason} · {time}", { reason, time })
                : t("Refunded on the card machine · {reason} · {time}", { reason, time }),
        amountMinor: BigInt(refund.amountMinor),
      };
    });
}
export function orderRefundRows(
  order: CurrentOrderQueue["items"][number],
  lines: CurrentOrderDetail["lines"],
  position: CurrentOrderDetail["paymentPosition"],
  /** F27: the order's record, so "Refunded" can say each refund's way and time. */
  record: CurrentOrderDetail["record"] | undefined = null,
  when: (at: string) => string = (at) => orderWhen(at, undefined, null),
  /** F27 reason: why each of a table's refunds went back (tableRefundReasons). */
  reasons: readonly RefundReason[] = [],
): readonly OrderRefundRow[] {
  const currencyCode = lines.totals.total.currencyCode;
  const money = (minor: bigint) => ({ amountMinor: minor.toString(), currencyCode });
  const rows: OrderRefundRow[] = [];
  // F27 final check: the refunds listed by name above, by the way the record says each went back.
  const listed: ListedRefund[] = [];
  // b61 review: a refund listed by name that has not gone back yet (Payment has not answered an
  // online one; a card-machine or cash one is not recorded yet) is listed apart with what is on
  // its way, never in "Total refunded" or taken off "Total after refunds", as the list's amount.
  const named: OrderRefundRow[] = [];
  const items = cancelledItemsRefund(lines.items);
  // An item's refund always goes back online (a card-machine round is cancelled whole).
  // Of the refunds listed by name, those Payment has not answered yet (in its pending).
  let listedPending =
    items === null
      ? 0n
      : lines.items
          .filter((item) => item.cancellation?.refundStatus === "Pending")
          .reduce((sum, item) => sum + BigInt(item.cancellation?.refund.amountMinor ?? "0"), 0n);
  const itemsBack = items === null ? 0n : BigInt(items.amountMinor) - listedPending;
  if (itemsBack > 0n) {
    rows.push({ label: t("Cancelled items refund"), amount: money(itemsBack) });
    // F27 fix-up: matched item by item, never as one refund of their sum.
    for (const item of lines.items) {
      const cancellation = item.cancellation;
      if (cancellation?.refundStatus !== "Refunded") continue;
      const amountMinor = BigInt(cancellation.refund.amountMinor);
      // Round 2 F27: the server never puts an item's refund in the order's record.
      if (amountMinor > 0n) listed.push({ method: "Online", amountMinor, inRecord: false });
    }
  }
  if (listedPending > 0n)
    named.push({
      label: t("Items refund on its way"),
      amount: money(listedPending),
      pending: true,
    });
  // What the refunds listed by name gave back (b64: every way, and on the card machine or in cash
  // apart), as Payment answered or staff recorded them.
  let known = true,
    total = itemsBack,
    machineGiven = 0n;
  for (const batch of [...order.batches].sort((a, b) => a.sequence - b.sequence)) {
    const cancellation = batch.staffCancellation;
    if (cancellation === null || cancellation.refundAmountMinor === "0") continue;
    const label =
      (order.orderType === "Pickup"
        ? t("Order cancellation refund")
        : t("Round {sequence} cancellation refund", {
            sequence: billRoundNumber(order, batch),
          })) +
      (cancellation.refundMethod === "CardMachine"
        ? order.counter?.paidOnCardMachine?.cash != null || batch.paidWithStaff?.method === "Cash"
          ? t(" (cash)")
          : t(" (card machine)")
        : "");
    if (cancellation.refundAmountMinor === null) {
      known = false;
      rows.push({ label, amount: null });
      continue;
    }
    const amount = BigInt(cancellation.refundAmountMinor);
    if (cancellation.refundStatus === "Pending") {
      // Only an online refund is in Payment's pending; a card-machine one is staff's to make.
      if (cancellation.refundMethod === "Online") listedPending += amount;
      // Short enough for the 1024 detail (DejaVu on Linux too); how it is given back is on the
      // payment above. A pickup has one cancellation: its refund on its way is the order's.
      const sequence = billRoundNumber(order, batch);
      const toCard = cancellation.refundMethod === "Online";
      named.push({
        label:
          order.orderType === "Pickup"
            ? toCard
              ? t("Refund on its way")
              : t("Refund not given yet")
            : toCard
              ? t("Round {sequence} refund on its way", { sequence })
              : // Batch 76 (b75 live): cash is given back from the drawer, not refunded.
                batch.paidWithStaff?.method === "Cash"
                ? t("Round {sequence} cash not given back yet", { sequence })
                : t("Round {sequence} not refunded yet", { sequence }),
        amount: money(amount),
        pending: true,
      });
      continue;
    }
    if (cancellation.refundMethod !== "Online") machineGiven += amount;
    total += amount;
    rows.push({ label, amount: money(amount) });
    // A counter order paid in cash is cancelled "on the card machine" and recorded as cash. An
    // online cancellation refund is never in the order's record (round 2 F27); one given back on
    // the card machine or in cash is, as the payment's own refund.
    listed.push(
      cancellation.refundMethod === "Online"
        ? { method: "Online", amountMinor: amount, inRecord: false }
        : {
            method:
              order.counter?.paidOnCardMachine?.cash != null ||
              batch.paidWithStaff?.method === "Cash"
                ? "Cash"
                : "CardMachine",
            amountMinor: amount,
            inRecord: true,
          },
    );
  }
  let other = 0n;
  // b61 (decided with b60's table rule): only money Payment says went back counts as "Other
  // refunds" and comes off "Total after refunds"; a pickup's or online order's refund not
  // answered yet is listed apart, as a table's is, so the list amount and the detail agree.
  const waiting: OrderRefundRow[] = [...named];
  // b64 (b63 F27 final check): Payment's position for the order is its settlement across every way
  // it was paid — online, the card machine and the table's payment — so what it says went back
  // already holds the table's and the card machine's refunds: they are never added again.
  const table = orderTableTaken(order);
  if (position !== null && known) {
    const left = BigInt(position.refundedMinor) - total;
    if (left > 0n) other += left;
    let pending = BigInt(position.refundPendingMinor) - listedPending;
    const take = (minor: bigint, label: string) => {
      const part = minor < pending ? minor : pending;
      if (part <= 0n) return;
      pending -= part;
      waiting.push({ label, amount: money(part), pending: true });
    };
    // Said as Payment holds it: not sent yet, to make on the card machine, or on its way.
    take(BigInt(position.refundNotSentMinor), t("Refund not sent yet"));
    take(BigInt(position.refundOnMachineMinor), t("Refund to make on the card machine"));
    take(pending, t("Refund on its way"));
  }
  // b60 (v15 b59 live, TM2 order 27): a paid table's own refunds (cash, card machine, and to a
  // guest's card once the Provider answered Succeeded), as Payment records them per part, count
  // against the order's total like a pickup's; the "Paid at the table" section keeps each line.
  // b60 review: and a refund on a part already paid while the rest is still owed.
  if (position === null) {
    other += BigInt(table?.refundedMinor ?? "0");
    // b64 (b63 F27 final check): a counter order's own refunds, and a staff round's, on the card
    // machine or in cash (ordinary refunds: the cancellations listed above are taken out), as the
    // list's "refunded" counts them, so the lines add up to it.
    const machine = orderMachineRefundedMinor(order) - machineGiven;
    if (machine > 0n) other += machine;
  }
  if (other > 0n) {
    // Round 2 F27: the record holds a refund to the guest's card once sent, before the Provider
    // answers (an ordinary refund, a table's refund to the card), so while any such money is on
    // its way (beyond the listed refunds on theirs, never in the record) none is said as given back.
    const onlineMayBeOnItsWay =
      BigInt(table?.refundPendingMinor ?? "0") > 0n ||
      (position === null
        ? order.paidOnline != null
        : BigInt(position.refundPendingMinor) > listedPending);
    // Batch 63 (F27, v15 b62 review: "Other refunds" — other than what?): money Payment says went
    // back, said as that, with each refund's way and time when the record shows which they were.
    const ways = refundedByWay(record, other, listed, when, reasons, { onlineMayBeOnItsWay });
    if (ways === null) rows.push({ label: t("Refunded"), amount: money(other) });
    else for (const way of ways) rows.push({ label: way.label, amount: money(way.amountMinor) });
    total += other;
  }
  if (rows.length > 1 && known) rows.push({ label: t("Total refunded"), amount: money(total) });
  // Still on its way back to the guest's card: said as such, never as given back (b64: Payment's
  // position already holds the table's, taken above).
  const pending = position === null ? BigInt(table?.refundPendingMinor ?? "0") : 0n;
  if (pending > 0n) {
    const same = waiting.findIndex((row) => row.label === t("Refund on its way"));
    const before = same < 0 ? 0n : BigInt(waiting[same]?.amount?.amountMinor ?? "0");
    const row = {
      label: t("Refund on its way"),
      amount: money(before + pending),
      pending: true,
    } as const;
    if (same < 0) waiting.push(row);
    else waiting[same] = row;
  }
  // One line per label (a pickup's cancellation refund and Payment's other refund on its way).
  const merged: OrderRefundRow[] = [];
  for (const row of waiting) {
    const at = merged.findIndex((other) => other.label === row.label);
    const before = at < 0 ? undefined : merged[at];
    if (before === undefined) merged.push(row);
    else
      merged[at] = {
        ...before,
        amount:
          before.amount === null || row.amount === null
            ? null
            : money(BigInt(before.amount.amountMinor) + BigInt(row.amount.amountMinor)),
      };
  }
  return [...rows, ...merged];
}

/**
 * b60 review: what a table's payment took besides its rounds and what went back — the whole bill
 * once paid, or its paid parts while the rest is owed. Null: nothing paid at the table.
 */
export function orderTableTaken(order: {
  readonly tableBill: CurrentOrderQueue["items"][number]["tableBill"];
  readonly batches?: readonly { readonly orderBatchReference: string }[];
}): OrderTableTaken | null {
  const bill = order.tableBill;
  const taken = bill?.paid ?? bill?.partlyPaid ?? null;
  if (bill == null || taken === null) return null;
  // b61 (v15 b60 build notes): a table with tables merged into it was paid as one bill; its
  // payment, tip and refunds cover their rounds too, which are on other Orders.
  const own = new Set((order.batches ?? []).map((batch) => batch.orderBatchReference));
  const merged =
    bill.paid !== null &&
    bill.mergedInto === undefined &&
    [...(bill.billRoundNumbers?.keys() ?? [])].some((round) => !own.has(round));
  return merged && bill.paid !== null
    ? Object.freeze({
        ...taken,
        mergedBillRoundsMinor: bill.totalMinor,
        mergedBillPaidMinor: bill.paid.amountMinor,
      })
    : taken;
}
/**
 * b68 (v15 b67 live, TM2 order 8: $3.67 taken as $3.65 in cash): what rounding a counter order's
 * cash payment to 5 cents moved its total by, as Payment recorded it ("0" when paid otherwise or
 * not yet paid).
 */
export function orderCounterCashRoundingMinor(order: {
  readonly counter: CurrentOrderQueue["items"][number]["counter"];
  readonly batches?: readonly Pick<
    CurrentOrderQueue["items"][number]["batches"][number],
    "paidWithStaff"
  >[];
}): string {
  // Batch 73 (v15 b72 live, order 5: Total $22.04 while $22.02 was taken): the rounds of a
  // pay-first table staff took in cash are rounded the same way, so their rounding is said too.
  const tableRounds = (order.batches ?? []).reduce(
    (sum, batch) => sum + BigInt(batch.paidWithStaff?.roundingMinor ?? "0"),
    0n,
  );
  return (
    BigInt(order.counter?.paidOnCardMachine?.cash?.roundingMinor ?? "0") + tableRounds
  ).toString();
}
/** orderTableTaken: what the table's payment took, and on a merged table its whole bill. */
export type OrderTableTaken = TableBillTaken & {
  /**
   * b61: the rounds of the whole bill paid at a table with tables merged into it (this Order's
   * and theirs). Absent: the payment is for this Order's rounds alone.
   */
  readonly mergedBillRoundsMinor?: string;
  /**
   * b61 review: what that payment took (the figure the list's amount uses), so "Whole bill paid"
   * and "Total after refunds" never read apart from it.
   */
  readonly mergedBillPaidMinor?: string;
};
/**
 * WP-2423 (3cd0f8dd M1): the order's total with the tip its payments carried, so staff read what
 * was paid (as the guest's page and receipt do). Minor units only.
 */
export function orderTotalWithTip(totals: CurrentOrderDetail["lines"]["totals"]) {
  return Object.freeze({
    amountMinor: (
      BigInt(totals.total.amountMinor) + BigInt(totals.tip?.amountMinor ?? "0")
    ).toString(),
    currencyCode: totals.total.currencyCode,
  });
}
/**
 * WP-2423: what the rounds cancelled automatically for a failed payment came to, and the order total
 * without them (null when there are none). Minor units only; lines already cancelled one by one keep
 * their own refund line.
 */
export function unpaidCancelledTotal(
  lines: CurrentOrderDetail["lines"],
  batches: ReadonlySet<string> | undefined,
) {
  if (batches === undefined || batches.size === 0) return null;
  const currencyCode = lines.totals.total.currencyCode;
  const cancelled = lines.items.filter(
    (item) => item.cancellation === null && batches.has(item.orderBatchReference),
  );
  if (cancelled.length === 0 || cancelled.some((item) => item.total.currencyCode !== currencyCode))
    return null;
  const amount = cancelled.reduce((sum, item) => sum + BigInt(item.total.amountMinor), 0n);
  return Object.freeze({
    cancelled: Object.freeze({ amountMinor: amount.toString(), currencyCode }),
    remaining: Object.freeze({
      amountMinor: (BigInt(orderTotalWithTip(lines.totals).amountMinor) - amount).toString(),
      currencyCode,
    }),
  });
}

/**
 * v15 2026-10-29: the order's totals without the lines it is not charged for (dishes taken off an
 * unpaid bill, rounds cancelled for a failed payment), each line's own subtotal, tax and total.
 */
export function chargedTotals(
  lines: CurrentOrderDetail["lines"],
  notCharged: readonly CurrentOrderDetail["lines"]["items"][number][],
): CurrentOrderDetail["lines"]["totals"] {
  const totals = lines.totals;
  if (notCharged.length === 0) return totals;
  const less = (
    value: { readonly amountMinor: string; readonly currencyCode: string },
    pick: (item: CurrentOrderDetail["lines"]["items"][number]) => { readonly amountMinor: string },
  ) =>
    Object.freeze({
      amountMinor: notCharged
        .reduce((sum, item) => sum - BigInt(pick(item).amountMinor), BigInt(value.amountMinor))
        .toString(),
      currencyCode: value.currencyCode,
    });
  return Object.freeze({
    ...totals,
    subtotal: less(totals.subtotal, (item) => item.subtotal),
    tax: less(totals.tax, (item) => item.tax),
    total: less(totals.total, (item) => item.total),
  });
}

/** DEC-DINE-IN-PAY-LATER: what the dishes taken off an unpaid bill came to, and what is left. */
export function removedItemsTotal(
  lines: CurrentOrderDetail["lines"],
  items: ReadonlySet<string> | undefined,
  /**
   * v15 b19 (DEC-TAX-WHOLE-RECEIPT): what the bill went down by, from the server, so the amount
   * equals the bill it replaced to the cent (null: the dishes' own prices added up).
   */
  billMinor: string | null = null,
) {
  if (items === undefined || items.size === 0) return null;
  const currencyCode = lines.totals.total.currencyCode;
  const removed = lines.items.filter((item) => items.has(item.orderItemReference));
  if (removed.length === 0 || removed.some((item) => item.total.currencyCode !== currencyCode))
    return null;
  const amount =
    billMinor !== null
      ? BigInt(billMinor)
      : removed.reduce((sum, item) => sum + BigInt(item.total.amountMinor), 0n);
  return Object.freeze({
    cancelled: Object.freeze({ amountMinor: amount.toString(), currencyCode }),
    remaining: Object.freeze({
      amountMinor: (BigInt(orderTotalWithTip(lines.totals).amountMinor) - amount).toString(),
      currencyCode,
    }),
  });
}

/** DEC-DINE-IN-PAY-LATER: every dish taken off an unpaid bill in this view. */
export function removedUnpaidItems(view: CurrentOrderQueue): ReadonlySet<string> {
  return new Set(
    view.items.flatMap((order) => order.batches.flatMap((batch) => batch.unpaidRemovedItems)),
  );
}

/** b40: the dishes of this view taken off an unpaid bill because they sold out. */
export function soldOutRemovedItems(view: CurrentOrderQueue): ReadonlySet<string> {
  return new Set(
    view.items.flatMap((order) => order.batches.flatMap((batch) => batch.unpaidSoldOutItems)),
  );
}

/** WP-2423 item 8 ⑤: guest rounds waiting for staff OK (not on the bill until sent). */
export function waitingForStaffBatches(view: CurrentOrderQueue): ReadonlySet<string> {
  return new Set(
    view.items.flatMap((order) =>
      order.batches
        .filter((batch) => batch.waitingForStaff !== null)
        .map((batch) => batch.orderBatchReference),
    ),
  );
}

/**
 * Batch 77 (b76 live): unpaid rounds whose phone payment staff stopped to take it at the table, as
 * the server records it (so a language switch, the full page or another device says the same).
 */
export function phoneStoppedBatches(view: CurrentOrderQueue): ReadonlySet<string> {
  return new Set(
    view.items.flatMap((order) =>
      order.batches
        .filter((batch) => batch.paymentDue?.phonePaymentStopped === true)
        .map((batch) => batch.orderBatchReference),
    ),
  );
}

/** WP-2423: unpaid rounds whose payment failed and that are not cancelled yet. */
export function failedPaymentBatches(view: CurrentOrderQueue): ReadonlySet<string> {
  return new Set(
    view.items.flatMap((order) =>
      order.batches
        .filter((batch) => batch.paymentDue?.status === "Failed")
        .map((batch) => batch.orderBatchReference),
    ),
  );
}

/** WP-2423: rounds the System cancelled because their payment failed (not a store cancellation). */
export function unpaidCancelledBatches(view: CurrentOrderQueue): ReadonlySet<string> {
  return new Set(
    view.items.flatMap((order) =>
      order.batches
        .filter(
          (batch) => batch.acceptanceStatus === "Cancelled" && batch.staffCancellation === null,
        )
        .map((batch) => batch.orderBatchReference),
    ),
  );
}

/**
 * WP-2423 Q7: a paid counter order the store could not fulfil is refunded on the card machine by
 * staff (not automatically); what is still owed, or null when nothing is.
 */
export function cardMachineOwed(order: CurrentOrderQueue["items"][number]): string | null {
  const paid = order.counter?.paidOnCardMachine;
  if (order.unfulfillable === null || !paid) return null;
  const owed = BigInt(paid.amountMinor) - BigInt(paid.refundedMinor);
  return owed > 0n ? owed.toString() : null;
}
/**
 * WP-2423: a card-machine payment and its refunds as staff read them: "Paid on card machine
 * $46.81 · refunded in full", "· $12.00 refunded", and what staff cancellations still leave to
 * refund on the machine ("· $5.93 to refund on the card machine"). Refunded is what was recorded
 * as refunded on the machine (cancellations of rounds or items, and ordinary refunds), as the
 * order's settlement counts it.
 */
export function cardMachinePaymentText(
  paid: bigint,
  refunded: bigint,
  toRefund = 0n,
  /**
   * WP-2423 M52: a counter order paid in cash ("Paid in cash $22.45 · change $27.55"). Batch 76
   * (b73 live): `toGiveBack`, a table's cash rounds, whose cancellations still to give back from
   * the drawer are said as the card machine's are ("· $7.75 to give back in cash").
   */
  cash: { readonly changeMinor: string; readonly toGiveBack?: boolean } | null = null,
): string {
  const money = (minor: bigint) =>
    orderMoney({ amountMinor: minor.toString(), currencyCode: "CAD" });
  // Whole sentences, so each language keeps its own word order.
  if (cash !== null) {
    const values = {
      paid: money(paid),
      change: money(BigInt(cash.changeMinor)),
      refunded: money(refunded),
    };
    if (BigInt(cash.changeMinor) > 0n)
      return refunded >= paid
        ? t("Paid in cash {paid} · change {change} · given back in full", values)
        : refunded > 0n
          ? t("Paid in cash {paid} · change {change} · {refunded} given back", values)
          : t("Paid in cash {paid} · change {change}", values);
    const toGive =
      cash.toGiveBack === true && toRefund > 0n && refunded < paid
        ? t(" · {amount} to give back in cash", { amount: money(toRefund) })
        : "";
    return refunded >= paid
      ? t("Paid in cash {paid} · given back in full", values)
      : refunded > 0n
        ? t("Paid in cash {paid} · {refunded} given back", values) + toGive
        : t("Paid in cash {paid}", values) + toGive;
  }
  return (
    t("Paid on card machine ") +
    money(paid) +
    (refunded >= paid
      ? t(" · refunded in full")
      : refunded > 0n
        ? t(" · {refunded} refunded", { refunded: money(refunded) })
        : "") +
    (toRefund > 0n && refunded < paid
      ? t(" · {toRefund} to refund on the card machine", { toRefund: money(toRefund) })
      : "")
  );
}
/**
 * WP-2423 D5: what a table's staff-entered rounds took on the Store's card machine ("Paid on card
 * machine $24.86"), shown beside what guests paid online so the two add up to what was taken, with
 * what was refunded on the machine since. Null when no round was paid on the machine.
 *
 * Batch 72 (v15 b70 live): guests' rounds staff took at the table count too, those on the card
 * machine here and those in cash with `inCash` ("Paid in cash $7.75", the cash rounding included).
 */
export function cardMachineRoundsText(
  order: CurrentOrderQueue["items"][number],
  inCash = false,
): string | null {
  let paid = 0n,
    refunded = 0n,
    toRefund = 0n;
  for (const batch of order.batches) {
    const machine = inCash
      ? batch.paidWithStaff?.method === "Cash"
        ? batch.paidWithStaff
        : null
      : (batch.staffRound?.paidOnCardMachine ??
        (batch.paidWithStaff?.method === "CardMachine" ? batch.paidWithStaff : null));
    if (machine == null) continue;
    paid += BigInt(machine.amountMinor);
    refunded += BigInt(machine.refundedMinor ?? "0");
    const cancellation = batch.staffCancellation;
    if (cancellation?.refundMethod === "CardMachine" && cancellation.refundStatus === "Pending")
      toRefund += BigInt(cancellation.refundAmountMinor ?? "0");
  }
  return paid === 0n
    ? null
    : cardMachinePaymentText(
        paid,
        refunded,
        toRefund,
        inCash ? { changeMinor: "0", toGiveBack: true } : null,
      );
}

/**
 * WP-2423: an online order's payment as staff read it ("Paid online $11.30 · partly refunded"),
 * like a counter order's "Paid on card machine". Payment's refund totals (read with the order
 * detail) decide the refund state whenever they are known: refunded equal to what was paid is
 * "refunded in full", less is "partly refunded", and money still on its way is "refund in
 * progress". Only without those totals (a list row never opened) does it follow the refunds the
 * queue itself shows: the store's online-refunded cancellations against the rounds paid online
 * (rounds paid or refunded on the card machine are not part of the online payment), and orders
 * refunded because they could not be fulfilled. Null when nothing was paid online.
 */
export function onlinePaymentText(
  order: CurrentOrderQueue["items"][number],
  position?: CurrentOrderDetail["paymentPosition"],
): string | null {
  const paid = order.paidOnline;
  if (paid === null) return null;
  const base = t("Paid online ") + orderMoney(paid);
  if (position !== undefined && position !== null) {
    // Batch 74 (v15 b73 live): the online payment's own refunds, never the card machine's or the
    // drawer's of the same table.
    const online = onlinePositionOf(position);
    const refunded = BigInt(online.refundedMinor),
      pending = BigInt(online.refundPendingMinor);
    if (pending > 0n) {
      // WP-2423 M16: a refund recorded but never sent is not "in progress" at the bank.
      const notSent = BigInt(online.refundNotSentMinor),
        onMachine = BigInt(online.refundOnMachineMinor);
      const state =
        notSent > 0n
          ? t(" · refund not sent yet")
          : onMachine >= pending
            ? t(" · refund to make on the card machine")
            : t(" · refund sent, waiting on the bank");
      return base + (refunded > 0n ? t(" · partly refunded") : "") + state;
    }
    if (refunded >= BigInt(paid.amountMinor)) return base + t(" · refunded in full");
    return refunded > 0n ? base + t(" · partly refunded") : base;
  }
  if (order.unfulfillable !== null) return base + t(" · refunded in full");
  const cancelled = order.batches.filter(
    (batch) =>
      batch.staffCancellation !== null && batch.staffCancellation.refundMethod === "Online",
  );
  if (cancelled.length === 0) return base;
  if (cancelled.some((batch) => batch.staffCancellation?.refundStatus === "Pending"))
    return base + t(" · refund in progress");
  // Rounds cancelled automatically because they were never paid were not part of the payment,
  // and neither were rounds paid on the store's card machine (refunded on that machine).
  const paidOnlineBatches = order.batches.filter(
    (batch) =>
      batch.paymentDue === null &&
      (batch.acceptanceStatus !== "Cancelled" || batch.staffCancellation !== null) &&
      batch.staffRound?.paidOnCardMachine == null &&
      batch.staffCancellation?.refundMethod !== "CardMachine",
  );
  return (
    base +
    (cancelled.length >= paidOnlineBatches.length
      ? t(" · refunded in full")
      : t(" · partly refunded"))
  );
}
/**
 * WP-2423 live minor 11: the rounds of an order read whose own payment already refunded part of
 * it — a line of that round taken off with a refund. Per round, never from the order-wide
 * refund totals: at a table another round's refund says nothing about this round's payment.
 */
export function batchesRefundedEarlier(detail: CurrentOrderDetail): ReadonlySet<string> {
  return new Set(
    detail.lines.items
      .filter((line) => line.cancellation !== null && line.cancellation.refund.amountMinor !== "0")
      .map((line) => line.orderBatchReference),
  );
}
/**
 * v15 M87/M161: every comp, discount and points line of the order, open or closed, with what it
 * took off (tax included), why, who and when — kept on the record, never only a lower total.
 */
export function CompRecordsNote({
  detail,
  timeZone,
  undo,
}: {
  readonly detail: CurrentOrderDetail;
  readonly timeZone: string | undefined;
  /**
   * Batch 70 (DEC-COMP-REVERSAL): where a manager may undo a comp (the Orders page); absent, the
   * records are only read.
   */
  readonly undo?:
    | {
        readonly csrf: string;
        readonly fetcher?: typeof fetch | undefined;
        readonly onSettled: () => void;
      }
    | undefined;
}) {
  const comps = detail.order.batches.flatMap((batch) => batch.compedItems);
  // Batch 70: comps undone stay listed, with their reversal; the bill no longer carries them.
  const undone = detail.order.batches.flatMap((batch) => batch.compReversals);
  if (comps.length === 0 && undone.length === 0) return null;
  const names = new Map(detail.lines.items.map((line) => [line.orderItemReference, line.name]));
  return (
    <ul className="order-comp-records" aria-label={t("Comps and discounts")}>
      {comps.map((comp, index) => (
        // Batch 60: a line comped in two parts has two records, each listed.
        <li key={comp.orderItemReference + ":" + String(index)}>
          <span>
            {compRecordLabel(names.get(comp.orderItemReference) ?? t("Dish"), comp, timeZone)}
          </span>{" "}
          {/* b59 (live58): sign, amount and tax note never break apart ("−" / "$14.13"). */}
          <span className="bop-amount">
            {"−" +
              orderMoney({ amountMinor: comp.amountMinor, currencyCode: "CAD" }) +
              " " +
              t("incl. tax")}
          </span>
          {undo !== undefined &&
          comp.reversible === true &&
          comp.reductionReference !== undefined ? (
            <CompUndoAction
              orderReference={detail.order.orderReference}
              reductionReference={comp.reductionReference}
              dish={names.get(comp.orderItemReference) ?? t("Dish")}
              amountMinor={comp.amountMinor}
              discount={comp.kind !== "Comp"}
              csrf={undo.csrf}
              fetcher={undo.fetcher}
              onSettled={undo.onSettled}
            />
          ) : null}
        </li>
      ))}
      {undone.map((entry, index) => (
        <li key={"undone:" + entry.orderItemReference + ":" + String(index)} data-undone="">
          <span>
            {compRecordLabel(names.get(entry.orderItemReference) ?? t("Dish"), entry, undefined) +
              " · " +
              compUndoneText(entry, timeZone)}
          </span>{" "}
          {/* Batch 76 (b70 live): a comp undone because its dish left the bill put nothing back
              on it (the dish went with its comp), so no "+$7.06" is read as added. */}
          {entry.reversalReasonCode === "DISH_REMOVED" ? null : (
            <span className="bop-amount">
              {"+" +
                orderMoney({ amountMinor: entry.amountMinor, currencyCode: "CAD" }) +
                " " +
                t("incl. tax")}
            </span>
          )}
        </li>
      ))}
      {/* v15 batch 9 (DEC-TAX-WHOLE-RECEIPT): the bill's tax is worked out once, after the comps;
          the cent it moves by is listed here, so the order's Total stays as ordered. b15: said as
          the Tables comps list says it. */}
      {detail.order.tableBill?.taxRoundingMinor !== undefined &&
      detail.order.tableBill.rounds === undefined ? (
        <li>
          <span>{t("Tax worked out again after comps")}</span>{" "}
          <span className="bop-amount">{signedCad(detail.order.tableBill.taxRoundingMinor)}</span>
        </li>
      ) : null}
    </ul>
  );
}
const sameSet = (a: ReadonlySet<string> | undefined, b: ReadonlySet<string>) =>
  a !== undefined && a.size === b.size && [...a].every((value) => b.has(value));
/** WP-2423 M16: what of the order's refunds Payment has not confirmed yet (0 when not read). */
const refundStillPending = (position: CurrentOrderDetail["paymentPosition"] | undefined) =>
  position == null ? 0n : BigInt(position.refundPendingMinor);
/** WP-2423: the exact refunds of an online payment on the order detail, when Payment has any. */
export function OnlineRefundNote({
  order,
  position,
  approvals = null,
  canSend = null,
}: {
  readonly order: CurrentOrderQueue["items"][number];
  readonly position: CurrentOrderDetail["paymentPosition"];
  /**
   * WP-2423 M16: this order's online refunds waiting for approval, or approved and not sent yet
   * (Payment's approval queue); null when it was not read, so the note does not guess.
   */
  readonly approvals?: readonly Pick<RefundApprovalEntry, "amountMinor" | "state">[] | null;
  /**
   * WP-2423 M14: whether this reader may send a refund (payment.refund.execute), read with the
   * approval queue; null when not read. A cashier opens payments (payment.refund.request) but
   * never sends, so this, not canViewPayments, decides who is told to send it.
   */
  readonly canSend?: boolean | null;
}) {
  if (order.paidOnline === null || position === null) return null;
  // Batch 74 (v15 b73 live): "of the online payment" is the online tender's own refunds.
  const online = onlinePositionOf(position);
  const refunded = BigInt(online.refundedMinor),
    pending = BigInt(online.refundPendingMinor),
    notSent = BigInt(online.refundNotSentMinor),
    onMachine = BigInt(online.refundOnMachineMinor),
    sending = pending - notSent - onMachine;
  // Of the amount not sent: what waits for an approver, what was approved and waits to be sent
  // from Approvals, and the rest (recorded, sent from the payment's own page).
  const queued = (state: RefundApprovalEntry["state"]) =>
    (approvals ?? [])
      .filter((entry) => entry.state === state)
      .reduce((sum, entry) => sum + BigInt(entry.amountMinor), 0n);
  const awaiting = notSent < queued("AwaitingApproval") ? notSent : queued("AwaitingApproval"),
    approvedLeft = notSent - awaiting,
    approved = approvedLeft < queued("Approved") ? approvedLeft : queued("Approved"),
    // WP-2423 M14: asked by a cashier (needs no approval), waiting for a manager to send it.
    askedLeft = notSent - awaiting - approved,
    asked = askedLeft < queued("NotSent") ? askedLeft : queued("NotSent"),
    toSend = notSent - awaiting - approved - asked;
  if (refunded === 0n && pending === 0n) return null;
  const amount = (minor: bigint) =>
    orderMoney({
      amountMinor: minor.toString(),
      currencyCode: order.paidOnline?.currencyCode ?? "CAD",
    });
  // Batch 76 (b74 live, orders 10 and 13): an order paid online, on the card machine and in cash
  // and refunded in full read "Refunded $5.37 of the online payment." above Total refunded
  // −$22.02. With refunds on the card machine or in cash too, the first line says the whole amount
  // and each way it went back.
  const machineBack = BigInt(position.tenders?.cardMachine.refundedMinor ?? "0"),
    cashBack = BigInt(position.tenders?.cash.refundedMinor ?? "0");
  const refundedLine =
    refunded > 0n && machineBack + cashBack > 0n
      ? t("Refunded {total} across the ways it was paid: {parts}.", {
          total: amount(refunded + machineBack + cashBack),
          parts: [
            t("{amount} online", { amount: amount(refunded) }),
            machineBack > 0n
              ? t("{amount} on the card machine", { amount: amount(machineBack) })
              : "",
            cashBack > 0n ? t("{amount} in cash", { amount: amount(cashBack) }) : "",
          ]
            .filter((part) => part !== "")
            .join(" · "),
        })
      : refunded > 0n
        ? t("Refunded {refunded} of the online payment.", { refunded: amount(refunded) })
        : "";
  return (
    <p className="order-counter-note order-online-refunds" role="note">
      {refundedLine}
      {/* WP-2423 M16: never sent, sent and waiting, and to be made on the card machine, apart. */}
      {awaiting > 0n
        ? wordGap() +
          t(
            "A refund of {amount} is recorded and waiting for approval. It is sent once it is approved under Approvals.",
            { amount: amount(awaiting) },
          )
        : ""}
      {approved > 0n
        ? wordGap() +
          // WP-2423 M16: the system sends an approved refund; Approvals sends it if it did not.
          t(
            "A refund of {amount} is approved and is being sent. If it is still not sent in a minute, send it from Approvals.",
            {
              amount: amount(approved),
            },
          )
        : ""}
      {asked > 0n
        ? wordGap() +
          t(
            "A refund of {amount} was asked for and is not sent yet. A manager or the owner sends it from Approvals.",
            { amount: amount(asked) },
          )
        : ""}
      {toSend > 0n
        ? wordGap() +
          // A reader who can't send (a cashier) is told who sends it, not where; unread, where it
          // stands, never that this reader can send it.
          (order.canViewPayments !== true || canSend === false
            ? t(
                "A refund of {amount} is recorded but not sent yet. A manager or the owner sends it.",
                {
                  amount: amount(toSend),
                },
              )
            : approvals === null || canSend !== true
              ? t(
                  "A refund of {amount} is recorded but not sent yet. Open the payment under Payments and refunds to see where it stands.",
                  { amount: amount(toSend) },
                )
              : t(
                  "A refund of {amount} is recorded but not sent yet. Open the payment under Payments and refunds to send it.",
                  { amount: amount(toSend) },
                ))
        : ""}
      {onMachine > 0n
        ? wordGap() +
          t(
            "A refund of {amount} is still to be made on the card machine. Refund it on the machine, then record the slip under Payments and refunds.",
            { amount: amount(onMachine) },
          )
        : ""}
      {sending > 0n
        ? wordGap() +
          t("A refund of {amount} was sent and is waiting on the card company.", {
            amount: amount(sending),
          })
        : ""}
    </p>
  );
}
/**
 * WP-2423 M163: money taken back on this order after a refund made by mistake, as recorded (the
 * refunds themselves stay as they were). Nothing when none or not read.
 */
export function MoneyTakenBackNote({
  entries,
}: {
  readonly entries: CurrentOrderDetail["moneyTakenBack"];
}) {
  if (entries === null || entries.length === 0) return null;
  return (
    <p className="order-counter-note" role="note">
      {entries
        .map((entry) =>
          t("Money taken back {amount} · {method}", {
            amount: orderMoney({
              amountMinor: entry.amountMinor,
              currencyCode: entry.currencyCode,
            }),
            method: entry.method === "Cash" ? t("Cash") : t("Charged on the card machine"),
          }),
        )
        .join(" · ")}
      {" " + t("The refund stays as it was.")}
    </p>
  );
}
/**
 * WP-2423 batch 70 review (DEC-PAPER-SLIP-AMOUNT): a paper slip that took another amount than the
 * order: what it took, the difference, why and who recorded it. The order and its payment stay
 * the order's amount; the difference is on the card machine batch or in the drawer.
 */
export function PaperSlipDifferenceNote({
  entries,
}: {
  readonly entries: CurrentOrderDetail["paperSlipDifferences"];
}) {
  if (entries === null || entries.length === 0) return null;
  const cad = (amountMinor: string) => orderMoney({ amountMinor, currencyCode: "CAD" });
  return (
    <>
      {entries.map((entry, index) => {
        const difference = BigInt(entry.differenceMinor);
        return (
          <p className="order-counter-note" role="note" key={index}>
            {t(
              "The paper slip took {slip} ({difference} against the order's {order}) · {method} · {reason}. Recorded by {name}{manager}. The order and its payment stay {order}.",
              {
                slip: cad(entry.slipTakenMinor),
                difference:
                  (difference < 0n ? "−" : "+") +
                  cad((difference < 0n ? -difference : difference).toString()),
                order: cad(entry.orderTakenMinor),
                method: entry.method === "Cash" ? t("Cash") : t("Card machine"),
                reason:
                  entry.reason === "PriceChanged"
                    ? t("A price changed since the slip was written")
                    : entry.method === "Cash"
                      ? t("Took the wrong amount")
                      : t("Charged the wrong amount"),
                // Batch 76 (b70 live): the viewer's own entry in their language (zh "你").
                name: entry.recordedBy === "You" ? t("You") : entry.recordedBy,
                manager: entry.byManager ? t(" (a manager, above $5.00)") : "",
              },
            )}
          </p>
        );
      })}
    </>
  );
}
/**
 * WP-2423 M16: the refund note with this order's approval state read from Payment's approval queue
 * when some of its refund is not sent; a failed or refused read leaves the note neutral.
 */
function LiveOnlineRefundNote({
  order,
  position,
  fetcher,
}: {
  readonly order: CurrentOrderQueue["items"][number];
  readonly position: CurrentOrderDetail["paymentPosition"];
  readonly fetcher?: typeof fetch | undefined;
}) {
  const needed =
    order.paidOnline !== null && position !== null && BigInt(position.refundNotSentMinor) > 0n;
  const [approvals, setApprovals] = useState<readonly RefundApprovalEntry[] | null>(null);
  const [canSend, setCanSend] = useState<boolean | null>(null);
  useEffect(() => {
    setApprovals(null);
    setCanSend(null);
    if (!needed) return;
    const controller = new AbortController();
    createRefundApprovalClient(fetcher)
      .approvals(controller.signal)
      .then((view) => {
        if (!controller.signal.aborted) setCanSend(view.canSend);
        if (!controller.signal.aborted)
          setApprovals(
            view.entries.filter(
              (entry) =>
                entry.orderReference === order.orderReference && entry.paymentMethod === "Online",
            ),
          );
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [needed, order.orderReference, fetcher, position?.refundNotSentMinor]);
  return (
    <OnlineRefundNote order={order} position={position} approvals={approvals} canSend={canSend} />
  );
}
/**
 * WP-2423: an order's current status in staff words. Dine-in is Fulfilled once every item not
 * cancelled was served at the table (Dining's served records over the kitchen's Ready), which
 * staff read as "Served"; a pickup order handed over reads "Picked up".
 */
export function orderPhaseLabel(
  order: Pick<CurrentOrderQueue["items"][number], "currentPhase" | "orderType"> & {
    readonly kitchenPhase?: CurrentOrderQueue["items"][number]["kitchenPhase"];
    readonly remakingItemCount?: number;
  },
): string {
  // WP-2423 (2026-10-18): a table whose dish the kitchen is making again is not ready (or served)
  // as a whole, as the serving page and the guest's page say.
  if (
    order.orderType === "DineIn" &&
    (order.remakingItemCount ?? 0) > 0 &&
    (order.currentPhase === "Ready" || order.currentPhase === "Fulfilled")
  )
    return t("Being remade");
  // WP-2423 (v15 2026-10-18): an accepted pickup reads what the kitchen shows now, as the
  // customer's page does, instead of "Accepted" until it is handed over.
  if (order.currentPhase === "Accepted" && order.kitchenPhase === "Ready")
    return t("Ready for pickup");
  if (order.currentPhase === "Accepted" && order.kitchenPhase === "InProgress")
    return t("In progress");
  switch (order.currentPhase) {
    case null:
      return t("Status not loaded · refresh");
    case "InProgress":
      return t("In progress");
    case "Fulfilled":
      return order.orderType === "DineIn" ? t("Served") : t("Picked up");
    default:
      return systemText(order.currentPhase);
  }
}
// WP-2423 (DEC-ORDER-CHANNEL-LABEL): one channel mapping, shared with the Operational dashboard.
export { orderChannel, orderChannelLabel, orderTypeLabel };

type QueuedOrder = CurrentOrderQueue["items"][number];
/** WP-2423 UI refresh: an order still being worked on (not finished, cancelled or closed). */
export function isActiveOrder(order: QueuedOrder): boolean {
  return (
    order.unfulfillable === null &&
    !order.pickupNotCollected &&
    order.currentPhase !== null &&
    order.currentPhase !== "Fulfilled" &&
    order.currentPhase !== "Cancelled" &&
    order.currentPhase !== "Rejected"
  );
}
/**
 * WP-2423 UI refresh: how long an active order has been in, from its submission and the page's
 * clock ("4 min", "1 h 05 min"); null for a finished order, a future time, or a day or more.
 */
export function orderAgeText(order: QueuedOrder, now: number): string | null {
  if (!isActiveOrder(order)) return null;
  const minutes = Math.floor((now - Date.parse(order.submittedAt)) / 60_000);
  if (!Number.isFinite(minutes) || minutes < 0 || minutes >= 24 * 60) return null;
  if (minutes < 1) return t("Just now");
  if (minutes < 60) return t("{minutes} min", { minutes: minutes });
  return t("{value} h {value2} min", {
    value: Math.floor(minutes / 60),
    value2: String(minutes % 60).padStart(2, "0"),
  });
}
/**
 * WP-2423 UI refresh: how loud an order's status reads in the list. Waiting on staff or payment
 * is a warning, an order past its acceptance window or closed unfulfilled is danger, a finished
 * order is muted; the label always carries the meaning.
 */
export function orderStatusTone(
  order: QueuedOrder,
  now: number | undefined,
): "danger" | "warning" | "ready" | "done" | "cancelled" | "neutral" {
  if (order.unfulfillable !== null || order.pickupNotCollected) return "danger";
  if (order.acceptanceHold !== null) return "warning";
  if (isAwaitingAcceptance(order)) {
    const tier = now === undefined ? null : acceptanceWindow(order.acceptBy, now)?.tier;
    return tier === "urgent" || tier === "lapsed" ? "danger" : "warning";
  }
  if (order.awaitingPayment || order.currentPhase === null) return "warning";
  // Owner 2026-10-25: finished and cancelled orders no longer share one grey tag.
  if (order.currentPhase === "Fulfilled" || reenteredAs(order) !== null) return "done";
  if (order.currentPhase === "Cancelled" || order.currentPhase === "Rejected") return "cancelled";
  // Read from the phases, not the shown words, so it holds in every language (a dish being remade
  // is not ready).
  const remade = order.orderType === "DineIn" && (order.remakingItemCount ?? 0) > 0;
  return !remade &&
    (order.currentPhase === "Ready" ||
      (order.currentPhase === "Accepted" && order.kitchenPhase === "Ready"))
    ? "ready"
    : "neutral";
}
/**
 * WP-2423 UI refresh: what was taken for the order — paid online plus paid on the store's card
 * machine (a counter order, or rounds staff entered). Null when no payment is recorded; never a
 * guessed order total. Batch 72 (v15 b70 live, DEC-UNPAID-ROUND-STAFF-PAYMENT): and guests' rounds
 * staff took at the table, on the card machine or in cash (the cash total, rounding included).
 */
export function orderAmountTaken(order: QueuedOrder) {
  const parts: { readonly amountMinor: string; readonly currencyCode: string }[] = [];
  if (order.paidOnline !== null) parts.push(order.paidOnline);
  if (order.counter?.paidOnCardMachine)
    parts.push({ amountMinor: order.counter.paidOnCardMachine.amountMinor, currencyCode: "CAD" });
  for (const batch of order.batches) {
    if (batch.staffRound?.paidOnCardMachine != null)
      parts.push({
        amountMinor: batch.staffRound.paidOnCardMachine.amountMinor,
        currencyCode: "CAD",
      });
    if (batch.paidWithStaff != null)
      parts.push({ amountMinor: batch.paidWithStaff.amountMinor, currencyCode: "CAD" });
  }
  // DEC-DINE-IN-PAY-LATER: the table's one payment (tip and cash rounding included).
  if (order.tableBill?.paid != null)
    parts.push({ amountMinor: order.tableBill.paid.amountMinor, currencyCode: "CAD" });
  const currencyCode = parts[0]?.currencyCode;
  if (currencyCode === undefined || parts.some((part) => part.currencyCode !== currencyCode))
    return null;
  return {
    amountMinor: parts.reduce((sum, part) => sum + BigInt(part.amountMinor), 0n).toString(),
    currencyCode,
  };
}
/**
 * WP-2423 (2026-11-03): what has gone back to the guest of what was taken: the online payment's
 * refunds and those recorded on the card machine. Money still on its way back is not counted.
 * Zero when nothing went back or when `orderAmountTaken` is unknown.
 */
export function orderAmountRefunded(
  order: QueuedOrder,
  position?: CurrentOrderDetail["paymentPosition"],
): bigint {
  // b64: Payment's position is the order's settlement across every way it was paid (online, the
  // card machine and the table's payment); without it, each way's own refunds.
  const refunded =
    position != null
      ? BigInt(position.refundedMinor)
      : orderMachineRefundedMinor(order) +
        // b60 (v15 b59 live, TM2 order 27): a paid table's own refunds, given back (never on its way).
        BigInt(order.tableBill?.paid?.refundedMinor ?? "0");
  const taken = orderAmountTaken(order);
  return taken === null || refunded > BigInt(taken.amountMinor) ? 0n : refunded;
}
/**
 * b64: what went back on the Store's card machine or in cash of a counter order's payment and of
 * the rounds staff entered (every such refund: ordinary ones and cancellations), as Payment records
 * them per payment. Batch 72: and of guests' rounds staff took at the table.
 */
export function orderMachineRefundedMinor(order: {
  readonly counter: QueuedOrder["counter"];
  readonly batches: QueuedOrder["batches"];
}): bigint {
  let refunded = BigInt(order.counter?.paidOnCardMachine?.refundedMinor ?? "0");
  for (const batch of order.batches)
    refunded +=
      BigInt(batch.staffRound?.paidOnCardMachine?.refundedMinor ?? "0") +
      BigInt(batch.paidWithStaff?.refundedMinor ?? "0");
  return refunded;
}
/**
 * b61 (v15 b60 live, TM2 order 50): the refund lines under a row's amount, shown at every width
 * (the note beside them is hidden on phones). What went back: of what was taken, or, while a table
 * is only partly paid, of its paid parts (the amount then stays the bill: the rest is still owed).
 * What is still on its way back to a guest's card at a table is its own line, never counted as
 * given back.
 */
export function orderRowRefundLines(
  order: QueuedOrder,
  position?: CurrentOrderDetail["paymentPosition"],
): { readonly refundedMinor: bigint; readonly onItsWayMinor: bigint } {
  const parts = order.tableBill?.paid === null ? order.tableBill.partlyPaid : undefined;
  const refundedMinor =
    orderAmountTaken(order) !== null
      ? orderAmountRefunded(order, position)
      : BigInt(parts?.refundedMinor ?? "0");
  const taken = order.tableBill?.paid ?? parts;
  return { refundedMinor, onItsWayMinor: BigInt(taken?.refundPendingMinor ?? "0") };
}
/**
 * WP-2423 (v15 751dd768): an order cancelled with no payment recorded (for example a table whose
 * rounds were never paid, or a counter order released unpaid); its row says so instead of a dash.
 */
/**
 * v15 b12: when and why a pickup contact was removed, as staff tell the guest: the guest asked (on
 * their phone, or staff for them), or the retention period ended. Never a retention reason for a
 * removal the guest asked for.
 */
export function pickupContactRemovedText(
  contact: { readonly removedAt: string; readonly because: string },
  timeZone: string | undefined,
): string {
  const value = new Date(contact.removedAt).toLocaleDateString(displayLocale(), {
    ...(timeZone ? { timeZone } : {}),
    dateStyle: "medium",
  });
  return contact.because === "GuestAsked"
    ? t("The customer removed their contact on {value}, from their order page.", { value })
    : contact.because === "StaffOnGuestRequest"
      ? t("Staff removed the customer's contact on {value}, at the customer's request.", { value })
      : contact.because === "MerchantRetired"
        ? t("The customer's contact was removed on {value}, when the restaurant left BOP.", {
            value,
          })
        : t(
            "The customer's contact was removed on {value} (contacts are kept only for a limited time).",
            { value },
          );
}

/**
 * v15 2026-11-11 b10 (DEC-PAPER-ORDER-NEVER-RELEASED): a paper order paid during the outage and
 * entered again: the new order's number, which carries its sale. Its badge and note say so, never
 * "Cancelled" or "Not paid" (the guest paid; the sale is on the new order).
 */
export function reenteredAs(order: QueuedOrder): string | null {
  return order.counter?.cancelledBeforePayment?.reenteredOrderNumber ?? null;
}
export function cancelledUnpaid(order: QueuedOrder): boolean {
  return (
    order.currentPhase === "Cancelled" &&
    orderAmountTaken(order) === null &&
    order.unfulfillable === null &&
    order.batches.every((batch) => batch.staffCancellation === null)
  );
}
/**
 * WP-2423 (v15 751dd768): how many orders the list shows, in plain words. A page holds the 50
 * newest orders (or, after Next page, the next older ones); filters narrow that page only.
 */
export function orderCountText(input: {
  readonly shown: number;
  readonly total: number;
  readonly filtered: boolean;
  readonly olderPage: boolean;
  readonly morePages: boolean;
}): string {
  const orders = (count: number) =>
    count === 1 ? t("1 order") : t("{count} orders", { count: count });
  if (input.filtered)
    return input.morePages || input.olderPage
      ? t("{shown} of {total} {value}orders on this page match. Other pages are not searched.", {
          shown: input.shown,
          total: input.total,
          value: input.olderPage ? "older " : "",
        })
      : t("{shown} of {total} orders match.", { shown: input.shown, total: input.total });
  if (input.morePages)
    return t("{orders}{value}. Older orders are on the next page.", {
      orders: orders(input.total),
      value: input.olderPage ? t(" (older)") : t(", newest first"),
    });
  return input.olderPage
    ? t("{total} (the oldest).", { total: orders(input.total) })
    : `${orders(input.total)}.`;
}
/**
 * Batch 58 (v15 batch 57 live, Test Merchant 2 early in a new business day): with To accept chosen
 * the footer read "2 of 96 orders on this page match" while Today listed 49 rows and All said 49.
 * The 96 counted the whole loaded page: 47 of yesterday's finished orders that Today hides, plus
 * today's 3 and the 46 earlier-day orders listed with them. "This page" is what staff can see
 * without the status, type and channel filters: Today's rows under Today, every loaded row under
 * All days or while an order number is searched (the search looks at every loaded day).
 */
export function viewOrderCount(
  items: CurrentOrderQueue["items"],
  orderNumber: string,
  day: "Today" | "All",
  today: string | null,
): number {
  return filterCurrentOrderItems(items, {
    orderNumber: "",
    type: "All",
    channel: "All",
    phase: "All",
    day: orderNumber.trim() === "" ? day : "All",
    today,
  }).length;
}
/** WP-2423 item 5: minutes before an unpaid round's cancellation when staff are warned urgently. */
export const unpaidRoundUrgentMinutes = 10;

/**
 * WP-2423 item 2: what staff do about a guest's unpaid round. A payment that can't start on the
 * guest's phone needs a way out here too: "ask them to finish paying" alone sends everyone in a loop.
 */
/**
 * WP-2423 M10: which control closes a batch waiting for acceptance that was refunded in full, as
 * the order panel offers it: "Can't make it" when that is shown (no general cancel), otherwise the
 * general "Refuse and refund", otherwise none.
 */
export function acceptanceCloseControl(
  batch: Pick<CurrentOrderQueue["items"][number]["batches"][number], "canCancel" | "canCantMake">,
): "RefuseAndRefund" | "CantMake" | null {
  return batch.canCantMake && !batch.canCancel
    ? "CantMake"
    : batch.canCancel
      ? "RefuseAndRefund"
      : null;
}
/**
 * WP-2423 item 2, batch 70 (DEC-UNPAID-ROUND-STAFF-PAYMENT, gap G13): what staff do with a guest's
 * round nobody paid for. Staff who take orders take its payment here on the card machine or in
 * cash (nothing is cancelled or entered again); a manager cancels a round the guest won't pay.
 */
export function unpaidGuestRoundGuidance(canCancel: boolean, canTakePayment = false): string {
  const pay = canTakePayment
    ? t(
        " Not accepted yet: the guest has not paid for this round. Ask them to finish paying on their phone (their table page has a pay button). If they'd rather pay you, or their phone can't start the payment, take it below on the card machine or in cash; nothing is entered again.",
      )
    : t(
        " Not accepted yet: the guest has not paid for this round. Ask them to finish paying on their phone (their table page has a pay button). If they'd rather pay staff, a staff member who takes orders can take it on this order, on the card machine or in cash.",
      );
  return (
    pay +
    (canCancel
      ? t(" If they won't pay, cancel it below.")
      : t(" If they won't pay, ask a manager to cancel it."))
  );
}

/**
 * Batch 76 (b72 live): a guest round whose phone payment staff stopped here to take it at the
 * table. Never "ask them to finish paying on their phone": that phone can't pay it any more.
 */
export function stoppedPhoneRoundGuidance(canCancel: boolean): string {
  return (
    t(
      " Don't prepare it yet: the guest's phone payment was stopped so it can be taken at the table, and nothing was charged on it. Take it below on the card machine or in cash; their phone can't pay this round any more.",
    ) +
    (canCancel
      ? t(" If they won't pay, cancel it below.")
      : t(" If they won't pay, ask a manager to cancel it."))
  );
}

/**
 * WP-2423: an unpaid dine-in round. A failed payment — or, since item 5, a round with no payment
 * started (a round staff entered and nobody recorded as paid on the card machine) — is cancelled
 * automatically at its payment deadline; staff are told when, in Store time, before it happens, and
 * urgently in the last minutes.
 */
export function paymentDueText(
  due: NonNullable<CurrentOrderQueue["items"][number]["batches"][number]["paymentDue"]>,
  timeZone: string | undefined,
  now?: number,
  staffRound = false,
  /** Batch 76 (b72 live): staff stopped the guest's phone payment to take it at the table. */
  stoppedForTable = false,
): string {
  if (due.cancelsAt === null)
    return staffRound
      ? t("Entered by staff · awaiting card-machine payment")
      : t("Awaiting payment");
  const passed = now !== undefined && Date.parse(due.cancelsAt) <= now;
  const at = storeTime(due.cancelsAt, timeZone);
  if (stoppedForTable && !staffRound)
    return passed
      ? t("Not paid in time · being cancelled automatically")
      : t("Taking payment at the table · cancelled automatically at {at} unless paid", { at });
  if (due.status === "Failed")
    return passed
      ? t("Payment failed · being cancelled automatically")
      : t("Payment failed · will be cancelled automatically at {at}", { at: at });
  if (!staffRound && isPaymentUnconfirmed(due.cancelsAt, now))
    return t(
      "Card payment not confirmed by the card provider (due {at}) · ask the guest if they were charged; if not, cancel the round (a later charge is refunded automatically)",
      { at: at },
    );
  if (passed) return t("Not paid in time · being cancelled automatically");
  const left =
    now === undefined ? null : Math.max(1, Math.ceil((Date.parse(due.cancelsAt) - now) / 60_000));
  const soon =
    left !== null && left <= unpaidRoundUrgentMinutes
      ? t(" ({left} min left)", { left: left })
      : "";
  return staffRound
    ? t("Entered by staff · record the card-machine payment by {at}{soon} or it is cancelled", {
        at: at,
        soon: soon,
      })
    : t("Not paid · cancelled automatically at {at}{soon} unless paid", { at: at, soon: soon });
}

/** WP-2423 item 5: how loud an unpaid round's notice is (urgent near and after its deadline). */
export function paymentDueTier(
  due: NonNullable<CurrentOrderQueue["items"][number]["batches"][number]["paymentDue"]>,
  now?: number,
): "urgent" | "warning" {
  if (due.status === "Failed") return "urgent";
  return due.cancelsAt !== null &&
    now !== undefined &&
    Date.parse(due.cancelsAt) - now <= unpaidRoundUrgentMinutes * 60_000
    ? "urgent"
    : "warning";
}

/** WP-2423 Q6: batches the store cancelled as a whole (staff cancellation of the batch). */
export function storeCancelledBatches(view: CurrentOrderQueue): ReadonlySet<string> {
  return new Set(
    view.items.flatMap((order) =>
      order.batches
        .filter((batch) => batch.staffCancellation !== null)
        .map((batch) => batch.orderBatchReference),
    ),
  );
}

/** v15 2026-11-01: batches of pickups the store refused before accepting (they end Rejected). */
export function storeRefusedBatches(view: CurrentOrderQueue): ReadonlySet<string> {
  return new Set(
    view.items
      .filter((order) => order.orderType === "Pickup" && order.currentPhase === "Rejected")
      .flatMap((order) =>
        order.batches
          .filter((batch) => batch.staffCancellation !== null)
          .map((batch) => batch.orderBatchReference),
      ),
  );
}

export { formatContactPhone };

/**
 * WP-2423 Q10: who the pickup is for and how to reach them about this order — the contact the
 * customer gave for exactly that. Shown on the order detail only.
 */
type ContactRemoval =
  | "Idle"
  | "Confirming"
  | "Pending"
  | "Removed"
  /** The contact had already been removed (by staff or the guest): nothing was written now. */
  | "AlreadyRemoved"
  /** The guest gave no contact on this order: there was nothing to remove. */
  | "NothingToRemove"
  | "Denied"
  | "SignedOut"
  | "NotFound"
  | "Invalid"
  | "Unknown";

/**
 * M108: the answer to a staff removal of a guest's pickup contact. Only an answer that may not
 * have been recorded (the service couldn't answer, or the connection dropped) is Unknown and offers
 * the same removal again; a refusal says why and is never retried as it was.
 */
export function pickupContactRemovalOutcome(status: number, answer?: unknown): ContactRemoval {
  // The Store's answer says what happened: removed now, already removed, or nothing to remove.
  if (status >= 200 && status < 300)
    return answer === "AlreadyRemoved"
      ? "AlreadyRemoved"
      : answer === "NotGiven"
        ? "NothingToRemove"
        : "Removed";
  const error = answer;
  if (status === 403 && error === "pickup_contact_removal_permission_denied") return "Denied";
  // A staff session that is missing or has ended is a sign-in problem, not a missing permission.
  if (status === 401 || status === 403) return "SignedOut";
  if (status === 404) return "NotFound";
  if (status === 400) return "Invalid";
  return "Unknown";
}
const removalRefusalText: Partial<Record<ContactRemoval, () => string>> = {
  Denied: () => t("Your role can't remove a guest's contact. Ask a manager."),
  SignedOut: () => t("Your sign-in has ended. Sign in again, then remove the contact."),
  NotFound: () =>
    t("This order isn't in this store's orders, so nothing was removed. Reload the order."),
  Invalid: () =>
    t("This couldn't be sent, so nothing was removed. Reload the order and try again."),
};

export function PickupContactPanel({
  contact,
  timeZone,
  orderReference,
  csrf,
  fetcher = fetch,
  initialRemoval = "Idle",
  onRemoved,
}: {
  readonly contact: OrderPickupContact | null;
  readonly timeZone?: string | undefined;
  /** M108: with these, staff can remove the contact when the guest asks. */
  readonly orderReference?: string | undefined;
  readonly csrf?: string | undefined;
  readonly fetcher?: typeof fetch | undefined;
  /** For previews and tests: the removal step shown first. */
  readonly initialRemoval?: ContactRemoval;
  /** After an answer that settles it: the page reads the order again. */
  readonly onRemoved?: (() => void) | undefined;
}) {
  const [removal, setRemoval] = useState<ContactRemoval>(initialRemoval);
  const operation = useRef<string | null>(null);
  if (contact === null) return null;
  const remove = async () => {
    if (removal === "Pending" || orderReference === undefined || csrf === undefined) return;
    operation.current ??= serviceOperationReference();
    setRemoval("Pending");
    let next: ContactRemoval;
    try {
      const response = await fetcher("/merchant/orders/pickup-contact/removal", {
        method: "POST",
        credentials: "same-origin",
        redirect: "error",
        cache: "no-store",
        headers: { "content-type": "application/json", "x-bop-csrf": csrf },
        body: JSON.stringify({ orderReference, operationReference: operation.current }),
      });
      let answer: unknown;
      if (response.status === 403 || response.ok)
        answer = await response
          .json()
          .then((body: unknown) =>
            body !== null && typeof body === "object"
              ? response.ok
                ? (body as { status?: unknown }).status
                : (body as { error?: unknown }).error
              : undefined,
          )
          .catch(() => undefined);
      next = pickupContactRemovalOutcome(response.status, answer);
    } catch {
      next = "Unknown";
    }
    // An unknown answer retries the same operation, so it is never removed twice.
    if (next !== "Unknown") operation.current = null;
    setRemoval(next);
    // The order detail is read again so the phone is not shown from an earlier read.
    if (next === "Removed" || next === "AlreadyRemoved" || next === "NothingToRemove")
      onRemoved?.();
  };
  if (removal === "Removed" || removal === "AlreadyRemoved" || removal === "NothingToRemove")
    return (
      <section className="order-pickup-contact" aria-label={t("Pickup customer")}>
        <p role="status">
          {removal === "Removed"
            ? t("Contact removed at the guest's request. The order and payment are not changed.")
            : removal === "AlreadyRemoved"
              ? t("This contact was already removed. The order and payment are not changed.")
              : t("This guest gave no contact on this order, so there was nothing to remove.")}
        </p>
      </section>
    );
  return (
    <section className="order-pickup-contact" aria-label={t("Pickup customer")}>
      {contact.status === "Available" ? (
        <p>
          <span>{t("Pickup for {name}", { name: contact.name })}</span>
          {" · "}
          {contact.channel === "Phone" ? (
            <a href={`tel:${contact.value}`}>
              {t("Call {value}", { value: formatContactPhone(contact.value) })}
            </a>
          ) : (
            <a href={`mailto:${contact.value}`}>{t("Email {value}", { value: contact.value })}</a>
          )}
        </p>
      ) : contact.status === "Removed" ? (
        <p>{pickupContactRemovedText(contact, timeZone)}</p>
      ) : (
        <p>{t("No contact was given. Call out the order number at the counter.")}</p>
      )}
      {contact.status === "Available" && orderReference !== undefined && csrf !== undefined ? (
        removal === "Idle" ? (
          <button type="button" onClick={() => setRemoval("Confirming")}>
            {t("Remove contact")}
          </button>
        ) : (
          <div className="order-pickup-contact__remove" role="group">
            {removal === "Confirming" || removal === "Pending" ? (
              <p>
                {t(
                  "Remove {name}'s phone or email from this order? Do this only when the guest asks. The order and payment are not changed.",
                  { name: contact.name },
                )}
              </p>
            ) : (
              <p role="status">
                {removalRefusalText[removal]?.() ??
                  t("Not sure the contact was removed. Remove again; it is only removed once.")}
              </p>
            )}
            {removalRefusalText[removal] !== undefined ? null : (
              <button type="button" disabled={removal === "Pending"} onClick={() => void remove()}>
                {removal === "Unknown" ? t("Remove again") : t("Remove")}
              </button>
            )}
            <button type="button" onClick={() => setRemoval("Idle")}>
              {removalRefusalText[removal] !== undefined ? t("Close") : t("Keep")}
            </button>
          </div>
        )
      ) : null}
    </section>
  );
}

/** Reads an Order's lines when its queue entry is opened. */
function QueuedOrderLines({
  orderReference,
  client,
  refundCheck,
  revision = 0,
  onDetail,
  roundHead,
  roundAction,
  timeZone,
  today = null,
  batches,
  roundNumber,
}: {
  /** b40 review: the number staff see for a round (on a merged table, the whole bill's). */
  readonly roundNumber?: ((batch: QueuedOrder["batches"][number]) => number) | undefined;
  /**
   * b22: what staff can do to a round's dishes (take them off the bill), under its dishes; with the
   * order's detail once read (undefined while it isn't: the action then links to the order's page).
   */
  readonly roundAction?:
    | ((
        batch: QueuedOrder["batches"][number],
        detail?: CurrentOrderDetail,
        /** The lines are still being read (not failed): the action waits for them in place. */
        loading?: boolean,
      ) => React.ReactNode)
    | undefined;
  /** The list's rounds: while the items are read (or can't be), each round still shows its head. */
  readonly batches?: readonly QueuedOrder["batches"][number][] | undefined;
  readonly today?: string | null;
  /** Orders v3: a table's order is listed round by round, each round with its panel head. */
  readonly roundHead?: ((batch: QueuedOrder["batches"][number]) => React.ReactNode) | undefined;
  readonly timeZone?: string | undefined;
  readonly orderReference: string;
  readonly client: ReturnType<typeof createCurrentOrderQueueClient>;
  readonly refundCheck?: ItemRefundCheckContext | undefined;
  /** WP-2423: changes when the page refreshed after an action; the lines are reread in place. */
  readonly revision?: number;
  /** WP-2423: the detail just read, so the order's header can show Payment's refund totals. */
  readonly onDetail?: ((detail: CurrentOrderDetail) => void) | undefined;
}) {
  const [state, setState] = useState<
    { kind: "Loading" | "Unavailable" } | { kind: "Ready"; detail: CurrentOrderDetail }
  >({ kind: "Loading" });
  const reported = useRef(onDetail);
  reported.current = onDetail;
  const refundReasons = useContext(TableRefundReasonsContext);
  const phoneStopped = useContext(PhonePaymentStoppedContext).stopped;
  const phones = useRoundPhones(
    refundCheck?.csrf ?? null,
    state.kind === "Ready" ? state.detail.order.diningSessionReference : null,
  );
  useEffect(() => {
    const controller = new AbortController();
    void client
      .loadDetail(orderReference, controller.signal)
      .then((detail) => {
        if (controller.signal.aborted) return;
        setState({ kind: "Ready", detail });
        reported.current?.(detail);
      })
      .catch(() => {
        // A failed reread after an action keeps the lines already shown.
        if (!controller.signal.aborted)
          setState((previous) => (previous.kind === "Ready" ? previous : { kind: "Unavailable" }));
      });
    return () => controller.abort();
  }, [orderReference, client, revision]);
  return state.kind === "Ready" ? (
    <>
      <PickupContactPanel contact={state.detail.pickupContact} />
      <MoneyTakenBackNote entries={state.detail.moneyTakenBack} />
      <PaperSlipDifferenceNote entries={state.detail.paperSlipDifferences} />
      <LiveOnlineRefundNote
        order={state.detail.order}
        position={state.detail.paymentPosition}
        fetcher={refundCheck?.fetcher}
      />
      {/* Batch 76 (b70 live): the side panel offers Undo too, as the order's full page does. */}
      <CompRecordsNote
        detail={state.detail}
        timeZone={timeZone}
        undo={
          refundCheck === undefined
            ? undefined
            : {
                csrf: refundCheck.csrf,
                fetcher: refundCheck.fetcher,
                onSettled: refundCheck.onChecked,
              }
        }
      />
      <CurrentOrderLines
        lines={state.detail.lines}
        refundCheck={refundCheck}
        cancelledBatches={storeCancelledBatches(state.detail.view)}
        refusedBatches={storeRefusedBatches(state.detail.view)}
        unpaidCancelledBatches={unpaidCancelledBatches(state.detail.view)}
        failedPaymentBatches={failedPaymentBatches(state.detail.view)}
        phoneStoppedBatches={phoneStoppedBatches(state.detail.view)}
        removedItems={removedUnpaidItems(state.detail.view)}
        soldOutItems={soldOutRemovedItems(state.detail.view)}
        removedFromBillMinor={state.detail.order.tableBill?.removedMinor}
        waitingBatches={waitingForStaffBatches(state.detail.view)}
        refundRows={orderRefundRows(
          state.detail.order,
          state.detail.lines,
          state.detail.paymentPosition,
          state.detail.record,
          (at) => orderWhen(at, timeZone, today),
          refundReasons,
        )}
        billRounding={orderBill(state.detail.order)}
        tableTaken={orderTableTaken(state.detail.order)}
        counterCashRoundingMinor={orderCounterCashRoundingMinor(state.detail.order)}
        rounds={
          state.detail.order.orderType === "DineIn"
            ? {
                batches: state.detail.order.batches,
                head: roundHead,
                timeZone,
                today,
                phones,
                number: (batch) => billRoundNumber(state.detail.order, batch),
                action:
                  roundAction === undefined
                    ? undefined
                    : (batch) => roundAction(batch, state.detail),
              }
            : undefined
        }
      />
    </>
  ) : (
    <>
      {roundHead !== undefined && batches !== undefined ? (
        <RoundPaymentWaitContext.Provider value={roundPaymentWaits(batches, phoneStopped)}>
          {/* A round's acceptance or payment step never waits for its items to be read. */}
          {[...batches]
            .sort((a, b) => a.sequence - b.sequence)
            .map((batch) => (
              <section
                key={batch.orderBatchReference}
                className="order-round order-round--lines"
                aria-label={t("Round {sequence}", {
                  sequence: roundNumber?.(batch) ?? batch.sequence,
                })}
              >
                <header className="order-round__head">
                  <h3>
                    {t("Round {sequence}", { sequence: roundNumber?.(batch) ?? batch.sequence })}
                  </h3>
                </header>
                {roundHead(batch)}
                <DiningRoundProgressItems sequence={batch.sequence} />
                {roundAction?.(batch, undefined, state.kind === "Loading")}
              </section>
            ))}
        </RoundPaymentWaitContext.Provider>
      ) : null}
      <p className="order-lines-state" role="status">
        {state.kind === "Loading"
          ? t("Reading items…")
          : t("Items could not be read. Open the order to retry.")}
      </p>
    </>
  );
}

/** WP-2423 Q1: the page re-reads current orders this often while it is open. */
export const ORDER_REFRESH_MS = 10_000;
/** WP-2423 (reads-under-burst): how often Orders asks whether anything changed (a light read). */
export const ORDER_CHANGES_MS = 3_000;
/**
 * WP-2423 Q1: how close a paid pickup is to the end of its acceptance window (30 minutes after
 * payment; Payment refunds it afterwards). Warning from 10 minutes left, urgent from 5.
 */
export function acceptanceWindow(acceptBy: string | null, now: number) {
  if (acceptBy === null) return null;
  const left = Date.parse(acceptBy) - now;
  const minutes = Math.max(0, Math.ceil(left / 60_000));
  return {
    minutes,
    tier: (left <= 0 ? "lapsed" : minutes <= 5 ? "urgent" : minutes <= 10 ? "warning" : "ok") as
      "ok" | "warning" | "urgent" | "lapsed",
  };
}
/** WP-2423 Q1: batches staff can accept now, keyed by batch reference. */
/**
 * merchant-outage-recovery M43: when an order's waiting rounds started waiting (the earliest of
 * them), for the oldest-first order of the orders still to accept. A table's later round counts
 * from when it was sent, not from when the table opened.
 */
export function awaitingSince(order: CurrentOrderQueue["items"][number]): string {
  const starts = order.batches
    .filter((batch) => batch.canRequestAcceptance)
    .map((batch) => batch.awaitingAcceptanceSince ?? batch.submittedAt ?? order.submittedAt);
  return starts.length === 0 ? order.submittedAt : starts.reduce((a, b) => (b < a ? b : a));
}
/** The Store's current business day for Orders (null outside a Store workspace or until read). */
function useOrdersBusinessDay(): OrdersBusinessDay | null {
  const day = useStoreBusinessDay();
  const businessDate = day?.businessDate ?? null;
  const startsAt = day?.startsAt ?? null;
  return useMemo(
    () => (businessDate === null || startsAt === null ? null : { businessDate, startsAt }),
    [businessDate, startsAt],
  );
}
/**
 * merchant-outage-recovery M43: within each day group of the list (the server's order), the orders
 * still waiting for acceptance come first, the one waiting longest on top, so a new order lands at
 * the end of that group instead of pushing the others down. The rest keep the server's order.
 *
 * Batch 55 (v15 batch 54 live, 46 earlier-day pickups still open): the earlier days' unfinished
 * orders follow the day groups instead of leading the list, so today's orders, and a New order to
 * accept at their top, are on the first screen at every width. They stay listed, as one group under
 * their own heading, and "Needs attention" above the list still names them.
 */
export function awaitingFirst<T extends CurrentOrderQueue["items"][number]>(
  items: readonly T[],
  day: OrdersBusinessDay | null = null,
): readonly T[] {
  const unfinished = (order: T) => earlierDayUnfinished(order, day);
  const group = (order: T) => (unfinished(order) ? "held" : (order.listedBusinessDate ?? ""));
  const result: T[] = [];
  let run: T[] = [];
  const flush = () => {
    const waiting = run
      .filter(isAwaitingAcceptance)
      .map((order, index) => ({ order, index, since: awaitingSince(order) }))
      .sort((a, b) => (a.since < b.since ? -1 : a.since > b.since ? 1 : a.index - b.index))
      .map((entry) => entry.order);
    result.push(...waiting, ...run.filter((order) => !isAwaitingAcceptance(order)));
    run = [];
  };
  for (const order of [
    ...items.filter((order) => !unfinished(order)),
    ...items.filter(unfinished),
  ]) {
    if (run.length > 0 && group(run[0] as T) !== group(order)) flush();
    run.push(order);
  }
  flush();
  return result;
}
export function awaitingBatchReferences(view: CurrentOrderQueue): ReadonlySet<string> {
  return new Set(
    view.items.flatMap((order) =>
      order.batches
        .filter((batch) => batch.canRequestAcceptance)
        .map((batch) => batch.orderBatchReference),
    ),
  );
}
function AcceptanceDeadline({
  order,
  now,
}: {
  readonly order: CurrentOrderQueue["items"][number];
  readonly now: number;
}) {
  // WP-2423 Q9-G1: paid while the Store was offline; held for a manager's decision.
  if (order.acceptanceHold !== null)
    return (
      <span className="order-accept-by" data-tier={acceptanceHoldTier(order.acceptanceHold, now)}>
        {acceptanceHoldText(order.acceptanceHold, now)}
      </span>
    );
  const window = isAwaitingAcceptance(order) ? acceptanceWindow(order.acceptBy, now) : null;
  return window === null ? null : (
    <span className="order-accept-by" data-tier={window.tier}>
      {window.tier === "lapsed"
        ? t("Acceptance window ended · refund pending")
        : t("Accept within {minutes} min", { minutes: window.minutes })}
    </span>
  );
}

const unfulfillableText = {
  CapacityExpired: t("Not accepted before its preparation slot expired."),
  SubmissionCancelled: t("The submission was cancelled after payment."),
  OrderNoLongerFulfillable: t("The order could no longer be fulfilled after payment."),
} as const;

/**
 * Figma v1 (2026-10-25): whether this round's only action is the plain "Accept" (no outage hold,
 * nothing to charge, refund or cancel first). On the list that button sits in the order's row.
 */
export function acceptsInRow(
  order: CurrentOrderQueue["items"][number],
  batch: CurrentOrderQueue["items"][number]["batches"][number],
  now: number,
): boolean {
  return (
    batch.canRequestAcceptance &&
    !(
      order.acceptanceHold !== null &&
      order.acceptanceHold.orderBatchReference === batch.orderBatchReference
    ) &&
    !(
      order.heldStock !== null &&
      order.heldStock.state === "Ended" &&
      !order.heldStock.productionStarted &&
      order.heldStock.orderBatchReference === batch.orderBatchReference
    ) &&
    !(
      batch.sequence === 1 &&
      order.canRecordCardMachinePayment &&
      counterAwaitingCardMachine(order, now)
    ) &&
    !(
      order.canRecordCardMachinePayment &&
      batch.staffRound != null &&
      batch.staffRound.paidOnCardMachine === null &&
      batch.acceptanceStatus === "NotAccepted" &&
      batch.paymentDue !== null &&
      batch.paymentDue.status === "Awaiting" &&
      (batch.paymentDue.cancelsAt === null || Date.parse(batch.paymentDue.cancelsAt) > now)
    ) &&
    !(
      (batch.staffCancellation?.refundMethod === "CardMachine" &&
        batch.staffCancellation.refundStatus === "Pending") ||
      (batch.sequence === 1 && cardMachineOwed(order) !== null)
    )
    // Live v15 2026-11-10: a manager's or owner's "Refuse and refund" is a choice beside Accept,
    // never a step before it (every paid order waiting is refusable), so it stays in the order's
    // panel and does not take Accept or Accept all off the list.
  );
}
/** Orders v2 (Owner 2026-10-26): an order's status words, the same in its row and its panel. */
function OrderPhase({
  order,
  now,
  inPanel = false,
}: {
  readonly order: QueuedOrder;
  readonly now?: number | undefined;
  /** The open order's own status, apart from its row's. */
  readonly inPanel?: boolean;
}) {
  return (
    <span
      className={inPanel ? "order-panel__phase" : "order-workbench-phase"}
      data-tone={orderStatusTone(order, now)}
      data-phase={
        order.awaitingPayment
          ? "AwaitingPayment"
          : order.pickupNotCollected
            ? "NotCollected"
            : order.unfulfillable !== null
              ? "Expired"
              : (order.currentPhase ?? "Unavailable")
      }
    >
      {order.awaitingPayment
        ? order.counter !== null
          ? // DEC-PAPER-SEND-IDEMPOTENT (v15 batch-9): a paper order was paid during the outage;
            // only its record is missing, so it never reads as one to charge.
            order.counter.recordedAfterOutage
            ? t("Paid on paper · payment not recorded")
            : t("Awaiting payment at the counter")
          : t("Awaiting payment")
        : order.pickupNotCollected
          ? t("Not collected")
          : reenteredAs(order) !== null
            ? t("Paid on paper · entered again")
            : order.unfulfillable !== null
              ? cardMachineOwed(order) !== null
                ? order.counter?.paidOnCardMachine?.cash != null
                  ? t("Expired · give back cash")
                  : t("Expired · refund on card machine")
                : t("Expired · refunded")
              : orderPhaseLabel(order)}
    </span>
  );
}

/**
 * Orders v2: what the row says under its status — deadlines, holds and closures, each one short
 * line. Payment and round counts live in the panel; routine payments are not repeated.
 */
function OrderStatusNotes({
  order,
  now,
  timeZone,
  position,
}: {
  readonly order: QueuedOrder;
  readonly now?: number | undefined;
  readonly timeZone?: string | undefined;
  readonly position?: CurrentOrderDetail["paymentPosition"] | undefined;
}) {
  const day = useOrdersBusinessDay();
  const phoneStopped = useContext(PhonePaymentStoppedContext).stopped;
  return (
    <>
      {now === undefined ? null : <AcceptanceDeadline order={order} now={now} />}
      {/* WP-2423 (v15 751dd768): warn before a sent counter order is released unpaid. */}
      {counterAwaitingCardMachine(order, now ?? Date.now()) && order.counter?.payBy ? (
        <span className="order-accept-by" data-tier={counterPayByTier(order.counter.payBy, now)}>
          {counterPayByText(order.counter.payBy, timeZone, now, order.counter.recordedAfterOutage)}
        </span>
      ) : null}
      {order.soldOutNow !== undefined ? (
        // WP-2423 (M23): a dish in it sold out or came off the menu since it was ordered.
        <span className="order-counter-outage" data-tier="warning">
          {orderSoldOutNowText(order.soldOutNow)}
        </span>
      ) : null}
      {order.heldStock !== null ? (
        <span className="order-held-stock-tag">
          {order.heldStock.state === "Open"
            ? t("Still holds its ingredients")
            : t("Finished · ingredients still set aside")}
        </span>
      ) : order.earlierOpenPickup ? (
        <span className="order-held-stock-tag">{t("From an earlier day · not finished")}</span>
      ) : earlierDayWaiting(order, day) ? (
        <span className="order-held-stock-tag">
          {t("From an earlier day · waiting to be accepted")}
        </span>
      ) : null}
      {order.counter?.recordedAfterOutage ? (
        <span className="order-counter-outage" data-tier="warning">
          {t("Recorded after outage")}
        </span>
      ) : null}
      {order.orderType === "Pickup" && order.batches[0]?.staffCancellation ? (
        <span className="order-staff-cancelled">
          {staffCancellationSummary(order, order.batches[0], refundStillPending(position))}
        </span>
      ) : null}
      {cancelledUnpaid(order) ? (
        <span className="order-staff-cancelled">
          {/* WP-2423 M127: staff cancelled it before payment, and why (recorded with their name). */}
          {order.counter?.cancelledBeforePayment?.reenteredOrderNumber
            ? // DEC-PAPER-ORDER-NEVER-RELEASED: paid on paper, never "cancelled before payment":
              // the books carry its sale as the new order named here.
              t("Closed by staff · entered again as order {orderNumber}, which carries its sale", {
                orderNumber: order.counter.cancelledBeforePayment.reenteredOrderNumber,
              })
            : order.counter?.cancelledBeforePayment
              ? t("Cancelled before payment by staff · {reason}", {
                  reason: counterCancelReasonText(order.counter.cancelledBeforePayment.reasonCode),
                })
              : t("Cancelled before payment")}
        </span>
      ) : null}
      {order.batches.map((batch) =>
        batch.waitingForStaff !== null ? (
          <span key={batch.orderBatchReference} className="order-accept-by" data-tier="warning">
            {order.batches.length > 1 || order.tableBill?.billRoundNumbers !== undefined
              ? t("Round {sequence}: ", { sequence: billRoundNumber(order, batch) })
              : ""}
            {t("Waiting for your OK · not on the bill")}
          </span>
        ) : batch.paymentDue === null ? null : (
          <span
            key={batch.orderBatchReference}
            className="order-accept-by"
            data-tier={paymentDueTier(batch.paymentDue, now)}
          >
            {order.batches.length > 1 || order.tableBill?.billRoundNumbers !== undefined
              ? t("Round {sequence}: ", { sequence: billRoundNumber(order, batch) })
              : ""}
            {paymentDueText(
              batch.paymentDue,
              timeZone,
              now,
              batch.staffRound !== null,
              phoneStopped.has(batch.orderBatchReference) ||
                batch.paymentDue.phonePaymentStopped === true,
            )}
          </span>
        ),
      )}
    </>
  );
}

/**
 * b62 (v15 b61 live, order 73): on the Orders detail of a table merged into another, where its
 * rounds are billed and whether that bill was paid.
 */
export function mergedIntoText(into: {
  readonly tableLabel: string | null;
  readonly paid: boolean;
}): string {
  if (into.tableLabel === null)
    return into.paid
      ? t("Merged into another table. Its rounds are on that table's bill and were paid there.")
      : t("Merged into another table. Its rounds are on that table's bill and are paid there.");
  return into.paid
    ? t("Merged into {table}. Its rounds are on that table's bill and were paid there.", {
        table: into.tableLabel,
      })
    : t("Merged into {table}. Its rounds are on that table's bill and are paid there.", {
        table: into.tableLabel,
      });
}

/**
 * b64 (v15 b62 live, S62 E): a paid table bill that went back in full says so at every width, as a
 * merged table's note does: the $0.00 beside it depends on it.
 */
export function orderRowNoteShownEverywhere(order: QueuedOrder): boolean {
  const paid = order.tableBill?.paid ?? null;
  // Batch 65: all of it going back (some still on its way) says its next step at every width too.
  // Batch 67 (v15 b65 live): so does part of it going back ("Part refunded at the table · guest's
  // phone"), on phones and beside an open order, wherever the fully refunded note shows.
  return paid !== null && (tablePaidFullyRefunded(paid) || tablePaidRefundState(paid) !== "None");
}

/**
 * Orders v2: the words under a row's amount, only when they say something the amount does not —
 * not paid, taken on the card machine, refunded. A plain online payment says nothing.
 */
export function orderAmountNote(
  order: QueuedOrder,
  position?: CurrentOrderDetail["paymentPosition"],
): string | null {
  // WP-2423 (2026-11-03): an amount already refunded is said on its own line, so only a refund
  // still in progress is left for these words.
  const said = orderAmountRefunded(order, position) > 0n;
  // DEC-DINE-IN-PAY-LATER: a pay-later table's dishes are on its bill until it pays once.
  if (order.tableBill !== null) {
    const paid = order.tableBill.paid;
    if (order.tableBill.writtenOffMinor !== undefined)
      return t("Guests left without paying · {amount} written off", {
        amount: orderMoney({ amountMinor: order.tableBill.writtenOffMinor, currencyCode: "CAD" }),
      });
    // v15 M176: merged into another table: said where its dishes are and whether that was paid;
    // money taken on this Order before the merge still shows as its own amount.
    const into = order.tableBill.mergedInto;
    if (into !== undefined) {
      const there =
        into.tableLabel === null
          ? into.paid
            ? t("Merged into another table · paid there")
            : t("Merged into another table · on that bill")
          : into.paid
            ? t("Merged into {table} · paid there", { table: into.tableLabel })
            : t("Merged into {table} · on that bill", { table: into.tableLabel });
      const taken = orderAmountTaken(order);
      return taken === null
        ? there
        : t("Paid {amount} here", { amount: orderMoney(taken) }) + " · " + there;
    }
    // b61 (v15 b60 live): what went back and what is on its way are their own lines under the
    // amount (orderRowRefundLines), shown at every width; these words only say how it is paid.
    if (paid === null) return t("On the table's bill");
    // b64 (v15 b62 live, S62 E): all of it went back. Never "Paid at the table" beside $0.00; while
    // the table is still open, its next step, as the Tables row says it.
    if (tablePaidFullyRefunded(paid))
      return order.tableBill.checkingOut === true
        ? t("Fully refunded · close when the guests leave")
        : t("Fully refunded at the table");
    // Batch 65 (v15 b64 live, S64 B): part of it went back, or all of it is on its way back: never
    // "Paid at the table" (已在桌上付清) beside "$5.00 refunded". How it was paid stays said.
    const refund = tablePaidRefundState(paid);
    if (refund === "AllOnItsWay")
      return order.tableBill.checkingOut === true
        ? t("Being refunded · close when the guests leave")
        : t("Being refunded at the table");
    if (refund === "Part")
      return paid.method === "Cash"
        ? t("Part refunded at the table · cash")
        : paid.method === "Online"
          ? t("Part refunded at the table · guest's phone")
          : paid.method === "Split"
            ? t("Part refunded at the table · split bill")
            : t("Part refunded at the table · card machine");
    return paid.method === "Cash"
      ? t("Paid at the table · cash")
      : paid.method === "Online"
        ? t("Paid at the table · guest's phone")
        : paid.method === "Split"
          ? t("Paid at the table · split bill")
          : t("Paid at the table · card machine");
  }
  // v15 b12 (DEC-PAPER-ORDER-NEVER-RELEASED): paid on paper and entered again: its money is on the
  // new order, never read as an unpaid sale or "No payment recorded".
  const reentered = reenteredAs(order);
  if (reentered !== null && orderAmountTaken(order) === null)
    return t("Paid on paper · its sale is on order {orderNumber}", { orderNumber: reentered });
  // Only an order known to be waiting for its payment says "Not paid"; no payment on the list is
  // otherwise just not known here.
  if (orderAmountTaken(order) === null)
    return order.awaitingPayment || counterAwaitingCardMachine(order, Date.now())
      ? order.counter?.recordedAfterOutage
        ? t("Payment not recorded")
        : t("Not paid")
      : null;
  const online = onlinePaymentText(order, position);
  const plain = order.paidOnline === null ? "" : t("Paid online ") + orderMoney(order.paidOnline);
  const refund =
    online === null || online === plain
      ? null
      : said && (position == null || position.refundPendingMinor === "0")
        ? null
        : online.slice(plain.length).replace(/^ · /u, "");
  // WP-2423 M52: a counter order paid in cash says so (staff then give back cash, not a card
  // refund). Batch 72: a table whose rounds staff took at the table names each way they were paid.
  const machine =
    (order.counter?.paidOnCardMachine != null && order.counter.paidOnCardMachine.cash == null) ||
    order.batches.some(
      (batch) =>
        batch.staffRound?.paidOnCardMachine != null ||
        batch.paidWithStaff?.method === "CardMachine",
    );
  const cash =
    order.counter?.paidOnCardMachine?.cash != null ||
    order.batches.some((batch) => batch.paidWithStaff?.method === "Cash");
  // Batch 76 (b72 live, order 5): with another way, a phone payment is named too, so the note
  // lists every way the order was paid; a row paid only online still has no note.
  const phone = order.paidOnline !== null && BigInt(order.paidOnline.amountMinor) > 0n;
  const parts = [
    phone && (machine || cash) ? t("Online") : null,
    machine ? t("Card machine") : null,
    cash ? t("Cash") : null,
    refund,
  ].filter((part) => part !== null);
  return parts.length === 0 ? null : parts.join(" · ");
}

/** Orders v2: how many rounds a table's order has, in its row ("2 rounds"); null for one. */
/** Orders v2 (Owner 2026-10-26): "10/24 · 1" for an order not of today's business day. */
export function orderLabel(
  order: Pick<QueuedOrder, "orderNumber" | "businessDate">,
  today: string | null,
): string {
  if (order.businessDate === null || today === null || order.businessDate === today)
    return order.orderNumber;
  const [, month, day] = order.businessDate.split("-");
  return t("{month}/{day} · {orderNumber}", {
    month: String(Number(month)),
    day: String(Number(day)),
    orderNumber: order.orderNumber,
  });
}

/** Orders v2: what the order is — "1× Latte (Small), 2× Mocha +1 more" (null when not read). */
export function orderItemsText(summary: QueuedOrder["summary"]): string | null {
  if (summary === null) return null;
  const shown = summary.items.slice(0, 2).map((item) =>
    t("{quantity}× {name}", {
      quantity: item.quantity,
      name:
        item.option === null
          ? item.name
          : t("{name} ({option})", { name: item.name, option: item.option }),
    }),
  );
  const more = summary.lineCount - shown.length;
  return shown.join(t(", ")) + (more > 0 ? t(" +{count} more", { count: more }) : "");
}

/** Orders v2: who the order is for — the pickup name, the table, else how it came in. */
export function orderWho(order: QueuedOrder): string {
  if (order.summary?.pickupName) return order.summary.pickupName;
  if (order.summary?.tableLabel)
    return t("Table {label}", { label: saidTable(order.summary.tableLabel) });
  return orderChannelLabel(orderChannel(order));
}

/**
 * Orders v3: a pickup staff can hand over now — ready (Ordering or the kitchen says so), paid or
 * recorded, not closed. Its next step is the handoff on Pickup, where the guest's code is checked.
 */
export function handoverReady(order: QueuedOrder, now: number): boolean {
  return (
    order.orderType === "Pickup" &&
    // Only once it is ready: before that the kitchen is still making it.
    (order.currentPhase === "Ready" ||
      (order.currentPhase === "Accepted" && order.kitchenPhase === "Ready")) &&
    order.unfulfillable === null &&
    !order.pickupNotCollected &&
    !order.awaitingPayment &&
    order.acceptanceHold === null &&
    !counterAwaitingCardMachine(order, now)
  );
}

/** Orders v2: the handoff on Pickup, with this order already searched. */
export function HandoverLink({
  order,
  className,
}: {
  readonly order: QueuedOrder;
  readonly className?: string;
}) {
  return (
    <Link
      className={className}
      to={`/operations/pickup?order=${encodeURIComponent(order.orderNumber)}`}
    >
      {t("Hand over to guest")}
    </Link>
  );
}

function roundCount(order: QueuedOrder): string | null {
  return order.orderType === "DineIn" && order.batches.length > 1
    ? t("{count} rounds", { count: order.batches.length })
    : null;
}

/** Orders v2: everything one order says and offers — the side panel, or the order page itself. */
/** The fixed names staff screens use for a person without a recorded name, in the UI language. */
export function personLabel(name: string): string {
  switch (name) {
    case "You":
      return t("You");
    case "Store owner":
      return t("Store owner");
    case "Brand owner":
      return t("Brand owner");
    case "Store manager":
      return t("Store manager");
    case "Area manager":
      return t("Area manager");
    case "Staff member":
      return t("Staff member");
    default:
      return name;
  }
}

const recordMoney = (amountMinor: string) => orderMoney({ amountMinor, currencyCode: "CAD" });
const recordMethod = (method: "CardMachine" | "Cash" | "Online") =>
  method === "CardMachine" ? t("Card machine") : method === "Cash" ? t("Cash") : t("Online");

/**
 * WP-2423 M61: the order record's "who did what" rows — accepted (per round at a table), handed
 * over, each payment, cancellations, refunds with who approved, a write-off. Names only.
 */
export function orderRecordRows(
  record: NonNullable<CurrentOrderDetail["record"]>,
  orderType: QueuedOrder["orderType"],
  timeZone: string | undefined,
  today: string | null,
  /** v15 batch 7: a table that pays at the end; its rounds go to the kitchen unpaid when sent. */
  payLater = false,
  /**
   * v15 b12 (DEC-PAPER-ORDER-NEVER-RELEASED): a paper order paid during the outage and entered
   * again as this order number. Its closing is never recorded as "Cancelled": the guest paid and the
   * sale is on the new order.
   */
  reenteredAsOrder: string | null = null,
  /**
   * b41 (v15 b40 live): the number staff see for the order's own round N — on a table with tables
   * merged in, its number on the whole bill, as the round headings above say it.
   */
  roundNumber: (round: number) => number = (round) => round,
): readonly { readonly key: string; readonly label: string; readonly text: string }[] {
  // Batch 76 (b67 build, zh 390): a date and its time never part ("11月27日周" / "五 01:32").
  const when = (at: string) => unbrokenWhen(orderWhen(at, timeZone, today));
  const rows: { key: string; label: string; text: string }[] = [];
  const table = orderType !== "Pickup";
  for (const accepted of record.accepted)
    rows.push({
      key: "accepted-" + accepted.round,
      label: table
        ? t("Round {round} accepted", { round: roundNumber(accepted.round) })
        : t("Accepted"),
      text:
        accepted.by === null
          ? payLater && table
            ? t("Automatically, when sent (the table pays at the end) · {at}", {
                at: when(accepted.at),
              })
            : t("Automatically, when paid · {at}", { at: when(accepted.at) })
          : t("{name} · {at}", { name: personLabel(accepted.by), at: when(accepted.at) }),
    });
  for (const [index, handoff] of record.handedOver.entries())
    rows.push({
      key: "handed-" + index,
      label: t("Handed over"),
      text: t("{name} · {at}", { name: personLabel(handoff.name), at: when(handoff.at) }),
    });
  if (record.paidOnlineByGuest && !record.payments.some((payment) => payment.method === "Online"))
    rows.push({
      key: "paid-online",
      label: t("Payment taken"),
      text: t("Paid online by the guest"),
    });
  for (const [index, payment] of record.payments.entries()) {
    const label =
      payment.part !== null
        ? t("Part {part} paid", { part: payment.part })
        : payment.round !== null && table
          ? t("Round {round} paid", { round: roundNumber(payment.round) })
          : t("Payment taken");
    rows.push({
      key: "payment-" + index,
      label,
      text:
        payment.by === null
          ? t("Paid online by the guest · {at}", { at: when(payment.at) })
          : t("{method} · {name} · {at}", {
              method: recordMethod(payment.method),
              name: personLabel(payment.by),
              at: when(payment.at),
            }),
    });
  }
  for (const [index, cancellation] of record.cancellations.entries())
    rows.push({
      key: "cancelled-" + index,
      label:
        cancellation.what === "Items"
          ? t("Items cancelled")
          : cancellation.what === "Round"
            ? t("Round cancelled")
            : reenteredAsOrder !== null
              ? t("Closed · entered again as order {orderNumber}", {
                  orderNumber: reenteredAsOrder,
                })
              : t("Cancelled"),
      text: t("{name} · {at}", { name: personLabel(cancellation.by), at: when(cancellation.at) }),
    });
  for (const [index, refund] of record.refunds.entries()) {
    // v15 b15: a cash refund names the refund and the cash the drawer gave back for it, as the
    // payment pages do ("Refund $5.09 · Cash, $5.10 given back from the drawer").
    const method =
      refund.cashGivenBackMinor == null
        ? recordMethod(refund.method)
        : t("Cash, {amount} given back from the drawer", {
            amount: recordMoney(refund.cashGivenBackMinor),
          });
    rows.push({
      key: "refund-" + index,
      label: t("Refund {amount}", { amount: recordMoney(refund.amountMinor) }),
      text:
        refund.approvedBy === null || refund.approvedBy === refund.by
          ? t("{method} · {name} · {at}", {
              method,
              name: personLabel(refund.by),
              at: when(refund.at),
            })
          : t("{method} · asked by {name}, approved by {approver} · {at}", {
              method,
              name: personLabel(refund.by),
              approver: personLabel(refund.approvedBy),
              at: when(refund.at),
            }),
    });
  }
  if (record.writeOff !== null)
    rows.push({
      key: "write-off",
      label: t("Written off {amount}", { amount: recordMoney(record.writeOff.amountMinor) }),
      text:
        record.writeOff.approvedBy === record.writeOff.by
          ? t("{name} · {at}", {
              name: personLabel(record.writeOff.by),
              at: when(record.writeOff.at),
            })
          : t("Asked by {name}, approved by {approver} · {at}", {
              name: personLabel(record.writeOff.by),
              approver: personLabel(record.writeOff.approvedBy),
              at: when(record.writeOff.at),
            }),
    });
  return rows;
}

function OrderDetailBody({
  order,
  single,
  headingId,
  onClose,
  now,
  timeZone,
  today,
  position,
  refundedBatches,
  record = null,
  detail,
  action,
  pageLink,
}: {
  readonly order: QueuedOrder;
  readonly single: boolean;
  readonly pageLink?: ((order: QueuedOrder) => React.ReactNode) | undefined;
  readonly headingId: string;
  readonly onClose?: (() => void) | undefined;
  readonly now?: number | undefined;
  readonly timeZone?: string | undefined;
  readonly today: string | null;
  readonly position: CurrentOrderDetail["paymentPosition"] | undefined;
  /** WP-2423 live minor 11: this order's rounds with an item refunded from their own payment. */
  readonly refundedBatches?: ReadonlySet<string> | undefined;
  /** WP-2423 M61: who did what on this order (null while not read). */
  readonly record?: CurrentOrderDetail["record"];
  readonly detail?:
    | ((
        order: QueuedOrder,
        open: boolean,
        roundHead?: (batch: QueuedOrder["batches"][number]) => React.ReactNode,
      ) => React.ReactNode)
    | undefined;
  readonly action?:
    ((order: QueuedOrder, batch: QueuedOrder["batches"][number]) => React.ReactNode) | undefined;
}) {
  const phoneStopped = useContext(PhonePaymentStoppedContext).stopped;
  // Orders v3 (Owner 2026-10-26): what the panel says and offers for one round — its staff
  // entry, cancellation, payment or acceptance, then its step. A table's rounds carry it above
  // their items (see CurrentOrderLines), a pickup's one batch here.
  const roundHead = (batch: QueuedOrder["batches"][number]) => (
    <>
      {batch.staffRound !== null &&
      (batch.staffRound.paidOnCardMachine !== null || batch.staffRound.recordedAfterOutage) ? (
        <p className="order-staff-round" role="note">
          {batch.staffRound.paidOnCardMachine !== null
            ? t("Paid on card machine {value} · {takenAt}", {
                value: orderMoney({
                  amountMinor: batch.staffRound.paidOnCardMachine.amountMinor,
                  currencyCode: "CAD",
                }),
                takenAt: storeTime(batch.staffRound.paidOnCardMachine.takenAt, timeZone, true),
              })
            : ""}
          {batch.staffRound.paidOnCardMachine !== null && batch.staffRound.recordedAfterOutage
            ? " · "
            : ""}
          {batch.staffRound.recordedAfterOutage ? t("Recorded after outage") : ""}
        </p>
      ) : null}
      {batch.paidWithStaff != null ? (
        // Batch 72 (DEC-UNPAID-ROUND-STAFF-PAYMENT): a guest's round staff took at the table.
        <p className="order-staff-round" role="note">
          {batch.paidWithStaff.method === "Cash"
            ? t("Paid in cash at the table {value} · {takenAt}", {
                value: orderMoney({
                  amountMinor: batch.paidWithStaff.amountMinor,
                  currencyCode: "CAD",
                }),
                takenAt: storeTime(batch.paidWithStaff.takenAt, timeZone, true),
              })
            : t("Paid on card machine at the table {value} · {takenAt}", {
                value: orderMoney({
                  amountMinor: batch.paidWithStaff.amountMinor,
                  currencyCode: "CAD",
                }),
                takenAt: storeTime(batch.paidWithStaff.takenAt, timeZone, true),
              })}
        </p>
      ) : null}
      {batch.staffCancellation !== null ? (
        <p className="order-workbench-closed order-staff-cancellation" role="note">
          {staffCancellationSummary(order, batch, refundStillPending(position))}
          <span>
            {t("Reason: {value} ·", {
              value: staffCancellationReasonLabel[batch.staffCancellation.reasonCode],
            })}{" "}
            <time dateTime={batch.staffCancellation.cancelledAt}>
              {storeTime(batch.staffCancellation.cancelledAt, timeZone, true)}
            </time>
          </span>
          <span>
            {batch.staffCancellation.refundMethod === "CardMachine"
              ? order.counter?.paidOnCardMachine?.cash != null ||
                batch.paidWithStaff?.method === "Cash"
                ? // WP-2423 M52/M131: a counter order paid in cash is given back in cash.
                  batch.staffCancellation.refundStatus === "Refunded"
                  ? t("Cash given back in full, including any tip.")
                  : t("Give back {value} in cash, then record it here.", {
                      value: orderMoney({
                        amountMinor: batch.staffCancellation.refundAmountMinor ?? "0",
                        currencyCode: "CAD",
                      }),
                    })
                : batch.staffCancellation.refundStatus === "Refunded"
                  ? t("Refunded in full on the store's card machine, including any tip.")
                  : t("Refund {value} on the store's card machine, then record it here.", {
                      value: orderMoney({
                        amountMinor: batch.staffCancellation.refundAmountMinor ?? "0",
                        currencyCode: "CAD",
                      }),
                    })
              : batch.staffCancellation.refundAmountMinor !== null &&
                  batch.staffCancellation.refundAmountMinor !== "0"
                ? // 46940b76 L2: what is left of the payment (items refunded earlier are listed
                  // with the order's refunds).
                  t("{value} {value2}: everything left of the payment, including any tip left.", {
                    value:
                      batch.staffCancellation.refundStatus === "Refunded"
                        ? t("Refunded")
                        : t("Refunding"),
                    value2: orderMoney({
                      amountMinor: batch.staffCancellation.refundAmountMinor,
                      currencyCode: "CAD",
                    }),
                  })
                : batch.staffCancellation.refundStatus === "Refunded" &&
                    refundStillPending(position) > 0n
                  ? // WP-2423 M16: earlier refunds cover the payment but are not all back yet.
                    BigInt(position?.refundNotSentMinor ?? "0") > 0n
                    ? t(
                        "Cancelled. Earlier refunds cover the whole payment; {value} of them is not sent yet.",
                        {
                          value: orderMoney({
                            amountMinor: position?.refundNotSentMinor ?? "0",
                            currencyCode: "CAD",
                          }),
                        },
                      )
                    : t(
                        "Cancelled. Earlier refunds cover the whole payment; {value} of them is on its way.",
                        {
                          value: orderMoney({
                            amountMinor: position?.refundPendingMinor ?? "0",
                            currencyCode: "CAD",
                          }),
                        },
                      )
                  : batch.staffCancellation.refundStatus === "Refunded"
                    ? t("The payment, including any tip, was refunded in full.")
                    : refundedBatches?.has(batch.orderBatchReference) === true
                      ? // WP-2423 live minor 11: part of this round's own payment was refunded
                        // earlier (an item taken off), so what is refunded now is the rest; until
                        // Payment opens the refund its amount is not known here.
                        t("What is left of the payment, including any tip left, is being refunded.")
                      : t("The payment, including any tip, is being refunded in full.")}
          </span>
        </p>
      ) : batch.acceptanceStatus === "Cancelled" ? (
        // WP-2423: cancelled automatically because its payment failed (no store refund).
        <p className="order-workbench-closed" role="note">
          {t(
            "Round cancelled · not paid. It wasn't paid (cancelled when its payment time ended, or by a manager), so it never went to the kitchen and its items went back to stock. Nothing was charged for it in the system.{value}",
            {
              value:
                batch.staffRound !== null
                  ? t(
                      " If the card machine was charged for it, refund that payment on the machine.",
                    )
                  : "",
            },
          )}
        </p>
      ) : batch.waitingForStaff !== null ? (
        // WP-2423 item 8 ⑤: never "payment not confirmed" or "cancelled automatically".
        <p className="order-workbench-closed" role="note">
          <span className="order-accept-by" data-tier="warning">
            {t(
              "Waiting for your OK · send it to the kitchen or cancel it. It is never cancelled automatically.",
            )}
          </span>
        </p>
      ) : batch.paymentDue !== null ? (
        <p className="order-workbench-closed" role="note">
          <span className="order-accept-by" data-tier={paymentDueTier(batch.paymentDue, now)}>
            {paymentDueText(
              batch.paymentDue,
              timeZone,
              now,
              batch.staffRound !== null,
              phoneStopped.has(batch.orderBatchReference) ||
                batch.paymentDue.phonePaymentStopped === true,
            )}
          </span>
          {(phoneStopped.has(batch.orderBatchReference) ||
            batch.paymentDue.phonePaymentStopped === true) &&
          batch.staffRound === null &&
          order.canRecordCardMachinePayment
            ? stoppedPhoneRoundGuidance(batch.canCancelUnpaid)
            : batch.paymentDue.status === "Failed"
              ? order.canRecordCardMachinePayment &&
                batch.staffRound === null &&
                batch.paymentDue.cancelsAt !== null &&
                (now === undefined || Date.parse(batch.paymentDue.cancelsAt) > now)
                ? // Batch 72 (v15 b70 live): never "declined" unless the card was; a phone payment
                  // that ended may also have been stopped (by staff, to take it here).
                  t(
                    " Don't prepare it yet: the guest's phone payment didn't go through, and nothing was charged on it. Take it below on the card machine or in cash. Unpaid, it is cancelled automatically and nobody is charged.",
                  )
                : t(
                    " Don't prepare it; it will not be charged. If the guest still wants these items, they can order them again.",
                  )
              : batch.staffRound !== null
                ? t(
                    " Charge it on the card machine and record it below; the kitchen starts it once recorded. If it isn't recorded in time, it is cancelled and its items go back to stock.",
                  )
                : unpaidGuestRoundGuidance(
                    batch.canCancelUnpaid,
                    order.canRecordCardMachinePayment,
                  )}
        </p>
      ) : batch.kitchenRelease !== null ? (
        // WP-2423 M04: accepted and paid, on its way to the kitchen (or late).
        <KitchenReleaseNotice release={batch.kitchenRelease} now={now ?? Date.now()} />
      ) : batch.automaticRefundLate ? (
        <AutomaticRefundLateNotice late />
      ) : batch.awaitingAcceptanceSince !== null && now !== undefined ? (
        // WP-2423: a paid round waits for staff, never for a timer; say how long.
        <p role="note">
          <span
            className="order-accept-by"
            data-tier={paidRoundWait(batch.awaitingAcceptanceSince, now).tier}
          >
            {paidRoundWaitText(batch.awaitingAcceptanceSince, now, acceptanceCloseControl(batch))}
          </span>
        </p>
      ) : order.orderType === "Pickup" || batch.acceptanceStatus === "Accepted" ? null : (
        // Orders v3: only a round still to accept says so; an accepted round needs no line.
        <p className="order-round__acceptance">
          {t("Acceptance: {value}", { value: t("Not accepted") })}
        </p>
      )}
      {/* DEC-PAID-ORDER-AUTO-ACCEPT: quiet facts, no alarm per order. */}
      {batch.acceptedAutomaticallyAt !== null ? (
        <p role="note" className="order-round__acceptance">
          {batch.kept
            ? t("Accepted automatically · being made by hand")
            : !batch.reachedKitchen && batch.canCantMake
              ? t("Accepted automatically · it did not reach the kitchen screen")
              : batch.canCantMake && now !== undefined
                ? t("Accepted automatically · sent {minutes} min ago", {
                    minutes: Math.max(
                      0,
                      Math.floor((now - Date.parse(batch.acceptedAutomaticallyAt)) / 60_000),
                    ),
                  })
                : t("Accepted automatically")}
        </p>
      ) : batch.notSentAutomatically !== null ? (
        <p role="note" className="order-round__acceptance">
          {notSentReasonText(
            batch.notSentAutomatically.reason,
            batch.notSentAutomatically.itemCount,
          )}
        </p>
      ) : null}
      {/* A pickup's one step is the panel's next step (below); a table's stays per round. */}
      {order.orderType === "Pickup" ? null : action?.(order, batch)}
    </>
  );
  const payment = [
    order.paidOnline === null ? null : onlinePaymentText(order, position),
    order.counter?.paidOnCardMachine
      ? cardMachinePaymentText(
          BigInt(order.counter.paidOnCardMachine.amountMinor),
          BigInt(order.counter.paidOnCardMachine.refundedMinor),
          0n,
          order.counter.paidOnCardMachine.cash,
        )
      : null,
    cardMachineRoundsText(order),
    cardMachineRoundsText(order, true),
  ].filter((text) => text !== null);
  return (
    <div className="order-workbench-detail">
      {single ? null : (
        <header className="order-panel__head">
          <div>
            <h2 id={headingId} tabIndex={-1}>
              {t("Order {orderNumber}", { orderNumber: orderLabel(order, today) })}
            </h2>
            <p className="order-panel__meta">
              {[
                orderWho(order) === orderChannelLabel(orderChannel(order)) ? null : orderWho(order),
                orderTypeLabel[order.orderType],
                orderChannelLabel(orderChannel(order)),
              ]
                .filter((part) => part !== null)
                .join(" · ")}{" "}
              ·{" "}
              <time dateTime={order.submittedAt}>
                {orderWhen(order.submittedAt, timeZone, today)}
              </time>
            </p>
            {pageLink?.(order)}
          </div>
          <button type="button" className="order-panel__close" onClick={onClose}>
            <span aria-hidden="true">×</span>
            <span className="visually-hidden">{t("Close details")}</span>
          </button>
        </header>
      )}
      <div className="order-panel__status">
        <OrderPhase order={order} now={now} inPanel={!single} />
        <OrderStatusNotes order={order} now={now} timeZone={timeZone} position={position} />
      </div>
      {order.heldStock === null ? null : (
        <p className="order-panel__hint">
          {order.heldStock.state === "Open"
            ? t(
                "If the guest doesn't come back, cancel it: they are refunded and the ingredients go back to stock.",
              )
            : t("It is finished; release its ingredients below.")}
        </p>
      )}
      {order.counter !== null && order.counter.paidOnCardMachine === null ? (
        <p className="order-counter-note" role="note">
          {counterAwaitingCardMachine(order, now ?? Date.now())
            ? order.counter.recordedAfterOutage
              ? // DEC-PAPER-ORDER-PAID-AT-SEND: paid during the outage; only its record is missing.
                t(
                  "Paid during the outage, but its payment isn't recorded yet: record it below from the paper slip. Don't charge again. If it isn't recorded by {at}, it can only be entered again from the paper slip.",
                  { at: storeTime(order.counter.payBy ?? "", timeZone) },
                )
              : order.counter.canCancelUnpaid
                ? t(
                    "Not paid yet: take payment on the card machine or in cash, then record it below (or from Counter order). A guest who isn't paying: cancel it below so its items go back to stock.",
                  )
                : // WP-2423 M127: front of house asks a manager, as the counter screen says.
                  t(
                    "Not paid yet: take payment on the card machine or in cash, then record it below (or from Counter order). A guest who isn't paying: ask a manager to cancel it; otherwise it is released at {at} and its items go back to stock.",
                    { at: storeTime(order.counter.payBy ?? "", timeZone) },
                  )
            : paperAwaitingReentry(order, now ?? Date.now())
              ? // DEC-PAPER-ORDER-NEVER-RELEASED: kept open until it is entered again.
                t(
                  "Paid during the outage; its payment wasn't recorded by {at}. The order stays open: enter it again from the paper slip on Counter order, where a manager links the new order to it. Don't charge again.",
                  { at: storeTime(order.counter.payBy ?? "", timeZone) },
                )
              : reenteredAs(order) !== null
                ? t(
                    "Paid on paper during the outage. Its sale is on order {orderNumber}; don't charge again.",
                    { orderNumber: reenteredAs(order) ?? "" },
                  )
                : t("Not paid.")}
        </p>
      ) : null}
      {order.counter?.recordedAfterOutage ? (
        <p className="order-counter-note" role="note">
          {t(
            " Recorded after an outage from a paper order: it may already have been made and handed over.",
          ).trim()}
        </p>
      ) : null}
      {order.pickupNotCollected ? (
        <p className="order-workbench-closed" role="note">
          {t(
            "Closed as not collected after the pickup hold. It was not refunded automatically; a manager can still grant a refund from payments.",
          )}
        </p>
      ) : null}
      {order.unfulfillable !== null ? (
        <p className="order-workbench-closed" role="note">
          {unfulfillableText[order.unfulfillable]}{" "}
          {order.counter?.paidOnCardMachine?.cash != null
            ? cardMachineOwed(order) !== null
              ? t("It was paid in cash: give back {value} in cash, then record it here.", {
                  value: orderMoney({
                    amountMinor: cardMachineOwed(order) ?? "0",
                    currencyCode: "CAD",
                  }),
                })
              : t("The cash was given back.")
            : order.counter?.paidOnCardMachine
              ? cardMachineOwed(order) !== null
                ? t(
                    "It was paid on the store's card machine: refund {value} on the card machine, then record it here.",
                    {
                      value: orderMoney({
                        amountMinor: cardMachineOwed(order) ?? "0",
                        currencyCode: "CAD",
                      }),
                    },
                  )
                : t("It was refunded on the store's card machine.")
              : t("The payment was refunded automatically; this order cannot be accepted.")}
        </p>
      ) : null}
      {order.orderType === "DineIn" && detail !== undefined
        ? null
        : order.batches.map((batch) => (
            <section
              key={batch.orderBatchReference}
              className="order-round"
              aria-label={
                order.orderType === "Pickup"
                  ? t("Order")
                  : t("Round {sequence}", { sequence: billRoundNumber(order, batch) })
              }
            >
              {/* v15 1fc58e90 ⑧: a pickup order has one batch, so it reads as the order. */}
              {order.orderType === "Pickup" ? null : (
                <h3>
                  {t("Round {sequence}{value}", {
                    sequence: billRoundNumber(order, batch),
                    value: batch.sequence === 1 ? t(" · First round") : t(" · Added round"),
                  })}
                  {batch.staffRound !== null ? t(" · Entered by staff") : ""}
                </h3>
              )}
              {roundHead(batch)}
            </section>
          ))}
      {detail?.(order, true, order.orderType === "DineIn" ? roundHead : undefined)}
      {payment.length === 0 ? null : (
        <section className="order-panel__section" aria-label={t("Payment")}>
          <h3>{t("Payment")}</h3>
          <ul className="order-panel__payment">
            {payment.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </section>
      )}
      <section className="order-panel__section" aria-label={t("Record")}>
        <h3>{t("Record")}</h3>
        <dl className="order-panel__facts">
          <div>
            <dt>{t("Placed")}</dt>
            <dd>
              <time dateTime={order.submittedAt}>
                {orderWhen(order.submittedAt, timeZone, today)}
              </time>
            </dd>
          </div>
          {record === null
            ? null
            : orderRecordRows(
                record,
                order.orderType,
                timeZone,
                today,
                order.tableBill !== null,
                reenteredAs(order),
                (round) => {
                  const batch = order.batches.find((candidate) => candidate.sequence === round);
                  return batch === undefined ? round : billRoundNumber(order, batch);
                },
              ).map((row) => (
                <div key={row.key}>
                  <dt>{row.label}</dt>
                  <dd>{row.text}</dd>
                </div>
              ))}
          {order.businessDate === null ? null : (
            <div>
              <dt>{t("Business day")}</dt>
              <dd>
                {order.heldStock === null &&
                !order.earlierOpenPickup &&
                order.listedBusinessDate !== null &&
                order.listedBusinessDate !== order.businessDate
                  ? openedEarlierText(order.businessDate, order.listedBusinessDate, today)
                  : businessDateLabel(order.businessDate, today)}
              </dd>
            </div>
          )}
          <div>
            <dt>{t("Last checked")}</dt>
            <dd>
              <time dateTime={order.observedAt} title={order.observedAt}>
                {orderWhen(order.observedAt, timeZone, today)}
              </time>
            </dd>
          </div>
        </dl>
      </section>
      {/* Orders v2 (Owner 2026-10-26): the order's one next step leads (the accent button), and
          cancelling sits under it as red words that ask before they act. */}
      {order.orderType === "Pickup" && order.batches[0] !== undefined ? (
        <div className="order-panel__next">
          {now !== undefined && handoverReady(order, now) ? (
            <HandoverLink order={order} className="order-next-primary" />
          ) : null}
          {action?.(order, order.batches[0])}
        </div>
      ) : null}
    </div>
  );
}

export function CurrentOrderQueueRows({
  single = false,
  view,
  visibleOrderReferences,
  action,
  pageLink,
  detail,
  timeZone,
  now,
  paymentPosition,
  paymentPositions,
  records,
  itemRefunds,
  expanded,
  rowAction,
  before,
  after,
  fresh,
}: {
  /** merchant-outage-recovery M43: orders that arrived since this page loaded, not yet opened. */
  readonly fresh?: ReadonlySet<string> | undefined;
  readonly view: CurrentOrderQueue;
  /** Figma v1: the order's next step, shown at the end of its row on the list (outside the row's
      button, so it is its own control). Kept while the panel shows the same order (Owner). */
  readonly rowAction?: ((order: CurrentOrderQueue["items"][number]) => React.ReactNode) | undefined;
  /** WP-2423: Payment's refund position of the one Order shown (the order detail page). */
  readonly paymentPosition?: CurrentOrderDetail["paymentPosition"] | undefined;
  /** WP-2423: on the list, the refund positions of the orders whose detail was read (opened). */
  readonly paymentPositions?: ReadonlyMap<string, CurrentOrderDetail["paymentPosition"]>;
  /** WP-2423 live minor 11: by order read, its rounds with an item refunded (`batchesRefundedEarlier`). */
  readonly itemRefunds?: ReadonlyMap<string, ReadonlySet<string>> | undefined;
  /** WP-2423 M61: by order read, who did what on it (its detail's record). */
  readonly records?: ReadonlyMap<string, CurrentOrderDetail["record"]> | undefined;
  /**
   * Orders v2: the order open in the panel, kept by the page so a refresh after an action (a
   * recorded card-machine refund) never closes it. Omitted: the rows keep it themselves.
   */
  readonly expanded?: ExpandedOrders | undefined;
  /** WP-2423 Q1: the clock acceptance deadlines are shown against (omitted: not shown). */
  readonly now?: number | undefined;
  readonly timeZone?: string | undefined;
  readonly visibleOrderReferences?: ReadonlySet<string>;
  readonly detail?: (
    order: CurrentOrderQueue["items"][number],
    open: boolean,
    /** Orders v3: a table round's panel head, for the items listed under it. */
    roundHead?: (batch: QueuedOrder["batches"][number]) => React.ReactNode,
  ) => React.ReactNode;
  /** OPS-ORDER-DETAIL: one Order, no list. */
  readonly single?: boolean;
  readonly action?: (
    order: CurrentOrderQueue["items"][number],
    batch: CurrentOrderQueue["items"][number]["batches"][number],
  ) => React.ReactNode;
  /**
   * v15 batch 9: the opened order's way to its own page, in the panel's head under the title, so
   * the sticky next step at the panel's foot never covers it.
   */
  readonly pageLink?: (order: CurrentOrderQueue["items"][number]) => React.ReactNode;
  /** Orders v2: what sits above and below the list in its column (notices, filters, paging). */
  readonly before?: React.ReactNode;
  readonly after?: React.ReactNode;
}) {
  const [ownOpened, setOwnOpened] = useState<ReadonlySet<string>>(new Set());
  const opened = expanded?.opened ?? ownOpened;
  const setOpened = expanded?.setOpened ?? setOwnOpened;
  // An order shown only because it is the one match (search, filter) opens by itself; once
  // closed it stays closed until another order is the one match.
  const [dismissed, setDismissed] = useState<string | null>(null);
  const rowButtons = useRef(new Map<string, HTMLButtonElement>());
  const focusPanel = useRef(false);
  const listScroll = useRef(0);
  const panelHeading = useId();
  const listed = (order: QueuedOrder) =>
    visibleOrderReferences === undefined || visibleOrderReferences.has(order.orderReference);
  const shown = view.items.filter(listed);
  const only = shown.length === 1 ? shown[0] : undefined;
  const selected = single
    ? view.items[0]
    : (shown.find((order) => opened.has(order.orderReference)) ??
      (only !== undefined && only.orderReference !== dismissed ? only : undefined));
  const positionOf = (order: QueuedOrder) =>
    single
      ? (paymentPosition ?? order.paymentPosition ?? undefined)
      : (order.paymentPosition ?? paymentPositions?.get(order.orderReference));
  // WP-2423 Q21: orders are grouped by the Store business day they belong to (order numbers restart
  // each business day; an order after midnight before the day's start belongs to the day before).
  const today = useStoreBusinessDay()?.businessDate ?? null;
  const ordersDay = useOrdersBusinessDay();
  const selectedReference = selected?.orderReference ?? null;
  useEffect(() => {
    if (selectedReference === null || !focusPanel.current) return;
    focusPanel.current = false;
    document.getElementById(panelHeading)?.focus();
  }, [selectedReference, panelHeading]);
  const open = (order: QueuedOrder) => {
    listScroll.current = typeof window === "undefined" ? 0 : window.scrollY;
    focusPanel.current = true;
    setOpened(new Set([order.orderReference]));
  };
  const close = () => {
    if (selected === undefined) return;
    const reference = selected.orderReference;
    if (reference === only?.orderReference) setDismissed(reference);
    setOpened(new Set());
    // On a phone the order replaced the list: back where staff left it, on the order's row.
    requestAnimationFrame(() => {
      if (window.matchMedia?.("(max-width: 48rem)").matches) window.scrollTo(0, listScroll.current);
      rowButtons.current.get(reference)?.focus({ preventScroll: true });
    });
  };
  if (single)
    return selected === undefined ? null : (
      <div className="order-workbench order-workbench--single">
        <OrderDetailBody
          order={selected}
          single
          headingId={panelHeading}
          now={now}
          timeZone={timeZone}
          today={today}
          position={positionOf(selected)}
          refundedBatches={itemRefunds?.get(selected.orderReference)}
          record={records?.get(selected.orderReference) ?? null}
          detail={detail}
          action={action}
        />
      </div>
    );
  // Each row's next step, once (Accept, Charge, Hand over), so the list knows whether any row has one.
  const rowActions = new Map(
    view.items.map((order) => [order.orderReference, rowAction?.(order) ?? null] as const),
  );
  const dayHeadings = new Map<string, string>();
  let previous: string | null = null;
  for (const order of shown) {
    // WP-2423 D4: an older table's Order with a round today is listed under today.
    const day = order.listedBusinessDate;
    if (day === null) continue;
    // WP-2423 (2026-10-16): earlier-day orders still holding stock are listed as one group; since
    // batch 55 after the day groups (awaitingFirst); since batch 56 with a round still waiting too.
    const unfinished = earlierDayUnfinished(order, ordersDay);
    const group = unfinished ? "held" : day;
    if (group !== previous)
      dayHeadings.set(
        order.orderReference,
        unfinished ? t("Earlier days · not finished") : businessDateLabel(day, today),
      );
    previous = group;
  }
  return (
    // "auto": open only because it is the one order shown; a phone then keeps the list in view.
    <div
      className="order-workbench"
      data-panel={
        selected === undefined ? undefined : opened.has(selected.orderReference) ? "open" : "auto"
      }
    >
      <div className="order-workbench-main">
        {before}
        {view.items.length === 0 ? (
          <StatePanel heading={t("No orders yet")} status>
            <p>{t("New orders appear here on their own.")}</p>
          </StatePanel>
        ) : (
          <ol
            className="order-list"
            aria-label={t("Current orders")}
            // Batch 63 (F19): no row shown has a next step, so the dishes take that column.
            data-actions={
              shown.some((order) => (rowActions.get(order.orderReference) ?? null) !== null)
                ? undefined
                : "none"
            }
          >
            {view.items.map((order) => {
              const isOpen = order.orderReference === selected?.orderReference;
              const note = orderAmountNote(order, positionOf(order));
              // DEC-DINE-IN-PAY-LATER: an unpaid pay-later table shows what is on its bill.
              const taken = orderAmountTaken(order);
              const refunded = orderAmountRefunded(order, positionOf(order));
              const refundLines = orderRowRefundLines(order, positionOf(order));
              const amount =
                taken !== null
                  ? { ...taken, amountMinor: (BigInt(taken.amountMinor) - refunded).toString() }
                  : order.tableBill !== null &&
                      order.tableBill.paid === null &&
                      // v15 M176: a merged table's dishes are in the other table's amount.
                      order.tableBill.mergedInto === undefined
                    ? { amountMinor: order.tableBill.totalMinor, currencyCode: "CAD" }
                    : null;
              // Batch 63 (F25): the age only when the order waits for staff (to accept or to pay).
              const age =
                now === undefined || !(isAwaitingAcceptance(order) || order.awaitingPayment)
                  ? null
                  : orderAgeText(order, now);
              // Batch 63 (F25, v15 b62: "D62B A (TEST) · 2 rounds · Wed, Nov 25 01:33 · counts for
              // Today · Tue, Nov 24" wrapped to 4–5 lines under the "Today" heading): the row says
              // the clock time only; the group heading names the day. An earlier day's order still
              // unfinished, listed together under "Earlier days", says the day it counts for. The
              // panel's Record keeps when it was placed and its business day.
              const when =
                order.businessDate !== null && earlierDayUnfinished(order, ordersDay)
                  ? { before: businessDateLabel(order.businessDate, today) + " ", after: "" }
                  : { before: "", after: "" };
              const label = orderLabel(order, today);
              const isFresh = fresh?.has(order.orderReference) === true;
              return (
                <Fragment key={order.orderReference}>
                  {dayHeadings.has(order.orderReference) ? (
                    <li className="order-list__day">
                      <h2 className="order-workbench-day">
                        {dayHeadings.get(order.orderReference)}
                      </h2>
                    </li>
                  ) : null}
                  <li
                    className="order-row"
                    data-open={isOpen ? "true" : undefined}
                    data-new={isFresh ? "true" : undefined}
                    // Batch 54 (as Pickup in batch 53): on phones a label longer than four
                    // characters ("11/4 · 43", a public reference) or one with "New order" beside
                    // it takes its own line, so the status still starts where every other row's does.
                    data-long-number={label.length > 4 || isFresh ? "true" : undefined}
                    hidden={!listed(order)}
                  >
                    <div className="order-row__summary">
                      <h3 className="order-row__number">
                        <button
                          type="button"
                          className="order-row__open"
                          aria-expanded={isOpen}
                          aria-controls={isOpen ? panelHeading + "-panel" : undefined}
                          ref={(node) => {
                            if (node) rowButtons.current.set(order.orderReference, node);
                            else rowButtons.current.delete(order.orderReference);
                          }}
                          onClick={() => (isOpen ? close() : open(order))}
                          // Batch 64: the ring is the row's; Tab brings the whole row in.
                          onFocus={(event) => keepRowRingInView(event.currentTarget)}
                        >
                          {label}
                        </button>
                        {/* The heading stays the order number; the word is said with the row. */}
                        {isFresh ? (
                          <span className="order-row__new" aria-hidden="true">
                            {t("New order")}
                          </span>
                        ) : null}
                      </h3>
                      <span className="order-row__what">
                        {isFresh ? (
                          <span className="visually-hidden">{t("New order")} </span>
                        ) : null}
                        {/* Orders v2: what it is (its items), then who and when. */}
                        <span className="order-workbench-type">
                          {orderItemsText(order.summary) ??
                            [
                              orderTypeLabel[order.orderType],
                              orderChannelLabel(orderChannel(order)),
                              roundCount(order),
                            ]
                              .filter((part) => part !== null)
                              .join(" · ")}
                        </span>
                        <span className="order-row__when">
                          {order.summary === null
                            ? ""
                            : [
                                orderWho(order),
                                order.orderType === "Pickup" &&
                                orderWho(order) !== orderChannelLabel(orderChannel(order))
                                  ? orderTypeLabel[order.orderType]
                                  : null,
                                roundCount(order),
                              ]
                                .filter((part) => part !== null)
                                .join(" · ") + " · "}
                          {when.before}
                          <time
                            className="order-workbench-time"
                            dateTime={order.submittedAt}
                            title={order.submittedAt}
                          >
                            {storeTime(order.submittedAt, timeZone)}
                          </time>
                          {when.after}
                          {/* Batch 63 (F19, Figma 37:2): how it was paid ends the grey line,
                              so the money column holds the amount and one refund line. */}
                          {note === null ? null : (
                            <>
                              <span className="order-row__paid-gap">{" · "}</span>
                              <span
                                className={
                                  order.tableBill?.mergedInto !== undefined
                                    ? "order-row__merged"
                                    : orderRowNoteShownEverywhere(order)
                                      ? "order-row__said"
                                      : "order-row__paid"
                                }
                              >
                                {note}
                              </span>
                            </>
                          )}
                          {age === null ? null : (
                            <span className="order-row__age">
                              {" · "}
                              <span
                                className="order-workbench-age"
                                data-tone={
                                  isAwaitingAcceptance(order)
                                    ? orderStatusTone(order, now)
                                    : "neutral"
                                }
                              >
                                {age}
                              </span>
                            </span>
                          )}
                        </span>
                      </span>
                      <span className="order-row__status">
                        <OrderPhase order={order} now={now} />
                        <OrderStatusNotes
                          order={order}
                          now={now}
                          timeZone={timeZone}
                          position={positionOf(order)}
                        />
                      </span>
                      <span className="order-workbench-amount">
                        {amount === null ? (
                          // b64 (v15 b62 live, order 7): a table merged into another has its note
                          // ("Merged into … · paid there") instead; no dash that reads as missing.
                          order.tableBill?.mergedInto !== undefined ? null : (
                            <span aria-hidden="true">—</span>
                          )
                        ) : (
                          <span className="order-row__money">{orderMoney(amount)}</span>
                        )}
                        {refundLines.refundedMinor > 0n ? (
                          <span className="order-row__refunded">
                            {t("{refunded} refunded", {
                              refunded: orderMoney({
                                amountMinor: refundLines.refundedMinor.toString(),
                                currencyCode: amount?.currencyCode ?? "CAD",
                              }),
                            })}
                          </span>
                        ) : null}
                        {refundLines.onItsWayMinor > 0n ? (
                          <span className="order-row__on-its-way">
                            {t("{amount} on its way", {
                              amount: orderMoney({
                                amountMinor: refundLines.onItsWayMinor.toString(),
                                currencyCode: amount?.currencyCode ?? "CAD",
                              }),
                            })}
                          </span>
                        ) : null}
                        {amount === null && note === null ? (
                          <span className="visually-hidden">{t("No payment recorded")}</span>
                        ) : null}
                      </span>
                    </div>
                    <div className="order-workbench-next">
                      {rowActions.get(order.orderReference) ?? null}
                    </div>
                  </li>
                </Fragment>
              );
            })}
          </ol>
        )}
        {after}
      </div>
      {selected === undefined ? null : (
        <aside
          className="order-panel"
          id={panelHeading + "-panel"}
          aria-labelledby={panelHeading}
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            event.stopPropagation();
            close();
          }}
        >
          <OrderDetailBody
            key={selected.orderReference}
            order={selected}
            single={false}
            headingId={panelHeading}
            onClose={close}
            now={now}
            timeZone={timeZone}
            today={today}
            position={positionOf(selected)}
            refundedBatches={itemRefunds?.get(selected.orderReference)}
            record={records?.get(selected.orderReference) ?? null}
            detail={detail}
            action={action}
            pageLink={pageLink}
          />
        </aside>
      )}
    </div>
  );
}
export function CurrentOrderDetails({
  order,
  csrf,
  locked,
  onBusy,
  onChanged,
  lines,
  fetcher,
  revision = 0,
}: {
  /**
   * merchant-outage-recovery M43: the page's in-place reread count; the serving progress reads
   * again with it (the kitchen's steps do not change the order's version).
   */
  readonly revision?: number;
  readonly order: CurrentOrderQueue["items"][number];
  readonly csrf: string;
  readonly locked: boolean;
  readonly onBusy: (busy: boolean) => void;
  /** WP-2423: an item was served or the table closed; reread the order's status now. */
  readonly onChanged?: (() => void) | undefined;
  /** The Order's items, or null when they are not shown (the queue entry is closed). */
  readonly lines?: React.ReactNode;
  readonly fetcher?: typeof fetch | undefined;
}) {
  // Orders v3 (Owner 2026-10-26): a table's serving progress is under each round, read with the
  // order (no "View serving progress" switch); the page's own refresh rereads it.
  const dining = order.orderType === "DineIn" && order.currentPhase !== "Cancelled";
  // F27 reason: the table's payments, read by its panel below, say why each refund went back on
  // the order's refund lines above.
  const [tablePayments, setTablePayments] = useState<readonly TablePayment[]>([]);
  const reasons = useMemo(() => tableRefundReasons(tablePayments), [tablePayments]);
  return (
    <TableRefundReasonsContext.Provider value={reasons}>
      {dining ? (
        <DiningRoundsProvider
          orderReference={order.orderReference}
          csrf={csrf}
          refreshKey={
            order.observedAt + ":" + String(order.currentVersion) + ":" + String(revision)
          }
          locked={locked}
          onBusy={onBusy}
          onChanged={onChanged}
          fetcher={fetcher}
          mergedInto={order.tableBill?.mergedInto}
          billPaid={order.tableBill?.paid != null}
          billFullyRefunded={
            order.tableBill?.paid != null && tablePaidFullyRefunded(order.tableBill.paid)
          }
          billRefundState={
            order.tableBill?.paid != null ? tablePaidRefundState(order.tableBill.paid) : "None"
          }
        >
          {lines}
          {order.tableBill?.mergedInto === undefined ? null : (
            // b62 (v15 b61 live, order 73): right under its Total, its rounds are on the bill of
            // the table it was merged into; never a second bill to collect.
            <p className="order-panel__merged" role="note">
              {mergedIntoText(order.tableBill.mergedInto)}
            </p>
          )}
        </DiningRoundsProvider>
      ) : (
        lines
      )}
      {order.counter?.paidOnCardMachine ? (
        // WP-2423 Q7 / item 4: refunds of a card-machine payment are made on that machine and
        // recorded here: in full by cancelling before the kitchen starts, or by item afterwards.
        // Orders v2 (Owner 2026-10-26): the how-to waits behind a question, not in the way.
        <details className="order-refund-howto">
          <summary>{t("How do refunds work?")}</summary>
          <p>
            {order.counter.paidOnCardMachine.cash != null
              ? t(
                  "Paid in cash. To give it all back before the kitchen starts, cancel the order. To give back some items, a manager opens Payments and refunds and records the refund; the cash goes back in whole nickels (rounded to 5 cents).",
                )
              : t(
                  "Paid on the store's card machine. To refund it in full before the kitchen starts, cancel the order. To refund some items, a manager opens Payments and refunds, records the refund, makes it on the card machine and records it there.",
                )}
          </p>
        </details>
      ) : null}
      {/* DEC-DINE-IN-PAY-LATER: a table that paid once at the end, and cash given back. */}
      {order.orderType === "DineIn" ? (
        <TablePaymentPanel
          orderReference={order.orderReference}
          csrf={csrf}
          {...(fetcher ? { fetcher } : {})}
          onPayments={setTablePayments}
          {...(onChanged ? { onRefundsChanged: onChanged } : {})}
        />
      ) : null}
      {/* WP-2423 (v15 751dd768): offered only to people the server lets read payments. */}
      {order.canViewPayments ? (
        <OrderPaymentLinks
          orderReference={order.orderReference}
          csrf={csrf}
          fetcher={fetcher}
          paidAsTable={order.tableBill?.paid != null}
        />
      ) : order.paidOnline !== null ||
        order.counter?.paidOnCardMachine != null ||
        order.batches.some((batch) => batch.paidWithStaff != null) ? (
        // WP-2423 M14: someone who can't read payments is told who refunds, not shown nothing.
        <p className="order-panel__hint" role="note">
          {t("Ask the manager or owner for refunds.")}
        </p>
      ) : null}
    </TableRefundReasonsContext.Provider>
  );
}

/**
 * Orders v2 (Owner 2026-10-26): the header's one line — today's orders, how many wait to be
 * accepted, and earlier-day orders the list still shows — so the counts match the rows.
 *
 * Batch 56 (v15 batch 55 live, Test Merchant 2): "51 orders today" counted the page (the newest 50
 * plus a 19-day-old table order) while the Store had 74 that day. Today's count is the server's
 * count of the Store's orders of the business day; "from earlier days" counts the earlier days'
 * unfinished orders the list shows under their own heading. Without the server's count (an older
 * server, or it could not count), the line says the page's count is the page's.
 */
export function ordersSummary(
  view: CurrentOrderQueue,
  today: string | null,
  awaiting: number,
  day: OrdersBusinessDay | null = null,
): string {
  return ordersSummaryParts(view, today, awaiting, day).join("");
}
/** The header's separator between its count phrases (" · " in both languages). */
const summarySeparator = /^ · /u;
/**
 * Batch 58 (v15 batch 57 live, 390 wide): the header wrapped inside a phrase, "… (1 to" / "accept)"
 * and "（1 单待" / "接）". Each count phrase is kept on one line; the line wraps between phrases.
 */
export function OrdersSummaryLine({ parts }: { readonly parts: readonly string[] }) {
  return (
    <>
      {parts.map((part, index) => {
        const phrase = part.replace(summarySeparator, "");
        return (
          <Fragment key={index}>
            {index > 0 && phrase !== part ? " · " : null}
            <span className="orders-summary__part">{phrase}</span>
          </Fragment>
        );
      })}
    </>
  );
}
/** The header's count phrases, each with its leading separator after the first. */
export function ordersSummaryParts(
  view: CurrentOrderQueue,
  today: string | null,
  awaiting: number,
  day: OrdersBusinessDay | null = null,
): string[] {
  const toAccept = (count: number) => (count > 0 ? t(" · {count} to accept", { count }) : "");
  const parts = (...all: string[]) => all.filter((part) => part !== "");
  if (today === null)
    return parts(
      view.items.length === 1
        ? t("1 order on this page")
        : t("{count} orders on this page", { count: view.items.length }),
      toAccept(awaiting),
    );
  const listedDay = day !== null && day.businessDate === today ? day : null;
  // Batch 69: with a table still seated from an earlier day, listed under its own day.
  const earlierOrders = view.items.filter(
    (order) => earlierDayUnfinished(order, listedDay) || earlierDayStillOpen(order, today),
  );
  // Batch 76 (b69 live, TM2 "50 from earlier days" with ~65 open pickups): with those the first
  // page could not list, as the server counted them.
  const earlier = earlierOrders.length + (view.earlierDayNotListedCount ?? 0);
  // Batch 57 (v15 batch 56 live): "89 orders today · 1 to accept · 46 from earlier days" while the
  // one to accept was the earlier days' 11/4 table order. Each part says how many of its own
  // orders wait; together they are the To accept tab's orders.
  const earlierWaiting = Math.min(awaiting, earlierOrders.filter(isAwaitingAcceptance).length);
  const waiting = toAccept(awaiting - earlierWaiting);
  const counted = view.todayOrderCount;
  // An earlier-day order listed with today's (holding stock, a round waiting) is not one of them.
  const onPage = view.items.filter(
    (order) =>
      order.listedBusinessDate === today &&
      (order.businessDate ?? order.listedBusinessDate) === today &&
      !earlierDayUnfinished(order, listedDay),
  ).length;
  const todays =
    counted !== undefined
      ? counted === 1
        ? t("1 order today")
        : t("{count} orders today", { count: counted })
      : view.nextAfterOrderReference === null
        ? onPage === 1
          ? t("1 order today")
          : t("{count} orders today", { count: onPage })
        : t("{count} of today's orders on this page", { count: onPage });
  return parts(
    todays,
    waiting,
    earlier === 0
      ? ""
      : earlierWaiting > 0
        ? t(" · {count} from earlier days ({waiting} to accept)", {
            count: earlier,
            waiting: earlierWaiting,
          })
        : t(" · {count} from earlier days", { count: earlier }),
  );
}

/**
 * Orders v2: what needs staff that the rows cannot show — an earlier-day order still holding its
 * ingredients, and orders paid during an outage. Acceptance deadlines stay in their rows.
 */
function OrderAttention({
  view,
  today,
  onOpen,
  onShowHeld,
}: {
  readonly view: CurrentOrderQueue;
  readonly today: string | null;
  readonly onOpen: (order: QueuedOrder) => void;
  readonly onShowHeld: () => void;
}) {
  const day = useOrdersBusinessDay();
  const holding = view.items.filter((order) => order.heldStock !== null);
  // Batch 56: with an earlier day's order whose round still waits to be accepted.
  const unfinished = view.items.filter(
    (order) =>
      order.heldStock === null && (order.earlierOpenPickup || earlierDayWaiting(order, day)),
  );
  const outage = view.items.some((order) => order.acceptanceHold !== null);
  // Batch 76 (b69 live, TM2): those the first page could not list are counted too, and said where
  // they are, so "45 orders from earlier days" is never read as all of them.
  const notListed = view.earlierDayNotListedCount ?? 0;
  if (holding.length === 0 && unfinished.length === 0 && notListed === 0 && !outage) return null;
  const unfinishedCount = unfinished.length + notListed;
  const unfinishedList = (
    <ul>
      {notListed === 0 ? null : (
        <li key="not-listed">
          <p className="order-attention__hint">
            {notListed === 1
              ? t(
                  "1 more from an earlier day isn't listed here. It is on a later page, under the day it was ordered.",
                )
              : t(
                  "{count} more from earlier days aren't listed here. They are on later pages, under the day they were ordered.",
                  { count: notListed },
                )}
          </p>
        </li>
      )}
      {unfinished.map((order) => (
        <li key={order.orderReference}>
          <div>
            <p>
              {t("Order {orderNumber} from an earlier day isn't finished.", {
                orderNumber: orderLabel(order, today),
              })}
            </p>
            <p className="order-attention__hint">
              {order.earlierOpenPickup
                ? earlierOpenPickupText(order)
                : t(
                    "Sent on an earlier day and never accepted. Open it and decide what to do with it.",
                  )}
            </p>
          </div>
          <button type="button" onClick={() => onOpen(order)}>
            {t("Show order {orderNumber}", { orderNumber: orderLabel(order, today) })}
          </button>
        </li>
      ))}
    </ul>
  );
  return (
    <section className="order-attention" aria-labelledby="order-attention-heading">
      <h2 id="order-attention-heading">{t("Needs attention")}</h2>
      {unfinishedCount === 0 ? null : unfinishedCount === 1 && notListed === 0 ? (
        unfinishedList
      ) : (
        // Batch 55 (v15 batch 54 live, 46 of them): as on the kitchen display, many earlier days'
        // orders are one line that opens, so today's orders stay on the first screen.
        <details className="order-attention__earlier">
          <summary>
            {t("{count} orders from earlier days aren't finished", { count: unfinishedCount })}
          </summary>
          {unfinishedList}
        </details>
      )}
      {holding.length === 0 ? null : (
        <ul>
          {holding.map((order) => (
            <li key={order.orderReference}>
              <div>
                <p>
                  {t("Order {orderNumber} isn't finished and still holds its ingredients.", {
                    orderNumber: orderLabel(order, today),
                  })}
                </p>
                <p className="order-attention__hint">
                  {order.heldStock?.state === "Ended"
                    ? t(
                        "It is finished, but its ingredients are still set aside. Release them from the order.",
                      )
                    : t(
                        "Make it and hand it over if the guest comes back; otherwise cancel it — the guest is refunded and the ingredients go back to stock.",
                      )}
                </p>
              </div>
              <button type="button" onClick={() => onOpen(order)}>
                {t("Show order {orderNumber}", { orderNumber: orderLabel(order, today) })}
              </button>
            </li>
          ))}
        </ul>
      )}
      <AcceptanceHoldNotice view={view} onShow={onShowHeld} />
    </section>
  );
}

/** Orders v2: the sound toggle's speaker, crossed out while sound is off. */
function SoundIcon({ on }: { readonly on: boolean }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M3 8v4h3l4 3.5v-11L6 8H3z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {on ? (
        <path
          d="M13 7.5a3.5 3.5 0 0 1 0 5M15 5.5a6.5 6.5 0 0 1 0 9"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M13.5 7.5l4 5M17.5 7.5l-4 5"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

/**
 * DEC-CHECKOUT-SESSION-OUTAGE (review, v15 Test Merchant 2): online pickup guests were turned away
 * for about 25 minutes while counter staff saw nothing. While the hour is full, or once it has
 * turned guests away, Orders says so, with what staff can do: counter orders still go through, and
 * an unpaid counter order whose customer left holds a place until it is cancelled.
 */
export function PickupHourNoticeLine({
  notice,
  timeZone,
}: {
  readonly notice: PickupHourNotice;
  readonly timeZone: string | undefined;
}) {
  const until = storeTime(notice.endsAt, timeZone);
  const count = String(notice.turnedAway);
  return (
    <div className="order-queue-pickup-full" role="status">
      <p>
        {notice.full
          ? notice.turnedAway === 0
            ? t(
                "Online pickup is full for the hour ending {time}. New online orders are turned away.",
                {
                  time: until,
                },
              )
            : notice.turnedAway === 1
              ? t(
                  "Online pickup is full for the hour ending {time}. 1 online guest has been turned away this hour.",
                  { time: until },
                )
              : t(
                  "Online pickup is full for the hour ending {time}. {count} online guests have been turned away this hour.",
                  { time: until, count },
                )
          : notice.turnedAway === 1
            ? t("Online pickup has room again. 1 online guest was turned away this hour.")
            : t("Online pickup has room again. {count} online guests were turned away this hour.", {
                count,
              })}
      </p>
      {notice.full ? (
        <p>
          {t(
            "Counter orders still go through. Cancel any unpaid counter order whose customer has left: it holds a place.",
          )}
        </p>
      ) : null}
    </div>
  );
}

/**
 * The order number an Accept button names for one round: the order itself for round 1, else the
 * order and its round in the staff's language (WP-2423 batch 31: it was built in English only).
 */
export function acceptRoundNumber(orderNumber: string, sequence: number): string {
  return sequence === 1 ? orderNumber : orderNumber + t(" · round {round}", { round: sequence });
}

/** Batch 80: the order open in the Orders side panel, kept through the language switch. */
export const ORDERS_OPENED_KEPT_KEY = "orders:opened";
const orderReferenceShape = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
/** What the page kept as opened (an order reference or none); anything else opens nothing. */
export function keptOpenedOrders(value: unknown): ReadonlySet<string> {
  return Array.isArray(value) &&
    value.length <= 1 &&
    value.every((entry) => typeof entry === "string" && orderReferenceShape.test(entry))
    ? new Set(value as string[])
    : new Set();
}
export function CurrentOrderQueuePage({
  storeLabel,
  csrf,
  timeZone,
  orderReference,
  fetcher,
  pauseStoreReference,
}: {
  readonly storeLabel: string;
  readonly csrf: string;
  /** DEC-PAID-ORDER-AUTO-ACCEPT: the Store's Pause, for whoever may pause (absent: not offered). */
  readonly pauseStoreReference?: string | undefined;
  /** WP-2423 OPS-ORDER-DETAIL (/operations/orders/:id): only this Order, with its items. */
  readonly orderReference?: string | undefined;
  /** WP-2423: the Store's IANA time zone; order times are shown in it. */
  readonly timeZone?: string | undefined;
  /** WP-2423 P5: the transport for every read and command on this page (the local demo injects one). */
  readonly fetcher?: typeof fetch | undefined;
}) {
  const client = useMemo(() => createCurrentOrderQueueClient(fetcher), [fetcher]);
  // v15 2026-11-01: Orders this page can't read are named on the page and told to the operator's
  // log once per distinct set (the list refreshes every few seconds).
  const reportedUnreadable = useRef("");
  const operations = useRef(
    new Map<string, ReturnType<ReturnType<typeof createOrderAcceptanceClient>["prepare"]>>(),
  );
  // v15 2026-11-11: rounds whose last Accept ended with no answer (the network dropped). Only these
  // offer "Accept again"; a round being accepted right now (Accept all, another copy of the button)
  // keeps its operation in `operations` too, but its outcome is not unknown.
  const unknownOutcomes = useRef(new Set<string>());
  const servingOrders = useRef(new Set<string>());
  const [servingBusy, setServingBusy] = useState(false);
  // Batch 76 (b72 live): rounds whose phone payment staff stopped here to take it at the table.
  const [stoppedRounds, setStoppedRounds] = useState<ReadonlySet<string>>(() => new Set());
  const phoneStoppedRounds = useMemo(
    () => ({
      stopped: stoppedRounds,
      onStopped: (orderBatchReference: string) =>
        setStoppedRounds((current) =>
          current.has(orderBatchReference) ? current : new Set(current).add(orderBatchReference),
        ),
    }),
    [stoppedRounds],
  );
  // Coordinator 2026-10-30: per round, dishes that couldn't come off the bill and what to do.
  const [removeRefusals, setRemoveRefusals] = useState<
    Readonly<Record<string, PayLaterRemoveRefusal>>
  >({});
  const refreshButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const [after, setAfter] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [state, setState] = useState<State>({ kind: "Loading" });
  const unreadableOrders = state.kind === "Ready" ? state.view.unreadable : null;
  useEffect(() => {
    if (unreadableOrders === null || unreadableOrders.length === 0) return;
    const key = JSON.stringify(unreadableOrders);
    if (reportedUnreadable.current === key) return;
    reportedUnreadable.current = key;
    void client.reportUnreadable(csrf, unreadableOrders);
  }, [client, csrf, unreadableOrders]);
  const location = useLocation();
  const navigate = useNavigate();
  const [initialFilters] = useState(() =>
    readOrdersListSearch(orderReference === undefined ? location.search : ""),
  );
  const [orderNumberSearch, setOrderNumberSearch] = useState(initialFilters.orderNumber);
  const [typeFilter, setTypeFilter] = useState(initialFilters.type);
  const [channelFilter, setChannelFilter] = useState(initialFilters.channel);
  const [phaseFilter, setPhaseFilter] = useState(initialFilters.phase);
  const [dayFilter, setDayFilter] = useState(initialFilters.day);
  const listSearch = ordersListSearch({
    orderNumber: orderNumberSearch,
    type: typeFilter,
    channel: channelFilter,
    phase: phaseFilter,
    day: dayFilter,
  });
  useEffect(() => {
    if (orderReference !== undefined || listSearch === location.search) return;
    void navigate({ search: listSearch }, { replace: true });
  }, [listSearch, location.search, navigate, orderReference]);
  const [now, setNow] = useState(() => Date.now());
  const [stale, setStale] = useState<"No" | "NoAnswer" | "ServerProblem">("No");
  /** Orders v2: when the list was last read without error (the header's "Updated 9:40"). */
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filterButton = useRef<HTMLButtonElement>(null);
  const filterPanel = useRef<HTMLDivElement>(null);
  const closeFilters = () => {
    setFiltersOpen(false);
    filterButton.current?.focus();
  };
  // The filter panel takes focus when it opens and closes on a tap outside it.
  useEffect(() => {
    if (!filtersOpen) return;
    filterPanel.current?.querySelector<HTMLElement>("button[aria-pressed]")?.focus();
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (filterPanel.current?.contains(target) || filterButton.current?.contains(target)) return;
      setFiltersOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [filtersOpen]);
  /** WP-2423 (2026-10-16 v15): the last held-stock release, confirmed until the page changes. */
  const [released, setReleased] = useState<string | null>(null);
  const businessDay = useStoreBusinessDay()?.businessDate ?? null;
  const ordersDay = useOrdersBusinessDay();
  // Owner 2026-10-25: "Today" applies once the page has an order of the Store's business day;
  // before the first order of the day every loaded day stays in view.
  const today =
    businessDay !== null &&
    state.kind === "Ready" &&
    state.view.items.some((order) => order.listedBusinessDate === businessDay)
      ? businessDay
      : null;
  /**
   * DEC-PAID-ORDER-AUTO-ACCEPT: what Can't make it refunded, or that Making it by hand was noted,
   * kept on the order after the reread removes the button that said it (staff repeat it to the
   * guest), by batch.
   */
  const [actionDone, setActionDone] = useState<Readonly<Record<string, string>>>({});
  // WP-2423 live minor 12: why Making it by hand wasn't saved, by batch, until the next tap.
  const [actionFailed, setActionFailed] = useState<Readonly<Record<string, string>>>({});
  const failedWith = (orderBatchReference: string) => (failure: string | null) =>
    setActionFailed((current) => {
      if (failure === null) {
        if (current[orderBatchReference] === undefined) return current;
        return Object.fromEntries(
          Object.entries(current).filter(([batch]) => batch !== orderBatchReference),
        );
      }
      return { ...current, [orderBatchReference]: failure };
    });
  const settledWith = (orderBatchReference: string) => (done: string | null) => {
    if (done !== null) setActionDone((current) => ({ ...current, [orderBatchReference]: done }));
    failedWith(orderBatchReference)(null);
    reload(after);
  };
  // What each round of the panel says and offers first, in this order (see `action` below).
  const heldStockStep = (order: QueuedOrder, batch: QueuedOrder["batches"][number]) =>
    order.heldStock !== null &&
    order.heldStock.state === "Ended" &&
    !order.heldStock.productionStarted &&
    order.heldStock.orderBatchReference === batch.orderBatchReference;
  const counterPaymentStep = (order: QueuedOrder, batch: QueuedOrder["batches"][number]) =>
    batch.sequence === 1 &&
    order.canRecordCardMachinePayment &&
    counterAwaitingCardMachine(order, now);
  const staffRoundPaymentStep = (order: QueuedOrder, batch: QueuedOrder["batches"][number]) =>
    order.canRecordCardMachinePayment &&
    batch.staffRound != null &&
    batch.staffRound.paidOnCardMachine === null &&
    batch.acceptanceStatus === "NotAccepted" &&
    batch.paymentDue !== null &&
    batch.paymentDue.status === "Awaiting" &&
    (batch.paymentDue.cancelsAt === null || Date.parse(batch.paymentDue.cancelsAt) > Date.now());
  // WP-2423 batch 70 (DEC-UNPAID-ROUND-STAFF-PAYMENT, gap G13): a guest's unpaid round of a
  // pay-first table (phone payment never started, declined, or the guest would rather pay staff)
  // is taken on the card machine or in cash here: no cancelling, no retyping.
  const guestRoundPaymentStep = (order: QueuedOrder, batch: QueuedOrder["batches"][number]) =>
    order.canRecordCardMachinePayment &&
    order.orderType === "DineIn" &&
    batch.staffRound == null &&
    batch.waitingForStaff === null &&
    batch.acceptanceStatus === "NotAccepted" &&
    batch.paymentDue !== null &&
    batch.paymentDue.cancelsAt !== null &&
    Date.parse(batch.paymentDue.cancelsAt) > Date.now();
  const cardMachineRefundStep = (order: QueuedOrder, batch: QueuedOrder["batches"][number]) =>
    (batch.staffCancellation?.refundMethod === "CardMachine" &&
      batch.staffCancellation.refundStatus === "Pending") ||
    (batch.sequence === 1 && cardMachineOwed(order) !== null);
  /**
   * b22: a round whose dishes can come off the table's bill (or that couldn't, with what to do
   * instead) offers it under its dishes, as the Tables page does — never between its heading and
   * its dishes. Only when no earlier step of the round's panel applies.
   */
  const takeOffInLines = (order: QueuedOrder, batch: QueuedOrder["batches"][number]) =>
    !heldStockStep(order, batch) &&
    !counterPaymentStep(order, batch) &&
    !staffRoundPaymentStep(order, batch) &&
    !guestRoundPaymentStep(order, batch) &&
    !cardMachineRefundStep(order, batch) &&
    (removeRefusals[batch.orderBatchReference] !== undefined ||
      batch.unpaidRemovableItems.length > 0);
  // b22: the round staff chose "Take dishes off round N" for, on the Orders workbench when its
  // dishes could not be read there: this page opens its panel on arrival (route state, not URL).
  const [arrivalRound, setArrivalRound] = useState<number | null>(() =>
    orderReference === undefined ? null : takeOffRoundFromLink(location.state),
  );
  const arrived = () => {
    setArrivalRound(null);
    // Back or reload never opens it again.
    void navigate(
      { pathname: location.pathname, search: location.search },
      { replace: true, state: { ordersListSearch: listSearchFromLink(location.state) } },
    );
  };
  /** b22: the round's take-off action, under its dishes (the order's lines when they are read). */
  const roundTakeOff = (
    order: QueuedOrder,
    batch: QueuedOrder["batches"][number],
    lines: CurrentOrderDetail["lines"]["items"] | undefined,
    roundMinor?: string,
    linesLoading = false,
  ) =>
    !takeOffInLines(order, batch) ? null : removeRefusals[batch.orderBatchReference] !==
      undefined ? (
      <PayLaterRemoveRefusalNotice
        refusal={removeRefusals[batch.orderBatchReference] as PayLaterRemoveRefusal}
        order={order}
        // Comps are given on the table's page; money back on the order's page.
        compHref="/operations/dining"
        refundHref={`/operations/orders/${order.orderReference}`}
        onDone={() =>
          setRemoveRefusals((current) =>
            Object.fromEntries(
              Object.entries(current).filter(([key]) => key !== batch.orderBatchReference),
            ),
          )
        }
      />
    ) : (
      // DEC-DINE-IN-PAY-LATER (rule 2): dishes come off an unpaid table's bill.
      <fieldset disabled={servingBusy} className="order-cancel-actions">
        {lines !== undefined ? (
          <PayLaterItemRemoveAction
            key={"remove-" + batch.orderBatchReference + ":" + String(order.currentVersion)}
            order={order}
            batch={batch}
            lines={lines}
            csrf={csrf}
            fetcher={fetcher}
            roundMinor={roundMinor}
            roundNumber={billRoundNumber(order, batch)}
            openOnArrival={
              order.orderReference === orderReference && arrivalRound === batch.sequence
            }
            onArrived={arrived}
            onRefused={(refusal) =>
              setRemoveRefusals((current) => ({
                ...current,
                [batch.orderBatchReference]: refusal,
              }))
            }
            onSettled={() => reload(after)}
          />
        ) : linesLoading ? (
          // b22 review: while the dishes are being read, the same button in the same place, not
          // pressable yet; never a link to the order's page that turns into it a moment later.
          <button type="button" disabled>
            {t("Take dishes off round {sequence}", { sequence: billRoundNumber(order, batch) })}
          </button>
        ) : (
          // The order's dishes could not be read here: its page, with this round's panel open.
          <Link
            className="order-cancel-items-link"
            to={`/operations/orders/${order.orderReference}`}
            state={{ ordersListSearch: listSearch, takeOffRound: batch.sequence }}
          >
            {t("Take dishes off round {sequence}", { sequence: billRoundNumber(order, batch) })}
          </Link>
        )}
      </fieldset>
    );
  // A confirmation belongs to the page it was given on.
  useEffect(() => {
    setReleased(null);
    setActionDone({});
    setActionFailed({});
  }, [after]);
  // WP-2423: opened list orders and the refund totals read for them outlive a refresh. Batch 80
  // (b78 live, DEMO Store 2): and the language switch's reload, which had closed the side panel.
  const [opened, setOpened] = useState<ReadonlySet<string>>(() =>
    keptOpenedOrders(takeKeptThroughLanguageSwitch(ORDERS_OPENED_KEPT_KEY)),
  );
  useEffect(() => forgetKeptThroughLanguageSwitch(ORDERS_OPENED_KEPT_KEY), []);
  const openedNow = useRef(opened);
  openedNow.current = opened;
  useEffect(
    () =>
      keepThroughLanguageSwitch(ORDERS_OPENED_KEPT_KEY, () =>
        openedNow.current.size === 0 ? null : [...openedNow.current],
      ),
    [],
  );
  const expanded = useMemo(() => ({ opened, setOpened }), [opened]);
  const [positions, setPositions] = useState<
    ReadonlyMap<string, CurrentOrderDetail["paymentPosition"]>
  >(new Map());
  const [itemRefunds, setItemRefunds] = useState<ReadonlyMap<string, ReadonlySet<string>>>(
    new Map(),
  );
  // WP-2423 M61: who did what on each opened order, as its detail read it.
  const [records, setRecords] = useState<ReadonlyMap<string, CurrentOrderDetail["record"]>>(
    new Map(),
  );
  const [linesRevision, setLinesRevision] = useState(0);
  const background = useRef<AbortController | null>(null);
  /** Reads the list now, because the Store's Orders changed (set by the background read). */
  const readOnChange = useRef<() => void>(() => undefined);
  // merchant-outage-recovery M42: this device remembers that staff wanted sound on Orders.
  const {
    soundOn,
    soundResumes,
    toggle: toggleSound,
    audio,
  } = useRememberedAlertSound("bop.orders.sound");
  const seenAwaiting = useRef<ReadonlySet<string> | null>(null);
  const urgentAlerted = useRef(new Set<string>());
  useEffect(() => {
    const controller = new AbortController();
    setState({ kind: "Loading" });
    void (
      orderReference === undefined
        ? client.load(after, controller.signal).then((view) => ({ kind: "Ready" as const, view }))
        : client
            .loadDetail(orderReference, controller.signal)
            .then((detail) => ({ kind: "Ready" as const, view: detail.view, detail }))
    )
      .then((ready) => {
        if (controller.signal.aborted) return;
        setFirstReadFailures(0);
        setState(ready);
        setUpdatedAt(Date.now());
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setState({ kind: error instanceof CurrentOrderQueueError ? error.code : "Unavailable" });
      });
    return () => controller.abort();
  }, [after, refresh, orderReference]);
  // WP-2423 Q1: re-read in the background so new and expiring orders surface without a tap. An
  // in-flight serving command pauses it; a failed read keeps the last view and says so.
  const ready = state.kind === "Ready";
  // v15 cbff9d6f: no reads once this screen's sign-in has ended.
  const live = useStaffSessionLive();
  useEffect(() => {
    if (!ready || !live) return;
    let changedMeanwhile = false;
    const read = (changed: boolean) => {
      setNow(Date.now());
      if (servingOrders.current.size > 0) return;
      // A change seen while a read is on its way, which may have read before it: read once more.
      if (background.current !== null) {
        if (changed) changedMeanwhile = true;
        return;
      }
      changedMeanwhile = false;
      const controller = new AbortController();
      background.current = controller;
      void readCurrentOrders(client, after, orderReference, controller.signal)
        .then((next) => {
          if (controller.signal.aborted) return;
          setStale("No");
          setUpdatedAt(Date.now());
          setState((previous) => refreshedOrderState(previous, next));
          // Opened orders reread their lines and refund totals with the list.
          setLinesRevision((value) => value + 1);
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted)
            setStale(isServerProblem(error) ? "ServerProblem" : "NoAnswer");
        })
        .finally(() => {
          if (background.current === controller) background.current = null;
          if (changedMeanwhile && !controller.signal.aborted) read(true);
        });
    };
    const tick = () => read(false);
    readOnChange.current = () => read(true);
    const timer = setInterval(tick, ORDER_REFRESH_MS);
    const visible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", visible);
    // merchant-outage-recovery M102: back online, the list reads again at once.
    window.addEventListener("online", tick);
    return () => {
      readOnChange.current = () => undefined;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("online", tick);
      background.current?.abort();
      background.current = null;
    };
  }, [ready, live, after, orderReference, client]);
  // WP-2423 (reads-under-burst, v15 2026-11-13): a freshly paid pickup reached this list 30-70 s
  // late: the whole list was read only every 10 s, and in a rush that heavy read ran long or
  // answered busy. Every few seconds the screen now asks only whether anything changed among the
  // Store's Orders (a light read), and reads the list at once when it did. Only while the list is
  // on screen and signed in; a failed look changes nothing (the list's own reads say so).
  const changeMark = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || !live || orderReference !== undefined || after !== null) return;
    let flight: AbortController | null = null;
    changeMark.current = null;
    const look = () => {
      if (flight !== null || document.visibilityState !== "visible") return;
      const controller = new AbortController();
      flight = controller;
      void client
        .loadChanges(controller.signal)
        .then((mark) => {
          if (controller.signal.aborted) return;
          const before = changeMark.current;
          changeMark.current = mark;
          if (before !== null && before !== mark) readOnChange.current();
        })
        .catch(() => undefined)
        .finally(() => {
          if (flight === controller) flight = null;
        });
    };
    look();
    const timer = setInterval(look, ORDER_CHANGES_MS);
    return () => {
      clearInterval(timer);
      flight?.abort();
    };
  }, [ready, live, after, orderReference, client]);
  // WP-2423 item 10, merchant-outage-recovery M102: the first read failed (the server, no answer,
  // or no network), and the panel says this screen keeps trying: 5 s, 10 s, 20 s, then every 30 s,
  // and at once when the network is back. Each try is quiet: the panel stays until a read works. A
  // denial or a missing order is an answer, not retried.
  const [firstReadFailures, setFirstReadFailures] = useState(0);
  const firstReadRetrying = state.kind === "ServerProblem" || state.kind === "Unavailable";
  const quietRead = useRef<AbortController | null>(null);
  useEffect(() => () => quietRead.current?.abort(), []);
  useStaleRetry(firstReadRetrying ? Math.max(firstReadFailures, 1) : null, () => {
    if (quietRead.current !== null) return;
    const controller = new AbortController();
    quietRead.current = controller;
    void readCurrentOrders(client, after, orderReference, controller.signal)
      .then((next) => {
        if (controller.signal.aborted) return;
        setFirstReadFailures(0);
        setState({ kind: "Ready", ...next });
        setUpdatedAt(Date.now());
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setFirstReadFailures((count) => count + 1);
        setState({ kind: error instanceof CurrentOrderQueueError ? error.code : "Unavailable" });
      })
      .finally(() => {
        if (quietRead.current === controller) quietRead.current = null;
      });
  });
  // WP-2423 Q1: chime for orders that arrived since the previous read and once when an order
  // enters its last five minutes, when the operator turned sound on.
  useEffect(() => {
    if (state.kind !== "Ready") return;
    const awaiting = awaitingBatchReferences(state.view);
    const arrived =
      seenAwaiting.current === null
        ? []
        : [...awaiting].filter((reference) => !seenAwaiting.current?.has(reference));
    seenAwaiting.current = awaiting;
    // M43: an order with a round that arrived since the page loaded is marked New until opened
    // or no longer waiting.
    const arrivedOrders = new Set(
      state.view.items
        .filter((order) =>
          order.batches.some((batch) => arrived.includes(batch.orderBatchReference)),
        )
        .map((order) => order.orderReference),
    );
    const stillAwaiting = new Set(
      state.view.items.filter(isAwaitingAcceptance).map((order) => order.orderReference),
    );
    setFresh((current) => {
      const next = new Set([...current, ...arrivedOrders].filter((key) => stillAwaiting.has(key)));
      return next.size === current.size && [...next].every((key) => current.has(key))
        ? current
        : next;
    });
    const urgent = state.view.items.filter(
      (order) =>
        isAwaitingAcceptance(order) &&
        acceptanceWindow(order.acceptBy, now)?.tier === "urgent" &&
        !urgentAlerted.current.has(order.orderReference),
    );
    for (const order of urgent) urgentAlerted.current.add(order.orderReference);
    if (soundOn && (arrived.length > 0 || urgent.length > 0) && audio.current)
      playKitchenChime(audio.current);
  }, [state, now, soundOn]);
  // The header, the tab title and the chime name the waiting orders on this screen that staff can
  // accept now (each has its Accept button here); it never reads as the day's total. A tab number
  // does read as the total for what the tab filters, so it shows only when it is that total.
  const awaitingCount = state.kind === "Ready" ? ordersAwaitingAcceptance(state.view) : 0;
  // M43: what arrived since the page loaded; opening an order clears its mark.
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    if (opened.size === 0) return;
    setFresh((current) =>
      [...opened].some((key) => current.has(key))
        ? new Set([...current].filter((key) => !opened.has(key)))
        : current,
    );
  }, [opened]);
  const sortedView = useMemo(
    () =>
      state.kind === "Ready"
        ? { ...state.view, items: awaitingFirst(state.view.items, ordersDay) }
        : null,
    [state, ordersDay],
  );
  // WP-2423 Q1: a background tab still shows how many orders wait for acceptance.
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\) /u, "");
    document.title = awaitingCount > 0 ? `(${awaitingCount}) ${base}` : base;
    return () => {
      document.title = base;
    };
  }, [awaitingCount]);
  useEffect(() => {
    if (state.kind !== "Loading" && restoreFocus.current) {
      restoreFocus.current = false;
      refreshButton.current?.focus();
    }
  }, [state]);
  const reload = (cursor: string | null) => {
    if (servingOrders.current.size > 0) return;
    // merchant-outage-recovery M102/M43: the same page reads again in place, keeping what it shows
    // (and staff's place and focus); a failed read leaves it on screen marked as not refreshed. Only
    // another page, or a page that never loaded, goes through Loading.
    if (state.kind === "Ready" && cursor === after) return refreshInPlace();
    restoreFocus.current = true;
    // WP-2423 Q6: a fresh read replaces the "could not be refreshed" notice from earlier polls.
    setStale("No");
    setState({ kind: "Loading" });
    setAfter(cursor);
    setRefresh((value) => value + 1);
  };
  /**
   * WP-2423: after an action on an order already shown (a recorded card-machine refund), reread
   * the page in place: the order stays open where it is, its lines and refund totals are reread,
   * and focus stays with staff instead of jumping to Refresh. A poll in flight read before the
   * action, so it is replaced. A failed reread keeps the view and says it could not be refreshed.
   */
  const refreshAfterServing = useRef(false);
  function refreshInPlace(): void {
    if (state.kind !== "Ready") return reload(after);
    // A serving command still in flight: read once it has finished, so the read neither cancels
    // nor races it (the poll waits for it the same way).
    if (servingOrders.current.size > 0) {
      refreshAfterServing.current = true;
      return;
    }
    background.current?.abort();
    const controller = new AbortController();
    background.current = controller;
    setLinesRevision((value) => value + 1);
    void readCurrentOrders(client, after, orderReference, controller.signal)
      .then((next) => {
        if (controller.signal.aborted) return;
        setStale("No");
        setUpdatedAt(Date.now());
        setState((previous) => refreshedOrderState(previous, next));
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setStale(isServerProblem(error) ? "ServerProblem" : "NoAnswer");
      })
      .finally(() => {
        if (background.current === controller) background.current = null;
      });
  }
  const filterShowCount =
    state.kind === "Ready"
      ? statusTabCount(state.view, after, {
          orderNumber: orderNumberSearch,
          type: typeFilter,
          channel: channelFilter,
          phase: phaseFilter,
          day: dayFilter,
          today,
        })
      : null;
  const filteredOrders = useMemo(() => {
    if (state.kind !== "Ready") return [];
    return filterCurrentOrderItems(state.view.items, {
      orderNumber: orderNumberSearch,
      type: typeFilter,
      channel: channelFilter,
      phase: phaseFilter,
      day: dayFilter,
      today,
    });
  }, [channelFilter, orderNumberSearch, phaseFilter, state, typeFilter, dayFilter, today]);
  const visibleOrderReferences = useMemo(
    () => new Set(filteredOrders.map((order) => order.orderReference)),
    [filteredOrders],
  );
  const hasOrderFilters =
    orderNumberSearch !== "" ||
    typeFilter !== "All" ||
    channelFilter !== "All" ||
    phaseFilter !== "All" ||
    dayFilter !== "Today";
  const clearOrderFilters = () => {
    setOrderNumberSearch("");
    setTypeFilter("All");
    setChannelFilter("All");
    setPhaseFilter("All");
    setDayFilter("Today");
  };
  const single = orderReference !== undefined;
  const detail = state.kind === "Ready" ? state.detail : undefined;
  // b22 review: staff arrived for a round whose dishes can no longer come off (taken off, started
  // or paid elsewhere meanwhile): its panel never opens, so the arrival is spent here, and a later
  // reload never opens that round's panel by surprise. Only once the order and its dishes are read.
  const arrivalSpent = (() => {
    if (arrivalRound === null || detail === undefined) return false;
    const order = detail.view.items.find((entry) => entry.orderReference === orderReference);
    const batch = order?.batches.find((entry) => entry.sequence === arrivalRound);
    return (
      order === undefined ||
      batch === undefined ||
      order.currentVersion === null ||
      !takeOffInLines(order, batch) ||
      removeRefusals[batch.orderBatchReference] !== undefined ||
      !detail.lines.items.some(
        (line) =>
          line.orderBatchReference === batch.orderBatchReference &&
          batch.unpaidRemovableItems.includes(line.orderItemReference),
      )
    );
  })();
  const arrivedNow = useRef(arrived);
  arrivedNow.current = arrived;
  useEffect(() => {
    if (arrivalSpent) arrivedNow.current();
  }, [arrivalSpent]);
  // M100: only a device with no network pauses Accept (see OrderAcceptanceAction).
  const [offline, setOffline] = useState(browserOffline);
  useEffect(() => {
    const update = () => setOffline(browserOffline());
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  /** One acceptance per round, kept until its outcome is known, so a retry is the same request. */
  const prepareAcceptance = (
    order: CurrentOrderQueue["items"][number],
    batch: CurrentOrderQueue["items"][number]["batches"][number],
    acceptedOrderVersion?: number,
  ) => {
    let operation =
      acceptedOrderVersion === undefined
        ? operations.current.get(batch.orderBatchReference)
        : undefined;
    if (!operation) {
      // An earlier round of this order was just accepted: the Order is now at the version that
      // acceptance returned, not the one this list loaded. Anything prepared before it for this
      // round names the old version, so it would only be refused as changed.
      operation = createOrderAcceptanceClient(fetcher).prepare({
        acceptanceReference: serviceOperationReference(),
        operationReference: serviceOperationReference(),
        orderReference: order.orderReference,
        orderBatchReference: batch.orderBatchReference,
        expectedOrderVersion: acceptedOrderVersion ?? order.currentVersion ?? 0,
      });
      operations.current.set(batch.orderBatchReference, operation);
    }
    return operation;
  };
  /**
   * merchant-outage-recovery M43: "Accept all" on To accept. The rounds shown are accepted one at
   * a time, each its own recorded, attributed acceptance with its own reference (no batch command),
   * and the list then reads again once. What could not be accepted is named.
   */
  const [acceptAll, setAcceptAll] = useState<{
    readonly running: boolean;
    readonly summary: string | null;
  }>({ running: false, summary: null });
  const acceptAllRunning = useRef(false);
  // WP-2423 (pickup-capacity-and-retry): rounds Accept all accepted, shown as accepted until the
  // list reads again (the rows used to offer Accept again for ~3 s after the summary).
  const [acceptedByAll, setAcceptedByAll] = useState<ReadonlySet<string>>(() => new Set());
  const acceptAllTargets =
    state.kind === "Ready" && phaseFilter === "AwaitingAcceptance" && !single
      ? awaitingFirst(filteredOrders, ordersDay).flatMap((order) =>
          order.batches
            .filter(
              (batch) =>
                acceptsInRow(order, batch, now) && !acceptedByAll.has(batch.orderBatchReference),
            )
            .map((batch) => ({
              order,
              batch,
              label:
                batch.sequence === 1
                  ? orderLabel(order, today)
                  : orderLabel(order, today) +
                    " · " +
                    t("round {sequence}", { sequence: billRoundNumber(order, batch) }),
            })),
        )
      : [];
  const runAcceptAll = async () => {
    if (acceptAllRunning.current || offline || servingOrders.current.size > 0) return;
    const targets = acceptAllTargets;
    if (targets.length === 0) return;
    acceptAllRunning.current = true;
    setAcceptAll({ running: true, summary: null });
    const accepted = new Set<string>();
    // Several paid rounds of one table can wait together; each acceptance moves the Order's
    // version forward, so a later round of the same order is sent at the version just returned.
    const versions = new Map<string, number>();
    const orders = new Set<string>();
    const notAccepted = new Set<string>();
    const check: string[] = [];
    const unknown: string[] = [];
    const refused: string[] = [];
    for (const target of targets) {
      const reference = target.batch.orderBatchReference;
      const orderReference = target.order.orderReference;
      orders.add(orderReference);
      try {
        const result = await prepareAcceptance(
          target.order,
          target.batch,
          versions.get(orderReference),
        ).execute(csrf);
        operations.current.delete(reference);
        unknownOutcomes.current.delete(reference);
        versions.set(orderReference, result.acceptedOrderVersion);
        accepted.add(reference);
      } catch (error) {
        notAccepted.add(orderReference);
        if (error instanceof OrderAcceptanceClientError && error.code === "Conflict") {
          operations.current.delete(reference);
          unknownOutcomes.current.delete(reference);
          check.push(target.label);
        } else if (error instanceof OrderAcceptanceClientError && error.code !== "OutcomeUnknown") {
          operations.current.delete(reference);
          unknownOutcomes.current.delete(reference);
          refused.push(target.label);
        } else {
          unknownOutcomes.current.add(reference);
          unknown.push(target.label);
        }
      }
    }
    // Counted in orders, as staff count them: a table with two rounds is one order, accepted only
    // when every round shown was.
    const count = orders.size;
    const acceptedCount = count - notAccepted.size;
    const parts = [
      ...(acceptedCount === count
        ? [
            count === 1
              ? t("Accepted {orders}.", { orders: targets[0]?.label ?? "" })
              : t("Accepted all {count} orders.", { count }),
          ]
        : count === 1
          ? []
          : [t("Accepted {accepted} of {count} orders.", { accepted: acceptedCount, count })]),
      ...(check.length === 0
        ? []
        : [
            check.length === 1
              ? t("{orders} changed since it was loaded: check it.", { orders: check[0] ?? "" })
              : t("{orders} changed since they were loaded: check each one.", {
                  orders: check.join(listSeparator()),
                }),
          ]),
      ...(refused.length === 0
        ? []
        : [
            refused.length === 1
              ? t("{orders} could not be accepted here: open it to see why.", {
                  orders: refused[0] ?? "",
                })
              : t("{orders} could not be accepted here: open each one to see why.", {
                  orders: refused.join(listSeparator()),
                }),
          ]),
      ...(unknown.length === 0
        ? []
        : [
            unknown.length === 1
              ? t(
                  "{orders}: the network dropped, so tap Accept on it again; it won't be accepted twice.",
                  { orders: unknown[0] ?? "" },
                )
              : t(
                  "{orders}: the network dropped, so tap Accept on each one again; none will be accepted twice.",
                  { orders: unknown.join(listSeparator()) },
                ),
          ]),
    ];
    acceptAllRunning.current = false;
    setAcceptedByAll((previous) => new Set([...previous, ...accepted]));
    setAcceptAll({ running: false, summary: parts.join(wordGap()) });
    refreshInPlace();
  };
  // M108: after a contact removal, the order is read again quietly (as the background read does).
  const rereadAfterContactRemoval = () => {
    void readCurrentOrders(client, after, orderReference, new AbortController().signal)
      .then((next) => {
        setUpdatedAt(Date.now());
        setState((previous) => refreshedOrderState(previous, next));
      })
      .catch(() => undefined);
  };
  const acceptAction = (
    order: CurrentOrderQueue["items"][number],
    batch: CurrentOrderQueue["items"][number]["batches"][number],
  ) => (
    <OrderAcceptanceAction
      key={batch.orderBatchReference}
      resumeUnknown={unknownOutcomes.current.has(batch.orderBatchReference)}
      csrf={csrf}
      closeWith={acceptanceCloseControl(batch)}
      orderNumber={acceptRoundNumber(order.orderNumber, batch.sequence)}
      paused={offline}
      held={acceptAll.running}
      accepted={acceptedByAll.has(batch.orderBatchReference)}
      operation={() => prepareAcceptance(order, batch)}
      onUnknown={() => unknownOutcomes.current.add(batch.orderBatchReference)}
      onRejected={() => {
        operations.current.delete(batch.orderBatchReference);
        unknownOutcomes.current.delete(batch.orderBatchReference);
      }}
      // WP-2423 M10: reread in place, so the reason acceptance was refused (refunded in full,
      // changed, ran out) stays on screen beside the button instead of being cleared by a reload.
      onChanged={refreshInPlace}
      onAccepted={() => {
        operations.current.delete(batch.orderBatchReference);
        unknownOutcomes.current.delete(batch.orderBatchReference);
        reload(after);
      }}
    />
  );
  const segments = [
    ["All", t("All")],
    ["AwaitingAcceptance", t("To accept")],
    ["InProgress", t("In progress")],
    ["Ready", t("Ready")],
    ["Fulfilled", t("Picked up / served")],
  ] as const;
  const segmentPhase = segments.some(([phase]) => phase === phaseFilter);
  const filtersApplied =
    (typeFilter !== "All" ? 1 : 0) +
    (channelFilter !== "All" ? 1 : 0) +
    (today !== null && dayFilter !== "Today" ? 1 : 0) +
    (segmentPhase ? 0 : 1);
  const openOrder = (order: CurrentOrderQueue["items"][number]) =>
    setOpened(new Set([order.orderReference]));
  const chips = (
    legend: string,
    value: string,
    choose: (value: string) => void,
    options: readonly (readonly [string, string])[],
  ) => (
    <fieldset className="order-filter__group">
      <legend>{legend}</legend>
      <div className="order-filter__chips">
        {options.map(([option, label]) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            onClick={() => choose(option)}
          >
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  );
  return (
    <PhonePaymentStoppedContext.Provider value={phoneStoppedRounds}>
      <WorkspacePage
        className="orders-page"
        back={
          single ? (
            <Link
              to={{
                pathname: "/operations/orders",
                // The list as staff left it, when they came from it.
                search: ordersListSearch(readOrdersListSearch(listSearchFromLink(location.state))),
              }}
            >
              <span aria-hidden="true">←</span> {t("All orders")}
            </Link>
          ) : null
        }
        title={
          single
            ? detail === undefined
              ? t("Order")
              : t("Order {orderNumber}", { orderNumber: orderLabel(detail.order, businessDay) })
            : t("Orders")
        }
        meta={
          single ? (
            detail === undefined ? (
              storeLabel
            ) : (
              `${orderTypeLabel[detail.order.orderType]} · ${orderChannelLabel(orderChannel(detail.order))}`
            )
          ) : state.kind === "Ready" ? (
            <OrdersSummaryLine
              parts={ordersSummaryParts(state.view, today, awaitingCount, ordersDay)}
            />
          ) : null
        }
        status={
          updatedAt === null ? null : (
            <span className="orders-page__updated">
              {t("Updated {time}", {
                time: storeTime(new Date(updatedAt).toISOString(), timeZone),
              })}
            </span>
          )
        }
        actions={
          <>
            <button
              ref={refreshButton}
              type="button"
              className="orders-page__quiet"
              aria-label={single ? t("Refresh order") : t("Refresh orders")}
              onClick={() => reload(null)}
              disabled={state.kind === "Loading" || servingBusy}
            >
              {t("Refresh")}
            </button>
            <button
              type="button"
              aria-pressed={soundOn}
              className="order-sound-toggle"
              onClick={toggleSound}
            >
              <SoundIcon on={soundOn} />
              {soundOn ? t("Sound on") : t("Sound off")}
            </button>
          </>
        }
      >
        <>
          {state.kind === "Ready" ? (
            <CurrentOrderQueueRows
              single={single}
              pageLink={(order) => (
                <Link
                  className="order-panel__page-link"
                  to={`/operations/orders/${order.orderReference}`}
                  state={{ ordersListSearch: listSearch }}
                >
                  {t("Open full page")}
                </Link>
              )}
              view={sortedView ?? state.view}
              fresh={fresh}
              timeZone={timeZone}
              now={now}
              paymentPosition={detail?.paymentPosition}
              paymentPositions={positions}
              records={
                detail === undefined
                  ? records
                  : new Map([[detail.order.orderReference, detail.record]])
              }
              itemRefunds={
                detail === undefined
                  ? itemRefunds
                  : new Map([[detail.order.orderReference, batchesRefundedEarlier(detail)]])
              }
              expanded={expanded}
              visibleOrderReferences={visibleOrderReferences}
              before={
                <>
                  {/* WP-2423 store-service-controls (v15 M30 live check): the Store's pause and its
                    5-minute warning come first, above the earlier days' orders that need
                    attention, so staff see on the first screen that guests can't order. */}
                  {single ? null : (
                    <>
                      <PaidOrderSwitchLine csrf={csrf} {...(fetcher ? { fetcher } : {})} />
                      {pauseStoreReference === undefined ? null : (
                        <PauseOrderingControl
                          csrf={csrf}
                          storeReference={pauseStoreReference}
                          fetcher={fetcher}
                        />
                      )}
                      {state.view.pickupHour === undefined ? null : (
                        <PickupHourNoticeLine notice={state.view.pickupHour} timeZone={timeZone} />
                      )}
                    </>
                  )}
                  {released !== null ? (
                    <p className="order-queue-released" role="status">
                      {released}
                    </p>
                  ) : null}
                  {state.view.unreadable.length > 0 ? (
                    <p className="order-queue-stale" role="alert">
                      {state.view.unreadable.length === 1 &&
                      state.view.unreadable[0]?.orderNumber != null
                        ? t(
                            "Order {number} can't be shown here right now. The other orders are up to date. Tell the store's owner.",
                            { number: state.view.unreadable[0].orderNumber },
                          )
                        : t(
                            "{count} orders can't be shown here right now. The other orders are up to date. Tell the store's owner.",
                            { count: String(state.view.unreadable.length) },
                          )}
                    </p>
                  ) : null}
                  {!soundOn && !single && awaitingCount > 0 ? (
                    <div className="order-sound-notice" role="status">
                      <p>
                        {soundResumes
                          ? t("Sound turns back on at your next tap on this screen.")
                          : t("Sound is off. New orders won't ring on this screen.")}
                      </p>
                      {soundResumes ? null : (
                        <button type="button" onClick={toggleSound}>
                          {t("Turn sound on")}
                        </button>
                      )}
                    </div>
                  ) : null}
                  {acceptAllTargets.length >= 2 || acceptAll.summary !== null ? (
                    <div className="order-accept-all">
                      {acceptAllTargets.length >= 2 ? (
                        <button
                          type="button"
                          disabled={acceptAll.running || offline || servingBusy}
                          onClick={() => void runAcceptAll()}
                        >
                          {acceptAll.running
                            ? t("Accepting…")
                            : t("Accept all {count}", { count: acceptAllTargets.length })}
                        </button>
                      ) : null}
                      <SlowWaitNotice busy={acceptAll.running} />
                      {acceptAll.summary === null ? null : <p role="status">{acceptAll.summary}</p>}
                    </div>
                  ) : null}
                  {stale === "No" ? null : (
                    <p className="order-queue-stale" role="status">
                      {stale === "ServerProblem"
                        ? floorServerProblemText + wordGap() + t("Showing the last update.")
                        : t(
                            "Orders could not be refreshed. Showing the last update; retrying automatically.",
                          )}
                    </p>
                  )}
                  {single ? null : (
                    <OrderAttention
                      view={state.view}
                      today={businessDay}
                      onOpen={openOrder}
                      onShowHeld={() => setPhaseFilter("OutageHeld")}
                    />
                  )}
                  {single ? null : (
                    <div className="order-toolbar">
                      {/* Figma v2: the statuses staff switch between most, with how many are here. */}
                      <div
                        className="order-status-filters"
                        role="group"
                        aria-label={t("Show orders")}
                      >
                        {segments.map(([phase, label]) => {
                          const counted = statusTabCount(state.view, after, {
                            orderNumber: orderNumberSearch,
                            type: typeFilter,
                            channel: channelFilter,
                            phase,
                            day: dayFilter,
                            today,
                          });
                          // Batch 63 (F21, v15: "To accept" had no number while the header said
                          // "1 to accept"): with more pages, To accept still says the header's count.
                          const count =
                            counted === null &&
                            phase === "AwaitingAcceptance" &&
                            after === null &&
                            orderNumberSearch.trim() === "" &&
                            typeFilter === "All" &&
                            channelFilter === "All"
                              ? awaitingCount
                              : counted;
                          return (
                            <button
                              key={phase}
                              type="button"
                              aria-pressed={phaseFilter === phase}
                              onClick={() => setPhaseFilter(phase)}
                              // Batch 63 (F21): on a phone the tabs scroll sideways in their own row;
                              // a tab reached by Tab is brought fully into it, ring and all.
                              onFocus={(event) =>
                                event.currentTarget.scrollIntoView?.({
                                  block: "nearest",
                                  inline: "nearest",
                                })
                              }
                            >
                              {label}
                              {count === null ? null : (
                                <span className="order-status-filters__count">{count}</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                      <div className="order-toolbar__tools">
                        <div className="order-filter">
                          <button
                            ref={filterButton}
                            type="button"
                            className="order-filter__toggle"
                            aria-expanded={filtersOpen}
                            aria-controls="order-filter-panel"
                            onClick={() => setFiltersOpen((value) => !value)}
                          >
                            {t("Filter")}
                            {filtersApplied === 0 ? null : (
                              <span className="order-filter__applied">{filtersApplied}</span>
                            )}
                          </button>
                          {filtersOpen ? (
                            <div
                              id="order-filter-panel"
                              ref={filterPanel}
                              className="order-filter__panel"
                              role="dialog"
                              aria-label={t("Filter orders on this page")}
                              onKeyDown={(event) => {
                                if (event.key !== "Escape") return;
                                event.stopPropagation();
                                closeFilters();
                              }}
                            >
                              <div className="order-filter__head">
                                <h2>{t("Filter")}</h2>
                                <button
                                  type="button"
                                  className="order-panel__close"
                                  onClick={closeFilters}
                                >
                                  <span aria-hidden="true">×</span>
                                  <span className="visually-hidden">{t("Close filters")}</span>
                                </button>
                              </div>
                              {today === null
                                ? null
                                : chips(
                                    t("Date"),
                                    dayFilter,
                                    (value) => setDayFilter(value === "All" ? "All" : "Today"),
                                    [
                                      ["Today", t("Today")],
                                      ["All", t("All days")],
                                    ],
                                  )}
                              {chips(t("Order type"), typeFilter, setTypeFilter, [
                                ["All", t("All types")],
                                ["DineIn", t("Dine-in")],
                                ["Pickup", t("Pickup")],
                              ])}
                              {chips(t("Channel"), channelFilter, setChannelFilter, [
                                ["All", t("All channels")],
                                // Batch 63 (F30): only the channels this store's orders come in by
                                // (and the one chosen), never one it does not use.
                                ...orderChannelFilterOptions
                                  .filter(
                                    (option) =>
                                      option.value === channelFilter ||
                                      state.view.items.some(
                                        (order) => orderChannel(order) === option.value,
                                      ),
                                  )
                                  .map((option) => [option.value, option.label] as const),
                              ])}
                              {chips(t("Order status"), phaseFilter, setPhaseFilter, [
                                ["All", t("All statuses")],
                                ["Submitted", t("Submitted")],
                                ["Accepted", t("Accepted")],
                                ["Rejected", t("Rejected")],
                                ["Cancelled", t("Cancelled")],
                                ["OutageHeld", t("Taken offline — needs a decision")],
                                ["Expired", t("Expired · refunded")],
                                ["AwaitingPayment", t("Awaiting payment")],
                                ["NotCollected", t("Not collected")],
                                ["ReEntered", t("Paid on paper · entered again")],
                              ])}
                              <p className="order-filter__scope">
                                {t("Filters look only at the orders loaded on this page.")}
                              </p>
                              <div className="order-filter__actions">
                                <button
                                  type="button"
                                  onClick={clearOrderFilters}
                                  disabled={!hasOrderFilters}
                                >
                                  {t("Clear filters")}
                                </button>
                                <button
                                  type="button"
                                  className="order-filter__show"
                                  onClick={closeFilters}
                                >
                                  {/* Batch 63 (F23, v15: "Show 96 orders" beside "All 131"): the
                                    tab's own count for the same filters. */}
                                  {(filterShowCount ?? filteredOrders.length) === 1
                                    ? t("Show 1 order")
                                    : t("Show {count} orders", {
                                        count: filterShowCount ?? filteredOrders.length,
                                      })}
                                </button>
                              </div>
                            </div>
                          ) : null}
                        </div>
                        <input
                          className="order-toolbar__search"
                          type="search"
                          aria-label={t("Exact order number")}
                          placeholder={t("Search order number")}
                          value={orderNumberSearch}
                          maxLength={40}
                          autoComplete="off"
                          onChange={(event) => setOrderNumberSearch(event.target.value)}
                        />
                      </div>
                    </div>
                  )}
                  {!single && state.view.items.length > 0 && filteredOrders.length === 0 ? (
                    <StatePanel heading={t("No orders match these filters")} status>
                      <p>
                        {t(
                          "Filters look only at the orders loaded on this page. Clear the filters, or look for older orders on the next page.",
                        )}
                      </p>
                    </StatePanel>
                  ) : null}
                </>
              }
              after={(() => {
                if (single) return null;
                // Orders v2 (Owner 2026-10-26): the count and the pager speak only where they add
                // something — history (all days, an older page), a filtered view, or a busy day whose
                // earlier orders run onto the next page. Today's view that fits says nothing.
                const history = today === null || dayFilter === "All" || after !== null;
                const todaySpills = !history && todayContinuesOnNextPage(state.view, today);
                const pager =
                  (history || todaySpills) && state.view.nextAfterOrderReference !== null;
                if (!history && !todaySpills && !hasOrderFilters) return null;
                return (
                  <div className="order-paging">
                    <p className="order-queue-filter-count" aria-live="polite">
                      {todaySpills && !hasOrderFilters
                        ? t("Today's earlier orders are on the next page.")
                        : orderCountText({
                            shown: filteredOrders.length,
                            total: viewOrderCount(
                              state.view.items,
                              orderNumberSearch,
                              dayFilter,
                              today,
                            ),
                            filtered: hasOrderFilters,
                            olderPage: after !== null,
                            morePages: state.view.nextAfterOrderReference !== null,
                          })}
                    </p>
                    {hasOrderFilters ? (
                      <button type="button" onClick={clearOrderFilters}>
                        {t("Clear order filters")}
                      </button>
                    ) : null}
                    {after !== null ? (
                      <button type="button" onClick={() => reload(null)} disabled={servingBusy}>
                        {t("First page")}
                      </button>
                    ) : null}
                    {pager ? (
                      <button
                        type="button"
                        disabled={servingBusy}
                        onClick={() => reload(state.view.nextAfterOrderReference)}
                      >
                        {t("Next page")}
                      </button>
                    ) : null}
                  </div>
                );
              })()}
              detail={(order, open, roundHead) => (
                <CurrentOrderDetails
                  revision={linesRevision}
                  fetcher={fetcher}
                  lines={
                    detail !== undefined ? (
                      <>
                        <PickupContactPanel
                          contact={detail.pickupContact}
                          timeZone={timeZone}
                          orderReference={detail.order.orderReference}
                          csrf={csrf}
                          fetcher={fetcher}
                          onRemoved={rereadAfterContactRemoval}
                        />
                        <LiveOnlineRefundNote
                          order={detail.order}
                          position={detail.paymentPosition}
                          fetcher={fetcher}
                        />
                        <CompRecordsNote
                          detail={detail}
                          timeZone={timeZone}
                          undo={{ csrf, fetcher, onSettled: () => reload(after) }}
                        />
                        <WithRoundPhones
                          csrf={csrf}
                          diningSessionReference={detail.order.diningSessionReference}
                          fetcher={fetcher}
                        >
                          {(phones) => (
                            <TableRefundReasonsContext.Consumer>
                              {(refundReasons) => (
                                <CurrentOrderLines
                                  lines={detail.lines}
                                  cancelledBatches={storeCancelledBatches(detail.view)}
                                  refusedBatches={storeRefusedBatches(detail.view)}
                                  unpaidCancelledBatches={unpaidCancelledBatches(detail.view)}
                                  failedPaymentBatches={failedPaymentBatches(detail.view)}
                                  phoneStoppedBatches={phoneStoppedBatches(detail.view)}
                                  removedItems={removedUnpaidItems(detail.view)}
                                  soldOutItems={soldOutRemovedItems(detail.view)}
                                  removedFromBillMinor={detail.order.tableBill?.removedMinor}
                                  waitingBatches={waitingForStaffBatches(detail.view)}
                                  refundRows={orderRefundRows(
                                    detail.order,
                                    detail.lines,
                                    detail.paymentPosition,
                                    detail.record,
                                    (at) => orderWhen(at, timeZone, businessDay),
                                    refundReasons,
                                  )}
                                  billRounding={orderBill(detail.order)}
                                  tableTaken={orderTableTaken(detail.order)}
                                  counterCashRoundingMinor={orderCounterCashRoundingMinor(
                                    detail.order,
                                  )}
                                  rounds={
                                    detail.order.orderType === "DineIn"
                                      ? {
                                          batches: detail.order.batches,
                                          head: roundHead,
                                          timeZone,
                                          today: businessDay,
                                          phones,
                                          number: (batch) => billRoundNumber(order, batch),
                                          // b22: under the round's dishes, as on Tables.
                                          action: (batch) =>
                                            roundTakeOff(
                                              order,
                                              batch,
                                              detail.lines.items,
                                              orderBill(detail.order)?.rounds?.get(
                                                batch.orderBatchReference,
                                              )?.totalMinor,
                                            ),
                                        }
                                      : undefined
                                  }
                                  refundCheck={{
                                    orderReference: order.orderReference,
                                    csrf,
                                    fetcher,
                                    onChecked: () => reload(after),
                                  }}
                                />
                              )}
                            </TableRefundReasonsContext.Consumer>
                          )}
                        </WithRoundPhones>
                      </>
                    ) : open ? (
                      <>
                        <QueuedOrderLines
                          orderReference={order.orderReference}
                          client={client}
                          revision={linesRevision}
                          roundHead={roundHead}
                          roundAction={(batch, read, loading) =>
                            roundTakeOff(
                              order,
                              batch,
                              read?.lines.items,
                              read === undefined
                                ? undefined
                                : orderBill(read.order)?.rounds?.get(batch.orderBatchReference)
                                    ?.totalMinor,
                              loading,
                            )
                          }
                          timeZone={timeZone}
                          today={businessDay}
                          batches={order.batches}
                          roundNumber={(batch) => billRoundNumber(order, batch)}
                          onDetail={(read) => {
                            setPositions((current) =>
                              current.get(order.orderReference) === read.paymentPosition
                                ? current
                                : new Map(current).set(order.orderReference, read.paymentPosition),
                            );
                            setRecords((current) =>
                              new Map(current).set(order.orderReference, read.record),
                            );
                            const refunded = batchesRefundedEarlier(read);
                            setItemRefunds((current) =>
                              sameSet(current.get(order.orderReference), refunded)
                                ? current
                                : new Map(current).set(order.orderReference, refunded),
                            );
                          }}
                          refundCheck={{
                            orderReference: order.orderReference,
                            csrf,
                            fetcher,
                            onChecked: () => reload(after),
                          }}
                        />
                      </>
                    ) : null
                  }
                  order={order}
                  csrf={csrf}
                  locked={servingBusy}
                  onChanged={refreshInPlace}
                  onBusy={(busy) => {
                    if (busy) servingOrders.current.add(order.orderReference);
                    else servingOrders.current.delete(order.orderReference);
                    setServingBusy(servingOrders.current.size > 0);
                    if (servingOrders.current.size === 0 && refreshAfterServing.current) {
                      refreshAfterServing.current = false;
                      refreshInPlace();
                    }
                  }}
                />
              )}
              rowAction={
                single
                  ? undefined
                  : (order) => {
                      const batches = order.batches.filter((batch) =>
                        acceptsInRow(order, batch, now ?? Date.now()),
                      );
                      if (batches.length > 0)
                        return (
                          <fieldset disabled={servingBusy}>
                            {batches.map((batch) => acceptAction(order, batch))}
                          </fieldset>
                        );
                      // Orders v2: a counter order to charge opens the order, where the payment is
                      // recorded with its amount.
                      if (
                        order.canRecordCardMachinePayment &&
                        counterAwaitingCardMachine(order, now ?? Date.now())
                      )
                        return (
                          <button
                            type="button"
                            className="order-next-fill"
                            onClick={() => openOrder(order)}
                          >
                            {/* A paper order was paid then: its payment is recorded, never charged. */}
                            {order.counter?.recordedAfterOutage
                              ? t("Record paper payment")
                              : t("Charge")}
                          </button>
                        );
                      // Orders v2: an accepted pickup is handed over on Pickup (the code is checked there).
                      return handoverReady(order, now ?? Date.now()) ? (
                        <HandoverLink order={order} className="order-next-text" />
                      ) : null;
                    }
              }
              action={(order, batch) => (
                <>
                  {actionDone[batch.orderBatchReference] !== undefined ? (
                    <p role="status" className="order-action-done">
                      {actionDone[batch.orderBatchReference]}
                    </p>
                  ) : null}
                  {
                    // WP-2423 (2026-10-16): an ended earlier-day Order still holding stock.
                    heldStockStep(order, batch) ? (
                      <fieldset disabled={servingBusy}>
                        <HeldStockReleaseAction
                          key={"held-" + batch.orderBatchReference}
                          order={order}
                          csrf={csrf}
                          fetcher={fetcher}
                          onSettled={(outcome) => {
                            // WP-2423 (2026-10-16 v15): confirm the release; the reread then drops
                            // the order from "still holding stock".
                            if (outcome === "Released")
                              setReleased(
                                heldStockReleasedText(
                                  order,
                                  order.businessDate === null
                                    ? null
                                    : businessDateLabel(order.businessDate, businessDay),
                                ),
                              );
                            reload(after);
                          }}
                        />
                      </fieldset>
                    ) : // WP-2423 (v15 751dd768): a sent counter order not paid yet is charged and
                    // recorded here too (the counter page may have been reloaded or closed).
                    counterPaymentStep(order, batch) ? (
                      <fieldset disabled={servingBusy}>
                        <StaffRoundPaymentAction
                          key={"counter-pay-" + batch.orderBatchReference}
                          subject="order"
                          label={
                            order.counter?.recordedAfterOutage
                              ? t("Record the paper order's payment")
                              : t("Take payment")
                          }
                          csrf={csrf}
                          fetcher={fetcher}
                          orderReference={order.orderReference}
                          orderBatchReference={batch.orderBatchReference}
                          amountDueMinor={order.counter?.amountDueMinor ?? null}
                          payBy={order.counter?.payBy ?? null}
                          loadAmountDue={(signal) =>
                            client
                              .loadDetail(order.orderReference, signal)
                              .then((detail) => detail.order.counter?.amountDueMinor ?? null)
                          }
                          recordedAfterOutage={order.counter?.recordedAfterOutage ?? false}
                          timeZone={timeZone}
                          onRecorded={() => reload(after)}
                        />
                        {/* WP-2423 M127: a guest who isn't paying: cancel it, items back to stock. */}
                        {order.counter?.canCancelUnpaid === true &&
                        order.currentVersion !== null ? (
                          <CounterCancelAction
                            orderReference={order.orderReference}
                            orderBatchReference={batch.orderBatchReference}
                            orderNumber={order.orderNumber}
                            expectedOrderVersion={order.currentVersion}
                            csrf={csrf}
                            {...(fetcher === undefined ? {} : { fetcher })}
                            onCancelled={() => reload(after)}
                          />
                        ) : null}
                      </fieldset>
                    ) : // WP-2423 D5: an unpaid round staff entered is recorded as paid here too. The list
                    // leaves its amount out (the one-order read builds it when the form is opened).
                    staffRoundPaymentStep(order, batch) && batch.staffRound != null ? (
                      <fieldset disabled={servingBusy}>
                        <StaffRoundPaymentAction
                          key={"round-pay-" + batch.orderBatchReference}
                          csrf={csrf}
                          fetcher={fetcher}
                          orderReference={order.orderReference}
                          orderBatchReference={batch.orderBatchReference}
                          amountDueMinor={batch.staffRound.amountDueMinor}
                          loadAmountDue={(signal) =>
                            client
                              .loadDetail(order.orderReference, signal)
                              .then(
                                (detail) =>
                                  detail.order.batches.find(
                                    (entry) =>
                                      entry.orderBatchReference === batch.orderBatchReference,
                                  )?.staffRound?.amountDueMinor ?? null,
                              )
                          }
                          recordedAfterOutage={batch.staffRound.recordedAfterOutage}
                          timeZone={timeZone}
                          onRecorded={() => reload(after)}
                        />
                      </fieldset>
                    ) : guestRoundPaymentStep(order, batch) ? (
                      <fieldset disabled={servingBusy}>
                        <StaffRoundPaymentAction
                          key={"guest-round-pay-" + batch.orderBatchReference}
                          label={t("Take payment at the table")}
                          csrf={csrf}
                          fetcher={fetcher}
                          orderReference={order.orderReference}
                          orderBatchReference={batch.orderBatchReference}
                          amountDueMinor={null}
                          loadRoundDue={(signal) =>
                            createCounterOrderClient(csrf, fetcher ?? fetch).previewRoundPayment(
                              order.orderReference,
                              batch.orderBatchReference,
                              signal,
                            )
                          }
                          stopPhonePayment={(signal) =>
                            createCounterOrderClient(csrf, fetcher ?? fetch).stopRoundPhonePayment(
                              order.orderReference,
                              batch.orderBatchReference,
                              signal,
                            )
                          }
                          payBy={batch.paymentDue?.cancelsAt ?? null}
                          phonePaymentStopped={batch.paymentDue?.phonePaymentStopped === true}
                          recordedAfterOutage={false}
                          timeZone={timeZone}
                          onRecorded={() => reload(after)}
                        />
                      </fieldset>
                    ) : cardMachineRefundStep(order, batch) ? (
                      <fieldset disabled={servingBusy}>
                        <CardMachineRefundAction
                          key={"card-refund-" + batch.orderBatchReference}
                          order={order}
                          batch={batch}
                          owedMinor={cardMachineOwed(order)}
                          csrf={csrf}
                          fetcher={fetcher}
                          onSettled={refreshInPlace}
                        />
                      </fieldset>
                    ) : // b22: taking dishes off the bill sits under the round's dishes (roundTakeOff).
                    takeOffInLines(order, batch) ? null : !batch.canRequestAcceptance &&
                      (batch.canCancel ||
                        batch.canCancelItems ||
                        batch.canCantMake ||
                        batch.canKeep) ? (
                      <fieldset disabled={servingBusy} className="order-cancel-actions">
                        {/* DEC-PAID-ORDER-AUTO-ACCEPT: stops a pickup's automatic refund. */}
                        {batch.canKeep ? (
                          <MakingByHandAction
                            key={"keep-" + batch.orderBatchReference}
                            order={order}
                            batch={batch}
                            csrf={csrf}
                            fetcher={fetcher}
                            onSettled={settledWith(batch.orderBatchReference)}
                            failure={actionFailed[batch.orderBatchReference] ?? null}
                            onFailed={failedWith(batch.orderBatchReference)}
                          />
                        ) : null}
                        {batch.canCantMake ? (
                          <CantMakeRefundAction
                            key={"cant-make-" + batch.orderBatchReference}
                            order={order}
                            batch={batch}
                            csrf={csrf}
                            fetcher={fetcher}
                            onSettled={settledWith(batch.orderBatchReference)}
                          />
                        ) : batch.canCancel ? (
                          <StaffOrderCancelAction
                            key={batch.orderBatchReference + ":" + String(order.currentVersion)}
                            order={order}
                            batch={batch}
                            csrf={csrf}
                            fetcher={fetcher}
                            onSettled={() => reload(after)}
                          />
                        ) : null}
                        {/* WP-2423 Q6 step 2: items are chosen from the order's lines (order detail). */}
                        {!batch.canCancelItems ? null : detail !== undefined ? (
                          <StaffItemCancelAction
                            key={
                              "items-" +
                              batch.orderBatchReference +
                              ":" +
                              String(order.currentVersion)
                            }
                            order={order}
                            batch={batch}
                            lines={detail.lines.items}
                            csrf={csrf}
                            fetcher={fetcher}
                            onSettled={() => reload(after)}
                          />
                        ) : (
                          <Link
                            className="order-cancel-items-link"
                            to={`/operations/orders/${order.orderReference}`}
                            state={{ ordersListSearch: listSearch }}
                          >
                            {t("Cancel items")}
                          </Link>
                        )}
                      </fieldset>
                    ) : batch.canRequestAcceptance ? (
                      <fieldset disabled={servingBusy}>
                        {order.acceptanceHold !== null &&
                        order.acceptanceHold.orderBatchReference === batch.orderBatchReference ? (
                          // WP-2423 Q9-G1: paid during an outage — accept or refund.
                          <AcceptanceHoldDecision
                            order={order}
                            hold={order.acceptanceHold}
                            csrf={csrf}
                            timeZone={timeZone}
                            fetcher={fetcher}
                            onSettled={() => reload(after)}
                            accept={
                              <OrderAcceptanceAction
                                key={batch.orderBatchReference}
                                resumeUnknown={unknownOutcomes.current.has(
                                  batch.orderBatchReference,
                                )}
                                paused={offline}
                                held={acceptAll.running}
                                accepted={acceptedByAll.has(batch.orderBatchReference)}
                                csrf={csrf}
                                closeWith="RefundInstead"
                                orderNumber={acceptRoundNumber(order.orderNumber, batch.sequence)}
                                operation={() => {
                                  let operation = operations.current.get(batch.orderBatchReference);
                                  if (!operation) {
                                    operation = createOrderAcceptanceClient(fetcher).prepare({
                                      acceptanceReference: serviceOperationReference(),
                                      operationReference: serviceOperationReference(),
                                      orderReference: order.orderReference,
                                      orderBatchReference: batch.orderBatchReference,
                                      expectedOrderVersion: order.currentVersion ?? 0,
                                    });
                                    operations.current.set(batch.orderBatchReference, operation);
                                  }
                                  return operation;
                                }}
                                onUnknown={() =>
                                  unknownOutcomes.current.add(batch.orderBatchReference)
                                }
                                onRejected={() => {
                                  operations.current.delete(batch.orderBatchReference);
                                  unknownOutcomes.current.delete(batch.orderBatchReference);
                                }}
                                onChanged={refreshInPlace}
                                onAccepted={() => {
                                  operations.current.delete(batch.orderBatchReference);
                                  unknownOutcomes.current.delete(batch.orderBatchReference);
                                  reload(after);
                                }}
                              />
                            }
                          />
                        ) : (
                          <>
                            {acceptAction(order, batch)}
                            {/* v15 2026-11-01: a Store that can't make it refuses and refunds here. */}
                            {/* WP-2423 M10/M14: whoever may accept may decline it, refunded in full. */}
                            {batch.canCantMake && !batch.canCancel ? (
                              <div className="order-cancel-actions">
                                <CantMakeRefundAction
                                  key={"cant-make-" + batch.orderBatchReference}
                                  order={order}
                                  batch={batch}
                                  csrf={csrf}
                                  fetcher={fetcher}
                                  onSettled={settledWith(batch.orderBatchReference)}
                                />
                              </div>
                            ) : batch.canCancel ? (
                              <div className="order-cancel-actions">
                                <StaffOrderCancelAction
                                  key={
                                    batch.orderBatchReference + ":" + String(order.currentVersion)
                                  }
                                  order={order}
                                  batch={batch}
                                  csrf={csrf}
                                  fetcher={fetcher}
                                  onSettled={() => reload(after)}
                                />
                              </div>
                            ) : null}
                          </>
                        )}
                      </fieldset>
                    ) : null
                  }
                  {/* WP-2423 abandoned payment: a manager cancels a round nobody paid for. */}
                  {batch.canCancelUnpaid ? (
                    <fieldset disabled={servingBusy}>
                      <UnpaidRoundCancelAction
                        key={
                          "unpaid-" + batch.orderBatchReference + ":" + String(order.currentVersion)
                        }
                        orderReference={order.orderReference}
                        orderBatchReference={batch.orderBatchReference}
                        roundNumber={billRoundNumber(order, batch)}
                        orderLabel={t("order {orderNumber}", { orderNumber: order.orderNumber })}
                        csrf={csrf}
                        fetcher={fetcher}
                        cardMachine={batch.staffRound != null}
                        paymentUnconfirmed={
                          batch.staffRound == null &&
                          batch.paymentDue?.status === "Awaiting" &&
                          isPaymentUnconfirmed(batch.paymentDue.cancelsAt, now)
                        }
                        onSettled={() => reload(after)}
                      />
                    </fieldset>
                  ) : null}
                </>
              )}
            />
          ) : (
            <StatePanel
              heading={
                state.kind === "Loading"
                  ? single
                    ? t("Loading order")
                    : t("Loading orders")
                  : state.kind === "PermissionDenied"
                    ? noAccessHeading
                    : state.kind === "NotFound"
                      ? t("Order not found")
                      : state.kind === "ServerProblem"
                        ? floorServerProblemHeading
                        : single
                          ? t("Order unavailable")
                          : t("Orders unavailable")
              }
              status
            >
              {state.kind === "PermissionDenied" ? (
                <NoAccessNotice />
              ) : (
                <p>
                  {state.kind === "Loading"
                    ? single
                      ? t("Reading the order…")
                      : t("Reading current orders…")
                    : state.kind === "NotFound"
                      ? t("This order is not at the selected Store.")
                      : state.kind === "ServerProblem"
                        ? floorServerProblemText
                        : browserOffline()
                          ? t(
                              "This device is offline. The orders show by themselves as soon as the network is back.",
                            )
                          : t(
                              "Orders can't be read right now. Retrying on its own; they show as soon as the connection is back.",
                            )}
                </p>
              )}
            </StatePanel>
          )}
        </>
      </WorkspacePage>
    </PhonePaymentStoppedContext.Provider>
  );
}

const orderRoute = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
/**
 * b22: the round a "Take dishes off round N" link from the Orders workbench carried (a round number,
 * never an object ID or code); null when the order was opened any other way.
 */
export function takeOffRoundFromLink(state: unknown): number | null {
  const round = (state as { takeOffRound?: unknown } | null)?.takeOffRound;
  return typeof round === "number" && Number.isInteger(round) && round >= 1 && round <= 999
    ? round
    : null;
}
/** The list's address a link to an order carried; "" when the order was opened any other way. */
function listSearchFromLink(state: unknown): string {
  const search =
    state !== null && typeof state === "object" && "ordersListSearch" in state
      ? state.ordersListSearch
      : "";
  return typeof search === "string" ? search : "";
}
/** WP-2423 OPS-ORDER-DETAIL at /operations/orders/:id. */
export function CurrentOrderDetailRoute(props: {
  readonly storeLabel: string;
  readonly csrf: string;
  readonly timeZone?: string | undefined;
  readonly fetcher?: typeof fetch | undefined;
}) {
  const id = useParams().id;
  return id === undefined || !orderRoute.test(id) ? (
    <WorkspacePage title={t("Order")} meta={props.storeLabel}>
      <StatePanel heading={t("Order not found")} status>
        <p>{t("This order link is not valid.")}</p>
        <Link to="/operations/orders">{t("All orders")}</Link>
      </StatePanel>
    </WorkspacePage>
  ) : (
    <CurrentOrderQueuePage key={id} {...props} orderReference={id} />
  );
}
