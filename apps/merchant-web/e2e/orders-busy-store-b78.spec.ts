import { expect, test } from "@playwright/test";
import { busyStoreFirstPage } from "../src/orders-busy-store.fixtures";
import { expectNoInternalText } from "./internal-text-guard";

/**
 * Batch 78 (b77 live, Test Merchant 2): GET /merchant/orders answered 200, yet Orders showed
 * "Orders unavailable - Orders can't be read right now" with no rows and never checked for changes:
 * the screen refused a first page with more than 50 earlier-day Orders (5 tables still seated from
 * earlier days beside 46 open earlier-day pickups, and the newest 50). A synthetic reply of the same
 * shape and size (TEST-only data, answered in the browser) is listed in full, and Orders keeps
 * checking for changes. At 1440, 1024 and 390.
 */
const headers = { "cache-control": "no-store" };
const sizes = [
  [1440, 900],
  [1024, 768],
  [390, 844],
] as const;

for (const [width, height] of sizes)
  test(`@production b78: a busy Store's first Orders page with seated tables and 46 open earlier pickups lists its orders (${width})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const now = new Date();
    const day = (offset: number) =>
      new Date(now.getTime() + offset * 86_400_000).toLocaleDateString("en-CA", {
        timeZone: "America/Toronto",
      });
    const reply = busyStoreFirstPage({
      seated: 5,
      earlierOthers: 46,
      today: 50,
      today_date: day(0),
      earlier_date: day(-3),
      now: now.toISOString(),
    });
    const scope = {
      brandLabel: "Synthetic Brand",
      storeLabel: "Synthetic Store",
      storeReference: "0190b178-0000-7000-8000-000000000099",
      timeZone: "America/Toronto",
    };
    await page.route("**/merchant/session", (route) =>
      route.fulfill({
        headers,
        json: {
          authenticated: true,
          csrf: "a".repeat(43),
          workspace: {
            screenId: "HOME-OVERVIEW",
            selectedScope: scope,
            authorizedStores: [scope],
            businessDate: day(0),
            storeStatus: "Open",
            freshness: "Current",
            dashboardAvailability: "UnavailableUntilWP1905",
            navigation: [
              {
                screenId: "OPS-ORDER-QUEUE",
                label: "Orders",
                href: "/operations/orders",
                permission: "ordering.operate",
              },
            ],
          },
        },
      }),
    );
    let changesChecked = 0;
    await page.route("**/merchant/orders/changes", (route) => {
      changesChecked += 1;
      return route.fulfill({ headers, json: { schemaVersion: 1, mark: "0".repeat(31) + "1" } });
    });
    await page.route("**/merchant/orders*", (route) => route.fulfill({ headers, json: reply }));
    await page.goto("/operations/orders");
    const main = page.locator("main");
    await expect(main.locator("li.order-row").first()).toBeVisible();
    await expect(main).not.toContainText("Orders unavailable");
    await expect(main).not.toContainText("can't be read right now");
    // Every order of the reply is listed: today's 50, the seated tables and the open pickups.
    await expect(main.locator("li.order-row")).toHaveCount(101);
    // Orders goes on checking for changes (before: it never did).
    await expect.poll(() => changesChecked, { timeout: 15_000 }).toBeGreaterThan(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);
    await page.screenshot({
      path: test.info().outputPath(`b78-busy-store-orders-${width}.png`),
      fullPage: false,
    });
    await expectNoInternalText(page);
  });
