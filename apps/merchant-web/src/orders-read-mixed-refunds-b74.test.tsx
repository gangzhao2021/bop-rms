/**
 * Batch 74 (v15 batch 73 live, DEMO Store 2 order 10, BLOCKER). A pay-first table paid round 1 on
 * the guest's phone ($5.37), round 2 on the card machine ($8.90) and round 3 in cash ($7.77, the
 * drawer took $7.75). The guests left; staff cancelled all three. The moment the $7.75 cash given
 * back was recorded, Orders hid the order ("can't be shown here right now"), Tables could not read
 * the table's order and the $8.90 card refund could not be recorded from any screen, so the table
 * could not be closed. The server's position covered every tender ($22.04: 5.37 + 7.77 + 8.90 at
 * the Order's amounts) and the client held it to the $5.37 paid online. Below, the order as the
 * API answers it, parsed by the real client: the live shape, then the position with each tender
 * apart, step by step as each refund is recorded.
 */
import { afterEach, describe, expect, it } from "vitest";
import {
  onlinePaymentText,
  orderAmountRefunded,
  orderAmountTaken,
  orderRefundRows,
} from "./CurrentOrderQueuePage.js";
import { parseCurrentOrderDetail, parseCurrentOrderQueue } from "./current-order-queue-client.js";
import {
  currentOrderDetailFixture,
  currentOrderQueueFixture,
  CURRENT_ORDER_REFS,
} from "./current-order-queue.fixtures.js";
import { setLanguageForTest } from "./i18n/i18n.js";

const id = (n: number) => `01a74000-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;

afterEach(() => setLanguageForTest("en"));

interface Refunds {
  readonly card: "Pending" | "Refunded";
  readonly cash: "Pending" | "Refunded";
}
/** Order 10 as the list and detail read it once every round was cancelled ("Guests left"). */
function orderTen(refunds: Refunds, paymentPosition: unknown) {
  const detail = currentOrderDetailFixture(CURRENT_ORDER_REFS.awaitingAcceptance);
  if (detail === null) throw new Error("fixture");
  const base = detail.order;
  const cancelled = (method: "Online" | "CardMachine", status: string, amountMinor: string) => ({
    reasonCode: "GUEST_LEFT",
    cancelledAt: "2026-12-01T15:21:00.000Z",
    refundStatus: status,
    refundMethod: method,
    refundAmountMinor: amountMinor,
  });
  const taken = (method: "CardMachine" | "Cash", amountMinor: string, rounding: string) => ({
    method,
    amountMinor,
    roundingMinor: rounding,
    takenAt: "2026-12-01T15:15:00.000Z",
    refundedMinor: "0",
  });
  const rounds = [
    { paidWithStaff: null, staffCancellation: cancelled("Online", "Refunded", "537") },
    {
      paidWithStaff: {
        ...taken("CardMachine", "890", "0"),
        refundedMinor: refunds.card === "Refunded" ? "890" : "0",
      },
      staffCancellation: cancelled("CardMachine", refunds.card, "890"),
    },
    {
      paidWithStaff: {
        ...taken("Cash", "775", "-2"),
        refundedMinor: refunds.cash === "Refunded" ? "775" : "0",
      },
      staffCancellation: cancelled("CardMachine", refunds.cash, "775"),
    },
  ];
  const order = {
    ...base,
    currentPhase: "Cancelled",
    canRequestAcceptance: false,
    initialBatchReference: id(0x700),
    paidOnline: { amountMinor: "537", currencyCode: "CAD" },
    paymentPosition,
    batches: rounds.map((round, index) => ({
      ...base.batches[0],
      orderBatchReference: id(0x700 + index),
      sequence: index + 1,
      acceptanceStatus: "Cancelled",
      canRequestAcceptance: false,
      canCancel: false,
      staffRound: null,
      ...round,
    })),
  };
  // Another order on the list, as on the Store's Orders page.
  const other = currentOrderQueueFixture().items.find(
    (item) => item.orderReference === CURRENT_ORDER_REFS.ready,
  );
  const list = parseCurrentOrderQueue({ items: [other, order], nextAfterOrderReference: null });
  const readDetail = () =>
    parseCurrentOrderDetail(
      { ...detail, order: { ...order, paymentPosition: undefined }, paymentPosition },
      base.orderReference,
    );
  return { list, readDetail };
}
const tender = (taken: string, refunded: string, pending = "0") => ({
  takenMinor: taken,
  refundedMinor: refunded,
  refundPendingMinor: pending,
});
/** The position with each tender apart, as the server now answers it. */
const position = (card: string, cash: string) => ({
  refundedMinor: String(537 + Number(card) + Number(cash)),
  refundPendingMinor: "0",
  refundNotSentMinor: "0",
  refundOnMachineMinor: "0",
  tenders: {
    online: tender("537", "537"),
    cardMachine: tender("890", card),
    cash: tender("775", cash),
  },
});

describe("batch 74: a table paid three ways stays readable while its refunds are recorded", () => {
  it("reads the order as v15 answered it after the cash given back was recorded", () => {
    // The live reply: every tender at the Order's amounts, against $5.37 paid online.
    const live = {
      refundedMinor: "2204",
      refundPendingMinor: "0",
      refundNotSentMinor: "0",
      refundOnMachineMinor: "0",
    };
    const { list, readDetail } = orderTen({ card: "Pending", cash: "Refunded" }, live);
    const read = readDetail();
    expect(list.unreadable).toEqual([]);
    expect(list.items.map((item) => item.orderReference)).toEqual([
      CURRENT_ORDER_REFS.ready,
      read.order.orderReference,
    ]);
    expect(read.paymentPosition?.refundedMinor).toBe("2204");
  });

  it("after each refund, the order reads and its figures add up to what each tender moved", () => {
    const steps = [
      // Cancelled; the phone round's online refund confirmed, nothing given back at the table.
      { refunds: { card: "Pending", cash: "Pending" }, card: "0", cash: "0", back: 537n },
      // The $7.75 given back from the drawer (the live blocker).
      { refunds: { card: "Pending", cash: "Refunded" }, card: "0", cash: "775", back: 1312n },
      // The $8.90 refunded on the card machine: all $22.02 taken went back.
      { refunds: { card: "Refunded", cash: "Refunded" }, card: "890", cash: "775", back: 2202n },
    ] as const;
    for (const step of steps) {
      const { list, readDetail } = orderTen(step.refunds, position(step.card, step.cash));
      const read = readDetail();
      expect(list.unreadable).toEqual([]);
      const row = list.items.find((item) => item.orderReference === read.order.orderReference);
      if (row === undefined) throw new Error("listed");
      expect(orderAmountTaken(read.order)?.amountMinor).toBe("2202");
      expect(orderAmountRefunded(row, row.paymentPosition ?? undefined)).toBe(step.back);
      expect(orderAmountRefunded(read.order, read.paymentPosition)).toBe(step.back);
      // The online line says the online payment's own refund, never the table's other ones.
      expect(onlinePaymentText(read.order, read.paymentPosition)).toBe(
        "Paid online $5.37 · refunded in full",
      );
      const rows = orderRefundRows(read.order, read.lines, read.paymentPosition);
      // What the refund lines say went back (their "Total refunded" once there are several).
      const given = rows.filter((entry) => entry.pending !== true);
      const total = given.find((entry) => entry.label === "Total refunded") ?? given[0];
      expect(given.length === 1 || given.at(-1) === total).toBe(true);
      expect(total?.amount?.amountMinor).toBe(String(step.back));
      // Nothing is said as refunded beyond what each refund gave back (no stray $0.02).
      expect(rows.some((entry) => entry.label === "Refunded")).toBe(false);
      const toGive = rows.filter((entry) => entry.pending === true);
      expect(toGive.map((entry) => [entry.label, entry.amount?.amountMinor])).toEqual([
        ...(step.refunds.card === "Pending" ? [["Round 2 not refunded yet", "890"]] : []),
        // Batch 76 (b75 live): cash is given back from the drawer, never "refunded".
        ...(step.refunds.cash === "Pending" ? [["Round 3 cash not given back yet", "775"]] : []),
      ]);
    }
  });

  it("says the same in Simplified Chinese", () => {
    setLanguageForTest("zh-Hans");
    const read = orderTen({ card: "Pending", cash: "Refunded" }, position("0", "775")).readDetail();
    expect(onlinePaymentText(read.order, read.paymentPosition)).toBe(
      "已在线付款 $5.37 · 已全额退款",
    );
  });

  it("refuses a tender that gave back more than it took, or figures that are not its sums", () => {
    const over = position("0", "775");
    for (const bad of [
      { ...over, tenders: { ...over.tenders, cash: tender("775", "780") } },
      { ...over, tenders: { ...over.tenders, cardMachine: tender("890", "0", "891") } },
      { ...over, refundedMinor: "2204" },
      { ...over, refundPendingMinor: "5" },
      { ...over, refundNotSentMinor: "1" },
      { ...over, tenders: { online: over.tenders.online, cash: over.tenders.cash } },
    ]) {
      const { list, readDetail } = orderTen({ card: "Pending", cash: "Refunded" }, bad);
      // The list names this one order as unreadable (the others stay); its detail refuses it.
      expect(list.items.map((item) => item.orderReference)).toEqual([CURRENT_ORDER_REFS.ready]);
      expect(list.unreadable.length).toBe(1);
      expect(readDetail).toThrow();
    }
  });
});
