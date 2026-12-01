import { afterEach, describe, expect, it } from "vitest";
import { paidNoteText, paperPaymentProblem, slipAboveTwiceOrder } from "./counter-payment.js";
import { setLanguageForTest } from "./i18n/i18n.js";
import { paperSlipCheck } from "./StaffOrderEntryPage.js";
import { CounterOrderClientError } from "./staff-order-entry.js";

/**
 * Batch 76 polish (TEST-only data). v15 b69 live (TM2 counter order 2): cash taken with Exact read
 * "Change to give: $0.00 / Cash recorded. Give $0.00 change." v15 b70 live (DEMO order 1): a paper
 * slip of $9.83 for a $2.83 order was refused as invalid and staff were told "Check the slip
 * reference and the paid-at time.", which is not why.
 */
afterEach(() => setLanguageForTest("en"));

describe("b76: exact cash has no change to give", () => {
  const note = (changeMinor: string, acceptance: "Accepted" | "NotAccepted" = "Accepted") =>
    paidNoteText({
      tableMode: false,
      recordedAfterOutage: false,
      acceptance,
      cash: { changeMinor },
    });
  it("says no change, and no Give clause", () => {
    expect(note("0")).toBe("Cash recorded. No change. Sent to the kitchen.");
    expect(note("0", "NotAccepted")).toMatch(
      /^Cash recorded\. No change\. It is not in the kitchen/u,
    );
    for (const said of [note("0"), note("0", "NotAccepted")]) {
      expect(said).not.toContain("$0.00");
      expect(said).not.toContain("Give");
    }
    // Change to give is still said as before.
    expect(note("755")).toBe("Cash recorded. Give $7.55 change. Sent to the kitchen.");
    setLanguageForTest("zh-Hans");
    expect(note("0")).toBe("现金已记录。无需找零。已送到厨房。");
  });
});

describe("b76: a paper slip above twice the order names the amount", () => {
  const invalid = new CounterOrderClientError("Invalid");
  it("checks the slip against what Payment holds it to (a cash order: its cash total)", () => {
    expect(paperSlipCheck({}, "283", false)).toBeNull();
    expect(paperSlipCheck({ slipAmountMinor: "983" }, "283", false)).toEqual({
      slipAmountMinor: "983",
      totalMinor: "283",
    });
    // $2.83 in cash is $2.85 taken.
    expect(paperSlipCheck({ slipAmountMinor: "570" }, "283", true)).toEqual({
      slipAmountMinor: "570",
      totalMinor: "285",
    });
    expect(slipAboveTwiceOrder({ slipAmountMinor: "983", totalMinor: "283" })).toBe(true);
    // Exactly twice is allowed (the server refuses above it).
    expect(slipAboveTwiceOrder({ slipAmountMinor: "566", totalMinor: "283" })).toBe(false);
  });
  it("says the slip amount is why, never the reference and time", () => {
    const said = paperPaymentProblem(invalid, false, false, {
      slipAmountMinor: "983",
      totalMinor: "283",
    });
    expect(said).toBe(
      "The payment wasn't recorded: the slip amount $9.83 is more than twice the order's $2.83. Check the amount copied from the slip, then record it again.",
    );
    expect(said).not.toContain("slip reference");
    // Another invalid entry, or no slip amount: as before.
    expect(
      paperPaymentProblem(invalid, false, false, { slipAmountMinor: "300", totalMinor: "283" }),
    ).toBe("Check the slip reference and the paid-at time.");
    expect(paperPaymentProblem(invalid)).toBe("Check the slip reference and the paid-at time.");
    setLanguageForTest("zh-Hans");
    expect(
      paperPaymentProblem(invalid, false, false, { slipAmountMinor: "983", totalMinor: "283" }),
    ).toBe(
      "付款没有记录：纸单金额 $9.83 超过订单金额 $2.83 的两倍。请核对从纸单抄下的金额，再重新记录。",
    );
  });
});
