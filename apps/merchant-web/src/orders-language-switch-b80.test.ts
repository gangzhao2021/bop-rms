import { expect, it } from "vitest";
import { keptOpenedOrders } from "./CurrentOrderQueuePage.js";

/**
 * Batch 80 (polish backlog item 82; b78 live): the language switch's reload kept nothing of the
 * Orders side panel. What the page wrote before the reload opens that order again; anything else
 * read back (a stale or altered tab store) opens nothing.
 */
it("b80: reads back the order that was open, and nothing else", () => {
  const order = "0190b180-0000-7000-8000-00000000000b";
  expect([...keptOpenedOrders([order])]).toEqual([order]);
  for (const other of [null, undefined, order, [], [order, order], ["ORD-12"], [12], { order }])
    expect(keptOpenedOrders(other).size).toBe(0);
});
