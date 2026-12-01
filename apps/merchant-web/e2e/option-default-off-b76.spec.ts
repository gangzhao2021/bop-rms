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
 * Batch 76 polish (items 52 and 53), after b70's note on turning off the choice dishes start
 * with. The set and its choices have saved Chinese names (温度, 热, 冰): in Chinese the note names
 * the choice 热, never its English name Hot, before and after Save, and the page heading shows
 * both names of the set as the dish editor does. At every width the note stands apart from the
 * Save button below it (it is not the button's label). Synthetic Store answered in the browser
 * with the server's shapes (TEST-only data); English and Chinese at 390, 1024 and 1440.
 */
const serve = id(0x76),
  hot = id(0x77),
  iced = id(0x78);
const optionSet = (hotOffered: boolean) => ({
  optionSetReference: serve,
  internalCode: "SERVE",
  aggregateVersion: hotOffered ? 2 : 3,
  archived: false,
  productNames: ["Soy milk (TEST)"],
  name: "Serve (TEST)",
  nameZh: "温度",
  kind: "One",
  minimum: 1,
  maximum: 1,
  perOptionMaximum: 1,
  updatedAt: "2026-12-01T20:00:00.000Z",
  options: [
    {
      optionReference: hot,
      code: "HOT",
      name: "Hot",
      nameZh: "热",
      offered: hotOffered,
      defaultChoice: true,
      startsOn: ["Soy milk (TEST)"],
    },
    {
      optionReference: iced,
      code: "ICED",
      name: "Iced",
      nameZh: "冰",
      offered: true,
      defaultChoice: false,
    },
  ],
});
const words = {
  en: {
    offer: "Offer Hot",
    save: "Save changes",
    heading: "Serve (TEST) 温度",
    note: "Guests start with Hot on Soy milk (TEST). While Hot isn't offered, guests see it greyed out and choose another choice themselves. You can still list the menu. Tick Offered again when it's back: guests start with it again, with nothing to list.",
    english: null,
  },
  "zh-Hans": {
    offer: "提供 Hot",
    save: "保存更改",
    heading: "Serve (TEST) 温度",
    note: "Soy milk (TEST) 默认选“热”。停供期间，客人看到“热”是灰色的，要自己另选；菜单照常可以上架。恢复后再勾选“提供”，客人又会默认选它，不用重新上架。",
    english: /“Hot”/u,
  },
} as const;

for (const language of ["en", "zh-Hans"] as const)
  for (const [width, height] of sizes) {
    test(`@production b76: the off-default note names the choice in the staff language and stands apart from Save (${language}, ${width})`, async ({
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
              businessDate: "2026-12-01",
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
      await page.route("**/merchant/commerce/option-sets/query", (route) =>
        route.fulfill({
          headers,
          json: {
            screenId: "CAT-OPTIONSET-EDIT",
            sourceAsOf: "2026-12-01T20:00:00.000Z",
            permissions: { mayEdit: true },
            optionSet: optionSet(offered),
          },
        }),
      );
      await page.route("**/merchant/commerce/option-sets/command", (route) => {
        offered = false;
        // The server names the choice by its (English) draft name.
        return route.fulfill({
          headers,
          json: {
            status: "Applied",
            optionSet: optionSet(false),
            defaultsCarried: [],
            notOfferedDefaults: [{ optionName: "Hot", productNames: ["Soy milk (TEST)"] }],
          },
        });
      });
      await page.goto("/app/commerce/option-sets/" + serve);
      await expect(
        page.getByRole("heading", { level: 2, name: w.heading, exact: true }),
      ).toBeVisible();
      await page.getByRole("checkbox", { name: w.offer }).uncheck();
      const note = page.getByText(w.note, { exact: true });
      await expect(note).toBeVisible();
      if (w.english !== null) await expect(page.getByText(w.english)).toHaveCount(0);

      // Item 53: a clear gap between the note and the Save button under it.
      const save = page.getByRole("button", { name: w.save });
      const noteBox = await page
        .getByRole("list", { name: language === "en" ? "What this changes" : "这次修改会影响" })
        .boundingBox();
      const saveBox = await save.boundingBox();
      expect(noteBox).not.toBeNull();
      expect(saveBox).not.toBeNull();
      const gap = (saveBox?.y ?? 0) - ((noteBox?.y ?? 0) + (noteBox?.height ?? 0));
      expect(gap, `gap between the note and Save at ${width}`).toBeGreaterThanOrEqual(16);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );

      await save.click();
      await expect(
        page
          .getByText("Saved", { exact: false })
          .or(page.getByText("已保存", { exact: false }))
          .first(),
      ).toBeVisible();
      // After Save: the same sentence with the same name.
      await expect(page.getByText(w.note, { exact: false }).first()).toBeVisible();
      if (w.english !== null) await expect(page.getByText(w.english)).toHaveCount(0);
      await expectNoInternalText(page);
    });
  }
