import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { createOrdinaryRefundClient } from "./ordinary-refund-client.js";
import { PaymentFinancialSummary } from "./RefundPaymentPage.js";
import { setLanguageForTest } from "./i18n/i18n.js";

/**
 * Batch 69 (inventory 2026-11-30, TEST-only data): a counter order of $29.38 was paid in cash and
 * the drawer took $29.40 (rounded to 5 cents). The Payments page read "Paid $29.38" with no cash
 * rounding, while Orders (b68) and the day's cash count read $29.40, so a manager counting the
 * drawer thought it was 2 cents short. The page now says the amount before rounding, the cash
 * rounding and what was paid in cash, so the figures add up as on Orders.
 */
const id = (n: number) => "0190b169-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const csrf = "a".repeat(43);

afterEach(() => setLanguageForTest("en"));

/** The context reply as v15 sends it for a counter cash payment (b13/b10 fields included). */
const reply = {
  paymentIntentReference: id(1),
  paymentAttemptReference: id(2),
  orderReference: id(3),
  orderBatchReference: id(4),
  observedAt: "2026-11-30T16:05:00.000Z",
  paymentState: "Captured",
  paymentMethod: "CardMachine",
  paidInCash: true,
  cashLeftMinor: "2940",
  cashGivenBackMinor: "0",
  currencyCode: "CAD",
  capturedAmountMinor: "2938",
  confirmedRefundMinor: "0",
  pendingRefundMinor: "0",
  canRequest: true,
  requestBlocked: null,
  canSend: true,
  canRecover: false,
  recoveries: [],
  cashTakeBackLeftMinor: null,
  recoveryUnreadable: false,
};
const response = (value: unknown) =>
  new Response(JSON.stringify(value), {
    status: 200,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

async function read(value: unknown) {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(response(value));
  return createOrdinaryRefundClient(fetcher).context(id(1), csrf);
}

/** Each line of the summary: its words and its amount, in order. */
function lines(html: string): string[][] {
  return [...html.matchAll(/<dt>(.*?)<\/dt><dd>(.*?)<\/dd>/gu)].map((m) => [
    m[1] ?? "",
    m[2] ?? "",
  ]);
}

function summary(context: Awaited<ReturnType<typeof read>>) {
  return lines(
    renderToStaticMarkup(
      <PaymentFinancialSummary initial={context} csrf={csrf} revision={0} onContext={vi.fn()} />,
    ),
  );
}

it("b69: reads a cash payment's rounding, only for cash and only to whole nickels", async () => {
  expect(await read({ ...reply, cashRoundingMinor: "2" })).toMatchObject({
    cashRoundingMinor: "2",
  });
  expect(
    await read({ ...reply, capturedAmountMinor: "367", cashRoundingMinor: "-2" }),
  ).toMatchObject({ cashRoundingMinor: "-2" });
  // An older server says nothing: the page shows what it showed before.
  expect(await read(reply)).not.toHaveProperty("cashRoundingMinor");
  // A card payment has no cash rounding; the rounding must land on whole nickels.
  for (const wrong of [
    {
      ...reply,
      paidInCash: false,
      cashLeftMinor: null,
      cashGivenBackMinor: null,
      cashRoundingMinor: "2",
    },
    { ...reply, cashRoundingMinor: "1" },
    { ...reply, cashRoundingMinor: "3" },
    { ...reply, cashRoundingMinor: "-0" },
    { ...reply, cashRoundingMinor: 2 },
  ])
    await expect(read(wrong)).rejects.toThrow();
});

it("b69: $29.38 paid as $29.40 in cash says the rounding and the cash taken, adding up", async () => {
  const context = await read({ ...reply, cashRoundingMinor: "2" });
  expect(summary(context)).toEqual([
    ["State", "Paid"],
    ["Before cash rounding", "$29.38"],
    ["Cash rounding", "+$0.02"],
    ["Paid in cash", "$29.40"],
    ["Refunded", "$0.00"],
    ["Being refunded", "$0.00"],
  ]);
  setLanguageForTest("zh-Hans");
  expect(summary(context)).toEqual([
    ["状态", "已付款"],
    ["现金取整前", "$29.38"],
    ["现金取整", "+$0.02"],
    ["现金付款", "$29.40"],
    ["已退款", "$0.00"],
    ["退款中", "$0.00"],
  ]);
});

it("b69: refunded in full after rounding down, the cash paid and given back are the same", async () => {
  // TM2 order 8 (b68): $3.67 taken as $3.65, all $3.65 given back from the drawer.
  const context = await read({
    ...reply,
    capturedAmountMinor: "367",
    cashRoundingMinor: "-2",
    confirmedRefundMinor: "367",
    cashLeftMinor: "0",
    cashGivenBackMinor: "365",
  });
  expect(summary(context)).toEqual([
    ["State", "Refunded"],
    ["Before cash rounding", "$3.67"],
    ["Cash rounding", "−$0.02"],
    ["Paid in cash", "$3.65"],
    // b75: what the drawer gave back, as Paid in cash is what it took.
    ["Refunded", "$3.65"],
    ["Being refunded", "$0.00"],
  ]);
});

it("b69: cash with nothing to round, and card payments, read as before", async () => {
  const exact = summary(
    await read({ ...reply, capturedAmountMinor: "2940", cashRoundingMinor: "0" }),
  );
  expect(exact.slice(0, 2)).toEqual([
    ["State", "Paid"],
    ["Paid", "$29.40"],
  ]);
  expect(exact.map(([term]) => term)).not.toContain("Cash rounding");
  const card = summary(
    await read({ ...reply, paidInCash: false, cashLeftMinor: null, cashGivenBackMinor: null }),
  );
  expect(card.slice(0, 2)).toEqual([
    ["State", "Paid"],
    ["Paid", "$29.38"],
  ]);
});
