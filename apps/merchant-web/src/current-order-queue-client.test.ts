import { expect, it, vi } from "vitest";
import {
  cancelledItemsRefund,
  createCurrentOrderQueueClient,
  CurrentOrderQueueError,
  orderQueueMaximumResponseBytes,
  isAwaitingAcceptance,
  ordersAwaitingAcceptance,
  parseCurrentOrderDetail,
  paidOrdersStuck,
  parseCurrentOrderQueue,
} from "./current-order-queue-client.js";
import { busyStoreFirstPage } from "./orders-busy-store.fixtures.js";
const id = (n: number) => "01909968-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const row = (n = 1) => ({
  orderReference: id(n),
  orderNumber: "ORD-1001",
  orderType: "Pickup",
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
  currentPhase: "Accepted",
  currentVersion: 2,
});
it("preserves current version and validates newest-first pagination", () => {
  // WP-2423: newest first; the next page continues with older Orders.
  const items = Array.from({ length: 50 }, (_, i) => row(60 - i));
  expect(
    parseCurrentOrderQueue({ items, nextAfterOrderReference: id(11) }).items[0]?.currentVersion,
  ).toBe(2);
  expect(() => parseCurrentOrderQueue({ items, nextAfterOrderReference: id(12) })).toThrow();
  expect(() =>
    parseCurrentOrderQueue({ items: [row(1), row(2)], nextAfterOrderReference: null }),
  ).toThrow();
  expect(() =>
    parseCurrentOrderQueue({ items: [row(2)], nextAfterOrderReference: null }, id(1)),
  ).toThrow();
});
it("DEC-CHECKOUT-SESSION-OUTAGE: reads when online pickup is full and how many guests it turned away", () => {
  const pickupHour = { full: true, endsAt: "2026-11-11T22:00:00.000Z", turnedAway: 6 };
  expect(
    parseCurrentOrderQueue({ items: [row(1)], nextAfterOrderReference: null, pickupHour })
      .pickupHour,
  ).toEqual(pickupHour);
  expect(
    parseCurrentOrderQueue({ items: [row(1)], nextAfterOrderReference: null }),
  ).not.toHaveProperty("pickupHour");
  for (const broken of [
    { ...pickupHour, turnedAway: -1 },
    { ...pickupHour, turnedAway: 1.5 },
    { ...pickupHour, full: "yes" },
    { ...pickupHour, endsAt: "22:00" },
    { ...pickupHour, extra: 1 },
    null,
  ])
    expect(() =>
      parseCurrentOrderQueue({
        items: [row(1)],
        nextAfterOrderReference: null,
        pickupHour: broken,
      }),
    ).toThrow();
});
it("batch 56: reads how many orders the Store has today, as the server counted them", () => {
  expect(
    parseCurrentOrderQueue({ items: [row(1)], nextAfterOrderReference: null, todayOrderCount: 74 })
      .todayOrderCount,
  ).toBe(74);
  expect(
    parseCurrentOrderQueue({ items: [row(1)], nextAfterOrderReference: null }),
  ).not.toHaveProperty("todayOrderCount");
  for (const broken of [-1, 1.5, "74", null, Number.MAX_SAFE_INTEGER + 1])
    expect(() =>
      parseCurrentOrderQueue({
        items: [row(1)],
        nextAfterOrderReference: null,
        todayOrderCount: broken,
      }),
    ).toThrow();
});
it("WP-2423 (2026-10-16 v15): a full page with earlier-day Orders holding stock still reads", () => {
  // The v15 answer that blanked the Orders page: 50 Orders of the page with a next page, plus 18
  // Orders of earlier days whose stock is still set aside (listed first, under today).
  const dated = (n: number, businessDate: string) => ({
    ...row(n),
    businessDate,
    listedBusinessDate: businessDate,
    heldStock: null,
  });
  const page = Array.from({ length: 50 }, (_, i) => dated(200 - i, "2026-10-14"));
  const held = Array.from({ length: 18 }, (_, i) => ({
    ...dated(300 + i, "2026-09-20"),
    listedBusinessDate: "2026-10-15",
    heldStock: {
      since: "2026-09-20T04:09:28.342Z",
      state: "Ended",
      orderBatchReference: id(90),
      productionStarted: false,
    },
  }));
  const next = id(151);
  const view = parseCurrentOrderQueue({
    earlierDayItems: held,
    items: page,
    nextAfterOrderReference: next,
  });
  expect(view.items).toHaveLength(68);
  expect(view.items.slice(0, 18).every((item) => item.heldStock?.state === "Ended")).toBe(true);
  expect(view.items[18]?.orderReference).toBe(id(200));
  expect(view.nextAfterOrderReference).toBe(next);
  // An older server mixed them in one list (as captured on v15): still read, not blanked.
  expect(
    parseCurrentOrderQueue({ items: [...held, ...page], nextAfterOrderReference: next }).items,
  ).toHaveLength(68);
  // ... including a page it shortened by leaving earlier-day Orders out of it.
  expect(
    parseCurrentOrderQueue({
      items: [...held, ...page.slice(0, 47)],
      nextAfterOrderReference: id(154),
    }).items,
  ).toHaveLength(65);
  // Genuinely broken answers still fail: a short page with a next page, a next page that does not
  // continue after the page, an Order listed twice, earlier-day Orders on a later page.
  for (const broken of [
    { earlierDayItems: held, items: page.slice(0, 49), nextAfterOrderReference: id(152) },
    { earlierDayItems: held, items: page, nextAfterOrderReference: id(150) },
    { earlierDayItems: [page[0]], items: page, nextAfterOrderReference: next },
    { earlierDayItems: held.concat(held[0] ?? []), items: page, nextAfterOrderReference: next },
  ])
    expect(() => parseCurrentOrderQueue(broken)).toThrow();
  expect(() =>
    parseCurrentOrderQueue(
      { earlierDayItems: held, items: page, nextAfterOrderReference: null },
      id(400),
    ),
  ).toThrow();
  expect(
    parseCurrentOrderQueue(
      { earlierDayItems: [], items: page, nextAfterOrderReference: null },
      id(400),
    ).items,
  ).toHaveLength(50);
});
it.each([
  { ...row(), canRequestAcceptance: true },
  { ...row(), canRequestAcceptance: "true" },
  { ...row(), canRequestAcceptance: true, currentPhase: "Submitted", currentVersion: 2 },
  { ...row(), currentVersion: null },
  { ...row(), guestSessionReference: id(99) },
  { ...row(), currentPhase: "Invented" },
  { ...row(), currentVersion: 1.5 },
  { ...row(), observedAt: "2026-09-13T00:00:00.000Z" },
])("rejects inconsistent or private fields", (item) => {
  expect(() => parseCurrentOrderQueue({ items: [item], nextAfterOrderReference: null })).toThrow();
});
it("keeps unresolved states explicit", () => {
  const parsed = parseCurrentOrderQueue({
    items: [{ ...row(), currentVersion: null, currentPhase: null }],
    nextAfterOrderReference: null,
  });
  expect(parsed.items[0]?.currentPhase).toBeNull();
});
it("uses same-origin no-store GET and only cursor in URL", async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
    new Response(JSON.stringify({ items: [row(1)], nextAfterOrderReference: null }), {
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    }),
  );
  await createCurrentOrderQueueClient(fetcher).load(id(2), new AbortController().signal);
  expect(fetcher).toHaveBeenCalledWith(
    "/merchant/orders?after=" + id(2),
    expect.objectContaining({
      method: "GET",
      credentials: "same-origin",
      redirect: "error",
      cache: "no-store",
      // Batch 56: asks for the Store's orders of the day (the server sends it only then). Batch
      // 76: and for how many earlier days' unfinished orders the first page left off.
      headers: {
        Accept: "application/json",
        "X-Bop-Orders-Count": "today",
        "X-Bop-Orders-Earlier": "count",
        // Batch 77: and which rounds' phone payment staff stopped.
        "X-Bop-Orders-Stopped": "mark",
      },
    }),
  );
});
it("batch 76: reads how many earlier days' unfinished orders the first page left off", () => {
  const view = parseCurrentOrderQueue({
    items: [row(1)],
    nextAfterOrderReference: null,
    todayOrderCount: 74,
    earlierDayNotListedCount: 16,
  });
  expect(view.earlierDayNotListedCount).toBe(16);
  expect(
    parseCurrentOrderQueue({ items: [row(1)], nextAfterOrderReference: null }),
  ).not.toHaveProperty("earlierDayNotListedCount");
  for (const bad of [0, -1, 1.5, "16", null])
    expect(() =>
      parseCurrentOrderQueue({
        items: [row(1)],
        nextAfterOrderReference: null,
        earlierDayNotListedCount: bad,
      }),
    ).toThrow();
  // Only the first page says it.
  expect(() =>
    parseCurrentOrderQueue(
      { items: [row(1)], nextAfterOrderReference: null, earlierDayNotListedCount: 3 },
      id(9),
    ),
  ).toThrow();
});
it("shows a full page of Orders larger than 64 KiB", async () => {
  const name = "Large item name ".repeat(12).trim();
  const summary = {
    items: [1, 2, 3].map((n) => ({ name: name + " " + n, option: name, quantity: 1 })),
    lineCount: 3,
    pickupName: null,
    tableLabel: null,
  };
  const body = JSON.stringify({
    items: Array.from({ length: 50 }, (_, n) => {
      const base = row(100 - n);
      const batch = id(1000 + n);
      return {
        ...base,
        orderNumber: String(n + 1),
        initialBatchReference: batch,
        batches: base.batches.map((round) => ({ ...round, orderBatchReference: batch })),
        summary,
      };
    }),
    nextAfterOrderReference: null,
  });
  expect(body.length).toBeGreaterThan(65536);
  expect(body.length).toBeLessThan(orderQueueMaximumResponseBytes);
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
    new Response(body, {
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    }),
  );
  const view = await createCurrentOrderQueueClient(fetcher).load(
    null,
    new AbortController().signal,
  );
  expect(view.items).toHaveLength(50);
});
it("discards response after cancellation", async () => {
  const context = new AbortController();
  const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => {
    context.abort();
    return new Response(JSON.stringify({ items: [], nextAfterOrderReference: null }), {
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
  });
  await expect(
    createCurrentOrderQueueClient(fetcher).load(null, context.signal),
  ).rejects.toMatchObject({ code: "Unavailable" });
});
it("sanitizes denied responses", async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response("private", { status: 403 }));
  await expect(
    createCurrentOrderQueueClient(fetcher).load(null, new AbortController().signal),
  ).rejects.toMatchObject({
    code: "PermissionDenied",
    message: "Current orders could not be loaded",
  });
});

it.each(
  [
    [
      {
        orderBatchReference: id(90),
        sequence: 1,
        acceptanceStatus: "Accepted",
        canRequestAcceptance: true,
        canCancel: false,
        staffCancellation: null,
        canCancelItems: false,
      },
    ],
    [
      {
        orderBatchReference: id(90),
        sequence: 2,
        acceptanceStatus: "Accepted",
        canRequestAcceptance: false,
        canCancel: false,
        staffCancellation: null,
        canCancelItems: false,
      },
    ],
    [row().batches[0], row().batches[0]],
  ].map((batches) => ({ batches })),
)("rejects inconsistent batch sequence or capability", ({ batches }) => {
  expect(() =>
    parseCurrentOrderQueue({ items: [{ ...row(), batches }], nextAfterOrderReference: null }),
  ).toThrow();
});

it.each(["InProgress", "Ready"])(
  "preserves %s and server-owned additional-batch capability",
  (currentPhase) => {
    for (const canRequestAcceptance of [false, true]) {
      const item = {
        ...row(),
        orderType: "DineIn",
        currentPhase,
        currentVersion: 5,
        batches: [
          ...row().batches,
          {
            orderBatchReference: id(91),
            sequence: 2,
            acceptanceStatus: "NotAccepted",
            canRequestAcceptance,
            canCancel: false,
            staffCancellation: null,
            canCancelItems: false,
          },
        ],
      };
      const parsed = parseCurrentOrderQueue({ items: [item], nextAfterOrderReference: null })
        .items[0];
      expect(parsed?.currentPhase).toBe(currentPhase);
      expect(parsed?.canRequestAcceptance).toBe(false);
      expect(parsed?.batches[1]?.canRequestAcceptance).toBe(canRequestAcceptance);
    }
  },
);

it.each(["Fulfilled", "Rejected", "Cancelled"])(
  "rejects additional acceptance in terminal %s",
  (currentPhase) => {
    const item = {
      ...row(),
      currentPhase,
      batches: [
        ...row().batches,
        {
          orderBatchReference: id(91),
          sequence: 2,
          acceptanceStatus: "NotAccepted",
          canRequestAcceptance: true,
          canCancel: false,
          staffCancellation: null,
          canCancelItems: false,
        },
      ],
    };
    expect(() =>
      parseCurrentOrderQueue({ items: [item], nextAfterOrderReference: null }),
    ).toThrow();
  },
);

it.each(["Accepted", "InProgress", "Ready"])(
  "rejects initial-batch acceptance after %s even with forged version one",
  (currentPhase) => {
    const item = {
      ...row(),
      currentPhase,
      currentVersion: 1,
      batches: [
        { ...row().batches[0], acceptanceStatus: "NotAccepted", canRequestAcceptance: true },
      ],
    };
    expect(() =>
      parseCurrentOrderQueue({ items: [item], nextAfterOrderReference: null }),
    ).toThrow();
  },
);

it.each([
  ["a later round awaiting payment", "NotAccepted", "Submitted"],
  ["a later round cancelled", "Cancelled", "Submitted"],
  ["a later round accepted first", "Accepted", "Accepted"],
])(
  "WP-2423 (v15 order 7): a table's paid first round stays acceptable with %s",
  (_case, laterStatus, currentPhase) => {
    const item = {
      ...row(),
      orderType: "DineIn",
      currentPhase,
      currentVersion: 3,
      batches: [
        { ...row().batches[0], acceptanceStatus: "NotAccepted", canRequestAcceptance: true },
        {
          orderBatchReference: id(91),
          sequence: 2,
          acceptanceStatus: laterStatus,
          canRequestAcceptance: false,
          canCancel: false,
          staffCancellation: null,
          canCancelItems: false,
        },
      ],
    };
    const parsed = parseCurrentOrderQueue({ items: [item], nextAfterOrderReference: null });
    expect(parsed.items[0]?.batches[0]?.canRequestAcceptance).toBe(true);
    const order = parsed.items[0];
    if (!order) throw new Error("fixture");
    expect(isAwaitingAcceptance(order)).toBe(true);
    expect(ordersAwaitingAcceptance(parsed)).toBe(1);
    // A pickup order's only round is never acceptable once something else changed the Order.
    expect(() =>
      parseCurrentOrderQueue({
        items: [{ ...item, orderType: "Pickup", batches: [item.batches[0]] }],
        nextAfterOrderReference: null,
      }),
    ).toThrow();
  },
);

it("preserves cancelled Batch and refuses a contradictory acceptance action", () => {
  const item = {
    ...row(),
    orderType: "DineIn",
    batches: [
      ...row().batches,
      {
        orderBatchReference: id(91),
        sequence: 2,
        acceptanceStatus: "Cancelled",
        canRequestAcceptance: false,
        canCancel: false,
        staffCancellation: null,
        canCancelItems: false,
      },
    ],
  };
  expect(
    parseCurrentOrderQueue({ items: [item], nextAfterOrderReference: null }).items[0]?.batches[1]
      ?.acceptanceStatus,
  ).toBe("Cancelled");
  expect(() =>
    parseCurrentOrderQueue({
      items: [
        { ...item, batches: [item.batches[0], { ...item.batches[1], canRequestAcceptance: true }] },
      ],
      nextAfterOrderReference: null,
    }),
  ).toThrow();
});

it("accepts terminal cancellation without actionable batches but refuses empty live phases", () => {
  const cancelled = { ...row(), orderType: "DineIn", currentPhase: "Cancelled", batches: [] };
  expect(
    parseCurrentOrderQueue({ items: [cancelled], nextAfterOrderReference: null }).items[0],
  ).toMatchObject({
    unfulfillable: null,
    pickupNotCollected: false,
    acceptBy: null,
    awaitingPayment: false,
    currentPhase: "Cancelled",
    currentVersion: 2,
    batches: [],
    canRequestAcceptance: false,
  });
  for (const currentPhase of ["Submitted", "Accepted", "InProgress", "Ready", "Fulfilled"])
    expect(() =>
      parseCurrentOrderQueue({
        items: [{ ...cancelled, currentPhase }],
        nextAfterOrderReference: null,
      }),
    ).toThrow();
  expect(() =>
    parseCurrentOrderQueue({
      items: [{ ...cancelled, canRequestAcceptance: true }],
      nextAfterOrderReference: null,
    }),
  ).toThrow();
});
const money = (amountMinor: string) => ({ amountMinor, currencyCode: "CAD" });
const line = (n: number) => ({
  orderItemReference: id(200 + n),
  orderBatchReference: id(90),
  name: "Mocha — Regular (12 oz)",
  options: [{ name: "Oat milk", quantity: 1 }],
  quantity: 1,
  customerNote: n === 1 ? "No whipped cream" : null,
  unitPrice: money("600"),
  subtotal: money("600"),
  discount: money("0"),
  tax: money("78"),
  fee: money("0"),
  total: money("678"),
  canCancel: false,
  cancellation: null as unknown,
});
const detail = () => ({
  screenId: "OPS-ORDER-DETAIL",
  pickupContact: null,
  order: row(1),
  lines: {
    items: [line(1)],
    totals: {
      subtotal: money("600"),
      discount: money("0"),
      tax: money("78"),
      fee: money("0"),
      total: money("678"),
    },
  },
});
it("WP-2423: reads one order's detail with its lines and refuses a different order", async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
    new Response(JSON.stringify(detail()), {
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    }),
  );
  const parsed = await createCurrentOrderQueueClient(fetcher).loadDetail(
    id(1),
    new AbortController().signal,
  );
  expect(fetcher).toHaveBeenCalledWith(
    "/merchant/orders/detail?order=" + id(1),
    expect.objectContaining({
      // Batch 77: asks which rounds' phone payment staff stopped.
      headers: { Accept: "application/json", "X-Bop-Orders-Stopped": "mark" },
    }),
  );
  expect(parsed.order.orderNumber).toBe("ORD-1001");
  expect(parsed.lines.items[0]?.options).toEqual([{ name: "Oat milk", quantity: 1 }]);
  expect(parsed.lines.totals.total).toEqual(money("678"));
  expect(parsed.lines.totals.tip).toBeNull();
  // WP-2423 (3cd0f8dd M1): the tip the order's payments carried, when the server sends it.
  const tipped = (tip: unknown) => ({
    ...detail(),
    lines: { ...detail().lines, totals: { ...detail().lines.totals, tip } },
  });
  expect(parseCurrentOrderDetail(tipped(money("102")), id(1)).lines.totals.tip).toEqual(
    money("102"),
  );
  for (const invalid of [money("-1"), { amountMinor: "102", currencyCode: "USD" }, null, "102"])
    expect(() => parseCurrentOrderDetail(tipped(invalid), id(1))).toThrow();
  expect(() => parseCurrentOrderDetail(detail(), id(2))).toThrow();
  expect(() =>
    parseCurrentOrderDetail(
      { ...detail(), lines: { ...detail().lines, items: [{ ...line(1), total: 6.78 }] } },
      id(1),
    ),
  ).toThrow();
  const missing = vi.fn<typeof fetch>().mockResolvedValue(new Response("{}", { status: 404 }));
  await expect(
    createCurrentOrderQueueClient(missing).loadDetail(id(1), new AbortController().signal),
  ).rejects.toMatchObject({ code: "NotFound" });
});
it("WP-2423 Q1: accepts an acceptance deadline only on a paid pickup still awaiting acceptance", () => {
  const awaiting = {
    ...row(),
    currentPhase: "Submitted",
    currentVersion: 1,
    canRequestAcceptance: true,
    batches: [{ ...row().batches[0], acceptanceStatus: "NotAccepted", canRequestAcceptance: true }],
    acceptBy: "2026-09-14T00:30:00.000Z",
    awaitingPayment: false,
  };
  expect(
    parseCurrentOrderQueue({ items: [awaiting], nextAfterOrderReference: null }).items[0]?.acceptBy,
  ).toBe("2026-09-14T00:30:00.000Z");
  for (const item of [
    { ...awaiting, orderType: "DineIn" },
    { ...row(), acceptBy: "2026-09-14T00:30:00.000Z" },
    { ...awaiting, acceptBy: "2026-09-13T23:59:00.000Z" },
    { ...awaiting, acceptBy: "soon" },
    { ...awaiting, acceptBy: undefined },
  ])
    expect(() =>
      parseCurrentOrderQueue({ items: [item], nextAfterOrderReference: null }),
    ).toThrow();
});
it("WP-2423 Q9-G1: reads a held order (paid during an outage) and refuses contradictions", () => {
  const hold = {
    holdReference: "0190fa46-0000-7000-8000-0000000000a1",
    orderBatchReference: row().batches[0]?.orderBatchReference,
    heldAt: "2026-09-14T00:31:00.000Z",
    lapsedDeadline: "2026-09-14T00:30:00.000Z",
    storeLastSeenAt: "2026-09-14T00:10:00.000Z",
    decideBy: null,
    refundChosen: false,
    canRefund: true,
  };
  const held = {
    ...row(),
    currentPhase: "Submitted",
    currentVersion: 1,
    canRequestAcceptance: true,
    batches: [{ ...row().batches[0], acceptanceStatus: "NotAccepted", canRequestAcceptance: true }],
    acceptBy: null,
    acceptanceHold: hold,
    awaitingPayment: false,
  };
  expect(
    parseCurrentOrderQueue({ items: [held], nextAfterOrderReference: null }).items[0]
      ?.acceptanceHold,
  ).toEqual(hold);
  const resumed = {
    ...held,
    acceptBy: "2026-09-14T01:15:00.000Z",
    acceptanceHold: { ...hold, decideBy: "2026-09-14T01:15:00.000Z" },
  };
  expect(
    parseCurrentOrderQueue({ items: [resumed], nextAfterOrderReference: null }).items[0]
      ?.acceptanceHold?.decideBy,
  ).toBe("2026-09-14T01:15:00.000Z");
  expect(
    parseCurrentOrderQueue({
      items: [{ ...row(), acceptanceHold: null }],
      nextAfterOrderReference: null,
    }).items[0]?.acceptanceHold,
  ).toBeNull();
  for (const item of [
    { ...held, orderType: "DineIn" },
    { ...held, acceptBy: "2026-09-14T01:15:00.000Z" },
    { ...held, acceptanceHold: { ...hold, refundChosen: true } },
    { ...held, acceptanceHold: { ...hold, storeLastSeenAt: "2026-09-14T00:40:00.000Z" } },
    { ...held, acceptanceHold: { ...hold, extra: 1 } },
  ])
    expect(() =>
      parseCurrentOrderQueue({ items: [item], nextAfterOrderReference: null }),
    ).toThrow();
});
it("WP-2423 Q6: reads staff cancellation and refuses inconsistent cancel capability", () => {
  const cancellation = {
    reasonCode: "CUSTOMER_REQUEST",
    cancelledAt: "2026-09-14T00:00:30.000Z",
    refundStatus: "Pending",
  };
  const batch = row().batches[0];
  const cancellable = { ...row(), batches: [{ ...batch, canCancel: true }] };
  expect(
    parseCurrentOrderQueue({ items: [cancellable], nextAfterOrderReference: null }).items[0]
      ?.batches[0]?.canCancel,
  ).toBe(true);
  const pickup = {
    ...row(),
    currentPhase: "Cancelled",
    currentVersion: 3,
    batches: [{ ...batch, staffCancellation: cancellation }],
  };
  // An older server without the refund method refunds online.
  expect(
    parseCurrentOrderQueue({ items: [pickup], nextAfterOrderReference: null }).items[0]?.batches[0]
      ?.staffCancellation,
  ).toEqual({ ...cancellation, refundMethod: "Online", refundAmountMinor: null });
  // WP-2423 Q7: a counter order paid on the card machine is refunded on the machine.
  const machine = { ...cancellation, refundMethod: "CardMachine", refundAmountMinor: "1280" };
  expect(
    parseCurrentOrderQueue({
      items: [
        {
          ...pickup,
          sourceChannel: "Pos",
          counter: {
            recordedAfterOutage: true,
            paidOnCardMachine: {
              amountMinor: "1280",
              takenAt: "2026-09-14T00:00:10.000Z",
              recordedAfterOutage: true,
              refundedMinor: "0",
            },
          },
          batches: [{ ...batch, staffCancellation: machine }],
        },
      ],
      nextAfterOrderReference: null,
    }).items[0],
  ).toMatchObject({
    counter: { recordedAfterOutage: true, paidOnCardMachine: { amountMinor: "1280" } },
    batches: [{ staffCancellation: machine }],
  });
  // 46940b76 L2: an online refund carries its amount once Payment has opened it.
  const onlineAmount = { ...cancellation, refundMethod: "Online", refundAmountMinor: "1177" };
  expect(
    parseCurrentOrderQueue({
      items: [{ ...pickup, batches: [{ ...batch, staffCancellation: onlineAmount }] }],
      nextAfterOrderReference: null,
    }).items[0]?.batches[0]?.staffCancellation,
  ).toEqual(onlineAmount);
  for (const bad of [
    { ...cancellation, refundMethod: "CardMachine", refundAmountMinor: null },
    { ...cancellation, refundMethod: "Online", refundAmountMinor: "-1" },
    { ...cancellation, refundMethod: "Online", refundAmountMinor: 1280 },
    { ...cancellation, refundMethod: "Cash", refundAmountMinor: "1" },
  ])
    expect(() =>
      parseCurrentOrderQueue({
        items: [{ ...pickup, batches: [{ ...batch, staffCancellation: bad }] }],
        nextAfterOrderReference: null,
      }),
    ).toThrow(CurrentOrderQueueError);
  // A counter record belongs to a counter (Pos) order only.
  expect(() =>
    parseCurrentOrderQueue({
      items: [{ ...row(), counter: { recordedAfterOutage: false, paidOnCardMachine: null } }],
      nextAfterOrderReference: null,
    }),
  ).toThrow(CurrentOrderQueueError);
  const dining = {
    ...row(),
    orderType: "DineIn",
    batches: [
      { ...batch, acceptanceStatus: "Cancelled", staffCancellation: cancellation },
      {
        ...batch,
        orderBatchReference: id(91),
        sequence: 2,
        canCancel: true,
      },
    ],
  };
  const parsedDining = parseCurrentOrderQueue({
    items: [dining],
    nextAfterOrderReference: null,
  }).items[0];
  expect(parsedDining?.batches[0]?.staffCancellation?.reasonCode).toBe("CUSTOMER_REQUEST");
  expect(parsedDining?.batches[1]?.canCancel).toBe(true);
  for (const item of [
    // Already cancelled batches cannot be cancelled again.
    { ...pickup, batches: [{ ...pickup.batches[0], canCancel: true }] },
    // A pickup cancelled by the Store is a cancelled order.
    { ...pickup, currentPhase: "Accepted" },
    // A dine-in batch cancelled by the Store is a cancelled batch.
    {
      ...dining,
      batches: [{ ...dining.batches[0], acceptanceStatus: "Accepted" }, dining.batches[1]],
    },
    { ...cancellable, batches: [{ ...cancellable.batches[0], canCancel: "true" }] },
    { ...cancellable, currentPhase: "Fulfilled" },
    { ...cancellable, pickupNotCollected: true },
    { ...cancellable, batches: [{ ...cancellable.batches[0], acceptanceStatus: "NotAccepted" }] },
    { ...pickup, batches: [{ ...batch, staffCancellation: { ...cancellation, reasonCode: "X" } }] },
    {
      ...pickup,
      batches: [{ ...batch, staffCancellation: { ...cancellation, refundStatus: "Failed" } }],
    },
    {
      ...pickup,
      batches: [{ ...batch, staffCancellation: { ...cancellation, actorName: "Sam" } }],
    },
    {
      ...pickup,
      batches: [
        {
          ...batch,
          staffCancellation: { ...cancellation, cancelledAt: "2026-09-13T23:00:00.000Z" },
        },
      ],
    },
    { ...row(), batches: [{ ...batch, staffCancellation: undefined }] },
  ])
    expect(() =>
      parseCurrentOrderQueue({ items: [item], nextAfterOrderReference: null }),
    ).toThrow();
});
it("WP-2423 Q6 step 2: reads item cancellation capability and cancelled lines", () => {
  const batch = { ...row().batches[0], canCancelItems: true };
  const cancelled = {
    reasonCode: "SOLD_OUT",
    cancelledAt: "2026-09-14T00:00:40.000Z",
    refundStatus: "Pending",
    refund: money("452"),
  };
  const value = (items: unknown[], batches: unknown[] = [batch]) => ({
    ...detail(),
    order: { ...row(1), batches },
    lines: { ...detail().lines, items },
  });
  const parsed = parseCurrentOrderDetail(
    value([
      { ...line(1), canCancel: true },
      { ...line(2), cancellation: cancelled },
      {
        ...line(3),
        cancellation: {
          ...cancelled,
          refundStatus: "Refunded",
          refund: money("678"),
          cancellationReference: id(700),
        },
      },
    ]),
    id(1),
  );
  expect(parsed.order.batches[0]?.canCancelItems).toBe(true);
  expect(parsed.lines.items[0]?.canCancel).toBe(true);
  expect(parsed.lines.items[1]?.cancellation).toEqual({
    ...cancelled,
    cancellationReference: null,
  });
  expect(parsed.lines.items[2]?.cancellation?.cancellationReference).toBe(id(700));
  expect(cancelledItemsRefund(parsed.lines.items)).toEqual(money("1130"));
  expect(cancelledItemsRefund(parseCurrentOrderDetail(detail(), id(1)).lines.items)).toBeNull();
  for (const invalid of [
    // A cancellable line needs a batch that offers item cancellation, and vice versa.
    value([{ ...line(1), canCancel: true }], [row().batches[0]]),
    value([line(1)]),
    // A cancelled line cannot be cancelled again.
    value([{ ...line(1), canCancel: true, cancellation: cancelled }]),
    value([
      { ...line(1), canCancel: "true" },
      { ...line(2), canCancel: true },
    ]),
    value([
      { ...line(1), canCancel: true },
      { ...line(2), cancellation: { ...cancelled, refundStatus: "Failed" } },
    ]),
    value([
      { ...line(1), canCancel: true },
      { ...line(2), cancellation: { ...cancelled, reasonCode: "X" } },
    ]),
    value([
      { ...line(1), canCancel: true },
      { ...line(2), cancellation: { ...cancelled, refund: money("-1") } },
    ]),
    value([
      { ...line(1), canCancel: true },
      {
        ...line(2),
        cancellation: { ...cancelled, refund: { amountMinor: "1", currencyCode: "USD" } },
      },
    ]),
    value([
      { ...line(1), canCancel: true },
      { ...line(2), cancellation: { ...cancelled, cancelledAt: "2026-09-13T23:00:00.000Z" } },
    ]),
    value([
      { ...line(1), canCancel: true },
      { ...line(2), cancellation: { ...cancelled, actorName: "Sam" } },
    ]),
    value([
      { ...line(1), canCancel: true },
      { ...line(2), cancellation: { ...cancelled, cancellationReference: "not-a-reference" } },
    ]),
    value([{ ...line(1), canCancel: true, cancellation: undefined }]),
  ])
    expect(() => parseCurrentOrderDetail(invalid, id(1))).toThrow();
  // Items of a batch the Store cancelled as a whole, or not yet accepted, cannot be offered.
  for (const item of [
    {
      ...row(),
      currentPhase: "Cancelled",
      currentVersion: 3,
      batches: [
        {
          ...batch,
          staffCancellation: {
            reasonCode: "SOLD_OUT",
            cancelledAt: "2026-09-14T00:00:30.000Z",
            refundStatus: "Pending",
          },
        },
      ],
    },
    { ...row(), batches: [{ ...batch, acceptanceStatus: "NotAccepted" }] },
    { ...row(), batches: [{ ...batch, canCancelItems: "true" }] },
    { ...row(), batches: [{ ...row().batches[0], canCancelItems: undefined }] },
  ])
    expect(() =>
      parseCurrentOrderQueue({ items: [item], nextAfterOrderReference: null }),
    ).toThrow();
});
it("WP-2423: reads an unpaid dine-in round's payment due and refuses malformed or contradictory values", () => {
  const batch = row().batches[0];
  const failed = { status: "Failed", cancelsAt: "2026-09-14T00:30:00.000Z" };
  const dining = (paymentDue: unknown, overrides: Record<string, unknown> = {}) => ({
    ...row(),
    orderType: "DineIn",
    currentPhase: "Accepted",
    batches: [
      batch,
      {
        ...batch,
        orderBatchReference: id(91),
        sequence: 2,
        acceptanceStatus: "NotAccepted",
        paymentDue,
        ...overrides,
      },
    ],
  });
  const parse = (item: unknown) =>
    parseCurrentOrderQueue({ items: [item], nextAfterOrderReference: null }).items[0]?.batches[1]
      ?.paymentDue;
  expect(parse(dining(failed))).toEqual(failed);
  expect(parse(dining({ status: "Awaiting", cancelsAt: null }))).toEqual({
    status: "Awaiting",
    cancelsAt: null,
  });
  // WP-2423 item 5: a round with no payment started has its cancellation time.
  expect(parse(dining({ status: "Awaiting", cancelsAt: failed.cancelsAt }))).toEqual({
    status: "Awaiting",
    cancelsAt: failed.cancelsAt,
  });
  expect(parse(dining(null))).toBeNull();
  // Older servers without the key read as nothing due.
  expect(
    parseCurrentOrderQueue({ items: [row()], nextAfterOrderReference: null }).items[0]?.batches[0]
      ?.paymentDue,
  ).toBeNull();
  for (const invalid of [
    dining(undefined),
    dining({ status: "Failed", cancelsAt: null }),
    dining({ status: "Awaiting", cancelsAt: "2026-09-13T23:59:00.000Z" }),
    dining({ status: "Pending", cancelsAt: null }),
    dining({ ...failed, extra: true }),
    dining({ status: "Failed", cancelsAt: "2026-09-14T00:30:00Z" }),
    // The deadline cannot precede the order.
    dining({ status: "Failed", cancelsAt: "2026-09-13T23:59:00.000Z" }),
    // Only an unpaid, not accepted, not cancelled dine-in round has a payment due.
    { ...dining(failed), orderType: "Pickup" },
    dining(failed, { acceptanceStatus: "Accepted" }),
    dining(failed, { acceptanceStatus: "Cancelled" }),
    dining(failed, { canRequestAcceptance: true }),
  ])
    expect(() =>
      parseCurrentOrderQueue({ items: [invalid], nextAfterOrderReference: null }),
    ).toThrow();
});

it("WP-2423 Q7 slice 2: reads a round staff entered for the table and its card-machine payment", () => {
  const batch = row().batches[0];
  const dining = (staffRound: unknown, orderType = "DineIn") => ({
    ...row(),
    orderType,
    currentPhase: "Accepted",
    batches: [
      batch,
      {
        ...batch,
        orderBatchReference: id(92),
        sequence: 2,
        acceptanceStatus: "NotAccepted",
        paymentDue: { status: "Awaiting", cancelsAt: null },
        staffRound,
      },
    ],
  });
  const parse = (item: unknown) =>
    parseCurrentOrderQueue({ items: [item], nextAfterOrderReference: null }).items[0]?.batches[1]
      ?.staffRound;
  expect(parse(dining({ recordedAfterOutage: false, paidOnCardMachine: null }))).toEqual({
    recordedAfterOutage: false,
    paidOnCardMachine: null,
    amountDueMinor: null,
  });
  // WP-2423 D5: what to charge while unpaid, so Orders can record the card-machine payment.
  expect(
    parse(dining({ recordedAfterOutage: false, paidOnCardMachine: null, amountDueMinor: "2486" })),
  ).toEqual({ recordedAfterOutage: false, paidOnCardMachine: null, amountDueMinor: "2486" });
  const paid = {
    recordedAfterOutage: true,
    paidOnCardMachine: { amountMinor: "2560", takenAt: "2026-09-14T00:10:00.000Z" },
  };
  // An older server without the machine refunds reads as nothing refunded.
  expect(parse(dining(paid))).toEqual({
    ...paid,
    paidOnCardMachine: { ...paid.paidOnCardMachine, refundedMinor: "0" },
    amountDueMinor: null,
  });
  // WP-2423: what was refunded on the machine for the round.
  const refunded = {
    ...paid,
    paidOnCardMachine: { ...paid.paidOnCardMachine, refundedMinor: "2560" },
  };
  expect(parse(dining(refunded))).toEqual({ ...refunded, amountDueMinor: null });
  expect(parse(dining(null))).toBeNull();
  // Older servers without the key read as no staff round.
  expect(
    parseCurrentOrderQueue({ items: [row()], nextAfterOrderReference: null }).items[0]?.batches[0]
      ?.staffRound,
  ).toBeNull();
  for (const invalid of [
    dining({ recordedAfterOutage: "no", paidOnCardMachine: null }),
    dining({
      ...paid,
      paidOnCardMachine: { amountMinor: "25.60", takenAt: paid.paidOnCardMachine.takenAt },
    }),
    dining({ ...paid, extra: true }),
    dining({ ...paid, paidOnCardMachine: { ...paid.paidOnCardMachine, refundedMinor: "2561" } }),
    dining({ ...paid, paidOnCardMachine: { ...paid.paidOnCardMachine, refundedMinor: "1.5" } }),
    dining({ ...paid, amountDueMinor: "100" }),
    dining({ recordedAfterOutage: false, paidOnCardMachine: null, amountDueMinor: "0" }),
    dining({ recordedAfterOutage: false, paidOnCardMachine: null, amountDueMinor: "1.5" }),
    dining(paid, "Pickup"),
  ])
    expect(() =>
      parseCurrentOrderQueue({ items: [invalid], nextAfterOrderReference: null }),
    ).toThrow();
});

it("WP-2423 Q10: admits the pickup customer's contact on the detail and refuses anything else", () => {
  const pickup = { ...detail(), order: { ...row(1), orderType: "Pickup" } };
  const contact = {
    status: "Available",
    name: "Synthetic Guest",
    channel: "Phone",
    value: "+14165550123",
  };
  expect(
    parseCurrentOrderDetail({ ...pickup, pickupContact: contact }, id(1)).pickupContact,
  ).toEqual(contact);
  expect(
    parseCurrentOrderDetail(
      {
        ...pickup,
        pickupContact: {
          status: "Removed",
          removedAt: "2026-11-10T08:00:00.000Z",
          because: "GuestAsked",
        },
      },
      id(1),
    ).pickupContact,
  ).toEqual({ status: "Removed", removedAt: "2026-11-10T08:00:00.000Z", because: "GuestAsked" });
  expect(
    parseCurrentOrderDetail({ ...pickup, pickupContact: { status: "NotGiven" } }, id(1))
      .pickupContact,
  ).toEqual({ status: "NotGiven" });
  for (const invalid of [
    { ...contact, value: "416-555-0123" },
    { ...contact, channel: "Email", value: "not-an-email" },
    { ...contact, guestSessionReference: id(9) },
    { status: "Removed", removedAt: "yesterday", because: "Retention" },
    // v15 b12: why it was removed is always said, and only as one of the three reasons.
    { status: "Removed", removedAt: "2026-11-10T08:00:00.000Z" },
    { status: "Removed", removedAt: "2026-11-10T08:00:00.000Z", because: "CUSTOMER_REQUEST" },
    { status: "NotGiven", name: "x" },
  ])
    expect(() => parseCurrentOrderDetail({ ...pickup, pickupContact: invalid }, id(1))).toThrow();
  const withoutField: Record<string, unknown> = { ...pickup };
  delete withoutField.pickupContact;
  expect(() => parseCurrentOrderDetail(withoutField, id(1))).toThrow();
  expect(() =>
    parseCurrentOrderDetail(
      { ...pickup, order: { ...row(1), orderType: "DineIn" }, pickupContact: contact },
      id(1),
    ),
  ).toThrow();
});

it("WP-2423: reads what an online order was paid and its refund position on the detail", () => {
  const paidOnline = { amountMinor: "1130", currencyCode: "CAD" };
  const queue = (item: object) =>
    parseCurrentOrderQueue({ items: [item], nextAfterOrderReference: null });
  expect(queue({ ...row(), paidOnline }).items[0]?.paidOnline).toEqual(paidOnline);
  expect(queue({ ...row(), paidOnline: null }).items[0]?.paidOnline).toBeNull();
  // An older server without the key reads as not known.
  expect(queue(row()).items[0]?.paidOnline).toBeNull();
  for (const bad of [
    { amountMinor: "0", currencyCode: "CAD" },
    { amountMinor: "11.30", currencyCode: "CAD" },
    { amountMinor: 1130, currencyCode: "CAD" },
    { amountMinor: "1130", currencyCode: "USD" },
    { amountMinor: "1130", currencyCode: "CAD", refundedMinor: "0" },
  ])
    expect(() => queue({ ...row(), paidOnline: bad })).toThrow(CurrentOrderQueueError);
  // A counter order's payment is its card-machine payment, never an online one.
  expect(() =>
    queue({
      ...row(),
      sourceChannel: "Pos",
      counter: { recordedAfterOutage: false, paidOnCardMachine: null },
      paidOnline,
    }),
  ).toThrow(CurrentOrderQueueError);
  const paid = { ...detail(), order: { ...row(1), paidOnline } };
  expect(parseCurrentOrderDetail(paid, id(1)).paymentPosition).toBeNull();
  const position = { refundedMinor: "500", refundPendingMinor: "130" };
  // WP-2423 M16: what of the pending refund was never sent, and what is still to be made on the
  // card machine; an older server without them reads as nothing unsent.
  const split = { ...position, refundNotSentMinor: "100", refundOnMachineMinor: "30" };
  expect(
    parseCurrentOrderDetail({ ...paid, paymentPosition: split }, id(1)).paymentPosition,
  ).toEqual(split);
  expect(
    parseCurrentOrderDetail({ ...paid, paymentPosition: position }, id(1)).paymentPosition,
  ).toEqual({ ...position, refundNotSentMinor: "0", refundOnMachineMinor: "0" });
  for (const bad of [
    { ...position, refundNotSentMinor: "131", refundOnMachineMinor: "0" },
    { ...position, refundNotSentMinor: "100", refundOnMachineMinor: "31" },
    { ...position, refundNotSentMinor: "100" },
    {
      ...split,
      tenders: {
        online: { takenMinor: "1130", refundedMinor: "1000", refundPendingMinor: "131" },
        cardMachine: { takenMinor: "0", refundedMinor: "0", refundPendingMinor: "0" },
        cash: { takenMinor: "0", refundedMinor: "0", refundPendingMinor: "0" },
      },
    },
    { refundedMinor: "-1", refundPendingMinor: "0" },
    { refundedMinor: "0" },
  ])
    expect(() => parseCurrentOrderDetail({ ...paid, paymentPosition: bad }, id(1))).toThrow();
  // No refund position without an online payment.
  expect(() =>
    parseCurrentOrderDetail(
      { ...detail(), paymentPosition: { refundedMinor: "0", refundPendingMinor: "0" } },
      id(1),
    ),
  ).toThrow();
});

it("WP-2423 D4: an older table's Order with a round today is listed first under today", () => {
  const view = parseCurrentOrderQueue({
    items: [
      // Opened Sun Oct 11 (an older reference), a round today: outside the newest-first sequence.
      { ...row(3), businessDate: "2026-10-11", listedBusinessDate: "2026-10-15" },
      { ...row(9), businessDate: "2026-10-15", listedBusinessDate: "2026-10-15" },
      { ...row(4), businessDate: "2026-10-14", listedBusinessDate: "2026-10-14" },
    ],
    nextAfterOrderReference: null,
  });
  expect(
    view.items.map((item) => [item.orderReference, item.businessDate, item.listedBusinessDate]),
  ).toEqual([
    [id(3), "2026-10-11", "2026-10-15"],
    [id(9), "2026-10-15", "2026-10-15"],
    [id(4), "2026-10-14", "2026-10-14"],
  ]);
  // An older server: listed under its own day.
  const older = parseCurrentOrderQueue({
    items: [{ ...row(9), businessDate: "2026-10-15" }],
    nextAfterOrderReference: null,
  });
  expect(older.items[0]?.listedBusinessDate).toBe("2026-10-15");
  // Out of sequence without being listed on a later day is still refused.
  expect(() =>
    parseCurrentOrderQueue({
      items: [
        { ...row(3), businessDate: "2026-10-15", listedBusinessDate: "2026-10-15" },
        { ...row(9), businessDate: "2026-10-15", listedBusinessDate: "2026-10-15" },
      ],
      nextAfterOrderReference: null,
    }),
  ).toThrow();
});

it("v15 751dd768 ①: reads what an unsent counter order still has to be charged, and refuses contradictions", () => {
  const counterRow = (counter: unknown) => ({
    ...row(),
    sourceChannel: "Pos",
    currentPhase: "Submitted",
    batches: [{ ...row().batches[0], acceptanceStatus: "NotAccepted" }],
    counter,
  });
  const read = (counter: unknown) =>
    parseCurrentOrderQueue({ items: [counterRow(counter)], nextAfterOrderReference: null }).items[0]
      ?.counter;
  expect(
    read({ recordedAfterOutage: false, paidOnCardMachine: null, amountDueMinor: "1130" }),
  ).toEqual({
    recordedAfterOutage: false,
    paidOnCardMachine: null,
    amountDueMinor: "1130",
    // v15 751dd768: an older server sends no release time.
    payBy: null,
    canCancelUnpaid: false,
    canCloseAsReentered: false,
    cancelledBeforePayment: null,
  });
  // WP-2423 M127: who may cancel it unpaid, and a cancellation staff made before payment.
  const payBy = "2099-01-01T00:30:00.000Z";
  expect(
    read({
      recordedAfterOutage: false,
      paidOnCardMachine: null,
      payBy,
      canCancelUnpaid: true,
      cancelledBeforePayment: null,
    })?.canCancelUnpaid,
  ).toBe(true);
  expect(
    read({
      recordedAfterOutage: false,
      paidOnCardMachine: null,
      payBy: null,
      canCancelUnpaid: false,
      cancelledBeforePayment: {
        reasonCode: "COUNTER_GUEST_LEFT_UNPAID",
        cancelledAt: "2026-09-14T00:00:10.000Z",
      },
    })?.cancelledBeforePayment,
  ).toEqual({
    reasonCode: "COUNTER_GUEST_LEFT_UNPAID",
    cancelledAt: "2026-09-14T00:00:10.000Z",
    reenteredOrderNumber: null,
  });
  // DEC-PAPER-ORDER-NEVER-RELEASED: a paper order a manager may close as entered again, and the
  // reason it then reads with; a live order is never closed that way.
  const paperRead = read({
    recordedAfterOutage: true,
    paidOnCardMachine: null,
    payBy,
    canCancelUnpaid: false,
    cancelledBeforePayment: null,
    canCloseAsReentered: true,
  });
  expect(paperRead?.canCloseAsReentered).toBe(true);
  expect(
    read({
      recordedAfterOutage: false,
      paidOnCardMachine: null,
      payBy,
      canCancelUnpaid: false,
      cancelledBeforePayment: null,
      canCloseAsReentered: true,
    })?.canCloseAsReentered,
  ).toBe(false);
  expect(
    read({
      recordedAfterOutage: true,
      paidOnCardMachine: null,
      payBy: null,
      canCancelUnpaid: false,
      cancelledBeforePayment: {
        reasonCode: "COUNTER_PAPER_REENTERED",
        cancelledAt: "2026-09-14T00:00:10.000Z",
      },
      canCloseAsReentered: false,
    })?.cancelledBeforePayment?.reasonCode,
  ).toBe("COUNTER_PAPER_REENTERED");
  for (const bad of [
    { canCancelUnpaid: "yes", cancelledBeforePayment: null },
    { canCancelUnpaid: false, cancelledBeforePayment: null, canCloseAsReentered: "yes" },
    {
      canCancelUnpaid: false,
      cancelledBeforePayment: { reasonCode: "HID_IT", cancelledAt: payBy },
    },
  ])
    expect(() =>
      read({ recordedAfterOutage: false, paidOnCardMachine: null, payBy, ...bad }),
    ).toThrow(CurrentOrderQueueError);
  // An older server, and the list polled by every tablet, leave the amount out.
  expect(read({ recordedAfterOutage: false, paidOnCardMachine: null })?.amountDueMinor).toBeNull();
  const paid = {
    amountMinor: "1130",
    takenAt: "2026-09-14T00:00:10.000Z",
    recordedAfterOutage: false,
    refundedMinor: "0",
  };
  for (const bad of [
    { recordedAfterOutage: false, paidOnCardMachine: null, amountDueMinor: "0" },
    { recordedAfterOutage: false, paidOnCardMachine: null, amountDueMinor: "11.30" },
    { recordedAfterOutage: false, paidOnCardMachine: paid, amountDueMinor: "1130" },
  ])
    expect(() => read(bad)).toThrow(CurrentOrderQueueError);
});

// v15 a2458cff: one pickup the store refused took the whole Orders page down ("Orders unavailable").
const refusedPickup = (n: number) => {
  const base = row(n);
  return {
    ...base,
    orderType: "Pickup",
    currentPhase: "Rejected",
    currentVersion: 2,
    canRequestAcceptance: false,
    batches: base.batches.map((batch) => ({
      ...batch,
      acceptanceStatus: "NotAccepted",
      canRequestAcceptance: false,
      canCancel: false,
      staffCancellation: {
        reasonCode: "SOLD_OUT",
        cancelledAt: "2099-01-01T00:00:00.000Z",
        refundStatus: "Pending",
        refundMethod: "Online",
        refundAmountMinor: null,
      },
    })),
  };
};
it("v15 a2458cff: reads a pickup the store refused (Rejected, never accepted)", () => {
  const queue = parseCurrentOrderQueue({
    items: [row(3), refusedPickup(2), row(1)],
    nextAfterOrderReference: null,
  });
  expect(queue.unreadable).toEqual([]);
  expect(queue.items.map((item) => item.currentPhase)).toContain("Rejected");
  // Rejected is only for a pickup never accepted; accepted and Rejected stays unreadable.
  const accepted = refusedPickup(2);
  const odd = {
    ...accepted,
    batches: accepted.batches.map((batch) => ({ ...batch, acceptanceStatus: "Accepted" })),
  };
  expect(
    parseCurrentOrderQueue({ items: [row(3), odd], nextAfterOrderReference: null }).unreadable,
  ).toHaveLength(1);
});
it("v15 a2458cff: one row it can't read is named and left out; the rest stay", () => {
  const broken = { ...row(2), orderNumber: "42", currentPhase: 7 };
  const queue = parseCurrentOrderQueue({
    items: [row(3), broken, row(1)],
    nextAfterOrderReference: null,
  });
  expect(queue.items.map((item) => item.orderReference)).toEqual([id(3), id(1)]);
  expect(queue.unreadable).toEqual([{ orderNumber: "42", orderType: "Pickup", phase: null }]);
  // Fail closed where nothing can be relied on: nothing readable, a row with no reference.
  expect(() =>
    parseCurrentOrderQueue({ items: [broken], nextAfterOrderReference: null }),
  ).toThrow();
  expect(() =>
    parseCurrentOrderQueue({
      items: [row(3), { ...broken, orderReference: "nope" }],
      nextAfterOrderReference: null,
    }),
  ).toThrow();
  // A full page with one unreadable row still continues to the next page.
  const items = Array.from({ length: 50 }, (_, i) =>
    i === 49 ? { ...row(11), currentPhase: 7 } : row(60 - i),
  );
  const paged = parseCurrentOrderQueue({ items, nextAfterOrderReference: id(11) });
  expect(paged.items).toHaveLength(49);
  expect(paged.nextAfterOrderReference).toBe(id(11));
});
it("DEC-PAID-ORDER-AUTO-ACCEPT: reads a batch sent straight to the kitchen, made by hand or never arrived", () => {
  const batch = row().batches[0];
  const read = (extra: Record<string, unknown>) =>
    parseCurrentOrderQueue({
      items: [{ ...row(), batches: [{ ...batch, ...extra }] }],
      nextAfterOrderReference: null,
    }).items[0]?.batches[0];
  const sent = {
    acceptedAutomaticallyAt: "2026-09-14T00:00:20.000Z",
    canCantMake: true,
  };
  expect(read({ ...sent, reachedKitchen: false, kept: false, canKeep: true })).toMatchObject({
    acceptedAutomaticallyAt: "2026-09-14T00:00:20.000Z",
    canCantMake: true,
    reachedKitchen: false,
    kept: false,
    canKeep: true,
  });
  expect(read({ ...sent, reachedKitchen: true, kept: true, canKeep: false })).toMatchObject({
    reachedKitchen: true,
    kept: true,
    canKeep: false,
  });
  // An earlier server sends only the first two: it reached the kitchen, nobody made it by hand.
  expect(read(sent)).toMatchObject({ reachedKitchen: true, kept: false, canKeep: false });
  // Any other batch carries none of them.
  expect(read({})).toMatchObject({
    acceptedAutomaticallyAt: null,
    reachedKitchen: true,
    kept: false,
  });
  expect(() => read({ ...sent, kept: "yes" })).toThrow();
  expect(() => read({ reachedKitchen: false })).toThrow();
});
it("WP-2423 M10/M14: reads Can't make it on a paid batch not accepted yet, with no automatic facts", () => {
  const batch = row().batches[0];
  const read = (extra: Record<string, unknown>) =>
    parseCurrentOrderQueue({
      items: [{ ...row(), batches: [{ ...batch, ...extra }] }],
      nextAfterOrderReference: null,
    }).items[0]?.batches[0];
  expect(read({ canCantMake: true })).toMatchObject({
    acceptedAutomaticallyAt: null,
    canCantMake: true,
    reachedKitchen: true,
  });
  expect(read({})).toMatchObject({ canCantMake: false });
  expect(() => read({ canCantMake: "yes" })).toThrow();
});

// WP-2423 M04: a paid round staff accepted that the kitchen has not received yet.
it("reads a paid round still on its way to the kitchen, and counts it for Home once a minute late", () => {
  const accepted = "2026-09-14T00:00:30.000Z";
  const view = parseCurrentOrderQueue(
    {
      items: [
        {
          ...row(),
          batches: [
            {
              ...row().batches[0],
              kitchenRelease: { state: "Sending", acceptedAt: accepted },
              automaticRefundLate: false,
            },
          ],
        },
      ],
      nextAfterOrderReference: null,
    },
    null,
  );
  expect(view.items[0]?.batches[0]?.kitchenRelease).toEqual({
    state: "Sending",
    acceptedAt: accepted,
  });
  expect(paidOrdersStuck(view, Date.parse(accepted) + 30_000)).toBe(0);
  // A minute after acceptance it should have arrived: Home asks for someone (no reload needed).
  expect(paidOrdersStuck(view, Date.parse(accepted) + 60_000)).toBe(1);
  // An older server sends neither: nothing is claimed.
  const older = parseCurrentOrderQueue({ items: [row()], nextAfterOrderReference: null }, null);
  expect(older.items[0]?.batches[0]?.kitchenRelease).toBeNull();
  expect(older.items[0]?.batches[0]?.automaticRefundLate).toBe(false);
  // Only an accepted round is on its way to the kitchen.
  expect(() =>
    parseCurrentOrderQueue(
      {
        items: [
          {
            ...row(),
            batches: [
              {
                ...row().batches[0],
                acceptanceStatus: "NotAccepted",
                kitchenRelease: { state: "Sending", acceptedAt: accepted },
              },
            ],
          },
        ],
        nextAfterOrderReference: null,
      },
      null,
    ),
  ).toThrow();
});

it("WP-2423 reads-under-burst: reads the Store's Orders change mark, and nothing else", async () => {
  const answer = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
  const fetcher = vi.fn<typeof fetch>(async () =>
    answer({ schemaVersion: 1, mark: "0123456789abcdef0123456789abcdef" }),
  );
  const client = createCurrentOrderQueueClient(fetcher);
  expect(await client.loadChanges(new AbortController().signal)).toBe(
    "0123456789abcdef0123456789abcdef",
  );
  expect(fetcher.mock.calls[0]?.[0]).toBe("/merchant/orders/changes");
  expect(fetcher.mock.calls[0]?.[1]).toMatchObject({ method: "GET", cache: "no-store" });
  // An answer that is not a mark (an order reference, another shape) is no answer.
  fetcher.mockResolvedValueOnce(answer({ schemaVersion: 1, mark: "ORD-1" }));
  await expect(client.loadChanges(new AbortController().signal)).rejects.toThrow();
  fetcher.mockResolvedValueOnce(answer({ error: "retry_later" }, 503));
  await expect(client.loadChanges(new AbortController().signal)).rejects.toMatchObject({
    code: "ServerProblem",
  });
});
it("batch 78 (b77 live, Test Merchant 2): a first page with seated tables beside 50 other earlier-day orders reads", async () => {
  // TM2's real first page (synthetic values, same shape and sizes): 5 tables still seated from an
  // earlier day and 46 open earlier-day pickups listed with the newest 50 of today. The b77 screen
  // refused more than 50 earlier-day Orders and showed "Orders unavailable" with nothing.
  const dates = {
    today_date: "2026-12-01",
    earlier_date: "2026-11-28",
    now: "2026-12-01T23:00:00.000Z",
  };
  const tm2 = busyStoreFirstPage({ seated: 5, earlierOthers: 46, today: 50, ...dates });
  const view = parseCurrentOrderQueue(JSON.parse(JSON.stringify(tm2)));
  expect(view.unreadable).toEqual([]);
  expect(view.items).toHaveLength(101);
  expect(view.nextAfterOrderReference).toBe(tm2.nextAfterOrderReference);
  // Each listed table and pickup keeps its own money: what a guest paid online, and a table's bill
  // with its tender (cash rounding and tips per tender).
  for (const row of [...tm2.earlierDayItems, ...tm2.items]) {
    const read = view.items.find((item) => item.orderReference === row.orderReference);
    expect(read?.paidOnline ?? null).toEqual(row.paidOnline ?? null);
    if (row.orderType === "DineIn") expect(read?.tableBill).toEqual(row.tableBill);
  }
  // Above every allowance: 50 seated tables and 50 other earlier-day orders beside the newest 50,
  // and the rest counted. It reads through the client's own fetch with its byte bound.
  const full = busyStoreFirstPage({
    seated: 50,
    earlierOthers: 50,
    today: 50,
    notListed: 70,
    ...dates,
  });
  const body = JSON.stringify(full);
  expect(body.length).toBeLessThan(orderQueueMaximumResponseBytes);
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
    new Response(body, {
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    }),
  );
  const loaded = await createCurrentOrderQueueClient(fetcher).load(
    null,
    new AbortController().signal,
  );
  expect(loaded.items).toHaveLength(150);
  expect(loaded.unreadable).toEqual([]);
  expect(loaded.earlierDayNotListedCount).toBe(70);
  // A later page holds no earlier-day Orders, and more than both allowances is still refused.
  const more = busyStoreFirstPage({ seated: 50, earlierOthers: 51, today: 50, ...dates });
  expect(() => parseCurrentOrderQueue(more)).toThrow(CurrentOrderQueueError);
  expect(() => parseCurrentOrderQueue(tm2, id(1))).toThrow(CurrentOrderQueueError);
});
it("batch 78: a first page of long tables at every allowance stays within the read's byte bound", () => {
  // TM2's real first page: 186 KB for 101 Orders, its longest table 5.3 KB with 7 rounds. At every
  // allowance (150 Orders) a busy evening of long tables (20 rounds each, as a hotpot table orders)
  // passes 1 MiB; the bound only stops a runaway body, never a real page.
  const page = busyStoreFirstPage({
    seated: 50,
    earlierOthers: 50,
    today: 50,
    today_date: "2026-12-01",
    earlier_date: "2026-11-28",
    now: "2026-12-01T23:00:00.000Z",
  });
  const long = (row: (typeof page.items)[number]) => ({
    ...row,
    batches: Array.from({ length: 20 }, (_, k) => ({
      ...row.batches[0],
      orderBatchReference:
        row.batches[0]?.orderBatchReference.slice(0, -2) + k.toString(16).padStart(2, "0"),
      sequence: k + 1,
    })),
  });
  const body = JSON.stringify({
    ...page,
    earlierDayItems: page.earlierDayItems.map(long),
    items: page.items.map(long),
  });
  expect(body.length).toBeGreaterThan(1_048_576);
  expect(body.length).toBeLessThan(orderQueueMaximumResponseBytes);
});
