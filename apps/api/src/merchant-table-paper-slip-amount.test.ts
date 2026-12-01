import { describe, expect, it } from "vitest";
import {
  DiningTableCheckoutError,
  parseDiningTableSettleCommand,
} from "./merchant-dining-table-checkout.js";

const ref = (n: number) => "01a72000-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const command = (extra: Record<string, unknown> = {}) => ({
  operationReference: ref(1),
  diningSessionReference: ref(2),
  method: "CardMachine",
  tip: { kind: "None" },
  tenderedMinor: null,
  slipReference: null,
  recordedAfterOutage: true,
  takenAt: "2026-11-30T14:00:00.000Z",
  owedMinor: "2119",
  ...extra,
});
const code = (value: unknown) => {
  try {
    parseDiningTableSettleCommand(value);
    return null;
  } catch (error) {
    return error instanceof DiningTableCheckoutError ? error.code : "other";
  }
};

describe("what a table's paper slip took (WP-2423 batch 72, DEC-PAPER-SLIP-AMOUNT for table bills)", () => {
  it("a table paid on paper carries the slip's amount and why it differs; a payment without it is unchanged", () => {
    expect(parseDiningTableSettleCommand(command()).paperSlip).toBeNull();
    expect(
      parseDiningTableSettleCommand(
        command({ slipAmountMinor: "2169", slipDifferenceReason: "PriceChanged" }),
      ).paperSlip,
    ).toEqual({ takenMinor: "2169", reason: "PriceChanged" });
    expect(
      parseDiningTableSettleCommand(
        command({
          method: "Cash",
          tenderedMinor: "2120",
          slipAmountMinor: "1420",
          slipDifferenceReason: null,
        }),
      ).paperSlip,
    ).toEqual({ takenMinor: "1420", reason: null });
  });

  it("refuses a slip amount on a payment taken at the table now, without its reason key, or not whole cents", () => {
    for (const value of [
      command({
        recordedAfterOutage: false,
        takenAt: null,
        slipAmountMinor: "2169",
        slipDifferenceReason: null,
      }),
      command({ slipAmountMinor: "2169" }),
      command({ slipAmountMinor: "21.69", slipDifferenceReason: null }),
      command({ slipAmountMinor: "0", slipDifferenceReason: null }),
      command({ slipAmountMinor: "2169", slipDifferenceReason: "Tip" }),
    ])
      expect(code(value)).toBe("TABLE_CHECKOUT_INPUT_INVALID");
  });
});
