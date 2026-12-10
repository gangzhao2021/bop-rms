import { expect, test, type Page } from "@playwright/test";
import { storeLocalInput } from "./store-time";

// WP-2423 batch 70 (DEC-PAPER-SLIP-AMOUNT, runbook gap G4): a paper order whose slip took another
// amount than the order is entered with the slip's amount and why; the difference is recorded beside
// the payment (the dishes never change), and more than $5.00 is left to a manager.
const id = (n: number) => "01a70e2e-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const scope = {
  brandLabel: "Synthetic Brand",
  storeLabel: "Synthetic Store",
  storeReference: id(99),
  timeZone: "America/Toronto",
};
const headers = { "cache-control": "no-store" };
const price = (amount: string) => ({ status: "Available", amount, currency: "CAD", reason: null });
const menu = {
  screenId: "OPS-ORDER-ENTRY",
  menu: {
    status: "Found",
    schemaVersion: 1,
    projection: {},
    scope: {},
    menu: {
      menuReference: id(1),
      menuVersionReference: id(2),
      releaseReference: id(3),
      locale: "en-CA",
      name: "Menu",
      effectiveFrom: "2026-10-01T00:00:00.000Z",
      effectiveUntil: null,
      sections: [
        {
          sectionReference: id(4),
          name: "Coffee",
          sellables: [
            {
              sellableReference: id(5),
              productVersionReference: id(6),
              name: "Flat White",
              presentationRole: "Standard",
              pinned: false,
              availability: "Available",
              optionRules: [
                {
                  name: "Milk",
                  bindingReference: id(7),
                  optionSetVersionReference: id(8),
                  minimumSelections: 1,
                  maximumSelections: 1,
                  enabledOptionReferences: [id(9), id(10)],
                  defaultOptionReferences: [id(9)],
                  options: [
                    {
                      optionReference: id(9),
                      name: "Whole milk",
                      maximumQuantity: 1,
                      conflictOptionReferences: [],
                      selectedByDefault: true,
                      incrementalPrice: price("0.00"),
                    },
                    {
                      optionReference: id(10),
                      name: "Oat milk",
                      maximumQuantity: 1,
                      conflictOptionReferences: [],
                      selectedByDefault: false,
                      incrementalPrice: price("0.75"),
                    },
                  ],
                },
              ],
              allergenDisclosure: {},
              displayPrice: price("4.50"),
              taxDisplayContext: {},
            },
            {
              sellableReference: id(11),
              productVersionReference: id(12),
              name: "Butter Croissant",
              presentationRole: "Standard",
              pinned: false,
              availability: "SoldOut",
              optionRules: [],
              allergenDisclosure: {},
              displayPrice: price("3.25"),
              taxDisplayContext: {},
            },
            {
              sellableReference: id(13),
              productVersionReference: id(14),
              name: "Banana Bread",
              presentationRole: "Standard",
              pinned: false,
              availability: "Available",
              optionRules: [],
              allergenDisclosure: {},
              displayPrice: price("3.75"),
              taxDisplayContext: {},
            },
          ],
        },
      ],
    },
  },
};

async function signIn(page: Page) {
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
          businessDate: "2026-10-13",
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
            {
              screenId: "OPS-ORDER-ENTRY",
              label: "Counter order",
              href: "/operations/order-entry",
              permission: "ordering.order.create_staff",
            },
          ],
        },
      },
    }),
  );
}

for (const language of ["en", "zh-Hans"] as const)
  test(`@production a paper slip that took another amount is recorded with why, the dishes unchanged (${language})`, async ({
    page,
  }) => {
    if (language === "zh-Hans")
      await page.addInitScript(() => {
        window.localStorage.setItem("bop.merchant.language", "zh-Hans");
      });
    const zh = language === "zh-Hans";
    await signIn(page);
    await page.route("**/merchant/counter/menu", (route) => route.fulfill({ headers, json: menu }));
    const placedBodies: Record<string, unknown>[] = [];
    await page.route("**/merchant/counter/orders", (route) => {
      placedBodies.push(route.request().postDataJSON() as Record<string, unknown>);
      return route.fulfill({
        headers,
        json: {
          status: "Placed",
          orderReference: id(20),
          orderBatchReference: id(21),
          orderNumber: "12",
          orderVersion: 1,
          orderMinor: "672",
          tipMinor: "0",
          totalMinor: "672",
          payBy: new Date(Date.now() + 30 * 60_000).toISOString(),
          recordedAfterOutage: true,
          // The slip says $7.22 (the paper menu's old price); staff did not say why yet.
          paymentError: "slip_amount_differs",
          paymentTotalMinor: "672",
        },
      });
    });
    const payments: Record<string, unknown>[] = [];
    await page.route("**/merchant/orders/card-machine-payment", (route) => {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      payments.push(body);
      return route.fulfill({
        headers,
        json: {
          status: "Recorded",
          orderReference: id(20),
          orderBatchReference: id(21),
          amountMinor: "672",
          recordingReason: "RecordedAfterOutage",
          takenAt: body.takenAt,
          recordedAt: new Date().toISOString(),
          slipDifference: {
            slipTakenMinor: "722",
            differenceMinor: "50",
            reason: "PriceChanged",
            approval: "WithinStaffLimit",
          },
          acceptance: "Accepted",
        },
      });
    });
    await page.goto("/operations/order-entry");
    await page.getByRole("button", { name: zh ? "添加 Flat White" : "Add Flat White" }).click();
    await page.getByRole("button", { name: zh ? "加入订单" : "Add to order" }).click();
    await page
      .getByRole("checkbox", {
        name: zh ? "停电/断网后补录（纸质记录）" : "Recorded after an outage (taken on paper)",
      })
      .check();
    await page
      .getByLabel(
        zh ? "付款时间（门店时间，以纸质订单为准）" : "Paid at (store time, from the paper order)",
      )
      .fill(storeLocalInput(Date.now() - 2 * 60 * 60_000, scope.timeZone));
    const slipAmount = page.getByLabel(
      zh ? "刷卡机签购单上的金额（$）" : "Amount on the card machine slip ($)",
    );
    const send = page.getByRole("button", {
      name: zh ? "发送并录入纸质订单" : "Send and record paper order",
    });
    // A slip amount that is not dollars and cents keeps the send off.
    await slipAmount.fill("7.2.2");
    await expect(send).toBeDisabled();
    await slipAmount.fill("7.22");
    await expect(send).toBeEnabled();
    const why = page.getByRole("group", {
      name: zh ? "纸单和订单不一样的原因" : "If the slip differs from the order, why",
    });
    await expect(why).toBeVisible();
    for (const width of [1440, 1024, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await expect(slipAmount).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      await page.screenshot({
        path: `test-results/paper-slip-amount-form-${language}-${width}.png`,
        fullPage: true,
      });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await send.click();
    expect(placedBodies[0]?.paperPayment).toMatchObject({
      slipAmountMinor: "722",
      slipDifferenceReason: null,
    });
    // The order is in; its payment waits for why the slip differs. Nothing asks to charge again
    // or to change the dishes.
    await expect(
      page.getByRole("alert").filter({
        hasText: zh
          ? "订单是 $6.72，纸单上的金额不一样。请在下面选原因，再录入。不要改菜品。"
          : "The order comes to $6.72, and the slip says a different amount. Choose why below, then record it. Don't change the dishes.",
      }),
    ).toBeVisible();
    await expect(page.locator("main")).not.toContainText(
      zh ? /应收|释放|请经理取消|slip_amount/u : /To charge|released|Charge \$|slip_amount/u,
    );
    const chargeWhy = page.getByRole("group", {
      name: zh ? "纸单和订单不一样的原因" : "If the slip differs from the order, why",
    });
    for (const width of [1440, 1024, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await expect(chargeWhy).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      await page.screenshot({
        path: `test-results/paper-slip-amount-why-${language}-${width}.png`,
        fullPage: true,
      });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await chargeWhy
      .getByRole("radio", {
        name: zh ? "写纸单后价格改过" : "A price changed since the slip was written",
      })
      .check();
    await page
      .getByRole("button", { name: zh ? "录入纸单付款 · $6.72" : "Record paper payment · $6.72" })
      .click();
    await expect(
      page.getByText(zh ? "停电/断网后补录并已接单。" : "Recorded after the outage and accepted.", {
        exact: false,
      }),
    ).toBeVisible();
    // The payment is the order's amount; the slip's amount and why go with it.
    expect(payments).toEqual([
      expect.objectContaining({
        expectedTotalMinor: "672",
        slipAmountMinor: "722",
        slipDifferenceReason: "PriceChanged",
      }),
    ]);
    // Another reason or amount is another payment, never the send's own operation reused wrongly.
    expect(payments[0]?.operationReference).not.toBe(
      (placedBodies[0]?.paperPayment as Record<string, unknown>).operationReference,
    );
  });
