import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setLanguageForTest } from "./i18n/i18n.js";
import { PaymentFinancialSummary } from "./RefundPaymentPage.js";

/**
 * Batch 76 polish (v15 b75 live, DEMO Store 2 payment 3; TEST-only data): a $7.77 table cash round
 * taken as $7.75 read "Paid in cash at the counter … and recorded here", though it was taken at the
 * table and its refund was recorded on the order.
 */
afterEach(() => setLanguageForTest("en"));

describe("b76: a cash payment's note says where the cash was taken", () => {
  const id = (n: number) => "0190b176-0000-7000-8000-" + n.toString(16).padStart(12, "0");
  const context = {
    paymentIntentReference: id(1),
    paymentAttemptReference: id(2),
    orderReference: id(3),
    orderBatchReference: id(4),
    observedAt: "2026-12-01T16:05:00.000Z",
    paymentState: "Captured" as const,
    paymentMethod: "CardMachine" as const,
    paidInCash: true,
    cashLeftMinor: "0",
    cashGivenBackMinor: "775",
    cashRoundingMinor: "-2",
    currencyCode: "CAD" as const,
    capturedAmountMinor: "777",
    confirmedRefundMinor: "777",
    pendingRefundMinor: "0",
    canRequest: true,
    requestBlocked: null,
    canSend: true,
    canRecover: false,
    recoveries: [],
    cashTakeBackLeftMinor: null,
    recoveryUnreadable: false,
  };
  const note = (value: object) =>
    renderToStaticMarkup(
      <PaymentFinancialSummary
        initial={value as never}
        csrf="c"
        revision={0}
        onContext={vi.fn()}
      />,
    ).match(/<p class="refund-summary__note">(.*?)<\/p>/u)?.[1];
  it("at the table: recorded on the order; at the counter (or not known): recorded here", () => {
    expect(note({ ...context, cashTakenAt: "Table" })).toBe(
      "Paid in cash at the table. Its refunds are given back in cash from the drawer, in whole nickels (rounded to 5 cents), and recorded on the order; they count on the day they are given back.",
    );
    for (const counter of [{ ...context, cashTakenAt: "Counter" }, context])
      expect(note(counter)).toBe(
        "Paid in cash at the counter. Its refunds are given back in cash from the drawer, in whole nickels (rounded to 5 cents), and recorded here; they count on the day they are given back.",
      );
    setLanguageForTest("zh-Hans");
    expect(note({ ...context, cashTakenAt: "Table" })).toBe(
      "在餐桌边用现金付款。退款从钱箱以现金退还（按 5 分取整），并在订单上记录；按退还当天计入。",
    );
  });
});
