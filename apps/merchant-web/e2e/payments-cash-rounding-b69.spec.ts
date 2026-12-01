import { expect, test, type Page } from "@playwright/test";
import { headers, id, inLanguage, quietFrame, sizes } from "./merchant-shell-fixture";

/**
 * Batch 69 (inventory 2026-11-30; synthetic Store, TEST-only data answered in the browser with the
 * shapes v15 sends): on Payments a counter order of $29.38 paid in cash, the drawer taking $29.40,
 * read "Paid $29.38" with no rounding, while Orders (b68) and the day's cash count read $29.40.
 * Now it reads Before cash rounding $29.38, Cash rounding +$0.02, Paid in cash $29.40 on one row,
 * and TM2 order 8 ($3.67 taken as $3.65, all given back) reads Paid in cash $3.65 beside Cash
 * given back from the drawer $3.65, in English and Chinese at 390, 1024 and 1440.
 */
const intent = id(691),
  attempt = id(692),
  order = id(690),
  batch = id(693);

function context(refunded: boolean) {
  return {
    paymentIntentReference: intent,
    paymentAttemptReference: attempt,
    orderReference: order,
    orderBatchReference: batch,
    observedAt: new Date().toISOString(),
    paymentState: "Captured",
    paymentMethod: "CardMachine",
    paidInCash: true,
    cashLeftMinor: refunded ? "0" : "2940",
    cashGivenBackMinor: refunded ? "365" : "0",
    cashRoundingMinor: refunded ? "-2" : "2",
    currencyCode: "CAD",
    capturedAmountMinor: refunded ? "367" : "2938",
    confirmedRefundMinor: refunded ? "367" : "0",
    pendingRefundMinor: "0",
    canRequest: true,
    requestBlocked: null,
    canSend: true,
  };
}

function items(refunded: boolean) {
  return {
    orderReference: order,
    orderNumber: refunded ? "8" : "12",
    canRequest: true,
    claimVersion: refunded ? 1 : 0,
    recentRequests: refunded
      ? [
          {
            requestReference: id(694),
            operationReference: id(695),
            claimVersion: 1,
            requestedAt: "2026-11-27T16:04:30.000Z",
            reasonCode: "CUSTOMER_REQUEST",
            currencyCode: "CAD",
            amountMinor: "367",
            decline: null,
            progress: "Refunded",
            paymentMethod: "CardMachine",
            cashGivenBackMinor: "365",
          },
        ]
      : [],
    items: [
      {
        orderBatchReference: batch,
        orderItemReference: id(696),
        label: refunded ? "Soy milk (Hot) (TEST)" : "Beef noodle soup (TEST)",
        quantity: 1,
        unclaimedQuantity: refunded ? 0 : 1,
        paymentCaptured: true,
        refundedByCancellation: false,
        paymentIntentReference: intent,
        paymentMethod: "CardMachine",
      },
    ],
  };
}

const status = {
  orderReference: order,
  requestReference: id(694),
  operationReference: id(695),
  observedAt: new Date().toISOString(),
  currencyCode: "CAD",
  amountMinor: "367",
  payments: [
    {
      paymentAttemptReference: attempt,
      paymentIntentReference: intent,
      state: "Confirmed",
      method: "CardMachine",
      refundedOnCardMachineAt: "2026-11-27T16:04:42.000Z",
      cardMachineSlipReference: null,
      executionOperationReference: null,
      executionApprovalReference: null,
      amountMinor: "367",
      confirmedMinor: "367",
      pendingMinor: "0",
      cashGivenBackMinor: "365",
    },
  ],
};

/** Each summary cell: its words, its amount and where they sit. */
async function cells(page: Page) {
  return page.locator(".refund-summary dl > div").evaluateAll((rows) =>
    rows.map((row) => {
      const term = row.querySelector("dt") as HTMLElement;
      const amount = row.querySelector("dd") as HTMLElement;
      const box = amount.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(amount);
      return {
        term: term.textContent ?? "",
        amount: amount.textContent ?? "",
        amountTop: box.top,
        amountLines: [...range.getClientRects()].filter((rect) => rect.width > 0).length,
        cellTop: row.getBoundingClientRect().top,
        termOverflow: term.scrollWidth - term.clientWidth,
      };
    }),
  );
}

for (const refunded of [false, true])
  for (const language of ["en", "zh-Hans"] as const)
    for (const [width, height] of sizes) {
      const zh = language === "zh-Hans";
      test(`@production b69: Payments says what the drawer took for a rounded cash order, ${refunded ? "refunded in full" : "paid"} (${language}, ${width})`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height });
        await inLanguage(page, language);
        await quietFrame(page);
        await page.route("**/merchant/payments/refunds/context", (route) =>
          route.fulfill({ headers, json: context(refunded) }),
        );
        await page.route("**/merchant/payments/refunds/items", (route) =>
          route.fulfill({ headers, json: items(refunded) }),
        );
        await page.route("**/merchant/payments/refunds/status", (route) =>
          route.fulfill({ headers, json: status }),
        );
        await page.goto("/app/operations/payments/" + intent + "/refund");
        const summary = page.locator(".refund-summary");
        await expect(summary).toBeVisible();
        const said = await cells(page);
        expect(said.map((cell) => [cell.term, cell.amount])).toEqual(
          refunded
            ? zh
              ? [
                  ["状态", "已退款"],
                  ["现金取整前", "$3.67"],
                  ["现金取整", "−$0.02"],
                  ["现金付款", "$3.65"],
                  ["已退款", "$3.67"],
                  ["从钱箱退还的现金", "$3.65"],
                  ["退款中", "$0.00"],
                ]
              : [
                  ["State", "Refunded"],
                  ["Before cash rounding", "$3.67"],
                  ["Cash rounding", "−$0.02"],
                  ["Paid in cash", "$3.65"],
                  ["Refunded", "$3.67"],
                  ["Cash given back from the drawer", "$3.65"],
                  ["Being refunded", "$0.00"],
                ]
            : zh
              ? [
                  ["状态", "已付款"],
                  ["现金取整前", "$29.38"],
                  ["现金取整", "+$0.02"],
                  ["现金付款", "$29.40"],
                  ["已退款", "$0.00"],
                  ["退款中", "$0.00"],
                ]
              : [
                  ["State", "Paid"],
                  ["Before cash rounding", "$29.38"],
                  ["Cash rounding", "+$0.02"],
                  ["Paid in cash", "$29.40"],
                  ["Refunded", "$0.00"],
                  ["Being refunded", "$0.00"],
                ],
        );
        // The amount before rounding, the rounding and the cash paid sit on one row, their amounts
        // level with each other, each on one line; no words spill out of their cell.
        const [, before, rounding, paid] = said;
        for (const cell of [before, rounding, paid]) {
          expect(Math.abs((cell?.cellTop ?? 0) - (before?.cellTop ?? 1))).toBeLessThanOrEqual(1);
          expect(Math.abs((cell?.amountTop ?? 0) - (before?.amountTop ?? 1))).toBeLessThanOrEqual(
            1,
          );
        }
        for (const cell of said) {
          expect(cell.amountLines, cell.term).toBe(1);
          expect(cell.termOverflow, cell.term).toBeLessThanOrEqual(0);
        }
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
        ).toBeLessThanOrEqual(0);
        await page.screenshot({
          path: `test-results/b69-payments-cash-rounding-${refunded ? "refunded" : "paid"}-${language}-${width}.png`,
          fullPage: true,
        });
      });
    }
