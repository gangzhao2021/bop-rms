/**
 * Batch 72 (v15 batch 70 live, DEC-UNPAID-ROUND-STAFF-PAYMENT): a pay-first table's Orders row
 * counts every payment of the order. DEMO Store 2 order 1 had round 1 taken at the table on the
 * card machine ($8.90), round 2 in cash ($7.77 rounded to $7.75) and round 3 paid on the guest's
 * phone ($5.37); its row showed "$5.37" (and "—", hidden "No payment recorded", before round 3)
 * where $22.02 was taken. The read shape is the API's (each guest round staff took carries how,
 * the cash total and its refunds), parsed by the real client.
 */
import { afterEach, describe, expect, it } from "vitest";
import { parseCurrentOrderQueue } from "./current-order-queue-client.js";
import { currentOrderQueueFixture, CURRENT_ORDER_REFS } from "./current-order-queue.fixtures.js";
import {
  cardMachineRoundsText,
  orderAmountNote,
  orderAmountRefunded,
  orderAmountTaken,
  orderMachineRefundedMinor,
} from "./CurrentOrderQueuePage.js";
import { setLanguageForTest } from "./i18n/i18n.js";

const id = (n: number) => `018f7600-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
interface Taken {
  method: "CardMachine" | "Cash";
  amountMinor: string;
  refundedMinor?: string;
}

/** The table's order with three rounds, as the API sends it (paidWithStaff per round). */
function tableOrder(rounds: readonly (Taken | null)[], paidOnline: string | null) {
  const raw = currentOrderQueueFixture();
  const base = raw.items.find(
    (item) => item.orderReference === CURRENT_ORDER_REFS.awaitingAcceptance,
  );
  if (base === undefined) throw new Error("fixture");
  const order = {
    ...base,
    currentPhase: "Accepted",
    canRequestAcceptance: false,
    initialBatchReference: id(0x700),
    paidOnline: paidOnline === null ? null : { amountMinor: paidOnline, currencyCode: "CAD" },
    batches: rounds.map((taken, index) => ({
      ...base.batches[0],
      orderBatchReference: id(0x700 + index),
      sequence: index + 1,
      acceptanceStatus: "Accepted",
      canRequestAcceptance: false,
      staffRound: null,
      paidWithStaff:
        taken === null
          ? null
          : {
              method: taken.method,
              amountMinor: taken.amountMinor,
              takenAt: "2026-08-12T11:50:00.000Z",
              refundedMinor: taken.refundedMinor ?? "0",
            },
    })),
  };
  const parsed = parseCurrentOrderQueue({ ...raw, items: [order] }).items[0];
  if (parsed === undefined) throw new Error("parse");
  return parsed;
}

afterEach(() => setLanguageForTest("en"));

describe("batch 72: a pay-first table's Orders row counts the rounds staff took at the table", () => {
  const card = { method: "CardMachine", amountMinor: "890" } as const;
  const cash = { method: "Cash", amountMinor: "775" } as const;

  it("adds the card machine, the cash (as rounded) and the phone: $22.02, never the phone alone", () => {
    const order = tableOrder([card, cash, null], "537");
    expect(orderAmountTaken(order)).toEqual({ amountMinor: "2202", currencyCode: "CAD" });
    expect(orderAmountRefunded(order)).toBe(0n);
    // Batch 76 (b72 live, order 5): with another way, the phone payment is named too.
    expect(orderAmountNote(order)).toBe("Online · Card machine · Cash");
  });

  it("shows what staff took before any phone payment, never a dash or 'No payment recorded'", () => {
    const order = tableOrder([card, cash], null);
    expect(orderAmountTaken(order)).toEqual({ amountMinor: "1665", currencyCode: "CAD" });
    expect(tableOrder([card], null).batches[0]?.paidWithStaff?.method).toBe("CardMachine");
    expect(orderAmountTaken(tableOrder([card], null))?.amountMinor).toBe("890");
    expect(orderAmountNote(tableOrder([card], null))).toBe("Card machine");
    expect(orderAmountNote(tableOrder([null, cash], null))).toBe("Cash");
  });

  it("nets what went back on the card machine or from the drawer, as for other payments", () => {
    const order = tableOrder(
      [
        { ...card, refundedMinor: "200" },
        { ...cash, refundedMinor: "75" },
      ],
      "537",
    );
    expect(orderMachineRefundedMinor(order)).toBe(275n);
    expect(orderAmountRefunded(order)).toBe(275n);
  });

  it("names each way in the order's payment, in English and Simplified Chinese", () => {
    const order = tableOrder([card, cash, null], "537");
    expect(cardMachineRoundsText(order)).toBe("Paid on card machine $8.90");
    expect(cardMachineRoundsText(order, true)).toBe("Paid in cash $7.75");
    setLanguageForTest("zh-Hans");
    expect(orderAmountNote(order)).toBe("线上 · 刷卡机 · 现金");
    expect(cardMachineRoundsText(order, true)).toBe("现金付款 $7.75");
  });

  it("refuses a round that says both staff entered it and a guest's was taken at the table", () => {
    const raw = currentOrderQueueFixture();
    const base = raw.items.find((item) => item.orderType === "DineIn");
    expect(() =>
      parseCurrentOrderQueue({
        ...raw,
        items: [
          {
            ...base,
            batches: [
              {
                ...base?.batches[0],
                staffRound: { recordedAfterOutage: false, paidOnCardMachine: null },
                paidWithStaff: {
                  method: "Cash",
                  amountMinor: "775",
                  takenAt: "2026-08-12T11:50:00.000Z",
                  refundedMinor: "0",
                },
              },
            ],
          },
        ],
      }),
    ).toThrow();
  });
});
