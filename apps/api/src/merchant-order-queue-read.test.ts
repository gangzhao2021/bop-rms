import { beforeEach, expect, it, vi } from "vitest";
import { createMerchantOrderQueueRead } from "./merchant-order-queue-read.js";
const mocks = vi.hoisted(() => ({
  cancelled: vi.fn(),
  progress: vi.fn(),
  list: vi.fn(),
  carried: vi.fn(),
  count: vi.fn(),
  holding: vi.fn(),
  earlierOpen: vi.fn(),
  earlierPaidWaiting: vi.fn(),
  seated: vi.fn(),
  state: vi.fn(),
  cancelledState: vi.fn(),
  fence: vi.fn(),
  remakes: vi.fn(async (): Promise<unknown[]> => []),
}));
const id = (n: number) => `0190ee39-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
vi.mock("./dining-order-delivery-progress.js", async (original) => ({
  ...(await original<typeof import("./dining-order-delivery-progress.js")>()),
  createDiningOrderDeliveryProgress: () => ({ load: mocks.progress }),
}));
vi.mock("@rms/kitchen", async (original) => ({
  ...(await original<object>()),
  listOpenKitchenReworkItems: mocks.remakes,
}));
vi.mock("./merchant-stock-holding-orders.js", () => ({
  readEarlierOrdersHoldingStock: mocks.holding,
  readEarlierOpenPickupOrders: mocks.earlierOpen,
  readEarlierOrdersAwaitingPaidAcceptance: mocks.earlierPaidWaiting,
  readEarlierOrdersAtSeatedTables: mocks.seated,
}));
vi.mock("@rms/ordering", () => ({
  parseOrderingInstant: (value: string) => value,
  acquireOrderDispositionFence: mocks.fence,
  createPostgresMerchantOrderIndex: () => ({ list: mocks.list }),
  listStoreOrdersWithRoundsSince: mocks.carried,
  countStoreOrdersOfBusinessDate: mocks.count,
  readOrderCreationQuoteVersion: async () => 2,
  createPostgresOrderAcceptanceReader: () => ({ loadByBatch: async () => null }),
  createPostgresOrderExecutionReader: vi.fn(),
  createPostgresDiningOrderItemStateReader: (options: { includeCancelled?: boolean }) => ({
    load: options.includeCancelled === true ? mocks.cancelledState : mocks.state,
  }),
  createPostgresDiningOrderPreparationSource: () => ({ resolveCancelled: mocks.cancelled }),
  createPostgresOrderCreationQueryStore: () => ({
    withCurrentSubmission: async (ref: string, work: (...args: unknown[]) => unknown) =>
      work(
        {},
        {
          order: {
            // WP-2423 D4 tests: submission 1000+n belongs to Order n.
            orderReference: ref === id(6) ? id(4) : id(parseInt(ref.slice(-12), 16) - 1000),
            orderType: "DineIn",
            diningSessionReference: id(7),
            batches: [{ orderBatchReference: id(5) }],
          },
          guestSessionReference: id(8),
        },
      ),
  }),
}));
const indexItem = (n: number, businessDate = "2026-09-22") => ({
  orderReference: id(n),
  orderType: "DineIn",
  businessDate,
  initialBatchReference: id(5),
  initialSubmissionReference: n === 4 ? id(6) : id(1000 + n),
});
beforeEach(() => {
  mocks.cancelled.mockReset();
  mocks.progress.mockReset();
  mocks.carried.mockReset();
  mocks.count.mockReset();
  mocks.holding.mockReset();
  mocks.holding.mockResolvedValue([]);
  mocks.earlierOpen.mockReset();
  mocks.earlierOpen.mockResolvedValue([]);
  mocks.earlierPaidWaiting.mockReset();
  mocks.earlierPaidWaiting.mockResolvedValue([]);
  mocks.seated.mockReset();
  mocks.seated.mockResolvedValue([]);
  mocks.state.mockReset();
  mocks.state.mockResolvedValue(null);
  mocks.cancelledState.mockReset();
  mocks.cancelledState.mockResolvedValue(null);
  mocks.fence.mockReset();
  mocks.fence.mockResolvedValue(undefined);
  mocks.list.mockReset();
  mocks.list.mockResolvedValue({ items: [indexItem(4)], nextAfterOrderReference: null });
});
const scope = {
  tenantReference: id(1),
  brandReference: id(2),
  storeReference: id(3),
  sessionReference: id(9),
};
function read(authorize: () => Promise<typeof scope | null> = async () => scope) {
  return createMerchantOrderQueueRead({
    transactions: { run: async (work) => work({ query: async () => ({ rows: [], rowCount: 0 }) }) },
    authorize,
    quoteVersion: 1,
    now: () => "2026-09-22T00:00:00.000Z",
  })({ sessionCookie: "synthetic", afterOrderReference: null, limit: 50 });
}
it("shows owning cancelled phase/version without creating an actionable batch or querying serving", async () => {
  mocks.cancelled.mockResolvedValue({ phase: "Cancelled", orderVersion: 2 });
  const result = await read();
  expect(result.items[0]).toMatchObject({
    currentPhase: "Cancelled",
    currentVersion: 2,
    batches: [],
  });
  expect(mocks.progress).not.toHaveBeenCalled();
  expect(mocks.cancelled).toHaveBeenCalledWith(
    expect.objectContaining({
      brandReference: id(2),
      storeReference: id(3),
      orderReference: id(4),
      diningSessionReference: id(7),
    }),
  );
});
it("keeps unsupported missing state unresolved", async () => {
  mocks.cancelled.mockResolvedValue(null);
  expect((await read()).items[0]).toMatchObject({
    currentPhase: null,
    currentVersion: null,
    batches: [],
  });
});
it("does not conceal conflicting cancellation history", async () => {
  mocks.cancelled.mockRejectedValue(new Error("ORDER_TERMINATION_CONFLICT"));
  await expect(read()).rejects.toThrow("ORDER_TERMINATION_CONFLICT");
});

it("WP-2423: shares one confirmation across the readers and rechecks fully at the end", async () => {
  mocks.cancelled.mockResolvedValue({ phase: "Cancelled", orderVersion: 2 });
  const authorize = vi.fn(async () => scope);
  await read(authorize);
  // Admission and the final recheck (the mocked readers here do not call it; real readers share one).
  expect(authorize).toHaveBeenCalledTimes(2);
  let calls = 0;
  await expect(read(async () => (++calls === 2 ? null : scope))).rejects.toThrow();
});

it("WP-2423 D4: lists an older table's Order with a round today first, under today, and only once", async () => {
  mocks.cancelled.mockResolvedValue({ phase: "Cancelled", orderVersion: 2 });
  // Page: today's Order 12 and the Oct 11 table Order 4, which had a round today.
  mocks.list.mockImplementation(
    async (input: { onlyOrderReference?: string; excludeOrderReferences?: string[] }) =>
      input.onlyOrderReference === id(4)
        ? { items: [indexItem(4, "2026-10-11")], nextAfterOrderReference: null }
        : {
            items: [indexItem(12, "2026-10-15"), indexItem(4, "2026-10-11")].filter(
              (item) => !(input.excludeOrderReferences ?? []).includes(item.orderReference),
            ),
            nextAfterOrderReference: null,
          },
  );
  mocks.carried.mockResolvedValue([
    { orderReference: id(4), latestRoundAt: "2026-10-15T18:00:00.000Z" },
  ]);
  const today = vi.fn(async () => ({
    businessDate: "2026-10-15",
    startsAt: "2026-10-15T08:00:00.000Z",
  }));
  const run = (afterOrderReference: string | null) =>
    createMerchantOrderQueueRead({
      transactions: {
        run: async (work) => work({ query: async () => ({ rows: [], rowCount: 0 }) }),
      },
      authorize: async () => scope,
      quoteVersion: 1,
      now: () => "2026-10-15T19:00:00.000Z",
      today,
    })({ sessionCookie: "synthetic", afterOrderReference, limit: 50 });
  const first = await run(null);
  expect(
    first.items.map((item) => [
      item.orderReference,
      item.businessDate,
      item.listedBusinessDate,
      item.earlierDay,
    ]),
  ).toEqual([
    [id(4), "2026-10-11", "2026-10-15", true],
    [id(12), "2026-10-15", "2026-10-15", false],
  ]);
  // The page leaves the earlier-day Order out in its own read, so the page keeps its full size.
  expect(mocks.list.mock.calls[0]?.[0]).toMatchObject({ excludeOrderReferences: [id(4)] });
  expect(mocks.carried.mock.calls[0]?.[2]).toEqual({
    since: "2026-10-15T08:00:00.000Z",
    businessDate: "2026-10-15",
    limit: 100,
  });
  // A later page leaves it out: it is already listed with today's orders.
  const later = await run(id(20));
  expect(later.items.map((item) => item.orderReference)).toEqual([id(12)]);
});

it("WP-2423 D4: an unreadable business day never blanks the Orders page", async () => {
  mocks.cancelled.mockResolvedValue({ phase: "Cancelled", orderVersion: 2 });
  const queries: string[] = [];
  const result = await createMerchantOrderQueueRead({
    transactions: {
      run: async (work) =>
        work({
          query: async (sql: string) => {
            queries.push(sql);
            return { rows: [], rowCount: 0 };
          },
        }),
    },
    authorize: async () => scope,
    quoteVersion: 1,
    now: () => "2026-10-15T19:00:00.000Z",
    today: async () => {
      throw new Error("STORE_BUSINESS_DATE_UNAVAILABLE");
    },
  })({ sessionCookie: "synthetic", afterOrderReference: null, limit: 50 });
  expect(result.items.map((item) => [item.orderReference, item.listedBusinessDate])).toEqual([
    [id(4), "2026-09-22"],
  ]);
  expect(mocks.carried).not.toHaveBeenCalled();
  expect(queries).toContain("ROLLBACK TO SAVEPOINT merchant_round_business_date");
});

it("WP-2423 (2026-10-16 v15): a full page with earlier-day Orders holding stock keeps exactly the page size", async () => {
  mocks.cancelled.mockResolvedValue({ phase: "Cancelled", orderVersion: 2 });
  // 80 Orders of the Store (ids 100..179, newest highest); the 18 oldest still hold stock.
  const all = Array.from({ length: 80 }, (_, i) => indexItem(179 - i, "2026-10-15"));
  const held = Array.from({ length: 18 }, (_, i) => id(100 + i));
  mocks.holding.mockResolvedValue(
    held.map((orderReference, i) => ({
      orderReference,
      orderBatchReference: id(5),
      heldSince: `2026-09-20T0${i % 10}:00:00.000Z`,
      state: "Ended",
      productionStarted: false,
    })),
  );
  mocks.carried.mockResolvedValue([]);
  mocks.list.mockImplementation(
    async (input: {
      afterOrderReference: string | null;
      limit: number;
      onlyOrderReference?: string;
      excludeOrderReferences?: string[];
    }) => {
      if (input.onlyOrderReference !== undefined)
        return {
          items: [indexItem(parseInt(input.onlyOrderReference.slice(-12), 16), "2026-09-20")],
          nextAfterOrderReference: null,
        };
      const rest = all.filter(
        (item) =>
          !(input.excludeOrderReferences ?? []).includes(item.orderReference) &&
          (input.afterOrderReference === null || item.orderReference < input.afterOrderReference),
      );
      const page = rest.slice(0, input.limit);
      return {
        items: page,
        nextAfterOrderReference:
          rest.length > input.limit ? (page[page.length - 1]?.orderReference ?? null) : null,
      };
    },
  );
  const run = (afterOrderReference: string | null) =>
    createMerchantOrderQueueRead({
      transactions: {
        run: async (work) => work({ query: async () => ({ rows: [], rowCount: 0 }) }),
      },
      authorize: async () => scope,
      quoteVersion: 1,
      now: () => "2026-10-16T06:00:00.000Z",
      today: async () => ({ businessDate: "2026-10-15", startsAt: "2026-10-15T08:00:00.000Z" }),
    })({ sessionCookie: "synthetic", afterOrderReference, limit: 50 });
  const first = await run(null);
  const earlier = first.items.filter((item) => item.earlierDay);
  const page = first.items.filter((item) => !item.earlierDay);
  expect(earlier.map((item) => item.orderReference)).toEqual(held);
  expect(earlier.every((item) => item.heldStock?.state === "Ended")).toBe(true);
  expect(page).toHaveLength(50);
  expect(page.some((item) => held.includes(item.orderReference))).toBe(false);
  expect(first.nextAfterOrderReference).toBe(page[49]?.orderReference);
  // The next page continues after the page's last Order and lists no earlier-day Order again.
  const second = await run(first.nextAfterOrderReference);
  expect(second.items.some((item) => item.earlierDay)).toBe(false);
  expect(second.items.some((item) => held.includes(item.orderReference))).toBe(false);
  expect(second.items).toHaveLength(12);
  expect(second.nextAfterOrderReference).toBeNull();
  expect(new Set([...first.items, ...second.items].map((item) => item.orderReference)).size).toBe(
    80,
  );
});

it("WP-2423 (2026-11-03): an accepted pickup of an earlier day is listed with today's without holding stock", async () => {
  mocks.cancelled.mockResolvedValue({ phase: "Cancelled", orderVersion: 2 });
  mocks.carried.mockResolvedValue([]);
  mocks.earlierOpen.mockResolvedValue([id(100)]);
  mocks.list.mockImplementation(
    async (input: { onlyOrderReference?: string; excludeOrderReferences?: string[] }) =>
      input.onlyOrderReference !== undefined
        ? { items: [indexItem(100, "2026-10-14")], nextAfterOrderReference: null }
        : {
            items: [indexItem(101, "2026-10-15")].filter(
              (item) => !(input.excludeOrderReferences ?? []).includes(item.orderReference),
            ),
            nextAfterOrderReference: null,
          },
  );
  const run = createMerchantOrderQueueRead({
    transactions: {
      run: async (work) => work({ query: async () => ({ rows: [], rowCount: 0 }) }),
    },
    authorize: async () => scope,
    quoteVersion: 1,
    now: () => "2026-10-16T06:00:00.000Z",
    today: async () => ({ businessDate: "2026-10-15", startsAt: "2026-10-15T08:00:00.000Z" }),
  });
  const view = await run({ sessionCookie: "synthetic", afterOrderReference: null, limit: 50 });
  const [earlier, todays] = view.items;
  expect(earlier).toMatchObject({
    orderReference: id(100),
    earlierDay: true,
    earlierOpenPickup: true,
    businessDate: "2026-10-14",
    listedBusinessDate: "2026-10-15",
    heldStock: null,
  });
  expect(todays).toMatchObject({ orderReference: id(101), earlierOpenPickup: false });
  // An unreadable answer never blanks the Orders page.
  mocks.earlierOpen.mockRejectedValue(new Error("unavailable"));
  const without = await run({ sessionCookie: "synthetic", afterOrderReference: null, limit: 50 });
  expect(without.items.map((item) => item.orderReference)).toEqual([id(101)]);
});

it("v15 batch 7: an earlier day's Order with a paid round never accepted is listed with today's", async () => {
  mocks.cancelled.mockResolvedValue({ phase: "Cancelled", orderVersion: 2 });
  mocks.carried.mockResolvedValue([]);
  mocks.earlierPaidWaiting.mockResolvedValue([id(110)]);
  mocks.list.mockImplementation(
    async (input: { onlyOrderReference?: string; excludeOrderReferences?: string[] }) =>
      input.onlyOrderReference !== undefined
        ? { items: [indexItem(110, "2026-10-09")], nextAfterOrderReference: null }
        : {
            items: [indexItem(111, "2026-10-15")].filter(
              (item) => !(input.excludeOrderReferences ?? []).includes(item.orderReference),
            ),
            nextAfterOrderReference: null,
          },
  );
  const run = createMerchantOrderQueueRead({
    transactions: {
      run: async (work) => work({ query: async () => ({ rows: [], rowCount: 0 }) }),
    },
    authorize: async () => scope,
    quoteVersion: 1,
    now: () => "2026-10-16T06:00:00.000Z",
    today: async () => ({ businessDate: "2026-10-15", startsAt: "2026-10-15T08:00:00.000Z" }),
  });
  const view = await run({ sessionCookie: "synthetic", afterOrderReference: null, limit: 50 });
  // Batch 76: read up to 500 (listed up to 50), so those the first page can't list are counted.
  expect(mocks.earlierPaidWaiting).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ storeReference: id(3) }),
    expect.objectContaining({ businessDate: "2026-10-15" }),
    500,
  );
  expect(view.items.map((item) => [item.orderReference, item.earlierDay])).toEqual([
    [id(110), true],
    [id(111), false],
  ]);
  // A later page does not list it again.
  const later = await run({ sessionCookie: "synthetic", afterOrderReference: id(111), limit: 50 });
  expect(later.items.some((item) => item.orderReference === id(110))).toBe(false);
  // An unreadable answer never blanks the Orders page.
  mocks.earlierPaidWaiting.mockRejectedValue(new Error("unavailable"));
  const without = await run({ sessionCookie: "synthetic", afterOrderReference: null, limit: 50 });
  expect(without.items.map((item) => item.orderReference)).toEqual([id(111)]);
});

it("batch 69: a table still seated from an earlier day is on the first page behind 50 newer orders, under its own day", async () => {
  mocks.cancelled.mockResolvedValue({ phase: "Cancelled", orderVersion: 2 });
  mocks.carried.mockResolvedValue([]);
  // The 11/29 table 120 is still seated and sent nothing today; the Store has 60 newer orders.
  mocks.seated.mockResolvedValue([id(120)]);
  const newer = Array.from({ length: 60 }, (_, n) => indexItem(300 - n, "2026-11-30"));
  mocks.list.mockImplementation(
    async (input: {
      onlyOrderReference?: string;
      excludeOrderReferences?: string[];
      afterOrderReference: string | null;
    }) => {
      if (input.onlyOrderReference !== undefined)
        return {
          items: [indexItem(120, "2026-11-29")].filter(
            (item) => item.orderReference === input.onlyOrderReference,
          ),
          nextAfterOrderReference: null,
        };
      const rest = [...newer, indexItem(120, "2026-11-29")].filter(
        (item) =>
          !(input.excludeOrderReferences ?? []).includes(item.orderReference) &&
          (input.afterOrderReference === null || item.orderReference < input.afterOrderReference),
      );
      const page = rest.slice(0, 50);
      return {
        items: page,
        nextAfterOrderReference: rest.length > 50 ? (page.at(-1)?.orderReference ?? null) : null,
      };
    },
  );
  const run = createMerchantOrderQueueRead({
    transactions: {
      run: async (work) => work({ query: async () => ({ rows: [], rowCount: 0 }) }),
    },
    authorize: async () => scope,
    quoteVersion: 1,
    now: () => "2026-11-30T23:00:00.000Z",
    today: async () => ({ businessDate: "2026-11-30", startsAt: "2026-11-30T09:00:00.000Z" }),
  });
  const first = await run({ sessionCookie: "synthetic", afterOrderReference: null, limit: 50 });
  expect(mocks.seated).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ tenantReference: id(1), storeReference: id(3) }),
    expect.objectContaining({ businessDate: "2026-11-30", startsAt: "2026-11-30T09:00:00.000Z" }),
    50,
  );
  const table = first.items.find((item) => item.orderReference === id(120));
  // Listed apart from the page, keeping its own day (not moved under today).
  expect(table).toMatchObject({
    earlierDay: true,
    businessDate: "2026-11-29",
    listedBusinessDate: "2026-11-29",
  });
  // The page still holds exactly 50 newer orders and the next page follows them.
  expect(first.items.filter((item) => !item.earlierDay)).toHaveLength(50);
  expect(first.nextAfterOrderReference).toBe(id(251));
  // A later page does not list it again.
  const later = await run({
    sessionCookie: "synthetic",
    afterOrderReference: first.nextAfterOrderReference,
    limit: 50,
  });
  expect(later.items.some((item) => item.orderReference === id(120))).toBe(false);
  // An unreadable answer never blanks the Orders page.
  mocks.seated.mockRejectedValue(new Error("unavailable"));
  const without = await run({ sessionCookie: "synthetic", afterOrderReference: null, limit: 50 });
  expect(without.items).toHaveLength(50);
  // A seated table that also has a paid round waiting is listed under today, as before.
  mocks.seated.mockResolvedValue([id(120)]);
  mocks.earlierPaidWaiting.mockResolvedValue([id(120)]);
  const both = await run({ sessionCookie: "synthetic", afterOrderReference: null, limit: 50 });
  expect(both.items.find((item) => item.orderReference === id(120))?.listedBusinessDate).toBe(
    "2026-11-30",
  );
});

it("batch 76: still-seated tables have their own allowance and the earlier days' unfinished orders not listed are counted", async () => {
  mocks.cancelled.mockResolvedValue({ phase: "Cancelled", orderVersion: 2 });
  mocks.carried.mockResolvedValue([]);
  // TM2 (b69 live): 1 paid round waiting, 5 still-seated tables of earlier days and 65 open
  // earlier pickups; 60 newer orders today.
  mocks.earlierPaidWaiting.mockResolvedValue([id(500)]);
  const seated = [601, 602, 603, 604, 605].map(id);
  mocks.seated.mockResolvedValue(seated);
  const pickups = Array.from({ length: 65 }, (_, n) => id(700 + n));
  mocks.earlierOpen.mockResolvedValue(pickups);
  const newer = Array.from({ length: 60 }, (_, n) => indexItem(300 - n, "2026-11-30"));
  const earlierOf = (reference: string) =>
    indexItem(parseInt(reference.slice(-12), 16), "2026-11-12");
  mocks.list.mockImplementation(
    async (input: {
      onlyOrderReference?: string;
      excludeOrderReferences?: string[];
      afterOrderReference: string | null;
    }) => {
      if (input.onlyOrderReference !== undefined)
        return { items: [earlierOf(input.onlyOrderReference)], nextAfterOrderReference: null };
      const rest = newer.filter(
        (item) =>
          !(input.excludeOrderReferences ?? []).includes(item.orderReference) &&
          (input.afterOrderReference === null || item.orderReference < input.afterOrderReference),
      );
      const page = rest.slice(0, 50);
      return {
        items: page,
        nextAfterOrderReference: rest.length > 50 ? (page.at(-1)?.orderReference ?? null) : null,
      };
    },
  );
  const run = createMerchantOrderQueueRead({
    transactions: {
      run: async (work) => work({ query: async () => ({ rows: [], rowCount: 0 }) }),
    },
    authorize: async () => scope,
    quoteVersion: 1,
    now: () => "2026-11-30T23:00:00.000Z",
    today: async () => ({ businessDate: "2026-11-30", startsAt: "2026-11-30T09:00:00.000Z" }),
  });
  const first = await run({ sessionCookie: "synthetic", afterOrderReference: null, limit: 50 });
  // The earlier days' unfinished orders are read up to 500, so they can be counted.
  expect(mocks.earlierOpen).toHaveBeenCalledWith(
    expect.anything(),
    expect.anything(),
    expect.anything(),
    500,
  );
  const earlier = first.items.filter((item) => item.earlierDay).map((item) => item.orderReference);
  // Every seated table is listed, beside 50 others: the paid round waiting and 49 pickups.
  for (const table of seated) expect(earlier).toContain(table);
  expect(earlier).toContain(id(500));
  expect(earlier.filter((reference) => pickups.includes(reference))).toHaveLength(49);
  expect(earlier).toHaveLength(55);
  expect(first.items.filter((item) => !item.earlierDay)).toHaveLength(50);
  // The 16 open pickups the first page could not list are counted, not hidden.
  expect(first.earlierDayNotListedCount).toBe(16);
  // A later page never repeats the count, and nothing left over is not counted.
  const later = await run({
    sessionCookie: "synthetic",
    afterOrderReference: first.nextAfterOrderReference,
    limit: 50,
  });
  expect(Object.hasOwn(later, "earlierDayNotListedCount")).toBe(false);
  mocks.earlierOpen.mockResolvedValue(pickups.slice(0, 10));
  const fits = await run({ sessionCookie: "synthetic", afterOrderReference: null, limit: 50 });
  expect(Object.hasOwn(fits, "earlierDayNotListedCount")).toBe(false);
  expect(fits.items.filter((item) => item.earlierDay)).toHaveLength(16);
  // A seated table behind 50 other earlier-day orders is still listed (b67 #22).
  mocks.earlierOpen.mockResolvedValue(pickups);
  mocks.earlierPaidWaiting.mockResolvedValue(Array.from({ length: 50 }, (_, n) => id(800 + n)));
  const busy = await run({ sessionCookie: "synthetic", afterOrderReference: null, limit: 50 });
  const listed = busy.items.filter((item) => item.earlierDay).map((item) => item.orderReference);
  for (const table of seated) expect(listed).toContain(table);
  expect(busy.items.find((item) => item.orderReference === seated[0])).toMatchObject({
    businessDate: "2026-11-12",
    listedBusinessDate: "2026-11-12",
  });
  expect(busy.earlierDayNotListedCount).toBe(65);
});

it("batch 76: at a quiet Store the page itself holds the earlier pickups not listed apart; they are not counted again", async () => {
  mocks.cancelled.mockResolvedValue({ phase: "Cancelled", orderVersion: 2 });
  mocks.carried.mockResolvedValue([]);
  const pickups = Array.from({ length: 60 }, (_, n) => id(700 + n));
  mocks.earlierOpen.mockResolvedValue(pickups);
  const all = [
    ...Array.from({ length: 5 }, (_, n) => indexItem(300 - n, "2026-11-30")),
    ...pickups.map((reference) => indexItem(parseInt(reference.slice(-12), 16), "2026-11-12")),
  ];
  mocks.list.mockImplementation(
    async (input: { onlyOrderReference?: string; excludeOrderReferences?: string[] }) => {
      if (input.onlyOrderReference !== undefined)
        return {
          items: all.filter((item) => item.orderReference === input.onlyOrderReference),
          nextAfterOrderReference: null,
        };
      const rest = all.filter(
        (item) => !(input.excludeOrderReferences ?? []).includes(item.orderReference),
      );
      return { items: rest.slice(0, 50), nextAfterOrderReference: null };
    },
  );
  const view = await createMerchantOrderQueueRead({
    transactions: {
      run: async (work) => work({ query: async () => ({ rows: [], rowCount: 0 }) }),
    },
    authorize: async () => scope,
    quoteVersion: 1,
    now: () => "2026-11-30T23:00:00.000Z",
    today: async () => ({ businessDate: "2026-11-30", startsAt: "2026-11-30T09:00:00.000Z" }),
  })({ sessionCookie: "synthetic", afterOrderReference: null, limit: 50 });
  // 50 listed apart, the other 10 on the page itself (and marked as open earlier pickups).
  expect(view.items.filter((item) => item.earlierDay)).toHaveLength(50);
  const onPage = view.items.filter((item) => !item.earlierDay && item.earlierOpenPickup);
  expect(onPage).toHaveLength(10);
  expect(Object.hasOwn(view, "earlierDayNotListedCount")).toBe(false);
});

it("v15 batch-5: a table whose every round was cancelled unpaid still lists its rounds, each Cancelled", async () => {
  mocks.cancelled.mockResolvedValue({ phase: "Cancelled", orderVersion: 4 });
  mocks.cancelledState.mockResolvedValue({
    orderVersion: 4,
    batches: [
      { orderBatchReference: id(5), sequence: 1, submittedAt: "2026-11-11T07:00:00.000Z" },
      { orderBatchReference: id(11), sequence: 2, submittedAt: "2026-11-11T07:05:00.000Z" },
    ],
  });
  const result = await read();
  expect(result.items[0]).toMatchObject({ currentPhase: "Cancelled", currentVersion: 4 });
  expect(result.items[0]?.batches).toEqual([
    {
      orderBatchReference: id(5),
      sequence: 1,
      submittedAt: "2026-11-11T07:00:00.000Z",
      acceptanceStatus: "Cancelled",
    },
    {
      orderBatchReference: id(11),
      sequence: 2,
      submittedAt: "2026-11-11T07:05:00.000Z",
      acceptanceStatus: "Cancelled",
    },
  ]);
  // An Order with no cancellation history is never read again as cancelled.
  mocks.cancelled.mockResolvedValue(null);
  mocks.cancelledState.mockClear();
  expect((await read()).items[0]?.batches).toEqual([]);
  expect(mocks.cancelledState).not.toHaveBeenCalled();
});

it("WP-2423: counts a table's items ready to serve in any round, as the Tables close dialog does", async () => {
  mocks.state.mockResolvedValue({
    orderVersion: 3,
    batches: [
      { orderBatchReference: id(5), sequence: 1, acceptance: null, cancellation: null },
      { orderBatchReference: id(11), sequence: 2, acceptance: {}, cancellation: null },
    ],
  });
  // Round 1 still waits for its online payment, so the Order is not "Ready" as a whole.
  mocks.progress.mockResolvedValue({
    orderVersion: 3,
    phase: "Submitted",
    items: [
      { phase: "Submitted", remainingQuantity: 2 },
      { phase: "Ready", remainingQuantity: 1 },
      { phase: "Ready", remainingQuantity: 0 },
    ],
  });
  const result = await read();
  expect(result.items[0]).toMatchObject({ currentPhase: "Submitted", readyToServeItemCount: 1 });
});

it("WP-2423 (2026-10-18): a dish the kitchen is remaking is not ready to serve, as on the serving page", async () => {
  mocks.state.mockResolvedValue({
    orderVersion: 3,
    batches: [{ orderBatchReference: id(5), sequence: 1, acceptance: {}, cancellation: null }],
  });
  mocks.progress.mockResolvedValue({
    orderVersion: 3,
    phase: "Ready",
    items: [
      { orderItemReference: id(20), phase: "Ready", orderedQuantity: 2, remainingQuantity: 2 },
      { orderItemReference: id(21), phase: "Ready", orderedQuantity: 1, remainingQuantity: 1 },
      { orderItemReference: id(22), phase: "Cancelled", orderedQuantity: 1, remainingQuantity: 0 },
    ],
  });
  mocks.remakes.mockResolvedValueOnce([
    { orderReference: id(4), orderItemReference: id(20), openQuantity: 1 },
    { orderReference: id(4), orderItemReference: id(22), openQuantity: 1 },
  ]);
  const result = await read();
  expect(mocks.remakes).toHaveBeenCalledWith(
    expect.anything(),
    { brandReference: id(2), storeReference: id(3) },
    [id(4)],
  );
  expect(result.items[0]).toMatchObject({
    currentPhase: "Ready",
    readyToServeItemCount: 2,
    remakingItemCount: 1,
  });
  // An unreadable remake list never blanks the Orders page: the delivery count stands.
  mocks.remakes.mockRejectedValueOnce(new Error("unavailable"));
  expect((await read()).items[0]).toMatchObject({
    readyToServeItemCount: 3,
    remakingItemCount: 0,
  });
});

it("WP-2423 (v15 2026-10-18, 40P01): fences every listed Order in ascending reference before reading any, keeping the list newest first", async () => {
  const events: string[] = [];
  mocks.fence.mockImplementation(async (_tx: unknown, input: { orderReference: string }) => {
    events.push("fence " + input.orderReference);
  });
  mocks.state.mockImplementation(async (input: { orderReference: string }) => {
    events.push("read " + input.orderReference);
    return null;
  });
  // Newest first, as the Orders list reads them (the pickup queue reads the same Orders oldest
  // first): fenced in list order, the two reads waited on each other's fence.
  mocks.list.mockResolvedValue({
    items: [indexItem(12), indexItem(10), indexItem(11)],
    nextAfterOrderReference: null,
  });
  const result = await read();
  expect(result.items.map((item) => item.orderReference)).toEqual([id(12), id(10), id(11)]);
  expect(events).toEqual([
    "fence " + id(10),
    "fence " + id(11),
    "fence " + id(12),
    "read " + id(12),
    "read " + id(10),
    "read " + id(11),
  ]);
  expect(mocks.fence).toHaveBeenCalledWith(expect.anything(), {
    brandReference: scope.brandReference,
    storeReference: scope.storeReference,
    orderReference: id(10),
  });
});

it("batch 56 (v15 batch 55 live): says how many Orders the Store has today, not how many the page holds", async () => {
  mocks.cancelled.mockResolvedValue({ phase: "Cancelled", orderVersion: 2 });
  mocks.list.mockResolvedValue({
    items: [indexItem(12, "2026-11-23")],
    nextAfterOrderReference: id(12),
  });
  mocks.carried.mockResolvedValue([]);
  mocks.count.mockResolvedValue(74);
  const run = (afterOrderReference: string | null, onlyOrderReference?: string) =>
    createMerchantOrderQueueRead({
      transactions: {
        run: async (work) => work({ query: async () => ({ rows: [], rowCount: 0 }) }),
      },
      authorize: async () => scope,
      quoteVersion: 1,
      now: () => "2026-11-23T19:00:00.000Z",
      today: async () => ({ businessDate: "2026-11-23", startsAt: "2026-11-23T09:00:00.000Z" }),
    })({
      sessionCookie: "synthetic",
      afterOrderReference,
      limit: 50,
      ...(onlyOrderReference === undefined ? {} : { onlyOrderReference }),
    });
  const first = await run(null);
  expect(first.todayOrderCount).toBe(74);
  expect(mocks.count.mock.calls[0]?.[1]).toEqual({
    brandReference: scope.brandReference,
    storeReference: scope.storeReference,
  });
  expect(mocks.count.mock.calls[0]?.[2]).toEqual({ businessDate: "2026-11-23" });
  // Next page: the same day's count.
  expect((await run(id(20))).todayOrderCount).toBe(74);
  // One order's page asks nothing about the day.
  mocks.count.mockClear();
  expect((await run(null, id(12))).todayOrderCount).toBeUndefined();
  expect(mocks.count).not.toHaveBeenCalled();
});

it("batch 56: an unreadable day count never blanks the Orders page", async () => {
  mocks.cancelled.mockResolvedValue({ phase: "Cancelled", orderVersion: 2 });
  mocks.carried.mockResolvedValue([]);
  mocks.count.mockRejectedValue(new Error("MERCHANT_ORDER_INDEX_UNAVAILABLE"));
  const result = await createMerchantOrderQueueRead({
    transactions: {
      run: async (work) => work({ query: async () => ({ rows: [], rowCount: 0 }) }),
    },
    authorize: async () => scope,
    quoteVersion: 1,
    now: () => "2026-11-23T19:00:00.000Z",
    today: async () => ({ businessDate: "2026-11-23", startsAt: "2026-11-23T09:00:00.000Z" }),
  })({ sessionCookie: "synthetic", afterOrderReference: null, limit: 50 });
  expect(result.items).toHaveLength(1);
  expect(result.todayOrderCount).toBeUndefined();
  expect(Object.hasOwn(result, "todayOrderCount")).toBe(false);
});
