import { afterEach, describe, expect, it } from "vitest";
import {
  filterCurrentOrderItems,
  ordersSummary,
  todayContinuesOnNextPage,
} from "./CurrentOrderQueuePage.js";
import { placeEarlierDayOrders } from "./current-order-queue-client.js";
import { setLanguageForTest } from "./i18n/i18n.js";

/**
 * Batch 69 (inventory 2026-11-30): a table seated on an earlier business day and still seated is
 * sent with the first page however many newer orders the Store has. It is listed under its own
 * day (after today's), and the Orders header counts it among the orders from earlier days.
 */
const id = (n: number) => "0190a64b-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const order = (n: number, overrides: Record<string, unknown> = {}) =>
  ({
    orderReference: id(n),
    orderNumber: String(n),
    orderType: "DineIn",
    sourceChannel: "Qr",
    counter: null,
    businessDate: "2026-11-30",
    listedBusinessDate: "2026-11-30",
    heldStock: null,
    earlierOpenPickup: false,
    awaitingPayment: false,
    acceptanceHold: null,
    batches: [],
    tableBill: null,
    currentPhase: "Fulfilled",
    ...overrides,
  }) as never;
const seated = (n: number, day = "2026-11-29") =>
  order(n, {
    businessDate: day,
    listedBusinessDate: day,
    tableBill: { totalMinor: "4820", paid: null },
  });

afterEach(() => setLanguageForTest("en"));

describe("b69: a table still seated from an earlier day", () => {
  it("is placed with its own day's orders, after today's, never first", () => {
    // Carried to today (a round today): first, as before.
    const carried = order(1, { businessDate: "2026-11-28", listedBusinessDate: "2026-11-30" });
    const page = [
      order(10),
      order(11),
      order(12, { businessDate: "2026-11-29", listedBusinessDate: "2026-11-29" }),
      order(13, { businessDate: "2026-11-28", listedBusinessDate: "2026-11-28" }),
    ];
    const placed = placeEarlierDayOrders(
      [carried, seated(20, "2026-11-28"), seated(21), seated(22)],
      page,
    ).map((item) => (item as { orderNumber: string }).orderNumber);
    expect(placed).toEqual(["1", "10", "11", "12", "21", "22", "13", "20"]);
    // A first page of today's orders only: the seated table follows them.
    expect(
      placeEarlierDayOrders([seated(21)], [order(10), order(11)]).map(
        (item) => (item as { orderNumber: string }).orderNumber,
      ),
    ).toEqual(["10", "11", "21"]);
  });

  it("shows under Today and is counted among the orders from earlier days", () => {
    const items = [order(10), order(11), seated(21)];
    expect(
      filterCurrentOrderItems(items, {
        orderNumber: "",
        type: "All",
        channel: "All",
        phase: "All",
        day: "Today",
        today: "2026-11-30",
      }),
    ).toHaveLength(3);
    const view = {
      items,
      nextAfterOrderReference: id(11),
      todayOrderCount: 74,
      unreadable: [],
    } as never;
    expect(ordersSummary(view, "2026-11-30", 0)).toBe("74 orders today · 1 from earlier days");
    setLanguageForTest("zh-Hans");
    expect(ordersSummary(view, "2026-11-30", 0)).toBe("今天 74 单 · 另有 1 单来自较早营业日");
    setLanguageForTest("en");
    // Closed (paid, not checking out) or merged: no longer on the floor, not counted.
    const closed = order(22, {
      businessDate: "2026-11-29",
      listedBusinessDate: "2026-11-29",
      tableBill: { totalMinor: "4820", paid: { amountMinor: "4820", method: "Cash" } },
    });
    expect(
      ordersSummary({ ...(view as object), items: [order(10), closed] } as never, "2026-11-30", 0),
    ).toBe("74 orders today");
  });

  it("leaves today's next page reachable when the seated table is the last row listed", () => {
    // Server page: today's orders 74..25 (newest first); the next page continues after 25.
    const page = Array.from({ length: 50 }, (_, i) => order(74 - i));
    const items = placeEarlierDayOrders([seated(3)], page);
    expect(items.map((item) => (item as { orderNumber: string }).orderNumber).at(-1)).toBe("3");
    const view = { items, nextAfterOrderReference: id(25) } as never;
    expect(todayContinuesOnNextPage(view, "2026-11-30")).toBe(true);
    // The server's page ends on yesterday: today's orders are all here.
    const ended = [
      ...page.slice(0, 49),
      order(25, { businessDate: "2026-11-29", listedBusinessDate: "2026-11-29" }),
    ];
    expect(
      todayContinuesOnNextPage(
        {
          items: placeEarlierDayOrders([seated(3)], ended),
          nextAfterOrderReference: id(25),
        } as never,
        "2026-11-30",
      ),
    ).toBe(false);
    // No next page, or no business day known: nothing more to reach.
    expect(
      todayContinuesOnNextPage({ items, nextAfterOrderReference: null } as never, "2026-11-30"),
    ).toBe(false);
    expect(todayContinuesOnNextPage(view, null)).toBe(false);
  });
});
