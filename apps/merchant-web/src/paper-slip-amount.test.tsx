import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PaperSlipAmount, paperSlipFields } from "./PaperSlipAmount.js";
import { paperPaymentProblem, slipAmountMinor } from "./counter-payment.js";
import { CounterOrderClientError, createCounterOrderClient } from "./staff-order-entry.js";
import { parseSettlementView } from "./settlement-client.js";
import { settlementViewFixture } from "./settlement.fixtures.js";
import { cardMachineNetMinor, signedSettlementMoney } from "./SettlementPage.js";
import { setLanguageForTest } from "./i18n/i18n.js";

const ref = (n: number) => "01a70000-0000-7000-8000-" + n.toString(16).padStart(12, "0");

describe("what a paper slip took (WP-2423 batch 70, DEC-PAPER-SLIP-AMOUNT)", () => {
  it("reads the slip's amount in dollars as cents, never a float", () => {
    expect(slipAmountMinor("23.40")).toBe("2340");
    expect(slipAmountMinor("$23.4")).toBe("2340");
    expect(slipAmountMinor("23")).toBe("2300");
    for (const value of ["", "0", "23.456", "-2", "abc", "1e3"])
      expect(slipAmountMinor(value)).toBeNull();
    expect(paperSlipFields("", "PriceChanged")).toEqual({});
    expect(paperSlipFields("23.40", null)).toEqual({
      slipAmountMinor: "2340",
      slipDifferenceReason: null,
    });
  });

  it("asks for the slip's amount, and why it differs once one is entered, in plain words", () => {
    const render = (amount: string) =>
      renderToStaticMarkup(
        <PaperSlipAmount
          idPrefix="t"
          amount={amount}
          reason={null}
          onAmount={() => undefined}
          onReason={() => undefined}
          inCash={false}
        />,
      );
    expect(render("")).toContain("Amount on the card machine slip ($)");
    expect(render("")).not.toContain("why");
    const entered = render("23.40");
    expect(entered).toContain("If the slip differs from the order, why");
    expect(entered).toContain("A price changed since the slip was written");
    expect(entered).toContain("Charged the wrong amount");
    expect(entered).toContain("more than $5.00 is recorded by a manager");
    setLanguageForTest("zh-Hans");
    try {
      expect(render("23.40")).toContain("纸单和订单不一样的原因");
    } finally {
      setLanguageForTest("en");
    }
  });

  it("sends the slip's amount with the payment and reads the difference recorded with it", async () => {
    const fetcher = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(JSON.parse(String(init?.body))).toMatchObject({
        slipAmountMinor: "2340",
        slipDifferenceReason: "PriceChanged",
      });
      return new Response(
        JSON.stringify({
          status: "Recorded",
          orderReference: ref(2),
          orderBatchReference: ref(3),
          amountMinor: "2190",
          recordingReason: "RecordedAfterOutage",
          takenAt: "2026-11-30T14:00:00.000Z",
          recordedAt: "2026-11-30T17:00:00.000Z",
          slipDifference: {
            slipTakenMinor: "2340",
            differenceMinor: "150",
            reason: "PriceChanged",
            approval: "WithinStaffLimit",
          },
          acceptance: "Accepted",
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    const client = createCounterOrderClient("csrf", fetcher as unknown as typeof fetch);
    const recorded = await client.recordPayment({
      operationReference: ref(1),
      orderReference: ref(2),
      orderBatchReference: ref(3),
      expectedTotalMinor: "2190",
      slipReference: null,
      takenAt: "2026-11-30T14:00:00.000Z",
      slipAmountMinor: "2340",
      slipDifferenceReason: "PriceChanged",
    });
    expect(recorded.amountMinor).toBe("2190");
    expect(recorded.slipDifference).toEqual({
      slipTakenMinor: "2340",
      differenceMinor: "150",
      reason: "PriceChanged",
    });
  });

  it("says why a slip that differs was not recorded, never asking to charge again", async () => {
    const refused = (error: string) =>
      createCounterOrderClient(
        "csrf",
        (async () =>
          new Response(JSON.stringify({ error, totalMinor: "2190" }), {
            status: 409,
            headers: { "content-type": "application/json" },
          })) as unknown as typeof fetch,
      ).recordPayment({
        operationReference: ref(1),
        orderReference: ref(2),
        orderBatchReference: ref(3),
        expectedTotalMinor: "2190",
        slipReference: null,
        takenAt: "2026-11-30T14:00:00.000Z",
        slipAmountMinor: "3000",
        slipDifferenceReason: null,
      });
    const differs = await refused("slip_amount_differs").catch((error: unknown) => error);
    expect(differs).toMatchObject({ code: "SlipAmountDiffers", totalMinor: "2190" });
    expect(paperPaymentProblem(differs as CounterOrderClientError)).toBe(
      "The order comes to $21.90, and the slip says a different amount. Choose why below, then record it. Don't change the dishes.",
    );
    const manager = await refused("slip_difference_needs_manager").catch((error: unknown) => error);
    expect(manager).toMatchObject({ code: "SlipDifferenceNeedsManager", totalMinor: "2190" });
    expect(paperPaymentProblem(manager as CounterOrderClientError)).toContain(
      "Give the slip to a manager",
    );
  });

  it("the day's card machine net adds what paper slips took above or below their orders", () => {
    const base = settlementViewFixture() as Record<string, unknown>;
    const card = {
      taken: { count: 2, amountMinor: "4190", currencyCode: "CAD" },
      tipMinor: "0",
      recordedAfterOutageCount: 2,
      refunded: { count: 0, amountMinor: "0", currencyCode: "CAD" },
      takenBack: { count: 0, amountMinor: "0", currencyCode: "CAD" },
      paperSlipDifference: { count: 2, amountMinor: "-550", currencyCode: "CAD" },
    };
    const view = parseSettlementView({ ...base, cardMachine: card });
    expect(view.cardMachine?.paperSlipDifference).toEqual(card.paperSlipDifference);
    expect(cardMachineNetMinor(view.cardMachine ?? card)).toBe("3640");
    expect(signedSettlementMoney("-550")).toBe("−$5.50");
    expect(signedSettlementMoney("150")).toBe("+$1.50");
    // An older server without the line still reads.
    const older = Object.fromEntries(
      Object.entries(card).filter(([key]) => key !== "paperSlipDifference"),
    );
    expect(
      cardMachineNetMinor(parseSettlementView({ ...base, cardMachine: older }).cardMachine ?? card),
    ).toBe("4190");
  });
});
