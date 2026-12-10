import { expect, test, type Page } from "@playwright/test";
import { expectNoInternalText } from "./internal-text-guard";

/**
 * WP-2423 batch 74 (v15 batch 73 live, DEMO Store 2 order 10, BLOCKER). A pay-first table paid
 * round 1 on the guest's phone ($5.37), round 2 on the card machine ($8.90) and round 3 in cash
 * ($7.77, the drawer took $7.75). The guests left and staff cancelled every round. Once the $7.75
 * given back was recorded, Orders hid the order ("Order 10 can't be shown here right now"), so the
 * $8.90 card refund could not be recorded and the table could not be closed. Synthetic HTTP
 * fixtures in the reads' own shape (Payment's position with each tender apart, as the API now
 * answers) exercise the built page; the server side runs in the database acceptance
 * (orders-read-mixed-refunds).
 */
const id = (n: number) => "0190b74a-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const money = (amountMinor: string) => ({ amountMinor, currencyCode: "CAD" });
const headers = { "cache-control": "no-store" };
const csrf = "a".repeat(43);
const at = (minutesAgo: number) => new Date(Date.now() - minutesAgo * 60_000).toISOString();
const sizes = [
  [390, 844],
  [1024, 768],
  [1440, 900],
] as const;

async function ordersPage(page: Page, zh: boolean) {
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
  const taken = (method: "CardMachine" | "Cash", amountMinor: string, roundingMinor: string) => ({
    method,
    amountMinor,
    roundingMinor,
    takenAt: at(30),
    refundedMinor: method === "Cash" ? amountMinor : "0",
  });
  const cancelled = (method: "Online" | "CardMachine", status: string, amountMinor: string) => ({
    reasonCode: "GUEST_LEFT",
    cancelledAt: at(5),
    refundStatus: status,
    refundMethod: method,
    refundAmountMinor: amountMinor,
  });
  const round = (n: number, paidWithStaff: unknown, staffCancellation: unknown) => ({
    orderBatchReference: id(10 + n),
    sequence: n,
    submittedAt: at(40 - n * 5),
    acceptanceStatus: "Cancelled",
    canRequestAcceptance: false,
    canCancel: false,
    staffCancellation,
    canCancelItems: false,
    canCancelUnpaid: false,
    paymentDue: null,
    staffRound: null,
    paidWithStaff,
  });
  const tender = (takenMinor: string, refundedMinor: string) => ({
    takenMinor,
    refundedMinor,
    refundPendingMinor: "0",
  });
  // After the cash given back was recorded: the phone round refunded online, the cash round's
  // $7.75 given back from the drawer, the card round's $8.90 still to refund on the machine.
  const paymentPosition = {
    refundedMinor: "1312",
    refundPendingMinor: "0",
    refundNotSentMinor: "0",
    refundOnMachineMinor: "0",
    tenders: {
      online: tender("537", "537"),
      cardMachine: tender("890", "0"),
      cash: tender("775", "775"),
    },
  };
  const order = {
    orderReference: id(1),
    orderNumber: "10",
    orderType: "DineIn",
    sourceChannel: "Qr",
    submittedAt: at(40),
    observedAt: new Date().toISOString(),
    initialBatchReference: id(11),
    canRecordCardMachinePayment: true,
    canViewPayments: false,
    paidOnline: money("537"),
    paymentPosition,
    batches: [
      round(1, null, cancelled("Online", "Refunded", "537")),
      round(2, taken("CardMachine", "890", "0"), cancelled("CardMachine", "Pending", "890")),
      round(3, taken("Cash", "775", "-2"), cancelled("CardMachine", "Refunded", "775")),
    ],
    canRequestAcceptance: false,
    currentPhase: "Cancelled",
    currentVersion: 9,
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
        paymentPosition,
        lines: {
          items: [
            item(1, "Lemon tea (TEST)", "537"),
            item(2, "Har gow (TEST)", "890"),
            item(3, "BBQ pork buns (TEST)", "777"),
          ],
          totals: {
            subtotal: money("2204"),
            discount: money("0"),
            tax: money("0"),
            fee: money("0"),
            taxRounding: money("0"),
            total: money("2204"),
          },
        },
      },
    }),
  );
  await page.route("**/merchant/orders/table-payment", (route) =>
    route.fulfill({ headers, json: { orderReference: id(1), payment: null, parts: [] } }),
  );
}

async function noSidewaysScroll(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    ),
  ).toBe(true);
}

for (const zh of [false, true]) {
  const language = zh ? "zh-Hans" : "en";
  for (const [width, height] of sizes) {
    test(`@production b74: a table paid three ways stays on Orders after its cash is given back (${language}, ${width})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await ordersPage(page, zh);
      await page.goto("/operations/orders");
      // Live: "Order 10 can't be shown here right now. … Tell the store's owner."
      await expect(page.getByText(zh ? /暂时无法在这里显示/u : /can't be shown here/u)).toHaveCount(
        0,
      );
      const opener = page.locator("li.order-row").first().locator(".order-row__open");
      await expect(opener).toBeVisible();
      if ((await opener.getAttribute("aria-expanded")) !== "true") await opener.click();
      await expect(opener).toHaveAttribute("aria-expanded", "true");
      // The online line is the phone payment's own refund, not the table's other ones.
      await expect(
        page
          .getByText(zh ? "已在线付款 $5.37 · 已全额退款" : "Paid online $5.37 · refunded in full")
          .first(),
      ).toBeVisible();
      // What went back: $5.37 online and $7.75 from the drawer; the card round is still to refund.
      await expect(page.getByText(zh ? "已退款合计" : "Total refunded").first()).toBeVisible();
      await expect(page.locator("main")).toContainText("$13.12");
      await expect(page.locator("main")).toContainText(
        zh ? "第 2 轮尚未退款" : "Round 2 not refunded yet",
      );
      // The $8.90 card refund can be recorded from the screen again.
      const record = page.getByRole("button", {
        name: zh ? "记录刷卡机退款" : "Record card-machine refund",
      });
      await expect(record).toBeVisible();
      await expect(record).toBeEnabled();
      await expectNoInternalText(page);
      await noSidewaysScroll(page);
      await page.screenshot({
        path: `test-results/b74-orders-mixed-refunds-${language}-${width}.png`,
        fullPage: true,
      });
    });
  }
}
