import { expect, it } from "vitest";
import { filterCurrentOrderItems, ordersSummaryParts } from "./CurrentOrderQueuePage.js";
import { parseCurrentOrderQueue } from "./current-order-queue-client.js";
import { earlierDayStillOpen, stillOpenOnTheFloor } from "./orders-earlier-days.js";

/**
 * Batch 80 (polish backlog item 86; b78 live, DEMO Store 2 "12/1 · 32", TEST-only data): at a
 * pay-first Store a table seated before the business day began, its round paid online, accepted
 * and not served yet, was hidden in Orders > Today and left out of "… from earlier days". The
 * server lists it with the first page under its own day because its table is still seated; Orders
 * keeps it while it is.
 */
const id = (n: number) => "01909968-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const row = (n: number, businessDate: string, listedBusinessDate = businessDate) => ({
  orderReference: id(n),
  orderNumber: String(n),
  orderType: "DineIn",
  sourceChannel: "Qr",
  businessDate,
  listedBusinessDate,
  submittedAt: "2026-12-02T03:10:00.000Z",
  observedAt: "2026-12-02T15:00:00.000Z",
  initialBatchReference: id(n + 0x1000),
  batches: [
    {
      orderBatchReference: id(n + 0x1000),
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
  // Pay first: the round was paid online; the table is not checking out.
  tableBill: { totalMinor: "890", paid: { amountMinor: "890", method: "Online" } },
});
const today = "2026-12-02";
const filters = {
  orderNumber: "",
  type: "All",
  channel: "All",
  phase: "All",
  day: "Today" as const,
  today,
};

it("b80: a pay-first table still seated from an earlier day stays in Orders > Today and is counted", () => {
  const view = parseCurrentOrderQueue({
    earlierDayItems: [row(32, "2026-12-01")],
    items: [row(40, today)],
    nextAfterOrderReference: null,
    todayOrderCount: 1,
  });
  const seated = view.items.find((order) => order.orderNumber === "32");
  expect(seated?.seatedFromEarlierDay).toBe(true);
  expect(seated === undefined ? false : stillOpenOnTheFloor(seated)).toBe(true);
  expect(filterCurrentOrderItems(view.items, filters).map((order) => order.orderNumber)).toEqual([
    "40",
    "32",
  ]);
  expect(seated === undefined ? false : earlierDayStillOpen(seated, today)).toBe(true);
  expect(ordersSummaryParts(view, today, 0).join("")).toBe("1 order today · 1 from earlier days");
});

it("b80: the same paid order is still left to its day when the server does not name its table seated", () => {
  // On a page of its own day (its table closed), or listed with today's for another reason.
  const view = parseCurrentOrderQueue({
    earlierDayItems: [row(33, "2026-12-01", today)],
    items: [row(40, today), row(31, "2026-12-01")],
    nextAfterOrderReference: null,
  });
  for (const number of ["31", "33"]) {
    const order = view.items.find((entry) => entry.orderNumber === number);
    expect(order).not.toHaveProperty("seatedFromEarlierDay");
  }
  const closed = view.items.find((order) => order.orderNumber === "31");
  expect(closed === undefined ? true : stillOpenOnTheFloor(closed)).toBe(false);
  expect(filterCurrentOrderItems(view.items, filters).map((order) => order.orderNumber)).toEqual([
    "33",
    "40",
  ]);
});

it("b80: a seated table merged into another or written off is not kept for itself", () => {
  const view = parseCurrentOrderQueue({
    earlierDayItems: [
      {
        ...row(34, "2026-12-01"),
        tableBill: { totalMinor: "0", paid: null, mergedInto: { tableLabel: "A1", paid: true } },
      },
      {
        ...row(35, "2026-12-01"),
        tableBill: { totalMinor: "890", paid: null, writtenOffMinor: "890" },
      },
    ],
    items: [],
    nextAfterOrderReference: null,
  });
  expect(view.items.map((order) => stillOpenOnTheFloor(order))).toEqual([false, false]);
});
