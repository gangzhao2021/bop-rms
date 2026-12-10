/** Merchant BFF routes: order queue, counter orders, card machine, cancellation, acceptance and close. Registered by createMerchantBffRouter (merchant-bff.ts). */
import type { MerchantBffRouterOptions } from "./merchant-bff-contract.js";
import { CounterCancellationError } from "./merchant-counter-order-cancellation.js";
import { retryTransactionConflict } from "./transaction-conflict-retry.js";
import { merchantFailureKind } from "./merchant-failure.js";
import {
  cookie,
  denied,
  exactHeader,
  failed,
  NO_STORE,
  noteFailure,
  rawHeaderValues,
  refundReadFailure,
  safeRead,
  sameOriginMutation,
} from "./merchant-bff-http.js";
import { CounterMenuError } from "./merchant-counter-menu.js";
import express, { type Response as ExpressResponse, type Router } from "express";
import { CounterOrderError } from "./merchant-counter-order.js";
import { StaffDiningRoundError } from "./merchant-staff-dining-round.js";
import { CardMachinePaymentCommandError } from "./merchant-card-machine-payment.js";
import { onePaperSlipSendAtATime } from "./merchant-paper-slip-sends.js";
import {
  cardMachinePaymentHttpErrors,
  paperPaidAtRefusal,
  paperPaidAtRefusalBody,
  recordPaperOrderPayment,
  splitPaperOrderPayment,
} from "./merchant-paper-order-payment.js";
import { recordPaperHandover, splitPaperHandover } from "./merchant-paper-order-handover.js";
import { CardMachineRefundCommandError } from "./merchant-card-machine-refund.js";
import { AcceptanceHoldRefundError } from "./merchant-order-acceptance-hold-refund.js";
import { StaffOrderCancellationError } from "./merchant-order-staff-cancellation.js";
import { PaidOrderAutoAcceptOffError, PaidOrderKeepError } from "./merchant-paid-order-watch.js";
import { UnpaidRoundCancellationError } from "./merchant-unpaid-round-cancellation.js";
import { EndedOrderStockReleaseError } from "./merchant-stock-holding-orders.js";
import { PickupContactRemovalError } from "./merchant-pickup-contact-removal.js";
import { StaffItemCancellationError } from "./merchant-order-item-staff-cancellation.js";
import { OrderCloseCommandError } from "./merchant-dining-order-close-command.js";
import { UnpaidDepartureError } from "./merchant-dining-unpaid-departure.js";
import { TablePaymentError } from "./merchant-dining-table-payment.js";
import { UnpaidItemRemovalError } from "./merchant-dining-unpaid-item-removal.js";
import { ItemCompError } from "./merchant-dining-item-comp.js";
import { ItemCompReversalError } from "./merchant-dining-item-comp-reversal.js";
import { MerchantOrderAcceptanceError } from "./merchant-order-acceptance-command.js";

type MerchantOrderQueueItem = Awaited<
  ReturnType<NonNullable<MerchantBffRouterOptions["orderQueue"]>>
>["items"][number];

/**
 * The Orders list reply (exported so acceptance parses the wire form with the screen's parser,
 * batch 78: the b77 screen refused Test Merchant 2's real first page).
 */
export function orderListResponse(
  view: Awaited<ReturnType<NonNullable<MerchantBffRouterOptions["orderQueue"]>>>,
  asked: {
    readonly dayCountAsked: boolean;
    readonly earlierCountAsked: boolean;
    readonly phoneStoppedAsked: boolean;
  },
) {
  const row = (item: MerchantOrderQueueItem) => orderQueueRow(item, asked.phoneStoppedAsked);
  // WP-2423 (2026-10-16 v15): earlier-day Orders listed with today's (first page only) are
  // returned apart from the page, which holds exactly the page size whenever a next page follows.
  return {
    earlierDayItems: view.items.filter((item) => item.earlierDay === true).map(row),
    items: view.items.filter((item) => item.earlierDay !== true).map(row),
    nextAfterOrderReference: view.nextAfterOrderReference,
    ...(view.paidOrderWatch === undefined ? {} : { paidOrderWatch: view.paidOrderWatch }),
    ...(view.pickupHour === undefined ? {} : { pickupHour: view.pickupHour }),
    // Batch 56: the Store's Orders on its current business day, when the server knows it, only to
    // a screen that asks for it (a tablet still running the earlier screen reads the list it
    // knows; its parser refuses fields it does not know).
    ...(typeof view.todayOrderCount === "number" && asked.dayCountAsked
      ? { todayOrderCount: view.todayOrderCount }
      : {}),
    // Batch 76: earlier days' unfinished Orders the first page left off, when asked.
    ...(typeof view.earlierDayNotListedCount === "number" && asked.earlierCountAsked
      ? { earlierDayNotListedCount: view.earlierDayNotListedCount }
      : {}),
  };
}

/** WP-2423 OPS-ORDER-DETAIL: the detail reply (exported so acceptance reads the wire form). */
export function orderDetailResponse(
  view: Awaited<ReturnType<NonNullable<MerchantBffRouterOptions["orderQueue"]>>>,
  item: MerchantOrderQueueItem,
  /** Batch 77: the screen reads the stopped-phone-payment mark (ordersPhoneStoppedHeader). */
  phoneStoppedAsked = false,
) {
  return {
    screenId: "OPS-ORDER-DETAIL",
    // The same Order row as the list (one mapping, so the two answers cannot drift apart).
    order: orderQueueRow(item, phoneStoppedAsked),
    lines: view.lines,
    // WP-2423: refunds of the online payment, when Payment's position could be read.
    paymentPosition: view.paymentPosition,
    // WP-2423 M163: money taken back on this order after a refund made by mistake (absent: not read).
    ...("moneyTakenBack" in view ? { moneyTakenBack: view.moneyTakenBack } : {}),
    // WP-2423 batch 70 review: a paper slip that took another amount (absent: not read).
    ...("paperSlipDifferences" in view ? { paperSlipDifferences: view.paperSlipDifferences } : {}),
    // WP-2423 Q10: the pickup customer's contact for this order (detail only).
    pickupContact:
      view.pickupContact === null
        ? null
        : view.pickupContact.status === "Available"
          ? {
              status: "Available",
              name: view.pickupContact.name,
              channel: view.pickupContact.channel,
              value: view.pickupContact.value,
            }
          : view.pickupContact.status === "Removed"
            ? {
                status: "Removed",
                removedAt: view.pickupContact.removedAt,
                because: view.pickupContact.because,
              }
            : { status: "NotGiven" },
    // WP-2423 M61: who accepted, handed over, took payment, cancelled, refunded and approved
    // (names as staff screens show them, never an identifier).
    record: view.record,
  };
}

/**
 * WP-2423: one Order as the Orders list, Home and the order detail answer it. The browser's
 * Orders/Home/detail parsers read this row; `tooling/e2e/merchant-bff-response-contract` runs this
 * mapping over the read model's full output and fails when a field the browser parses is dropped
 * (v15 2026-10-16: `awaitingAcceptanceSince` was, so no paid round ever showed its wait).
 */
/** A field of the order (or round) command a send names, as sent (checked by its own command). */
function fieldOf(command: unknown, name: string): unknown {
  return command !== null && typeof command === "object" && !Array.isArray(command)
    ? (command as Record<string, unknown>)[name]
    : undefined;
}
const operationOf = (command: unknown) => fieldOf(command, "operationReference");

/** Batch 56: a screen that reads the day's count asks for it (`X-Bop-Orders-Count: today`). */
export const ordersDayCountHeader = "x-bop-orders-count";
/**
 * Batch 76: a screen that says how many earlier days' unfinished Orders the first page could not
 * list asks for that count (`X-Bop-Orders-Earlier: count`); an earlier screen's parser refuses it.
 */
export const ordersEarlierCountHeader = "x-bop-orders-earlier";
/**
 * Batch 77: a screen that reads whether staff stopped a round's phone payment to take it at the
 * table asks for that mark (`X-Bop-Orders-Stopped: mark`); an earlier screen's parser refuses it.
 */
export const ordersPhoneStoppedHeader = "x-bop-orders-stopped";

function orderQueueRow(item: MerchantOrderQueueItem, phoneStoppedAsked = false) {
  return {
    orderReference: item.orderReference,
    orderNumber: item.orderNumber,
    orderType: item.orderType,
    // WP-2423 item 8 ⑤: the table's session (Orders shows which phone sent each round).
    diningSessionReference: item.diningSessionReference ?? null,
    // DEC-DINING-GUEST-TABLE-START: a guest started this table (sent only then).
    ...(item.startedByGuest === true ? { startedByGuest: true as const } : {}),
    // WP-2423 (M23): a dish in it sold out or came off the menu since it was ordered (only then).
    // b9: which reason the marked lines share (SoldOut, Hidden, ChoiceSoldOut) or Several.
    ...(item.soldOutNow === undefined ? {} : { soldOutNow: item.soldOutNow }),
    sourceChannel: item.sourceChannel,
    // WP-2423 Q21: the Store business day the Order belongs to (order numbers restart daily).
    businessDate: item.businessDate,
    // WP-2423 D4: the day it is listed under (today when an older table ordered today).
    listedBusinessDate: item.listedBusinessDate,
    // WP-2423 (2026-10-16): stock still set aside for an Order of an earlier day.
    heldStock: item.heldStock,
    earlierOpenPickup: item.earlierOpenPickup,
    submittedAt: item.submittedAt,
    initialBatchReference: item.initialBatchReference,
    canRequestAcceptance: item.canRequestAcceptance,
    unfulfillable: item.unfulfillable,
    pickupNotCollected: item.pickupNotCollected,
    acceptBy: item.acceptBy,
    // WP-2423 Q9-G1: paid while the Store was offline; held for a manager's decision.
    acceptanceHold: item.acceptanceHold,
    awaitingPayment: item.awaitingPayment,
    // WP-2423 Q7: a staff-taken counter order and its card-machine payment.
    counter: item.counter,
    // WP-2423 (v15 751dd768): what this person may do with the order's payment.
    canRecordCardMachinePayment: item.canRecordCardMachinePayment,
    canViewPayments: item.canViewPayments,
    // DEC-DINE-IN-PAY-LATER: a pay-later table's bill (owed, or what it paid).
    tableBill: item.tableBill,
    // WP-2423: what the Order was paid online (null for counter or unpaid orders).
    paidOnline: item.paidOnline,
    // WP-2423: refunds of that online payment (the detail's position) when it has any.
    paymentPosition: item.paymentPosition,
    batches: item.batches.map((batch) => ({
      orderBatchReference: batch.orderBatchReference,
      sequence: batch.sequence,
      acceptanceStatus: batch.acceptanceStatus,
      canRequestAcceptance: batch.canRequestAcceptance,
      canCancel: batch.canCancel,
      canCancelItems: batch.canCancelItems,
      // WP-2423 abandoned payment: a manager may cancel this unpaid round.
      canCancelUnpaid: batch.canCancelUnpaid,
      paymentDue:
        batch.paymentDue === null
          ? null
          : {
              status: batch.paymentDue.status,
              cancelsAt: batch.paymentDue.cancelsAt,
              // Batch 77: only on a round whose phone payment staff stopped, to a screen that asks.
              ...(batch.paymentDue.phonePaymentStopped === true && phoneStoppedAsked
                ? { phonePaymentStopped: true }
                : {}),
            },
      staffCancellation:
        batch.staffCancellation === null
          ? null
          : {
              reasonCode: batch.staffCancellation.reasonCode,
              cancelledAt: batch.staffCancellation.cancelledAt,
              refundStatus: batch.staffCancellation.refundStatus,
              refundMethod: batch.staffCancellation.refundMethod,
              refundAmountMinor: batch.staffCancellation.refundAmountMinor,
            },
      // WP-2423 Q7 slice 2: a round staff entered for the table and its card-machine payment.
      staffRound: batch.staffRound,
      // Batch 72 (DEC-UNPAID-ROUND-STAFF-PAYMENT): a guest's round staff took at the table on the
      // card machine or in cash, so Orders counts it with the order's other payments.
      paidWithStaff: batch.paidWithStaff,
      // WP-2423 (v15 2026-10-16): when this paid dine-in round, still waiting for staff, was
      // paid; Orders, Home and Tables warn at 5 and 10 minutes (it is never refunded on its own).
      awaitingAcceptanceSince: batch.awaitingAcceptanceSince,
      // DEC-PAID-ORDER-AUTO-ACCEPT: only where they apply, so a tablet at a Store without it keeps
      // reading the list it knows.
      ...(batch.acceptedAutomaticallyAt === undefined
        ? // WP-2423 M10/M14 (DEC-OWNER-DEFAULTS-2026-11-06 item 2): a paid batch still waiting,
          // which whoever may accept it may decline ("Can't make it"); sent only then.
          batch.canCantMake === true
          ? { canCantMake: true as const }
          : {}
        : {
            acceptedAutomaticallyAt: batch.acceptedAutomaticallyAt,
            canCantMake: batch.canCantMake === true,
            reachedKitchen: batch.reachedKitchen === true,
            kept: batch.kept === true,
            canKeep: batch.canKeep === true,
          }),
      ...(batch.notSentAutomatically === undefined
        ? {}
        : { notSentAutomatically: batch.notSentAutomatically }),
      // Orders v3 (Owner 2026-10-26): when the round was sent, shown with its items.
      submittedAt: batch.submittedAt,
      // DEC-DINE-IN-PAY-LATER (rule 19): dishes that can come off this unpaid round's bill,
      // and those taken off it.
      unpaidRemovableItems: batch.unpaidRemovableItems,
      unpaidRemovedItems: batch.unpaidRemovedItems,
      // b40: of those, the dishes taken off because they sold out (staff read why).
      unpaidSoldOutItems: batch.unpaidSoldOutItems,
      // WP-2423 item 8 ① segment 2: dishes a manager may comp or discount, and those comped.
      compableItems: batch.compableItems,
      compedItems: batch.compedItems,
      // Batch 70 (DEC-COMP-REVERSAL): comps undone on this round, beside their reversal.
      compReversals: batch.compReversals,
      // WP-2423 item 8 ⑤: a guest round waiting for staff OK, not on the bill (null otherwise).
      waitingForStaff:
        batch.waitingForStaff === undefined || batch.waitingForStaff === null
          ? null
          : { heldAt: batch.waitingForStaff.heldAt },
      // DEC-KITCHEN-ONE-TAP: how long the kitchen has had this round (null: it has not).
      ...(batch.kitchenReceivedAt === undefined
        ? {}
        : { kitchenReceivedAt: batch.kitchenReceivedAt }),
      // WP-2423 M04: a paid round accepted and still on its way to the kitchen (null once there),
      // and a paid pickup whose automatic refund did not go through.
      ...(batch.kitchenRelease === undefined ? {} : { kitchenRelease: batch.kitchenRelease }),
      ...(batch.automaticRefundLate === undefined
        ? {}
        : { automaticRefundLate: batch.automaticRefundLate }),
    })),
    currentPhase: item.currentPhase,
    currentVersion: item.currentVersion,
    // WP-2423: dine-in items ready at the pass and not yet served (the Home's count).
    ...(item.readyToServeItemCount === undefined
      ? {}
      : { readyToServeItemCount: item.readyToServeItemCount }),
    // WP-2423 (2026-10-18): dine-in portions the kitchen is remaking ("Being remade").
    ...(item.remakingItemCount === undefined ? {} : { remakingItemCount: item.remakingItemCount }),
    // WP-2423 (v15 2026-10-18): a pickup's kitchen state on the detail before Ordering records it.
    ...(item.kitchenPhase === undefined ? {} : { kitchenPhase: item.kitchenPhase }),
    observedAt: item.observedAt,
    // Orders v2 (Owner 2026-10-26): item names, the pickup name and the table, for the list row.
    // Never the pickup contact's phone or email (the order detail alone has them).
    summary: item.summary,
  };
}

export function installMerchantOrderRoutes(
  router: Router,
  options: MerchantBffRouterOptions,
): void {
  /**
   * WP-2423 batch 70 review (DEC-PAPER-SLIP-AMOUNT, runbook gap G5): the send said the paper order
   * was already made and handed over during the outage; it is recorded once the order is placed.
   * The order stands either way: not recorded, the answer says so and the page tells staff to
   * finish it on Kitchen and Pickup (or the table) as before.
   */
  const paperHandoverAnswer = async (
    handedOverAt: string | null,
    placed: {
      readonly orderReference: string;
      readonly orderBatchReference: string;
      readonly recordedAfterOutage: boolean;
    },
    auth: { readonly sessionCookie: unknown; readonly csrf: unknown },
    response: ExpressResponse,
  ) => {
    if (handedOverAt === null || !placed.recordedAfterOutage) return {};
    if (options.paperOrderHandover === undefined)
      return { handoverError: "handover_not_recorded" as const };
    return recordPaperHandover(options.paperOrderHandover, auth, placed, handedOverAt, (error) =>
      noteFailure(response, error),
    );
  };
  // WP-2423 OPS-ORDER-DETAIL: one Order of the selected Store with what was ordered.
  router.get("/orders/detail", safeRead(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant");
    const order = request.query.order;
    if (
      request.method !== "GET" ||
      request.body !== undefined ||
      sessionCookie === null ||
      Object.keys(request.query).some((key) => key !== "order") ||
      typeof order !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(order) ||
      rawHeaderValues(request, "origin").length > 1 ||
      rawHeaderValues(request, "sec-fetch-site").length !== 1
    ) {
      denied(response);
      return;
    }
    if (!options.orderQueue) {
      response.status(503).json({ error: "order_queue_unavailable" });
      return;
    }
    const orderQueue = options.orderQueue;
    // A deadlock with a concurrent pickup/order read (each fences several Orders) is retried.
    void retryTransactionConflict(() =>
      orderQueue({ sessionCookie, afterOrderReference: null, orderReference: order }),
    )
      .then((view) => {
        const item = view.items[0];
        if (item === undefined || view.lines === null) {
          response.status(404).json({ error: "order_not_found" });
          return;
        }
        response.json(
          orderDetailResponse(
            view,
            item,
            rawHeaderValues(request, ordersPhoneStoppedHeader).join() === "mark",
          ),
        );
      })
      .catch((error: unknown) => refundReadFailure(response, error));
  });

  // WP-2423 (reads-under-burst): whether anything changed among the Store's Orders since the
  // screen's last look, so Orders reads its whole list at once when a paid order arrives (an
  // opaque mark; the screen compares it, it names no Order).
  router.get("/orders/changes", safeRead(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant");
    if (
      request.method !== "GET" ||
      request.body !== undefined ||
      sessionCookie === null ||
      Object.keys(request.query).length > 0 ||
      rawHeaderValues(request, "origin").length > 1 ||
      rawHeaderValues(request, "sec-fetch-site").length !== 1
    ) {
      denied(response);
      return;
    }
    const orderChanges = options.orderChanges;
    if (!orderChanges) {
      response.status(503).json({ error: "order_queue_unavailable" });
      return;
    }
    void orderChanges({ sessionCookie })
      .then((changes) => {
        response.set("Cache-Control", "no-store").json({ schemaVersion: 1, mark: changes.mark });
      })
      .catch((error: unknown) => refundReadFailure(response, error));
  });

  router.get("/orders", safeRead(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant");
    const after = request.query.after;
    if (
      request.method !== "GET" ||
      request.body !== undefined ||
      sessionCookie === null ||
      Object.keys(request.query).some((key) => key !== "after") ||
      (after !== undefined &&
        (typeof after !== "string" ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(after))) ||
      rawHeaderValues(request, "origin").length > 1 ||
      rawHeaderValues(request, "sec-fetch-site").length !== 1
    ) {
      denied(response);
      return;
    }
    if (!options.orderQueue) {
      response.status(503).json({ error: "order_queue_unavailable" });
      return;
    }
    const orderQueue = options.orderQueue;
    const dayCountAsked = rawHeaderValues(request, ordersDayCountHeader).join() === "today";
    const earlierCountAsked = rawHeaderValues(request, ordersEarlierCountHeader).join() === "count";
    const phoneStoppedAsked = rawHeaderValues(request, ordersPhoneStoppedHeader).join() === "mark";
    // WP-2423: the Orders list and the pickup queue each fence several Orders in their own order;
    // on a first load they run together and may deadlock. The read is rerun (nothing committed);
    // a conflict that persists is "retry later", never a permission refusal.
    void retryTransactionConflict(() =>
      orderQueue({ sessionCookie, afterOrderReference: after ?? null }),
    )
      .then((view) => {
        response.json(
          orderListResponse(view, { dayCountAsked, earlierCountAsked, phoneStoppedAsked }),
        );
      })
      .catch((error: unknown) => refundReadFailure(response, error));
  });

  // WP-2423 Q7: the counter item picker — the pickup menu customers see now, under staff ordering.
  router.get("/counter/menu", safeRead(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant");
    if (
      request.method !== "GET" ||
      request.body !== undefined ||
      sessionCookie === null ||
      // WP-2423 Q7 slice 2: ?orderType=DineIn for a staff-entered table round.
      Object.keys(request.query).some((key) => key !== "orderType") ||
      (request.query.orderType !== undefined && request.query.orderType !== "DineIn") ||
      rawHeaderValues(request, "origin").length > 1 ||
      rawHeaderValues(request, "sec-fetch-site").length !== 1
    ) {
      denied(response);
      return;
    }
    if (!options.counterMenu) {
      response.status(503).json({ error: "counter_menu_unavailable" });
      return;
    }
    void options
      .counterMenu({
        sessionCookie,
        orderType: request.query.orderType === "DineIn" ? "DineIn" : "Pickup",
      })
      .then(({ menu, tips, otherNames }) => {
        response.set("Cache-Control", NO_STORE);
        response.json({
          screenId: "OPS-ORDER-ENTRY",
          menu,
          tips,
          ...(otherNames ? { otherNames } : {}),
        });
      })
      .catch((error: unknown) => {
        noteFailure(response, error);
        if (error instanceof CounterMenuError && error.code === "COUNTER_MENU_UNAVAILABLE") {
          response
            .status(503)
            .set("Cache-Control", NO_STORE)
            .json({ error: "counter_menu_unavailable" });
          return;
        }
        failed(response, error);
      });
  });
  const mutation = (
    request: express.Request,
    response: express.Response,
  ): { sessionCookie: string; csrf: string } | null => {
    const sessionCookie = cookie(request, "__Host-bop-merchant");
    const csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return null;
    }
    return { sessionCookie, csrf };
  };
  // WP-2423 Q7: staff take a pickup order at the counter (or a paper order after an outage); the
  // reply is the amount to charge on the Store's card machine.
  // WP-2423 M127: a manager cancels a counter order nobody paid for (recorded with who and why).
  router.post("/counter/orders/cancel-unpaid", sameOriginMutation(options), (request, response) => {
    const auth = mutation(request, response);
    if (auth === null) return;
    if (!options.counterOrderCancellation) {
      response.status(503).json({ error: "counter_cancellation_unavailable" });
      return;
    }
    void options
      .counterOrderCancellation({ ...auth, command: request.body })
      .then((result) => {
        response.set("Cache-Control", NO_STORE);
        response.json({ status: result.status, cancelledAt: result.cancelledAt });
      })
      .catch((error: unknown) => {
        noteFailure(response, error);
        if (!(error instanceof CounterCancellationError)) {
          failed(response, error);
          return;
        }
        const [status, code] = (
          {
            COUNTER_CANCEL_INPUT_INVALID: [400, "counter_cancel_input_invalid"],
            COUNTER_CANCEL_PERMISSION_DENIED: [403, "order_cancellation_permission_denied"],
            COUNTER_CANCEL_NOT_FOUND: [404, "counter_cancel_not_found"],
            COUNTER_CANCEL_ALREADY_PAID: [409, "counter_cancel_already_paid"],
            COUNTER_CANCEL_PAPER_ORDER: [409, "counter_cancel_paper_order"],
            COUNTER_CANCEL_NOT_CANCELLABLE: [409, "counter_cancel_not_cancellable"],
            COUNTER_CANCEL_VERSION_CONFLICT: [409, "order_version_conflict"],
            COUNTER_CANCEL_STOCK_NOT_RELEASABLE: [409, "counter_cancel_stock_not_releasable"],
            // DEC-PAPER-ORDER-NEVER-RELEASED: closing a paper order as entered again.
            COUNTER_CANCEL_PAPER_STILL_RECORDABLE: [409, "paper_order_still_recordable"],
            COUNTER_CANCEL_REENTRY_INVALID: [409, "paper_reentry_invalid"],
            COUNTER_CANCEL_REENTRY_USED: [409, "paper_reentry_used"],
            COUNTER_CANCEL_REENTRY_AMOUNT_LOWER: [409, "paper_reentry_amount_lower"],
            COUNTER_CANCEL_UNAVAILABLE: [503, "counter_cancellation_unavailable"],
          } as const
        )[error.code];
        response.status(status).set("Cache-Control", NO_STORE).json({ error: code });
      });
  });
  // DEC-PAPER-ORDER-NEVER-RELEASED: the new paper orders a manager may link to a paper order
  // entered again from its slip (any business day), with both orders' amounts.
  router.get("/counter/orders/paper-reentry", safeRead(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant");
    const order = request.query.order;
    if (
      request.method !== "GET" ||
      request.body !== undefined ||
      sessionCookie === null ||
      Object.keys(request.query).some((key) => key !== "order") ||
      typeof order !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(order) ||
      rawHeaderValues(request, "origin").length > 1 ||
      rawHeaderValues(request, "sec-fetch-site").length !== 1
    ) {
      denied(response);
      return;
    }
    if (!options.paperReentryCandidates) {
      response.status(503).json({ error: "counter_cancellation_unavailable" });
      return;
    }
    void options
      .paperReentryCandidates({ sessionCookie, orderReference: order })
      .then((result) => {
        response.set("Cache-Control", NO_STORE);
        response.json({ paperOrder: result.paperOrder, candidates: result.candidates });
      })
      .catch((error: unknown) => {
        noteFailure(response, error);
        if (!(error instanceof CounterCancellationError)) {
          failed(response, error);
          return;
        }
        const [status, code] =
          error.code === "COUNTER_CANCEL_PERMISSION_DENIED"
            ? ([403, "order_cancellation_permission_denied"] as const)
            : error.code === "COUNTER_CANCEL_NOT_FOUND"
              ? ([404, "counter_cancel_not_found"] as const)
              : error.code === "COUNTER_CANCEL_INPUT_INVALID"
                ? ([400, "counter_cancel_input_invalid"] as const)
                : ([503, "counter_cancellation_unavailable"] as const);
        response.status(status).set("Cache-Control", NO_STORE).json({ error: code });
      });
  });
  router.post("/counter/orders", sameOriginMutation(options), (request, response) => {
    const auth = mutation(request, response);
    if (auth === null) return;
    if (!options.counterOrder) {
      response.status(503).json({ error: "counter_order_unavailable" });
      return;
    }
    // DEC-PAPER-ORDER-PAID-AT-SEND: a paper order says how it was paid during the outage, and that
    // payment is recorded with it, so a sale that already happened is never left "to charge".
    // WP-2423 batch 70 review (G5): a paper order already handed over during the outage says so.
    const handover = splitPaperHandover(request.body);
    const split =
      handover === undefined
        ? null
        : splitPaperOrderPayment(handover.command, { cashAllowed: true, required: true });
    if (
      split === null ||
      (split.payment !== null && (!options.cardMachinePayment || !options.paperPaidAtCheck))
    ) {
      response
        .status(split === null ? 400 : 503)
        .set("Cache-Control", NO_STORE)
        .json({
          error: split === null ? "counter_order_input_invalid" : "counter_order_unavailable",
        });
      return;
    }
    const recordPayment = options.cardMachinePayment;
    const paperPayment = split.payment;
    const check = options.paperPaidAtCheck;
    const placeOrder = options.counterOrder;
    // The paid-at is checked as its payment record will check it before anything is placed, so a
    // refusal that is certain never leaves a placed, unpaid paper order behind.
    void onePaperSlipSendAtATime(paperPayment?.slipReference ?? null, () =>
      (paperPayment === null || check === undefined
        ? Promise.resolve()
        : check({
            ...auth,
            takenAt: paperPayment.takenAt,
            paperSlip: {
              slipReference: paperPayment.slipReference,
              paymentOperationReference: paperPayment.operationReference,
              orderOperationReference: operationOf(split.command),
              slipConfirmation: paperPayment.slipConfirmation,
            },
          })
      )
        .then(() => placeOrder({ ...auth, command: split.command }))
        .then(async (result) => {
          const paid =
            split.payment === null || recordPayment === undefined || !result.recordedAfterOutage
              ? {}
              : await recordPaperOrderPayment(recordPayment, auth, result, split.payment, (error) =>
                  noteFailure(response, error),
                );
          const handedOver = await paperHandoverAnswer(
            handover?.handedOverAt ?? null,
            result,
            auth,
            response,
          );
          response.set("Cache-Control", NO_STORE);
          response.json({
            ...handedOver,
            status: result.status,
            orderReference: result.orderReference,
            orderBatchReference: result.orderBatchReference,
            orderNumber: result.orderNumber,
            orderVersion: result.orderVersion,
            orderMinor: result.orderMinor,
            tipMinor: result.tipMinor,
            totalMinor: result.totalMinor,
            payBy: result.payBy,
            recordedAfterOutage: result.recordedAfterOutage,
            // DEC-PAPER-SEND-IDEMPOTENT: the order sent again is already paid; nothing to charge.
            ...(result.paid === true ? { paid: true } : {}),
            ...paid,
          });
        })
        .catch((error: unknown) => {
          noteFailure(response, error);
          const paidAt = paperPaidAtRefusal(error, "counter_order");
          if (paidAt !== null) {
            response
              .status(paidAt[0])
              .set("Cache-Control", NO_STORE)
              .json(paperPaidAtRefusalBody(error, paidAt[1]));
            return;
          }
          if (!(error instanceof CounterOrderError)) {
            failed(response, error);
            return;
          }
          const [status, code] = (
            {
              COUNTER_ORDER_INPUT_INVALID: [400, "counter_order_input_invalid"],
              COUNTER_ORDER_PERMISSION_DENIED: [403, "counter_order_permission_denied"],
              COUNTER_ORDER_STORE_NOT_TAKING_ORDERS: [409, "store_not_taking_pickup_orders"],
              COUNTER_ORDER_ITEM_UNAVAILABLE: [409, "item_unavailable"],
              COUNTER_ORDER_STOCK_SHORT: [409, "item_short"],
              COUNTER_ORDER_NOT_PRICED: [409, "order_not_priced"],
              COUNTER_ORDER_NOT_FINISHED: [409, "counter_order_not_finished"],
              COUNTER_ORDER_IN_PROGRESS: [409, "counter_order_in_progress"],
              COUNTER_ORDER_IDEMPOTENCY_CONFLICT: [409, "counter_order_conflict"],
              COUNTER_ORDER_NO_PICKUP_TIMES: [409, "counter_order_no_pickup_times"],
              COUNTER_ORDER_TURNED_OFF: [409, "counter_ordering_turned_off"],
              COUNTER_ORDER_NEW_GUESTS_PAUSED: [409, "new_guests_paused"],
              COUNTER_ORDER_TIPS_OFF: [409, "tips_turned_off"],
              COUNTER_ORDER_TIP_CHOICES_CHANGED: [409, "tip_choices_changed"],
              COUNTER_ORDER_ALREADY_ORDERED: [409, "counter_order_already_ordered"],
              COUNTER_ORDER_UNAVAILABLE: [503, "counter_order_unavailable"],
            } as const
          )[error.code];
          response
            .status(status)
            .set("Cache-Control", NO_STORE)
            .json(
              error.code === "COUNTER_ORDER_ITEM_UNAVAILABLE"
                ? {
                    error: code,
                    lineIndex: error.lineIndex,
                    sharedStock: error.sharedStock,
                    optionsChanged: error.optionsChanged,
                  }
                : error.code === "COUNTER_ORDER_STOCK_SHORT"
                  ? {
                      error: code,
                      lineIndex: error.lineIndex,
                      available: error.available,
                      sharedStock: error.sharedStock,
                    }
                  : error.code === "COUNTER_ORDER_ALREADY_ORDERED" && error.orderNumber !== null
                    ? { error: code, orderNumber: error.orderNumber }
                    : { error: code },
            );
        }),
    );
  });
  // WP-2423 Q7 slice 2 (DEC-STAFF-DINE-IN-ROUND): staff enter a round for a table on behalf of its
  // guests (or a paper round after an outage); the reply is the amount to charge on the card machine.
  router.post("/dining/staff-rounds", sameOriginMutation(options), (request, response) => {
    const auth = mutation(request, response);
    if (auth === null) return;
    if (!options.staffDiningRound) {
      response.status(503).json({ error: "staff_round_unavailable" });
      return;
    }
    // DEC-PAPER-ORDER-PAID-AT-SEND: a paper round the table pays now carries how it was paid
    // (card machine only: a table's cash is taken at checkout) and is recorded with it.
    // WP-2423 batch 70 review (G5): a paper round already served during the outage says so.
    const handover = splitPaperHandover(request.body);
    const split =
      handover === undefined
        ? null
        : splitPaperOrderPayment(handover.command, { cashAllowed: false, required: false });
    if (
      split === null ||
      (split.payment !== null && (!options.cardMachinePayment || !options.paperPaidAtCheck))
    ) {
      response
        .status(split === null ? 400 : 503)
        .set("Cache-Control", NO_STORE)
        .json({ error: split === null ? "staff_round_input_invalid" : "staff_round_unavailable" });
      return;
    }
    const recordPayment = options.cardMachinePayment;
    const paperPayment = split.payment;
    const check = options.paperPaidAtCheck;
    const placeRound = options.staffDiningRound;
    void onePaperSlipSendAtATime(paperPayment?.slipReference ?? null, () =>
      (paperPayment === null || check === undefined
        ? Promise.resolve()
        : check({
            ...auth,
            takenAt: paperPayment.takenAt,
            paperSlip: {
              slipReference: paperPayment.slipReference,
              paymentOperationReference: paperPayment.operationReference,
              orderOperationReference: operationOf(split.command),
              slipConfirmation: paperPayment.slipConfirmation,
              tableReference: fieldOf(split.command, "tableReference"),
              diningSessionReference: fieldOf(split.command, "expectedDiningSessionReference"),
            },
          })
      )
        .then(() => placeRound({ ...auth, command: split.command }))
        .then(async (result) => {
          const paid =
            split.payment === null ||
            recordPayment === undefined ||
            !result.recordedAfterOutage ||
            result.payLater
              ? {}
              : await recordPaperOrderPayment(recordPayment, auth, result, split.payment, (error) =>
                  noteFailure(response, error),
                );
          const handedOver = await paperHandoverAnswer(
            handover?.handedOverAt ?? null,
            result,
            auth,
            response,
          );
          response.set("Cache-Control", NO_STORE);
          response.json({
            ...paid,
            ...handedOver,
            status: result.status,
            orderReference: result.orderReference,
            orderBatchReference: result.orderBatchReference,
            orderNumber: result.orderNumber,
            orderVersion: result.orderVersion,
            tableLabel: result.tableLabel,
            orderMinor: result.orderMinor,
            tipMinor: result.tipMinor,
            totalMinor: result.totalMinor,
            payBy: result.payBy,
            payLater: result.payLater,
            recordedAfterOutage: result.recordedAfterOutage,
            // DEC-PAPER-SEND-IDEMPOTENT: the round sent again is already paid; nothing to charge.
            ...(result.paid === true ? { paid: true } : {}),
          });
        })
        .catch((error: unknown) => {
          noteFailure(response, error);
          const paidAt = paperPaidAtRefusal(error, "staff_round");
          if (paidAt !== null) {
            response
              .status(paidAt[0])
              .set("Cache-Control", NO_STORE)
              .json(paperPaidAtRefusalBody(error, paidAt[1]));
            return;
          }
          if (!(error instanceof StaffDiningRoundError)) {
            failed(response, error);
            return;
          }
          const [status, code] = (
            {
              STAFF_ROUND_INPUT_INVALID: [400, "staff_round_input_invalid"],
              STAFF_ROUND_PERMISSION_DENIED: [403, "staff_round_permission_denied"],
              STAFF_ROUND_STORE_NOT_TAKING_ORDERS: [409, "store_not_taking_dine_in_orders"],
              STAFF_ROUND_TABLE_UNAVAILABLE: [409, "table_unavailable"],
              STAFF_ROUND_TABLE_PARTY_CHANGED: [409, "table_party_changed"],
              STAFF_ROUND_TABLE_QR_MISSING: [409, "table_qr_missing"],
              STAFF_ROUND_NEW_GUESTS_PAUSED: [409, "new_guests_paused"],
              STAFF_ROUND_TABLE_CART_HAS_ITEMS: [409, "table_cart_has_items"],
              STAFF_ROUND_TABLE_CHECKOUT_IN_PROGRESS: [409, "table_checkout_in_progress"],
              STAFF_ROUND_ITEM_UNAVAILABLE: [409, "item_unavailable"],
              STAFF_ROUND_STOCK_SHORT: [409, "item_short"],
              STAFF_ROUND_NOT_PRICED: [409, "order_not_priced"],
              STAFF_ROUND_NOT_FINISHED: [409, "staff_round_not_finished"],
              STAFF_ROUND_IN_PROGRESS: [409, "staff_round_in_progress"],
              STAFF_ROUND_ALREADY_SENT: [409, "staff_round_already_sent"],
              STAFF_ROUND_IDEMPOTENCY_CONFLICT: [409, "staff_round_conflict"],
              STAFF_ROUND_TIPS_OFF: [409, "tips_turned_off"],
              STAFF_ROUND_TIP_CHOICES_CHANGED: [409, "tip_choices_changed"],
              // DEC-STAFF-ROUND-ONE-AT-A-TIME: another staff member's round for the table is going.
              STAFF_ROUND_TABLE_BUSY: [409, "table_busy"],
              // v15 b12: not sent, but its dishes are still (or no longer) in the table's cart.
              STAFF_ROUND_NOT_WITHDRAWN: [503, "staff_round_not_withdrawn"],
              STAFF_ROUND_UNAVAILABLE: [503, "staff_round_unavailable"],
            } as const
          )[error.code];
          response
            .status(status)
            .set("Cache-Control", NO_STORE)
            .json(
              error.code === "STAFF_ROUND_ITEM_UNAVAILABLE"
                ? {
                    error: code,
                    lineIndex: error.lineIndex,
                    sharedStock: error.sharedStock,
                    optionsChanged: error.optionsChanged,
                  }
                : error.code === "STAFF_ROUND_STOCK_SHORT"
                  ? {
                      error: code,
                      lineIndex: error.lineIndex,
                      available: error.available,
                      sharedStock: error.sharedStock,
                    }
                  : error.code === "STAFF_ROUND_TABLE_CART_HAS_ITEMS"
                    ? {
                        error: code,
                        // WP-2423 (staff-round-soldout): each item's Cart line (staff name it
                        // to remove it) and whether it can be sold; names only, no notes or prices.
                        items: error.pendingItems.slice(0, 30).map((item) => ({
                          cartItemReference: item.cartItemReference,
                          name: item.name,
                          quantity: item.quantity,
                          standing: item.standing,
                          ...(item.available === undefined ? {} : { available: item.available }),
                        })),
                        ...(error.tableCart === null
                          ? {}
                          : {
                              cartVersion: error.tableCart.cartVersion,
                              guestsCanSend: error.tableCart.guestsCanSend,
                            }),
                      }
                    : error.code === "STAFF_ROUND_ALREADY_SENT" && error.placedOrderNumber !== null
                      ? {
                          error: code,
                          orderNumber: error.placedOrderNumber,
                          tableLabel: error.placedTableLabel,
                        }
                      : { error: code },
            );
        }),
    );
  });
  // WP-2423 Q7: the Store's card machine approved the payment of a counter order; staff record it.
  router.post("/orders/card-machine-payment", sameOriginMutation(options), (request, response) => {
    const auth = mutation(request, response);
    if (auth === null) return;
    if (!options.cardMachinePayment) {
      response.status(503).json({ error: "card_machine_payment_unavailable" });
      return;
    }
    void options
      .cardMachinePayment({ ...auth, command: request.body })
      .then((result) => {
        response.set("Cache-Control", NO_STORE);
        response.json({
          status: result.status,
          orderReference: result.orderReference,
          orderBatchReference: result.orderBatchReference,
          amountMinor: result.amountMinor,
          recordingReason: result.recordingReason,
          takenAt: result.takenAt,
          recordedAt: result.recordedAt,
          // WP-2423 M52: a cash payment's cash total, what was handed over and the change.
          ...(result.cash == null ? {} : { cash: result.cash }),
          // Batch 70: a paper slip that took another amount, as recorded with the payment.
          ...(result.slipDifference == null ? {} : { slipDifference: result.slipDifference }),
          // D1: whether the server accepted it with the payment (it is then in the kitchen).
          acceptance: result.acceptance ?? "NotAccepted",
        });
      })
      .catch((error: unknown) => {
        noteFailure(response, error);
        if (!(error instanceof CardMachinePaymentCommandError)) {
          failed(response, error);
          return;
        }
        const [status, code] = cardMachinePaymentHttpErrors[error.code];
        response
          .status(status)
          .set("Cache-Control", NO_STORE)
          .json(
            error.code === "CARD_MACHINE_AMOUNT_CHANGED" ||
              error.code === "CARD_MACHINE_SLIP_AMOUNT_DIFFERS" ||
              error.code === "CARD_MACHINE_SLIP_DIFFERENCE_NEEDS_MANAGER"
              ? { error: code, totalMinor: error.totalMinor }
              : error.code === "CARD_MACHINE_SLIP_ALREADY_RECORDED" &&
                  error.slipOrderNumber !== null
                ? { error: code, orderNumber: error.slipOrderNumber }
                : { error: code },
          );
      });
  });
  // WP-2423 batch 70 (DEC-UNPAID-ROUND-STAFF-PAYMENT): what staff charge for an unpaid table round.
  // Batch 72 (v15 b70 live): the preview only reads; "Stop the phone payment" is its own route,
  // the one way staff end a guest's open phone payment before taking the round here.
  const roundPayment =
    (stopPhonePayment: boolean) => (request: express.Request, response: ExpressResponse) => {
      const auth = mutation(request, response);
      if (auth === null) return;
      if (!options.roundPaymentPreview) {
        response.status(503).json({ error: "card_machine_payment_unavailable" });
        return;
      }
      void options
        .roundPaymentPreview({
          ...auth,
          command: request.body,
          ...(stopPhonePayment ? { stopPhonePayment: true } : {}),
        })
        .then((result) => {
          response.set("Cache-Control", NO_STORE);
          response.json({
            orderReference: result.orderReference,
            orderBatchReference: result.orderBatchReference,
            orderMinor: result.orderMinor,
            tipMinor: result.tipMinor,
            totalMinor: result.totalMinor,
            cashTotalMinor: result.cashTotalMinor,
            payBy: result.payBy,
            enteredByStaff: result.enteredByStaff,
            cashAllowed: result.cashAllowed,
            phonePayment: result.phonePayment,
          });
        })
        .catch((error: unknown) => {
          noteFailure(response, error);
          if (!(error instanceof CardMachinePaymentCommandError)) {
            failed(response, error);
            return;
          }
          const [status, code] = cardMachinePaymentHttpErrors[error.code];
          response.status(status).set("Cache-Control", NO_STORE).json({ error: code });
        });
    };
  router.post("/orders/round-payment/preview", sameOriginMutation(options), roundPayment(false));
  router.post(
    "/orders/round-payment/stop-phone-payment",
    sameOriginMutation(options),
    roundPayment(true),
  );
  // WP-2423 Q7: staff refunded a cancelled card-machine order on the machine and record it.
  router.post("/orders/card-machine-refund", sameOriginMutation(options), (request, response) => {
    const auth = mutation(request, response);
    if (auth === null) return;
    if (!options.cardMachineRefund) {
      response.status(503).json({ error: "card_machine_refund_unavailable" });
      return;
    }
    void options
      .cardMachineRefund({ ...auth, command: request.body })
      .then((result) => {
        response.set("Cache-Control", NO_STORE);
        response.json({
          status: result.status,
          orderReference: result.orderReference,
          orderBatchReference: result.orderBatchReference,
          amountMinor: result.amountMinor,
          refundedAt: result.refundedAt,
        });
      })
      .catch((error: unknown) => {
        noteFailure(response, error);
        if (!(error instanceof CardMachineRefundCommandError)) {
          failed(response, error);
          return;
        }
        const [status, code] = (
          {
            CARD_MACHINE_REFUND_INPUT_INVALID: [400, "card_machine_refund_input_invalid"],
            CARD_MACHINE_REFUND_PERMISSION_DENIED: [403, "card_machine_refund_permission_denied"],
            CARD_MACHINE_REFUND_NOT_FOUND: [404, "card_machine_refund_not_found"],
            CARD_MACHINE_REFUND_NOTHING_OWED: [409, "nothing_to_refund"],
            CARD_MACHINE_REFUND_IDEMPOTENCY_CONFLICT: [409, "card_machine_refund_conflict"],
            CARD_MACHINE_REFUND_APPROVAL_REQUIRED: [409, "approval_required"],
            CARD_MACHINE_REFUND_UNAVAILABLE: [503, "card_machine_refund_unavailable"],
          } as const
        )[error.code];
        response.status(status).set("Cache-Control", NO_STORE).json({ error: code });
      });
  });
  // WP-2423 DEC-DINE-IN-PAY-LATER: a table's one payment (Orders page), and cash given back from a
  // cash payment by a manager (PIN-confirmed).
  const tablePaymentFailure = (response: ExpressResponse, error: unknown) => {
    // Batch 43 (v15 b41 live 15:06:47Z): this route's one unexplained 503 was the staff session's
    // own refusal (BROWSER_SESSION_DENIED, the session pushed out; Orders detail answered 403 in
    // the same millisecond). A refused session is told to sign in again, never "try again".
    if (!(error instanceof TablePaymentError) && merchantFailureKind(error) === "Refused") {
      denied(response);
      return;
    }
    noteFailure(response, error);
    if (!(error instanceof TablePaymentError) || error.code === "TABLE_PAYMENT_UNAVAILABLE") {
      response.status(503).set("Cache-Control", NO_STORE).json({ error: "unavailable" });
      return;
    }
    if (error.code === "TABLE_PAYMENT_PERMISSION_DENIED") {
      denied(response);
      return;
    }
    response
      .status(error.code === "TABLE_PAYMENT_INPUT_INVALID" ? 400 : 409)
      .set("Cache-Control", NO_STORE)
      .json({ error: error.code.replace(/^TABLE_PAYMENT_/u, "").toLowerCase() });
  };
  router.post("/orders/table-payment", sameOriginMutation(options), (request, response) => {
    const auth = mutation(request, response);
    if (auth === null) return;
    if (!options.tablePayment) {
      response.status(503).json({ error: "table_payment_unavailable" });
      return;
    }
    const tablePayment = options.tablePayment;
    // Batch 42: a read that lost a lock race is run once more as a whole, then "try again".
    void retryTransactionConflict(() => tablePayment({ ...auth, query: request.body }), {
      attempts: 2,
    })
      .then((result) => response.set("Cache-Control", NO_STORE).json(result))
      .catch((error: unknown) => tablePaymentFailure(response, error));
  });
  router.post(
    "/orders/table-payment/cash-refund",
    sameOriginMutation(options),
    (request, response) => {
      const auth = mutation(request, response);
      if (auth === null) return;
      if (!options.tableCashRefund) {
        response.status(503).json({ error: "table_cash_refund_unavailable" });
        return;
      }
      void options
        .tableCashRefund({ ...auth, command: request.body })
        .then((result) => response.set("Cache-Control", NO_STORE).json(result))
        .catch((error: unknown) => tablePaymentFailure(response, error));
    },
  );
  router.post(
    "/orders/table-payment/online-refund",
    sameOriginMutation(options),
    (request, response) => {
      const auth = mutation(request, response);
      if (auth === null) return;
      if (!options.tableOnlineRefund) {
        response.status(503).json({ error: "table_online_refund_unavailable" });
        return;
      }
      void options
        .tableOnlineRefund({ ...auth, command: request.body })
        .then((result) => response.set("Cache-Control", NO_STORE).json(result))
        .catch((error: unknown) => tablePaymentFailure(response, error));
    },
  );
  router.post(
    "/orders/table-payment/card-refund",
    sameOriginMutation(options),
    (request, response) => {
      const auth = mutation(request, response);
      if (auth === null) return;
      if (!options.tableCardRefund) {
        response.status(503).json({ error: "table_card_refund_unavailable" });
        return;
      }
      void options
        .tableCardRefund({ ...auth, command: request.body })
        .then((result) => response.set("Cache-Control", NO_STORE).json(result))
        .catch((error: unknown) => tablePaymentFailure(response, error));
    },
  );
  // WP-2423 DEC-DINE-IN-PAY-LATER: dishes taken off a pay-later table's bill before it pays.
  router.post("/orders/remove-unpaid-items", sameOriginMutation(options), (request, response) => {
    const auth = mutation(request, response);
    if (auth === null) return;
    if (!options.unpaidItemRemoval) {
      response.status(503).json({ error: "unpaid_item_removal_unavailable" });
      return;
    }
    void options
      .unpaidItemRemoval({ ...auth, command: request.body })
      .then((result) => response.set("Cache-Control", NO_STORE).json(result))
      .catch((error: unknown) => {
        noteFailure(response, error);
        if (
          !(error instanceof UnpaidItemRemovalError) ||
          error.code === "UNPAID_ITEM_REMOVAL_UNAVAILABLE"
        ) {
          response.status(503).set("Cache-Control", NO_STORE).json({ error: "unavailable" });
          return;
        }
        if (error.code === "UNPAID_ITEM_REMOVAL_PERMISSION_DENIED") {
          denied(response);
          return;
        }
        response
          .status(error.code === "UNPAID_ITEM_REMOVAL_INPUT_INVALID" ? 400 : 409)
          .set("Cache-Control", NO_STORE)
          .json({ error: error.code.replace(/^UNPAID_ITEM_REMOVAL_/u, "").toLowerCase() });
      });
  });
  // v15 b20 (DEC-TAX-WHOLE-RECEIPT): what taking dishes off a bill would take off it, for the
  // button. A read with the command's checks: same origin and CSRF, no staff PIN, nothing recorded.
  router.post(
    "/orders/remove-unpaid-items/preview",
    sameOriginMutation(options),
    (request, response) => {
      const auth = mutation(request, response);
      if (auth === null) return;
      if (!options.unpaidItemRemovalPreview) {
        response.status(503).json({ error: "unpaid_item_removal_unavailable" });
        return;
      }
      void options
        .unpaidItemRemovalPreview({ ...auth, command: request.body })
        .then((result) => response.set("Cache-Control", NO_STORE).json(result))
        .catch((error: unknown) => {
          noteFailure(response, error);
          if (
            !(error instanceof UnpaidItemRemovalError) ||
            error.code === "UNPAID_ITEM_REMOVAL_UNAVAILABLE"
          ) {
            response.status(503).set("Cache-Control", NO_STORE).json({ error: "unavailable" });
            return;
          }
          if (error.code === "UNPAID_ITEM_REMOVAL_PERMISSION_DENIED") {
            denied(response);
            return;
          }
          response
            .status(error.code === "UNPAID_ITEM_REMOVAL_INPUT_INVALID" ? 400 : 409)
            .set("Cache-Control", NO_STORE)
            .json({ error: error.code.replace(/^UNPAID_ITEM_REMOVAL_/u, "").toLowerCase() });
        });
    },
  );
  // v15 b16 (DEC-COMP-BILL-CENT): what a comp or discount would take off, for its confirm button.
  // A read with the command's checks: same origin and CSRF, no staff PIN, nothing recorded.
  router.post("/orders/comp-items/preview", sameOriginMutation(options), (request, response) => {
    const auth = mutation(request, response);
    if (auth === null) return;
    if (!options.itemCompPreview) {
      response.status(503).json({ error: "item_comp_unavailable" });
      return;
    }
    void options
      .itemCompPreview({ ...auth, command: request.body })
      .then((result) => response.set("Cache-Control", NO_STORE).json(result))
      .catch((error: unknown) => {
        noteFailure(response, error);
        if (!(error instanceof ItemCompError) || error.code === "ITEM_COMP_UNAVAILABLE") {
          response.status(503).set("Cache-Control", NO_STORE).json({ error: "unavailable" });
          return;
        }
        if (error.code === "ITEM_COMP_PERMISSION_DENIED") {
          denied(response);
          return;
        }
        response
          .status(error.code === "ITEM_COMP_INPUT_INVALID" ? 400 : 409)
          .set("Cache-Control", NO_STORE)
          .json({ error: error.code.replace(/^ITEM_COMP_/u, "").toLowerCase() });
      });
  });
  // WP-2423 item 8 ① segment 2: a manager comps or discounts dishes before the table pays.
  router.post("/orders/comp-items", sameOriginMutation(options), (request, response) => {
    const auth = mutation(request, response);
    if (auth === null) return;
    if (!options.itemComp) {
      response.status(503).json({ error: "item_comp_unavailable" });
      return;
    }
    void options
      .itemComp({ ...auth, command: request.body })
      .then((result) => response.set("Cache-Control", NO_STORE).json(result))
      .catch((error: unknown) => {
        noteFailure(response, error);
        if (!(error instanceof ItemCompError) || error.code === "ITEM_COMP_UNAVAILABLE") {
          response.status(503).set("Cache-Control", NO_STORE).json({ error: "unavailable" });
          return;
        }
        if (error.code === "ITEM_COMP_PERMISSION_DENIED") {
          denied(response);
          return;
        }
        response
          .status(error.code === "ITEM_COMP_INPUT_INVALID" ? 400 : 409)
          .set("Cache-Control", NO_STORE)
          .json({ error: error.code.replace(/^ITEM_COMP_/u, "").toLowerCase() });
      });
  });
  // Batch 70 (DEC-COMP-REVERSAL, runbook G15): a manager undoes a comp or discount before the table
  // pays (PIN-confirmed); the comp stays on the record with its reversal.
  router.post("/orders/comp-items/reverse", sameOriginMutation(options), (request, response) => {
    const auth = mutation(request, response);
    if (auth === null) return;
    if (!options.itemCompReversal) {
      response.status(503).json({ error: "item_comp_reversal_unavailable" });
      return;
    }
    void options
      .itemCompReversal({ ...auth, command: request.body })
      .then((result) => response.set("Cache-Control", NO_STORE).json(result))
      .catch((error: unknown) => {
        noteFailure(response, error);
        if (
          !(error instanceof ItemCompReversalError) ||
          error.code === "ITEM_COMP_REVERSAL_UNAVAILABLE"
        ) {
          response.status(503).set("Cache-Control", NO_STORE).json({ error: "unavailable" });
          return;
        }
        if (error.code === "ITEM_COMP_REVERSAL_PERMISSION_DENIED") {
          denied(response);
          return;
        }
        response
          .status(error.code === "ITEM_COMP_REVERSAL_INPUT_INVALID" ? 400 : 409)
          .set("Cache-Control", NO_STORE)
          .json({ error: error.code.replace(/^ITEM_COMP_REVERSAL_/u, "").toLowerCase() });
      });
  });
  // WP-2423 DEC-DINE-IN-PAY-LATER: a table left without paying; a manager records it and its Order
  // is closed on the write-off (PIN-confirmed, as other money decisions).
  router.post(
    "/orders/close-unpaid-departure",
    sameOriginMutation(options),
    (request, response) => {
      const auth = mutation(request, response);
      if (auth === null) return;
      if (!options.orderUnpaidDeparture) {
        response.status(503).json({ error: "unpaid_departure_unavailable" });
        return;
      }
      void options
        .orderUnpaidDeparture({ ...auth, command: request.body })
        .then((result) => response.set("Cache-Control", NO_STORE).json(result))
        .catch((error: unknown) => {
          noteFailure(response, error);
          if (!(error instanceof UnpaidDepartureError)) {
            response.status(503).set("Cache-Control", NO_STORE).json({ error: "unavailable" });
            return;
          }
          if (error.code === "UNPAID_DEPARTURE_PERMISSION_DENIED") {
            denied(response);
            return;
          }
          const status =
            error.code === "UNPAID_DEPARTURE_INPUT_INVALID"
              ? 400
              : error.code === "UNPAID_DEPARTURE_UNAVAILABLE"
                ? 503
                : 409;
          response
            .status(status)
            .set("Cache-Control", NO_STORE)
            .json({
              error: error.code.replace(/^UNPAID_DEPARTURE_/u, "").toLowerCase(),
              reasons: error.reasons,
            });
        });
    },
  );
  // WP-2423 item 4: an ordinary (item) refund of a card-machine payment was made on the Store's
  // machine; staff record it (after the approval, when one is needed).
  router.post(
    "/payments/refunds/card-machine-record",
    sameOriginMutation(options),
    (request, response) => {
      const auth = mutation(request, response);
      if (auth === null) return;
      if (!options.cardMachineOrdinaryRefund) {
        response.status(503).json({ error: "card_machine_refund_unavailable" });
        return;
      }
      void options
        .cardMachineOrdinaryRefund({ ...auth, command: request.body })
        .then((result) => {
          response.set("Cache-Control", NO_STORE);
          response.json({
            status: result.status,
            orderReference: result.orderReference,
            requestReference: result.requestReference,
            amountMinor: result.amountMinor,
            refundedAt: result.refundedAt,
            receipt: result.receipt,
          });
        })
        .catch((error: unknown) => {
          noteFailure(response, error);
          if (!(error instanceof CardMachineRefundCommandError)) {
            failed(response, error);
            return;
          }
          const [status, code] = (
            {
              CARD_MACHINE_REFUND_INPUT_INVALID: [400, "card_machine_refund_input_invalid"],
              CARD_MACHINE_REFUND_PERMISSION_DENIED: [403, "card_machine_refund_permission_denied"],
              CARD_MACHINE_REFUND_NOT_FOUND: [404, "card_machine_refund_not_found"],
              CARD_MACHINE_REFUND_NOTHING_OWED: [409, "nothing_to_refund"],
              CARD_MACHINE_REFUND_IDEMPOTENCY_CONFLICT: [409, "card_machine_refund_conflict"],
              CARD_MACHINE_REFUND_APPROVAL_REQUIRED: [409, "approval_required"],
              CARD_MACHINE_REFUND_UNAVAILABLE: [503, "card_machine_refund_unavailable"],
            } as const
          )[error.code];
          response.status(status).set("Cache-Control", NO_STORE).json({ error: code });
        });
    },
  );
  // WP-2423 Q9-G1: a manager decides to refund an order paid online while the Store was offline.
  router.post(
    "/orders/acceptance-hold/refund",
    sameOriginMutation(options),
    (request, response) => {
      const sessionCookie = cookie(request, "__Host-bop-merchant");
      const csrf = exactHeader(request, "x-bop-csrf");
      if (
        sessionCookie === null ||
        csrf === null ||
        csrf.length === 0 ||
        Object.keys(request.query).length !== 0
      ) {
        denied(response);
        return;
      }
      if (!options.orderAcceptanceHoldRefund) {
        response.status(503).json({ error: "acceptance_hold_refund_unavailable" });
        return;
      }
      void options
        .orderAcceptanceHoldRefund({ sessionCookie, csrf, command: request.body })
        .then((result) => {
          response.set("Cache-Control", NO_STORE);
          response.json({
            status: result.status,
            orderReference: result.orderReference,
            decidedAt: result.decidedAt,
          });
        })
        .catch((error: unknown) => {
          noteFailure(response, error);
          if (!(error instanceof AcceptanceHoldRefundError)) {
            failed(response, error);
            return;
          }
          const [status, code] = (
            {
              ACCEPTANCE_HOLD_REFUND_INPUT_INVALID: [400, "acceptance_hold_refund_input_invalid"],
              ACCEPTANCE_HOLD_REFUND_PERMISSION_DENIED: [
                403,
                "acceptance_hold_refund_permission_denied",
              ],
              ACCEPTANCE_HOLD_REFUND_NOT_HELD: [409, "order_not_held"],
              ACCEPTANCE_HOLD_REFUND_UNAVAILABLE: [503, "acceptance_hold_refund_unavailable"],
            } as const
          )[error.code];
          response.status(status).set("Cache-Control", NO_STORE).json({ error: code });
        });
    },
  );
  const staffCancellationError = (response: express.Response, error: unknown) => {
    noteFailure(response, error);
    if (!(error instanceof StaffOrderCancellationError)) {
      failed(response, error);
      return;
    }
    const [status, code] = (
      {
        ORDER_CANCELLATION_INPUT_INVALID: [400, "order_cancellation_input_invalid"],
        ORDER_CANCELLATION_PERMISSION_DENIED: [403, "order_cancellation_permission_denied"],
        ORDER_CANCELLATION_NOT_FOUND: [404, "order_cancellation_not_found"],
        ORDER_CANCELLATION_VERSION_CONFLICT: [409, "order_version_conflict"],
        ORDER_CANCELLATION_PREPARATION_STARTED: [409, "order_preparation_started"],
        ORDER_CANCELLATION_NOTHING_TO_PREPARE: [409, "order_nothing_to_prepare"],
        ORDER_CANCELLATION_NOT_CANCELLABLE: [409, "order_not_cancellable"],
        ORDER_CANCELLATION_STOCK_NOT_RELEASABLE: [409, "order_stock_not_releasable"],
        ORDER_CANCELLATION_UNAVAILABLE: [503, "order_cancellation_unavailable"],
      } as const
    )[error.code];
    response.status(status).set("Cache-Control", NO_STORE).json({ error: code });
  };
  // v15 2026-11-01: the Orders page left out Orders it couldn't read: a code in the operator's log
  // (how many, and their type and phase; never which). Only a signed-in staff page can say so.
  router.post("/orders/unreadable-report", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant");
    const csrf = exactHeader(request, "x-bop-csrf");
    const body = request.body as { count?: unknown; kinds?: unknown } | null;
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0 ||
      body === null ||
      typeof body !== "object" ||
      !Number.isSafeInteger(body.count) ||
      (body.count as number) < 1 ||
      (body.count as number) > 100 ||
      !Array.isArray(body.kinds) ||
      body.kinds.length > 20 ||
      body.kinds.some((kind) => typeof kind !== "string" || !/^[A-Za-z]{0,40}$/u.test(kind))
    ) {
      denied(response);
      return;
    }
    void options.service
      .authorize({ sessionCookie, csrf })
      .then(() => {
        options.onOrderQueueRowsUnreadable?.(body.count as number, body.kinds as readonly string[]);
        response.status(204).set("Cache-Control", NO_STORE).end();
      })
      .catch((error: unknown) => failed(response, error));
  });
  // WP-2423 Q6: staff cancel a paid order or batch before the kitchen starts it; refunded in full.
  router.post("/orders/cancel", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant");
    const csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.orderStaffCancellation) {
      response.status(503).json({ error: "order_cancellation_unavailable" });
      return;
    }
    void options
      .orderStaffCancellation({ sessionCookie, csrf, command: request.body })
      .then((result) => {
        response.set("Cache-Control", NO_STORE);
        response.json({
          status: result.status,
          orderReference: result.orderReference,
          orderBatchReference: result.orderBatchReference,
          cancelledAt: result.cancelledAt,
          refundStatus: result.refundStatus,
          refundMethod: result.refundMethod,
          refundAmountMinor: result.refundAmountMinor,
        });
      })
      .catch((error: unknown) => staffCancellationError(response, error));
  });
  // WP-2423 (v15 2026-10-18): what cancelling the order or round would refund, read-only.
  // DEC-PAID-ORDER-AUTO-ACCEPT: "Can't make it · refund" on an automatically accepted batch.
  router.post("/orders/cant-make", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant");
    const csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.orderCantMake) {
      response.status(503).json({ error: "order_cancellation_unavailable" });
      return;
    }
    void options
      .orderCantMake({ sessionCookie, csrf, command: request.body })
      .then((result) => {
        response.set("Cache-Control", NO_STORE);
        response.json({
          status: result.status,
          orderReference: result.orderReference,
          orderBatchReference: result.orderBatchReference,
          cancelledAt: result.cancelledAt,
          refundStatus: result.refundStatus,
          refundMethod: result.refundMethod,
          refundAmountMinor: result.refundAmountMinor,
        });
      })
      .catch((error: unknown) => staffCancellationError(response, error));
  });
  // DEC-PAID-ORDER-AUTO-ACCEPT: what Can't make it would refund, read when its dialog opens.
  router.post("/orders/cant-make/preview", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant");
    const csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.orderCantMakePreview) {
      response.status(503).json({ error: "order_cancellation_unavailable" });
      return;
    }
    void options
      .orderCantMakePreview({ sessionCookie, csrf, command: request.body })
      .then((result) => {
        response.set("Cache-Control", NO_STORE);
        response.json({
          orderReference: result.orderReference,
          orderBatchReference: result.orderBatchReference,
          refundMethod: result.refundMethod,
          paidInCash: result.paidInCash,
          paidMinor: result.paidMinor,
          refundMinor: result.refundMinor,
          currencyCode: result.currencyCode,
        });
      })
      .catch((error: unknown) => staffCancellationError(response, error));
  });
  // DEC-PAID-ORDER-AUTO-ACCEPT: "Making it by hand" stops a pickup's automatic refund.
  router.post("/orders/auto-accepted/keep", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant");
    const csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.paidOrderKeep) {
      response.status(503).json({ error: "paid_order_keep_unavailable" });
      return;
    }
    void options
      .paidOrderKeep({ sessionCookie, csrf, command: request.body })
      .then((result) => response.set("Cache-Control", NO_STORE).json(result))
      .catch((error: unknown) => {
        const code = error instanceof PaidOrderKeepError ? error.code : null;
        if (code === null || code === "PAID_ORDER_KEEP_DENIED") {
          denied(response);
          return;
        }
        response
          .status(
            code === "PAID_ORDER_KEEP_INPUT_INVALID"
              ? 400
              : code === "PAID_ORDER_KEEP_NOT_KEEPABLE"
                ? 409
                : 503,
          )
          .set("Cache-Control", NO_STORE)
          .json({ error: code.toLowerCase() });
      });
  });
  // DEC-PAID-ORDER-AUTO-ACCEPT: whoever may pause turns automatic sending off from Orders or Tables.
  router.post("/orders/auto-accept/off", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant");
    const csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.paidOrderAutoAcceptOff) {
      response.status(503).json({ error: "paid_order_auto_accept_unavailable" });
      return;
    }
    void options
      .paidOrderAutoAcceptOff({ sessionCookie, csrf, command: request.body })
      .then((result) => response.set("Cache-Control", NO_STORE).json(result))
      .catch((error: unknown) => {
        const code = error instanceof PaidOrderAutoAcceptOffError ? error.code : null;
        if (code === null || code === "PAID_ORDER_AUTO_ACCEPT_DENIED") {
          denied(response);
          return;
        }
        response
          .status(
            code === "PAID_ORDER_AUTO_ACCEPT_INPUT_INVALID"
              ? 400
              : code === "PAID_ORDER_AUTO_ACCEPT_CHANGED"
                ? 409
                : 503,
          )
          .set("Cache-Control", NO_STORE)
          .json({ error: code.toLowerCase() });
      });
  });
  router.post("/orders/cancel/preview", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant");
    const csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.orderStaffCancellationPreview) {
      response.status(503).json({ error: "order_cancellation_unavailable" });
      return;
    }
    void options
      .orderStaffCancellationPreview({ sessionCookie, csrf, command: request.body })
      .then((result) => {
        response.set("Cache-Control", NO_STORE);
        response.json({
          orderReference: result.orderReference,
          orderBatchReference: result.orderBatchReference,
          refundMethod: result.refundMethod,
          paidInCash: result.paidInCash,
          paidMinor: result.paidMinor,
          refundMinor: result.refundMinor,
          currencyCode: result.currencyCode,
        });
      })
      .catch((error: unknown) => staffCancellationError(response, error));
  });
  // WP-2423 abandoned payment (DEC-DINING-ABANDONED-PAYMENT): a manager cancels a dine-in round
  // nobody paid for, before its payment window ends. Nothing was charged, so nothing is refunded.
  router.post("/orders/cancel-unpaid-round", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant");
    const csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.unpaidRoundCancellation) {
      response.status(503).json({ error: "unpaid_round_cancellation_unavailable" });
      return;
    }
    void options
      .unpaidRoundCancellation({ sessionCookie, csrf, command: request.body })
      .then((result) => {
        response.set("Cache-Control", NO_STORE);
        response.json({ status: result.status, cancelledAt: result.cancelledAt });
      })
      .catch((error: unknown) => {
        noteFailure(response, error);
        if (!(error instanceof UnpaidRoundCancellationError)) {
          failed(response, error);
          return;
        }
        const [status, code] = (
          {
            UNPAID_ROUND_INPUT_INVALID: [400, "unpaid_round_input_invalid"],
            UNPAID_ROUND_PERMISSION_DENIED: [403, "order_cancellation_permission_denied"],
            UNPAID_ROUND_NOT_FOUND: [404, "unpaid_round_not_found"],
            UNPAID_ROUND_PAID: [409, "unpaid_round_paid"],
            UNPAID_ROUND_PAYMENT_IN_PROGRESS: [409, "unpaid_round_payment_in_progress"],
            UNPAID_ROUND_NOT_CANCELLABLE: [409, "unpaid_round_not_cancellable"],
            UNPAID_ROUND_VERSION_CONFLICT: [409, "order_version_conflict"],
            UNPAID_ROUND_UNAVAILABLE: [503, "unpaid_round_cancellation_unavailable"],
          } as const
        )[error.code];
        response.status(status).set("Cache-Control", NO_STORE).json({ error: code });
      });
  });
  // WP-2423 (2026-10-16 v15 stock leak): return stock still set aside for an Order of an earlier
  // day that already ended. Same managers who may cancel orders.
  router.post("/orders/release-stock", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant");
    const csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.endedOrderStockRelease) {
      response.status(503).json({ error: "stock_release_unavailable" });
      return;
    }
    void options
      .endedOrderStockRelease({ sessionCookie, csrf, command: request.body })
      .then((result) => {
        response.set("Cache-Control", NO_STORE);
        response.json({ status: result.status });
      })
      .catch((error: unknown) => {
        noteFailure(response, error);
        if (!(error instanceof EndedOrderStockReleaseError)) {
          failed(response, error);
          return;
        }
        const [status, code] = (
          {
            ENDED_ORDER_STOCK_INPUT_INVALID: [400, "stock_release_input_invalid"],
            ENDED_ORDER_STOCK_PERMISSION_DENIED: [403, "stock_release_permission_denied"],
            ENDED_ORDER_STOCK_NOT_RELEASABLE: [409, "stock_not_releasable"],
            ENDED_ORDER_STOCK_PRODUCTION_STARTED: [409, "order_preparation_started"],
            ENDED_ORDER_STOCK_UNAVAILABLE: [503, "stock_release_unavailable"],
          } as const
        )[error.code];
        response.status(status).set("Cache-Control", NO_STORE).json({ error: code });
      });
  });
  // M108: staff remove a guest's pickup contact at the guest's request (attributed, never echoed).
  router.post(
    "/orders/pickup-contact/removal",
    sameOriginMutation(options),
    (request, response) => {
      const sessionCookie = cookie(request, "__Host-bop-merchant");
      const csrf = exactHeader(request, "x-bop-csrf");
      if (
        sessionCookie === null ||
        csrf === null ||
        csrf.length === 0 ||
        Object.keys(request.query).length !== 0
      ) {
        denied(response);
        return;
      }
      if (!options.pickupContactRemoval) {
        response.status(503).json({ error: "pickup_contact_removal_unavailable" });
        return;
      }
      void options
        .pickupContactRemoval({ sessionCookie, csrf, command: request.body })
        .then((result) => {
          response.set("Cache-Control", NO_STORE);
          response.json({ status: result.status });
        })
        .catch((error: unknown) => {
          noteFailure(response, error);
          if (!(error instanceof PickupContactRemovalError)) {
            failed(response, error);
            return;
          }
          const [status, code] = (
            {
              PICKUP_CONTACT_REMOVAL_INPUT_INVALID: [400, "pickup_contact_removal_input_invalid"],
              PICKUP_CONTACT_REMOVAL_PERMISSION_DENIED: [
                403,
                "pickup_contact_removal_permission_denied",
              ],
              PICKUP_CONTACT_REMOVAL_NOT_FOUND: [404, "order_not_found"],
              PICKUP_CONTACT_REMOVAL_UNAVAILABLE: [503, "pickup_contact_removal_unavailable"],
            } as const
          )[error.code];
          response.status(status).set("Cache-Control", NO_STORE).json({ error: code });
        });
    },
  );
  // WP-2423 Q6 step 2a: staff cancel item lines before the kitchen starts them; those items'
  // net and tax are refunded (the last remaining lines cancel the whole order or batch).
  const itemCancellationError = (response: express.Response, error: unknown) => {
    noteFailure(response, error);
    if (!(error instanceof StaffItemCancellationError)) {
      failed(response, error);
      return;
    }
    const [status, code] = (
      {
        ORDER_CANCELLATION_INPUT_INVALID: [400, "order_cancellation_input_invalid"],
        ORDER_CANCELLATION_PERMISSION_DENIED: [403, "order_cancellation_permission_denied"],
        ORDER_CANCELLATION_NOT_FOUND: [404, "order_cancellation_not_found"],
        ORDER_CANCELLATION_VERSION_CONFLICT: [409, "order_version_conflict"],
        ORDER_CANCELLATION_PREPARATION_STARTED: [409, "order_preparation_started"],
        ORDER_CANCELLATION_NOTHING_TO_PREPARE: [409, "order_nothing_to_prepare"],
        ORDER_CANCELLATION_NOT_CANCELLABLE: [409, "order_not_cancellable"],
        ORDER_CANCELLATION_STOCK_NOT_RELEASABLE: [409, "order_stock_not_releasable"],
        ORDER_ITEM_CANCELLATION_STOCK_LEGACY: [409, "order_item_stock_legacy"],
        ORDER_ITEM_CANCELLATION_CARD_MACHINE: [409, "order_paid_on_card_machine"],
        ORDER_CANCELLATION_UNAVAILABLE: [503, "order_cancellation_unavailable"],
      } as const
    )[error.code];
    response.status(status).set("Cache-Control", NO_STORE).json({ error: code });
  };
  const itemCancellationRoute = (
    path: string,
    run: (
      service: NonNullable<MerchantBffRouterOptions["orderItemStaffCancellation"]>,
      input: { sessionCookie: string; csrf: string; command: unknown },
    ) => Promise<unknown>,
  ) =>
    router.post(path, sameOriginMutation(options), (request, response) => {
      const sessionCookie = cookie(request, "__Host-bop-merchant");
      const csrf = exactHeader(request, "x-bop-csrf");
      if (
        sessionCookie === null ||
        csrf === null ||
        csrf.length === 0 ||
        Object.keys(request.query).length !== 0
      ) {
        denied(response);
        return;
      }
      const service = options.orderItemStaffCancellation;
      if (!service) {
        response.status(503).json({ error: "order_cancellation_unavailable" });
        return;
      }
      void run(service, { sessionCookie, csrf, command: request.body })
        .then((result) => {
          response.set("Cache-Control", NO_STORE);
          response.json(result);
        })
        .catch((error: unknown) => itemCancellationError(response, error));
    });
  itemCancellationRoute("/orders/cancel-items/preview", (service, input) => service.preview(input));
  itemCancellationRoute("/orders/cancel-items", (service, input) => service.cancel(input));
  itemCancellationRoute("/orders/cancel-items/refund", (service, input) => service.refund(input));
  router.post("/orders/close", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant"),
      csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.orderClosure) {
      response.status(503).json({ error: "order_closure_unavailable" });
      return;
    }
    void options
      .orderClosure({ sessionCookie, csrf, command: request.body })
      .then((result) => {
        if (
          !result ||
          !["Committed", "AlreadyCommitted"].includes(result.status) ||
          !Number.isSafeInteger(result.closedOrderVersion) ||
          result.closedOrderVersion < 1 ||
          !Number.isSafeInteger(result.closureVersion) ||
          result.closureVersion < 1
        ) {
          failed(response, new Error("MERCHANT_BFF_RESULT_INVALID"));
          return;
        }
        response.json({
          status: result.status,
          closedOrderVersion: result.closedOrderVersion,
          closureVersion: result.closureVersion,
        });
      })
      .catch((error: unknown) => {
        noteFailure(response, error);
        // WP-2423 (B759): only a missing permission is a 403; an Order that is not ready, changed
        // or already closed is a 409 naming why, and a failure to decide is a 503.
        if (!(error instanceof OrderCloseCommandError)) {
          response
            .status(503)
            .set("Cache-Control", NO_STORE)
            .json({ error: "order_closure_unavailable" });
          return;
        }
        const [status, code] = (
          {
            ORDER_CLOSE_INPUT_INVALID: [400, "order_close_input_invalid"],
            ORDER_CLOSE_PERMISSION_DENIED: [403, "order_close_permission_denied"],
            ORDER_CLOSE_VERSION_CONFLICT: [409, "order_version_conflict"],
            ORDER_CLOSE_ALREADY_CLOSED: [409, "order_already_closed"],
            ORDER_CLOSE_NOT_READY: [409, "order_not_ready"],
            ORDER_CLOSE_UNAVAILABLE: [503, "order_closure_unavailable"],
          } as const
        )[error.code];
        response
          .status(status)
          .set("Cache-Control", NO_STORE)
          .json(
            error.code === "ORDER_CLOSE_NOT_READY"
              ? { error: code, reasons: error.reasons.slice(0, 16) }
              : { error: code },
          );
      });
  });

  router.post("/orders/accept", sameOriginMutation(options), (request, response) => {
    const sessionCookie = cookie(request, "__Host-bop-merchant");
    const csrf = exactHeader(request, "x-bop-csrf");
    if (
      sessionCookie === null ||
      csrf === null ||
      csrf.length === 0 ||
      Object.keys(request.query).length !== 0
    ) {
      denied(response);
      return;
    }
    if (!options.orderAcceptance) {
      response.status(503).json({ error: "order_acceptance_unavailable" });
      return;
    }
    void options
      .orderAcceptance({ sessionCookie, csrf, command: request.body })
      .then((result) =>
        response.json({
          status: result.status,
          acceptedOrderVersion: result.acceptedOrderVersion,
        }),
      )
      .catch((error: unknown) => {
        // WP-2423 D1: an authorized acceptance that did not happen is a conflict the page explains
        // (the order changed, someone accepted it already, or it can no longer be accepted), not a
        // permission refusal.
        if (!(error instanceof MerchantOrderAcceptanceError)) {
          failed(response, error);
          return;
        }
        response
          .status(409)
          .set("Cache-Control", NO_STORE)
          .json({
            error: (
              {
                ORDER_ACCEPTANCE_VERSION_CONFLICT: "order_changed",
                ORDER_ACCEPTANCE_ALREADY_ACCEPTED: "already_accepted",
                ORDER_ACCEPTANCE_NOT_ACCEPTABLE: "order_not_acceptable",
              } as const
            )[error.code],
            // WP-2423 M10: every dish was refunded; the page offers Can't make it.
            ...(error.reason === "FullyRefunded" ? { reason: "fully_refunded" } : {}),
          });
      });
  });
}
