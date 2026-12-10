import { renderToStaticMarkup } from "react-dom/server";
import { setLanguageForTest } from "./i18n/i18n.js";
import { DiningRoundsContext } from "./DiningRounds.js";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { pinFixtureYear } from "./store-year.fixture.js";
import {
  readCurrentOrders,
  refreshedOrderState,
  CurrentOrderDetails,
  CurrentOrderLines,
  formatContactPhone,
  PickupContactPanel,
  pickupContactRemovalOutcome,
  orderMoney,
  CurrentOrderQueueRows,
  onlinePaymentText,
  MoneyTakenBackNote,
  PaperSlipDifferenceNote,
  OnlineRefundNote,
  storeTime,
  filterCurrentOrderItems,
  ordersListSearch,
  readOrdersListSearch,
  acceptanceWindow,
  awaitingBatchReferences,
  orderChannel,
  orderChannelLabel,
  orderPhaseLabel,
  orderTypeLabel,
  paymentDueText,
  unpaidGuestRoundGuidance,
  paymentDueTier,
  storeCancelledBatches,
  unpaidCancelledBatches,
  waitingForStaffBatches,
  unpaidCancelledTotal,
  orderRefundRows,
  totalAfterRefunds,
  orderAgeText,
  orderAmountTaken,
  orderAmountRefunded,
  orderTableTaken,
  orderRowRefundLines,
  orderStatusTone,
  ordersSummary,
  orderLabel,
  orderItemsText,
  orderWho,
  orderWhen,
  handoverReady,
  orderAmountNote,
  batchesRefundedEarlier,
  acceptRoundNumber,
} from "./CurrentOrderQueuePage.js";
import {
  ordersAwaitingAcceptance,
  parseCurrentOrderDetail,
  parseCurrentOrderQueue,
} from "./current-order-queue-client.js";
import { AcceptanceHoldNotice, acceptanceHoldText } from "./AcceptanceHoldActions.js";
import { tableRefundReasons } from "./TablePaymentPanel.js";
import { currentOrderQueueFixture } from "./current-order-queue.fixtures.js";
it("renders actual Accepted version and visibly unresolved state without fabricated summaries", () => {
  const item = {
    orderReference: "01909968-0000-7000-8000-000000000001",
    orderNumber: "ORD-1001",
    orderType: "Pickup",
    sourceChannel: "Web",
    submittedAt: "2026-09-14T00:00:00.000Z",
    observedAt: "2026-09-14T00:01:00.000Z",
    initialBatchReference: "01909968-0000-7000-8000-000000000090",
    batches: [
      {
        orderBatchReference: "01909968-0000-7000-8000-000000000090",
        sequence: 1,
        acceptanceStatus: "Accepted",
        canRequestAcceptance: false,
        canCancel: false,
        staffCancellation: null,
        canCancelItems: false,
      },
    ],
    canRequestAcceptance: false,
    unfulfillable: null,
    pickupNotCollected: false,
    acceptBy: null,
    awaitingPayment: false,
    currentPhase: "Accepted",
    currentVersion: 2,
  };
  const render = (value: unknown) =>
    renderToStaticMarkup(
      <CurrentOrderQueueRows
        view={parseCurrentOrderQueue({ items: [value], nextAfterOrderReference: null })}
      />,
    );
  expect(render(item)).toContain("Accepted");
  expect(render(item)).not.toContain("Current version");
  // Orders v2: the one order opens in the panel beside its row.
  expect(render(item)).toContain('class="order-row" data-open="true"');
  expect(render(item)).toContain('<aside class="order-panel"');
  // Owner 2026-10-26: no internal round counts ("1 accepted") on the row.
  expect(render(item)).not.toContain("1 accepted");
  expect(render(item)).toContain("00:00 UTC");
  expect(render(item)).not.toContain("guestSession");
  expect(render({ ...item, currentPhase: null, currentVersion: null })).toContain(
    "Status not loaded · refresh",
  );
});
it("renders an empty page explicitly", () => {
  expect(
    renderToStaticMarkup(
      <CurrentOrderQueueRows view={{ items: [], nextAfterOrderReference: null, unreadable: [] }} />,
    ),
  ).toContain("No orders yet");
});

it("filters only by exact public order number and fields present on the current queue item", () => {
  const id = (n: number) => `01909968-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
  const item = (
    n: number,
    orderNumber: string,
    orderType: "Pickup" | "DineIn",
    phase: string | null,
  ) => ({
    orderReference: id(n),
    orderNumber,
    orderType,
    sourceChannel: "Web",
    submittedAt: "2026-09-14T00:00:00.000Z",
    observedAt: "2026-09-14T00:01:00.000Z",
    initialBatchReference: id(90),
    batches: [
      {
        orderBatchReference: id(90),
        sequence: 1,
        acceptanceStatus: "Accepted",
        canRequestAcceptance: false,
        canCancel: false,
        staffCancellation: null,
        canCancelItems: false,
      },
    ],
    canRequestAcceptance: false,
    unfulfillable: null,
    pickupNotCollected: false,
    acceptBy: null,
    awaitingPayment: false,
    currentPhase: phase,
    currentVersion: phase === null ? null : 2,
  });
  const view = parseCurrentOrderQueue({
    items: [item(2, "ORD-10010", "DineIn", null), item(1, "ORD-1001", "Pickup", "Accepted")],
    nextAfterOrderReference: null,
  });
  const all = { orderNumber: "", type: "All", channel: "All", phase: "All" };
  expect(filterCurrentOrderItems(view.items, { ...all, orderNumber: " ord-1001 " })).toHaveLength(
    1,
  );
  expect(filterCurrentOrderItems(view.items, { ...all, type: "DineIn" })).toHaveLength(1);
  expect(
    filterCurrentOrderItems(view.items, { ...all, channel: "TableQr", phase: "Unavailable" }),
  ).toHaveLength(1);
  // DEC-ORDER-CHANNEL-LABEL: no "Website" channel beside "Online"; a table's Web order is its guests'.
  expect(
    filterCurrentOrderItems(view.items, { ...all, channel: "Web", phase: "Unavailable" }),
  ).toHaveLength(0);
});

it("Owner 2026-10-25: Today keeps the business day and earlier orders that still need staff", () => {
  const base = currentOrderQueueFixture().items[0];
  if (base === undefined) throw new Error("fixture");
  // Only the facts the filter reads; the rest is the fixture's order.
  const order = (n: string, listed: string, held = false) => ({
    ...base,
    orderNumber: n,
    listedBusinessDate: listed,
    heldStock: held ? { state: "Open" } : null,
    batches: base.batches.map((batch) => ({ ...batch, canRequestAcceptance: false })),
  });
  const items = [
    order("T-1", "2026-10-25"),
    order("Y-1", "2026-10-24"),
    order("Y-2", "2026-10-24", true),
  ];
  const all = { orderNumber: "", type: "All", channel: "All", phase: "All" };
  const today = { ...all, day: "Today" as const, today: "2026-10-25" };
  const shown = (filters: Parameters<typeof filterCurrentOrderItems>[1]) =>
    filterCurrentOrderItems(items as never, filters).map((item) => item.orderNumber);
  expect(shown({ ...all, day: "All", today: "2026-10-25" })).toEqual(["T-1", "Y-1", "Y-2"]);
  expect(shown(today)).toEqual(["T-1", "Y-2"]);
  // An exact order number finds the order on any day.
  expect(shown({ ...today, orderNumber: "y-1" })).toEqual(["Y-1"]);
  // While the business day is not known yet, nothing is hidden.
  expect(shown({ ...today, today: null })).toHaveLength(3);
});

it("labels a cancelled additional Batch distinctly from unaccepted work", () => {
  const id = (n: number) => `01909968-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
  const view = parseCurrentOrderQueue({
    items: [
      {
        orderReference: id(1),
        orderNumber: "ORD-1001",
        orderType: "DineIn",
        sourceChannel: "Web",
        submittedAt: "2026-09-14T00:00:00.000Z",
        observedAt: "2026-09-14T00:01:00.000Z",
        initialBatchReference: id(2),
        batches: [
          {
            orderBatchReference: id(2),
            sequence: 1,
            acceptanceStatus: "Accepted",
            canRequestAcceptance: false,
            canCancel: false,
            staffCancellation: null,
            canCancelItems: false,
          },
          {
            orderBatchReference: id(3),
            sequence: 2,
            acceptanceStatus: "Cancelled",
            canRequestAcceptance: false,
            canCancel: false,
            staffCancellation: null,
            canCancelItems: false,
          },
        ],
        canRequestAcceptance: false,
        unfulfillable: null,
        pickupNotCollected: false,
        acceptBy: null,
        awaitingPayment: false,
        currentPhase: "Ready",
        currentVersion: 8,
      },
    ],
    nextAfterOrderReference: null,
  });
  const html = renderToStaticMarkup(<CurrentOrderQueueRows view={view} />);
  expect(html).toContain("Round cancelled");
  expect(html).not.toContain("Not accepted");
  // v15 1fc58e90 ⑧: rounds read in staff words; a pickup order's one batch reads as the order.
  expect(html).toContain("Round 1 · First round");
  expect(html).toContain("Round 2 · Added round");
  expect(html).not.toMatch(/Initial|Additional/u);
  const pickup = {
    ...view,
    items: view.items.map((item) => ({
      ...item,
      orderType: "Pickup" as const,
      batches: item.batches.slice(0, 1),
    })),
  };
  const pickupHtml = renderToStaticMarkup(<CurrentOrderQueueRows view={pickup} />);
  // The panel already names the order, so a pickup's one batch has no second heading.
  expect(pickupHtml).toContain('aria-label="Order"');
  expect(pickupHtml).not.toContain("<h3>Order</h3>");
  expect(pickupHtml).not.toContain("Round 1");
  expect(pickupHtml).not.toContain("Round 1");
});

it("keeps payments accessible on cancelled Dining without offering unavailable serving, preserving fulfilled history", () => {
  const order = {
    orderReference: "01909968-0000-7000-8000-000000000001",
    orderNumber: "ORD-1001",
    orderType: "DineIn",
    sourceChannel: "Web",
    submittedAt: "2026-09-14T00:00:00.000Z",
    observedAt: "2026-09-14T00:01:00.000Z",
    initialBatchReference: "01909968-0000-7000-8000-000000000090",
    batches: [],
    canRequestAcceptance: false,
    unfulfillable: null,
    pickupNotCollected: false,
    acceptBy: null,
    awaitingPayment: false,
    currentPhase: "Cancelled",
    currentVersion: 2,
  };
  const item = parseCurrentOrderQueue({ items: [order], nextAfterOrderReference: null }).items[0];
  if (!item) throw new Error("missing synthetic order");
  const render = (currentPhase: string) =>
    renderToStaticMarkup(
      <CurrentOrderDetails
        order={{ ...item, currentPhase }}
        csrf="synthetic"
        locked={false}
        onBusy={() => undefined}
      />,
    );
  expect(render("Cancelled")).toContain("Payments and refunds");
  // Orders v3 (Owner 2026-10-26): serving progress is read with the order, under each round —
  // no switch to open (and no way to get stuck open); none for a cancelled order.
  for (const phase of ["Cancelled", "Accepted", "Fulfilled"])
    expect(render(phase)).not.toContain("View serving progress");
  expect(render("Cancelled")).not.toContain("dining-rounds__status");
  expect(render("Accepted")).toContain("dining-rounds__status");
  expect(render("Fulfilled")).toContain("dining-rounds__status");
});

it("tells someone who can't read payments who refunds a paid order, and says nothing on an unpaid one", () => {
  const order = {
    orderReference: "01909968-0000-7000-8000-000000000001",
    orderNumber: "ORD-1001",
    orderType: "Pickup",
    sourceChannel: "Web",
    submittedAt: "2026-09-14T00:00:00.000Z",
    observedAt: "2026-09-14T00:01:00.000Z",
    initialBatchReference: "01909968-0000-7000-8000-000000000090",
    batches: [],
    canRequestAcceptance: false,
    unfulfillable: null,
    pickupNotCollected: false,
    acceptBy: null,
    awaitingPayment: false,
    currentPhase: "Cancelled",
    currentVersion: 2,
  };
  const item = parseCurrentOrderQueue({ items: [order], nextAfterOrderReference: null }).items[0];
  if (!item) throw new Error("missing synthetic order");
  const render = (patch: Partial<typeof item>) =>
    renderToStaticMarkup(
      <CurrentOrderDetails
        order={{ ...item, ...patch }}
        csrf="synthetic"
        locked={false}
        onBusy={() => undefined}
      />,
    );
  const paid = { amountMinor: "1130", currencyCode: "CAD" as const };
  const cashier = render({ canViewPayments: false, paidOnline: paid });
  expect(cashier).toContain("Ask the manager or owner for refunds.");
  expect(cashier).not.toContain("Payments and refunds");
  const unpaid = render({ canViewPayments: false, paidOnline: null });
  expect(unpaid).not.toContain("Ask the manager or owner for refunds.");
  // Someone who may read payments gets the payments, not the hint.
  const manager = render({ canViewPayments: true, paidOnline: paid });
  expect(manager).toContain("Payments and refunds");
  expect(manager).not.toContain("Ask the manager or owner for refunds.");
  setLanguageForTest("zh-Hans");
  try {
    expect(render({ canViewPayments: false, paidOnline: paid })).toContain("退款请找店长或店主。");
  } finally {
    setLanguageForTest("en");
  }
});

it("WP-2423 batch 31: a later round's Accept button names its round in the staff's language", () => {
  expect(acceptRoundNumber("12", 1)).toBe("12");
  expect(acceptRoundNumber("12", 2)).toBe("12 · round 2");
  setLanguageForTest("zh-Hans");
  try {
    expect(acceptRoundNumber("12", 1)).toBe("12");
    expect(acceptRoundNumber("12", 3)).toBe("12 · 第 3 轮");
  } finally {
    setLanguageForTest("en");
  }
});

it("WP-2423: shows order times in the Store's time zone", () => {
  // Batch 64: the staff clock; a date of this year is written without the year.
  pinFixtureYear();
  onTestFinished(() => {
    vi.useRealTimers();
  });
  expect(storeTime("2026-10-08T01:30:00.000Z", "America/Toronto")).toBe("21:30");
  expect(storeTime("2026-10-08T01:30:00.000Z", "America/Toronto", true)).toBe("Wed, Oct 7 21:30");
  expect(storeTime("2026-10-08T01:30:00.000Z", undefined)).toBe("01:30 UTC");
});

it("WP-2423: shows what was ordered with options, notes and totals", () => {
  const money = (amountMinor: string) => ({ amountMinor, currencyCode: "CAD" });
  const html = renderToStaticMarkup(
    <CurrentOrderLines
      lines={{
        items: [
          {
            orderItemReference: "a",
            orderBatchReference: "b",
            batchKnown: true,
            name: "Latte — Regular (12 oz)",
            options: [
              { name: "Oat milk", quantity: 1 },
              { name: "Extra shot", quantity: 2 },
            ],
            quantity: 2,
            ageCheck: false,
            customerNote: "Extra hot",
            unitPrice: money("700"),
            subtotal: money("1400"),
            discount: money("0"),
            tax: money("182"),
            fee: money("0"),
            total: money("1582"),
            canCancel: false,
            cancellation: null,
          },
        ],
        totals: {
          subtotal: money("1400"),
          discount: money("0"),
          tax: money("182"),
          fee: money("0"),
          total: money("1582"),
          taxRounding: money("0"),
          tip: money("237"),
        },
      }}
    />,
  );
  expect(html).toContain("2 ×");
  expect(html).toContain("Oat milk · Extra shot × 2");
  expect(html).toContain("Note: Extra hot");
  expect(html).not.toContain("Discount");
  // WP-2423 (3cd0f8dd M1): the tip the payment carried, and a total equal to what was paid.
  expect(html).toContain("<dt>Tip</dt><dd>$2.37</dd>");
  expect(html).toContain("<dt>Total</dt><dd>$18.19</dd>");
  const untipped = (tip: { amountMinor: string; currencyCode: string } | null) =>
    renderToStaticMarkup(
      <CurrentOrderLines
        lines={{
          items: [],
          totals: {
            subtotal: money("1400"),
            discount: money("0"),
            tax: money("182"),
            fee: money("0"),
            total: money("1582"),
            taxRounding: money("0"),
            tip,
          },
        }}
      />,
    );
  for (const tip of [null, money("0")]) {
    expect(untipped(tip)).not.toContain("Tip");
    expect(untipped(tip)).toContain("<dt>Total</dt><dd>$15.82</dd>");
  }
  expect(orderMoney({ amountMinor: "5", currencyCode: "CAD" })).toBe("$0.05");
  expect(orderMoney({ amountMinor: "500", currencyCode: "JPY" })).toBe("JPY 500");
});

it("WP-2423: shows a paid order that was not accepted in time as expired and refunded, never acceptable", () => {
  const expired = {
    orderReference: "01909968-0000-7000-8000-000000000013",
    orderNumber: "13",
    orderType: "Pickup",
    sourceChannel: "Qr",
    submittedAt: "2026-10-08T19:07:59.000Z",
    observedAt: "2026-10-08T23:51:00.000Z",
    initialBatchReference: "01909968-0000-7000-8000-000000000091",
    batches: [
      {
        orderBatchReference: "01909968-0000-7000-8000-000000000091",
        sequence: 1,
        acceptanceStatus: "NotAccepted",
        canRequestAcceptance: false,
        canCancel: false,
        staffCancellation: null,
        canCancelItems: false,
      },
    ],
    canRequestAcceptance: false,
    unfulfillable: "CapacityExpired",
    pickupNotCollected: false,
    acceptBy: null,
    awaitingPayment: false,
    currentPhase: "Submitted",
    currentVersion: 1,
  };
  const view = parseCurrentOrderQueue({ items: [expired], nextAfterOrderReference: null });
  const html = renderToStaticMarkup(<CurrentOrderQueueRows view={view} />);
  expect(html).toContain("Expired · refunded");
  expect(html).toContain('data-phase="Expired"');
  expect(html).toContain("Not accepted before its preparation slot expired.");
  const filters = { orderNumber: "", type: "All", channel: "All" };
  expect(filterCurrentOrderItems(view.items, { ...filters, phase: "Expired" })).toHaveLength(1);
  expect(filterCurrentOrderItems(view.items, { ...filters, phase: "Submitted" })).toHaveLength(0);
  // The client refuses an acceptance offer for such an order.
  expect(() =>
    parseCurrentOrderQueue({
      items: [{ ...expired, canRequestAcceptance: true }],
      nextAfterOrderReference: null,
    }),
  ).toThrow();
  expect(() =>
    parseCurrentOrderQueue({
      items: [
        {
          ...expired,
          batches: [{ ...expired.batches[0], canRequestAcceptance: true }],
        },
      ],
      nextAfterOrderReference: null,
    }),
  ).toThrow();
});

it("WP-2423: shows a pickup the Store closed as not collected", () => {
  const order = {
    orderReference: "01909968-0000-7000-8000-000000000004",
    orderNumber: "4",
    orderType: "Pickup",
    sourceChannel: "Qr",
    submittedAt: "2026-10-08T16:08:00.000Z",
    observedAt: "2026-10-09T05:00:00.000Z",
    initialBatchReference: "01909968-0000-7000-8000-000000000092",
    batches: [
      {
        orderBatchReference: "01909968-0000-7000-8000-000000000092",
        sequence: 1,
        acceptanceStatus: "Accepted",
        canRequestAcceptance: false,
        canCancel: false,
        staffCancellation: null,
        canCancelItems: false,
      },
    ],
    canRequestAcceptance: false,
    unfulfillable: null,
    pickupNotCollected: true,
    acceptBy: null,
    awaitingPayment: false,
    currentPhase: "Accepted",
    currentVersion: 2,
  };
  const view = parseCurrentOrderQueue({ items: [order], nextAfterOrderReference: null });
  const html = renderToStaticMarkup(<CurrentOrderQueueRows view={view} />);
  expect(html).toContain("Not collected");
  expect(html).toContain('data-phase="NotCollected"');
  expect(html).toContain("not refunded automatically");
  const filters = { orderNumber: "", type: "All", channel: "All" };
  expect(filterCurrentOrderItems(view.items, { ...filters, phase: "NotCollected" })).toHaveLength(
    1,
  );
  expect(filterCurrentOrderItems(view.items, { ...filters, phase: "Accepted" })).toHaveLength(0);
});

it("WP-2423: an accepted order the kitchen shows nothing for yet counts under In progress", () => {
  const accepted = currentOrderQueueFixture().items[2];
  if (accepted === undefined) throw new Error("fixture");
  const [order] = parseCurrentOrderQueue({
    items: [accepted],
    nextAfterOrderReference: null,
  }).items;
  if (order === undefined) throw new Error("fixture");
  const items = [
    { ...order, orderType: "DineIn", currentPhase: "Accepted", kitchenPhase: null },
    { ...order, orderType: "Pickup", currentPhase: "Accepted", kitchenPhase: null },
    { ...order, orderType: "Pickup", currentPhase: "Accepted", kitchenPhase: "Ready" },
  ] as const;
  const count = (phase: string) =>
    filterCurrentOrderItems(items, { orderNumber: "", type: "All", channel: "All", phase }).length;
  expect(count("InProgress")).toBe(2);
  expect(count("Ready")).toBe(1);
  // The "Accepted" status filter still means exactly that.
  expect(count("Accepted")).toBe(2);
});

it("WP-2423: the list's filters survive in its address, and only what the page offers is read", () => {
  const filters = {
    orderNumber: "6",
    type: "DineIn",
    channel: "TableQr",
    phase: "InProgress",
    day: "All" as const,
  };
  expect(ordersListSearch(filters)).toBe(
    "?order=6&type=DineIn&channel=TableQr&status=InProgress&day=All",
  );
  expect(readOrdersListSearch(ordersListSearch(filters))).toEqual(filters);
  const defaults = {
    orderNumber: "",
    type: "All",
    channel: "All",
    phase: "All",
    day: "Today" as const,
  };
  expect(ordersListSearch(defaults)).toBe("");
  expect(readOrdersListSearch("")).toEqual(defaults);
  expect(readOrdersListSearch("?type=Delivery&channel=Fax&status=Gone&day=Yesterday")).toEqual(
    defaults,
  );
});

it("WP-2423: a row's amount is what the Store kept, and says what went back at any width", () => {
  const accepted = currentOrderQueueFixture().items[2];
  if (accepted === undefined) throw new Error("fixture");
  const row = (
    paymentPosition: {
      refundedMinor: string;
      refundPendingMinor: string;
      refundNotSentMinor?: string;
      refundOnMachineMinor?: string;
    } | null,
  ) =>
    renderToStaticMarkup(
      <CurrentOrderQueueRows
        view={parseCurrentOrderQueue({
          items: [
            {
              ...accepted,
              paidOnline: { amountMinor: "3137", currencyCode: "CAD" },
              paymentPosition,
            },
          ],
          nextAfterOrderReference: null,
        })}
      />,
    );
  const partly = row({
    refundedMinor: "1569",
    refundPendingMinor: "0",
    refundNotSentMinor: "0",
    refundOnMachineMinor: "0",
  });
  expect(partly).toContain('<span class="order-row__money">$15.68</span>');
  expect(partly).toContain('<span class="order-row__refunded">$15.69 refunded</span>');
  expect(partly).not.toContain('<span class="order-row__paid">partly refunded');
  const full = row({
    refundedMinor: "3137",
    refundPendingMinor: "0",
    refundNotSentMinor: "0",
    refundOnMachineMinor: "0",
  });
  expect(full).toContain('<span class="order-row__money">$0.00</span>');
  expect(full).toContain('<span class="order-row__refunded">$31.37 refunded</span>');
  // Money still on its way back was not returned yet: the amount stands and the row says so.
  const pending = row({
    refundedMinor: "0",
    refundPendingMinor: "1569",
    refundNotSentMinor: "0",
    refundOnMachineMinor: "0",
  });
  expect(pending).toContain('<span class="order-row__money">$31.37</span>');
  expect(pending).toContain("refund sent, waiting on the bank");
  expect(row(null)).toContain('<span class="order-row__money">$31.37</span>');
});

it("WP-2423 M16: a refund recorded but never sent is not called on its way", () => {
  const accepted = currentOrderQueueFixture().items[2];
  if (accepted === undefined) throw new Error("fixture");
  const order = parseCurrentOrderQueue({
    items: [{ ...accepted, paidOnline: { amountMinor: "3137", currencyCode: "CAD" } }],
    nextAfterOrderReference: null,
  }).items[0];
  if (order === undefined) throw new Error("fixture");
  const position = (pending: string, notSent: string, onMachine = "0") => ({
    refundedMinor: "0",
    refundPendingMinor: pending,
    refundNotSentMinor: notSent,
    refundOnMachineMinor: onMachine,
  });
  expect(onlinePaymentText(order, position("1569", "1569"))).toBe(
    "Paid online $31.37 · refund not sent yet",
  );
  expect(onlinePaymentText(order, position("1569", "0"))).toBe(
    "Paid online $31.37 · refund sent, waiting on the bank",
  );
  expect(
    onlinePaymentText(order, { ...position("1569", "0"), refundedMinor: "3137" }),
  ).not.toContain("refunded in full");
  const note = (p: ReturnType<typeof position>) =>
    renderToStaticMarkup(<OnlineRefundNote order={order} position={p} />);
  expect(note(position("1569", "1569"))).toContain(
    "A refund of $15.69 is recorded but not sent yet.",
  );
  expect(note(position("1569", "1569"))).not.toContain("on its way");
  // WP-2423 M16: a request waiting for approval is not offered as something to send from the
  // payment page (which can only say it waits); approved and unread states are said as they are.
  const withApprovals = (
    p: ReturnType<typeof position>,
    approvals: { amountMinor: string; state: "AwaitingApproval" | "Approved" | "NotSent" }[] | null,
    canSend: boolean | null = approvals === null ? null : true,
  ) =>
    renderToStaticMarkup(
      <OnlineRefundNote order={order} position={p} approvals={approvals} canSend={canSend} />,
    );
  const waiting = withApprovals(position("1569", "1569"), [
    { amountMinor: "1569", state: "AwaitingApproval" },
  ]);
  expect(waiting).toContain(
    "A refund of $15.69 is recorded and waiting for approval. It is sent once it is approved under Approvals.",
  );
  expect(waiting).not.toContain("to send it");
  expect(
    withApprovals(position("1569", "1569"), [{ amountMinor: "1569", state: "Approved" }]),
  ).toContain(
    "A refund of $15.69 is approved and is being sent. If it is still not sent in a minute, send it from Approvals.",
  );
  // WP-2423 M14: a cashier's request waits for a manager to send it.
  expect(
    withApprovals(position("1569", "1569"), [{ amountMinor: "1569", state: "NotSent" }]),
  ).toContain(
    "A refund of $15.69 was asked for and is not sent yet. A manager or the owner sends it from Approvals.",
  );
  const mixed = withApprovals(position("3137", "3137"), [
    { amountMinor: "1000", state: "AwaitingApproval" },
  ]);
  expect(mixed).toContain("A refund of $10.00 is recorded and waiting for approval.");
  expect(mixed).toContain(
    "A refund of $21.37 is recorded but not sent yet. Open the payment under Payments and refunds to send it.",
  );
  expect(withApprovals(position("1569", "1569"), [])).toContain(
    "Open the payment under Payments and refunds to send it.",
  );
  // Unread (the approval list failed): where it stands, never that this reader can send it.
  expect(note(position("1569", "1569"))).toContain(
    "A refund of $15.69 is recorded but not sent yet. Open the payment under Payments and refunds to see where it stands.",
  );
  expect(note(position("1569", "1569"))).not.toContain("to send it");
  // WP-2423 M14: a cashier holds payment.refund.request, so they open payments, but they can't
  // send (payment.refund.execute): their unsent request is sent by a manager or the owner.
  const cashierCanOpen = withApprovals(position("1569", "1569"), [], false);
  expect(cashierCanOpen).toContain(
    "A refund of $15.69 is recorded but not sent yet. A manager or the owner sends it.",
  );
  expect(cashierCanOpen).not.toContain("to send it");
  // A cashier (no payment access) can't open the payment page: they are told who sends it.
  const cashierNote = renderToStaticMarkup(
    <OnlineRefundNote
      order={{ ...order, canViewPayments: false }}
      position={position("1569", "1569")}
      approvals={null}
    />,
  );
  expect(cashierNote).toContain(
    "A refund of $15.69 is recorded but not sent yet. A manager or the owner sends it.",
  );
  expect(cashierNote).not.toContain("Payments and refunds");
  expect(note(position("1569", "0"))).toContain(
    "A refund of $15.69 was sent and is waiting on the card company.",
  );
  expect(note(position("1569", "0", "1569"))).toContain(
    "A refund of $15.69 is still to be made on the card machine.",
  );
});

it("WP-2423 Q1: grades the acceptance window and shows it only while the order can be accepted", () => {
  const at = Date.parse("2026-10-10T12:00:00.000Z");
  const by = (minutes: number) => new Date(at + minutes * 60_000).toISOString();
  expect(acceptanceWindow(null, at)).toBeNull();
  expect(acceptanceWindow(by(25), at)).toEqual({ minutes: 25, tier: "ok" });
  expect(acceptanceWindow(by(10), at)).toEqual({ minutes: 10, tier: "warning" });
  expect(acceptanceWindow(by(4.5), at)).toEqual({ minutes: 5, tier: "urgent" });
  expect(acceptanceWindow(by(0), at)).toEqual({ minutes: 0, tier: "lapsed" });
  const order = {
    orderReference: "01909968-0000-7000-8000-000000000021",
    orderNumber: "21",
    orderType: "Pickup",
    sourceChannel: "Qr",
    submittedAt: "2026-10-10T11:50:00.000Z",
    observedAt: "2026-10-10T11:59:00.000Z",
    initialBatchReference: "01909968-0000-7000-8000-000000000092",
    batches: [
      {
        orderBatchReference: "01909968-0000-7000-8000-000000000092",
        sequence: 1,
        acceptanceStatus: "NotAccepted",
        canRequestAcceptance: true,
        canCancel: false,
        staffCancellation: null,
        canCancelItems: false,
      },
    ],
    canRequestAcceptance: true,
    unfulfillable: null,
    pickupNotCollected: false,
    acceptBy: by(8),
    awaitingPayment: false,
    currentPhase: "Submitted",
    currentVersion: 1,
  };
  const view = parseCurrentOrderQueue({ items: [order], nextAfterOrderReference: null });
  expect([...awaitingBatchReferences(view)]).toEqual(["01909968-0000-7000-8000-000000000092"]);
  const html = renderToStaticMarkup(<CurrentOrderQueueRows view={view} now={at} />);
  expect(html).toContain('data-tier="warning"');
  expect(html).toContain("Accept within 8 min");
  expect(
    renderToStaticMarkup(<CurrentOrderQueueRows view={view} now={at + 9 * 60_000} />),
  ).toContain("Acceptance window ended · refund pending");
  // Without acceptance authority there is nothing for this person to act on.
  const readOnly = parseCurrentOrderQueue({
    items: [
      {
        ...order,
        canRequestAcceptance: false,
        batches: [{ ...order.batches[0], canRequestAcceptance: false }],
      },
    ],
    nextAfterOrderReference: null,
  });
  expect(renderToStaticMarkup(<CurrentOrderQueueRows view={readOnly} now={at} />)).not.toContain(
    "Accept within",
  );
});

it("WP-2423 UI refresh: a row reads the order's age, status tone and amount taken from its own data", () => {
  const at = Date.parse("2026-10-10T12:00:00.000Z");
  const by = (minutes: number) => new Date(at + minutes * 60_000).toISOString();
  const waiting = {
    orderReference: "01909968-0000-7000-8000-000000000021",
    orderNumber: "21",
    orderType: "Pickup",
    sourceChannel: "Qr",
    submittedAt: "2026-10-10T11:48:00.000Z",
    observedAt: "2026-10-10T11:59:00.000Z",
    initialBatchReference: "01909968-0000-7000-8000-000000000092",
    batches: [
      {
        orderBatchReference: "01909968-0000-7000-8000-000000000092",
        sequence: 1,
        acceptanceStatus: "NotAccepted",
        canRequestAcceptance: true,
        canCancel: false,
        staffCancellation: null,
        canCancelItems: false,
      },
    ],
    canRequestAcceptance: true,
    unfulfillable: null,
    pickupNotCollected: false,
    acceptBy: by(8),
    awaitingPayment: false,
    paidOnline: { amountMinor: "1130", currencyCode: "CAD" },
    currentPhase: "Submitted",
    currentVersion: 1,
  };
  const one = (value: object) => {
    const item = parseCurrentOrderQueue({ items: [value], nextAfterOrderReference: null }).items[0];
    if (item === undefined) throw new Error("no order");
    return item;
  };
  const order = one(waiting);
  expect(orderAgeText(order, at)).toBe("12 min");
  expect(orderAgeText(order, at + 60 * 60_000)).toBe("1 h 12 min");
  expect(orderAgeText(order, Date.parse(waiting.submittedAt) + 10_000)).toBe("Just now");
  // Waiting for acceptance is a warning, then danger in the last five minutes.
  expect(orderStatusTone(order, at)).toBe("warning");
  expect(orderStatusTone(order, at + 4 * 60_000)).toBe("danger");
  expect(orderAmountTaken(order)).toEqual({ amountMinor: "1130", currencyCode: "CAD" });
  const finished = one({
    ...waiting,
    canRequestAcceptance: false,
    acceptBy: null,
    currentPhase: "Fulfilled",
    currentVersion: 3,
    batches: [{ ...waiting.batches[0], acceptanceStatus: "Accepted", canRequestAcceptance: false }],
  });
  expect(orderAgeText(finished, at)).toBeNull();
  expect(orderStatusTone(finished, at)).toBe("done");
  expect(orderStatusTone({ ...finished, currentPhase: "Cancelled" }, at)).toBe("cancelled");
  // Orders v2: the ready tone follows the phase, not its words, so it holds in Chinese too.
  setLanguageForTest("zh-Hans");
  expect(orderStatusTone({ ...finished, currentPhase: "Ready" }, at)).toBe("ready");
  setLanguageForTest("en");
  expect(orderAmountTaken(one({ ...waiting, paidOnline: null }))).toBeNull();
  const html = renderToStaticMarkup(
    <CurrentOrderQueueRows
      view={parseCurrentOrderQueue({ items: [waiting], nextAfterOrderReference: null })}
      now={at}
    />,
  );
  expect(html).toContain('<span class="order-workbench-age" data-tone="warning">12 min</span>');
  expect(html).toContain('data-tone="warning" data-phase="Submitted"');
  // A plain online payment is the amount alone; only exceptions get words under it.
  expect(html).toContain(
    '<span class="order-workbench-amount"><span class="order-row__money">$11.30</span></span>',
  );
  // The order number is the row's heading and the button that opens it.
  expect(html).toMatch(/<h3 class="order-row__number"><button[^>]*>21<\/button><\/h3>/u);
  // No payment recorded is said, never shown as a made-up amount.
  expect(
    renderToStaticMarkup(
      <CurrentOrderQueueRows
        view={parseCurrentOrderQueue({
          items: [{ ...waiting, paidOnline: null }],
          nextAfterOrderReference: null,
        })}
        now={at}
      />,
    ),
  ).toContain("No payment recorded");
});

it("WP-2423 Q1: shows an unpaid submission as awaiting payment, never acceptable or counted", () => {
  const unpaid = {
    orderReference: "01909968-0000-7000-8000-000000000031",
    orderNumber: "31",
    orderType: "Pickup",
    sourceChannel: "Qr",
    submittedAt: "2026-10-10T11:50:00.000Z",
    observedAt: "2026-10-10T11:59:00.000Z",
    initialBatchReference: "01909968-0000-7000-8000-000000000093",
    batches: [
      {
        orderBatchReference: "01909968-0000-7000-8000-000000000093",
        sequence: 1,
        acceptanceStatus: "NotAccepted",
        canRequestAcceptance: false,
        canCancel: false,
        staffCancellation: null,
        canCancelItems: false,
      },
    ],
    canRequestAcceptance: false,
    unfulfillable: null,
    pickupNotCollected: false,
    acceptBy: null,
    awaitingPayment: true,
    currentPhase: "Submitted",
    currentVersion: 1,
  };
  const view = parseCurrentOrderQueue({ items: [unpaid], nextAfterOrderReference: null });
  const html = renderToStaticMarkup(<CurrentOrderQueueRows view={view} now={Date.now()} />);
  expect(html).toContain('data-phase="AwaitingPayment"');
  expect(html).toContain("Awaiting payment");
  expect(awaitingBatchReferences(view).size).toBe(0);
  const filters = { orderNumber: "", type: "All", channel: "All" };
  expect(
    filterCurrentOrderItems(view.items, { ...filters, phase: "AwaitingPayment" }),
  ).toHaveLength(1);
  expect(filterCurrentOrderItems(view.items, { ...filters, phase: "Submitted" })).toHaveLength(0);
  for (const item of [
    { ...unpaid, canRequestAcceptance: true },
    { ...unpaid, batches: [{ ...unpaid.batches[0], canRequestAcceptance: true }] },
    { ...unpaid, acceptBy: "2026-10-10T12:20:00.000Z" },
    { ...unpaid, currentPhase: "Accepted", currentVersion: 2 },
  ])
    expect(() =>
      parseCurrentOrderQueue({ items: [item], nextAfterOrderReference: null }),
    ).toThrow();
});

it("WP-2423 Q6: offers cancellation only where allowed and shows the Store's cancellation", () => {
  const id = (n: number) => `01909968-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
  const batch = {
    orderBatchReference: id(90),
    sequence: 1,
    acceptanceStatus: "Accepted",
    canRequestAcceptance: false,
    canCancel: false,
    staffCancellation: null as null | Record<string, string>,
    canCancelItems: false,
  };
  const pickup = {
    orderReference: id(1),
    orderNumber: "ORD-1001",
    orderType: "Pickup",
    sourceChannel: "Qr",
    submittedAt: "2026-10-11T12:00:00.000Z",
    observedAt: "2026-10-11T12:10:00.000Z",
    initialBatchReference: id(90),
    batches: [
      {
        ...batch,
        staffCancellation: {
          reasonCode: "SOLD_OUT",
          cancelledAt: "2026-10-11T12:05:00.000Z",
          refundStatus: "Pending",
        },
      },
    ],
    canRequestAcceptance: false,
    unfulfillable: null,
    pickupNotCollected: false,
    acceptBy: null,
    awaitingPayment: false,
    currentPhase: "Cancelled",
    currentVersion: 4,
  };
  const pickupHtml = renderToStaticMarkup(
    <CurrentOrderQueueRows
      view={parseCurrentOrderQueue({ items: [pickup], nextAfterOrderReference: null })}
    />,
  );
  expect(pickupHtml).toContain('data-phase="Cancelled"');
  expect(pickupHtml).toContain("Cancelled by store · refund pending");
  expect(pickupHtml).toContain("Reason: Sold out");
  expect(pickupHtml).toContain("is being refunded in full");
  const dining = {
    ...pickup,
    orderReference: id(2),
    orderType: "DineIn",
    currentPhase: "InProgress",
    batches: [
      { ...batch },
      {
        ...batch,
        orderBatchReference: id(91),
        sequence: 2,
        acceptanceStatus: "Cancelled",
        staffCancellation: {
          reasonCode: "CUSTOMER_REQUEST",
          cancelledAt: "2026-10-11T12:06:00.000Z",
          refundStatus: "Refunded",
        },
      },
      { ...batch, orderBatchReference: id(92), sequence: 3, canCancel: true },
    ],
  };
  const view = parseCurrentOrderQueue({ items: [dining], nextAfterOrderReference: null });
  const diningHtml = renderToStaticMarkup(
    <CurrentOrderQueueRows
      view={view}
      action={(_order, row) => (row.canCancel ? `cancel:${row.sequence}` : null)}
    />,
  );
  expect(diningHtml).toContain("Round 2 cancelled · refunded");
  expect(diningHtml).toContain("Reason: Customer request");
  expect(diningHtml).toContain("was refunded in full");
  expect(diningHtml).toContain("cancel:3");
  expect(diningHtml).not.toContain("cancel:1");
  expect(diningHtml).not.toContain("cancel:2");
  expect(diningHtml).not.toContain("SOLD_OUT");
});

it("WP-2423 M16: a cancellation covered by earlier refunds still in flight is not called refunded in full", () => {
  const id = (n: number) => `01909968-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
  const order = {
    orderReference: id(1),
    orderNumber: "44",
    orderType: "Pickup",
    sourceChannel: "Qr",
    submittedAt: "2026-10-11T12:00:00.000Z",
    observedAt: "2026-10-11T12:10:00.000Z",
    initialBatchReference: id(90),
    batches: [
      {
        orderBatchReference: id(90),
        sequence: 1,
        acceptanceStatus: "Cancelled",
        canRequestAcceptance: false,
        canCancel: false,
        canCancelItems: false,
        staffCancellation: {
          reasonCode: "SOLD_OUT",
          cancelledAt: "2026-10-11T12:05:00.000Z",
          refundStatus: "Refunded",
          refundMethod: "Online",
          refundAmountMinor: "0",
        },
      },
    ],
    canRequestAcceptance: false,
    unfulfillable: null,
    pickupNotCollected: false,
    acceptBy: null,
    awaitingPayment: false,
    paidOnline: { amountMinor: "1130", currencyCode: "CAD" },
    currentPhase: "Cancelled",
    currentVersion: 4,
  };
  const html = (position: Record<string, string>) =>
    renderToStaticMarkup(
      <CurrentOrderQueueRows
        view={parseCurrentOrderQueue({ items: [order], nextAfterOrderReference: null })}
        paymentPositions={
          new Map([
            [
              id(1),
              {
                refundedMinor: "0",
                refundPendingMinor: "0",
                refundNotSentMinor: "0",
                refundOnMachineMinor: "0",
                ...position,
              },
            ],
          ])
        }
      />,
    );
  const unsent = html({ refundPendingMinor: "1130", refundNotSentMinor: "1130" });
  expect(unsent).not.toContain("was refunded in full");
  expect(unsent).toContain(
    "Cancelled. Earlier refunds cover the whole payment; $11.30 of them is not sent yet.",
  );
  const sending = html({ refundPendingMinor: "1130" });
  expect(sending).toContain(
    "Cancelled. Earlier refunds cover the whole payment; $11.30 of them is on its way.",
  );
  expect(html({ refundedMinor: "1130" })).toContain("was refunded in full");
});

it("WP-2423 live minor 11: a round refunded in part before Can't make it is refunded the rest, not in full", () => {
  const id = (n: number) => `01909968-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
  const pending = {
    reasonCode: "SOLD_OUT",
    cancelledAt: "2026-10-11T12:05:00.000Z",
    refundStatus: "Pending",
    refundMethod: "Online",
    refundAmountMinor: null,
  };
  const batch = (n: number, extra: object) => ({
    orderBatchReference: id(90 + n),
    sequence: n,
    acceptanceStatus: "Accepted",
    canRequestAcceptance: false,
    canCancel: false,
    staffCancellation: null,
    canCancelItems: false,
    ...extra,
  });
  const pickup = {
    orderReference: id(1),
    orderNumber: "ORD-1001",
    orderType: "Pickup",
    sourceChannel: "Qr",
    submittedAt: "2026-10-11T12:00:00.000Z",
    observedAt: "2026-10-11T12:10:00.000Z",
    initialBatchReference: id(91),
    batches: [batch(1, { staffCancellation: pending })],
    canRequestAcceptance: false,
    unfulfillable: null,
    pickupNotCollected: false,
    acceptBy: null,
    awaitingPayment: false,
    currentPhase: "Cancelled",
    currentVersion: 4,
  };
  const render = (order: object, refunded: string[], language: "en" | "zh-Hans" = "en") => {
    setLanguageForTest(language);
    try {
      return renderToStaticMarkup(
        <CurrentOrderQueueRows
          view={parseCurrentOrderQueue({ items: [order], nextAfterOrderReference: null })}
          paymentPositions={
            new Map([
              [
                id(1),
                {
                  refundedMinor: "890",
                  refundPendingMinor: "0",
                  refundNotSentMinor: "0",
                  refundOnMachineMinor: "0",
                },
              ],
            ])
          }
          itemRefunds={new Map([[id(1), new Set(refunded)]])}
        />,
      );
    } finally {
      setLanguageForTest("en");
    }
  };
  // Pickup: $8.90 of one item refunded first, then Can't make it while its refund is not open.
  const partly = render(pickup, [id(91)]);
  expect(partly).toContain(
    "What is left of the payment, including any tip left, is being refunded.",
  );
  expect(partly).not.toContain("in full");
  const zh = render(pickup, [id(91)], "zh-Hans");
  expect(zh).toContain("正在退回付款剩余的全部金额，包括剩余小费。");
  expect(render(pickup, [])).toContain("is being refunded in full");
  // The amount once Payment opens it: the Chinese line never says "Refunding".
  const opened = render(
    {
      ...pickup,
      batches: [batch(1, { staffCancellation: { ...pending, refundAmountMinor: "1240" } })],
    },
    [id(91)],
    "zh-Hans",
  );
  expect(opened).toContain("正在退款");
  expect(opened).not.toContain("Refunding");
  // A table: round 1 had an item refunded from its own payment (an order-wide refund total
  // above zero); round 2's Can't make it refunds its own untouched payment in full.
  const table = {
    ...pickup,
    orderType: "DineIn",
    currentPhase: "InProgress",
    batches: [
      batch(1, {}),
      batch(2, { staffCancellation: pending, acceptanceStatus: "Cancelled" }),
    ],
  };
  const tableHtml = render(table, [id(91)]);
  expect(tableHtml).toContain("is being refunded in full");
  expect(tableHtml).not.toContain("What is left of the payment");
  // Which rounds an order read shows refunded in part: lines taken off with a refund.
  const line = (batchN: number, refund: string | null) => ({
    orderBatchReference: id(90 + batchN),
    cancellation: refund === null ? null : { refund: { amountMinor: refund, currencyCode: "CAD" } },
  });
  expect(
    batchesRefundedEarlier({
      lines: { items: [line(1, "890"), line(2, null), line(3, "0")] },
    } as unknown as Parameters<typeof batchesRefundedEarlier>[0]),
  ).toEqual(new Set([id(91)]));
});

it("WP-2423 Q6 step 2: marks cancelled items, their refund and the refund total", () => {
  const id = (n: number) => `01909968-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
  const money = (amountMinor: string) => ({ amountMinor, currencyCode: "CAD" });
  const line = (n: number, name: string, cancellation: unknown = null) => ({
    orderItemReference: id(200 + n),
    orderBatchReference: id(90),
    name,
    options: [],
    quantity: 1,
    customerNote: null,
    unitPrice: money("1000"),
    subtotal: money("1000"),
    discount: money("0"),
    tax: money("130"),
    fee: money("0"),
    total: money("1130"),
    canCancel: false,
    cancellation,
  });
  const pending = {
    reasonCode: "SOLD_OUT",
    cancelledAt: "2026-10-11T12:04:00.000Z",
    refundStatus: "Pending",
    refund: money("1130"),
    cancellationReference: id(700),
  };
  const { lines } = parseCurrentOrderDetail(
    {
      screenId: "OPS-ORDER-DETAIL",
      pickupContact: null,
      order: {
        orderReference: id(1),
        orderNumber: "ORD-1001",
        orderType: "Pickup",
        sourceChannel: "Qr",
        submittedAt: "2026-10-11T12:00:00.000Z",
        observedAt: "2026-10-11T12:05:00.000Z",
        initialBatchReference: id(90),
        batches: [
          {
            orderBatchReference: id(90),
            sequence: 1,
            acceptanceStatus: "Accepted",
            canRequestAcceptance: false,
            canCancel: false,
            staffCancellation: null,
            canCancelItems: false,
          },
        ],
        canRequestAcceptance: false,
        unfulfillable: null,
        pickupNotCollected: false,
        acceptBy: null,
        awaitingPayment: false,
        currentPhase: "InProgress",
        currentVersion: 5,
      },
      lines: {
        items: [
          line(1, "Synthetic rice bowl"),
          line(2, "Synthetic tea", pending),
          line(3, "Synthetic juice", pending),
          line(4, "Synthetic cake", {
            ...pending,
            refundStatus: "Refunded",
            refund: money("565"),
            cancellationReference: id(701),
          }),
        ],
        totals: {
          subtotal: money("4000"),
          discount: money("0"),
          tax: money("520"),
          fee: money("0"),
          total: money("4520"),
        },
      },
    },
    id(1),
  );
  const html = renderToStaticMarkup(
    <CurrentOrderLines
      lines={lines}
      refundCheck={{ orderReference: id(1), csrf: "synthetic", onChecked: () => undefined }}
    />,
  );
  expect(html.match(/class="order-line-cancelled"/gu)).toHaveLength(3);
  expect(html).toContain("Cancelled · refund pending · $11.30");
  expect(html).toContain("Cancelled · refunded · $5.65");
  expect(html).toContain("Reason: Sold out");
  // One check per pending cancellation; none for a completed refund.
  expect(html.match(/Check refund/gu)).toHaveLength(1);
  // The original total stays; the cancelled items' refund is shown beside it.
  expect(html).toContain("$45.20");
  expect(html).toMatch(
    /Cancelled items refund<\/dt><dd><span class="bop-amount">−\$28\.25<\/span><\/dd>/u,
  );
  // Without a refund check context (or a cancellation reference) no button is offered.
  expect(renderToStaticMarkup(<CurrentOrderLines lines={lines} />)).not.toContain("Check refund");
  // A batch the store cancelled whole marks its remaining lines too.
  const whole = renderToStaticMarkup(
    <CurrentOrderLines lines={lines} cancelledBatches={new Set([id(90)])} />,
  );
  expect(whole.match(/class="order-line-cancelled"/gu)).toHaveLength(4);
  expect(whole).toContain("Cancelled by store");
  // A round whose payment failed is not cancelled yet: its lines say not to prepare it.
  const failed = renderToStaticMarkup(
    <CurrentOrderLines lines={lines} failedPaymentBatches={new Set([id(90)])} />,
  );
  expect(failed.match(/Payment failed · don&#x27;t prepare/gu)).toHaveLength(1);
});
it("46940b76 L2: lists every refund on the order so they add up to what was refunded", () => {
  const money = (amountMinor: string) => ({ amountMinor, currencyCode: "CAD" as const });
  const lines = {
    items: [
      {
        cancellation: {
          refund: money("608"),
        },
      },
    ],
    totals: { total: money("1785") },
  } as unknown as Parameters<typeof orderRefundRows>[1];
  const cancellation = {
    reasonCode: "SOLD_OUT",
    cancelledAt: "2026-10-17T22:05:00.000Z",
    refundStatus: "Refunded",
    refundMethod: "Online",
    refundAmountMinor: "1177",
  } as const;
  const order = (staffCancellation: unknown, orderType = "Pickup") =>
    ({
      orderType,
      batches: [{ sequence: 1, staffCancellation }],
    }) as unknown as Parameters<typeof orderRefundRows>[0];
  const position = {
    refundedMinor: "1785",
    refundPendingMinor: "0",
    refundNotSentMinor: "0",
    refundOnMachineMinor: "0",
  };
  // Order 23 of the 46940b76 run: one item cancelled, then the rest of the order.
  expect(orderRefundRows(order(cancellation), lines, position)).toEqual([
    { label: "Cancelled items refund", amount: money("608") },
    { label: "Order cancellation refund", amount: money("1177") },
    { label: "Total refunded", amount: money("1785") },
  ]);
  // A refund at the customer's request on top is listed too; a dine-in round is named.
  expect(
    orderRefundRows(order(cancellation, "DineIn"), lines, {
      refundedMinor: "2000",
      refundPendingMinor: "100",
      refundNotSentMinor: "0",
      refundOnMachineMinor: "0",
    }).map((row) => [row.label, row.amount?.amountMinor]),
  ).toEqual([
    ["Cancelled items refund", "608"],
    ["Round 1 cancellation refund", "1177"],
    // b61: only money Payment says went back is an "Other refund"; $1.00 not answered yet is
    // listed apart (it was counted as refunded before).
    ["Refunded", "215"],
    ["Total refunded", "2000"],
    ["Refund on its way", "100"],
  ]);
  // Before Payment opens the cancellation's refund its amount is not guessed.
  expect(
    orderRefundRows(order({ ...cancellation, refundAmountMinor: null }), lines, position),
  ).toEqual([
    { label: "Cancelled items refund", amount: money("608") },
    { label: "Order cancellation refund", amount: null },
  ]);
  const html = renderToStaticMarkup(
    <CurrentOrderLines
      lines={
        parseCurrentOrderDetailFixtureLines() as Parameters<typeof CurrentOrderLines>[0]["lines"]
      }
      refundRows={orderRefundRows(order(cancellation), lines, position)}
    />,
  );
  expect(html).toMatch(
    /Cancelled items refund<\/dt><dd><span class="bop-amount">−\$6\.08<\/span><\/dd>/u,
  );
  expect(html).toMatch(
    /Order cancellation refund<\/dt><dd><span class="bop-amount">−\$11\.77<\/span><\/dd>/u,
  );
  expect(html).toMatch(/Total refunded<\/dt><dd><span class="bop-amount">−\$17\.85<\/span><\/dd>/u);
  // Everything paid ($15.76 and the $2.09 tip) was refunded: nothing is left.
  expect(html).toMatch(/<dt>Total after refunds<\/dt><dd>\$0\.00<\/dd>/u);
});

it("v15 2026-11-11 b10: with every paid round cancelled and refunded, the panel says the total after refunds", () => {
  const money = (amountMinor: string) => ({ amountMinor, currencyCode: "CAD" });
  const lines = {
    ...parseCurrentOrderDetailFixtureLines(),
    totals: {
      ...parseCurrentOrderDetailFixtureLines().totals,
      subtotal: money("4164"),
      tax: money("540"),
      total: money("4704"),
      tip: null,
    },
  } as Parameters<typeof CurrentOrderLines>[0]["lines"];
  const refunds = [7, 8, 9].map((round) => ({
    label: `Round ${round} cancellation refund`,
    amount: money("1568"),
  }));
  const rows = [...refunds, { label: "Total refunded", amount: money("4704") }];
  const html = renderToStaticMarkup(<CurrentOrderLines lines={lines} refundRows={rows} />);
  expect(html).toMatch(/<dt>Total<\/dt><dd>\$47\.04<\/dd>/u);
  expect(html).toMatch(/Total refunded<\/dt><dd><span class="bop-amount">−\$47\.04<\/span><\/dd>/u);
  expect(html).toMatch(/<dt>Total after refunds<\/dt><dd>\$0\.00<\/dd>/u);
  // Part refunded: what the order still comes to.
  expect(totalAfterRefunds(money("4704"), [refunds[0] as (typeof rows)[number]])).toEqual(
    money("3136"),
  );
  // A refund whose amount is not known yet: nothing is worked out.
  expect(
    totalAfterRefunds(money("4704"), [{ label: "Round 7 cancellation refund", amount: null }]),
  ).toBeNull();
  expect(totalAfterRefunds(money("4704"), [])).toBeNull();
});
function parseCurrentOrderDetailFixtureLines() {
  const money = (amountMinor: string) => ({ amountMinor, currencyCode: "CAD" });
  return {
    items: [],
    totals: {
      subtotal: money("1576"),
      discount: money("0"),
      tax: money("0"),
      fee: money("0"),
      total: money("1576"),
      taxRounding: money("0"),
      tip: money("209"),
    },
  };
}
const unpaidId = (n: number) => `01909968-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
it("WP-2423: warns staff before an unpaid dine-in round is cancelled and says so in plain words", () => {
  const base = {
    orderBatchReference: unpaidId(90),
    sequence: 1,
    acceptanceStatus: "Accepted",
    canRequestAcceptance: false,
    canCancel: false,
    staffCancellation: null,
    canCancelItems: false,
    paymentDue: null,
  };
  const order = (second: Record<string, unknown>) => ({
    orderReference: unpaidId(1),
    orderNumber: "ORD-1007",
    orderType: "DineIn",
    sourceChannel: "Qr",
    submittedAt: "2026-09-14T00:00:00.000Z",
    observedAt: "2026-09-14T00:10:00.000Z",
    initialBatchReference: unpaidId(90),
    batches: [base, { ...base, orderBatchReference: unpaidId(91), sequence: 2, ...second }],
    canRequestAcceptance: false,
    unfulfillable: null,
    pickupNotCollected: false,
    acceptBy: null,
    awaitingPayment: false,
    currentPhase: "Accepted",
    currentVersion: 3,
  });
  const render = (second: Record<string, unknown>, now = Date.parse("2026-09-14T00:10:00.000Z")) =>
    renderToStaticMarkup(
      <CurrentOrderQueueRows
        view={parseCurrentOrderQueue({ items: [order(second)], nextAfterOrderReference: null })}
        timeZone="America/Toronto"
        now={now}
      />,
    );
  const failed = render({
    acceptanceStatus: "NotAccepted",
    paymentDue: { status: "Failed", cancelsAt: "2026-09-14T00:30:00.000Z" },
  });
  // In the summary row and in the round itself, as a warning, with the Store-local time.
  expect(failed).toContain("Round 2: Payment failed · will be cancelled automatically at 20:30");
  expect(failed).toMatch(
    /<p class="order-workbench-closed" role="note"><span class="order-accept-by" data-tier="urgent">Payment failed · will be cancelled automatically at 20:30<\/span>/u,
  );
  // Batch 70 (gap G13): staff who take payments are told they can still take it here. Batch 72
  // (v15 b70 live): never "the card was declined" — the phone payment may have been stopped.
  expect(failed).toContain(
    "Don&#x27;t prepare it yet: the guest&#x27;s phone payment didn&#x27;t go through, and nothing was charged on it. Take it below on the card machine or in cash.",
  );
  expect(failed).not.toContain("declined");
  expect(failed).not.toContain("Acceptance: Not accepted");
  // Plain words, never internal codes.
  // Owner 2026-10-26: the type and channel are said once (row and panel header), not repeated.
  expect(failed).not.toContain("<dt>Order type</dt>");
  expect(failed).toContain("Dine-in · Table QR code");
  expect(failed).not.toMatch(/>DineIn<|>Qr</u);
  // Once the time has passed the round reads as being cancelled.
  expect(
    render(
      {
        acceptanceStatus: "NotAccepted",
        paymentDue: { status: "Failed", cancelsAt: "2026-09-14T00:30:00.000Z" },
      },
      Date.parse("2026-09-14T00:31:00.000Z"),
    ),
  ).toContain("Payment failed · being cancelled automatically");
  const awaiting = render({
    acceptanceStatus: "NotAccepted",
    paymentDue: { status: "Awaiting", cancelsAt: null },
  });
  expect(awaiting).toContain('data-tier="warning">Round 2: Awaiting payment');
  expect(awaiting).toContain("the guest has not paid for this round");
  // After the System cancelled it: not paid, nothing charged; not mistaken for a store cancellation.
  const cancelled = render({ acceptanceStatus: "Cancelled" });
  expect(cancelled).toContain("Round cancelled · not paid.");
  expect(cancelled).toContain(
    "never went to the kitchen and its items went back to stock. Nothing was charged for it in the system.",
  );
  expect(cancelled).not.toContain("Payment failed");
  // Owner 2026-10-26: the row says "2 rounds", not internal counts; the round itself says why.
  expect(cancelled).toContain("2 rounds");
  expect(cancelled).not.toContain("1 cancelled");
});
it("WP-2423: lines of a round cancelled for a failed payment are marked and not owed", () => {
  const line = (n: number, batch: number, amount: string) => ({
    orderItemReference: unpaidId(200 + n),
    orderBatchReference: unpaidId(batch),
    name: "Synthetic dish " + n,
    options: [],
    quantity: 1,
    customerNote: null,
    unitPrice: { amountMinor: "1000", currencyCode: "CAD" },
    subtotal: { amountMinor: "1000", currencyCode: "CAD" },
    discount: { amountMinor: "0", currencyCode: "CAD" },
    tax: { amountMinor: "130", currencyCode: "CAD" },
    fee: { amountMinor: "0", currencyCode: "CAD" },
    total: { amountMinor: amount, currencyCode: "CAD" },
    canCancel: false,
    cancellation: null,
  });
  const batch = {
    orderBatchReference: unpaidId(90),
    sequence: 1,
    acceptanceStatus: "Accepted",
    canRequestAcceptance: false,
    canCancel: false,
    staffCancellation: null,
    canCancelItems: false,
    paymentDue: null,
  };
  const detailInput = {
    screenId: "OPS-ORDER-DETAIL",
    pickupContact: null,
    order: {
      orderReference: unpaidId(1),
      orderNumber: "ORD-1007",
      orderType: "DineIn",
      sourceChannel: "Qr",
      submittedAt: "2026-09-14T00:00:00.000Z",
      observedAt: "2026-09-14T00:40:00.000Z",
      initialBatchReference: unpaidId(90),
      batches: [
        batch,
        {
          ...batch,
          orderBatchReference: unpaidId(91),
          sequence: 2,
          acceptanceStatus: "Cancelled",
        },
      ],
      canRequestAcceptance: false,
      unfulfillable: null,
      pickupNotCollected: false,
      acceptBy: null,
      awaitingPayment: false,
      currentPhase: "Accepted",
      currentVersion: 4,
    },
    lines: {
      items: [line(1, 90, "1130"), line(2, 91, "1130")],
      totals: {
        subtotal: { amountMinor: "2000", currencyCode: "CAD" },
        discount: { amountMinor: "0", currencyCode: "CAD" },
        tax: { amountMinor: "260", currencyCode: "CAD" },
        fee: { amountMinor: "0", currencyCode: "CAD" },
        total: { amountMinor: "2260", currencyCode: "CAD" },
      },
    },
  };
  const detail = parseCurrentOrderDetail(detailInput, unpaidId(1));
  // WP-2423 M163: money taken back on the order is read with the detail and said plainly.
  expect(detail.moneyTakenBack).toBeNull();
  const takenBack = parseCurrentOrderDetail(
    {
      ...detailInput,
      moneyTakenBack: [
        {
          method: "Cash",
          amountMinor: "500",
          currencyCode: "CAD",
          recordedAt: "2026-09-14T01:00:00.000Z",
        },
      ],
    },
    unpaidId(1),
  );
  expect(renderToStaticMarkup(<MoneyTakenBackNote entries={takenBack.moneyTakenBack} />)).toContain(
    "Money taken back $5.00 · Cash",
  );
  expect(renderToStaticMarkup(<MoneyTakenBackNote entries={detail.moneyTakenBack} />)).toBe("");
  expect(() =>
    parseCurrentOrderDetail(
      {
        ...detailInput,
        moneyTakenBack: [
          { method: "Cash", amountMinor: "0", currencyCode: "CAD", recordedAt: "x" },
        ],
      },
      unpaidId(1),
    ),
  ).toThrow();
  // WP-2423 batch 70 review (DEC-PAPER-SLIP-AMOUNT): a paper slip that took another amount is
  // read with the detail and named with why and who; the order stays its own amount.
  expect(detail.paperSlipDifferences).toBeNull();
  const slip = {
    method: "CardMachine",
    slipTakenMinor: "2400",
    orderTakenMinor: "2260",
    differenceMinor: "140",
    reason: "PriceChanged",
    byManager: false,
    recordedBy: "Mei",
    recordedAt: "2026-09-14T01:00:00.000Z",
  };
  const slipped = parseCurrentOrderDetail(
    { ...detailInput, paperSlipDifferences: [slip] },
    unpaidId(1),
  );
  const slipNote = renderToStaticMarkup(
    <PaperSlipDifferenceNote entries={slipped.paperSlipDifferences} />,
  );
  expect(slipNote).toContain(
    "The paper slip took $24.00 (+$1.40 against the order&#x27;s $22.60) · Card machine · A price changed since the slip was written. Recorded by Mei. The order and its payment stay $22.60.",
  );
  const managed = renderToStaticMarkup(
    <PaperSlipDifferenceNote
      entries={
        parseCurrentOrderDetail(
          {
            ...detailInput,
            paperSlipDifferences: [
              {
                ...slip,
                method: "Cash",
                slipTakenMinor: "1500",
                differenceMinor: "-760",
                reason: "ChargedWrongAmount",
                byManager: true,
              },
            ],
          },
          unpaidId(1),
        ).paperSlipDifferences
      }
    />,
  );
  expect(managed).toContain("(−$7.60 against");
  expect(managed).toContain(
    "Cash · Took the wrong amount. Recorded by Mei (a manager, above $5.00).",
  );
  setLanguageForTest("zh-Hans");
  try {
    expect(
      renderToStaticMarkup(<PaperSlipDifferenceNote entries={slipped.paperSlipDifferences} />),
    ).toContain("录入人：Mei");
  } finally {
    setLanguageForTest("en");
  }
  expect(
    renderToStaticMarkup(<PaperSlipDifferenceNote entries={detail.paperSlipDifferences} />),
  ).toBe("");
  for (const corrupt of [
    { differenceMinor: "150" },
    { differenceMinor: "0", slipTakenMinor: "2260" },
    { reason: "Tip" },
    { recordedBy: "" },
    { actorReference: unpaidId(5) },
  ])
    expect(() =>
      parseCurrentOrderDetail(
        { ...detailInput, paperSlipDifferences: [{ ...slip, ...corrupt }] },
        unpaidId(1),
      ),
    ).toThrow();
  const unpaid = unpaidCancelledBatches(detail.view);
  expect([...unpaid]).toEqual([unpaidId(91)]);
  expect(storeCancelledBatches(detail.view).size).toBe(0);
  const html = renderToStaticMarkup(
    <CurrentOrderLines
      lines={detail.lines}
      cancelledBatches={storeCancelledBatches(detail.view)}
      unpaidCancelledBatches={unpaid}
    />,
  );
  expect(html.match(/class="order-line-cancelled"/gu)).toHaveLength(1);
  expect(html).toContain("Cancelled · not paid");
  expect(html).not.toContain("Cancelled by store");
  // v15 2026-10-29: the total is what is charged; the cancelled unpaid round is listed apart.
  expect(html).toMatch(/<dt>Total<\/dt><dd>\$11\.30<\/dd>/u);
  expect(html).toMatch(/Cancelled unpaid rounds · not charged<\/dt><dd>\$11\.30<\/dd>/u);
  expect(html).not.toContain("Total after");
  expect(unpaidCancelledTotal(detail.lines, new Set())).toBeNull();
  // Without unpaid cancelled rounds nothing extra is shown.
  expect(renderToStaticMarkup(<CurrentOrderLines lines={detail.lines} />)).not.toContain(
    "Cancelled unpaid rounds",
  );
  // v15 batch 8: in a table's rounds (Tables panel, Orders), a cancelled dish's line says how it
  // was cancelled once; its serving state never adds "Cancelled" again.
  const progressItem = (n: number, batch: number, sequence: number, phase: string) => ({
    orderItemReference: unpaidId(200 + n),
    orderBatchReference: unpaidId(batch),
    displayName: "Synthetic dish " + n,
    batchSequence: sequence,
    itemOrdinal: 1,
    phase,
    orderedQuantity: 1,
    deliveredQuantity: 0,
    remainingQuantity: phase === "Cancelled" ? 0 : 1,
    itemServiceVersion: 1,
  });
  const roundsHtml = renderToStaticMarkup(
    <DiningRoundsContext.Provider
      value={
        {
          view: {
            sessionPhase: "Active",
            closureStatus: "Open",
            chaseDish: false,
            items: [progressItem(1, 90, 1, "Accepted"), progressItem(2, 91, 2, "Cancelled")],
          },
          unavailable: null,
          busy: false,
          retrying: new Set(),
          serveItem: () => undefined,
          serveRound: () => undefined,
          serveComboPart: () => undefined,
          chaseItem: () => undefined,
        } as never
      }
    >
      <CurrentOrderLines
        lines={detail.lines}
        rounds={{ batches: detail.view.items[0]?.batches ?? [] }}
        cancelledBatches={storeCancelledBatches(detail.view)}
        unpaidCancelledBatches={unpaid}
      />
    </DiningRoundsContext.Provider>,
  );
  expect(roundsHtml.match(/Cancelled · not paid/gu)).toHaveLength(1);
  expect(roundsHtml).not.toMatch(/dining-round-item__state">Cancelled</u);
  // A dish still going keeps its serving state.
  expect(roundsHtml).toContain("Sent to the kitchen");
});
it("WP-2423 item 8 ⑤: a round waiting for staff OK is listed apart and left out of the total", () => {
  const line = (n: number, batch: number, amount: string) => ({
    orderItemReference: unpaidId(300 + n),
    orderBatchReference: unpaidId(batch),
    name: "Synthetic dish " + n,
    options: [],
    quantity: 1,
    customerNote: null,
    unitPrice: { amountMinor: "1000", currencyCode: "CAD" },
    subtotal: { amountMinor: "1000", currencyCode: "CAD" },
    discount: { amountMinor: "0", currencyCode: "CAD" },
    tax: { amountMinor: "130", currencyCode: "CAD" },
    fee: { amountMinor: "0", currencyCode: "CAD" },
    total: { amountMinor: amount, currencyCode: "CAD" },
    canCancel: false,
    cancellation: null,
  });
  const batch = {
    orderBatchReference: unpaidId(90),
    sequence: 1,
    acceptanceStatus: "Accepted",
    canRequestAcceptance: false,
    canCancel: false,
    staffCancellation: null,
    canCancelItems: false,
    paymentDue: null,
  };
  const detail = parseCurrentOrderDetail(
    {
      screenId: "OPS-ORDER-DETAIL",
      pickupContact: null,
      order: {
        orderReference: unpaidId(1),
        orderNumber: "ORD-1008",
        orderType: "DineIn",
        sourceChannel: "Qr",
        submittedAt: "2026-09-14T00:00:00.000Z",
        observedAt: "2026-09-14T00:40:00.000Z",
        initialBatchReference: unpaidId(90),
        batches: [
          batch,
          {
            ...batch,
            orderBatchReference: unpaidId(91),
            sequence: 2,
            acceptanceStatus: "NotAccepted",
            // Held hours ago: no payment deadline, nothing "not confirmed by the card provider".
            waitingForStaff: { heldAt: "2026-09-14T00:10:00.000Z" },
          },
        ],
        canRequestAcceptance: false,
        unfulfillable: null,
        pickupNotCollected: false,
        acceptBy: null,
        awaitingPayment: false,
        currentPhase: "Accepted",
        currentVersion: 4,
      },
      lines: {
        items: [line(1, 90, "1130"), line(2, 91, "1130")],
        totals: {
          subtotal: { amountMinor: "2000", currencyCode: "CAD" },
          discount: { amountMinor: "0", currencyCode: "CAD" },
          tax: { amountMinor: "260", currencyCode: "CAD" },
          fee: { amountMinor: "0", currencyCode: "CAD" },
          total: { amountMinor: "2260", currencyCode: "CAD" },
        },
      },
    },
    unpaidId(1),
  );
  const waiting = waitingForStaffBatches(detail.view);
  expect([...waiting]).toEqual([unpaidId(91)]);
  const html = renderToStaticMarkup(
    <CurrentOrderLines lines={detail.lines} waitingBatches={waiting} />,
  );
  expect(html).toContain("Waiting for your OK · not on the bill");
  // The total is the bill's (as checkout reads it); the waiting round is shown apart.
  expect(html).toMatch(/<dt>Subtotal<\/dt><dd>\$10\.00<\/dd>/u);
  expect(html).toMatch(/<dt>Tax<\/dt><dd>\$1\.30<\/dd>/u);
  expect(html).toMatch(/<dt>Total<\/dt><dd>\$11\.30<\/dd>/u);
  expect(html).toMatch(/Waiting for your OK · not on the bill yet<\/dt><dd>\$11\.30<\/dd>/u);
  expect(html).not.toContain("Card payment not confirmed");
  expect(html).not.toContain("cancelled automatically");
});
it("WP-2423: words an unpaid round's payment state for staff", () => {
  expect(paymentDueText({ status: "Awaiting", cancelsAt: null }, "UTC")).toBe("Awaiting payment");
  expect(paymentDueText({ status: "Failed", cancelsAt: "2026-09-14T00:30:00.000Z" }, "UTC")).toBe(
    "Payment failed · will be cancelled automatically at 00:30",
  );
  // WP-2423 item 5: a round with no payment started is cancelled at its deadline; staff are warned.
  const due = { status: "Awaiting" as const, cancelsAt: "2026-09-14T00:30:00.000Z" };
  const at = (iso: string) => Date.parse(iso);
  expect(paymentDueText(due, "UTC", at("2026-09-14T00:05:00.000Z"), true)).toBe(
    "Entered by staff · record the card-machine payment by 00:30 or it is cancelled",
  );
  expect(paymentDueText(due, "UTC", at("2026-09-14T00:24:30.000Z"), true)).toBe(
    "Entered by staff · record the card-machine payment by 00:30 (6 min left) or it is cancelled",
  );
  expect(paymentDueText(due, "UTC", at("2026-09-14T00:05:00.000Z"))).toBe(
    "Not paid · cancelled automatically at 00:30 unless paid",
  );
  expect(paymentDueText(due, "UTC", at("2026-09-14T00:30:00.000Z"), true)).toBe(
    "Not paid in time · being cancelled automatically",
  );
  expect(paymentDueText({ status: "Awaiting", cancelsAt: null }, "UTC", undefined, true)).toBe(
    "Entered by staff · awaiting card-machine payment",
  );
  // WP-2423 abandoned payment: 5 minutes past the deadline the card provider still couldn't
  // confirm the guest's online payment; staff check with the guest.
  expect(paymentDueText(due, "UTC", at("2026-09-14T00:35:00.000Z"))).toBe(
    "Card payment not confirmed by the card provider (due 00:30) · ask the guest if they were charged; if not, cancel the round (a later charge is refunded automatically)",
  );
  expect(paymentDueText(due, "UTC", at("2026-09-14T00:35:00.000Z"), true)).toBe(
    "Not paid in time · being cancelled automatically",
  );
  expect(paymentDueTier(due, at("2026-09-14T00:05:00.000Z"))).toBe("warning");
  expect(paymentDueTier(due, at("2026-09-14T00:21:00.000Z"))).toBe("urgent");
  expect(paymentDueTier({ status: "Failed", cancelsAt: due.cancelsAt })).toBe("urgent");
  expect(orderTypeLabel.DineIn).toBe("Dine-in");
  expect(["Online", "TableQr", "Web", "Pos", "Api", "Kiosk"].map(orderChannelLabel)).toEqual([
    "Online",
    "Table QR code",
    "Online",
    "Counter",
    "Partner integration",
    "Other",
  ]);
  expect(orderChannelLabel("Staff")).toBe("Taken by staff");
});

it("WP-2423: a table order whose first round staff entered is listed and filtered as taken by staff", () => {
  const batch = (sequence: number, staff: boolean) => ({
    sequence,
    staffRound: staff
      ? { recordedAfterOutage: false, paidOnCardMachine: null, amountDueMinor: null }
      : null,
  });
  type Order = Parameters<typeof orderChannel>[0];
  const order = (orderType: string, batches: unknown[]) =>
    ({ orderType, sourceChannel: "Qr", batches }) as unknown as Order;
  expect(orderChannel(order("DineIn", [batch(1, true), batch(2, false)]))).toBe("Staff");
  // Guests opened the table by QR code; a later staff round keeps its own "Entered by staff".
  expect(orderChannel(order("DineIn", [batch(1, false), batch(2, true)]))).toBe("TableQr");
  // DEC-ORDER-CHANNEL-LABEL: a pickup order the customer placed from the Store's start page is
  // online, not a table QR code; a counter order stays Counter.
  expect(orderChannel(order("Pickup", [batch(1, false)]))).toBe("Online");
  expect(
    orderChannel({ ...order("Pickup", [batch(1, false)]), sourceChannel: "Web" } as Order),
  ).toBe("Online");
  expect(
    orderChannel({ ...order("Pickup", [batch(1, false)]), sourceChannel: "Pos" } as Order),
  ).toBe("Pos");
  // Guests ordering at a table from the Store's web page are still the table's own guests.
  expect(
    orderChannel({ ...order("DineIn", [batch(1, false)]), sourceChannel: "Web" } as Order),
  ).toBe("TableQr");
  const items = [
    order("DineIn", [batch(1, true)]),
    order("DineIn", [batch(1, false)]),
  ] as unknown as Parameters<typeof filterCurrentOrderItems>[0];
  const all = { orderNumber: "", type: "All", channel: "All", phase: "All" };
  expect(filterCurrentOrderItems(items, { ...all, channel: "Staff" })).toEqual([items[0]]);
  expect(filterCurrentOrderItems(items, { ...all, channel: "TableQr" })).toEqual([items[1]]);
  expect(filterCurrentOrderItems(items, { ...all, channel: "Online" })).toEqual([]);
});

it("WP-2423: a dine-in order whose items were all served reads Served, not Ready", () => {
  expect(orderPhaseLabel({ orderType: "DineIn", currentPhase: "Fulfilled" })).toBe("Served");
  expect(orderPhaseLabel({ orderType: "DineIn", currentPhase: "Ready" })).toBe("Ready");
  expect(orderPhaseLabel({ orderType: "Pickup", currentPhase: "Fulfilled" })).toBe("Picked up");
  expect(orderPhaseLabel({ orderType: "DineIn", currentPhase: "InProgress" })).toBe("In progress");
  expect(orderPhaseLabel({ orderType: "DineIn", currentPhase: null })).toBe(
    "Status not loaded · refresh",
  );
});

it("WP-2423 v15 2026-10-18: an accepted pickup reads what the kitchen shows on the detail", () => {
  expect(
    orderPhaseLabel({ orderType: "Pickup", currentPhase: "Accepted", kitchenPhase: "Ready" }),
  ).toBe("Ready for pickup");
  expect(
    orderPhaseLabel({ orderType: "Pickup", currentPhase: "Accepted", kitchenPhase: "InProgress" }),
  ).toBe("In progress");
  expect(
    orderPhaseLabel({ orderType: "Pickup", currentPhase: "Accepted", kitchenPhase: null }),
  ).toBe("Accepted");
  // Handed over wins over the kitchen.
  expect(
    orderPhaseLabel({ orderType: "Pickup", currentPhase: "Fulfilled", kitchenPhase: "Ready" }),
  ).toBe("Picked up");
  const accepted = currentOrderQueueFixture().items[2];
  if (accepted === undefined) throw new Error("fixture");
  const read = (kitchenPhase: unknown, extra: Record<string, unknown> = {}) =>
    parseCurrentOrderQueue({
      items: [{ ...accepted, ...extra, kitchenPhase }],
      nextAfterOrderReference: null,
    }).items[0]?.kitchenPhase;
  expect(read("Ready")).toBe("Ready");
  expect(read(null)).toBeNull();
  expect(
    parseCurrentOrderQueue({ items: [accepted], nextAfterOrderReference: null }).items[0]
      ?.kitchenPhase,
  ).toBeNull();
  // Only an accepted pickup carries it, with a kitchen state the page knows.
  expect(() => read("Completed")).toThrow();
  expect(() => read("Ready", { orderType: "DineIn" })).toThrow();
});

it("WP-2423 (2026-10-18): a table whose dish the kitchen is remaking reads Being remade", () => {
  expect(
    orderPhaseLabel({ orderType: "DineIn", currentPhase: "Ready", remakingItemCount: 1 }),
  ).toBe("Being remade");
  expect(
    orderPhaseLabel({ orderType: "DineIn", currentPhase: "Fulfilled", remakingItemCount: 1 }),
  ).toBe("Being remade");
  expect(
    orderPhaseLabel({ orderType: "DineIn", currentPhase: "InProgress", remakingItemCount: 1 }),
  ).toBe("In progress");
  expect(
    orderPhaseLabel({ orderType: "DineIn", currentPhase: "Ready", remakingItemCount: 0 }),
  ).toBe("Ready");
  const table = currentOrderQueueFixture().items.find((item) => item.orderType === "DineIn");
  if (table === undefined) throw new Error("fixture");
  const read = (remakingItemCount: unknown, extra: Record<string, unknown> = {}) =>
    parseCurrentOrderQueue({
      items: [{ ...table, ...extra, remakingItemCount }],
      nextAfterOrderReference: null,
    }).items[0]?.remakingItemCount;
  expect(read(2)).toBe(2);
  // An older server sends none: nothing is being remade as far as the list knows.
  expect(
    parseCurrentOrderQueue({ items: [table], nextAfterOrderReference: null }).items[0]
      ?.remakingItemCount,
  ).toBe(0);
  expect(() => read(-1)).toThrow();
  expect(() => read(1.5)).toThrow();
  expect(() => read(1, { orderType: "Pickup" })).toThrow();
});

it("WP-2423 Q10: shows who the pickup is for and how to reach them, only from the detail", () => {
  const phone = renderToStaticMarkup(
    <PickupContactPanel
      contact={{
        status: "Available",
        name: "Synthetic Guest",
        channel: "Phone",
        value: "+14165550123",
      }}
    />,
  );
  expect(phone).toContain("Pickup for Synthetic Guest");
  expect(phone).toContain('href="tel:+14165550123"');
  expect(phone).toContain("Call (416) 555-0123");
  const email = renderToStaticMarkup(
    <PickupContactPanel
      contact={{
        status: "Available",
        name: "Synthetic Guest",
        channel: "Email",
        value: "guest@example.test",
      }}
    />,
  );
  expect(email).toContain('href="mailto:guest@example.test"');
  const removed = (
    because: "Retention" | "GuestAsked" | "StaffOnGuestRequest" | "MerchantRetired",
  ) =>
    renderToStaticMarkup(
      <PickupContactPanel
        contact={{ status: "Removed", removedAt: "2026-11-10T12:00:00.000Z", because }}
        timeZone="America/Toronto"
      />,
    );
  expect(removed("Retention")).toContain(
    "contact was removed on Nov 10, 2026 (contacts are kept only for a limited time)",
  );
  // v15 b12: a removal the guest asked for never gives the retention period as its reason.
  expect(removed("GuestAsked")).toContain(
    "The customer removed their contact on Nov 10, 2026, from their order page.",
  );
  expect(removed("GuestAsked")).not.toContain("limited time");
  expect(removed("StaffOnGuestRequest")).toContain(
    "Staff removed the customer&#x27;s contact on Nov 10, 2026, at the customer&#x27;s request.",
  );
  expect(removed("StaffOnGuestRequest")).not.toContain("limited time");
  // Batch 81: a merchant that left BOP removed every contact; staff never read a retention reason.
  expect(removed("MerchantRetired")).toContain(
    "contact was removed on Nov 10, 2026, when the restaurant left BOP.",
  );
  expect(removed("MerchantRetired")).not.toContain("limited time");
  expect(renderToStaticMarkup(<PickupContactPanel contact={{ status: "NotGiven" }} />)).toContain(
    "No contact was given",
  );
  expect(renderToStaticMarkup(<PickupContactPanel contact={null} />)).toBe("");
  expect(formatContactPhone("+442071234567")).toBe("+442071234567");
});

it("WP-2423 Q9-G1: shows orders paid during an outage for a decision with accept and refund", () => {
  const fixture = currentOrderQueueFixture();
  const base = fixture.items[1];
  if (base === undefined) throw new Error("fixture");
  const hold = {
    holdReference: "0190fa46-0000-7000-8000-0000000000a1",
    orderBatchReference: base.batches[0]?.orderBatchReference ?? "",
    heldAt: "2026-08-12T11:31:00.000Z",
    lapsedDeadline: "2026-08-12T11:30:00.000Z",
    storeLastSeenAt: "2026-08-12T11:10:00.000Z",
    decideBy: null as string | null,
    refundChosen: false,
    canRefund: true,
  };
  const view = parseCurrentOrderQueue({
    items: [{ ...base, orderType: "Pickup", sourceChannel: "Web", acceptanceHold: hold }],
    nextAfterOrderReference: null,
  });
  const order = view.items[0];
  const parsed = order?.acceptanceHold;
  if (!parsed) throw new Error("fixture");
  const now = Date.parse("2026-08-12T12:00:00.000Z");
  expect(acceptanceHoldText(parsed, now)).toBe("Paid during an outage · decide");
  expect(acceptanceHoldText({ ...parsed, decideBy: "2026-08-12T12:10:00.000Z" }, now)).toBe(
    "Paid during an outage · decide within 10 min",
  );
  expect(acceptanceHoldText({ ...parsed, decideBy: "2026-08-12T11:59:00.000Z" }, now)).toBe(
    "Decision time ended · refund pending",
  );
  const notice = renderToStaticMarkup(
    <AcceptanceHoldNotice view={view} onShow={() => undefined} />,
  );
  expect(notice).toContain("Paid during an outage — decide");
  expect(notice).toContain("1 online order was paid while the store was offline.");
  expect(
    filterCurrentOrderItems(view.items, {
      orderNumber: "",
      type: "All",
      channel: "All",
      phase: "OutageHeld",
    }),
  ).toHaveLength(1);
  const rows = renderToStaticMarkup(<CurrentOrderQueueRows view={view} now={now} timeZone="UTC" />);
  expect(rows).toContain("Paid during an outage · decide");
  expect(rows).not.toContain("Acceptance window ended");
  expect(rows).not.toMatch(/hold_?id|holdReference/u);
});

it("WP-2423: says an online order is paid, and what happened to the payment", () => {
  const id = (n: number) => `01909968-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
  const batch = (n: number, extra: object = {}) => ({
    orderBatchReference: id(90 + n),
    sequence: n,
    acceptanceStatus: "Accepted",
    canRequestAcceptance: false,
    canCancel: false,
    staffCancellation: null,
    canCancelItems: false,
    ...extra,
  });
  const order = (extra: object = {}) => ({
    orderReference: id(1),
    orderNumber: "9",
    orderType: "Pickup",
    sourceChannel: "Qr",
    submittedAt: "2026-10-15T02:08:00.000Z",
    observedAt: "2026-10-15T02:09:00.000Z",
    initialBatchReference: id(91),
    batches: [batch(1)],
    canRequestAcceptance: false,
    unfulfillable: null,
    pickupNotCollected: false,
    acceptBy: null,
    awaitingPayment: false,
    paidOnline: { amountMinor: "1130", currencyCode: "CAD" },
    currentPhase: "Accepted",
    currentVersion: 2,
    ...extra,
  });
  const parse = (value: object) =>
    parseCurrentOrderQueue({ items: [value], nextAfterOrderReference: null });
  const text = (value: object, position?: Parameters<typeof onlinePaymentText>[1]) => {
    const item = parse(value).items[0];
    if (item === undefined) throw new Error("no order");
    return onlinePaymentText(item, position);
  };
  expect(text(order())).toBe("Paid online $11.30");
  expect(text(order({ paidOnline: null }))).toBeNull();
  // Refunds Payment reports on the order detail.
  const position = (refundedMinor: string, refundPendingMinor = "0") => ({
    refundedMinor,
    refundPendingMinor,
    refundNotSentMinor: "0",
    refundOnMachineMinor: "0",
  });
  expect(text(order(), position("0"))).toBe("Paid online $11.30");
  expect(text(order(), position("500"))).toBe("Paid online $11.30 · partly refunded");
  expect(text(order(), position("1130"))).toBe("Paid online $11.30 · refunded in full");
  expect(text(order(), position("0", "1130"))).toBe(
    "Paid online $11.30 · refund sent, waiting on the bank",
  );
  expect(text(order(), position("500", "630"))).toBe(
    "Paid online $11.30 · partly refunded · refund sent, waiting on the bank",
  );
  // On the list: refunds the queue itself shows.
  expect(
    text(
      order({
        unfulfillable: "CapacityExpired",
        currentPhase: "Submitted",
        currentVersion: 1,
        batches: [batch(1, { acceptanceStatus: "NotAccepted" })],
      }),
    ),
  ).toBe("Paid online $11.30 · refunded in full");
  const cancellation = (refundStatus: string) => ({
    reasonCode: "SOLD_OUT",
    cancelledAt: "2026-10-15T02:10:00.000Z",
    refundStatus,
  });
  const cancelled = (refundStatus: string) =>
    order({
      currentPhase: "Cancelled",
      currentVersion: 3,
      batches: [batch(1, { staffCancellation: cancellation(refundStatus) })],
    });
  expect(text(cancelled("Pending"))).toBe("Paid online $11.30 · refund in progress");
  expect(text(cancelled("Refunded"))).toBe("Paid online $11.30 · refunded in full");
  const dining = order({
    orderType: "DineIn",
    paidOnline: { amountMinor: "2260", currencyCode: "CAD" },
    batches: [
      batch(1),
      batch(2, { acceptanceStatus: "Cancelled", staffCancellation: cancellation("Refunded") }),
    ],
  });
  expect(text(dining)).toBe("Paid online $22.60 · partly refunded");
  // Rendered in the row and the detail, in plain words with store-time dates.
  const html = renderToStaticMarkup(
    <CurrentOrderQueueRows view={parse(order())} timeZone="America/Toronto" />,
  );
  // The row shows the amount alone; the panel says how it was paid.
  expect(html).toContain('<span class="order-row__money">$11.30</span>');
  expect(html).not.toContain('class="order-row__paid"');
  expect(html).toContain('<ul class="order-panel__payment"><li>Paid online $11.30</li></ul>');
  // A refund is an exception, so the row says it under what the Store kept.
  const refundedRow = renderToStaticMarkup(
    <CurrentOrderQueueRows
      view={parse(order())}
      paymentPositions={new Map([[order().orderReference as string, position("1130")]])}
    />,
  );
  expect(refundedRow).toContain('<span class="order-row__money">$0.00</span>');
  expect(refundedRow).toContain('<span class="order-row__refunded">$11.30 refunded</span>');
  // Orders v3: one date style — weekday and date, the year when not this year, then the time.
  expect(html).toContain("Wed, Oct 14, 2026 22:08");
  expect(html).not.toMatch(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}/u);
  const single = renderToStaticMarkup(
    <CurrentOrderQueueRows single view={parse(order())} paymentPosition={position("500")} />,
  );
  expect(single).toContain("Paid online $11.30 · partly refunded");
});

it("WP-2423 follow-up: counts a table whose later round awaits acceptance as one waiting order", () => {
  const fixture = currentOrderQueueFixture();
  const [ready, awaiting, accepted] = fixture.items;
  if (!ready || !awaiting?.batches[0] || !accepted?.batches[0]) throw new Error("fixture");
  const firstRound = { ...accepted.batches[0], canCancel: false };
  const laterRound = "018f7600-0000-7000-8000-000000000032";
  const table = {
    ...accepted,
    orderReference: "018f7600-0000-7000-8000-000000000031",
    orderType: "DineIn" as const,
    batches: [
      firstRound,
      {
        ...firstRound,
        orderBatchReference: laterRound,
        sequence: 2,
        acceptanceStatus: "NotAccepted",
        canRequestAcceptance: true,
      },
    ],
    canRequestAcceptance: false,
  };
  const view = parseCurrentOrderQueue({ ...fixture, items: [table, ready, awaiting] }, null);
  expect(awaitingBatchReferences(view)).toEqual(
    new Set([laterRound, awaiting.batches[0].orderBatchReference]),
  );
  expect(ordersAwaitingAcceptance(view)).toBe(2);
});

it("WP-2423 v15 DEMO-02: an order whose every round was cancelled and refunded reads refunded in full", () => {
  const id = (n: number) => `01909968-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
  const cancellation = (
    refundMethod: "Online" | "CardMachine",
    refundAmountMinor: string | null,
  ) => ({
    reasonCode: "SOLD_OUT",
    cancelledAt: "2026-10-15T02:30:00.000Z",
    refundStatus: "Refunded",
    refundMethod,
    refundAmountMinor,
  });
  const round = (n: number, extra: object) => ({
    orderBatchReference: id(90 + n),
    sequence: n,
    acceptanceStatus: "Cancelled",
    canRequestAcceptance: false,
    canCancel: false,
    canCancelItems: false,
    paymentDue: null,
    staffRound: null,
    ...extra,
  });
  const machineRound = (n: number) =>
    round(n, {
      staffCancellation: cancellation("CardMachine", "1500"),
      staffRound: {
        recordedAfterOutage: false,
        paidOnCardMachine: { amountMinor: "1500", takenAt: "2026-10-15T02:20:00.000Z" },
      },
    });
  // Online rounds refunded online; card-machine rounds refunded on the machine and recorded.
  const view = parseCurrentOrderQueue({
    items: [
      {
        orderReference: id(1),
        orderNumber: "DEMO-02",
        orderType: "DineIn",
        sourceChannel: "Qr",
        submittedAt: "2026-10-15T02:08:00.000Z",
        observedAt: "2026-10-15T02:40:00.000Z",
        initialBatchReference: id(91),
        batches: [
          round(1, { staffCancellation: cancellation("Online", null) }),
          machineRound(2),
          round(3, { staffCancellation: cancellation("Online", null) }),
          machineRound(4),
        ],
        canRequestAcceptance: false,
        unfulfillable: null,
        pickupNotCollected: false,
        acceptBy: null,
        awaitingPayment: false,
        paidOnline: { amountMinor: "10707", currencyCode: "CAD" },
        currentPhase: "Cancelled",
        currentVersion: 6,
      },
    ],
    nextAfterOrderReference: null,
  });
  const order = view.items[0];
  if (order === undefined) throw new Error("no order");
  // Without Payment's totals, card-machine rounds are not part of the online payment.
  expect(onlinePaymentText(order)).toBe("Paid online $107.07 · refunded in full");
  // Payment's totals decide when known: everything paid online was refunded.
  const full = {
    refundedMinor: "10707",
    refundPendingMinor: "0",
    refundNotSentMinor: "0",
    refundOnMachineMinor: "0",
  };
  expect(onlinePaymentText(order, full)).toBe("Paid online $107.07 · refunded in full");
  // The list header uses the totals read for an opened order instead of the per-round guess.
  const listed = renderToStaticMarkup(
    <CurrentOrderQueueRows
      view={view}
      paymentPositions={
        new Map([
          [
            id(1),
            {
              refundedMinor: "5000",
              refundPendingMinor: "0",
              refundNotSentMinor: "0",
              refundOnMachineMinor: "0",
            },
          ],
        ])
      }
    />,
  );
  expect(listed).toContain("Paid online $107.07 · partly refunded");
  expect(listed).not.toContain("Paid online $107.07 · refunded in full");
  const listedFull = renderToStaticMarkup(
    <CurrentOrderQueueRows view={view} paymentPositions={new Map([[id(1), full]])} />,
  );
  expect(listedFull).toContain("Paid online $107.07 · refunded in full");
  expect(listedFull).not.toContain("partly refunded");
});

it("WP-2423: an opened order stays open and in place when the page refreshes after an action", async () => {
  const fixture = parseCurrentOrderQueue(currentOrderQueueFixture());
  const [first, second] = fixture.items;
  if (!first || !second) throw new Error("fixture");
  // The page keeps the opened orders; rows rendered again after a refresh keep them open.
  const html = renderToStaticMarkup(
    <CurrentOrderQueueRows
      view={fixture}
      expanded={{ opened: new Set([second.orderReference]), setOpened: () => undefined }}
      detail={(order, open) => (open ? <p>{"open:" + order.orderNumber}</p> : null)}
    />,
  );
  const entries = html.split('<li class="order-row"').slice(1);
  expect(entries).toHaveLength(fixture.items.length);
  expect(entries[0]?.startsWith(' data-open="true"')).toBe(false);
  expect(entries[1]?.startsWith(' data-open="true"')).toBe(true);
  expect(html).toContain("open:" + second.orderNumber);
  expect(html).not.toContain("open:" + first.orderNumber);
  // A reread in place never passes through Loading (which unmounts the rows) and keeps the detail.
  const loading = { kind: "Loading" } as const;
  expect(refreshedOrderState(loading, { view: fixture })).toBe(loading);
  const detail = { view: fixture } as unknown as Parameters<
    typeof refreshedOrderState
  >[1]["detail"];
  const ready = { kind: "Ready", view: fixture, detail } as Parameters<
    typeof refreshedOrderState
  >[0];
  const next = parseCurrentOrderQueue({
    items: [currentOrderQueueFixture().items[0]],
    nextAfterOrderReference: null,
  });
  expect(refreshedOrderState(ready, { view: next })).toEqual({ kind: "Ready", view: next, detail });
  // The same read as the page's own: the list page, or the one order with its detail.
  const calls: string[] = [];
  const client = {
    load: (after: string | null) => {
      calls.push("list:" + String(after));
      return Promise.resolve(fixture);
    },
    loadDetail: (reference: string) => {
      calls.push("detail:" + reference);
      return Promise.resolve({ view: next } as never);
    },
  };
  const signal = new AbortController().signal;
  await expect(readCurrentOrders(client, "cursor", undefined, signal)).resolves.toEqual({
    view: fixture,
  });
  await expect(readCurrentOrders(client, null, first.orderReference, signal)).resolves.toEqual({
    view: next,
    detail: { view: next },
  });
  expect(calls).toEqual(["list:cursor", "detail:" + first.orderReference]);
});

it("WP-2423: a list row reads its refund position with the list, so it agrees with the detail", () => {
  const id = (n: number) => `01909968-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
  const order = (extra: object = {}) => ({
    orderReference: id(1),
    orderNumber: "9",
    orderType: "Pickup",
    sourceChannel: "Qr",
    submittedAt: "2026-10-15T02:08:00.000Z",
    observedAt: "2026-10-15T02:09:00.000Z",
    initialBatchReference: id(91),
    batches: [
      {
        orderBatchReference: id(91),
        sequence: 1,
        acceptanceStatus: "Accepted",
        canRequestAcceptance: false,
        canCancel: false,
        staffCancellation: null,
        canCancelItems: false,
      },
    ],
    canRequestAcceptance: false,
    unfulfillable: null,
    pickupNotCollected: false,
    acceptBy: null,
    awaitingPayment: false,
    paidOnline: { amountMinor: "1130", currencyCode: "CAD" },
    currentPhase: "Accepted",
    currentVersion: 2,
    ...extra,
  });
  const parse = (value: object) =>
    parseCurrentOrderQueue({ items: [value], nextAfterOrderReference: null });
  // An item cancelled and refunded online: no batch was cancelled, only Payment knows the refund.
  const view = parse(
    order({
      paymentPosition: {
        refundedMinor: "350",
        refundPendingMinor: "0",
        refundNotSentMinor: "0",
        refundOnMachineMinor: "0",
      },
    }),
  );
  expect(view.items[0]?.paymentPosition).toEqual({
    refundedMinor: "350",
    refundPendingMinor: "0",
    refundNotSentMinor: "0",
    refundOnMachineMinor: "0",
  });
  const rows = renderToStaticMarkup(<CurrentOrderQueueRows view={view} timeZone="UTC" />);
  expect(rows).toContain("Paid online $11.30 · partly refunded");
  // The same row before the refund, and from an older server without the field.
  expect(parse(order({ paymentPosition: null })).items[0]?.paymentPosition).toBeNull();
  expect(parse(order()).items[0]?.paymentPosition).toBeNull();
  expect(
    renderToStaticMarkup(<CurrentOrderQueueRows view={parse(order())} timeZone="UTC" />),
  ).not.toContain("refunded");
  // The detail's own read wins on the order's page; an opened row's read fills a row without one.
  const single = renderToStaticMarkup(
    <CurrentOrderQueueRows
      single
      view={parse(order())}
      timeZone="UTC"
      paymentPosition={{
        refundedMinor: "1130",
        refundPendingMinor: "0",
        refundNotSentMinor: "0",
        refundOnMachineMinor: "0",
      }}
    />,
  );
  expect(single).toContain("Paid online $11.30 · refunded in full");
  const opened = renderToStaticMarkup(
    <CurrentOrderQueueRows
      view={parse(order())}
      timeZone="UTC"
      paymentPositions={
        new Map([
          [
            id(1),
            {
              refundedMinor: "0",
              refundPendingMinor: "350",
              refundNotSentMinor: "0",
              refundOnMachineMinor: "0",
            },
          ],
        ])
      }
    />,
  );
  expect(opened).toContain("Paid online $11.30 · refund sent, waiting on the bank");
  // A position needs an online payment, and no tender of it gives back more than it took (batch
  // 74: a position covers every tender, so it is never held to the online payment alone).
  expect(() =>
    parse(
      order({
        paidOnline: null,
        paymentPosition: {
          refundedMinor: "1",
          refundPendingMinor: "0",
          refundNotSentMinor: "0",
          refundOnMachineMinor: "0",
        },
      }),
    ),
  ).toThrow();
  const tender = (takenMinor: string, refundedMinor: string, refundPendingMinor = "0") => ({
    takenMinor,
    refundedMinor,
    refundPendingMinor,
  });
  expect(() =>
    parse(
      order({
        paymentPosition: {
          refundedMinor: "1000",
          refundPendingMinor: "131",
          refundNotSentMinor: "0",
          refundOnMachineMinor: "0",
          tenders: {
            online: tender("1130", "1000", "131"),
            cardMachine: tender("0", "0"),
            cash: tender("0", "0"),
          },
        },
      }),
    ),
  ).toThrow();
  // v15 b73 live: a table's refunds on the card machine and in cash beside its online payment.
  expect(
    parse(
      order({
        paymentPosition: {
          refundedMinor: "1905",
          refundPendingMinor: "0",
          refundNotSentMinor: "0",
          refundOnMachineMinor: "0",
          tenders: {
            online: tender("1130", "1130"),
            cardMachine: tender("890", "0"),
            cash: tender("775", "775"),
          },
        },
      }),
    ).items[0]?.paymentPosition?.refundedMinor,
  ).toBe("1905");
  expect(() =>
    parse(order({ paymentPosition: { refundedMinor: "1.5", refundPendingMinor: "0" } })),
  ).toThrow();
});

it("Orders v2: the header line counts today's orders apart from earlier-day orders still listed", () => {
  const fixture = parseCurrentOrderQueue(currentOrderQueueFixture());
  const [first, second] = fixture.items;
  if (!first || !second) throw new Error("fixture");
  const view = {
    ...fixture,
    items: [
      { ...first, listedBusinessDate: "2026-10-26", heldStock: null },
      {
        ...second,
        businessDate: "2026-10-24",
        listedBusinessDate: "2026-10-26",
        heldStock: {
          since: "2026-10-24T23:00:00.000Z",
          state: "Open" as const,
          orderBatchReference: second.initialBatchReference,
          productionStarted: true,
        },
      },
    ],
  };
  expect(ordersSummary(view, "2026-10-26", 0)).toBe("1 order today · 1 from earlier days");
  expect(ordersSummary(view, "2026-10-26", 2)).toBe(
    // Batch 57: the earlier day's order to accept is counted with the earlier days.
    "1 order today · 1 to accept · 1 from earlier days (1 to accept)",
  );
  expect(ordersSummary(view, null, 1)).toBe("2 orders on this page · 1 to accept");
});

it("Orders v3: a row says what, who and which day, and an accepted pickup's next step is the handoff", () => {
  const fixture = parseCurrentOrderQueue(currentOrderQueueFixture());
  const [, , accepted] = fixture.items;
  if (!accepted) throw new Error("fixture");
  // Numbers restart each business day: an earlier day's order carries its date.
  expect(orderLabel({ orderNumber: "1", businessDate: "2026-10-24" }, "2026-10-26")).toBe(
    "10/24 · 1",
  );
  expect(orderLabel({ orderNumber: "4", businessDate: "2026-10-26" }, "2026-10-26")).toBe("4");
  const summary = {
    items: [
      { name: "Latte", option: "Small", quantity: 1 },
      { name: "Mocha", option: null, quantity: 2 },
      { name: "Water", option: null, quantity: 1 },
    ],
    lineCount: 4,
    pickupName: "TEST Sam",
    tableLabel: null,
  };
  expect(orderItemsText(summary)).toBe("1× Latte (Small), 2× Mocha +2 more");
  expect(orderItemsText(null)).toBeNull();
  // Who: the pickup name, else the table, else how it came in — never a phone or email.
  expect(orderWho({ ...accepted, summary })).toBe("TEST Sam");
  expect(
    orderWho({
      ...accepted,
      orderType: "DineIn",
      summary: { ...summary, pickupName: null, tableLabel: "12" },
    }),
  ).toBe("Table 12");
  expect(orderWho({ ...accepted, summary: null })).toBe("Online");
  // One date style: the time today, else weekday and date (the year only when not this year).
  expect(orderWhen("2026-10-26T19:02:00.000Z", "America/Toronto", "2026-10-26")).toBe("15:02");
  expect(orderWhen("2026-10-25T00:00:00.000Z", "America/Toronto", "2026-10-26")).toBe(
    "Sat, Oct 24 20:00",
  );
  expect(orderWhen("2025-10-25T00:00:00.000Z", "America/Toronto", "2026-10-26")).toBe(
    "Fri, Oct 24, 2025 20:00",
  );
  // An accepted, paid pickup is handed over on Pickup; one waiting to be accepted is not.
  const now = Date.parse("2026-08-12T12:00:00.000Z");
  // Live check 2026-10-26: not while the kitchen is still making it.
  expect(handoverReady(accepted, now)).toBe(false);
  expect(handoverReady({ ...accepted, kitchenPhase: "InProgress" }, now)).toBe(false);
  const ready = { ...accepted, kitchenPhase: "Ready" as const };
  expect(handoverReady(ready, now)).toBe(true);
  expect(handoverReady({ ...accepted, currentPhase: "Ready" }, now)).toBe(true);
  expect(handoverReady({ ...ready, currentPhase: "Submitted" }, now)).toBe(false);
  expect(handoverReady({ ...ready, awaitingPayment: true }, now)).toBe(false);
  expect(handoverReady({ ...ready, orderType: "DineIn" }, now)).toBe(false);
  // The tabs count it where the kitchen has it; before the kitchen shows it, under In progress.
  const items = [accepted, ready, { ...accepted, kitchenPhase: "InProgress" as const }];
  const count = (phase: string) =>
    filterCurrentOrderItems(items, { orderNumber: "", type: "All", channel: "All", phase }).length;
  expect([count("Accepted"), count("InProgress"), count("Ready")]).toEqual([1, 2, 1]);
});

describe("Owner 2026-11-04: a written-off table on the Orders list", () => {
  it("says the guests left and how much was written off, not that it is on the bill", () => {
    expect(
      orderAmountNote({
        tableBill: { totalMinor: "0", paid: null, writtenOffMinor: "2077" },
        paymentPosition: null,
        batches: [],
      } as never),
    ).toBe("Guests left without paying · $20.77 written off");
  });
});

describe("v15 M176: a table merged into another on the Orders list", () => {
  const merged = (paid: boolean, paidOnline: unknown = null) =>
    ({
      tableBill: { totalMinor: "0", paid: null, mergedInto: { tableLabel: "Table 3", paid } },
      paymentPosition: null,
      paidOnline,
      counter: null,
      batches: [],
    }) as never;
  it("says where its dishes are and whether they were paid there, never 'On the table's bill'", () => {
    expect(orderAmountNote(merged(true))).toBe("Merged into Table 3 · paid there");
    expect(orderAmountNote(merged(false))).toBe("Merged into Table 3 · on that bill");
  });
  it("keeps money taken on it before the merge visible", () => {
    expect(orderAmountNote(merged(true, { amountMinor: "1250", currencyCode: "CAD" }))).toBe(
      "Paid $12.50 here · Merged into Table 3 · paid there",
    );
  });
});

it("WP-2423 item 2: staff are told what to do when a guest's phone can't start the payment", () => {
  // Batch 70 (gap G13): the round is taken on the card machine or in cash on the order; it is no
  // longer cancelled and entered again.
  const canCancel = unpaidGuestRoundGuidance(true, true);
  expect(canCancel).toContain("cancel it below");
  expect(canCancel).toContain(
    "If they'd rather pay you, or their phone can't start the payment, take it below on the card machine or in cash; nothing is entered again.",
  );
  const cannot = unpaidGuestRoundGuidance(false, true);
  expect(cannot).toContain("ask a manager to cancel it");
  expect(cannot).not.toContain("take the order for the table");
});

it("M108: staff remove a guest's contact at the guest's request, after a confirm that names it", () => {
  const contact = {
    status: "Available" as const,
    name: "Synthetic Guest",
    channel: "Phone" as const,
    value: "+14165550123",
  };
  // Without the order and the staff session there is nothing to remove with.
  expect(renderToStaticMarkup(<PickupContactPanel contact={contact} />)).not.toContain(
    "Remove contact",
  );
  const offered = renderToStaticMarkup(
    <PickupContactPanel contact={contact} orderReference="o" csrf="c" />,
  );
  expect(offered).toContain("Remove contact");
  const confirming = renderToStaticMarkup(
    <PickupContactPanel
      contact={contact}
      orderReference="o"
      csrf="c"
      initialRemoval="Confirming"
    />,
  );
  expect(confirming).toContain("Remove Synthetic Guest&#x27;s phone or email from this order?");
  expect(confirming).toContain("Do this only when the guest asks");
  expect(confirming).toContain("The order and payment are not changed");
  const denied = renderToStaticMarkup(
    <PickupContactPanel contact={contact} orderReference="o" csrf="c" initialRemoval="Denied" />,
  );
  expect(denied).toContain("Your role can&#x27;t remove a guest&#x27;s contact");
  const removed = renderToStaticMarkup(
    <PickupContactPanel contact={contact} orderReference="o" csrf="c" initialRemoval="Removed" />,
  );
  expect(removed).toContain("Contact removed at the guest&#x27;s request");
  expect(removed).not.toContain("+14165550123");
  expect(pickupContactRemovalOutcome(200)).toBe("Removed");
  // The Store's answer is said as it is: already removed, or nothing given to remove.
  expect(pickupContactRemovalOutcome(200, "Removed")).toBe("Removed");
  expect(pickupContactRemovalOutcome(200, "AlreadyRemoved")).toBe("AlreadyRemoved");
  expect(pickupContactRemovalOutcome(200, "NotGiven")).toBe("NothingToRemove");
  for (const [state, text] of [
    ["AlreadyRemoved", "This contact was already removed."],
    [
      "NothingToRemove",
      "This guest gave no contact on this order, so there was nothing to remove.",
    ],
  ] as const) {
    const html = renderToStaticMarkup(
      <PickupContactPanel contact={contact} orderReference="o" csrf="c" initialRemoval={state} />,
    );
    expect(html).toContain(text);
    expect(html).not.toContain("Contact removed at the guest");
  }
  expect(pickupContactRemovalOutcome(403, "pickup_contact_removal_permission_denied")).toBe(
    "Denied",
  );
  // Only an answer that may not have been recorded offers the same removal again.
  expect(pickupContactRemovalOutcome(503)).toBe("Unknown");
  expect(pickupContactRemovalOutcome(409)).toBe("Unknown");
  // A missing or ended staff session is a sign-in problem, not a missing permission.
  expect(pickupContactRemovalOutcome(403, "request_denied")).toBe("SignedOut");
  expect(pickupContactRemovalOutcome(401)).toBe("SignedOut");
  expect(pickupContactRemovalOutcome(404)).toBe("NotFound");
  expect(pickupContactRemovalOutcome(400)).toBe("Invalid");
  for (const [state, text] of [
    ["SignedOut", "Your sign-in has ended. Sign in again, then remove the contact."],
    ["NotFound", "This order isn&#x27;t in this store&#x27;s orders, so nothing was removed."],
    ["Invalid", "This couldn&#x27;t be sent, so nothing was removed."],
  ] as const) {
    const html = renderToStaticMarkup(
      <PickupContactPanel contact={contact} orderReference="o" csrf="c" initialRemoval={state} />,
    );
    expect(html).toContain(text);
    // Never a retry that can't succeed.
    expect(html).not.toContain("Remove again");
    expect(html).not.toContain(">Remove<");
  }
});

describe("b60 (v15 b59 live, TM2 order 27): a paid table's refunds count on Orders like a pickup's", () => {
  const money = (amountMinor: string) => ({ amountMinor, currencyCode: "CAD" as const });
  // Order 27: part 1 ($14.13) paid on a phone, part 2 ($14.12) on the card machine. Four refunds to
  // the card on part 1 ($5.00, $1.00, $0.50, $0.25) went back; here also $2.00 on the card machine
  // for part 2, and $3.00 to the card still on its way. A refused one is never sent (the server
  // leaves it out).
  const table = (paid: Record<string, string>) =>
    ({
      orderType: "DineIn",
      paidOnline: null,
      counter: null,
      paymentPosition: null,
      batches: [{ sequence: 1, staffCancellation: null, staffRound: null }],
      tableBill: { totalMinor: "2825", paid: { amountMinor: "2825", method: "Split", ...paid } },
    }) as unknown as Parameters<typeof orderRefundRows>[0];
  const lines = {
    items: [],
    totals: { total: money("2825") },
  } as unknown as Parameters<typeof orderRefundRows>[1];
  const both = table({ refundedMinor: "875", refundPendingMinor: "300" });

  it("lists money given back as Refunded and money on its way apart, never as given back", () => {
    expect(orderRefundRows(table({ refundedMinor: "675" }), lines, null)).toEqual([
      { label: "Refunded", amount: money("675") },
    ]);
    expect(orderRefundRows(both, lines, null)).toEqual([
      { label: "Refunded", amount: money("875") },
      { label: "Refund on its way", amount: money("300"), pending: true },
    ]);
    expect(orderRefundRows(table({ refundPendingMinor: "300" }), lines, null)).toEqual([
      { label: "Refund on its way", amount: money("300"), pending: true },
    ]);
    // Nothing refunded: no refund rows, the total stands alone.
    expect(orderRefundRows(table({}), lines, null)).toEqual([]);
  });

  it("F27: says each refund's own way and time from the order's record, else Refunded", () => {
    const refund = (
      method: "Online" | "Cash" | "CardMachine",
      amountMinor: string,
      at: string,
    ) => ({
      method,
      amountMinor,
      by: "You",
      approvedBy: null,
      at,
      cashGivenBackMinor: null,
    });
    const record = (refunds: ReturnType<typeof refund>[]) =>
      ({
        accepted: [],
        handedOver: [],
        payments: [],
        cancellations: [],
        refunds,
        writeOff: null,
        paidOnlineByGuest: true,
      }) as unknown as Parameters<typeof orderRefundRows>[3];
    const clock = (at: string) => at.slice(11, 16);
    // v15 b62 T12: $5.00 to the guest's card at 22:59 and $3.75 cash at 02:28, both given back.
    const two = record([
      refund("Cash", "375", "2026-11-25T02:28:00.000Z"),
      refund("Online", "500", "2026-11-24T22:59:00.000Z"),
    ]);
    expect(orderRefundRows(table({ refundedMinor: "875" }), lines, null, two, clock)).toEqual([
      { label: "Refunded to card · 22:59", amount: money("500") },
      { label: "Cash given back · 02:28", amount: money("375") },
      { label: "Total refunded", amount: money("875") },
    ]);
    // Round 2: the record also holds the $3.00 still going back to the card (sent, no answer),
    // as the server lists a table's refunds to the card: no refund to the card is said as given
    // back while one is on its way, and all the money is still shown.
    const sending = record([
      refund("Cash", "375", "2026-11-25T02:28:00.000Z"),
      refund("Online", "500", "2026-11-24T22:59:00.000Z"),
      refund("Online", "300", "2026-11-24T23:30:00.000Z"),
    ]);
    expect(orderRefundRows(both, lines, null, sending, clock)).toEqual([
      { label: "Refunded", amount: money("875") },
      { label: "Refund on its way", amount: money("300"), pending: true },
    ]);
    expect(
      orderRefundRows(
        table({ refundedMinor: "675" }),
        lines,
        null,
        record([refund("CardMachine", "675", "2026-11-24T21:05:00.000Z")]),
        clock,
      ),
    ).toEqual([{ label: "Refunded on the card machine · 21:05", amount: money("675") }]);
    // The record does not make up the money said as refunded: no way or time is guessed.
    expect(
      orderRefundRows(
        both,
        lines,
        null,
        record([refund("Online", "500", "2026-11-24T22:59:00.000Z")]),
        clock,
      ),
    ).toEqual([
      { label: "Refunded", amount: money("875") },
      { label: "Refund on its way", amount: money("300"), pending: true },
    ]);
    expect(orderRefundRows(both, lines, null, record([]), clock)[0]?.label).toBe("Refunded");
  });

  describe("F27 final check: a refund listed by name is matched by its way, never by amount alone", () => {
    const refund = (
      method: "Online" | "Cash" | "CardMachine",
      amountMinor: string,
      at: string,
    ) => ({ method, amountMinor, by: "You", approvedBy: null, at, cashGivenBackMinor: null });
    const record = (refunds: ReturnType<typeof refund>[]) =>
      ({
        accepted: [],
        handedOver: [],
        payments: [],
        cancellations: [],
        refunds,
        writeOff: null,
        paidOnlineByGuest: false,
      }) as unknown as Parameters<typeof orderRefundRows>[3];
    const clock = (at: string) => at.slice(11, 16);
    // Round 2 was paid on the card machine and cancelled: $12.00 back on the machine at 21:05,
    // listed by name. Then $12.00 of the table's payment went back to the guest's card at 22:59.
    const dineIn = (refundedMinor: string, cancelledMinor = "1200") =>
      ({
        orderType: "DineIn",
        paidOnline: null,
        counter: null,
        paymentPosition: null,
        batches: [
          { sequence: 1, staffCancellation: null, staffRound: null },
          {
            sequence: 2,
            staffRound: null,
            staffCancellation: {
              reasonCode: "SOLD_OUT",
              cancelledAt: "2026-11-24T21:05:00.000Z",
              refundStatus: "Refunded",
              refundAmountMinor: cancelledMinor,
              refundMethod: "CardMachine",
            },
          },
        ],
        tableBill: {
          totalMinor: "4000",
          paid: { amountMinor: "4000", method: "Online", refundedMinor },
        },
      }) as unknown as Parameters<typeof orderRefundRows>[0];
    const machine = refund("CardMachine", "1200", "2026-11-24T21:05:00.000Z");
    const card = refund("Online", "1200", "2026-11-24T22:59:00.000Z");

    it("two refunds of the same amount paid back different ways, in either order", () => {
      for (const refunds of [
        [machine, card],
        [card, machine],
      ])
        expect(orderRefundRows(dineIn("1200"), lines, null, record(refunds), clock)).toEqual([
          { label: "Round 2 cancellation refund (card machine)", amount: money("1200") },
          { label: "Refunded to card · 22:59", amount: money("1200") },
          { label: "Total refunded", amount: money("2400") },
        ]);
    });

    it("more than one record refund could be the one listed: Refunded, no way or time", () => {
      const other = refund("CardMachine", "1200", "2026-11-24T21:30:00.000Z");
      for (const refunds of [
        [machine, other],
        [other, machine],
      ])
        expect(orderRefundRows(dineIn("1200"), lines, null, record(refunds), clock)).toEqual([
          { label: "Round 2 cancellation refund (card machine)", amount: money("1200") },
          { label: "Refunded", amount: money("1200") },
          { label: "Total refunded", amount: money("2400") },
        ]);
    });

    // $2.00 + $3.00 of cancelled items went back online ($5.00 in all) at 21:00 and 21:10.
    const withItems = {
      items: [
        { cancellation: { refund: money("200"), refundStatus: "Refunded" } },
        { cancellation: { refund: money("300"), refundStatus: "Refunded" } },
      ],
      totals: { total: money("4000") },
    } as unknown as Parameters<typeof orderRefundRows>[1];

    it("the cancelled items' refund is never taken for an unrelated refund of the same amount", () => {
      // Round 2's $7.00 went back on the machine; $5.00 of the table's payment at 02:28. The
      // items' refunds went back online and, as on the server, are never in the order's record.
      const rows = (refunds: ReturnType<typeof refund>[]) =>
        orderRefundRows(dineIn("500", "700"), withItems, null, record(refunds), clock);
      const round = refund("CardMachine", "700", "2026-11-24T21:05:00.000Z");
      for (const other of [
        refund("Cash", "500", "2026-11-25T02:28:00.000Z"),
        refund("Online", "500", "2026-11-25T02:28:00.000Z"),
      ])
        expect(rows([other, round])).toEqual([
          { label: "Cancelled items refund", amount: money("500") },
          { label: "Round 2 cancellation refund (card machine)", amount: money("700") },
          {
            label: other.method === "Cash" ? "Cash given back · 02:28" : "Refunded to card · 02:28",
            amount: money("500"),
          },
          { label: "Total refunded", amount: money("1700") },
        ]);
      // Round 2's machine refund is not in the record: which refund is the $5.00 is not known.
      expect(rows([refund("CardMachine", "500", "2026-11-25T02:28:00.000Z")])).toEqual([
        { label: "Cancelled items refund", amount: money("500") },
        { label: "Round 2 cancellation refund (card machine)", amount: money("700") },
        { label: "Refunded", amount: money("500") },
        { label: "Total refunded", amount: money("1700") },
      ]);
    });

    it("F27 fix-up: items made of several refunds are matched one by one, not by an equal single refund", () => {
      // A pickup: $2.00 and $3.00 of items back online, then an unrelated $5.00 online at 22:59.
      const pickup = {
        orderType: "Pickup",
        paidOnline: null,
        counter: null,
        batches: [],
        tableBill: null,
      } as unknown as Parameters<typeof orderRefundRows>[0];
      const position = {
        refundedMinor: "1000",
        refundPendingMinor: "0",
        refundNotSentMinor: "0",
        refundOnMachineMinor: "0",
      } as unknown as Parameters<typeof orderRefundRows>[2];
      // As on the server, the record holds only the ordinary refund: never the items' refunds.
      const unrelated = refund("Online", "500", "2026-11-24T22:59:00.000Z");
      expect(orderRefundRows(pickup, withItems, position, record([unrelated]), clock)).toEqual([
        { label: "Cancelled items refund", amount: money("500") },
        { label: "Refunded to card · 22:59", amount: money("500") },
        { label: "Total refunded", amount: money("1000") },
      ]);
    });

    it("F27 round 2: refunds still on their way are never said as given back (en and zh-Hans)", () => {
      // A pickup: one cancelled item refunded $5.00 online (never in the record), an ordinary
      // $5.00 answered at 22:59, and ordinary $2.00 (21:00) and $3.00 (21:10) sent to the Provider
      // but not answered: the server's record holds all three ordinary refunds.
      const pickup = {
        orderType: "Pickup",
        paidOnline: null,
        counter: null,
        batches: [],
        tableBill: null,
      } as unknown as Parameters<typeof orderRefundRows>[0];
      const oneItem = {
        items: [{ cancellation: { refund: money("500"), refundStatus: "Refunded" } }],
        totals: { total: money("4000") },
      } as unknown as Parameters<typeof orderRefundRows>[1];
      const position = {
        refundedMinor: "1000",
        refundPendingMinor: "500",
        refundNotSentMinor: "0",
        refundOnMachineMinor: "0",
      } as unknown as Parameters<typeof orderRefundRows>[2];
      const sent = record([
        refund("Online", "200", "2026-11-24T21:00:00.000Z"),
        refund("Online", "300", "2026-11-24T21:10:00.000Z"),
        refund("Online", "500", "2026-11-24T22:59:00.000Z"),
      ]);
      expect(orderRefundRows(pickup, oneItem, position, sent, clock)).toEqual([
        { label: "Cancelled items refund", amount: money("500") },
        { label: "Refunded", amount: money("500") },
        { label: "Total refunded", amount: money("1000") },
        { label: "Refund on its way", amount: money("500"), pending: true },
      ]);
      setLanguageForTest("zh-Hans");
      try {
        expect(orderRefundRows(pickup, oneItem, position, sent, clock)[1]?.label).toBe("已退款");
      } finally {
        setLanguageForTest("en");
      }
    });

    it("F27 fix-up: a record holding only the listed refund never names the other one's way", () => {
      // The record's $12.00 equals the other money, but it is round 2's card-machine cancellation;
      // the table's other $12.00 is not in the record yet.
      expect(orderRefundRows(dineIn("1200"), lines, null, record([machine]), clock)).toEqual([
        { label: "Round 2 cancellation refund (card machine)", amount: money("1200") },
        { label: "Refunded", amount: money("1200") },
        { label: "Total refunded", amount: money("2400") },
      ]);
      setLanguageForTest("zh-Hans");
      try {
        expect(
          orderRefundRows(dineIn("1200"), lines, null, record([machine]), clock)[1]?.label,
        ).toBe("已退款");
      } finally {
        setLanguageForTest("en");
      }
    });

    it("F27 fix-up: two listed refunds of one way and amount take both of theirs", () => {
      const twoRounds = {
        ...dineIn("500"),
        batches: [2, 3].map((sequence) => ({
          sequence,
          staffRound: null,
          staffCancellation: {
            reasonCode: "SOLD_OUT",
            cancelledAt: "2026-11-24T21:05:00.000Z",
            refundStatus: "Refunded",
            refundAmountMinor: "1200",
            refundMethod: "CardMachine",
          },
        })),
      } as unknown as Parameters<typeof orderRefundRows>[0];
      const later = refund("CardMachine", "1200", "2026-11-24T21:15:00.000Z");
      const cash = refund("Cash", "500", "2026-11-25T02:28:00.000Z");
      expect(
        orderRefundRows(twoRounds, lines, null, record([machine, later, cash]), clock).map(
          (row) => row.label,
        ),
      ).toEqual([
        "Round 2 cancellation refund (card machine)",
        "Round 3 cancellation refund (card machine)",
        "Cash given back · 02:28",
        "Total refunded",
      ]);
      // Only one of the two is in the record: the cash is not certain to be the rest.
      expect(
        orderRefundRows(twoRounds, lines, null, record([machine, cash]), clock)[2]?.label,
      ).toBe("Refunded");
    });

    it("F27 reason: a table's refund says why it went back, in staff words (en and zh-Hans)", () => {
      const cash = refund("Cash", "375", "2026-11-25T02:28:00.000Z");
      const reasons = tableRefundReasons([
        {
          cashRefunds: [
            {
              amountMinor: "375",
              reasonCode: "FOOD_ISSUE",
              refundedAt: "2026-11-25T02:28:00.000Z",
              byLabel: "You",
            },
          ],
          cardRefunds: [
            {
              amountMinor: "1200",
              reasonCode: "OVERCHARGED",
              refundedAt: "2026-11-24T21:05:00.000Z",
              byLabel: null,
            },
          ],
          onlineRefunds: [
            {
              amountMinor: "500",
              reasonCode: "CUSTOMER_REQUEST",
              requestedAt: "2026-11-24T22:59:00.000Z",
              byLabel: null,
              state: "Refunded",
            },
            {
              amountMinor: "900",
              reasonCode: "STORE_ERROR",
              requestedAt: "2026-11-24T23:10:00.000Z",
              byLabel: null,
              state: "Refused",
            },
            {
              amountMinor: "300",
              reasonCode: "STORE_ERROR",
              requestedAt: "2026-11-24T23:30:00.000Z",
              byLabel: null,
              state: "Sending",
            },
          ],
        },
      ] as unknown as Parameters<typeof tableRefundReasons>[0]);
      // A refused card refund moved no money, and one still going back has not gone back yet:
      // neither is ever a reason for a refund said as given back.
      expect(reasons).toHaveLength(3);
      expect(reasons.some((reason) => reason.amountMinor === "300")).toBe(false);
      const rows = (refunds: ReturnType<typeof refund>[], refundedMinor: string) =>
        orderRefundRows(
          dineIn(refundedMinor, "0"),
          lines,
          null,
          record(refunds),
          clock,
          reasons,
        ).map((row) => row.label);
      const all = [
        cash,
        refund("Online", "500", "2026-11-24T22:59:00.000Z"),
        refund("CardMachine", "1200", "2026-11-24T21:05:00.000Z"),
      ];
      expect(rows(all, "2075")).toEqual([
        "Refunded on the card machine · Charged too much · 21:05",
        "Refunded to card · Guest asked · 22:59",
        "Cash given back · Problem with the food · 02:28",
        "Total refunded",
      ]);
      // A refund the table's payment does not list (or lists at another time): way and time only.
      expect(rows([refund("Cash", "375", "2026-11-25T02:40:00.000Z")], "375")).toEqual([
        "Cash given back · 02:40",
      ]);
      setLanguageForTest("zh-Hans");
      try {
        expect(rows([cash], "375")).toEqual(["已退现金 · 菜品有问题 · 02:28"]);
        expect(rows(all, "2075").slice(0, 2)).toEqual([
          "已在刷卡机退款 · 多收了 · 21:05",
          "已退到卡上 · 客人要求 · 22:59",
        ]);
      } finally {
        setLanguageForTest("en");
      }
    });
  });

  it("works the total after refunds from what went back only; the original total stays", () => {
    const rows = orderRefundRows(both, lines, null);
    expect(totalAfterRefunds(money("2825"), rows)).toEqual(money("1950"));
    expect(totalAfterRefunds(money("2825"), orderRefundRows(table({}), lines, null))).toBeNull();
    expect(
      totalAfterRefunds(
        money("2825"),
        orderRefundRows(table({ refundPendingMinor: "300" }), lines, null),
      ),
    ).toBeNull();
    const html = renderToStaticMarkup(
      <CurrentOrderLines
        lines={
          {
            ...parseCurrentOrderDetailFixtureLines(),
            totals: {
              ...parseCurrentOrderDetailFixtureLines().totals,
              subtotal: money("2500"),
              tax: money("325"),
              total: money("2825"),
              tip: null,
            },
          } as Parameters<typeof CurrentOrderLines>[0]["lines"]
        }
        refundRows={rows}
      />,
    );
    expect(html).toMatch(/<dt>Total<\/dt><dd>\$28\.25<\/dd>/u);
    expect(html).toMatch(/Refunded<\/dt><dd><span class="bop-amount">−\$8\.75<\/span><\/dd>/u);
    expect(html).toMatch(
      /Refund on its way<\/dt><dd><span class="bop-amount">\$3\.00<\/span><\/dd>/u,
    );
    expect(html).toMatch(/<dt>Total after refunds<\/dt><dd>\$19\.50<\/dd>/u);
    expect(html).not.toContain("Total refunded");
  });

  it("lowers the list amount by what went back and says what is on its way", () => {
    expect(orderAmountTaken(both)).toEqual(money("2825"));
    expect(orderAmountRefunded(both)).toBe(875n);
    expect(orderAmountRefunded(table({ refundPendingMinor: "300" }))).toBe(0n);
    // b61: what is on its way is its own line under the amount (shown on phones too). Batch 65
    // (v15 b64 live, S64 B) changed the words: part of it went back, so never "paid in full".
    expect(orderAmountNote(both)).toBe("Part refunded at the table · split bill");
    expect(orderRowRefundLines(both)).toEqual({ refundedMinor: 875n, onItsWayMinor: 300n });
    expect(orderAmountNote(table({ refundedMinor: "675" }))).toBe(
      "Part refunded at the table · split bill",
    );
  });

  it("says it in Simplified Chinese", () => {
    setLanguageForTest("zh-Hans");
    try {
      expect(orderRefundRows(both, lines, null).map((row) => row.label)).toEqual([
        "已退款",
        "正在退回客人的卡",
      ]);
      expect(orderAmountNote(both)).toBe("已在桌上部分退款 · 分单");
    } finally {
      setLanguageForTest("en");
    }
  });
});

describe("b60 review: a table's tip and cash rounding are in its Orders Total, so the list and the detail agree", () => {
  const money = (amountMinor: string) => ({ amountMinor, currencyCode: "CAD" as const });
  // The table-online-refund.spec shape: dishes $40.00, paid $46.00 on the guest's phone ($6.00 tip).
  const table = (bill: Record<string, unknown>) =>
    ({
      orderType: "DineIn",
      paidOnline: null,
      counter: null,
      paymentPosition: null,
      batches: [{ sequence: 1, staffCancellation: null, staffRound: null }],
      tableBill: { totalMinor: "4000", ...bill },
    }) as unknown as Parameters<typeof orderRefundRows>[0];
  const paid = (extra: Record<string, string>) =>
    table({ paid: { amountMinor: "4600", method: "Online", tipMinor: "600", ...extra } });
  const lines = {
    ...parseCurrentOrderDetailFixtureLines(),
    totals: {
      ...parseCurrentOrderDetailFixtureLines().totals,
      subtotal: money("3540"),
      tax: money("460"),
      total: money("4000"),
      tip: money("0"),
    },
  } as Parameters<typeof CurrentOrderLines>[0]["lines"];
  const detail = (order: Parameters<typeof orderRefundRows>[0]) =>
    renderToStaticMarkup(
      <CurrentOrderLines
        lines={lines}
        refundRows={orderRefundRows(order, lines, null)}
        tableTaken={orderTableTaken(order)}
      />,
    );
  const list = (order: Parameters<typeof orderRefundRows>[0]) => {
    const taken = orderAmountTaken(order);
    return taken === null ? null : BigInt(taken.amountMinor) - orderAmountRefunded(order);
  };
  const afterRefunds = (html: string) =>
    /<dt>Total after refunds<\/dt><dd>\$([0-9.]+)<\/dd>/u.exec(html)?.[1] ?? null;

  it("shows the tip and a Total equal to what was paid", () => {
    const html = detail(paid({}));
    expect(html).toMatch(/<dt>Tip<\/dt><dd>\$6\.00<\/dd>/u);
    expect(html).toMatch(/<dt>Total<\/dt><dd>\$46\.00<\/dd>/u);
    expect(list(paid({}))).toBe(4600n);
  });

  it("a full refund leaves $0.00, as a refunded pickup", () => {
    const order = paid({ refundedMinor: "4600" });
    expect(afterRefunds(detail(order))).toBe("0.00");
    expect(list(order)).toBe(0n);
  });

  it("refunding only the tip leaves the dishes' $40.00", () => {
    const order = paid({ refundedMinor: "600" });
    expect(afterRefunds(detail(order))).toBe("40.00");
    expect(list(order)).toBe(4000n);
  });

  it("a part refund reads the same on the list and in the detail", () => {
    const order = paid({ refundedMinor: "1000" });
    expect(afterRefunds(detail(order))).toBe("36.00");
    expect(list(order)).toBe(3600n);
  });

  it("counts a cash payment's rounding, with its sign", () => {
    const order = table({
      paid: { amountMinor: "3998", method: "Cash", roundingMinor: "-2", refundedMinor: "500" },
    });
    const html = detail(order);
    expect(html).toMatch(/<dt>Cash rounding<\/dt><dd><span class="bop-amount">−\$0\.02<\/span>/u);
    expect(html).toMatch(/<dt>Total<\/dt><dd>\$39\.98<\/dd>/u);
    expect(afterRefunds(html)).toBe("34.98");
    expect(list(order)).toBe(3498n);
  });

  it("a refund on a part already paid shows while the rest is owed", () => {
    // Two parts: part 1 paid $23.00 ($20.00 + $3.00 tip); $5.00 of it went back, $2.00 on its way.
    const order = table({
      partlyPaid: {
        remainingMinor: "2000",
        paidParts: 1,
        partCount: 2,
        tipMinor: "300",
        refundedMinor: "500",
        refundPendingMinor: "200",
      },
      paid: null,
    });
    expect(orderRefundRows(order, lines, null)).toEqual([
      { label: "Refunded", amount: money("500") },
      { label: "Refund on its way", amount: money("200"), pending: true },
    ]);
    const html = detail(order);
    expect(html).toMatch(/<dt>Tip<\/dt><dd>\$3\.00<\/dd>/u);
    expect(html).toMatch(/<dt>Total<\/dt><dd>\$43\.00<\/dd>/u);
    expect(afterRefunds(html)).toBe("38.00");
    // b61: the refunds are their own lines under the amount, so phones show them too.
    expect(orderAmountNote(order)).toBe("On the table's bill");
    expect(orderRowRefundLines(order)).toEqual({ refundedMinor: 500n, onItsWayMinor: 200n });
  });
});

it("b60 review: reads a table's tip, signed cash rounding and a paid part's refunds, and refuses bad ones", () => {
  const order = (tableBill: unknown) => ({
    orderReference: "01909968-0000-7000-8000-000000000001",
    orderNumber: "ORD-1001",
    orderType: "DineIn",
    sourceChannel: "Web",
    submittedAt: "2026-09-14T00:00:00.000Z",
    observedAt: "2026-09-14T00:01:00.000Z",
    initialBatchReference: "01909968-0000-7000-8000-000000000090",
    batches: [],
    canRequestAcceptance: false,
    unfulfillable: null,
    pickupNotCollected: false,
    acceptBy: null,
    awaitingPayment: false,
    currentPhase: "Cancelled",
    currentVersion: 2,
    tableBill,
  });
  const read = (tableBill: unknown) =>
    parseCurrentOrderQueue({ items: [order(tableBill)], nextAfterOrderReference: null }).items[0]
      ?.tableBill;
  expect(
    read({
      totalMinor: "4000",
      paid: { amountMinor: "3998", method: "Cash", tipMinor: "0", roundingMinor: "-2" },
    })?.paid,
  ).toEqual({ amountMinor: "3998", method: "Cash", tipMinor: "0", roundingMinor: "-2" });
  expect(
    read({
      totalMinor: "4000",
      partlyPaid: {
        remainingMinor: "2000",
        paidParts: 1,
        partCount: 2,
        tipMinor: "300",
        refundedMinor: "500",
        refundPendingMinor: "200",
      },
      paid: null,
    })?.partlyPaid,
  ).toEqual({
    remainingMinor: "2000",
    paidParts: 1,
    partCount: 2,
    tipMinor: "300",
    refundedMinor: "500",
    refundPendingMinor: "200",
  });
  for (const bad of [
    { totalMinor: "4000", paid: { amountMinor: "4600", method: "Online", tipMinor: "-600" } },
    { totalMinor: "4000", paid: { amountMinor: "4600", method: "Online", roundingMinor: "-0" } },
    {
      totalMinor: "4000",
      partlyPaid: { remainingMinor: "2000", paidParts: 1, partCount: 2, refundedMinor: 500 },
      paid: null,
    },
  ])
    expect(() => read(bad)).toThrow();
});

describe("b61 (v15 b60 live): refunds read the same on phones, for pickups and on merged tables", () => {
  const money = (amountMinor: string) => ({ amountMinor, currencyCode: "CAD" as const });
  const fixture = parseCurrentOrderDetailFixtureLines();
  const lines = (total: string) =>
    ({
      ...fixture,
      totals: {
        ...fixture.totals,
        subtotal: money(String(Number(total) - 325)),
        tax: money("325"),
        total: money(total),
        tip: null,
      },
    }) as Parameters<typeof CurrentOrderLines>[0]["lines"];
  const value = (html: string, label: string) =>
    new RegExp(`<dt>${label}</dt><dd>(?:<span class="bop-amount">)?([^<]+)<`, "u").exec(
      html,
    )?.[1] ?? null;

  it("a table only partly paid (TM2 order 50) has its refund on the row's own line", () => {
    // Split in two: part 1 $14.13 paid on a phone, $3.00 of it back on the card; part 2 owed.
    const order = {
      orderType: "DineIn",
      paidOnline: null,
      counter: null,
      batches: [{ sequence: 1, staffCancellation: null, staffRound: null }],
      tableBill: {
        totalMinor: "2825",
        partlyPaid: { remainingMinor: "1412", paidParts: 1, partCount: 2, refundedMinor: "300" },
        paid: null,
      },
    } as unknown as Parameters<typeof orderRowRefundLines>[0];
    expect(orderAmountTaken(order)).toBeNull();
    expect(orderRowRefundLines(order)).toEqual({ refundedMinor: 300n, onItsWayMinor: 0n });
    expect(orderAmountNote(order)).toBe("On the table's bill");
  });

  it("a pickup's refund not answered yet is listed apart and never comes off the total", () => {
    const pickup = {
      orderType: "Pickup",
      paidOnline: money("1413"),
      counter: null,
      tableBill: null,
      batches: [{ sequence: 1, staffCancellation: null, staffRound: null }],
    } as unknown as Parameters<typeof orderRefundRows>[0];
    const position = (refunded: string, pending: string, notSent = "0", onMachine = "0") => ({
      refundedMinor: refunded,
      refundPendingMinor: pending,
      refundNotSentMinor: notSent,
      refundOnMachineMinor: onMachine,
    });
    const linesOf = lines("1413");
    // Sent to the card company, no answer yet: nothing is taken off.
    const sending = orderRefundRows(pickup, linesOf, position("0", "1413"));
    expect(sending).toEqual([{ label: "Refund on its way", amount: money("1413"), pending: true }]);
    expect(totalAfterRefunds(money("1413"), sending)).toBeNull();
    // $5.00 went back, $3.00 recorded but not sent yet, $2.00 to make on the card machine.
    const mixed = orderRefundRows(pickup, linesOf, position("500", "500", "300", "200"));
    expect(mixed).toEqual([
      { label: "Refunded", amount: money("500") },
      { label: "Refund not sent yet", amount: money("300"), pending: true },
      { label: "Refund to make on the card machine", amount: money("200"), pending: true },
    ]);
    expect(totalAfterRefunds(money("1413"), mixed)).toEqual(money("913"));
    // The list amount agrees: what was paid less what went back.
    expect(
      BigInt(orderAmountTaken(pickup)?.amountMinor ?? "0") -
        orderAmountRefunded(pickup, position("500", "500", "300", "200")),
    ).toBe(913n);
    const html = renderToStaticMarkup(<CurrentOrderLines lines={linesOf} refundRows={mixed} />);
    expect(value(html, "Total")).toBe("$14.13");
    expect(value(html, "Refunded")).toBe("−$5.00");
    expect(value(html, "Total after refunds")).toBe("$9.13");
    expect(value(html, "Refund not sent yet")).toBe("$3.00");
    // A refund of a cancelled round not answered yet is listed once, by its name.
    const cancelled = {
      ...pickup,
      batches: [
        {
          sequence: 1,
          staffRound: null,
          staffCancellation: {
            refundMethod: "Online",
            refundStatus: "Pending",
            refundAmountMinor: "1413",
          },
        },
      ],
    } as unknown as Parameters<typeof orderRefundRows>[0];
    // b61 review: and, not having gone back, it is with what is on its way, never taken off.
    const waiting = orderRefundRows(cancelled, linesOf, position("0", "1413"));
    expect(waiting).toEqual([{ label: "Refund on its way", amount: money("1413"), pending: true }]);
    expect(totalAfterRefunds(money("1413"), waiting)).toBeNull();
    expect(
      BigInt(orderAmountTaken(cancelled)?.amountMinor ?? "0") -
        orderAmountRefunded(cancelled, position("0", "1413")),
    ).toBe(1413n);
    setLanguageForTest("zh-Hans");
    try {
      expect(
        orderRefundRows(pickup, linesOf, position("500", "500", "300", "200")).map(
          (row) => row.label,
        ),
      ).toEqual(["已退款", "退款未发出", "退款待在刷卡机上办理"]);
    } finally {
      setLanguageForTest("en");
    }
  });

  it("a cancellation refund not gone back yet is never in Total refunded (b61 review)", () => {
    const position = (refunded: string, pending: string) => ({
      refundedMinor: refunded,
      refundPendingMinor: pending,
      refundNotSentMinor: "0",
      refundOnMachineMinor: "0",
    });
    const linesOf = lines("1413");
    const cancelledPickup = (
      cancellation: Record<string, string>,
      extra: Record<string, unknown> = {},
    ) =>
      ({
        orderType: "Pickup",
        paidOnline: money("1413"),
        counter: null,
        tableBill: null,
        batches: [{ sequence: 1, staffRound: null, staffCancellation: cancellation }],
        ...extra,
      }) as unknown as Parameters<typeof orderRefundRows>[0];
    const listAmount = (
      order: Parameters<typeof orderRefundRows>[0],
      at: ReturnType<typeof position> | null,
    ) => BigInt(orderAmountTaken(order)?.amountMinor ?? "0") - orderAmountRefunded(order, at);
    // $5.00 of a cancellation not answered yet, and $3.00 that went back at the guest's request.
    const order = cancelledPickup({
      refundMethod: "Online",
      refundStatus: "Pending",
      refundAmountMinor: "500",
    });
    const rows = orderRefundRows(order, linesOf, position("300", "500"));
    expect(rows).toEqual([
      { label: "Refunded", amount: money("300") },
      { label: "Refund on its way", amount: money("500"), pending: true },
    ]);
    expect(totalAfterRefunds(money("1413"), rows)).toEqual(money("1113"));
    expect(listAmount(order, position("300", "500"))).toBe(1113n);
    const html = renderToStaticMarkup(<CurrentOrderLines lines={linesOf} refundRows={rows} />);
    expect(html).not.toContain("Total refunded");
    expect(value(html, "Total after refunds")).toBe("$11.13");
    expect(value(html, "Refund on its way")).toBe("$5.00");
    // Once it went back it is given back, and the total refunded is both.
    const back = orderRefundRows(
      cancelledPickup({
        refundMethod: "Online",
        refundStatus: "Refunded",
        refundAmountMinor: "500",
      }),
      linesOf,
      position("800", "0"),
    );
    expect(back).toEqual([
      { label: "Order cancellation refund", amount: money("500") },
      { label: "Refunded", amount: money("300") },
      { label: "Total refunded", amount: money("800") },
    ]);
    // A cancelled item's refund not answered yet is on its way too; one answered is given back.
    const itemLines = {
      items: [
        { cancellation: { refundStatus: "Pending", refund: money("200") } },
        { cancellation: { refundStatus: "Refunded", refund: money("100") } },
      ],
      totals: { total: money("1413") },
    } as unknown as Parameters<typeof orderRefundRows>[1];
    const itemRows = orderRefundRows(
      cancelledPickup({}, { batches: [{ sequence: 1, staffCancellation: null }] }),
      itemLines,
      position("100", "200"),
    );
    expect(itemRows).toEqual([
      { label: "Cancelled items refund", amount: money("100") },
      { label: "Items refund on its way", amount: money("200"), pending: true },
    ]);
    expect(totalAfterRefunds(money("1413"), itemRows)).toEqual(money("1313"));
    // Paid on the card machine, its refund not recorded there yet: not given back, not taken off,
    // and never taken out of Payment's online pending.
    const machine = cancelledPickup(
      { refundMethod: "CardMachine", refundStatus: "Pending", refundAmountMinor: "1413" },
      { paidOnline: null, counter: { paidOnCardMachine: { amountMinor: "1413" } } },
    );
    const onMachine = orderRefundRows(machine, linesOf, null);
    expect(onMachine).toEqual([
      {
        label: "Refund not given yet",
        amount: money("1413"),
        pending: true,
      },
    ]);
    expect(totalAfterRefunds(money("1413"), onMachine)).toBeNull();
    expect(listAmount(machine, null)).toBe(1413n);
    // At a table each round's refund is named by its round.
    const rounds = {
      orderType: "DineIn",
      paidOnline: money("1413"),
      counter: null,
      tableBill: null,
      batches: [
        {
          sequence: 1,
          staffRound: null,
          staffCancellation: {
            refundMethod: "Online",
            refundStatus: "Pending",
            refundAmountMinor: "400",
          },
        },
        {
          sequence: 2,
          staffRound: null,
          staffCancellation: {
            refundMethod: "CardMachine",
            refundStatus: "Pending",
            refundAmountMinor: "600",
          },
        },
      ],
    } as unknown as Parameters<typeof orderRefundRows>[0];
    expect(orderRefundRows(rounds, linesOf, position("0", "400"))).toEqual([
      { label: "Round 1 refund on its way", amount: money("400"), pending: true },
      { label: "Round 2 not refunded yet", amount: money("600"), pending: true },
    ]);
    setLanguageForTest("zh-Hans");
    try {
      expect(
        orderRefundRows(rounds, linesOf, position("0", "400")).map((row) => row.label),
      ).toEqual(["第 1 轮退款退回中", "第 2 轮尚未退款"]);
      expect(
        orderRefundRows(order, linesOf, position("300", "500")).map((row) => row.label),
      ).toEqual(["已退款", "正在退回客人的卡"]);
      expect(orderRefundRows(machine, linesOf, null)[0]?.label).toBe("退款尚未退还");
    } finally {
      setLanguageForTest("en");
    }
  });

  it("a merged table's Orders detail ends at the whole bill paid, as the list does", () => {
    // Host table: its own round $28.25; a table merged into it had a $28.25 round (on another
    // Order). Paid together on a phone with a $3.75 tip: $60.25. Then $10.00 back to the card.
    const id = (n: number) => "0190a410-0000-7000-8000-" + n.toString(16).padStart(12, "0");
    const host = {
      orderType: "DineIn",
      paidOnline: null,
      counter: null,
      batches: [{ orderBatchReference: id(51), sequence: 1, staffCancellation: null }],
      tableBill: {
        totalMinor: "5650",
        paid: { amountMinor: "6025", method: "Online", tipMinor: "375", refundedMinor: "1000" },
        billRoundNumbers: new Map([
          [id(51), 1],
          [id(52), 2],
        ]),
      },
    } as unknown as Parameters<typeof orderRefundRows>[0];
    const linesOf = lines("2825");
    const html = renderToStaticMarkup(
      <CurrentOrderLines
        lines={linesOf}
        refundRows={orderRefundRows(host, linesOf, null)}
        tableTaken={orderTableTaken(host)}
      />,
    );
    expect(value(html, "Total")).toBe("$28.25");
    expect(value(html, "Tables merged into this one")).toBe("$28.25");
    expect(value(html, "Tip")).toBe("$3.75");
    expect(value(html, "Whole bill paid")).toBe("$60.25");
    expect(value(html, "Refunded")).toBe("−$10.00");
    expect(value(html, "Total after refunds")).toBe("$50.25");
    const list = BigInt(orderAmountTaken(host)?.amountMinor ?? "0") - orderAmountRefunded(host);
    expect(list).toBe(5025n);
    // Not merged: the table's payment is this Order's alone, as before.
    const single = {
      ...host,
      tableBill: { ...host.tableBill, billRoundNumbers: undefined },
    } as unknown as Parameters<typeof orderRefundRows>[0];
    expect(orderTableTaken(single)).not.toHaveProperty("mergedBillRoundsMinor");
    // b61 review: "Whole bill paid" is what the payment took (the list's figure), even if the
    // rounds, tip and rounding read a cent apart from it.
    const apart = {
      ...host,
      tableBill: { ...host.tableBill, paid: { ...host.tableBill?.paid, amountMinor: "6024" } },
    } as unknown as Parameters<typeof orderRefundRows>[0];
    const apartHtml = renderToStaticMarkup(
      <CurrentOrderLines
        lines={linesOf}
        refundRows={orderRefundRows(apart, linesOf, null)}
        tableTaken={orderTableTaken(apart)}
      />,
    );
    expect(value(apartHtml, "Whole bill paid")).toBe("$60.24");
    expect(value(apartHtml, "Total after refunds")).toBe("$50.24");
    expect(BigInt(orderAmountTaken(apart)?.amountMinor ?? "0") - orderAmountRefunded(apart)).toBe(
      5024n,
    );
    setLanguageForTest("zh-Hans");
    try {
      const zh = renderToStaticMarkup(
        <CurrentOrderLines
          lines={linesOf}
          refundRows={orderRefundRows(host, linesOf, null)}
          tableTaken={orderTableTaken(host)}
        />,
      );
      expect(value(zh, "并入本桌的其他桌")).toBe("$28.25");
      expect(value(zh, "整桌账单实付")).toBe("$60.25");
      expect(value(zh, "退款后合计")).toBe("$50.25");
    } finally {
      setLanguageForTest("en");
    }
  });
});
