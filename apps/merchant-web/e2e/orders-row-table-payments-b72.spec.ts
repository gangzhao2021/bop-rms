import { expect, test, type Page } from "@playwright/test";
import { expectNoInternalText } from "./internal-text-guard";

/**
 * WP-2423 batch 72 (v15 batch 70 live, DEC-UNPAID-ROUND-STAFF-PAYMENT). DEMO Store 2 order 1, a
 * pay-first table: round 1 taken at the table on the card machine ($8.90), round 2 in cash ($7.77,
 * $7.75 in the drawer), round 3 paid on the guest's phone ($5.37). Its Orders row showed "—" (hidden
 * "No payment recorded"), then $5.37, where $22.02 was taken. The row now counts every payment of
 * the order, and the order says how each round was paid. Synthetic HTTP fixtures in the read's own
 * shape exercise the built page; the server read runs in the database acceptance
 * (orders-row-table-payments).
 */
const id = (n: number) => "0190b72a-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const money = (amountMinor: string) => ({ amountMinor, currencyCode: "CAD" });
const headers = { "cache-control": "no-store" };
const at = (minutesAgo: number) => new Date(Date.now() - minutesAgo * 60_000).toISOString();

async function ordersPage(page: Page, zh: boolean, phonePaid: boolean) {
  if (zh)
    await page.addInitScript(() => {
      try {
        window.localStorage.setItem("bop.merchant.language", "zh-Hans");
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
  await page.route("**/merchant/**", (route) =>
    route.fulfill({ status: 503, json: { error: "unavailable" } }),
  );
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
  const round = (n: number, paidWithStaff: unknown) => ({
    orderBatchReference: id(10 + n),
    sequence: n,
    submittedAt: at(40 - n * 10),
    acceptanceStatus: "Accepted",
    canRequestAcceptance: false,
    canCancel: false,
    staffCancellation: null,
    canCancelItems: false,
    canCancelUnpaid: false,
    paymentDue: null,
    staffRound: null,
    paidWithStaff,
  });
  const rounds = [
    round(1, { method: "CardMachine", amountMinor: "890", takenAt: at(35), refundedMinor: "0" }),
    round(2, { method: "Cash", amountMinor: "775", takenAt: at(25), refundedMinor: "0" }),
    ...(phonePaid ? [round(3, null)] : []),
  ];
  const order = {
    orderReference: id(1),
    orderNumber: "1",
    orderType: "DineIn",
    sourceChannel: "Qr",
    submittedAt: at(40),
    observedAt: new Date().toISOString(),
    initialBatchReference: id(11),
    canRecordCardMachinePayment: true,
    canViewPayments: false,
    paidOnline: phonePaid ? money("537") : null,
    batches: rounds,
    canRequestAcceptance: false,
    currentPhase: "Accepted",
    currentVersion: rounds.length + 1,
    unfulfillable: null,
    pickupNotCollected: false,
    acceptBy: null,
    awaitingPayment: false,
  };
  const item = (n: number, name: string, totalMinor: string) => ({
    orderItemReference: id(100 + n),
    orderBatchReference: id(10 + n),
    name,
    options: [],
    quantity: 1,
    customerNote: null,
    unitPrice: money(totalMinor),
    subtotal: money(totalMinor),
    discount: money("0"),
    tax: money("0"),
    fee: money("0"),
    total: money(totalMinor),
    canCancel: false,
    cancellation: null,
  });
  const items = [
    item(1, "Har gow (TEST)", "890"),
    item(2, "BBQ pork buns (TEST)", "777"),
    ...(phonePaid ? [item(3, "Egg tart (TEST)", "537")] : []),
  ];
  const total = phonePaid ? "2204" : "1667";
  await page.route("**/merchant/orders*", (route) =>
    route.fulfill({ headers, json: { items: [order], nextAfterOrderReference: null } }),
  );
  await page.route("**/merchant/orders/detail*", (route) =>
    route.fulfill({
      headers,
      json: {
        screenId: "OPS-ORDER-DETAIL",
        pickupContact: null,
        order,
        lines: {
          items,
          totals: {
            subtotal: money(total),
            discount: money("0"),
            tax: money("0"),
            fee: money("0"),
            taxRounding: money("0"),
            total: money(total),
          },
        },
      },
    }),
  );
  await page.route("**/merchant/orders/table-payment", (route) =>
    route.fulfill({ headers, json: { orderReference: id(1), payment: null, parts: [] } }),
  );
}

async function openRow(page: Page) {
  const opener = page.locator("li.order-row").first().locator(".order-row__open");
  if ((await opener.getAttribute("aria-expanded")) !== "true") await opener.click();
  await expect(opener).toHaveAttribute("aria-expanded", "true");
}

for (const zh of [false, true]) {
  const language = zh ? "zh-Hans" : "en";
  for (const [width, height] of [
    [390, 844],
    [1024, 768],
    [1440, 900],
  ] as const) {
    test(`@production b72: a pay-first table's row counts the rounds staff took at the table and on the phone (${language}, ${width})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await ordersPage(page, zh, true);
      await page.goto("/operations/orders");
      const row = page.locator("li.order-row").first();
      // $8.90 card machine + $7.75 cash + $5.37 phone: never the phone's $5.37 alone.
      await expect(row.locator(".order-row__money")).toHaveText("$22.02");
      await expect(row).not.toContainText(zh ? "未记录付款" : "No payment recorded");
      if (width > 390)
        await expect(row).toContainText(zh ? "刷卡机 · 现金" : "Card machine · Cash");
      await openRow(page);
      for (const text of zh
        ? ["已用刷卡机付款 $8.90", "现金付款 $7.75"]
        : ["Paid on card machine $8.90", "Paid in cash $7.75"])
        await expect(page.getByText(text, { exact: true }).first()).toBeVisible();
      await expect(
        page.getByText(
          zh ? /已在桌边用刷卡机收款 \$8\.90/u : /Paid on card machine at the table \$8\.90/u,
        ),
      ).toBeVisible();
      await expect(
        page.getByText(zh ? /已在桌边收现金 \$7\.75/u : /Paid in cash at the table \$7\.75/u),
      ).toBeVisible();
      await expectNoInternalText(page);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: `test-results/b72-orders-row-table-payments-${language}-${width}.png`,
        fullPage: true,
      });
    });
  }
  test(`@production b72: rounds staff took at the table show before any phone payment, never a dash (${language})`, async ({
    page,
  }) => {
    await ordersPage(page, zh, false);
    await page.goto("/operations/orders");
    const row = page.locator("li.order-row").first();
    await expect(row.locator(".order-row__money")).toHaveText("$16.65");
    await expect(row).not.toContainText(zh ? "未记录付款" : "No payment recorded");
    await openRow(page);
    // Staff who can't open payments are told who refunds a round taken at the table.
    await expect(
      page.getByText(zh ? "退款请找店长或店主。" : "Ask the manager or owner for refunds."),
    ).toBeVisible();
  });
}
