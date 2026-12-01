import { expect, test, type Page } from "@playwright/test";
import { expectNoInternalText } from "./internal-text-guard";
import type { TableCloseRound } from "../../../apps/api/src/merchant-dining-table-close-plan.js";
import {
  tableClosePlanResponse,
  tableCloseRoundResponse,
} from "../../../apps/api/src/merchant-dining-table-close-plan-response.js";

/**
 * WP-2423 batch 73 (v15 batch 72 live, DEMO Store 2 order 5, MAJOR money finding). A pay-first
 * table: round 1 paid on the guest's phone ($5.37), round 2 taken at the table on the card machine
 * ($8.90), round 3 in cash ($7.77, the drawer took $7.75). The Tables "If the guests have left"
 * section told staff to "refund $7.77 on the card machine" for the cash round and "$16.67 to refund
 * on the card machine" in all; Orders and Tables read "Total $22.04" while $22.02 was taken. Each
 * round now goes back the way it was paid, for what was taken, and the Total says the cash
 * rounding. Synthetic HTTP fixtures in the reads' own shape (the close plan's built with the API's
 * own reply function) exercise the built page; the server side runs in the database acceptance
 * (table-close-cash-refund).
 */
const id = (n: number) => "0190b73a-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const money = (amountMinor: string) => ({ amountMinor, currencyCode: "CAD" });
const headers = { "cache-control": "no-store" };
const csrf = "a".repeat(43);
const at = (minutesAgo: number) => new Date(Date.now() - minutesAgo * 60_000).toISOString();
const sizes = [
  [390, 844],
  [1024, 768],
  [1440, 900],
] as const;

async function signedIn(page: Page, zh: boolean, screen: "Tables" | "Orders") {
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
            screen === "Tables"
              ? {
                  screenId: "DIN-FLOOR-BOARD",
                  label: "Tables",
                  href: "/operations/dining",
                  permission: "dining.operate",
                }
              : {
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
}

/** Order 5's three rounds before anything was served, as the API's close plan says them. */
const planRound = (
  batch: number,
  sequence: number,
  state: TableCloseRound["state"],
  refund: TableCloseRound["refund"],
  paidAtTable: TableCloseRound["paidAtTable"],
) =>
  tableCloseRoundResponse({
    orderBatchReference: id(batch),
    sequence,
    state,
    openItemCount: 1,
    startedItemCount: 0,
    readyItemCount: 0,
    cancellableItemReferences: [],
    refund,
    paidAtTable,
    cancelsAt: null,
    kitchenReceivedAt: null,
  });

async function tablesPage(page: Page, zh: boolean) {
  await signedIn(page, zh, "Tables");
  await page.route("**/merchant/dining/tables", (route) =>
    route.fulfill({
      headers,
      json: {
        canOperateTables: false,
        canCloseSessions: true,
        canCancelUnpaidRounds: true,
        items: [
          {
            tableReference: id(1),
            stableLabel: "B72R A",
            areaCode: "MAIN",
            capacity: 4,
            lifecycle: "Published",
            operationalState: "Available",
            aggregateVersion: 2,
            currentDiningSessionReference: id(2),
            elapsedMinutes: 12,
            qrCodeValidUntil: "2027-04-12T13:00:00.000Z",
            session: { phase: "Active", version: 9, orderReference: id(3) },
            staffRoundsAwaitingPayment: [],
          },
        ],
        nextAfterTableReference: null,
      },
    }),
  );
  const item = (n: number, batch: number, sequence: number) => ({
    orderItemReference: id(100 + n),
    orderBatchReference: id(batch),
    displayName: "Dish (TEST)",
    batchSequence: sequence,
    itemOrdinal: 1,
    phase: "Accepted",
    orderedQuantity: 1,
    deliveredQuantity: 0,
    remainingQuantity: 1,
    itemServiceVersion: 0,
  });
  await page.route("**/merchant/dining/order-progress", (route) =>
    route.fulfill({
      headers,
      json: {
        orderReference: id(3),
        tableLabel: "B72R A",
        diningSessionReference: id(2),
        sessionPhase: "Active",
        closureStatus: "Open",
        closureVersion: 0,
        currentOrderVersion: 9,
        sessionVersion: 9,
        tableAssignmentVersion: 1,
        orderVersion: 9,
        phase: "Accepted",
        observedAt: new Date().toISOString(),
        items: [item(1, 21, 1), item(2, 22, 2), item(3, 23, 3)],
      },
    }),
  );
  await page.route("**/merchant/dining/table-close-plan", (route) =>
    route.fulfill({
      headers,
      json: tableClosePlanResponse({
        orderReference: id(3),
        diningSessionReference: id(2),
        orderVersion: 9,
        observedAt: new Date().toISOString(),
        rounds: [
          planRound(21, 1, "PaidNotSent", { method: "Online", amountMinor: "537" }, null),
          planRound(
            22,
            2,
            "NotStarted",
            { method: "CardMachine", amountMinor: "890" },
            "CardMachine",
          ),
          planRound(23, 3, "NotStarted", { method: "Cash", amountMinor: "775" }, "Cash"),
        ],
        totals: { onlineMinor: "537", cardMachineMinor: "890", cashMinor: "775" },
        closeBlockers: ["FULFILLMENT_NOT_FINAL"],
      }),
    }),
  );
}

/** Order 5 on Orders: round 3 (cash) cancelled as the guests left, its cash still to give back. */
async function ordersPage(page: Page, zh: boolean) {
  await signedIn(page, zh, "Orders");
  const taken = (method: "CardMachine" | "Cash", amountMinor: string, roundingMinor: string) => ({
    method,
    amountMinor,
    roundingMinor,
    takenAt: at(30),
    refundedMinor: "0",
  });
  const round = (n: number, paidWithStaff: unknown, staffCancellation: unknown = null) => ({
    orderBatchReference: id(10 + n),
    sequence: n,
    submittedAt: at(40 - n * 5),
    acceptanceStatus: staffCancellation === null ? "Accepted" : "Cancelled",
    canRequestAcceptance: false,
    canCancel: false,
    staffCancellation,
    canCancelItems: false,
    canCancelUnpaid: false,
    paymentDue: null,
    staffRound: null,
    paidWithStaff,
  });
  const rounds = [
    round(1, null),
    round(2, taken("CardMachine", "890", "0")),
    round(3, taken("Cash", "775", "-2"), {
      reasonCode: "GUEST_LEFT",
      cancelledAt: at(5),
      refundStatus: "Pending",
      refundMethod: "CardMachine",
      refundAmountMinor: "775",
    }),
  ];
  const order = {
    orderReference: id(1),
    orderNumber: "5",
    orderType: "DineIn",
    sourceChannel: "Qr",
    submittedAt: at(40),
    observedAt: new Date().toISOString(),
    initialBatchReference: id(11),
    canRecordCardMachinePayment: true,
    canViewPayments: false,
    paidOnline: money("537"),
    batches: rounds,
    canRequestAcceptance: false,
    currentPhase: "Accepted",
    currentVersion: 5,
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
    item(1, "Lemon tea (TEST)", "537"),
    item(2, "Har gow (TEST)", "890"),
    item(3, "BBQ pork buns (TEST)", "777"),
  ];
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
    test(`@production b73: guests left — the cash round goes back in cash for what the drawer took (${language}, ${width})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await tablesPage(page, zh);
      await page.goto("/operations/dining");
      await page
        .getByRole("button", { name: zh ? "选择 B72R A" : "Select B72R A", exact: true })
        .click();
      const guests = page.getByRole("region", { name: zh ? "顾客已离开" : "Guests have left" });
      await expect(guests).toBeVisible();
      if (zh) {
        await expect(guests).toContainText(
          "第 3 轮：1 项厨房还没标记开始。它将被取消；之后请从钱箱退还现金 $7.75，并在订单页记录。",
        );
        await expect(guests).toContainText("之后请在刷卡机上退款 $8.90");
        await expect(guests).toContainText("需在刷卡机上退款 $8.90，并从钱箱退还现金 $7.75");
      } else {
        await expect(guests).toContainText(
          "Round 3: 1 item not marked started in the kitchen. It will be cancelled; then give back $7.75 in cash from the drawer and record that on the Orders page.",
        );
        await expect(guests).toContainText(
          "Round 2: 1 item not marked started in the kitchen. It will be cancelled; then refund $8.90 on the card machine",
        );
        await expect(guests).toContainText(
          // Batch 76 (b73 live): each verb carries its own part.
          "Closing out these 3 rounds refunds $5.37 to the guest online. Staff still refund $8.90 on the card machine and give back $7.75 in cash from the drawer.",
        );
      }
      // Never the cash round on the card machine, never its amount before rounding.
      await expect(guests).not.toContainText("$7.77");
      await expect(guests).not.toContainText("$16.67");
      await expectNoInternalText(page);
      await noSidewaysScroll(page);
      await page.screenshot({
        path: `test-results/b73-guests-left-${language}-${width}.png`,
        fullPage: true,
      });
    });

    test(`@production b73: Orders gives the cancelled cash round back in cash and its Total is what was taken (${language}, ${width})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await ordersPage(page, zh);
      await page.goto("/operations/orders");
      const opener = page.locator("li.order-row").first().locator(".order-row__open");
      if ((await opener.getAttribute("aria-expanded")) !== "true") await opener.click();
      await expect(opener).toHaveAttribute("aria-expanded", "true");
      // $22.04 of rounds, $22.02 taken: the Total says the cash rounding.
      const totals = page.locator("dl.order-lines-totals").first();
      await expect(totals).toContainText(
        zh ? /现金取整−\$0\.02合计\$22\.02$/u : /Cash rounding−\$0\.02Total\$22\.02$/u,
      );
      // The cancelled cash round is given back from the drawer, never refunded on the machine.
      await expect(
        page
          .getByText(zh ? /第 3 轮已取消 · 需退还现金/u : /Round 3 cancelled · give back cash/u)
          .first(),
      ).toBeVisible();
      const record = page.getByRole("button", {
        name: zh ? "记录已退还现金" : "Record cash given back",
      });
      await expect(record).toBeVisible();
      await record.click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toContainText(zh ? "退还现金 $7.75" : "Give back $7.75 in cash");
      await expect(dialog).toContainText(
        zh
          ? "5 号单第 3 轮是在桌边付的现金。请先从钱箱把 $7.75 退给客人"
          : "Round 3 of order 5 was paid in cash at the table. Hand $7.75 back",
      );
      await expect(dialog.getByRole("textbox")).toHaveCount(0);
      await expectNoInternalText(page);
      await noSidewaysScroll(page);
      await page.screenshot({
        path: `test-results/b73-orders-cash-round-${language}-${width}.png`,
        fullPage: true,
      });
    });
  }
}
