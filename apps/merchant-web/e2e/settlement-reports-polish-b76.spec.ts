import { expect, test, type Locator, type Page } from "@playwright/test";
import { settlementViewFixture } from "../src/settlement.fixtures.js";
import { storeReportsViewFixture } from "../src/store-reports.fixtures.js";
import {
  headers,
  inLanguage,
  quietFrame,
  session,
  sizes,
  type Language,
} from "./merchant-shell-fixture";

/**
 * Batch 76 polish (synthetic Store, TEST-only data answered in the browser with the shapes v15
 * sent for TM2 on Nov 30, batches 69 and 70):
 *  - Reports' paper slip line "−$6.50 (on the card machine batch and in the drawer, not in Net
 *    taken)" did not wrap in English at 390 (458 px, the page scrolled sideways).
 *  - Settlement's "Cash rounding $0.01" under Net cash left out the cent the cash refunds gave
 *    back ($0.02 in Net cash), and "All payment methods · Net taken" did not say the −$6.50 of
 *    paper slips in the card machine net is not in it.
 * Measured at 390, 1024 and 1440 in English and Chinese, with the page's own fonts.
 */
async function noSideways(page: Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
}

/** An element: nothing past its box, and its box inside the window. */
async function inside(node: Locator) {
  const found = await node.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const box = element.getBoundingClientRect();
    return {
      text: element.textContent ?? "",
      right: Math.max(...[...range.getClientRects()].map((rect) => rect.right)),
      box: box.right,
      left: box.left,
      overflow: (element as HTMLElement).scrollWidth - (element as HTMLElement).clientWidth,
      window: window.innerWidth,
    };
  });
  expect(found.overflow, found.text).toBeLessThanOrEqual(0);
  expect(found.right, found.text).toBeLessThanOrEqual(found.box + 0.5);
  expect(found.left, found.text).toBeGreaterThanOrEqual(0);
  expect(found.box, found.text).toBeLessThanOrEqual(found.window);
}

/** Nov 30 as Reports read it: two paper slips −$6.50, the cash refunds' rounding −$0.01. */
function report() {
  const view = storeReportsViewFixture() as {
    includesOpenDay: boolean;
    days: Record<string, unknown>[];
    summary: Record<string, unknown>;
    byChannel: (Record<string, unknown> & { refunds: Record<string, unknown> })[];
  };
  view.includesOpenDay = false;
  view.days = view.days.map((day) => ({ ...day, status: "Closed" }));
  view.summary.paperSlipDifferenceCount = 2;
  view.summary.paperSlipDifferenceMinor = "-650";
  const first = view.byChannel[0];
  if (first === undefined) throw new Error("fixture has no channel");
  view.byChannel = [
    ...view.byChannel,
    { ...first, channel: "Cash", refunds: { ...first.refunds, cashRoundingMinor: "-1" } },
  ];
  return view;
}

async function frame(page: Page, language: Language) {
  await inLanguage(page, language);
  await quietFrame(page);
  await page.route("**/merchant/session", (route) =>
    route.fulfill({ headers, json: session("2026-10-14") }),
  );
  await page.route("**/merchant/business-day", (route) =>
    route.fulfill({
      headers,
      json: {
        businessDate: "2026-10-14",
        startsAt: "2026-10-14T08:00:00.000Z",
        endsAt: "2026-10-15T08:00:00.000Z",
        timeZone: "America/Toronto",
        observedAt: "2026-10-15T01:00:00.000Z",
      },
    }),
  );
  await page.route("**/merchant/reports?*", (route) => route.fulfill({ headers, json: report() }));
  await page.route("**/merchant/reports/tonight", (route) =>
    route.fulfill({ status: 503, json: { error: "unavailable" } }),
  );
}

const cad = (count: number, amountMinor: string) => ({ count, amountMinor, currencyCode: "CAD" });

for (const language of ["en", "zh-Hans"] as const)
  for (const [width, height] of sizes) {
    const zh = language === "zh-Hans";
    test(`@production b76: Reports' paper slip line wraps inside the page (${language}, ${width})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await frame(page, language);
      await page.goto("/app/reports/operations");
      await page.getByRole("button", { name: zh ? "按时段报表" : "Sales by period" }).click();
      const line = page
        .locator(".store-reports__lines > div")
        .filter({
          hasText: zh ? "收款和订单不一样的纸单" : "Paper slips that took another amount",
        });
      await expect(line.locator("dd")).toHaveText(
        zh
          ? "−$6.50 （在刷卡机批次和钱箱里，不算在净实收里）"
          : "−$6.50 (on the card machine batch and in the drawer, not in Net taken)",
      );
      await inside(line.locator("dd"));
      await inside(line);
      // The amount itself is never split.
      const amountLines = await line.locator("dd").evaluate((dd) => {
        const text = dd.firstChild;
        if (text === null) return 0;
        const range = document.createRange();
        range.selectNodeContents(text);
        return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
      });
      expect(amountLines).toBe(1);
      await noSideways(page);
      await line.scrollIntoViewIfNeeded();
      await page.screenshot({
        path: `test-results/b76-reports-paper-slip-${language}-${width}.png`,
      });
    });

    test(`@production b76: Settlement's cash rounding is the one inside Net cash, and Net taken says the paper slips are apart (${language}, ${width})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await frame(page, language);
      const reportsAsked: string[] = [];
      page.on("request", (request) => {
        if (request.url().includes("/merchant/reports?")) reportsAsked.push(request.url());
      });
      await page.route("**/merchant/settlement*", (route) =>
        route.fulfill({
          headers,
          json: {
            ...settlementViewFixture(),
            businessDate: "2026-10-14",
            captured: cad(4, "8478"),
            refunded: cad(0, "0"),
            cardMachine: {
              taken: cad(5, "10962"),
              tipMinor: "0",
              recordedAfterOutageCount: 2,
              refunded: cad(0, "0"),
              takenBack: cad(0, "0"),
              paperSlipDifference: cad(2, "-650"),
            },
            cash: {
              received: cad(4, "5425"),
              tipMinor: "0",
              roundingMinor: "1",
              refunded: cad(3, "2485"),
              takenBack: cad(0, "0"),
              paperSlipDifference: cad(0, "0"),
              netMinor: "2940",
              recordedAfterOutageCount: 0,
            },
            reportsLeftOut: [],
          },
        }),
      );
      await page.goto("/app/operations/payment-reconciliation?businessDate=2026-10-14");
      const netCash = page
        .locator(".settlement__cash li")
        .filter({ hasText: zh ? "现金净实收" : "Net cash" });
      await expect(netCash.locator(".overview-count__detail")).toHaveText(
        zh ? "现金取整 $0.02" : "Cash rounding $0.02",
      );
      expect(reportsAsked.some((url) => url.includes("from=2026-10-14&to=2026-10-14"))).toBe(true);
      const all = page.locator(".settlement__all-methods");
      await expect(all.locator(".overview-count__value")).toHaveText("$223.80");
      const note = all.locator("p.bop-muted");
      await expect(note).toContainText(
        zh
          ? "不含收款和订单不一样的纸单差额 −$6.50，这笔钱算在刷卡机净实收和现金净实收里。"
          : "Not counting −$6.50 of paper slips that took another amount than their orders, which is in Card machine net and Net cash.",
      );
      await inside(note);
      await inside(netCash);
      await noSideways(page);
      await page.screenshot({
        path: `test-results/b76-settlement-rounding-paper-${language}-${width}.png`,
        fullPage: true,
      });
    });
  }
