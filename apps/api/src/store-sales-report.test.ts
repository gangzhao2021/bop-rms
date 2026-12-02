import { describe, expect, it } from "vitest";
import type { StoreSalesOrder, StoreSalesOrderItem } from "@rms/ordering";
import type { StoreSalesPayment, StoreSalesRefund } from "@rms/payment";
import {
  computeStoreSalesReport,
  decimalFromMinor,
  storeSalesCancelledInFullCandidates,
  storeSalesLeftOutByChannel,
  storeSalesReportCsv,
  type StoreSalesReportInput,
} from "./store-sales-report.js";
import { businessDatesBetween } from "./persistent-merchant-store-reports.js";

const fail = (): never => {
  throw new Error("fixture");
};
const ref = (n: number) => "01a7c000-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const sku = { latteLarge: ref(901), latteSmall: ref(902), muffin: ref(903) };
const names = {
  [sku.latteLarge]: "Latte — Large",
  [sku.latteSmall]: "Latte — Small",
  [sku.muffin]: "Muffin",
};
let itemNumber = 1000;
/** A priced line with 13% test-only tax ("SYNTHETIC_TAX"), as an Ordering snapshot carries it. */
function item(skuReference: string, quantity: number, subtotal: number, discount = 0) {
  const tax = Math.round((subtotal - discount) * 0.13);
  return {
    orderItemReference: ref(itemNumber++),
    quantity,
    productReference: ref(800),
    skuReference,
    name: names[skuReference] ?? "",
    subtotalMinor: BigInt(subtotal),
    discountMinor: BigInt(discount),
    compMinor: 0n,
    compTaxMinor: 0n,
    pointsMinor: 0n,
    pointsTaxMinor: 0n,
    taxMinor: BigInt(tax),
    feeMinor: 0n,
    totalMinor: BigInt(subtotal - discount + tax),
    taxComponents: [{ code: "SYNTHETIC_TAX", amountMinor: BigInt(tax) }],
  } satisfies StoreSalesOrderItem;
}
const total = (items: readonly StoreSalesOrderItem[]) =>
  items.reduce((sum, line) => sum + line.totalMinor, 0n);

// Two business days (America/Toronto, day starts 04:00 = 08:00Z in October).
const days = [
  {
    businessDate: "2026-10-13",
    startsAt: "2026-10-13T08:00:00.000Z",
    endsAt: "2026-10-14T08:00:00.000Z",
    timeZone: "America/Toronto",
    status: "Closed" as const,
    opensAt: null,
  },
  {
    businessDate: "2026-10-14",
    startsAt: "2026-10-14T08:00:00.000Z",
    endsAt: "2026-10-14T23:00:00.000Z",
    timeZone: "America/Toronto",
    status: "Open" as const,
    opensAt: null,
  },
];
const p0Items = [item(sku.latteLarge, 2, 1000)];
const p1Items = [item(sku.latteLarge, 2, 1000), item(sku.muffin, 1, 350)];
const t1b1 = [item(sku.latteLarge, 1, 500)];
const t1b2 = [item(sku.muffin, 2, 700, 100)];
const t1b3 = [item(sku.latteLarge, 1, 500)]; // submitted, never paid, cancelled by the System
const c1Items = [item(sku.latteSmall, 1, 400)];
const c2Items = [item(sku.muffin, 1, 350)];
const order = (
  n: number,
  orderType: "DineIn" | "Pickup",
  sourceChannel: "Web" | "Qr" | "Pos",
  batches: (readonly StoreSalesOrderItem[])[],
): StoreSalesOrder => ({
  orderReference: ref(n),
  orderType,
  sourceChannel,
  businessDate: "2026-10-14",
  batches: batches.map((items, index) => ({
    orderBatchReference: ref(n + 10 + index),
    items,
    taxRounding: [],
  })),
});
const orders = [
  { ...order(100, "Pickup", "Web", [p0Items]), businessDate: "2026-10-13" },
  order(200, "Pickup", "Web", [p1Items]),
  order(300, "DineIn", "Qr", [t1b1, t1b2, t1b3]),
  order(400, "Pickup", "Pos", [c1Items]),
  order(500, "Pickup", "Pos", [c2Items]),
];
const payment = (
  channel: "Online" | "CardMachine",
  n: number,
  batch: number,
  items: readonly StoreSalesOrderItem[],
  tip: number,
  takenAt: string,
): StoreSalesPayment => ({
  channel,
  paymentIntentReference: ref(n + 50 + batch),
  orderReference: ref(n),
  orderBatchReference: ref(n + 10 + batch),
  orderAllocationMinor: total(items),
  tipMinor: BigInt(tip),
  totalMinor: total(items) + BigInt(tip),
  roundingMinor: 0n,
  paymentCount: 1,
  takenAt,
});
const p0 = payment("Online", 100, 0, p0Items, 0, "2026-10-13T20:00:00.000Z");
const p1 = payment("Online", 200, 0, p1Items, 200, "2026-10-14T15:10:00.000Z");
const t1Paid1 = payment("Online", 300, 0, t1b1, 100, "2026-10-14T16:05:00.000Z");
const t1Paid2 = payment("Online", 300, 1, t1b2, 0, "2026-10-14T17:20:00.000Z");
const c1 = payment("CardMachine", 400, 0, c1Items, 50, "2026-10-14T16:30:00.000Z");
const c2 = payment("CardMachine", 500, 0, c2Items, 0, "2026-10-14T16:40:00.000Z");
const muffin = p1Items[1] ?? p1Items[0];
const refunds: StoreSalesRefund[] = [
  // Yesterday's pickup could not be fulfilled: the whole payment went back this morning.
  {
    channel: "Online",
    kind: "Compensation",
    refundReference: ref(700),
    orderReference: p0.orderReference,
    paymentIntentReference: p0.paymentIntentReference,
    amountMinor: 1130n,
    refundedAt: "2026-10-14T12:00:00.000Z",
    items: null,
  },
  // Staff cancelled the muffin of the online pickup after payment (item cancellation refund).
  {
    channel: "Online",
    kind: "Ordinary",
    refundReference: ref(701),
    orderReference: p1.orderReference,
    paymentIntentReference: p1.paymentIntentReference,
    amountMinor: 396n,
    refundedAt: "2026-10-14T18:00:00.000Z",
    items: [
      {
        orderItemReference: muffin?.orderItemReference ?? "",
        unitCount: 1,
        netMinor: 350n,
        taxMinor: 46n,
        tipMinor: 0n,
        serviceChargeMinor: 0n,
      },
    ],
  },
  // Staff cancelled the second counter order and refunded it on the card machine.
  {
    channel: "CardMachine",
    kind: "CardMachine",
    refundReference: ref(702),
    orderReference: c2.orderReference,
    paymentIntentReference: c2.paymentIntentReference,
    amountMinor: 396n,
    refundedAt: "2026-10-14T16:45:00.000Z",
    items: null,
  },
];
const today: StoreSalesReportInput = {
  storeLabel: "Synthetic Store",
  timeZone: "America/Toronto",
  days: days.slice(1),
  payments: [p1, t1Paid1, t1Paid2, c1, c2],
  refundedPayments: [p0],
  refunds,
  settlement: {
    onlineCaptured: { count: 3, amountMinor: 3069n },
    onlineRefunded: { count: 2, amountMinor: 1526n },
    cardMachineTaken: { count: 2, amountMinor: 898n, tipMinor: 50n },
    cardMachineRefunded: { count: 1, amountMinor: 396n },
    cashTaken: { count: 0, amountMinor: 0n, tipMinor: 0n, roundingMinor: 0n },
    cashRefunded: { count: 0, amountMinor: 0n },
  },
  unresolvedOnlineRefundCount: 0,
  orders,
  mayExport: true,
  generatedAt: "2026-10-14T23:00:00.000Z",
};

describe("store sales report (WP-2423 Q14)", () => {
  // v15 2026-11-01: store 2's Tonight counted an order the store cancelled and refunded in full
  // as gross and net sales, and the Brand view's Taken did not take refunds off. One rule for every
  // Store: a store-cancelled order refunded in full the day it was paid is not a sale.
  it("v15 2026-11-01: an order the store cancelled and refunded in full that day is not a sale", () => {
    const cancelled = {
      ...today,
      orders: today.orders.map((o) =>
        o.orderReference === c2.orderReference ? { ...o, cancelled: true as const } : o,
      ),
    };
    const view = computeStoreSalesReport(cancelled);
    expect(view.summary).toMatchObject({
      paymentCount: 4,
      orderCount: 3,
      grossSalesMinor: "2950",
      netSalesMinor: "2850",
      taxMinor: "371",
      collectedMinor: "3571",
      refundCount: 2,
      refundsMinor: "1526",
      // What stays in the till is the same: the order was taken and given back.
      netCollectedMinor: "2045",
      cancelledInFullCount: 1,
      cancelledInFullMinor: "396",
    });
    const machine = view.byChannel.find((entry) => entry.channel === "CardMachine");
    expect(machine).toMatchObject({
      paymentCount: 1,
      collectedMinor: "502",
      refundsMinor: "0",
      netCollectedMinor: "502",
      cancelledInFullCount: 1,
      cancelledInFullMinor: "396",
    });
    expect(view.byOrderType.find((entry) => entry.orderType === "Counter")).toMatchObject({
      orderCount: 1,
      netSalesMinor: "400",
      cancelledInFullCount: 1,
    });
    // The cancelled muffin is not sold (the online one and the table's two are).
    expect(view.items.find((row) => row.name === "Muffin")?.quantitySold).toBe(3);
    // The day-end settlement counts the payment and its refund: still a match.
    expect(view.reconciliation).toMatchObject({
      matchesSettlement: true,
      reportCollectedMinor: "3967",
      reportRefundedMinor: "1922",
    });
    // A refund in full without a cancellation stays a sale and a refund (as before).
    expect(computeStoreSalesReport(today).summary).toMatchObject({
      grossSalesMinor: "3300",
      cancelledInFullCount: 0,
    });
    // Refunded on a later day: a refund of that day, the earlier day's sale unchanged.
    const later = computeStoreSalesReport({
      ...cancelled,
      days,
      payments: [p0, ...cancelled.payments],
      refundedPayments: [],
      orders: cancelled.orders.map((o) =>
        o.orderReference === p0.orderReference ? { ...o, cancelled: true as const } : o,
      ),
      settlement: {
        ...cancelled.settlement,
        onlineCaptured: { count: 4, amountMinor: 4199n },
      },
    });
    expect(later.days[0]?.summary).toMatchObject({
      grossSalesMinor: "1000",
      cancelledInFullCount: 0,
    });
  });
  it("summarizes a day of pickup, multi-round dine-in, counter card-machine sales, refunds and tips", () => {
    const view = computeStoreSalesReport(today);
    expect(view.summary).toMatchObject({
      paymentCount: 5,
      orderCount: 4,
      grossSalesMinor: "3300",
      discountsMinor: "100",
      netSalesMinor: "3200",
      taxMinor: "417",
      taxes: [{ label: "SYNTHETIC TAX", amountMinor: "417" }],
      tipsMinor: "350",
      collectedMinor: "3967",
      unmatchedMinor: "0",
      refundCount: 3,
      refundsMinor: "1922",
      refunds: {
        salesMinor: "1700",
        taxMinor: "222",
        tipsMinor: "0",
        serviceChargesMinor: "0",
        notItemizedMinor: "0",
        cashRoundingMinor: "0",
      },
      netCollectedMinor: "2045",
      netSalesAfterRefundsMinor: "1500",
    });
    const channel = (c: string) => view.byChannel.find((entry) => entry.channel === c);
    expect(channel("Online")).toMatchObject({
      paymentCount: 3,
      collectedMinor: "3069",
      tipsMinor: "300",
      refundsMinor: "1526",
    });
    expect(channel("CardMachine")).toMatchObject({
      paymentCount: 2,
      collectedMinor: "898",
      tipsMinor: "50",
      refundsMinor: "396",
      netCollectedMinor: "502",
    });
    const kind = (k: string) => view.byOrderType.find((entry) => entry.orderType === k);
    // The unpaid third round never counts; the dine-in table is one order with two payments.
    expect(kind("DineIn")).toMatchObject({ orderCount: 1, paymentCount: 2, netSalesMinor: "1100" });
    expect(kind("Pickup")).toMatchObject({ orderCount: 1, refundsMinor: "1526" });
    expect(kind("Counter")).toMatchObject({ orderCount: 2, netSalesMinor: "750" });
    expect(view.reconciliation).toEqual({
      matchesSettlement: true,
      settlementCollectedMinor: "3967",
      settlementRefundedMinor: "1922",
      reportCollectedMinor: "3967",
      reportRefundedMinor: "1922",
      pendingOnlineRefundCount: 0,
    });
  });

  it("reports items by name and size with refunds and cancellations, and sales by store-time hour", () => {
    const view = computeStoreSalesReport(today);
    expect(view.items).toEqual([
      {
        name: "Latte — Large",
        quantitySold: 3,
        grossSalesMinor: "1500",
        discountsMinor: "0",
        compsMinor: "0",
        pointsUsedMinor: "0",
        netSalesMinor: "1500",
        refundedQuantity: 2,
        refundsMinor: "1000",
        netAfterRefundsMinor: "500",
      },
      {
        name: "Muffin",
        quantitySold: 4,
        grossSalesMinor: "1400",
        discountsMinor: "100",
        compsMinor: "0",
        pointsUsedMinor: "0",
        netSalesMinor: "1300",
        refundedQuantity: 2,
        refundsMinor: "700",
        netAfterRefundsMinor: "600",
      },
      {
        name: "Latte — Small",
        quantitySold: 1,
        grossSalesMinor: "400",
        discountsMinor: "0",
        compsMinor: "0",
        pointsUsedMinor: "0",
        netSalesMinor: "400",
        refundedQuantity: 0,
        refundsMinor: "0",
        netAfterRefundsMinor: "400",
      },
    ]);
    expect(view.hours.map((row) => [row.hour, row.paymentCount, row.collectedMinor])).toEqual([
      ["11:00", 1, "1726"],
      ["12:00", 3, String(665 + 502 + 396)],
      ["13:00", 1, "678"],
    ]);
    expect(view.tips).toEqual([
      {
        businessDate: "2026-10-14",
        channels: [
          { channel: "Online", tipsMinor: "300", refundedMinor: "0", netMinor: "300" },
          { channel: "CardMachine", tipsMinor: "50", refundedMinor: "0", netMinor: "50" },
          { channel: "Cash", tipsMinor: "0", refundedMinor: "0", netMinor: "0" },
        ],
      },
    ]);
  });

  it("returns the remaining tip with a whole-payment refund and flags a settlement difference", () => {
    const cancelled: StoreSalesRefund = {
      channel: "CardMachine",
      kind: "CardMachine",
      refundReference: ref(703),
      orderReference: c1.orderReference,
      paymentIntentReference: c1.paymentIntentReference,
      amountMinor: 502n,
      refundedAt: "2026-10-14T19:00:00.000Z",
      items: null,
    };
    const view = computeStoreSalesReport({ ...today, refunds: [...refunds, cancelled] });
    expect(view.summary.refunds).toMatchObject({ salesMinor: "2100", tipsMinor: "50" });
    expect(view.tips[0]?.channels[1]).toEqual({
      channel: "CardMachine",
      tipsMinor: "50",
      refundedMinor: "50",
      netMinor: "0",
    });
    // The settlement did not see that refund: the report says the two differ.
    expect(view.reconciliation.matchesSettlement).toBe(false);
  });

  it("covers a range of days and keeps each day's figures", () => {
    const view = computeStoreSalesReport({
      ...today,
      days,
      payments: [p0, ...today.payments],
      refundedPayments: [],
      settlement: {
        ...today.settlement,
        onlineCaptured: { count: 4, amountMinor: 3069n + 1130n },
      },
    });
    expect(view.from).toBe("2026-10-13");
    expect(view.to).toBe("2026-10-14");
    expect(view.includesOpenDay).toBe(true);
    expect(view.days.map((day) => [day.businessDate, day.summary.collectedMinor])).toEqual([
      ["2026-10-13", "1130"],
      ["2026-10-14", "3967"],
    ]);
    expect(view.summary.collectedMinor).toBe("5097");
    expect(view.reconciliation.matchesSettlement).toBe(true);
  });

  it("WP-2423 DEC-TAX-WHOLE-RECEIPT: a round's share of the bill's tax rounding is tax it was paid", () => {
    // A table round paid with the bill's tax rounding (-1¢ here): the payment still matches the
    // round, and the rounding is counted under tax (per tax type), so every total adds up.
    const table = order(800, "DineIn", "Qr", [t1b1]);
    const rounded = {
      ...table,
      batches: table.batches.map((batch) => ({
        ...batch,
        taxRounding: [{ code: "SYNTHETIC_TAX", amountMinor: -1n }],
      })),
    };
    const paid = payment("CardMachine", 800, 0, t1b1, 0, "2026-10-14T16:00:00.000Z");
    const view = computeStoreSalesReport({
      ...today,
      orders: [rounded],
      payments: [{ ...paid, orderAllocationMinor: total(t1b1) - 1n, totalMinor: total(t1b1) - 1n }],
      refundedPayments: [],
      refunds: [],
      settlement: {
        onlineCaptured: { count: 0, amountMinor: 0n },
        onlineRefunded: { count: 0, amountMinor: 0n },
        cardMachineTaken: { count: 1, amountMinor: total(t1b1) - 1n, tipMinor: 0n },
        cardMachineRefunded: { count: 0, amountMinor: 0n },
        cashTaken: { count: 0, amountMinor: 0n, tipMinor: 0n, roundingMinor: 0n },
        cashRefunded: { count: 0, amountMinor: 0n },
      },
    });
    const itemsTax = t1b1.reduce((sum, item) => sum + item.taxMinor, 0n);
    expect(view.summary).toMatchObject({
      unmatchedMinor: "0",
      taxMinor: (itemsTax - 1n).toString(),
      taxes: [{ label: "SYNTHETIC TAX", amountMinor: (itemsTax - 1n).toString() }],
      collectedMinor: (total(t1b1) - 1n).toString(),
    });
  });

  it("WP-2423: a table split across cash and phone counts each round once in sales and tax", () => {
    // Two rounds (11.30 and 7.11 with tax) split evenly in two parts: part 1 cash, part 2 the
    // guest's phone with a tip. Each part pays a slice of each round; no slice equals a round.
    const table = order(810, "DineIn", "Qr", [t1b1, t1b2]);
    const [r1, r2] = [total(t1b1), total(t1b2)];
    const slice = (n: number, batch: number, amount: bigint, channel: "Cash" | "Online") =>
      ({
        channel,
        paymentIntentReference: ref(860 + n),
        orderReference: table.orderReference,
        orderBatchReference: ref(820 + batch),
        orderAllocationMinor: amount,
        tipMinor: 0n,
        totalMinor: amount,
        roundingMinor: 0n,
        paymentCount: n % 2 === 0 ? 1 : 0,
        takenAt: channel === "Cash" ? "2026-10-14T19:00:00.000Z" : "2026-10-14T19:05:00.000Z",
        splitPart: true,
      }) satisfies StoreSalesPayment;
    const half = (amount: bigint) => [amount - amount / 2n, amount / 2n] as const;
    const [r1a, r1b] = half(r1),
      [r2a, r2b] = half(r2);
    const phoneTip = 50n;
    const payments = [
      slice(0, 0, r1a, "Cash"),
      slice(1, 1, r2a, "Cash"),
      slice(2, 0, r1b, "Online"),
      { ...slice(3, 1, r2b, "Online"), tipMinor: phoneTip, totalMinor: r2b + phoneTip },
    ];
    const settlement = {
      onlineCaptured: { count: 1, amountMinor: r1b + r2b + phoneTip },
      onlineRefunded: { count: 0, amountMinor: 0n },
      cardMachineTaken: { count: 0, amountMinor: 0n, tipMinor: 0n },
      cardMachineRefunded: { count: 0, amountMinor: 0n },
      cashTaken: { count: 1, amountMinor: r1a + r2a, tipMinor: 0n, roundingMinor: 0n },
      cashRefunded: { count: 0, amountMinor: 0n },
    };
    const view = computeStoreSalesReport({
      ...today,
      orders: [table],
      payments,
      refundedPayments: [],
      refunds: [],
      settlement,
    });
    const items = [...t1b1, ...t1b2];
    const sum = (pick: (item: StoreSalesOrderItem) => bigint) =>
      items.reduce((total, item) => total + pick(item), 0n);
    expect(view.summary).toMatchObject({
      unmatchedMinor: "0",
      grossSalesMinor: sum((item) => item.subtotalMinor).toString(),
      discountsMinor: sum((item) => item.discountMinor).toString(),
      taxMinor: sum((item) => item.taxMinor).toString(),
      collectedMinor: (r1 + r2 + phoneTip).toString(),
      tipsMinor: phoneTip.toString(),
    });
    expect(view.reconciliation.matchesSettlement).toBe(true);
    // Each method keeps its own share, and the shares add up to the table.
    const cash = view.byChannel.find((row) => row.channel === "Cash");
    const online = view.byChannel.find((row) => row.channel === "Online");
    expect(BigInt(cash?.netSalesMinor ?? "0") + BigInt(cash?.taxMinor ?? "0")).toBe(r1a + r2a);
    expect(BigInt(online?.netSalesMinor ?? "0") + BigInt(online?.taxMinor ?? "0")).toBe(r1b + r2b);
    // The dishes are counted once, not once per part.
    expect(view.items.map((row) => [row.name, row.quantitySold])).toEqual([
      ["Muffin", 2],
      ["Latte — Large", 1],
    ]);

    // A part paid after the business day ended: each day keeps its own part's share.
    const late = payments.map((line) => ({
      ...line,
      takenAt: line.channel === "Online" ? "2026-10-14T09:00:00.000Z" : "2026-10-14T08:10:00.000Z",
    }));
    const split = computeStoreSalesReport({
      ...today,
      // Only the later part's day is in range; the earlier part's cash was taken before it.
      days: [
        {
          businessDate: "2026-10-15",
          startsAt: "2026-10-14T08:30:00.000Z",
          endsAt: "2026-10-14T23:00:00.000Z",
          timeZone: "America/Toronto",
          status: "Open" as const,
          opensAt: null,
        },
      ],
      orders: [table],
      payments: late.filter((line) => line.channel === "Online"),
      refundedPayments: late.filter((line) => line.channel === "Cash"),
      refunds: [],
      settlement: {
        ...settlement,
        cashTaken: { count: 0, amountMinor: 0n, tipMinor: 0n, roundingMinor: 0n },
      },
    });
    expect(split.summary.unmatchedMinor).toBe("0");
    expect(BigInt(split.summary.netSalesMinor) + BigInt(split.summary.taxMinor)).toBe(r1b + r2b);

    // Only the cash part was paid and the guests left (the rest written off): the cash part
    // counts its own share; no dish is listed as sold until its round is paid in full.
    const cashOnly = {
      ...today,
      orders: [table],
      payments: payments.filter((line) => line.channel === "Cash"),
      refundedPayments: [],
      refunds: [],
      settlement: {
        ...settlement,
        onlineCaptured: { count: 0, amountMinor: 0n },
      },
    };
    const left = computeStoreSalesReport(cashOnly);
    expect(left.summary.unmatchedMinor).toBe("0");
    expect(BigInt(left.summary.netSalesMinor) + BigInt(left.summary.taxMinor)).toBe(r1a + r2a);
    expect(left.items).toEqual([]);
    // A line short of its round that is not a split part is still flagged, never guessed.
    const short = computeStoreSalesReport({
      ...cashOnly,
      payments: cashOnly.payments.map((line) => {
        const whole: StoreSalesPayment = { ...line };
        delete (whole as { splitPart?: true }).splitPart;
        return whole;
      }),
    });
    expect(short.summary.unmatchedMinor).toBe((r1a + r2a).toString());
  });

  it("WP-2423 D4: counts a table's later round on the day it was paid, not the day the table opened", () => {
    // Table opened on Oct 13 (first round paid then); a second round was added and paid on Oct 14.
    const opened = {
      ...order(600, "DineIn", "Qr", [p0Items, c1Items]),
      businessDate: "2026-10-13",
    };
    const first = payment("Online", 600, 0, p0Items, 0, "2026-10-13T21:00:00.000Z");
    const later = payment("Online", 600, 1, c1Items, 0, "2026-10-14T16:00:00.000Z");
    const view = computeStoreSalesReport({
      ...today,
      days,
      orders: [opened],
      payments: [first, later],
      refundedPayments: [],
      refunds: [],
      settlement: {
        onlineCaptured: { count: 2, amountMinor: first.totalMinor + later.totalMinor },
        onlineRefunded: { count: 0, amountMinor: 0n },
        cardMachineTaken: { count: 0, amountMinor: 0n, tipMinor: 0n },
        cardMachineRefunded: { count: 0, amountMinor: 0n },
        cashTaken: { count: 0, amountMinor: 0n, tipMinor: 0n, roundingMinor: 0n },
        cashRefunded: { count: 0, amountMinor: 0n },
      },
    });
    expect(
      view.days.map((day) => [
        day.businessDate,
        day.summary.collectedMinor,
        day.summary.grossSalesMinor,
      ]),
    ).toEqual([
      ["2026-10-13", first.totalMinor.toString(), "1000"],
      ["2026-10-14", later.totalMinor.toString(), "400"],
    ]);
  });

  it("refuses inconsistent sources instead of printing a plausible total", () => {
    expect(() => computeStoreSalesReport({ ...today, days: [] })).toThrow();
    expect(() => computeStoreSalesReport({ ...today, refundedPayments: [] })).toThrow();
    // A payment whose items are missing is shown as not matched, never silently dropped.
    const view = computeStoreSalesReport({
      ...today,
      orders: orders.filter((entry) => entry.orderReference !== ref(400)),
    });
    expect(view.summary.unmatchedMinor).toBe(String(total(c1Items)));
    expect(view.summary.unmatchedPaymentCount).toBe(1);
  });

  it("exports each report as UTF-8 CSV with a header row, business date and decimal money, no customer data", () => {
    const view = computeStoreSalesReport(today);
    const summary = storeSalesReportCsv(view, "summary");
    expect(summary.startsWith("﻿")).toBe(true);
    const lines = summary.slice(1).trimEnd().split("\r\n");
    expect(lines[0]).toBe(
      "business_date,day_status,payments,orders,gross_sales,discounts,comps_and_discounts_by_manager,comps_and_discounts_count,net_sales,service_charges,tax_synthetic_tax,tax_total,tips,total_collected,refunds,net_collected,online_collected,card_machine_collected,cash_collected,online_refunds,card_machine_refunds,cash_refunds,cash_rounding,unpaid_write_offs,unpaid_write_off_amount,cancelled_refunded_in_full_orders,cancelled_refunded_in_full_amount,currency,points_used,points_count,comps_and_discounts_with_tax,refunded_sales,refunded_tax,refunded_tips,net_sales_after_refunds,tax_after_refunds,money_taken_back,cash_taken_back,card_machine_taken_back," +
        "paper_slip_difference,cash_paper_slip_difference,card_machine_paper_slip_difference",
    );
    expect(lines[1]).toBe(
      "2026-10-14,open (so far),5,4,33.00,1.00,0.00,0,32.00,0.00,4.17,4.17,3.50,39.67,19.22,20.45,30.69,8.98,0.00,15.26,3.96,0.00,0.00,0,0.00,0,0.00,CAD,0.00,0,0.00,17.00,2.22,0.00,15.00,1.95,0.00,0.00,0.00,0.00,0.00,0.00",
    );
    const items = storeSalesReportCsv(view, "items").slice(1).trimEnd().split("\r\n");
    expect(items[0]).toBe(
      "business_date,item,quantity_sold,gross_sales,discounts,comps_and_discounts_by_manager,net_sales,refunded_quantity,refunds,net_after_refunds,currency,points_used",
    );
    expect(items).toContain(
      "2026-10-14,Latte — Large,3,15.00,0.00,0.00,15.00,2,10.00,5.00,CAD,0.00",
    );
    const hourly = storeSalesReportCsv(view, "hourly").slice(1).trimEnd().split("\r\n");
    expect(hourly[1]).toBe("2026-10-14,11:00,1,13.50,1.76,2.00,17.26,CAD");
    const tips = storeSalesReportCsv(view, "tips").slice(1).trimEnd().split("\r\n");
    expect(tips).toEqual([
      "business_date,payment_channel,tips,tips_refunded,net_tips,currency",
      "2026-10-14,Online,3.00,0.00,3.00,CAD",
      "2026-10-14,Store card machine,0.50,0.00,0.50,CAD",
      "2026-10-14,Cash,0.00,0.00,0.00,CAD",
    ]);
    for (const kind of ["summary", "items", "hourly", "tips"] as const)
      expect(storeSalesReportCsv(view, kind)).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-7/u);
  });

  it("WP-2423 M160: a range clamped to the Store's first day says so, after the figures", () => {
    const plain = computeStoreSalesReport(today);
    expect(plain).toMatchObject({ requestedFrom: "2026-10-14", recordsBeginOn: null });
    expect(storeSalesReportCsv(plain, "summary")).not.toContain("Records begin");
    const opensAt = "2026-10-14T15:20:00.000Z";
    const clamped = computeStoreSalesReport({
      ...today,
      days: days.slice(1).map((day) => ({ ...day, opensAt })),
      requestedFrom: "2026-10-01",
      recordsBeginOn: "2026-10-14",
    });
    expect(clamped).toMatchObject({
      from: "2026-10-14",
      to: "2026-10-14",
      requestedFrom: "2026-10-01",
      recordsBeginOn: "2026-10-14",
    });
    expect(clamped.days.map((day) => day.opensAt)).toEqual([opensAt]);
    // The figures are the covered days' own: the same as the unclamped day.
    expect(clamped.summary).toEqual(plain.summary);
    const lines = storeSalesReportCsv(clamped, "summary").slice(1).trimEnd().split("\r\n");
    // The column header stays the first row; the note follows the day rows after a blank line.
    expect(lines[0]?.startsWith("business_date,day_status,")).toBe(true);
    expect(lines.slice(1)).toEqual([
      storeSalesReportCsv(plain, "summary").slice(1).trimEnd().split("\r\n")[1],
      "",
      "Records begin,2026-10-14",
    ]);
    for (const kind of ["items", "hourly", "tips"] as const)
      expect(storeSalesReportCsv(clamped, kind)).toBe(storeSalesReportCsv(plain, kind));
  });

  it("keeps spreadsheet formulas and separators in item names as plain text", () => {
    const view = computeStoreSalesReport({
      ...today,
      orders: orders.map((entry) => ({
        ...entry,
        batches: entry.batches.map((batch) => ({
          ...batch,
          items: batch.items.map((line) =>
            line.skuReference === sku.latteSmall
              ? { ...line, name: '=HYPERLINK("x"), "big"' }
              : line,
          ),
        })),
      })),
    });
    expect(storeSalesReportCsv(view, "items")).toContain(`"'=HYPERLINK(""x""), ""big"""`);
  });

  it("formats minor units as decimals without floating point", () => {
    expect(decimalFromMinor("0")).toBe("0.00");
    expect(decimalFromMinor("5")).toBe("0.05");
    expect(decimalFromMinor("-1234")).toBe("-12.34");
    expect(decimalFromMinor("9223372036854775807")).toBe("92233720368547758.07");
  });

  it("lists the business dates of a range and refuses more than the limit or a reversed range", () => {
    expect(businessDatesBetween("2026-10-30", "2026-11-02", 31)).toEqual([
      "2026-10-30",
      "2026-10-31",
      "2026-11-01",
      "2026-11-02",
    ]);
    expect(() => businessDatesBetween("2026-10-14", "2026-10-13", 31)).toThrow();
    expect(() => businessDatesBetween("2026-09-01", "2026-10-14", 31)).toThrow();
  });

  it("DEC-DINE-IN-PAY-LATER (decision 4): a table written off unpaid stays on its own line, never collected", () => {
    const view = computeStoreSalesReport({
      ...today,
      unpaidWriteOffs: [{ amountMinor: 537n, decidedAt: "2026-10-14T21:00:00.000Z" }],
    });
    const plain = computeStoreSalesReport(today);
    expect(view.summary.unpaidWriteOffCount).toBe(1);
    expect(view.summary.unpaidWriteOffMinor).toBe("537");
    expect(view.days[0]?.summary.unpaidWriteOffMinor).toBe("537");
    expect(
      view.byOrderType.find((entry) => entry.orderType === "DineIn")?.unpaidWriteOffMinor,
    ).toBe("537");
    // Not collected: takings, sales and the settlement match are unchanged.
    expect(view.summary.collectedMinor).toBe(plain.summary.collectedMinor);
    expect(view.summary.grossSalesMinor).toBe(plain.summary.grossSalesMinor);
    const csv = storeSalesReportCsv(view, "summary").slice(1).trimEnd().split("\r\n");
    expect(csv[1]?.includes(",1,5.37,0,0.00,CAD,")).toBe(true);
    // A write-off outside the period's days is refused (never silently dropped).
    expect(() =>
      computeStoreSalesReport({
        ...today,
        unpaidWriteOffs: [{ amountMinor: 1n, decidedAt: "2020-01-01T00:00:00.000Z" }],
      }),
    ).toThrow();
  });
  it("WP-2423 M163: money taken back is its own line by method, on the day recorded, so the drawer and machine reconcile", () => {
    const plain = computeStoreSalesReport(today);
    const view = computeStoreSalesReport({
      ...today,
      moneyTakenBack: [
        {
          orderReference: ref(400),
          method: "Cash",
          amountMinor: 500n,
          recordedAt: "2026-10-14T21:00:00.000Z",
        },
        {
          orderReference: ref(400),
          method: "CardMachine",
          amountMinor: 125n,
          recordedAt: "2026-10-14T21:05:00.000Z",
        },
      ],
    });
    expect(view.summary.moneyTakenBackCount).toBe(2);
    expect(view.summary.moneyTakenBackMinor).toBe("625");
    const byChannel = (c: string) => view.byChannel.find((entry) => entry.channel === c);
    expect(byChannel("Cash")?.moneyTakenBackMinor).toBe("500");
    expect(byChannel("CardMachine")?.moneyTakenBackMinor).toBe("125");
    expect(byChannel("Online")?.moneyTakenBackMinor).toBe("0");
    expect(view.days[0]?.summary.moneyTakenBackMinor).toBe("625");
    // Not a sale and not less refunds: takings, refunds, net and the settlement match unchanged.
    expect(view.summary.collectedMinor).toBe(plain.summary.collectedMinor);
    expect(view.summary.refundsMinor).toBe(plain.summary.refundsMinor);
    expect(view.summary.netCollectedMinor).toBe(plain.summary.netCollectedMinor);
    expect(view.reconciliation.matchesSettlement).toBe(plain.reconciliation.matchesSettlement);
    const csv = storeSalesReportCsv(view, "summary").slice(1).trimEnd().split("\r\n");
    // Appended after every earlier column, so accounting imports keep their columns.
    // (Batch 70's paper slip difference columns come after them: none here.)
    expect(csv[1]?.endsWith(",6.25,5.00,1.25,0.00,0.00,0.00")).toBe(true);
    // Outside the period's days it is refused (never silently dropped).
    expect(() =>
      computeStoreSalesReport({
        ...today,
        moneyTakenBack: [
          {
            orderReference: ref(400),
            method: "Cash",
            amountMinor: 1n,
            recordedAt: "2020-01-01T00:00:00.000Z",
          },
        ],
      }),
    ).toThrow();
  });
  it("WP-2423 batch 70 review: a paper slip that took another amount is its own signed line by method, on the day taken", () => {
    const plain = computeStoreSalesReport(today);
    const view = computeStoreSalesReport({
      ...today,
      paperSlipDifferences: [
        {
          orderReference: ref(400),
          method: "CardMachine",
          amountMinor: 150n,
          takenAt: "2026-10-14T20:00:00.000Z",
        },
        {
          orderReference: ref(400),
          method: "Cash",
          amountMinor: -550n,
          takenAt: "2026-10-14T20:30:00.000Z",
        },
      ],
    });
    expect(view.summary.paperSlipDifferenceCount).toBe(2);
    expect(view.summary.paperSlipDifferenceMinor).toBe("-400");
    const byChannel = (c: string) => view.byChannel.find((entry) => entry.channel === c);
    expect(byChannel("CardMachine")?.paperSlipDifferenceMinor).toBe("150");
    expect(byChannel("Cash")?.paperSlipDifferenceMinor).toBe("-550");
    expect(byChannel("Online")?.paperSlipDifferenceMinor).toBe("0");
    expect(view.days[0]?.summary.paperSlipDifferenceMinor).toBe("-400");
    // The orders' sales, takings, refunds and net are unchanged (the payment is the order's).
    expect(view.summary.collectedMinor).toBe(plain.summary.collectedMinor);
    expect(view.summary.netSalesMinor).toBe(plain.summary.netSalesMinor);
    expect(view.summary.netCollectedMinor).toBe(plain.summary.netCollectedMinor);
    expect(view.reconciliation.matchesSettlement).toBe(plain.reconciliation.matchesSettlement);
    const csv = storeSalesReportCsv(view, "summary").slice(1).trimEnd().split("\r\n");
    expect(
      csv[0]?.endsWith(
        ",paper_slip_difference,cash_paper_slip_difference,card_machine_paper_slip_difference",
      ),
    ).toBe(true);
    // Appended after every earlier column, so accounting imports keep their columns.
    expect(csv[1]?.endsWith(",0.00,0.00,0.00,-4.00,-5.50,1.50")).toBe(true);
    // Outside the period's days, or a zero difference, it is refused (never silently dropped).
    for (const difference of [
      { amountMinor: 1n, takenAt: "2020-01-01T00:00:00.000Z" },
      { amountMinor: 0n, takenAt: "2026-10-14T20:00:00.000Z" },
    ])
      expect(() =>
        computeStoreSalesReport({
          ...today,
          paperSlipDifferences: [{ orderReference: ref(400), method: "Cash", ...difference }],
        }),
      ).toThrow();
  });
  it("DEC-DINE-IN-PAY-LATER: a table paid in cash is one payment over its rounds, rounding apart", () => {
    const tableOrder = order(900, "DineIn", "Qr", [p0Items, c1Items]);
    const key = (line: number) => ref(950) + ":" + String(line);
    const round1 = total(p0Items),
      round2 = total(c1Items);
    const lines: StoreSalesPayment[] = [
      {
        channel: "Cash",
        paymentIntentReference: key(1),
        orderReference: ref(900),
        orderBatchReference: ref(910),
        orderAllocationMinor: round1,
        tipMinor: 0n,
        totalMinor: round1,
        roundingMinor: 0n,
        paymentCount: 1,
        takenAt: "2026-10-14T20:00:00.000Z",
      },
      {
        channel: "Cash",
        paymentIntentReference: key(2),
        orderReference: ref(900),
        orderBatchReference: ref(911),
        orderAllocationMinor: round2,
        tipMinor: 300n,
        totalMinor: round2 + 300n,
        roundingMinor: 2n,
        paymentCount: 0,
        takenAt: "2026-10-14T20:00:00.000Z",
      },
    ];
    const taken = round1 + round2 + 302n;
    const view = computeStoreSalesReport({
      ...today,
      orders: [tableOrder],
      payments: lines,
      refundedPayments: [],
      refunds: [
        {
          channel: "Cash",
          kind: "Cash",
          refundReference: ref(960),
          orderReference: ref(900),
          paymentIntentReference: key(2),
          amountMinor: 500n,
          refundedAt: "2026-10-14T21:00:00.000Z",
          items: null,
        },
      ],
      settlement: {
        onlineCaptured: { count: 0, amountMinor: 0n },
        onlineRefunded: { count: 0, amountMinor: 0n },
        cardMachineTaken: { count: 0, amountMinor: 0n, tipMinor: 0n },
        cardMachineRefunded: { count: 0, amountMinor: 0n },
        cashTaken: { count: 1, amountMinor: taken, tipMinor: 300n, roundingMinor: 2n },
        cashRefunded: { count: 1, amountMinor: 500n },
      },
    });
    const cash = view.byChannel.find((row) => row.channel === "Cash");
    expect(cash).toMatchObject({
      paymentCount: 1,
      orderCount: 1,
      collectedMinor: taken.toString(),
      tipsMinor: "300",
      cashRoundingMinor: "2",
      refundsMinor: "500",
    });
    expect(view.reconciliation.matchesSettlement).toBe(true);
    // A settlement that took a different amount in cash would not agree.
    expect(
      computeStoreSalesReport({
        ...today,
        orders: [tableOrder],
        payments: lines,
        refundedPayments: [],
        refunds: [],
        settlement: {
          onlineCaptured: { count: 0, amountMinor: 0n },
          onlineRefunded: { count: 0, amountMinor: 0n },
          cardMachineTaken: { count: 0, amountMinor: 0n, tipMinor: 0n },
          cardMachineRefunded: { count: 0, amountMinor: 0n },
          cashTaken: { count: 1, amountMinor: taken + 5n, tipMinor: 300n, roundingMinor: 2n },
          cashRefunded: { count: 0, amountMinor: 0n },
        },
      }).reconciliation.matchesSettlement,
    ).toBe(false);
    expect(storeSalesReportCsv(view, "summary").split("\r\n")[0]).toContain("cash_collected");
  });
  it("WP-2423 M52/M131: a counter order paid in cash is cash; a dish given back in nickels keeps its sales and tax", () => {
    const counter = order(400, "Pickup", "Pos", [c1Items]);
    const latte = c1Items[0] ?? fail();
    // $4.52 with tax and a $0.50 tip: $5.02, $5.00 in cash (rounded down 2 cents).
    const paid: StoreSalesPayment = {
      ...payment("CardMachine", 400, 0, c1Items, 50, "2026-10-14T16:30:00.000Z"),
      channel: "Cash",
      roundingMinor: -2n,
    };
    const view = computeStoreSalesReport({
      ...today,
      orders: [counter],
      payments: [paid],
      refundedPayments: [],
      refunds: [
        // The latte ($4.52) goes back as $4.50 in cash.
        {
          channel: "Cash",
          kind: "Cash",
          refundReference: ref(961),
          orderReference: paid.orderReference,
          paymentIntentReference: paid.paymentIntentReference,
          amountMinor: 450n,
          refundedAt: "2026-10-14T17:00:00.000Z",
          items: [
            {
              orderItemReference: latte.orderItemReference,
              unitCount: 1,
              netMinor: 400n,
              taxMinor: 52n,
              tipMinor: 0n,
              serviceChargeMinor: 0n,
            },
          ],
        },
      ],
      settlement: {
        onlineCaptured: { count: 0, amountMinor: 0n },
        onlineRefunded: { count: 0, amountMinor: 0n },
        cardMachineTaken: { count: 0, amountMinor: 0n, tipMinor: 0n },
        cardMachineRefunded: { count: 0, amountMinor: 0n },
        cashTaken: { count: 1, amountMinor: 500n, tipMinor: 50n, roundingMinor: -2n },
        cashRefunded: { count: 1, amountMinor: 450n },
      },
    });
    const cash = view.byChannel.find((row) => row.channel === "Cash");
    expect(cash).toMatchObject({
      paymentCount: 1,
      collectedMinor: "500",
      tipsMinor: "50",
      cashRoundingMinor: "-2",
      refundsMinor: "450",
    });
    expect(view.summary.refunds).toMatchObject({
      salesMinor: "400",
      taxMinor: "52",
      cashRoundingMinor: "-2",
    });
    expect(view.reconciliation.matchesSettlement).toBe(true);
  });
  it("WP-2423 item 8 ① segment 2: a manager's comp is its own line, off net sales and tax, in the export", () => {
    // Two dishes; the second (10.00 + 1.30 tax) comped in full before the table paid in cash.
    const kept = item(sku.latteLarge, 1, 1000);
    const comped = {
      ...item(sku.muffin, 1, 1000),
      compMinor: 1000n,
      taxMinor: 0n,
      totalMinor: 0n,
      taxComponents: [{ code: "SYNTHETIC_TAX", amountMinor: 0n }],
    };
    const tableOrder = order(901, "DineIn", "Qr", [[kept, comped]]);
    const paid = kept.totalMinor;
    const view = computeStoreSalesReport({
      ...today,
      orders: [tableOrder],
      payments: [
        {
          channel: "Cash",
          paymentIntentReference: ref(951) + ":1",
          orderReference: ref(901),
          orderBatchReference: ref(911),
          orderAllocationMinor: paid,
          tipMinor: 0n,
          totalMinor: paid,
          roundingMinor: 0n,
          paymentCount: 1,
          takenAt: "2026-10-14T20:00:00.000Z",
        },
      ],
      refundedPayments: [],
      refunds: [],
      settlement: {
        onlineCaptured: { count: 0, amountMinor: 0n },
        onlineRefunded: { count: 0, amountMinor: 0n },
        cardMachineTaken: { count: 0, amountMinor: 0n, tipMinor: 0n },
        cardMachineRefunded: { count: 0, amountMinor: 0n },
        cashTaken: { count: 1, amountMinor: paid, tipMinor: 0n, roundingMinor: 0n },
        cashRefunded: { count: 0, amountMinor: 0n },
      },
    });
    expect(view.summary).toMatchObject({
      grossSalesMinor: "2000",
      compCount: 1,
      compsMinor: "1000",
      netSalesMinor: "1000",
      taxMinor: kept.taxMinor.toString(),
      collectedMinor: paid.toString(),
      unmatchedPaymentCount: 0,
    });
    expect(view.reconciliation.matchesSettlement).toBe(true);
    const muffin = view.items.find((row) => row.compsMinor === "1000");
    expect(muffin).toMatchObject({ grossSalesMinor: "1000", netSalesMinor: "0" });
    const [header, row] = storeSalesReportCsv(view, "summary").split("\r\n");
    const columns = (header ?? "").split(",");
    const values = (row ?? "").split(",");
    expect(values[columns.indexOf("comps_and_discounts_by_manager")]).toBe("10.00");
    expect(values[columns.indexOf("comps_and_discounts_count")]).toBe("1");
    expect(storeSalesReportCsv(view, "items").split("\r\n")[0]).toContain(
      "comps_and_discounts_by_manager",
    );
  });
  it("b64 (v15 b62 live): a comp counts the portions it covered, never one line as one dish", () => {
    const counted = (comped: StoreSalesOrderItem, kept: StoreSalesOrderItem) => {
      const paid = kept.totalMinor + comped.totalMinor;
      return computeStoreSalesReport({
        ...today,
        orders: [order(902, "DineIn", "Qr", [[kept, comped]])],
        payments: [
          {
            channel: "Cash",
            paymentIntentReference: ref(952) + ":1",
            orderReference: ref(902),
            orderBatchReference: ref(912),
            orderAllocationMinor: paid,
            tipMinor: 0n,
            totalMinor: paid,
            roundingMinor: 0n,
            paymentCount: 1,
            takenAt: "2026-10-14T20:00:00.000Z",
          },
        ],
        refundedPayments: [],
        refunds: [],
        settlement: {
          onlineCaptured: { count: 0, amountMinor: 0n },
          onlineRefunded: { count: 0, amountMinor: 0n },
          cardMachineTaken: { count: 0, amountMinor: 0n, tipMinor: 0n },
          cardMachineRefunded: { count: 0, amountMinor: 0n },
          cashTaken: { count: 1, amountMinor: paid, tipMinor: 0n, roundingMinor: 0n },
          cashRefunded: { count: 0, amountMinor: 0n },
        },
      }).summary.compCount;
    };
    const kept = item(sku.latteLarge, 1, 1000);
    // Two bowls on one line, both comped at once (the line's whole comp).
    const whole = {
      ...item(sku.muffin, 2, 2000),
      compMinor: 2000n,
      taxMinor: 0n,
      totalMinor: 0n,
      taxComponents: [{ code: "SYNTHETIC_TAX", amountMinor: 0n }],
    };
    expect(counted({ ...whole, compQuantity: 2 }, kept)).toBe(2);
    // A whole-line comp the source sends without its portions (an older source) is the line.
    expect(counted(whole, kept)).toBe(2);
    // One of the two bowls comped: 1.
    const one = {
      ...item(sku.muffin, 2, 2000),
      compMinor: 1000n,
      compQuantity: 1,
      taxMinor: 130n,
      totalMinor: 1130n,
      taxComponents: [{ code: "SYNTHETIC_TAX", amountMinor: 130n }],
    };
    expect(counted(one, kept)).toBe(1);
  });
  it("WP-2423 item 8 ① segment 2: a round comped in full (no payment line) still counts, on the day it was comped", () => {
    // v15 2026-10-27: round 1 (latte) paid in cash; round 2 (one mocha) comped in full, owing 0.
    const latte = item(sku.latteLarge, 1, 1000);
    const mocha = {
      ...item(sku.muffin, 1, 475),
      compMinor: 475n,
      taxMinor: 0n,
      totalMinor: 0n,
      taxComponents: [{ code: "SYNTHETIC_TAX", amountMinor: 0n }],
    };
    const tableOrder = order(902, "DineIn", "Qr", [[latte], [mocha]]);
    const input: StoreSalesReportInput = {
      ...today,
      orders: [tableOrder],
      payments: [
        {
          channel: "Cash" as const,
          paymentIntentReference: ref(952) + ":1",
          orderReference: ref(902),
          orderBatchReference: ref(912),
          orderAllocationMinor: latte.totalMinor,
          tipMinor: 0n,
          totalMinor: latte.totalMinor,
          roundingMinor: 0n,
          paymentCount: 1,
          takenAt: "2026-10-14T20:00:00.000Z",
        },
      ],
      refundedPayments: [],
      refunds: [],
      settlement: {
        onlineCaptured: { count: 0, amountMinor: 0n },
        onlineRefunded: { count: 0, amountMinor: 0n },
        cardMachineTaken: { count: 0, amountMinor: 0n, tipMinor: 0n },
        cardMachineRefunded: { count: 0, amountMinor: 0n },
        cashTaken: { count: 1, amountMinor: latte.totalMinor, tipMinor: 0n, roundingMinor: 0n },
        cashRefunded: { count: 0, amountMinor: 0n },
      },
      priceReductions: [
        {
          orderReference: ref(902),
          orderBatchReference: ref(913),
          decidedAt: "2026-10-14T19:30:00.000Z",
        },
      ],
    };
    const view = computeStoreSalesReport(input);
    expect(view.summary).toMatchObject({
      grossSalesMinor: "1475",
      compCount: 1,
      compsMinor: "475",
      netSalesMinor: "1000",
      collectedMinor: latte.totalMinor.toString(),
      unmatchedPaymentCount: 0,
    });
    expect(view.items.find((row) => row.compsMinor === "475")).toMatchObject({
      quantitySold: 1,
      grossSalesMinor: "475",
      netSalesMinor: "0",
    });
    expect(view.reconciliation.matchesSettlement).toBe(true);
    // Without the comps decided in the range, the mocha would vanish from the sales.
    expect(computeStoreSalesReport({ ...input, priceReductions: [] }).summary).toMatchObject({
      grossSalesMinor: "1000",
      compCount: 0,
    });
  });
  it("v15 M130/M45/M162: points are their own line, comps show their tax, an amount refund gives back its tax", () => {
    // A table paid in cash: a manager comped $2.00 off the latte (and its $0.26 tax); a member's
    // points paid $1.00 of the muffin (and its $0.13 tax). Then $3.00 was given back for a mistake.
    const latte = {
      ...item(sku.latteLarge, 1, 1000),
      compMinor: 200n,
      compTaxMinor: 26n,
      taxMinor: 104n,
      totalMinor: 904n,
      taxComponents: [{ code: "SYNTHETIC_TAX", amountMinor: 104n }],
    };
    const muffinLine = {
      ...item(sku.muffin, 1, 500),
      pointsMinor: 100n,
      pointsTaxMinor: 13n,
      taxMinor: 52n,
      totalMinor: 452n,
      taxComponents: [{ code: "SYNTHETIC_TAX", amountMinor: 52n }],
    };
    const tableOrder = order(903, "DineIn", "Qr", [[latte, muffinLine]]);
    const paid = {
      channel: "Cash" as const,
      paymentIntentReference: ref(953) + ":1",
      orderReference: ref(903),
      orderBatchReference: ref(913),
      orderAllocationMinor: 1356n,
      tipMinor: 0n,
      totalMinor: 1356n,
      roundingMinor: 0n,
      paymentCount: 1 as const,
      takenAt: "2026-10-14T20:00:00.000Z",
    };
    const view = computeStoreSalesReport({
      ...today,
      orders: [tableOrder],
      payments: [paid],
      refundedPayments: [],
      refunds: [
        {
          channel: "Cash",
          kind: "Cash",
          refundReference: ref(703),
          orderReference: ref(903),
          paymentIntentReference: paid.paymentIntentReference,
          amountMinor: 300n,
          refundedAt: "2026-10-14T21:00:00.000Z",
          items: null,
        },
      ],
      settlement: {
        onlineCaptured: { count: 0, amountMinor: 0n },
        onlineRefunded: { count: 0, amountMinor: 0n },
        cardMachineTaken: { count: 0, amountMinor: 0n, tipMinor: 0n },
        cardMachineRefunded: { count: 0, amountMinor: 0n },
        cashTaken: { count: 1, amountMinor: 1356n, tipMinor: 0n, roundingMinor: 0n },
        cashRefunded: { count: 1, amountMinor: 300n },
      },
      priceReductions: [],
    });
    expect(view.summary).toMatchObject({
      grossSalesMinor: "1500",
      compCount: 1,
      compsMinor: "200",
      compsWithTaxMinor: "226",
      pointsCount: 1,
      pointsUsedMinor: "100",
      netSalesMinor: "1200",
      taxMinor: "156",
      refundsMinor: "300",
      // What is left is shared out by largest remainder: sales 265, tax 35, no tip.
      refunds: { salesMinor: "265", taxMinor: "35", tipsMinor: "0", notItemizedMinor: "0" },
      netSalesAfterRefundsMinor: "935",
      taxAfterRefundsMinor: "121",
    });
    expect(view.pointsUsedMinor).toBe("100");
    expect(view.reconciliation.matchesSettlement).toBe(true);
    expect(view.items.find((row) => row.name === "Muffin")).toMatchObject({
      compsMinor: "0",
      pointsUsedMinor: "100",
      netSalesMinor: "400",
    });
    // A second refund of exactly what is left now matches the whole remainder (no double count).
    const rest = computeStoreSalesReport({
      ...today,
      orders: [tableOrder],
      payments: [paid],
      refundedPayments: [],
      refunds: [
        {
          channel: "Cash",
          kind: "Cash",
          refundReference: ref(703),
          orderReference: ref(903),
          paymentIntentReference: paid.paymentIntentReference,
          amountMinor: 300n,
          refundedAt: "2026-10-14T21:00:00.000Z",
          items: null,
        },
        {
          channel: "Cash",
          kind: "Cash",
          refundReference: ref(704),
          orderReference: ref(903),
          paymentIntentReference: paid.paymentIntentReference,
          amountMinor: 1056n,
          refundedAt: "2026-10-14T21:30:00.000Z",
          items: null,
        },
      ],
      settlement: {
        onlineCaptured: { count: 0, amountMinor: 0n },
        onlineRefunded: { count: 0, amountMinor: 0n },
        cardMachineTaken: { count: 0, amountMinor: 0n, tipMinor: 0n },
        cardMachineRefunded: { count: 0, amountMinor: 0n },
        cashTaken: { count: 1, amountMinor: 1356n, tipMinor: 0n, roundingMinor: 0n },
        cashRefunded: { count: 2, amountMinor: 1356n },
      },
      priceReductions: [],
    });
    expect(rest.summary).toMatchObject({
      refunds: { salesMinor: "1200", taxMinor: "156", notItemizedMinor: "0" },
      netSalesAfterRefundsMinor: "0",
      taxAfterRefundsMinor: "0",
    });
    const [header, line] = storeSalesReportCsv(view, "summary").split("\r\n");
    const columns = (header ?? "").split(",");
    const values = (line ?? "").split(",");
    expect(values[columns.indexOf("points_used")]).toBe("1.00");
    expect(values[columns.indexOf("comps_and_discounts_by_manager")]).toBe("2.00");
    expect(values[columns.indexOf("refunded_tax")]).toBe("0.35");
    expect(values[columns.indexOf("tax_after_refunds")]).toBe("1.21");
    expect(values[columns.indexOf("net_sales_after_refunds")]).toBe("9.35");
    // The columns an accountant already imports keep their places; new ones come after them.
    expect(columns.indexOf("points_used")).toBeGreaterThan(columns.indexOf("currency"));
  });
  describe("v15 M162: a table refund is shared over every round of the bill", () => {
    // A table of two rounds paid at the end: a latte ($11.30 with tax), then two muffins ($7.91).
    const roundA = [item(sku.latteLarge, 1, 1000)];
    const roundB = [item(sku.muffin, 2, 700)];
    const tableOrder = order(904, "DineIn", "Qr", [roundA, roundB]);
    const settlementReference = ref(964);
    const line = (
      index: number,
      items: readonly StoreSalesOrderItem[],
      channel: "Cash" | "CardMachine",
      tip: bigint,
      rounding: bigint,
    ): StoreSalesPayment => ({
      channel,
      paymentIntentReference: settlementReference + ":" + String(index + 1),
      orderReference: ref(904),
      orderBatchReference: ref(904 + 10 + index),
      orderAllocationMinor: total(items),
      tipMinor: tip,
      totalMinor: total(items) + tip,
      roundingMinor: rounding,
      paymentCount: index === 0 ? 1 : 0,
      takenAt: "2026-10-14T20:00:00.000Z",
      tableSettlementReference: settlementReference,
    });
    const tableRefund = (
      channel: "Cash" | "CardMachine",
      amountMinor: bigint,
      n: number,
    ): StoreSalesRefund => ({
      channel,
      kind: channel,
      refundReference: ref(n),
      orderReference: ref(904),
      // Keyed to the Order's last round line, as the ledger records it.
      paymentIntentReference: settlementReference + ":2",
      amountMinor,
      refundedAt: "2026-10-14T21:00:00.000Z",
      items: null,
      tableSettlementReference: settlementReference,
    });
    const report = (
      channel: "Cash" | "CardMachine",
      tip: bigint,
      rounding: bigint,
      refunds: StoreSalesRefund[],
    ) => {
      const lines = [line(0, roundA, channel, 0n, 0n), line(1, roundB, channel, tip, rounding)];
      const taken = lines.reduce((sum, l) => sum + l.totalMinor + l.roundingMinor, 0n);
      const refunded = {
        count: refunds.length,
        amountMinor: refunds.reduce((sum, r) => sum + r.amountMinor, 0n),
      };
      const none = { count: 0, amountMinor: 0n };
      return computeStoreSalesReport({
        ...today,
        orders: [tableOrder],
        payments: lines,
        refundedPayments: [],
        refunds,
        settlement: {
          onlineCaptured: none,
          onlineRefunded: none,
          cardMachineTaken:
            channel === "CardMachine"
              ? { count: 1, amountMinor: taken, tipMinor: tip }
              : { count: 0, amountMinor: 0n, tipMinor: 0n },
          cardMachineRefunded: channel === "CardMachine" ? refunded : none,
          cashTaken:
            channel === "Cash"
              ? { count: 1, amountMinor: taken, tipMinor: tip, roundingMinor: rounding }
              : { count: 0, amountMinor: 0n, tipMinor: 0n, roundingMinor: 0n },
          cashRefunded: channel === "Cash" ? refunded : none,
        },
        priceReductions: [],
      });
    };
    it("a full refund of a two-round table gives back every round's sales, tax and tip", () => {
      const view = report("CardMachine", 100n, 0n, [tableRefund("CardMachine", 2021n, 705)]);
      expect(view.summary).toMatchObject({
        netSalesMinor: "1700",
        taxMinor: "221",
        refundsMinor: "2021",
        refunds: {
          salesMinor: "1700",
          taxMinor: "221",
          tipsMinor: "100",
          notItemizedMinor: "0",
          cashRoundingMinor: "0",
        },
        netSalesAfterRefundsMinor: "0",
        taxAfterRefundsMinor: "0",
      });
      expect(view.items.find((row) => row.name === "Latte — Large")).toMatchObject({
        refundedQuantity: 1,
        netAfterRefundsMinor: "0",
      });
      expect(view.reconciliation.matchesSettlement).toBe(true);
    });
    it("an amount larger than the last round is shared over both rounds, with its tax", () => {
      const view = report("CardMachine", 100n, 0n, [tableRefund("CardMachine", 1500n, 706)]);
      const refunds = view.summary.refunds;
      expect(refunds.notItemizedMinor).toBe("0");
      expect(BigInt(refunds.taxMinor)).toBeGreaterThan(0n);
      expect(
        BigInt(refunds.salesMinor) + BigInt(refunds.taxMinor) + BigInt(refunds.tipsMinor),
      ).toBe(1500n);
      // Both rounds' dishes give back their share, not only the last round's muffins.
      const latte = view.items.find((row) => row.name === "Latte — Large");
      const muffins = view.items.find((row) => row.name === "Muffin");
      expect(BigInt(latte?.refundsMinor ?? "0")).toBeGreaterThan(0n);
      expect(BigInt(muffins?.refundsMinor ?? "0")).toBeGreaterThan(0n);
      expect(latte?.refundedQuantity).toBe(0);
      // A later refund of exactly what is left is a full refund (no double count).
      const rest = report("CardMachine", 100n, 0n, [
        tableRefund("CardMachine", 1500n, 706),
        { ...tableRefund("CardMachine", 521n, 707), refundedAt: "2026-10-14T21:30:00.000Z" },
      ]);
      expect(rest.summary).toMatchObject({
        refunds: { salesMinor: "1700", taxMinor: "221", tipsMinor: "100", notItemizedMinor: "0" },
        netSalesAfterRefundsMinor: "0",
        taxAfterRefundsMinor: "0",
      });
    });
    it("a full cash refund with its rounding leaves no sales or tax, whichever way it rounded", () => {
      // $20.21 rounded down to $20.20 and handed back in full.
      const down = report("Cash", 100n, -1n, [tableRefund("Cash", 2020n, 708)]);
      expect(down.summary).toMatchObject({
        refundsMinor: "2020",
        refunds: {
          salesMinor: "1700",
          taxMinor: "221",
          tipsMinor: "100",
          notItemizedMinor: "0",
          cashRoundingMinor: "-1",
        },
        netSalesAfterRefundsMinor: "0",
        taxAfterRefundsMinor: "0",
      });
      expect(down.reconciliation.matchesSettlement).toBe(true);
      // $19.21 rounded up to $19.25 and handed back in full.
      const up = report("Cash", 0n, 4n, [tableRefund("Cash", 1925n, 709)]);
      expect(up.summary).toMatchObject({
        refundsMinor: "1925",
        refunds: {
          salesMinor: "1700",
          taxMinor: "221",
          tipsMinor: "0",
          notItemizedMinor: "0",
          cashRoundingMinor: "4",
        },
        netSalesAfterRefundsMinor: "0",
        taxAfterRefundsMinor: "0",
      });
      // A part handed back first, then the rest with the rounding: still nothing left.
      const parts = report("Cash", 0n, 4n, [
        tableRefund("Cash", 1000n, 710),
        { ...tableRefund("Cash", 925n, 711), refundedAt: "2026-10-14T21:30:00.000Z" },
      ]);
      expect(parts.summary).toMatchObject({
        refunds: { notItemizedMinor: "0", cashRoundingMinor: "4" },
        netSalesAfterRefundsMinor: "0",
        taxAfterRefundsMinor: "0",
      });
    });
  });
});

describe("b66: what Settlement counts that Reports lists apart (v15 b65 live, TM2 Nov 25/26)", () => {
  const withCancelled = (references: readonly string[]) => ({
    ...today,
    orders: today.orders.map((o) =>
      references.includes(o.orderReference) ? { ...o, cancelled: true as const } : o,
    ),
  });

  it("names, by payment method, the same orders and money the report leaves out", () => {
    const input = withCancelled([c2.orderReference]);
    const report = computeStoreSalesReport(input);
    expect(storeSalesLeftOutByChannel(input)).toEqual([
      { channel: "CardMachine", orderCount: 1, amountMinor: 396n, cashRoundingMinor: 0n },
    ]);
    const machine = report.byChannel.find((entry) => entry.channel === "CardMachine");
    expect(machine).toMatchObject({ cancelledInFullCount: 1, cancelledInFullMinor: "396" });
    // Settlement's taken and refunded on that method read exactly that much more; net the same.
    expect(BigInt(machine?.collectedMinor ?? "0") + 396n).toBe(
      today.settlement.cardMachineTaken.amountMinor,
    );
    expect(BigInt(report.summary.netCollectedMinor)).toBe(
      today.settlement.onlineCaptured.amountMinor +
        today.settlement.cardMachineTaken.amountMinor -
        today.settlement.onlineRefunded.amountMinor -
        today.settlement.cardMachineRefunded.amountMinor,
    );
  });

  it("b77: names the cash rounding a same-day cancelled cash round took and handed back", () => {
    // v15 b76 live, DEMO Store 2 Dec 1 (TEST): a $7.77 table round taken in cash as $7.75,
    // cancelled when the guests left and $7.75 given back; and a $8.23 counter sale taken as $8.25.
    const cancelledItems = [item(sku.latteLarge, 1, 688)];
    const keptItems = [item(sku.muffin, 1, 728)];
    expect([total(cancelledItems), total(keptItems)]).toEqual([777n, 823n]);
    const cancelledOrder = {
      ...order(600, "DineIn", "Qr", [cancelledItems]),
      cancelled: true as const,
    };
    const keptOrder = order(700, "Pickup", "Pos", [keptItems]);
    const cash = (n: number, items: readonly StoreSalesOrderItem[], rounding: bigint) => ({
      ...payment("CardMachine", n, 0, items, 0, "2026-10-14T17:00:00.000Z"),
      channel: "Cash" as const,
      roundingMinor: rounding,
    });
    const cancelledPayment = cash(600, cancelledItems, -2n);
    const keptPayment = cash(700, keptItems, 2n);
    const input: StoreSalesReportInput = {
      ...today,
      orders: [cancelledOrder, keptOrder],
      payments: [cancelledPayment, keptPayment],
      refundedPayments: [],
      refunds: [
        {
          channel: "Cash",
          kind: "Cash",
          refundReference: ref(962),
          orderReference: cancelledPayment.orderReference,
          paymentIntentReference: cancelledPayment.paymentIntentReference,
          amountMinor: 775n,
          refundedAt: "2026-10-14T17:30:00.000Z",
          items: null,
        },
      ],
      settlement: {
        onlineCaptured: { count: 0, amountMinor: 0n },
        onlineRefunded: { count: 0, amountMinor: 0n },
        cardMachineTaken: { count: 0, amountMinor: 0n, tipMinor: 0n },
        cardMachineRefunded: { count: 0, amountMinor: 0n },
        cashTaken: { count: 2, amountMinor: 1600n, tipMinor: 0n, roundingMinor: 0n },
        cashRefunded: { count: 1, amountMinor: 775n },
      },
    };
    expect(storeSalesLeftOutByChannel(input)).toEqual([
      { channel: "Cash", orderCount: 1, amountMinor: 775n, cashRoundingMinor: -2n },
    ]);
    const report = computeStoreSalesReport(input);
    const inReports = report.byChannel.find((entry) => entry.channel === "Cash");
    // Reports counts the kept sale only: +$0.02 of rounding, and no refund.
    expect(inReports).toMatchObject({ cashRoundingMinor: "2", refundsMinor: "0" });
    expect(inReports?.refunds.cashRoundingMinor).toBe("0");
    // Settlement's payments say $0.00 of rounding (−$0.02 + $0.02). Less what Reports says the
    // refunds handed back and less what went back with the order listed apart: +$0.02, the
    // rounding inside Net cash $8.25 ($8.23 of sales and tax).
    expect(
      input.settlement.cashTaken.roundingMinor -
        BigInt(inReports?.refunds.cashRoundingMinor ?? "x") -
        -2n,
    ).toBe(2n);
    expect(
      BigInt(report.summary.netSalesAfterRefundsMinor) +
        BigInt(report.summary.taxAfterRefundsMinor) +
        2n,
    ).toBe(input.settlement.cashTaken.amountMinor - input.settlement.cashRefunded.amountMinor);
  });

  it("says nothing on a day the report leaves nothing out", () => {
    // Refunded in full but never cancelled: still a sale and a refund on both pages.
    expect(storeSalesLeftOutByChannel(today)).toEqual([]);
    expect(computeStoreSalesReport(today).summary.cancelledInFullCount).toBe(0);
  });

  it("reads Orders only for payments given back in full the day they were taken", () => {
    // c2 (counter, given back the same day) is the only candidate: p1 was given back in part,
    // p0 was taken the day before.
    expect(storeSalesCancelledInFullCandidates(today)).toEqual([c2.orderReference]);
    // An order not cancelled by the Store is not left out, whatever its money did.
    const candidates = storeSalesCancelledInFullCandidates(today);
    const orders = today.orders.filter((o) => candidates.includes(o.orderReference));
    expect(storeSalesLeftOutByChannel({ ...today, orders })).toEqual([]);
  });
});
