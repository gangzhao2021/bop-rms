import { expect, test, type Page } from "@playwright/test";
import { json, money, stubTableGuest } from "./guest-v3-fixtures";
import { receipt } from "./receipt-fixture";
import { routeStorefrontReads } from "./storefront-reads";

// Batch 76 (polish round, Owner 2026-12-01), on the production PWA with synthetic HTTP answers in
// the shapes v15 sent. Measured at 390, 1024 and 1440 in English and Chinese with the machine's
// fonts (DejaVu on Linux CI); every check compares one block of the page with another, never a
// font's own pixel size.
//  - Polish 29 (v15 b67 live, P65 B): after staff took cash for the table, the guest's Table total
//    set Subtotal/Tax/Cash rounding/Paid in 14 px grey with 600 amounts, unlike the Round block
//    above it, and Cash rounding and Paid each sat in a group of their own (47 px apart), so
//    $14.13 + $0.02 = $14.15 read less clearly.
//  - Polish 28 (v15 b67 live, DEMO pickup order 2): the receipt's Items started 8 px under their
//    heading and Payment's "Paid" 16 px under its heading; side by side at 1024 and 1440 the first
//    rows were about 9 px out of line.
//  - Polish 26 (b67 build): at 1024 the Store's privacy notice line sat above "Merchant and order".
test.beforeEach(({ context }) => routeStorefrontReads(context));
test.use({ serviceWorkers: "block" });

async function chooseChinese(page: Page) {
  const button = page.getByRole("button", { name: /^(切换到中文|Switch to English)$/u }).first();
  await button.waitFor();
  const toZh = page.getByRole("button", { name: "切换到中文" });
  if ((await toZh.count()) > 0) await toZh.click();
  await expect(page.locator("html")).toHaveAttribute("lang", /^zh/u);
}

async function noSidewaysScroll(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0);
}

/** P65 B: $14.13 on the bill, the round on it, and the cash the drawer took ($14.15). */
async function openCashPaidTable(page: Page) {
  const bill = {
    items: money("1250"),
    takenOff: money("0"),
    pointsUsed: money("0"),
    subtotal: money("1250"),
    tax: money("163"),
    total: money("1413"),
  };
  await stubTableGuest(page, {
    session: (base) => ({
      ...base,
      rounds: (base.rounds as Record<string, unknown>[]).map((round) => ({
        ...round,
        items: (round.items as Record<string, unknown>[]).map((item) => ({
          ...item,
          lineTotal: money("1413"),
          priceBeforeTax: money("1250"),
        })),
        subtotal: money("1250"),
        tax: money("163"),
        itemsTotal: money("1413"),
        bill,
      })),
      summary: {
        paid: money("1415"),
        refunded: money("0"),
        refundPending: money("0"),
        due: money("0"),
        bill,
        tableTip: money("0"),
        cashRounding: money("2"),
        ordered: { subtotal: money("1250"), tax: money("163"), total: money("1413") },
      },
    }),
  });
  await page.route("**/api/v1/dine-in/table-payment**", (route) =>
    route.fulfill(json(404, { schemaVersion: 1, error: { code: "table_not_found" } })),
  );
  await page.goto("/dine-in/session");
}

/** A block's money lines, top to bottom: label, its type and the amount's weight. */
function moneyLines(page: Page, selector: string) {
  return page.locator(selector).evaluate((block) =>
    [...block.querySelectorAll("dl > div, p.order-status__total")]
      .filter((row) => !row.closest(".dining-session__round-facts"))
      .map((row) => {
        const label = row.firstElementChild as HTMLElement;
        const amount = row.lastElementChild as HTMLElement;
        const l = getComputedStyle(label);
        const a = getComputedStyle(amount);
        return {
          label: (label.textContent ?? "").trim(),
          top: label.getBoundingClientRect().top,
          group: row.parentElement,
          size: l.fontSize,
          labelWeight: l.fontWeight,
          labelColor: l.color,
          amountSize: a.fontSize,
          amountWeight: a.fontWeight,
          amountColor: a.color,
          total: row.matches("p.order-status__total"),
        };
      })
      .map((line, index, all) => ({
        ...line,
        group: undefined,
        // The step from the line above; a list of lines after the first starts a new group (a
        // total line closes its group).
        step: index === 0 ? null : line.top - (all[index - 1]?.top ?? 0),
        newGroup:
          !line.total &&
          ((before) => before !== undefined && before.group !== line.group)(
            all.slice(0, index).findLast((before) => !before.total),
          ),
      })),
  );
}

/** Every receipt section with a heading, measured. */
function receiptSections(page: Page) {
  return page.locator(".receipt-page__content").evaluate((content) =>
    [...content.children]
      .filter((child) => child.tagName === "SECTION" && child.querySelector(":scope > h2"))
      .map((section) => {
        const heading = section.querySelector(":scope > h2") as HTMLElement;
        const rows = [...section.querySelectorAll("p, li, dl > div, address")]
          .filter((element) => (element as HTMLElement).offsetParent !== null)
          .map((element) => element.getBoundingClientRect())
          .filter((box) => box.height > 0);
        const box = section.getBoundingClientRect();
        return {
          className: section.className,
          top: box.top,
          bottom: box.bottom,
          headingBottom: heading.getBoundingClientRect().bottom,
          firstRowTop: Math.min(...rows.map((row) => row.top)),
          firstText: (section.querySelector("li, dl > div > dt, p")?.textContent ?? "").trim(),
        };
      }),
  );
}

for (const width of [390, 1024, 1440])
  for (const zh of [false, true])
    test.describe(`@production batch 76 guest table total and receipt (${zh ? "zh-Hans" : "en"} ${String(width)})`, () => {
      test.use({
        viewport: { width, height: width === 390 ? 844 : 900 },
        hasTouch: width < 1440,
        isMobile: width < 768,
        locale: zh ? "zh-CN" : "en-CA",
      });
      const shot = (name: string) =>
        `test-results/b76-${name}-${zh ? "zh" : "en"}-${String(width)}.png`;

      test("table total after a cash settle reads like the round above it", async ({ page }) => {
        await openCashPaidTable(page);
        if (zh) await chooseChinese(page);
        const summary = page.locator(".dining-session__summary");
        await expect(summary).toContainText("$14.15");
        const round = await moneyLines(page, ".order-status__batch");
        const table = await moneyLines(page, ".dining-session__summary");
        const word = (en: string, cn: string) => (zh ? cn : en);
        expect(table.map((line) => line.label)).toEqual([
          word("Subtotal", "小计"),
          word("Tax", "税"),
          word("Total", "合计"),
          word("Cash rounding", "现金取整"),
          word("Paid", "已付款"),
        ]);
        const roundLine = round.find((line) => !line.total);
        const roundTotal = round.find((line) => line.total);
        if (!roundLine || !roundTotal) throw new Error("the round has no money lines");
        // Each ordinary line: the round's label style and amount weight (14 px / 600 before).
        for (const line of table.filter((l) => !l.total)) {
          expect(
            [line.size, line.labelWeight, line.labelColor, line.amountSize, line.amountWeight],
            line.label,
          ).toEqual([
            roundLine.size,
            roundLine.labelWeight,
            roundLine.labelColor,
            roundLine.amountSize,
            roundLine.amountWeight,
          ]);
        }
        const total = table.find((line) => line.total);
        expect([total?.size, total?.labelWeight, total?.amountWeight]).toEqual([
          roundTotal.size,
          roundTotal.labelWeight,
          roundTotal.amountWeight,
        ]);
        // One row step, the round's, inside a group; Cash rounding leads straight to Paid.
        const roundStep = round[1]?.step ?? 0;
        const steps = Object.fromEntries(table.map((line) => [line.label, line.step]));
        expect(Math.abs((steps[word("Tax", "税")] ?? 0) - roundStep)).toBeLessThanOrEqual(1.5);
        expect(
          Math.abs((steps[word("Paid", "已付款")] ?? 0) - roundStep),
          "Cash rounding to Paid",
        ).toBeLessThanOrEqual(1.5);
        // What was paid is one group after the bill, set off by less than two rows (47 px each
        // before): $14.13, then + $0.02 = $14.15.
        expect(table.filter((line) => line.newGroup).map((line) => line.label)).toEqual([
          word("Cash rounding", "现金取整"),
        ]);
        expect(steps[word("Cash rounding", "现金取整")] ?? 0).toBeLessThan(2 * roundStep);
        await noSidewaysScroll(page);
        await page.screenshot({ path: shot("table-cash"), fullPage: true });
      });

      test("receipt: Items and Payment start alike under their headings; the privacy line is last", async ({
        page,
      }) => {
        await page.route("**/api/v1/customer/session/csrf", (route) =>
          route.fulfill(
            json(200, {
              schemaVersion: 1,
              csrfToken: "c".repeat(43),
              menuContext: {
                publicStoreReference: "018f8a49-0000-7000-8000-000000000006",
                channel: "Pickup",
                locale: "en-CA",
                brandDisplayName: "Synthetic Brand",
                storeDisplayName: "Synthetic Receipt Store",
              },
            }),
          ),
        );
        const answer = receipt(true);
        // A paid pickup order as v15 answered it: Payment's own figures, read from Payment.
        const body = {
          ...answer,
          receipt: {
            ...answer.receipt,
            financial: {
              observedAt: "2026-10-14T14:01:00.000Z",
              currencyCode: "CAD",
              capturedMinor: "1130",
              confirmedRefundMinor: "0",
              pendingRefundMinor: "0",
              unresolvedAttemptCount: 0,
              paidOnlineMinor: "1130",
              paidOnCardMachineMinor: "0",
            },
          },
        };
        await page.route(/\/api\/v1\/orders\/[^/]+\/receipt(?:\?.*)?$/u, (route) =>
          route.fulfill(json(200, body)),
        );
        await page.goto(`/orders/${answer.receipt.orderReference}/receipt`);
        if (zh) await chooseChinese(page);
        await expect(page.getByRole("region", { name: zh ? "商品" : "Items" })).toBeVisible();
        const privacy = page.locator(".receipt-page__privacy");
        await expect(privacy).toBeVisible();
        const sections = await receiptSections(page);
        const find = (name: string) => sections.find((s) => s.className.includes(name));
        const merchant = find("receipt-page__merchant");
        const items = find("receipt-page__history");
        const payment = find("receipt-page__financial");
        if (!merchant || !items || !payment) throw new Error("a receipt section is missing");
        // The real payment figure, not the "could not be checked" note, is Payment's first line.
        expect(payment.firstText).toBe(zh ? "已付款" : "Paid");
        // Each first line sits as far under its heading (8 px and 16 px before).
        expect(
          Math.abs(
            items.firstRowTop - items.headingBottom - (payment.firstRowTop - payment.headingBottom),
          ),
        ).toBeLessThanOrEqual(1);
        if (width >= 768)
          expect(Math.abs(items.firstRowTop - payment.firstRowTop)).toBeLessThanOrEqual(1);
        // The privacy line follows the receipt's sections; it sat above "Merchant and order".
        const line = await privacy.boundingBox();
        expect(line).not.toBeNull();
        if (line)
          for (const section of [merchant, items, payment])
            expect(line.y, section.className).toBeGreaterThanOrEqual(section.bottom);
        await noSidewaysScroll(page);
        await page.screenshot({ path: shot("receipt"), fullPage: true });
      });
    });
