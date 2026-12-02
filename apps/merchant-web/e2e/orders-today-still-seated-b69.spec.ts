import { expect, test, type Page } from "@playwright/test";
import { headers, id, inLanguage, quietFrame, session, sizes } from "./merchant-shell-fixture";

/**
 * Batch 69 (inventory 2026-11-30): at a busy Store, a table seated last night and still seated,
 * with nothing sent since today began, was not on the first Orders page (the newest 50 orders),
 * so Orders > Today did not show it and the header's "from earlier days" left it out. The server
 * now sends it with the first page; it is listed under its own day after today's orders, and the
 * header counts it. Synthetic Store answered in the browser with the server's shapes (TEST-only
 * data). Measured at 390, 1024 and 1440 in English and Chinese, with room for Linux fonts.
 */
const batch = (n: number, submittedAt: string) => ({
  orderBatchReference: id(n),
  sequence: 1,
  submittedAt,
  acceptanceStatus: "Accepted",
  canRequestAcceptance: false,
  canCancel: false,
  staffCancellation: null,
  canCancelItems: false,
});
const common = (n: number, number: string, submittedAt: string, businessDate: string) => ({
  orderReference: id(n),
  orderNumber: number,
  businessDate,
  listedBusinessDate: businessDate,
  submittedAt,
  observedAt: "2026-11-30T23:00:00.000Z",
  initialBatchReference: id(n + 0x1000),
  canRequestAcceptance: false,
  canViewPayments: false,
  canRecordCardMachinePayment: false,
  currentVersion: 3,
  unfulfillable: null,
  pickupNotCollected: false,
  acceptBy: null,
  awaitingPayment: false,
  currentPhase: "Fulfilled",
});
/** Table 24, seated Sun Nov 29 at 22:10 Toronto, $48.20 still owed, nothing sent today. */
const seated = {
  ...common(24, "24", "2026-11-30T03:10:00.000Z", "2026-11-29"),
  orderType: "DineIn",
  sourceChannel: "Qr",
  batches: [batch(24 + 0x1000, "2026-11-30T03:10:00.000Z")],
  tableBill: { totalMinor: "4820", paid: null },
};
/** Today's 50 newest table orders (the first page); more of today's follow on page 2. */
const todays = Array.from({ length: 50 }, (_, i) => ({
  ...common(
    0x300 - i,
    String(74 - i),
    new Date(Date.parse("2026-11-30T22:50:00.000Z") - i * 60_000).toISOString(),
    "2026-11-30",
  ),
  orderType: "DineIn",
  sourceChannel: "Qr",
  batches: [batch(0x300 - i + 0x1000, "2026-11-30T22:00:00.000Z")],
  tableBill: { totalMinor: "1413", paid: { amountMinor: "1413", method: "Online" } },
}));

const row = (page: Page, number: RegExp) =>
  page
    .locator("li.order-row")
    .filter({ has: page.locator(".order-row__number", { hasText: number }) });

for (const language of ["en", "zh-Hans"] as const)
  for (const [width, height] of sizes) {
    const zh = language === "zh-Hans";
    test(`@production b69: a table still seated from an earlier day is on Orders > Today behind 74 newer orders, and counted (${language}, ${width})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await inLanguage(page, language);
      await quietFrame(page);
      await page.route("**/merchant/session", (route) =>
        route.fulfill({ headers, json: session("2026-11-30") }),
      );
      await page.route("**/merchant/business-day", (route) =>
        route.fulfill({
          headers,
          json: {
            businessDate: "2026-11-30",
            startsAt: "2026-11-30T09:00:00.000Z",
            endsAt: "2026-12-01T09:00:00.000Z",
            timeZone: "America/Toronto",
            observedAt: new Date().toISOString(),
          },
        }),
      );
      const nextPageAsked: string[] = [];
      for (const pattern of ["**/merchant/orders?*", "**/merchant/orders"])
        await page.route(pattern, (route) => {
          const after = new URL(route.request().url()).searchParams.get("after");
          if (after !== null) {
            nextPageAsked.push(after);
            return route.fulfill({ headers, json: { items: [], nextAfterOrderReference: null } });
          }
          return route.fulfill({
            headers,
            json: {
              earlierDayItems: [seated],
              items: todays,
              nextAfterOrderReference: todays.at(-1)?.orderReference,
              todayOrderCount: 74,
            },
          });
        });
      await page.goto("/operations/orders");
      const still = row(page, /11\/29\s·\s24/u);
      await expect(still).toBeVisible();
      await expect(still.locator(".order-row__open")).toHaveText(/^11\/29 · 24$/u);
      // The header counts it with the earlier days.
      await expect(page.locator(".workspace-page__meta")).toHaveText(
        zh ? "今天 74 单 · 另有 1 单来自较早营业日" : "74 orders today · 1 from earlier days",
      );
      // Listed after today's orders, under its own day's heading, never above them.
      const sequence = await page
        .locator("li.order-list__day, li.order-row:not([hidden])")
        .evaluateAll((nodes) =>
          nodes.map((node) =>
            node.classList.contains("order-list__day")
              ? "day:" + (node.textContent ?? "")
              : (node.querySelector(".order-row__open")?.textContent ?? ""),
          ),
        );
      expect(sequence.at(-1)).toBe("11/29 · 24");
      expect(sequence.at(-2)).toMatch(zh ? /^day:.*11月29日/u : /^day:.*Nov 29/u);
      expect(sequence.filter((entry) => entry.startsWith("day:"))).toHaveLength(2);
      expect(sequence.filter((entry) => !entry.startsWith("day:"))).toHaveLength(51);
      // Review of batch 69: the seated table is the last row listed, yet today's orders 1-24 are
      // on the next page, so the pager still says so and takes staff there.
      const paging = page.locator(".order-paging");
      await expect(paging.locator(".order-queue-filter-count")).toHaveText(
        zh ? "今天更早的订单在下一页。" : "Today's earlier orders are on the next page.",
      );
      const nextPage = paging.getByRole("button", { name: zh ? "下一页" : "Next page" });
      await expect(nextPage).toBeVisible();
      // Its row fits at every width: nothing cut off or past the screen.
      await still.scrollIntoViewIfNeeded();
      const fit = await still.evaluate((node) => {
        const box = node.getBoundingClientRect();
        const number = node.querySelector(".order-row__open") as HTMLElement;
        return {
          right: box.right,
          width: window.innerWidth,
          numberOverflow: number.scrollWidth - number.clientWidth,
        };
      });
      expect(fit.right).toBeLessThanOrEqual(fit.width);
      expect(fit.numberOverflow).toBeLessThanOrEqual(0);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      ).toBeLessThanOrEqual(0);
      await page.screenshot({
        path: `test-results/b69-still-seated-${language}-${width}.png`,
        fullPage: true,
      });
      await nextPage.click();
      await expect.poll(() => nextPageAsked).toEqual([todays.at(-1)?.orderReference]);
    });
  }
