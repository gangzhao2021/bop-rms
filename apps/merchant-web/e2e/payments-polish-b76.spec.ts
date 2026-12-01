import { expect, test } from "@playwright/test";
import { headers, id, inLanguage, quietFrame, sizes } from "./merchant-shell-fixture";

/**
 * Batch 76 polish (synthetic Store, TEST-only data answered in the browser with the shapes the
 * payment context sends).
 *
 * Partly refunded (v15 b69 live, TM2 counter order 1): a counter cash payment with a $14.13 refund
 * given back as $14.15 showed the summary but not "Refunds on this order" until staff pressed
 * Start a refund. Now the refunds already made are listed on load, beside Start a refund, with no
 * request form of its own.
 *
 * Table cash (v15 b75 live, DEMO Store 2 payment 3): a $7.77 table cash round taken as $7.75 and
 * given back in full read "Paid in cash at the counter … recorded here", and Take money back
 * offered "Amount (up to $7.77)". Now it says at the table, recorded on the order, and takes back
 * at most the $7.75 the drawer gave back. In English and Chinese at 390, 1024 and 1440.
 */
const order = id(760),
  batch = id(761),
  counterIntent = id(762),
  tableIntent = id(763);

type Stage = "PartlyRefunded" | "TableCashGivenBack";
const intentOf = (stage: Stage) => (stage === "PartlyRefunded" ? counterIntent : tableIntent);

function context(stage: Stage) {
  const partly = stage === "PartlyRefunded";
  return {
    paymentIntentReference: intentOf(stage),
    paymentAttemptReference: id(764),
    orderReference: order,
    orderBatchReference: batch,
    observedAt: new Date().toISOString(),
    paymentState: "Captured",
    paymentMethod: "CardMachine",
    paidInCash: true,
    cashLeftMinor: partly ? "1415" : "0",
    cashGivenBackMinor: partly ? "1415" : "775",
    cashRoundingMinor: partly ? "2" : "-2",
    cashTakenAt: partly ? "Counter" : "Table",
    currencyCode: "CAD",
    capturedAmountMinor: partly ? "2828" : "777",
    confirmedRefundMinor: partly ? "1413" : "777",
    pendingRefundMinor: "0",
    canRequest: true,
    requestBlocked: null,
    canSend: true,
    canRecover: !partly,
    recoveries: [],
    cashTakeBackLeftMinor: null,
    recoveryUnreadable: false,
  };
}

function items(stage: Stage) {
  const partly = stage === "PartlyRefunded";
  return {
    orderReference: order,
    orderNumber: partly ? "1" : "13",
    canRequest: true,
    claimVersion: partly ? 1 : 0,
    recentRequests: partly
      ? [
          {
            requestReference: id(765),
            operationReference: id(766),
            claimVersion: 1,
            requestedAt: "2026-11-30T16:04:30.000Z",
            reasonCode: "CUSTOMER_REQUEST",
            currencyCode: "CAD",
            amountMinor: "1413",
            decline: null,
            progress: "Refunded",
            paymentMethod: "CardMachine",
            cashGivenBackMinor: "1415",
          },
        ]
      : [],
    items: [
      {
        orderBatchReference: batch,
        orderItemReference: id(767),
        label: "Beef noodle soup (TEST)",
        quantity: 2,
        unclaimedQuantity: partly ? 1 : 0,
        paymentCaptured: true,
        refundedByCancellation: !partly,
        paymentIntentReference: intentOf(stage),
        paymentMethod: "CardMachine",
      },
    ],
  };
}

const status = {
  orderReference: order,
  requestReference: id(765),
  operationReference: id(766),
  observedAt: new Date().toISOString(),
  currencyCode: "CAD",
  amountMinor: "1413",
  payments: [
    {
      paymentAttemptReference: id(764),
      paymentIntentReference: counterIntent,
      state: "Confirmed",
      method: "CardMachine",
      refundedOnCardMachineAt: "2026-11-30T16:04:42.000Z",
      cardMachineSlipReference: null,
      executionOperationReference: null,
      executionApprovalReference: null,
      amountMinor: "1413",
      confirmedMinor: "1413",
      pendingMinor: "0",
      cashGivenBackMinor: "1415",
    },
  ],
};

for (const stage of ["PartlyRefunded", "TableCashGivenBack"] as const)
  for (const language of ["en", "zh-Hans"] as const)
    for (const [width, height] of sizes) {
      const zh = language === "zh-Hans";
      test(`@production b76: a cash payment's page lists its refunds and says where the cash was taken (${stage}, ${language}, ${width})`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height });
        await inLanguage(page, language);
        await quietFrame(page);
        await page.route("**/merchant/payments/refunds/context", (route) =>
          route.fulfill({ headers, json: context(stage) }),
        );
        await page.route("**/merchant/payments/refunds/items", (route) =>
          route.fulfill({ headers, json: items(stage) }),
        );
        await page.route("**/merchant/payments/refunds/status", (route) =>
          route.fulfill({ headers, json: status }),
        );
        // The payment's own page (not the refund step), as Orders opens it.
        await page.goto("/app/operations/payments/" + intentOf(stage));
        const main = page.getByRole("main");
        await expect(main.locator(".refund-summary")).toBeVisible();
        const note = main.locator(".refund-summary__note");
        if (stage === "PartlyRefunded") {
          await expect(note).toContainText(zh ? "在柜台用现金付款" : "Paid in cash at the counter");
          // The refund already made is listed on load, beside Start a refund.
          const list = main.getByRole("region", {
            name: zh ? "这笔订单的退款" : "Refunds on this order",
          });
          await expect(list).toBeVisible();
          await expect(list.locator(".refund-request")).toHaveCount(1);
          await expect(list).toContainText("$14.15");
          await expect(
            main.getByRole("link", { name: zh ? "发起退款" : "Start a refund" }),
          ).toBeVisible();
          // No request form on the payment page itself.
          await expect(main.getByText(zh ? "要退的菜品" : "What to refund")).toHaveCount(0);
          await expect(
            main.getByRole("heading", { name: zh ? "申请退款" : "Request a refund" }),
          ).toHaveCount(0);
        } else {
          await expect(note).toContainText(
            zh
              ? "在餐桌边用现金付款。退款从钱箱以现金退还（按 5 分取整），并在订单上记录"
              : "Paid in cash at the table. Its refunds are given back in cash from the drawer, in whole nickels (rounded to 5 cents), and recorded on the order",
          );
          await expect(note).not.toContainText(zh ? "柜台" : "counter");
          await main.getByRole("button", { name: zh ? "收回多退的钱" : "Take money back" }).click();
          // At most the $7.75 the drawer gave back, never the order's $7.77.
          await expect(main.locator("label[for=recovery-amount]")).toHaveText(
            zh ? "金额（最多 $7.75）" : "Amount (up to $7.75)",
          );
        }
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
        ).toBeLessThanOrEqual(0);
        await page.screenshot({
          path: `test-results/b76-payments-${stage}-${language}-${width}.png`,
          fullPage: true,
        });
      });
    }
