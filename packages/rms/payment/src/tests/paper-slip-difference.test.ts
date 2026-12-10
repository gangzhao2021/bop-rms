import { describe, expect, it } from "vitest";
import {
  CardMachinePaymentError,
  paperSlipDifferenceStaffLimitMinor,
  planPaperSlipDifference,
} from "../index.js";

const plan = (input: Partial<Parameters<typeof planPaperSlipDifference>[0]>) =>
  planPaperSlipDifference({
    slipTakenMinor: 2340n,
    systemTakenMinor: 2190n,
    reason: "PriceChanged",
    tender: "CardMachine",
    manager: false,
    ...input,
  });
const refusal = (code: string) =>
  expect.objectContaining({ code }) as unknown as CardMachinePaymentError;

describe("paper slip difference (WP-2423 batch 70, DEC-PAPER-SLIP-AMOUNT)", () => {
  it("records nothing when the slip took the order's amount", () => {
    expect(plan({ slipTakenMinor: 2190n, reason: null })).toBeNull();
  });

  it("records the signed difference with its reason, by the staff member up to $5.00 either way", () => {
    expect(plan({})).toEqual({
      slipTakenMinor: 2340n,
      systemTakenMinor: 2190n,
      differenceMinor: 150n,
      reason: "PriceChanged",
      approval: "WithinStaffLimit",
    });
    expect(paperSlipDifferenceStaffLimitMinor).toBe(500n);
    expect(plan({ slipTakenMinor: 1690n, reason: "ChargedWrongAmount" })?.differenceMinor).toBe(
      -500n,
    );
  });

  it("asks why a slip differs, and leaves more than $5.00 to a manager", () => {
    expect(() => plan({ reason: null })).toThrowError(refusal("CARD_MACHINE_SLIP_AMOUNT_DIFFERS"));
    expect(() => plan({ slipTakenMinor: 2691n })).toThrowError(
      refusal("CARD_MACHINE_SLIP_DIFFERENCE_NEEDS_MANAGER"),
    );
    expect(() => plan({ slipTakenMinor: 1689n })).toThrowError(
      refusal("CARD_MACHINE_SLIP_DIFFERENCE_NEEDS_MANAGER"),
    );
    expect(plan({ slipTakenMinor: 2691n, manager: true })?.approval).toBe("Manager");
  });

  it("refuses a slip of more than twice the order, nothing, or cash that is not whole nickels", () => {
    for (const slipTakenMinor of [4381n, 0n, -5n])
      expect(() => plan({ slipTakenMinor, manager: true })).toThrowError(
        refusal("CARD_MACHINE_INPUT_INVALID"),
      );
    expect(() => plan({ tender: "Cash", slipTakenMinor: 2342n })).toThrowError(
      refusal("CARD_MACHINE_INPUT_INVALID"),
    );
    expect(
      plan({ tender: "Cash", slipTakenMinor: 2340n, systemTakenMinor: 2190n })?.differenceMinor,
    ).toBe(150n);
  });
});
