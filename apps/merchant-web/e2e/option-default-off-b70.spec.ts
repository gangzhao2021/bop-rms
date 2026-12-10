import { expect, test } from "@playwright/test";
import { expectNoInternalText } from "./internal-text-guard";
import {
  headers,
  id,
  inLanguage,
  navigation,
  quietFrame,
  scope,
  sizes,
} from "./merchant-shell-fixture";

/**
 * Batch 70 (WP-2423 item 16, DEC-MENU-LIST-CHOICE-OFF-NOW): the hot-drink machine broke, and Hot
 * is the choice Soy milk and Hot tea start with. Clearing "Offered" on Hot under Option sets used
 * to say the menu could not be listed until another choice became the default. The menu now lists
 * with Hot not offered (guests see it greyed out), and Hot comes back with nothing to list, so
 * the page says that, before and after Save. Synthetic Store answered in the browser with the
 * server's shapes (TEST-only data); English and Chinese at 390, 1024 and 1440.
 */
const serve = id(0x70),
  hot = id(0x71),
  iced = id(0x72);
const optionSet = (hotOffered: boolean) => ({
  optionSetReference: serve,
  internalCode: "SERVE",
  aggregateVersion: hotOffered ? 2 : 3,
  archived: false,
  productNames: ["Soy milk (TEST)", "Hot tea (TEST)"],
  name: "Serve (TEST)",
  nameZh: "",
  kind: "One",
  minimum: 1,
  maximum: 1,
  perOptionMaximum: 1,
  updatedAt: "2026-11-30T20:00:00.000Z",
  options: [
    {
      optionReference: hot,
      code: "HOT",
      name: "Hot",
      nameZh: "",
      offered: hotOffered,
      defaultChoice: true,
      startsOn: ["Soy milk (TEST)", "Hot tea (TEST)"],
    },
    {
      optionReference: iced,
      code: "ICED",
      name: "Iced",
      nameZh: "",
      offered: true,
      defaultChoice: false,
    },
  ],
});
const words = {
  en: {
    offer: "Offer Hot",
    save: "Save changes",
    note: "Guests start with Hot on Soy milk (TEST), Hot tea (TEST). While Hot isn't offered, guests see it greyed out and choose another choice themselves. You can still list the menu. Tick Offered again when it's back: guests start with it again, with nothing to list.",
    refused: /can.t be listed|make another option the Default/u,
  },
  "zh-Hans": {
    offer: "提供 Hot",
    save: "保存更改",
    note: "Soy milk (TEST)、Hot tea (TEST) 默认选“Hot”。停供期间，客人看到“Hot”是灰色的，要自己另选；菜单照常可以上架。恢复后再勾选“提供”，客人又会默认选它，不用重新上架。",
    refused: /不能上架|设为“默认”/u,
  },
} as const;

for (const language of ["en", "zh-Hans"] as const)
  for (const [width, height] of sizes) {
    test(`@production b70: turning off the choice dishes start with says the menu still lists and the choice comes back with no listing (${language}, ${width})`, async ({
      page,
    }) => {
      const w = words[language];
      await page.setViewportSize({ width, height });
      await inLanguage(page, language);
      await quietFrame(page);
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
              businessDate: "2026-11-30",
              storeStatus: "Open",
              freshness: "Current",
              dashboardAvailability: "UnavailableUntilWP1905",
              navigation: [
                ...navigation,
                {
                  screenId: "CAT-OPTIONSET-LIST",
                  label: "Option sets",
                  href: "/app/commerce/option-sets",
                  permission: "catalog.option_set.read",
                },
              ],
            },
          },
        }),
      );
      let offered = true;
      const saves: Record<string, unknown>[] = [];
      await page.route("**/merchant/commerce/option-sets/query", (route) =>
        route.fulfill({
          headers,
          json: {
            screenId: "CAT-OPTIONSET-EDIT",
            sourceAsOf: "2026-11-30T20:00:00.000Z",
            permissions: { mayEdit: true },
            optionSet: optionSet(offered),
          },
        }),
      );
      await page.route("**/merchant/commerce/option-sets/command", (route) => {
        saves.push(route.request().postDataJSON() as Record<string, unknown>);
        offered = false;
        return route.fulfill({
          headers,
          json: {
            status: "Applied",
            optionSet: optionSet(false),
            defaultsCarried: [],
            notOfferedDefaults: [
              { optionName: "Hot", productNames: ["Soy milk (TEST)", "Hot tea (TEST)"] },
            ],
          },
        });
      });
      await page.goto("/app/commerce/option-sets/" + serve);
      await page.getByRole("checkbox", { name: w.offer }).uncheck();
      // Before Save: what clearing it does, in plain words, never "can't be listed".
      const before = page.getByText(w.note, { exact: true });
      await expect(before).toBeVisible();
      await expect(page.getByText(w.refused)).toHaveCount(0);
      const box = await before.boundingBox();
      expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      await page.getByRole("button", { name: w.save }).click();
      await expect.poll(() => saves.length).toBe(1);
      expect(saves[0]).toMatchObject({
        action: "Save",
        options: [
          { optionReference: hot, offered: false, defaultChoice: true },
          { optionReference: iced, offered: true, defaultChoice: false },
        ],
      });
      // After Save: the same sentence, Hot still the default (nothing moved).
      await expect(page.getByText(w.note, { exact: false }).first()).toBeVisible();
      await expect(page.getByText(w.refused)).toHaveCount(0);
      await expectNoInternalText(page);
    });
  }
