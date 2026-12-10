import { expect, test, type Page } from "@playwright/test";
import { expectNoInternalText } from "./internal-text-guard";

/**
 * Batch 77 (b76 live, DEMO Store 2 order 22, rounds 3 and 4): after staff stopped the guest's phone
 * payment to take the round at the table, the round said "Taking payment at the table" only while
 * the side panel that stopped it stayed open. The in-app language switch and "Open full page" read
 * "Payment failed · don't prepare" again. The server now marks the round (its phone attempt was
 * cancelled before the guest paid, the round waits for a staff payment), so a page that never saw
 * the stop says the same, before and after the language switch, in the side panel and on the full
 * page. Synthetic Store; the server is answered in the browser in the shapes the API sends
 * (TEST-only data). English and Chinese at 390, 1024 and 1440.
 */
const id = (n: number) => "0190b177-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const headers = { "cache-control": "no-store" };
const csrf = "a".repeat(43);
const money = (amountMinor: string) => ({ amountMinor, currencyCode: "CAD" });
const sizes = [
  [1440, 900],
  [1024, 768],
  [390, 844],
] as const;
const words = {
  en: {
    line: "Taking payment at the table · don't prepare yet",
    round: "Taking payment at the table · cancelled automatically at",
    failed: "Payment failed",
    phone: "Ask them to finish paying on their phone",
    full: "Open full page",
    other: "切换到中文",
  },
  "zh-Hans": {
    line: "在桌边收款 · 先不要制作",
    round: "在桌边收款 · 若未付款将于",
    failed: "付款失败",
    phone: "请顾客在手机上完成付款",
    full: "打开完整页面",
    other: "Switch to English",
  },
} as const;

async function stoppedRound(page: Page, zh: boolean) {
  if (zh)
    await page.addInitScript(() => {
      try {
        // Once per tab: the in-app switch below may reload the page in the other language.
        if (window.sessionStorage.getItem("b77.language") === null) {
          window.sessionStorage.setItem("b77.language", "set");
          window.localStorage.setItem("bop.merchant.language", "zh-Hans");
        }
      } catch {
        // The page still renders in English.
      }
    });
  const scope = {
    brandLabel: "Synthetic Brand",
    storeLabel: "Synthetic Store",
    storeReference: id(99),
    timeZone: "America/Toronto",
  };
  await page.route("**/merchant/session", (route) =>
    route.fulfill({
      headers,
      json: {
        authenticated: true,
        csrf,
        workspace: {
          screenId: "HOME-OVERVIEW",
          selectedScope: scope,
          authorizedStores: [scope],
          businessDate: new Date().toISOString().slice(0, 10),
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
  const cancelsAt = new Date(Date.now() + 25 * 60_000).toISOString();
  const submittedAt = new Date(Date.now() - 5 * 60_000).toISOString();
  const order = () => ({
    orderReference: id(1),
    orderNumber: "22",
    orderType: "DineIn",
    sourceChannel: "Qr",
    submittedAt,
    observedAt: new Date().toISOString(),
    initialBatchReference: id(2),
    canRecordCardMachinePayment: true,
    canViewPayments: false,
    batches: [
      {
        orderBatchReference: id(2),
        sequence: 1,
        submittedAt,
        acceptanceStatus: "NotAccepted",
        canRequestAcceptance: false,
        canCancel: false,
        staffCancellation: null,
        canCancelItems: false,
        canCancelUnpaid: true,
        // As the server reads it once staff stopped the phone payment (on any screen or device).
        paymentDue: { status: "Failed", cancelsAt, phonePaymentStopped: true },
      },
    ],
    canRequestAcceptance: false,
    currentPhase: "Submitted",
    currentVersion: 1,
    unfulfillable: null,
    pickupNotCollected: false,
    acceptBy: null,
    awaitingPayment: true,
  });
  await page.route("**/merchant/orders*", (route) =>
    route.fulfill({ headers, json: { items: [order()], nextAfterOrderReference: null } }),
  );
  await page.route("**/merchant/orders/detail*", (route) =>
    route.fulfill({
      headers,
      json: {
        screenId: "OPS-ORDER-DETAIL",
        pickupContact: null,
        order: order(),
        lines: {
          items: [
            {
              orderItemReference: id(201),
              orderBatchReference: id(2),
              name: "Beef noodles (TEST)",
              options: [],
              quantity: 1,
              customerNote: null,
              unitPrice: money("2200"),
              subtotal: money("2200"),
              discount: money("0"),
              tax: money("286"),
              fee: money("0"),
              total: money("2486"),
              canCancel: false,
              cancellation: null,
            },
          ],
          totals: {
            subtotal: money("2200"),
            discount: money("0"),
            tax: money("286"),
            fee: money("0"),
            taxRounding: money("0"),
            total: money("2486"),
          },
        },
      },
    }),
  );
}

async function saysTakenAtTable(page: Page, language: "en" | "zh-Hans") {
  const said = words[language];
  const main = page.locator("main");
  await expect(
    main.locator(".order-line-cancellation").filter({ visible: true }).first(),
  ).toContainText(said.line);
  await expect(main).toContainText(said.round);
  await expect(main).not.toContainText(said.failed);
  await expect(main).not.toContainText(said.phone);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
}

for (const language of ["en", "zh-Hans"] as const)
  for (const [width, height] of sizes)
    test(`@production b77: a round whose phone payment staff stopped says so after a language switch and on the full page (${language}, ${width})`, async ({
      page,
    }) => {
      const zh = language === "zh-Hans";
      const other = zh ? "en" : "zh-Hans";
      await page.setViewportSize({ width, height });
      await stoppedRound(page, zh);
      // A page that never saw the stop (another device, or after a reload).
      await page.goto("/operations/orders");
      const full = page.getByRole("link", { name: words[language].full });
      const number = page
        .locator("li.order-row .order-row__number")
        .getByRole("button", { name: "22", exact: true });
      // On a phone the only order opens by itself, over the list.
      await expect(full.or(number).filter({ visible: true }).first()).toBeVisible();
      if (!(await full.isVisible())) await number.click();
      await saysTakenAtTable(page, language);
      await page.screenshot({
        path: test.info().outputPath(`b77-stopped-side-${language}-${width}.png`),
        fullPage: true,
      });
      // The in-app language switch (before: "Payment failed · don't prepare" came back).
      const toOther = page
        .getByRole("button", { name: words[language].other })
        .filter({ visible: true });
      await expect(toOther).toHaveCount(1);
      await toOther.click();
      await saysTakenAtTable(page, other);
      // The full page (before: the same).
      await page.getByRole("link", { name: words[other].full }).click();
      await expect(page).toHaveURL(new RegExp(`/operations/orders/${id(1)}`, "u"));
      await saysTakenAtTable(page, other);
      await page.screenshot({
        path: test.info().outputPath(`b77-stopped-full-${other}-${width}.png`),
        fullPage: true,
      });
      await expectNoInternalText(page);
    });
