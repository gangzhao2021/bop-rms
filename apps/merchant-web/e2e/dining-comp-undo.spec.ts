import { expect, test, type Page } from "@playwright/test";
import { expectNoInternalText } from "./internal-text-guard";

/**
 * Batch 70 (runbook gap G15, DEC-COMP-REVERSAL): a manager comped the wrong dish on a table that
 * pays at the end. On the order's page the manager undoes the comp with a reason (PIN-confirmed by
 * the server); the comp stays listed, marked undone with who and why, and the money goes back on
 * the bill. Synthetic Store; the server is mocked in the shape the API answers (Mapo tofu (TEST)
 * $12.50, 13 % TEST tax, $14.13 with tax).
 */
const id = (n: number) => "01909973-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const headers = { "cache-control": "no-store" };
const csrf = "a".repeat(43);
const money = (amountMinor: string) => ({ amountMinor, currencyCode: "CAD" });
const tofu = id(201);
const rice = id(202);
const shots = process.env.B70_SHOTS ?? "test-results-b70/shots";
const widths = [
  [1440, 900],
  [1024, 768],
  [390, 844],
] as const;

async function signedIn(page: Page, zh: boolean) {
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
          businessDate: "2026-11-30",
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
}

/** The order as the server reads it: comped until undone, then the comp listed as undone. */
async function orderWithComp(page: Page) {
  let undone = false;
  const sent: Record<string, unknown>[] = [];
  const order = () => ({
    orderReference: id(1),
    orderNumber: "41",
    orderType: "DineIn",
    sourceChannel: "Qr",
    submittedAt: "2026-11-30T23:00:00.000Z",
    observedAt: "2026-11-30T23:40:00.000Z",
    initialBatchReference: id(51),
    batches: [
      {
        orderBatchReference: id(51),
        sequence: 1,
        acceptanceStatus: "Accepted",
        canRequestAcceptance: false,
        canCancel: false,
        staffCancellation: null,
        canCancelItems: false,
        unpaidRemovableItems: [],
        unpaidRemovedItems: [],
        compableItems: undone ? [tofu, rice] : [rice],
        compedItems: undone
          ? []
          : [
              {
                orderItemReference: tofu,
                kind: "Comp",
                percent: null,
                amountMinor: "1413",
                reasonCode: "WRONG_DISH",
                decidedAt: "2026-11-30T23:20:00.000Z",
                byLabel: "You",
                compedQuantity: 1,
                lineQuantity: 1,
                reductionReference: id(301),
                reversible: true,
              },
            ],
        compReversals: undone
          ? [
              {
                orderItemReference: tofu,
                kind: "Comp",
                percent: null,
                compedQuantity: 1,
                lineQuantity: 1,
                amountMinor: "1413",
                reasonCode: "WRONG_DISH",
                reversalReasonCode: "WRONG_DISH_CHOSEN",
                reversedAt: "2026-11-30T23:30:00.000Z",
                byLabel: "You",
              },
            ]
          : [],
      },
    ],
    canRequestAcceptance: false,
    tableBill: { totalMinor: undone ? "1752" : "339", paid: null },
    currentPhase: "InProgress",
    currentVersion: undone ? 5 : 4,
    unfulfillable: null,
    pickupNotCollected: false,
    acceptBy: null,
    awaitingPayment: false,
  });
  const line = (reference: string, name: string, subtotal: string, tax: string, total: string) => ({
    orderItemReference: reference,
    orderBatchReference: id(51),
    name,
    options: [],
    quantity: 1,
    customerNote: null,
    unitPrice: money(subtotal),
    subtotal: money(subtotal),
    discount: money("0"),
    tax: money(tax),
    fee: money("0"),
    total: money(total),
    canCancel: false,
    cancellation: null,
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
            line(tofu, "Mapo tofu (TEST)", "1250", "163", "1413"),
            line(rice, "Steamed rice (TEST)", "300", "39", "339"),
          ],
          totals: {
            subtotal: money("1550"),
            discount: money("0"),
            tax: money("202"),
            fee: money("0"),
            taxRounding: money("0"),
            total: money("1752"),
          },
        },
      },
    }),
  );
  await page.route("**/merchant/orders/comp-items/reverse", async (route) => {
    sent.push(JSON.parse(route.request().postData() ?? "{}") as Record<string, unknown>);
    undone = true;
    await route.fulfill({
      headers,
      json: {
        status: "Reversed",
        reversals: [
          {
            reductionReference: id(301),
            orderItemReference: tofu,
            restoredMinor: "1413",
            reasonCode: "WRONG_DISH_CHOSEN",
            reversedAt: "2026-11-30T23:30:00.000Z",
          },
        ],
      },
    });
  });
  return { sent };
}

for (const zh of [false, true]) {
  const language = zh ? "zh-Hans" : "en";
  for (const [width, height] of widths)
    test(`@production batch 70: a manager undoes a comp made by mistake on Orders (${language}, ${width})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await signedIn(page, zh);
      const { sent } = await orderWithComp(page);
      await page.goto("/operations/orders/" + id(1));
      const records = page.locator(".order-comp-records").first();
      await expect(records.locator("li").first()).toContainText(
        zh ? "Mapo tofu (TEST) · 已免单 · 上错菜" : "Mapo tofu (TEST) · Comped · Wrong dish served",
      );
      await records.getByRole("button", { name: zh ? "撤销免单" : "Undo comp" }).click();
      const panel = records.getByRole("group", { name: zh ? "撤销免单" : "Undo comp" });
      await expect(panel).toContainText(
        zh
          ? "Mapo tofu (TEST)：$14.13 重新算回账单。免单记录保留，标为已撤销。"
          : "Mapo tofu (TEST): $14.13 goes back on the bill. The comp stays on the record, marked undone.",
      );
      const confirm = panel.getByRole("button", {
        name: zh ? "撤销 · 账单增加 $14.13" : "Undo · bill goes up $14.13",
      });
      // Nothing is sent without a reason.
      await expect(confirm).toBeDisabled();
      await panel.getByLabel(zh ? "免错了菜" : "Comped the wrong dish").check();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: `${shots}/comp-undo-panel-${language}-${width}.png`,
        fullPage: true,
      });
      await confirm.click();
      await expect(records.locator("li[data-undone]")).toContainText(
        zh
          ? "Mapo tofu (TEST) · 已免单 · 上错菜 · 已撤销 · 免错了菜 · 由你经办"
          : "Mapo tofu (TEST) · Comped · Wrong dish served · Undone · Comped the wrong dish · by You",
      );
      await expect(records.locator("li[data-undone] .bop-amount")).toHaveText(
        zh ? "+$14.13 （含税）" : "+$14.13 incl. tax",
      );
      await expect(
        records.getByRole("button", { name: zh ? "撤销免单" : "Undo comp" }),
      ).toHaveCount(0);
      expect(sent).toHaveLength(1);
      expect(sent[0]).toMatchObject({
        orderReference: id(1),
        reductionReferences: [id(301)],
        reasonCode: "WRONG_DISH_CHOSEN",
      });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: `${shots}/comp-undone-${language}-${width}.png`,
        fullPage: true,
      });
      await expectNoInternalText(page, ["Temporarily unavailable"]);
    });
}
