/**
 * Batch 73 (v15 batch 72 live, DEMO Store 2 order 5, MAJOR money finding). A pay-first table had
 * round 1 paid on the guest's phone ($5.37), round 2 taken at the table on the card machine
 * ($8.90) and round 3 in cash ($7.77, the drawer took $7.75). Before anything was served, the
 * Tables "If the guests have left" section said "refund $7.77 on the card machine" for the cash
 * round and "$16.67 to refund on the card machine" in its summary: staff would have refunded a card
 * that never paid, for the wrong amount. A refund goes back the way the money came: the cash the
 * drawer took is given back in cash, the card machine's on the machine, the phone's online. The
 * plan below is the API's reply shape, parsed by the real client.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { CardMachineRefundAction } from "./CardMachineRefundAction.js";
import { orderCounterCashRoundingMinor } from "./CurrentOrderQueuePage.js";
import { parseCurrentOrderQueue } from "./current-order-queue-client.js";
import { currentOrderQueueFixture, CURRENT_ORDER_REFS } from "./current-order-queue.fixtures.js";
import { parseTableClosePlan } from "./dining-table-close-plan-client.js";
import { setLanguageForTest } from "./i18n/i18n.js";
import { staffCancellationSummary } from "./StaffOrderCancelAction.js";
import { closeOutSummaryText, guestsLeftRoundText, loadBillClosePlan } from "./TableGuestsLeft.js";

const id = (n: number) => `01a73000-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
const expected = { order: id(3), session: id(2) };
/** The list's entry, or the test fails here (never a silent undefined). */
function nth<T>(list: readonly T[], index: number): T {
  const value = list[index];
  if (value === undefined) throw new Error("missing entry " + index);
  return value;
}

/** The API's reply for order 5 before anything was served (the three rounds not started). */
const planWire = (
  cashRound: Record<string, unknown> = {
    state: "NotStarted",
    refund: { method: "Cash", amountMinor: "775" },
    paidAtTable: "Cash",
  },
) => ({
  orderReference: expected.order,
  diningSessionReference: expected.session,
  orderVersion: 9,
  observedAt: "2026-12-01T07:40:00.000Z",
  rounds: [
    {
      orderBatchReference: id(21),
      sequence: 1,
      state: "PaidNotSent",
      openItemCount: 1,
      startedItemCount: 0,
      readyItemCount: 0,
      cancellableItemReferences: [],
      refund: { method: "Online", amountMinor: "537" },
      paidAtTable: null,
      cancelsAt: null,
      kitchenReceivedAt: null,
    },
    {
      orderBatchReference: id(22),
      sequence: 2,
      state: "NotStarted",
      openItemCount: 1,
      startedItemCount: 0,
      readyItemCount: 0,
      cancellableItemReferences: [],
      refund: { method: "CardMachine", amountMinor: "890" },
      paidAtTable: "CardMachine",
      cancelsAt: null,
      kitchenReceivedAt: null,
    },
    {
      orderBatchReference: id(23),
      sequence: 3,
      openItemCount: 1,
      startedItemCount: 0,
      readyItemCount: 0,
      cancellableItemReferences: [],
      cancelsAt: null,
      kitchenReceivedAt: null,
      ...cashRound,
    },
  ],
  totals: { onlineMinor: "537", cardMachineMinor: "890", cashMinor: "775" },
  closeBlockers: ["FULFILLMENT_NOT_FINAL"],
});

afterEach(() => setLanguageForTest("en"));

describe("batch 73: a table whose guests left gives each round back the way it was paid", () => {
  it("tells staff to give the cash round back in cash, for what the drawer took", () => {
    const plan = parseTableClosePlan(planWire(), expected);
    const phone = nth(plan.rounds, 0);
    const machine = nth(plan.rounds, 1);
    const cash = nth(plan.rounds, 2);
    expect(cash?.refund).toEqual({ method: "Cash", amountMinor: "775" });
    expect(guestsLeftRoundText(cash, "America/Toronto", Date.now())).toBe(
      "Round 3: 1 item not marked started in the kitchen. It will be cancelled; then give back $7.75 in cash from the drawer and record that on the Orders page.",
    );
    expect(guestsLeftRoundText(machine, "America/Toronto", Date.now())).toBe(
      "Round 2: 1 item not marked started in the kitchen. It will be cancelled; then refund $8.90 on the card machine and record that on the Orders page.",
    );
    expect(guestsLeftRoundText(phone, "America/Toronto", Date.now())).toBe(
      "Round 1: paid $5.37 online but never sent to the kitchen. It will be cancelled and the guest refunded.",
    );
    expect(
      closeOutSummaryText(plan.rounds, {
        online: "$5.37",
        unknownPartly: false,
        machine: "$8.90",
        cash: "$7.75",
      }),
    ).toBe(
      // Batch 76 (b73 live): "refunds … $8.90 to refund on the card machine and …" did not parse;
      // what staff still hand back is its own sentence.
      "Closing out these 3 rounds refunds $5.37 to the guest online. Staff still refund $8.90 on the card machine and give back $7.75 in cash from the drawer. The reason recorded is “Guests left”.",
    );
  });

  it("says the same in Simplified Chinese", () => {
    setLanguageForTest("zh-Hans");
    const plan = parseTableClosePlan(planWire(), expected);
    expect(guestsLeftRoundText(nth(plan.rounds, 2), "America/Toronto", Date.now())).toBe(
      "第 3 轮：1 项厨房还没标记开始。它将被取消；之后请从钱箱退还现金 $7.75，并在订单页记录。",
    );
    expect(
      closeOutSummaryText(plan.rounds, {
        online: "$5.37",
        unknownPartly: false,
        machine: "$8.90",
        cash: "$7.75",
      }),
    ).toBe(
      "结束这 3 轮将在线向顾客退款 $5.37。另需在刷卡机上退款 $8.90，并从钱箱退还现金 $7.75。记录的原因为“顾客已离开”。",
    );
  });

  it("words a cash round paid and never sent, and a cancelled one still to give back", () => {
    const paid = nth(
      parseTableClosePlan(
        planWire({
          state: "PaidNotSent",
          refund: { method: "Cash", amountMinor: "775" },
          paidAtTable: "Cash",
        }),
        expected,
      ).rounds,
      2,
    );
    expect(guestsLeftRoundText(paid, undefined, Date.now())).toBe(
      "Round 3: paid $7.75 in cash but never sent to the kitchen. It will be cancelled; then give $7.75 back in cash from the drawer and record that on the Orders page.",
    );
    const cancelled = nth(
      parseTableClosePlan(
        planWire({
          state: "GiveBackCash",
          refund: { method: "Cash", amountMinor: "775" },
          paidAtTable: "Cash",
        }),
        expected,
      ).rounds,
      2,
    );
    expect(guestsLeftRoundText(cancelled, undefined, Date.now())).toBe(
      "Round 3: cancelled. Give back $7.75 in cash from the drawer and record it on the Orders page.",
    );
    const making = nth(
      parseTableClosePlan(
        planWire({ state: "BeingMade", refund: null, paidAtTable: "Cash", startedItemCount: 0 }),
        expected,
      ).rounds,
      2,
    );
    expect(guestsLeftRoundText({ ...making, openItemCount: 2 }, undefined, Date.now())).toBe(
      "Round 3: 2 items already being made or paid in cash at the table. Serve them, or mark them served on the Orders page.",
    );
  });

  it("summarizes a table left with only card machine and cash to give back", () => {
    const plan = parseTableClosePlan(planWire(), expected);
    expect(
      closeOutSummaryText(plan.rounds.slice(1), {
        online: null,
        unknownPartly: false,
        machine: "$8.90",
        cash: "$7.75",
      }),
    ).toBe(
      "Closing out these 2 rounds leaves $8.90 to refund on the card machine and $7.75 to give back in cash from the drawer. The reason recorded is “Guests left”.",
    );
    expect(
      closeOutSummaryText(plan.rounds.slice(2), {
        online: null,
        unknownPartly: false,
        machine: null,
        cash: "$7.75",
      }),
    ).toBe(
      "Closing out this round leaves $7.75 to give back in cash from the drawer. The reason recorded is “Guests left”.",
    );
  });

  it("adds each merged table's cash to give back, apart from the card machine's", async () => {
    const plan = await loadBillClosePlan(
      { load: async () => parseTableClosePlan(planWire(), expected) },
      {
        orderReference: expected.order,
        diningSessionReference: expected.session,
        mergedOrderReferences: [],
      },
      "A".repeat(43),
    );
    expect(plan.totals).toEqual({ onlineMinor: "537", cardMachineMinor: "890", cashMinor: "775" });
  });

  it("refuses a reply that would refund cash on the card machine or a card in cash", () => {
    for (const cashRound of [
      {
        state: "NotStarted",
        refund: { method: "CardMachine", amountMinor: "775" },
        paidAtTable: "Cash",
      },
      {
        state: "NotStarted",
        refund: { method: "Cash", amountMinor: "775" },
        paidAtTable: "CardMachine",
      },
      {
        state: "RefundOnCardMachine",
        refund: { method: "Cash", amountMinor: "775" },
        paidAtTable: "Cash",
      },
      {
        state: "GiveBackCash",
        refund: { method: "CardMachine", amountMinor: "890" },
        paidAtTable: "CardMachine",
      },
    ])
      expect(() => parseTableClosePlan(planWire(cashRound), expected)).toThrow();
  });

  it("still reads an older server's plan (no cash total, no paidAtTable)", () => {
    const wire = planWire() as Record<string, unknown> & { rounds: Record<string, unknown>[] };
    const older = {
      ...wire,
      rounds: wire.rounds.slice(0, 2).map((round) => {
        const older: Record<string, unknown> = { ...round };
        delete older.paidAtTable;
        return older;
      }),
      totals: { onlineMinor: "537", cardMachineMinor: "890" },
    };
    const plan = parseTableClosePlan(older, expected);
    expect(plan.totals.cashMinor).toBe("0");
    expect(plan.rounds[1]?.paidAtTable).toBe("CardMachine");
  });
});

/** Order 5 as Orders reads it: round 2 on the card machine, round 3 in cash ($7.77 to $7.75). */
function tableOrder(staffCancellation: unknown = null) {
  const raw = currentOrderQueueFixture();
  const base = raw.items.find(
    (item) => item.orderReference === CURRENT_ORDER_REFS.awaitingAcceptance,
  );
  if (base === undefined) throw new Error("fixture");
  const taken = (method: "CardMachine" | "Cash", amountMinor: string, roundingMinor: string) => ({
    method,
    amountMinor,
    roundingMinor,
    takenAt: "2026-08-12T11:50:00.000Z",
    refundedMinor: "0",
  });
  const order = {
    ...base,
    currentPhase: "Accepted",
    canRequestAcceptance: false,
    initialBatchReference: id(0x700),
    paidOnline: { amountMinor: "537", currencyCode: "CAD" },
    batches: [null, taken("CardMachine", "890", "0"), taken("Cash", "775", "-2")].map(
      (paidWithStaff, index) => ({
        ...base.batches[0],
        orderBatchReference: id(0x700 + index),
        sequence: index + 1,
        acceptanceStatus: "Accepted",
        canRequestAcceptance: false,
        staffRound: null,
        paidWithStaff,
      }),
    ),
  };
  const parsed = parseCurrentOrderQueue({ ...raw, items: [order] }).items[0];
  if (parsed === undefined) throw new Error("parse");
  return { order: parsed, staffCancellation };
}

describe("batch 73: Orders gives a cash round back in cash and its Total adds up to what was taken", () => {
  it("adds the cash rounding of rounds taken in cash at the table to the order's Total", () => {
    const { order } = tableOrder();
    expect(order.batches[2]?.paidWithStaff?.roundingMinor).toBe("-2");
    // $22.04 of rounds, $22.02 taken: the Total says "Cash rounding −$0.02".
    expect(orderCounterCashRoundingMinor(order)).toBe("-2");
  });

  it("says a cancelled cash round is given back in cash, never on the card machine", () => {
    const { order } = tableOrder();
    const cancelled = (batch: (typeof order.batches)[number], status: "Pending" | "Refunded") => ({
      ...batch,
      staffCancellation: {
        cancelledAt: "2026-08-12T11:55:00.000Z",
        refundStatus: status,
        refundMethod: "CardMachine" as const,
        refundAmountMinor: batch.paidWithStaff?.amountMinor ?? "0",
        reasonCode: "GUEST_LEFT",
      },
    });
    const cashRound = cancelled(nth(order.batches, 2), "Pending");
    const cardRound = cancelled(nth(order.batches, 1), "Pending");
    expect(staffCancellationSummary(order, cashRound as never)).toBe(
      "Round 3 cancelled · give back cash",
    );
    expect(
      staffCancellationSummary(order, cancelled(nth(order.batches, 2), "Refunded") as never),
    ).toBe("Round 3 cancelled · cash given back");
    expect(staffCancellationSummary(order, cardRound as never)).toBe(
      "Round 2 cancelled · refund on card machine",
    );
    // The record dialog asks for the cash handed back (no machine slip; the server refuses one).
    const html = renderToStaticMarkup(
      <CardMachineRefundAction
        order={order}
        batch={cashRound as never}
        csrf={"A".repeat(43)}
        onSettled={() => undefined}
      />,
    );
    expect(html).toContain("Record cash given back");
    expect(html).toContain("Give back $7.75 in cash");
    expect(html).not.toContain("Slip reference");
    expect(html).toContain("Round 3 of order");
    expect(html).toContain("was paid in cash at the table.");
    const machineHtml = renderToStaticMarkup(
      <CardMachineRefundAction
        order={order}
        batch={cardRound as never}
        csrf={"A".repeat(43)}
        onSettled={() => undefined}
      />,
    );
    expect(machineHtml).toContain("Refund $8.90 on the card machine");
    expect(machineHtml).toContain("on the machine first");
    expect(machineHtml).toContain("Slip reference");
  });
});
