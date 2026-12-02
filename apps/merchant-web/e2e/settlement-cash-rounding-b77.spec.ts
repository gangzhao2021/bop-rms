import { expect, test, type Page } from "@playwright/test";
import { settlementViewFixture } from "../src/settlement.fixtures.js";
import { storeReportsViewFixture } from "../src/store-reports.fixtures.js";
import { headers, inLanguage, quietFrame, session, sizes } from "./merchant-shell-fixture";

/**
 * Batch 77 (synthetic Store, TEST-only data answered in the browser with the shapes v15 sent for
 * DEMO Store 2 on Dec 1, batch 76 live): 9 table rounds of $7.77 taken in cash as $7.75 were
 * cancelled when the guests left and given back $7.75 the same day. Reports lists them apart (no
 * refunds), so Settlement's "Cash rounding" under Net cash said −$0.22 where the drawer held
 * −$0.04 of rounding. Measured at 390, 1024 and 1440 in English and Chinese.
 */
const cad = (count: number, amountMinor: string) => ({ count, amountMinor, currencyCode: "CAD" });

/** Dec 1 as Reports read it: the kept cash sales rounded −$0.04, and no cash refunds. */
function report() {
  const view = storeReportsViewFixture() as {
    byChannel: (Record<string, unknown> & { refunds: Record<string, unknown> })[];
  };
  const first = view.byChannel[0];
  if (first === undefined) throw new Error("fixture has no channel");
  view.byChannel = [
    ...view.byChannel,
    {
      ...first,
      channel: "Cash",
      cashRoundingMinor: "-4",
      refunds: { ...first.refunds, cashRoundingMinor: "0" },
    },
  ];
  return view;
}

async function frame(page: Page, language: "en" | "zh-Hans") {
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
  await page.route("**/merchant/settlement*", (route) =>
    route.fulfill({
      headers,
      json: {
        ...settlementViewFixture(),
        businessDate: "2026-10-14",
        cash: {
          received: cad(13, "10125"),
          tipMinor: "0",
          roundingMinor: "-22",
          refunded: cad(9, "6975"),
          takenBack: cad(0, "0"),
          paperSlipDifference: cad(0, "0"),
          netMinor: "3150",
          recordedAfterOutageCount: 0,
        },
        reportsLeftOut: [
          {
            channel: "Cash",
            orderCount: 9,
            amountMinor: "6975",
            cashRoundingMinor: "-18",
            currencyCode: "CAD",
          },
        ],
      },
    }),
  );
}

for (const language of ["en", "zh-Hans"] as const)
  for (const [width, height] of sizes) {
    const zh = language === "zh-Hans";
    test(`@production b77: Settlement's cash rounding leaves out what same-day cancelled cash rounds gave back (${language}, ${width})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await frame(page, language);
      await page.goto("/app/operations/payment-reconciliation?businessDate=2026-10-14");
      const netCash = page
        .locator(".settlement__cash li")
        .filter({ hasText: zh ? "现金净实收" : "Net cash" });
      await expect(netCash.locator(".overview-count__value")).toHaveText("$31.50");
      await expect(netCash.locator(".overview-count__detail")).toHaveText(
        zh ? "现金取整 −$0.04" : "Cash rounding −$0.04",
      );
      await expect(page.locator(".settlement__cash")).not.toContainText("−$0.22");
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      ).toBeLessThanOrEqual(0);
      await netCash.scrollIntoViewIfNeeded();
      await page.screenshot({
        path: `test-results/b77-settlement-cash-rounding-${language}-${width}.png`,
      });
    });
  }
