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
type Stage = "taken" | "cancelled" | "given-back";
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

async function openTable(page: Page, zh: boolean) {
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
  await page.route("**/api/v1/dine-in/staff-call", (route) =>
    route.fulfill(
      json(409, {
        schemaVersion: 1,
        error: {
          code: "dining_staff_call_not_offered",
          messageKey: "customer.dining.staff_call.not_offered",
        },
      }),
    ),
  );
  await page.route("**/api/v1/dine-in/invitation", (route) =>
    route.fulfill(json(200, { schemaVersion: 1, invitation: { canInvite: false } })),
  );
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
    onItsWay: zh ? "退款处理中" : "Refund on its way",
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
        await page.screenshot({ path: `test-results/b74-taken-${tag}.png`, fullPage: true });

        // The guests left; staff cancelled the 3 rounds. The phone's refund is back; the card
        // machine's and the drawer's are still to give back.
        stage = "cancelled";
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
            [text.onItsWay, "$16.65"],
          ]);
        await expectLayout(page, zh, width);
        await page.screenshot({ path: `test-results/b74-cancelled-${tag}.png`, fullPage: true });

        // Staff recorded the card-machine refund and the cash given back.
        stage = "given-back";
        await page.reload();
        await expect
          .poll(() => totalLines(page, zh))
          .toEqual([
            [text.subtotal, "$0.00"],
            [text.tax, "$0.00"],
            [text.ordered, "$0.00"],
            [text.paidSoFar, "$22.02"],
            [text.waiting, text.nothing],
            [text.refunded, "$22.02"],
          ]);
        // What v15 said: the cancelled rounds still on order and paid a few cents over.
        await expect(summary).not.toContainText("$16.67");
        await expect(summary).not.toContainText("$22.04");
        await expect(summary).not.toContainText(text.cashNote);
        await expectLayout(page, zh, width);
        await page.screenshot({ path: `test-results/b74-given-back-${tag}.png`, fullPage: true });
      });
    });
