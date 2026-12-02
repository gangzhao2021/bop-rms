import { expect, test, type Page } from "@playwright/test";
import { expectNoInternalText } from "./internal-text-guard";
import { routeStorefrontReads } from "./storefront-reads";

// Batch 74 (v15 b73 live, DEMO Store 2 order 10, B73C A (TEST)): a pay-first table whose round 1
// was paid on a guest's phone ($5.37), round 2 taken by staff on the card machine ($8.90) and
// round 3 in cash ($7.77; the drawer took $7.75). The guests left and staff cancelled all three
// and gave each back the way it was paid. The guest's Table total then read "Total ordered $16.67
// / Paid so far $22.04 / Refunded $22.02": the cancelled card and cash rounds were still on order
// and what was paid left out the cash rounding. Here the table read is the real API (composition
// and HTTP reply) on a local server, with the facts the read builds from Payment's and Ordering's
// records at each moment; only the storefront and the other table reads are synthetic.
// Batch 75 (v15 b74 live, B74G A order 12): before staff recorded the cash given back, the cash
// round told the guest "The payment is being refunded to the card that paid." and the Table total
// put the card machine's and the drawer's money under "Refund on its way"; the cash round's total
// read $7.77 while the drawer took and gave back $7.75. Each round now says how it goes back.
type Stage = "taken" | "cancelled" | "cash-back" | "given-back";
interface GuestTableHttp {
  readonly url: string;
  close(): Promise<void>;
}
let stage: Stage = "taken";
let api: GuestTableHttp;
test.beforeAll(async () => {
  // A variable path: the API's source is loaded at run time, outside this app's typecheck.
  const helper = "../../api/test-support/guest-table-after-cancel-http.ts";
  const { startGuestTableAfterCancelHttp } = (await import(helper)) as {
    startGuestTableAfterCancelHttp(origin: string, stage: () => Stage): Promise<GuestTableHttp>;
  };
  api = await startGuestTableAfterCancelHttp("http://127.0.0.1", () => stage);
});
test.afterAll(async () => api?.close());
test.beforeEach(({ context }) => routeStorefrontReads(context));
test.use({ serviceWorkers: "block" });

const id = (n: number) => "0198b074-0000-7000-8000-" + n.toString(16).padStart(12, "0");

/** What this page read of the staff call and the invitation since the count was last reset. */
const reads = new WeakMap<Page, { staffCall: number; invitation: number }>();

async function openTable(page: Page, zh: boolean) {
  reads.set(page, { staffCall: 0, invitation: 0 });
  const count = (kind: "staffCall" | "invitation") => {
    const seen = reads.get(page);
    if (seen) seen[kind] += 1;
  };
  const json = (status: number, body: unknown) => ({
    status,
    headers: { "cache-control": "no-store", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  await page.route("**/api/v1/customer/session/csrf", (route) =>
    route.fulfill(
      json(200, {
        schemaVersion: 1,
        csrfToken: "d".repeat(43),
        menuContext: {
          publicStoreReference: id(4),
          channel: "DineIn",
          locale: "en-CA",
          brandDisplayName: "DEMO Brand (TEST)",
          storeDisplayName: "DEMO Store 2 (TEST)",
        },
        visit: { publicTableReference: id(5), joined: true },
      }),
    ),
  );
  await page.route("**/api/v1/customer/order-messages", (route) =>
    route.fulfill(json(200, { schemaVersion: 1, messages: [] })),
  );
  await page.route(/\/bff\/customer\/cart(?:\?.*)?$/u, (route) =>
    route.fulfill(
      json(409, {
        schemaVersion: 1,
        error: { code: "cart_table_checking_out", messageKey: "customer.cart.table_checking_out" },
      }),
    ),
  );
  await page.route("**/bff/customer/payment-configuration", (route) =>
    route.fulfill(
      json(200, {
        schemaVersion: 1,
        mode: "stripe",
        publishableKey: "pk_test_SyntheticBrowserOnly",
        returnUrl: "https://synthetic-return.invalid/return",
        wallets: false,
        internalTestEntry: false,
      }),
    ),
  );
  // A table paying round by round has no table payment to read.
  await page.route("**/api/v1/dine-in/table-payment", (route) =>
    route.fulfill(json(404, { schemaVersion: 1, error: { code: "table_not_found" } })),
  );
  await page.route("**/api/v1/dine-in/staff-call", (route) => {
    count("staffCall");
    return route.fulfill(
      json(409, {
        schemaVersion: 1,
        error: {
          code: "dining_staff_call_not_offered",
          messageKey: "customer.dining.staff_call.not_offered",
        },
      }),
    );
  });
  await page.route("**/api/v1/dine-in/invitation", (route) => {
    count("invitation");
    return route.fulfill(json(200, { schemaVersion: 1, invitation: { canInvite: false } }));
  });
  // The table read: answered by the real API on its local server (the guest's cookie and
  // same-origin request as the pilot's own origin sends them).
  await page.route("**/api/v1/dine-in/session**", async (route) => {
    const asked = new URL(route.request().url());
    const response = await route.fetch({
      url: api.url + asked.pathname + asked.search,
      headers: {
        "sec-fetch-site": "same-origin",
        cookie: "__Host-bop-guest=" + "s".repeat(43),
        "x-csrf-token": "d".repeat(43),
      },
    });
    await route.fulfill({ response });
  });
  await page.goto("/dine-in/session");
  const toZh = page.getByRole("button", { name: "切换到中文" });
  if (zh && (await toZh.count()) > 0) await toZh.click();
  await expect(page.getByRole("region", { name: zh ? "本桌合计" : "Table total" })).toBeVisible();
  await page.waitForLoadState("networkidle");
}

const summaryOf = (page: Page, zh: boolean) =>
  page.getByRole("region", { name: zh ? "本桌合计" : "Table total" });

/** The Table total's lines as label/amount pairs, top to bottom. */
const totalLines = (page: Page, zh: boolean) =>
  summaryOf(page, zh)
    .locator("dl > div, p.order-status__total")
    .evaluateAll((rows) =>
      rows.map((row) => [
        (row.firstElementChild?.textContent ?? "").trim(),
        (row.lastElementChild?.textContent ?? "").trim(),
      ]),
    );

/**
 * One amount column (right edges within 1 px), each label at least 40 px before its amount (room
 * for wider Linux fonts) on the same line, inside the gutter, and no sideways scroll.
 */
async function expectLayout(page: Page, zh: boolean, width: number) {
  const summary = summaryOf(page, zh);
  const rows = await summary.locator("dl > div, p.order-status__total").evaluateAll((all) =>
    all.map((row) => {
      const range = (node: Element) => {
        const r = document.createRange();
        r.selectNodeContents(node);
        return r.getBoundingClientRect();
      };
      const label = range(row.firstElementChild as Element);
      const amount = range(row.lastElementChild as Element);
      return {
        row: (row.textContent ?? "").trim(),
        right: amount.right,
        gap: amount.left - label.right,
        sameLine: Math.abs(amount.top - label.top) < 12,
      };
    }),
  );
  const right = rows[0]?.right ?? 0;
  for (const row of rows) {
    expect(Math.abs(row.right - right), row.row).toBeLessThanOrEqual(1);
    expect(row.gap, row.row).toBeGreaterThanOrEqual(40);
    expect(row.sameLine, row.row).toBe(true);
  }
  const box = await summary.boundingBox();
  expect(box?.x ?? 0).toBeGreaterThanOrEqual(15);
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width - 15);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0);
  await expectNoInternalText(page);
}

function words(zh: boolean) {
  return {
    subtotal: zh ? "小计" : "Subtotal",
    tax: zh ? "税" : "Tax",
    ordered: zh ? "点单合计" : "Total ordered",
    rounding: zh ? "现金取整" : "Cash rounding",
    paidSoFar: zh ? "已付" : "Paid so far",
    waiting: zh ? "等待付款" : "Waiting for payment",
    nothing: zh ? "无" : "Nothing",
    refunded: zh ? "已退款" : "Refunded",
    paidAfterRefunds: zh ? "退款后已付" : "Paid after refunds",
    cashGivenBack: zh ? "现金已退还" : "Cash given back",
    orderMore: zh ? "继续从菜单点单" : "Order more from the menu",
    allCancelled: zh ? "这桌的所有点单都已取消。" : "Every order at this table was cancelled.",
    onItsWay: zh ? "退款处理中" : "Refund on its way",
    cardMachineToRefund: zh ? "待刷卡机退款" : "To refund on the card machine",
    cashToGiveBack: zh ? "待退还现金" : "Cash to give back",
    cashNote: zh
      ? "现金按 5\u00a0分取整，刷卡和手机付款不取整。"
      : "Cash is rounded to the nearest 5\u00a0cents; card and phone payments are not rounded.",
  };
}

for (const width of [390, 1024, 1440])
  for (const zh of [false, true])
    test.describe(`@production CUST-DINE-IN a table paid three ways, then cancelled (${zh ? "zh-Hans" : "en"} ${width})`, () => {
      test.use({ viewport: { width, height: 844 }, hasTouch: width < 768, isMobile: width < 768 });
      const text = words(zh);
      const tag = `${zh ? "zh" : "en"}-${width}`;

      test("order 10: what was ordered, paid and given back adds up at every step", async ({
        page,
      }) => {
        test.setTimeout(60_000);
        stage = "taken";
        await openTable(page, zh);
        const summary = summaryOf(page, zh);
        // Staff took round 3 in cash: what was paid is what the drawer took, said with its rounding.
        await expect
          .poll(() => totalLines(page, zh))
          .toEqual([
            [text.subtotal, "$19.51"],
            [text.tax, "$2.53"],
            [text.ordered, "$22.04"],
            [text.rounding, "\u2212$0.02"],
            [text.paidSoFar, "$22.02"],
            [text.waiting, text.nothing],
          ]);
        await expect(summary).toContainText(text.cashNote);
        await expectLayout(page, zh, width);
        // While the rounds stand, the guest can order more and the table's panels are read.
        await expect(page.getByRole("link", { name: text.orderMore })).toBeVisible();
        expect(reads.get(page)?.invitation).toBeGreaterThan(0);
        await page.screenshot({ path: `test-results/b74-taken-${tag}.png`, fullPage: true });

        // The guests left; staff cancelled the 3 rounds. The phone's refund is back; the card
        // machine's and the drawer's are still to give back.
        stage = "cancelled";
        reads.set(page, { staffCall: 0, invitation: 0 });
        await page.reload();
        await expect
          .poll(() => totalLines(page, zh))
          .toEqual([
            [text.subtotal, "$0.00"],
            [text.tax, "$0.00"],
            [text.ordered, "$0.00"],
            [text.paidSoFar, "$22.02"],
            [text.waiting, text.nothing],
            [text.refunded, "$5.37"],
            // Batch 75: staff refund $8.90 on the card machine and give back $7.75 in cash.
            [text.cardMachineToRefund, "$8.90"],
            [text.cashToGiveBack, "$7.75"],
          ]);
        await expect(summary).not.toContainText(text.onItsWay);
        // Batch 76 (polish 69, 70, 74): the guests left and the table waits for staff to close
        // it: nothing more to order, and neither the invitation nor the staff call is read (the
        // staff call answered 409 on every visit). Counted since this stage's reload.
        await expect(page.getByRole("link", { name: text.orderMore })).toHaveCount(0);
        expect(reads.get(page)).toEqual({ staffCall: 0, invitation: 0 });
        await expect(page.getByRole("region", { name: zh ? "更新" : "Updates" })).toContainText(
          text.allCancelled,
        );
        await expectLayout(page, zh, width);
        await page.screenshot({ path: `test-results/b74-cancelled-${tag}.png`, fullPage: true });

        // Staff recorded the card-machine refund and the cash given back. Batch 76 (polish 68,
        // 75): what the table paid after refunds is said ("Paid so far $22.02" beside "Refunded
        // $22.02" before), and the drawer's money as cash given back, never "Refunded".
        stage = "given-back";
        await page.reload();
        await expect
          .poll(() => totalLines(page, zh))
          .toEqual([
            [text.subtotal, "$0.00"],
            [text.tax, "$0.00"],
            [text.ordered, "$0.00"],
            [text.paidAfterRefunds, "$0.00"],
            [text.waiting, text.nothing],
            [text.refunded, "$14.27"],
            [text.cashGivenBack, "$7.75"],
          ]);
        // What v15 said: the cancelled rounds still on order and paid a few cents over.
        await expect(summary).not.toContainText("$16.67");
        await expect(summary).not.toContainText("$22.04");
        await expect(summary).not.toContainText(text.cashNote);
        await expectLayout(page, zh, width);
        await page.screenshot({ path: `test-results/b74-given-back-${tag}.png`, fullPage: true });
      });

      test("batch 75: each cancelled round says how its money goes back, and the cash round adds up", async ({
        page,
      }) => {
        test.setTimeout(60_000);
        const card = cardWords(zh);
        const round = (n: number) =>
          page.getByRole("article", { name: new RegExp(zh ? `第 ${n} 轮` : `Round ${n} `, "u") });
        stage = "taken";
        await openTable(page, zh);
        // The cash round: its total, the rounding and what the drawer took.
        await expect
          .poll(() => moneyLines(round(3)))
          .toEqual([
            [card.subtotal, "$6.88"],
            [card.tax, "$0.89"],
            [card.roundTotal, "$7.77"],
            [card.rounding, "\u2212$0.02"],
            [card.paidInCash, "$7.75"],
          ]);
        // A round on the phone or the card machine is never rounded.
        await expect(round(1)).not.toContainText(card.rounding);
        await expect(round(2)).not.toContainText(card.rounding);
        await expectNoSideScroll(page);

        stage = "cancelled";
        await page.reload();
        await expect(round(3)).toContainText(card.cashPending);
        await expect(round(3)).toContainText(card.cashNote);
        await expect(round(2)).toContainText(card.notRefundedYet);
        await expect(round(2)).toContainText(card.machineNote);
        await expect(round(1)).toContainText(card.refunded);
        for (const n of [2, 3]) {
          // What v15 told the guest who paid cash: a refund to "the card that paid", on its way.
          await expect(round(n)).not.toContainText(card.onlineNote);
          await expect(round(n)).not.toContainText(card.onItsWay);
        }
        await expect.poll(() => moneyLines(round(3))).toContainEqual([card.paidInCash, "$7.75"]);
        await expectNoSideScroll(page);
        await page.screenshot({ path: `test-results/b75-cancelled-${tag}.png`, fullPage: true });

        // Staff gave the cash back; the card machine's refund is still to make.
        stage = "cash-back";
        await page.reload();
        await expect(round(3)).toContainText(card.cashBack);
        await expect(round(3)).toContainText(card.cashBackNote);
        await expect(round(2)).toContainText(card.machineNote);
        await expect
          .poll(() => totalLines(page, zh))
          .toEqual([
            [text.subtotal, "$0.00"],
            [text.tax, "$0.00"],
            [text.ordered, "$0.00"],
            [text.paidSoFar, "$22.02"],
            [text.waiting, text.nothing],
            // Batch 76 (polish 75): the cash given back read as part of "Refunded $13.12".
            [text.refunded, "$5.37"],
            [text.cashGivenBack, "$7.75"],
            [text.cardMachineToRefund, "$8.90"],
          ]);
        await expectLayout(page, zh, width);
        await page.screenshot({ path: `test-results/b75-cash-back-${tag}.png`, fullPage: true });

        stage = "given-back";
        await page.reload();
        await expect(round(2)).toContainText(card.machineDone);
        await expect(round(3)).toContainText(card.cashBack);
        await expect(round(1)).toContainText(card.onlineDone);
        await expectNoSideScroll(page);
        await page.screenshot({ path: `test-results/b75-given-back-${tag}.png`, fullPage: true });
      });
    });

function cardWords(zh: boolean) {
  return {
    subtotal: zh ? "小计" : "Subtotal",
    tax: zh ? "税" : "Tax",
    roundTotal: zh ? "本轮合计" : "Round total",
    rounding: zh ? "现金取整" : "Cash rounding",
    paidInCash: zh ? "现金实付" : "Paid in cash",
    refunded: zh ? "已退款" : "Refunded",
    onItsWay: zh ? "退款处理中" : "Refund on its way",
    cashPending: zh ? "现金尚未退还" : "Cash not given back yet",
    cashNote: zh
      ? "店员会在餐桌或柜台把现金退还给您。"
      : "Staff give the cash back to you at your table or at the counter.",
    cashBack: zh ? "现金已退还" : "Cash given back",
    cashBackNote: zh ? "现金已退还。" : "The cash was given back.",
    notRefundedYet: zh ? "尚未退款" : "Not refunded yet",
    machineNote: zh
      ? "店员会用店内刷卡机退回付款的银行卡。"
      : "Staff refund this on the store's card machine, to the card that paid.",
    machineDone: zh
      ? "款项已通过店内刷卡机退回。"
      : "The payment was refunded on the store's card machine.",
    onlineNote: zh
      ? "款项正在退回付款的银行卡。"
      : "The payment is being refunded to the card that paid.",
    onlineDone: zh ? "款项已退回。" : "The payment was refunded.",
  };
}

/** A round card's money lines (subtotal, tax, total, cash) as label/amount pairs. */
const moneyLines = (card: ReturnType<Page["getByRole"]>) =>
  card
    .locator("dl.order-status__money > div, p.order-status__total")
    .evaluateAll((rows) =>
      rows.map((row) => [
        (row.firstElementChild?.textContent ?? "").trim(),
        (row.lastElementChild?.textContent ?? "").trim(),
      ]),
    );

async function expectNoSideScroll(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0);
  await expectNoInternalText(page);
}
