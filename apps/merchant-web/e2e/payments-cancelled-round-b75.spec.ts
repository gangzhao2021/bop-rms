import { expect, test, type Page } from "@playwright/test";
import { headers, id, inLanguage, quietFrame, sizes } from "./merchant-shell-fixture";

/**
 * Batch 75 (v15 batch 74 live, orders-read-mixed-refunds, DEMO Store 2 order 13; synthetic Store,
 * TEST-only data answered in the browser with the shapes the batch 75 acceptance reads). The guests
 * left a pay-first table and staff cancelled a round paid on the card machine ($8.90) and one paid
 * in cash ($7.77, the drawer took $7.75). The cash round's payment page read "Paid in cash $7.75"
 * but "Being refunded $7.77 / A refund of $7.77 is being made", and after the $7.75 was given back
 * "Refunded $7.77"; the card round's page said "A refund of $8.90 is being made" while it waited for
 * staff to refund it on the machine. Now each says what staff still do and what it moves, sends
 * them to the order to record it (never to Approvals), and Refunded is what the drawer gave back,
 * in English and Chinese at 390, 1024 and 1440.
 */
const order = id(750),
  batch = id(751);

type Stage = "CardWaiting" | "CashWaiting" | "CashGivenBack";
const intent = (stage: Stage) => (stage === "CardWaiting" ? id(752) : id(753));

function context(stage: Stage) {
  const card = stage === "CardWaiting";
  const given = stage === "CashGivenBack";
  return {
    paymentIntentReference: intent(stage),
    paymentAttemptReference: card ? id(754) : id(755),
    orderReference: order,
    orderBatchReference: batch,
    observedAt: new Date().toISOString(),
    paymentState: "Captured",
    paymentMethod: "CardMachine",
    paidInCash: !card,
    cashLeftMinor: card ? null : given ? "0" : "775",
    cashGivenBackMinor: card ? null : given ? "775" : "0",
    ...(card ? {} : { cashRoundingMinor: "-2" }),
    currencyCode: "CAD",
    capturedAmountMinor: card ? "890" : "777",
    confirmedRefundMinor: given ? "777" : "0",
    pendingRefundMinor: card ? "890" : given ? "0" : "777",
    ...(given ? {} : { staffRefundOwedMinor: card ? "890" : "775" }),
    canRequest: true,
    requestBlocked: null,
    canSend: true,
    canRecover: false,
    recoveries: [],
    cashTakeBackLeftMinor: null,
    recoveryUnreadable: false,
  };
}

const items = {
  orderReference: order,
  orderNumber: "13",
  canRequest: true,
  claimVersion: 0,
  recentRequests: [],
  items: [
    {
      orderBatchReference: batch,
      orderItemReference: id(756),
      label: "Beef noodle soup (TEST)",
      quantity: 1,
      unclaimedQuantity: 0,
      paymentCaptured: true,
      refundedByCancellation: true,
      paymentIntentReference: id(753),
      paymentMethod: "CardMachine",
    },
  ],
};

const expected: Record<
  Stage,
  Record<"en" | "zh-Hans", { cells: string[][]; waiting: string | null }>
> = {
  CardWaiting: {
    en: {
      cells: [
        ["State", "Paid, to refund on the card machine"],
        ["Paid", "$8.90"],
        ["Refunded", "$0.00"],
        ["To refund on the card machine", "$8.90"],
      ],
      waiting: "Waiting for staff to refund $8.90 on the card machine and record it on the order.",
    },
    "zh-Hans": {
      cells: [
        ["状态", "已付款，待在刷卡机上退款"],
        ["已付款", "$8.90"],
        ["已退款", "$0.00"],
        // b76 (v15 b75 live, 390): short enough to stay on one line on a phone.
        ["待刷卡机退款", "$8.90"],
      ],
      waiting: "等待员工在刷卡机上退款 $8.90，并在订单上记录。",
    },
  },
  CashWaiting: {
    en: {
      cells: [
        ["State", "Paid, to give back in cash"],
        ["Before cash rounding", "$7.77"],
        ["Cash rounding", "−$0.02"],
        ["Paid in cash", "$7.75"],
        ["Refunded", "$0.00"],
        ["To give back in cash", "$7.75"],
      ],
      waiting:
        "Waiting for staff to give back $7.75 in cash from the drawer and record it on the order.",
    },
    "zh-Hans": {
      cells: [
        ["状态", "已付款，待退还现金"],
        ["现金取整前", "$7.77"],
        ["现金取整", "−$0.02"],
        ["现金付款", "$7.75"],
        ["已退款", "$0.00"],
        ["待退还现金", "$7.75"],
      ],
      waiting: "等待员工从钱箱退还现金 $7.75，并在订单上记录。",
    },
  },
  CashGivenBack: {
    en: {
      cells: [
        ["State", "Refunded"],
        ["Before cash rounding", "$7.77"],
        ["Cash rounding", "−$0.02"],
        ["Paid in cash", "$7.75"],
        ["Refunded", "$7.75"],
        ["Being refunded", "$0.00"],
      ],
      waiting: null,
    },
    "zh-Hans": {
      cells: [
        ["状态", "已退款"],
        ["现金取整前", "$7.77"],
        ["现金取整", "−$0.02"],
        ["现金付款", "$7.75"],
        ["已退款", "$7.75"],
        ["退款中", "$0.00"],
      ],
      waiting: null,
    },
  },
};

/** Each summary cell: its words and its amount, and whether either spills out of its cell. */
async function cells(page: Page) {
  return page.locator(".refund-summary dl > div").evaluateAll((rows) =>
    rows.map((row) => {
      const term = row.querySelector("dt") as HTMLElement;
      const amount = row.querySelector("dd") as HTMLElement;
      // b76: how many lines the words take (a label split across two lines reads badly).
      const range = document.createRange();
      range.selectNodeContents(term);
      const tops = new Set(
        [...range.getClientRects()]
          .filter((rect) => rect.width > 0)
          .map((rect) => Math.round(rect.top)),
      );
      return {
        term: term.textContent ?? "",
        termLines: tops.size,
        amount: amount.textContent ?? "",
        overflow: Math.max(
          term.scrollWidth - term.clientWidth,
          amount.scrollWidth - amount.clientWidth,
        ),
      };
    }),
  );
}

for (const stage of ["CardWaiting", "CashWaiting", "CashGivenBack"] as const)
  for (const language of ["en", "zh-Hans"] as const)
    for (const [width, height] of sizes) {
      test(`@production b75: a cancelled round's payment page says what staff still do and what it moves (${stage}, ${language}, ${width})`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height });
        await inLanguage(page, language);
        await quietFrame(page);
        await page.route("**/merchant/payments/refunds/context", (route) =>
          route.fulfill({ headers, json: context(stage) }),
        );
        await page.route("**/merchant/payments/refunds/items", (route) =>
          route.fulfill({ headers, json: items }),
        );
        await page.goto("/app/operations/payments/" + intent(stage) + "/refund");
        const main = page.getByRole("main");
        await expect(main.locator(".refund-summary")).toBeVisible();
        const want = expected[stage][language];
        const said = await cells(page);
        expect(said.map((cell) => [cell.term, cell.amount])).toEqual(want.cells);
        for (const cell of said) expect(cell.overflow, cell.term).toBeLessThanOrEqual(0);
        // b76: in Chinese the card machine label stays on one line, a phone included.
        if (language === "zh-Hans")
          for (const cell of said.filter((cell) => cell.term.startsWith("待")))
            expect(cell.termLines, cell.term).toBe(1);
        const blocked = main.locator(".refund-blocked");
        if (want.waiting === null) {
          await expect(main).not.toContainText(/being made|正在处理/u);
          await expect(blocked).not.toContainText(language === "en" ? "Waiting" : "等待");
        } else {
          await expect(blocked).toContainText(want.waiting);
          // Recorded on the order (as Back to order), not approved: Approvals is not offered.
          const open = blocked.getByRole("link", {
            name: language === "en" ? "Open order" : "打开订单",
          });
          await expect(open).toHaveAttribute("href", "/operations/orders/" + order);
          await expect(blocked.getByRole("link", { name: /Approvals|审批/u })).toHaveCount(0);
          await expect(main).not.toContainText(/is being made|正在处理/u);
        }
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
        ).toBeLessThanOrEqual(0);
        await page.screenshot({
          path: `test-results/b75-payments-cancelled-round-${stage}-${language}-${width}.png`,
          fullPage: true,
        });
      });
    }
