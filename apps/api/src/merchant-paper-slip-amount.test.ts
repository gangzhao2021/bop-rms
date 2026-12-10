import { describe, expect, it } from "vitest";
import {
  CardMachinePaymentCommandError,
  parseCardMachinePaymentCommand,
} from "./merchant-card-machine-payment.js";
import {
  paperOrderPaymentCommand,
  recordPaperOrderPayment,
  splitPaperOrderPayment,
} from "./merchant-paper-order-payment.js";

const ref = (n: number) => "01a70000-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const takenAt = "2026-11-30T14:00:00.000Z";
const need = <T>(value: T | null | undefined): T => {
  if (value === null || value === undefined) throw new Error("missing");
  return value;
};
const command = (extra: Record<string, unknown> = {}) => ({
  operationReference: ref(1),
  orderReference: ref(2),
  orderBatchReference: ref(3),
  expectedTotalMinor: "2190",
  slipReference: null,
  takenAt,
  ...extra,
});
const paper = (extra: Record<string, unknown> = {}) => ({
  recordedAfterOutage: true,
  operationReference: ref(9),
  paperPayment: {
    operationReference: ref(1),
    tender: "CardMachine",
    slipReference: "AUTH 1",
    takenAt,
    ...extra,
  },
});

describe("what a paper slip took (WP-2423 batch 70, DEC-PAPER-SLIP-AMOUNT)", () => {
  it("a paper payment carries the slip's amount and why it differs; a payment without it is unchanged", () => {
    expect(parseCardMachinePaymentCommand(command()).slip).toBeNull();
    expect(
      parseCardMachinePaymentCommand(
        command({ slipAmountMinor: "2340", slipDifferenceReason: "PriceChanged" }),
      ).slip,
    ).toEqual({ takenMinor: "2340", reason: "PriceChanged" });
    expect(
      parseCardMachinePaymentCommand(
        command({ slipAmountMinor: "2340", slipDifferenceReason: null }),
      ).slip,
    ).toEqual({ takenMinor: "2340", reason: null });
  });

  it("refuses a slip amount at the counter (not paper), without its reason key, or not whole cents", () => {
    for (const value of [
      command({ takenAt: null, slipAmountMinor: "2340", slipDifferenceReason: null }),
      command({ slipAmountMinor: "2340" }),
      command({ slipAmountMinor: "23.40", slipDifferenceReason: null }),
      command({ slipAmountMinor: "0", slipDifferenceReason: null }),
      command({ slipAmountMinor: "2340", slipDifferenceReason: "Tip" }),
    ])
      expect(() => parseCardMachinePaymentCommand(value)).toThrowError(
        expect.objectContaining({ code: "CARD_MACHINE_INPUT_INVALID" }) as unknown as Error,
      );
  });

  it("the send takes the slip's amount with the paper payment and passes it to the payment record", () => {
    const split = splitPaperOrderPayment(
      paper({ slipAmountMinor: "2340", slipDifferenceReason: "ChargedWrongAmount" }),
      { cashAllowed: true, required: true },
    );
    expect(split?.payment?.slip).toEqual({ takenMinor: "2340", reason: "ChargedWrongAmount" });
    expect(split?.command).not.toHaveProperty("paperPayment");
    const placed = { orderReference: ref(2), orderBatchReference: ref(3), totalMinor: "2190" };
    expect(paperOrderPaymentCommand(placed, need(split?.payment))).toMatchObject({
      expectedTotalMinor: "2190",
      slipAmountMinor: "2340",
      slipDifferenceReason: "ChargedWrongAmount",
    });
    // Without the slip's amount nothing new is sent.
    const plain = splitPaperOrderPayment(paper(), { cashAllowed: true, required: true });
    expect(plain?.payment?.slip).toBeNull();
    expect(paperOrderPaymentCommand(placed, need(plain?.payment))).not.toHaveProperty(
      "slipAmountMinor",
    );
    // A malformed slip amount is refused before anything is placed.
    for (const extra of [
      { slipAmountMinor: "23.40", slipDifferenceReason: null },
      { slipAmountMinor: "2340" },
      { slipDifferenceReason: "PriceChanged" },
    ])
      expect(
        splitPaperOrderPayment(paper(extra), { cashAllowed: true, required: true }),
      ).toBeNull();
  });

  it("a slip that differs without a reason, or by more than $5.00 for staff, answers with the order's amount", async () => {
    const placed = { orderReference: ref(2), orderBatchReference: ref(3), totalMinor: "2190" };
    const payment = need(
      splitPaperOrderPayment(paper({ slipAmountMinor: "2340", slipDifferenceReason: null }), {
        cashAllowed: true,
        required: true,
      })?.payment,
    );
    for (const [code, answer] of [
      ["CARD_MACHINE_SLIP_AMOUNT_DIFFERS", "slip_amount_differs"],
      ["CARD_MACHINE_SLIP_DIFFERENCE_NEEDS_MANAGER", "slip_difference_needs_manager"],
    ] as const)
      expect(
        await recordPaperOrderPayment(
          () => Promise.reject(new CardMachinePaymentCommandError(code, "2190")),
          { sessionCookie: "c", csrf: "x" },
          placed,
          payment,
        ),
      ).toEqual({ paymentError: answer, paymentTotalMinor: "2190" });
  });
});
