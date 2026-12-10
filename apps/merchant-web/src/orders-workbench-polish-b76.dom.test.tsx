// @vitest-environment jsdom
/**
 * Batch 76 polish (Owner 2026-12-01 "小问题集中修"): the Orders page's list, side panel, full page
 * and take-payment panel, item by item from the polish backlog. The read shapes are the API's,
 * parsed by the real client (TEST-only data); every case below failed before its fix.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cardMachineRoundsText,
  CompRecordsNote,
  CurrentOrderLines,
  OnlineRefundNote,
  orderAmountNote,
  orderRecordRows,
  orderRefundRows,
  ordersSummaryParts,
  PaperSlipDifferenceNote,
  paymentDueText,
  statusTabCount,
  stoppedPhoneRoundGuidance,
} from "./CurrentOrderQueuePage.js";
import {
  parseCurrentOrderDetail,
  parseCurrentOrderQueue,
  type CurrentOrderDetail,
} from "./current-order-queue-client.js";
import {
  currentOrderDetailFixture,
  currentOrderQueueFixture,
  CURRENT_ORDER_REFS,
} from "./current-order-queue.fixtures.js";
import { paymentWindowNotice } from "./counter-payment.js";
import { setLanguageForTest } from "./i18n/i18n.js";
import { PhonePaymentStoppedContext, StaffRoundPaymentAction } from "./StaffRoundPaymentAction.js";
import { roundWhen } from "./StoreTime.js";
import { mount, settle } from "./dom-test-kit.fixture.js";

const id = (n: number) => `01a76000-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
afterEach(() => {
  setLanguageForTest("en");
  document.body.innerHTML = "";
});
const plain = (text: string | null | undefined) =>
  (text ?? "").replace(/\u2060/gu, "").replace(/\u00a0/gu, " ");

/* DEMO Store 2 order 10/13 (b73/b74 live): round 1 paid on the phone ($5.37), round 2 on the card
   machine ($8.90), round 3 in cash ($7.77, the drawer took $7.75); the guests left and staff
   cancelled all three. */
interface Refunds {
  readonly card: "Pending" | "Refunded";
  readonly cash: "Pending" | "Refunded";
}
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
  return parseCurrentOrderDetail(
    { ...detail, order: { ...order, paymentPosition: undefined }, paymentPosition },
    base.orderReference,
  );
}
const tender = (taken: string, refunded: string) => ({
  takenMinor: taken,
  refundedMinor: refunded,
  refundPendingMinor: "0",
});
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

describe("67: a mixed order refunded in full says the whole amount first", () => {
  it("names every way it went back, never only the online part", async () => {
    const read = orderTen({ card: "Refunded", cash: "Refunded" }, position("890", "775"));
    const { container } = await mount(
      <OnlineRefundNote order={read.order} position={read.paymentPosition} />,
    );
    expect(container.textContent).toBe(
      "Refunded $22.02 across the ways it was paid: $5.37 online · $8.90 on the card machine · $7.75 in cash.",
    );
    setLanguageForTest("zh-Hans");
    const zh = await mount(<OnlineRefundNote order={read.order} position={read.paymentPosition} />);
    expect(zh.container.textContent).toBe(
      "已按原付款方式共退款 $22.02：线上 $5.37 · 刷卡机 $8.90 · 现金 $7.75。",
    );
  });
  it("an order refunded only online still says the online payment's refund", async () => {
    const read = orderTen({ card: "Pending", cash: "Pending" }, position("0", "0"));
    const { container } = await mount(
      <OnlineRefundNote order={read.order} position={read.paymentPosition} />,
    );
    expect(container.textContent).toBe("Refunded $5.37 of the online payment.");
  });
});

describe("65 and 75: a cancelled cash round's money still in the drawer is said as cash", () => {
  it("says what is to give back in cash beside the card machine's refund", () => {
    const read = orderTen({ card: "Pending", cash: "Pending" }, position("0", "0"));
    expect(cardMachineRoundsText(read.order)).toBe(
      "Paid on card machine $8.90 · $8.90 to refund on the card machine",
    );
    expect(cardMachineRoundsText(read.order, true)).toBe(
      "Paid in cash $7.75 · $7.75 to give back in cash",
    );
    // Given back: nothing more to give.
    const back = orderTen({ card: "Pending", cash: "Refunded" }, position("0", "775"));
    expect(cardMachineRoundsText(back.order, true)).toBe("Paid in cash $7.75 · given back in full");
    setLanguageForTest("zh-Hans");
    expect(cardMachineRoundsText(read.order, true)).toBe("现金付款 $7.75 · 需从钱箱退还现金 $7.75");
  });
  it("lists the cash round as not given back yet, the card round as not refunded yet", () => {
    const read = orderTen({ card: "Pending", cash: "Pending" }, position("0", "0"));
    const waiting = orderRefundRows(read.order, read.lines, read.paymentPosition)
      .filter((row) => row.pending === true)
      .map((row) => [row.label, row.amount?.amountMinor]);
    expect(waiting).toEqual([
      ["Round 2 not refunded yet", "890"],
      ["Round 3 cash not given back yet", "775"],
    ]);
    setLanguageForTest("zh-Hans");
    expect(
      orderRefundRows(read.order, read.lines, read.paymentPosition)
        .filter((row) => row.pending === true)
        .map((row) => row.label),
    ).toEqual(["第 2 轮尚未退款", "第 3 轮现金尚未退还"]);
  });
});

describe("60: a mixed table's row note names the phone payment too", () => {
  it("reads Online · Card machine · Cash; a row paid only online has no note", () => {
    const read = orderTen({ card: "Pending", cash: "Pending" }, position("0", "0"));
    const paidThreeWays = {
      ...read.order,
      currentPhase: "Accepted" as const,
      batches: read.order.batches.map((batch) => ({ ...batch, staffCancellation: null })),
    };
    expect(orderAmountNote(paidThreeWays)).toBe("Online · Card machine · Cash");
    const onlineOnly = {
      ...paidThreeWays,
      batches: paidThreeWays.batches.map((batch) => ({ ...batch, paidWithStaff: null })),
    };
    expect(orderAmountNote(onlineOnly)).toBeNull();
  });
});

/** Order 41 with one comp standing and one undone because its dish left the bill (b70 live). */
function compedOrder(reason: "DISH_REMOVED" | "WRONG_DISH_CHOSEN") {
  const detail = currentOrderDetailFixture(CURRENT_ORDER_REFS.awaitingAcceptance);
  if (detail === null) throw new Error("fixture");
  const base = detail.order;
  const item = detail.lines.items[0];
  if (item === undefined) throw new Error("fixture");
  const order = {
    ...base,
    currentPhase: "Accepted",
    canRequestAcceptance: false,
    batches: [
      {
        ...base.batches[0],
        acceptanceStatus: "Accepted",
        canRequestAcceptance: false,
        compableItems: [],
        compedItems: [],
        compReversals: [
          {
            orderItemReference: item.orderItemReference,
            kind: "Comp",
            percent: null,
            compedQuantity: 1,
            lineQuantity: 1,
            amountMinor: "706",
            reasonCode: "FOOD_QUALITY",
            reversalReasonCode: reason,
            reversedAt: "2026-11-30T09:20:00.000Z",
            byLabel: "You",
          },
        ],
      },
    ],
  };
  return parseCurrentOrderDetail({ ...detail, order }, base.orderReference);
}

describe("43: a comp undone because its dish left the bill adds nothing to the bill", () => {
  it("shows no +amount for it; an ordinary undo still says what went back on", async () => {
    const removed = await mount(
      <CompRecordsNote detail={compedOrder("DISH_REMOVED")} timeZone="America/Toronto" />,
    );
    const text = removed.container.textContent ?? "";
    expect(text).toContain("Undone · Dish taken off the bill");
    expect(text).not.toContain("+$7.06");
    const ordinary = await mount(
      <CompRecordsNote detail={compedOrder("WRONG_DISH_CHOSEN")} timeZone="America/Toronto" />,
    );
    expect(ordinary.container.textContent).toContain("+$7.06 incl. tax");
  });
});

describe("50: the paper slip note names the viewer in their language", () => {
  it("says 你, never You, in Chinese", async () => {
    setLanguageForTest("zh-Hans");
    const entries = [
      {
        slipTakenMinor: "1500",
        orderTakenMinor: "1413",
        differenceMinor: "87",
        method: "Cash",
        reason: "TookWrongAmount",
        recordedBy: "You",
        byManager: true,
      },
    ] as unknown as CurrentOrderDetail["paperSlipDifferences"];
    const { container } = await mount(<PaperSlipDifferenceNote entries={entries} />);
    expect(container.textContent).toContain("你");
    expect(container.textContent).not.toContain("You");
  });
});

describe("57, 59, 61: a phone payment staff stopped to take the round at the table", () => {
  const csrf = "A".repeat(43);
  const due = (phonePayment: string) => ({
    orderReference: id(1),
    orderBatchReference: id(2),
    orderMinor: "2486",
    tipMinor: "0",
    totalMinor: "2486",
    cashTotalMinor: "2485",
    payBy: new Date(Date.now() + 20 * 60_000).toISOString(),
    enteredByStaff: false,
    cashAllowed: true,
    phonePayment,
  });
  const json = (body: unknown) =>
    new Response(JSON.stringify(body), {
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    });

  it("tells the Orders page the round is being taken at the table once it is stopped", async () => {
    const onStopped = vi.fn();
    const fetcher = vi.fn<typeof fetch>(async (url) =>
      json(due(String(url).endsWith("/stop-phone-payment") ? "Started" : "Open")),
    );
    const client = {
      preview: (signal: AbortSignal) =>
        fetcher("/merchant/orders/round-payment/preview", { signal }).then(
          async (response) => (await response.json()) as never,
        ),
      stop: (signal: AbortSignal) =>
        fetcher("/merchant/orders/round-payment/stop-phone-payment", { signal }).then(
          async (response) => (await response.json()) as never,
        ),
    };
    const { container } = await mount(
      <PhonePaymentStoppedContext.Provider value={{ stopped: new Set(), onStopped }}>
        <StaffRoundPaymentAction
          label="Take payment at the table"
          csrf={csrf}
          fetcher={fetcher}
          orderReference={id(1)}
          orderBatchReference={id(2)}
          amountDueMinor={null}
          loadRoundDue={client.preview}
          stopPhonePayment={client.stop}
          recordedAfterOutage={false}
          onRecorded={() => undefined}
        />
      </PhonePaymentStoppedContext.Provider>,
    );
    const button = (text: string) =>
      [...container.querySelectorAll("button")].find((entry) => entry.textContent === text);
    button("Take payment at the table")?.click();
    await settle();
    // Opening it only reads: nothing is stopped yet.
    expect(onStopped).not.toHaveBeenCalled();
    button("Stop the phone payment")?.click();
    await settle();
    expect(onStopped).toHaveBeenCalledWith(id(2));
  });

  it("the round's words never send the guest back to the phone or say the payment failed", () => {
    const text = stoppedPhoneRoundGuidance(true);
    expect(text).not.toContain("finish paying on their phone");
    expect(text).toContain("their phone can't pay this round any more");
    const failed = { status: "Failed" as const, cancelsAt: "2026-12-01T16:30:00.000Z" };
    const now = Date.parse("2026-12-01T16:00:00.000Z");
    expect(paymentDueText(failed, "America/Toronto", now, false, true)).toBe(
      "Taking payment at the table · cancelled automatically at 11:30 unless paid",
    );
    expect(paymentDueText(failed, "America/Toronto", now)).toBe(
      "Payment failed · will be cancelled automatically at 11:30",
    );
    setLanguageForTest("zh-Hans");
    expect(stoppedPhoneRoundGuidance(false)).not.toContain("请顾客在手机上完成付款");
  });

  it("the round's dish line says it is being taken at the table", async () => {
    const detail = currentOrderDetailFixture(CURRENT_ORDER_REFS.awaitingAcceptance);
    if (detail === null) throw new Error("fixture");
    const read = parseCurrentOrderDetail(detail, detail.order.orderReference);
    const batch = read.lines.items[0]?.orderBatchReference ?? "";
    const lines = (stopped: boolean) =>
      mount(
        <PhonePaymentStoppedContext.Provider
          value={{ stopped: new Set(stopped ? [batch] : []), onStopped: () => undefined }}
        >
          <CurrentOrderLines lines={read.lines} failedPaymentBatches={new Set([batch])} />
        </PhonePaymentStoppedContext.Provider>,
      );
    expect((await lines(true)).container.textContent).toContain(
      "Taking payment at the table · don't prepare yet",
    );
    expect((await lines(true)).container.textContent).not.toContain("Payment failed");
    // A phone payment that failed by itself still says so.
    expect((await lines(false)).container.textContent).toContain("Payment failed · don't prepare");
  });
});

describe("42: the round's payment notice says round", () => {
  it("never mixes order and round", () => {
    const notice = paymentWindowNotice({
      payBy: "2026-12-01T16:30:00.000Z",
      now: Date.parse("2026-12-01T16:00:00.000Z"),
      tableMode: true,
      timeZone: "America/Toronto",
    });
    expect(notice.text).toBe(
      "Record the payment by 11:30. The kitchen starts this round once it is recorded here; if it isn't recorded by then, the round is cancelled.",
    );
  });
});

describe("40: a round sent after midnight, before the day's cutoff, is dated as Orders files it", () => {
  const day = {
    businessDate: "2026-11-30",
    startsAt: "2026-11-30T09:00:00.000Z",
    endsAt: "2026-12-01T09:00:00.000Z",
  };
  it("00:21 Toronto on Tue Dec 1 is today's (Mon Nov 30) round: the time alone", () => {
    expect(roundWhen("2026-12-01T05:21:00.000Z", "America/Toronto", "2026-11-30", day)).toBe(
      "00:21",
    );
    // A round of an earlier business day keeps its date.
    expect(roundWhen("2026-11-30T05:21:00.000Z", "America/Toronto", "2026-11-30", day)).toBe(
      "Mon, Nov 30 00:21",
    );
    // Without the Store's business day, as before.
    expect(roundWhen("2026-12-01T05:21:00.000Z", "America/Toronto", "2026-11-30", null)).toBe(
      "Tue, Dec 1 00:21",
    );
  });
});

describe("24: a refund's date and time in the Record never part", () => {
  it("joins the date and time of a refund made before the day's start", () => {
    setLanguageForTest("zh-Hans");
    const rows = orderRecordRows(
      {
        accepted: [],
        handedOver: [],
        payments: [],
        cancellations: [],
        refunds: [
          {
            method: "Cash",
            amountMinor: "367",
            by: "You",
            approvedBy: null,
            at: "2026-11-27T06:32:00.000Z",
            cashGivenBackMinor: "365",
            reasonCode: "CUSTOMER_REQUEST",
          },
        ],
        writeOff: null,
        paidOnlineByGuest: false,
      } as unknown as NonNullable<CurrentOrderDetail["record"]>,
      "Pickup",
      "America/Toronto",
      "2026-11-26",
      false,
      null,
      (round) => round,
    );
    const text = rows.map((row) => row.text).join("\n");
    expect(plain(text)).toContain("11月27日周五 01:32");
    // No place to break inside it.
    expect(text).not.toMatch(/11月27日周五 01:32/u);
    expect(text).toContain("五\u00a001:32");
  });
});

describe("39: the earlier days' orders the first page could not list are counted", () => {
  const order = (n: number, overrides: Record<string, unknown> = {}) =>
    ({
      orderReference: `0190a64b-0000-7000-8000-${n.toString(16).padStart(12, "0")}`,
      orderNumber: String(n),
      orderType: "Pickup",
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
  const view = (notListed?: number) =>
    ({
      items: [
        ...Array.from({ length: 50 }, (_, n) => order(300 - n)),
        ...Array.from({ length: 45 }, (_, n) =>
          order(100 + n, {
            businessDate: "2026-11-12",
            listedBusinessDate: "2026-11-30",
            earlierOpenPickup: true,
            currentPhase: "Accepted",
          }),
        ),
      ],
      nextAfterOrderReference: `0190a64b-0000-7000-8000-${(251).toString(16).padStart(12, "0")}`,
      todayOrderCount: 74,
      unreadable: [],
      ...(notListed === undefined ? {} : { earlierDayNotListedCount: notListed }),
    }) as never;
  const day = { businessDate: "2026-11-30", startsAt: "2026-11-30T09:00:00.000Z" };
  it("the header says how many there are, not how many fit", () => {
    expect(ordersSummaryParts(view(20), "2026-11-30", 0, day).join("")).toBe(
      "74 orders today · 65 from earlier days",
    );
    expect(ordersSummaryParts(view(), "2026-11-30", 0, day).join("")).toBe(
      "74 orders today · 45 from earlier days",
    );
  });
  it("All counts them too", () => {
    const filters = {
      orderNumber: "",
      type: "All",
      channel: "All",
      phase: "All",
      day: "Today",
      today: "2026-11-30",
    } as const;
    expect(statusTabCount(view(20), null, filters)).toBe(74 + 45 + 20);
    expect(statusTabCount(view(), null, filters)).toBe(74 + 45);
  });
  it("is parsed only as a positive count", () => {
    const raw = currentOrderQueueFixture();
    expect(
      parseCurrentOrderQueue({ ...raw, earlierDayNotListedCount: 20 }).earlierDayNotListedCount,
    ).toBe(20);
  });
});
