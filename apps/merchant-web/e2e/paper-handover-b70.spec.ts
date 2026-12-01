import { expect, test, type Page } from "@playwright/test";
import { storeLocalInput } from "./store-time";

// WP-2423 batch 70 review (DEC-PAPER-SLIP-AMOUNT, runbook gap G5): a paper order already made and
// handed over during the outage is entered as such, at the slip's time; the kitchen and Pickup then
// finish it by themselves, and if it could not be marked staff are told to finish it by hand.
const id = (n: number) => "01a70e2f-0000-7000-8000-" + n.toString(16).padStart(12, "0");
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
  test(`@production a paper order already handed over is entered as such and finishes by itself (${language})`, async ({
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
    let recorded = true;
    await page.route("**/merchant/counter/orders", (route) => {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      placedBodies.push(body);
      const paperPayment = body.paperPayment as Record<string, unknown>;
      return route.fulfill({
        headers,
        json: {
          status: "Placed",
          orderReference: id(20 + placedBodies.length),
          orderBatchReference: id(40 + placedBodies.length),
          orderNumber: String(11 + placedBodies.length),
          orderVersion: 1,
          orderMinor: "450",
          tipMinor: "0",
          totalMinor: "450",
          payBy: new Date(Date.now() + 30 * 60_000).toISOString(),
          recordedAfterOutage: true,
          payment: {
            status: "Recorded",
            amountMinor: "450",
            recordingReason: "RecordedAfterOutage",
            takenAt: paperPayment.takenAt,
            recordedAt: new Date().toISOString(),
            acceptance: "Accepted",
          },
          ...(recorded
            ? {
                handover: {
                  status: "Recorded",
                  handedOverAt: (body.paperHandedOver as Record<string, unknown>).handedOverAt,
                },
              }
            : { handoverError: "handover_not_recorded" }),
        },
      });
    });
    const enter = async () => {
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
          zh
            ? "付款时间（门店时间，以纸质订单为准）"
            : "Paid at (store time, from the paper order)",
        )
        .fill(storeLocalInput(Date.now() - 2 * 60 * 60_000, scope.timeZone));
      const handedOver = page.getByRole("checkbox", {
        name: zh ? "停电/断网时已做好并交给客人" : "Already made and handed over during the outage",
      });
      await expect(handedOver).not.toBeChecked();
      await handedOver.check();
      await expect(
        page.getByText(
          zh
            ? "厨房和取餐页会以你的名字自动收尾。客人还在等就不要勾。"
            : "The kitchen and Pickup finish it by themselves, in your name. Leave it unticked if the guest is still waiting for it.",
        ),
      ).toBeVisible();
      return handedOver;
    };
    const handedOver = await enter();
    for (const width of [1440, 1024, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await expect(handedOver).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      await page.screenshot({
        path: `test-results/paper-handover-form-${language}-${width}.png`,
        fullPage: true,
      });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page
      .getByRole("button", { name: zh ? "发送并录入纸质订单" : "Send and record paper order" })
      .click();
    // The paper time goes with the order; the kitchen and Pickup finish it, nothing to tap.
    const paperPayment = placedBodies[0]?.paperPayment as Record<string, unknown>;
    expect(placedBodies[0]?.paperHandedOver).toEqual({ handedOverAt: paperPayment.takenAt });
    const finished = page.getByText(
      zh
        ? "已按停电/断网时已交给客人补录。厨房和取餐页会在一分钟内自动收尾，不用再点。"
        : "Recorded after the outage as already handed over. The kitchen and Pickup finish it by themselves within a minute; nothing to tap.",
    );
    for (const width of [1440, 1024, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await expect(finished).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      await page.screenshot({
        path: `test-results/paper-handover-sent-${language}-${width}.png`,
        fullPage: true,
      });
    }
    await expect(page.locator("main")).not.toContainText(
      zh ? /请在厨房标记做好|handover/u : /mark it ready in Kitchen|handover_not/u,
    );
    // Could not be marked: the order and its payment stand, and staff finish it by hand.
    recorded = false;
    await page.setViewportSize({ width: 390, height: 844 });
    await page
      .getByRole("button", { name: zh ? "新建柜台订单" : "New counter order" })
      .click()
      .catch(() => undefined);
    await enter();
    await page
      .getByRole("button", { name: zh ? "发送并录入纸质订单" : "Send and record paper order" })
      .click();
    await expect(
      page.getByRole("alert").filter({
        hasText: zh
          ? "没能记为已交给客人。请手动收尾：在厨房标记做好，在取餐页标记已交付。"
          : "It could not be marked as already handed over. Finish it by hand: mark it done in Kitchen and handed over in Pickup.",
      }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  });
