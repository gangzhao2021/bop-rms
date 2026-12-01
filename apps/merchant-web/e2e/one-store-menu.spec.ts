import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { expectNoInternalText } from "./internal-text-guard";

/**
 * WP-2423 M71: "List it" shows what goes live first; listing is confirmed there. A listing to
 * continue goes straight on.
 */
async function listIt(page: Page) {
  await page.getByRole("button", { name: "List it" }).click();
  const review = page.getByRole("region", { name: "What goes live" });
  if (
    await review.waitFor({ timeout: 2000 }).then(
      () => true,
      () => false,
    )
  )
    await review.getByRole("button", { name: "List it" }).click();
}

/**
 * WP-2423 item 8 ⑥ DEC-SINGLE-STORE-MENU part 1: a single store's one menu opens as one page —
 * sections and dishes in the guests' order with both names, prices, sold out and hidden; search by
 * either name and filter; sold out today and hide take effect at once; a dragged order is saved to
 * the menu draft. Synthetic, TEST-only data.
 */
const id = (n: number) => "0190996c-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const headers = { "cache-control": "no-store" };
const at = "2026-10-28T19:00:00.000Z";
const MENU = id(1);
const scope = {
  brandLabel: "Synthetic Brand",
  storeLabel: "Synthetic Store",
  storeReference: id(99),
  timeZone: "America/Toronto",
};
const sellable = (n: number, name: string, nameZh: string, price: string | null) => ({
  skuReference: id(n),
  skuCode: "SKU_" + n,
  productName: name,
  productNameZh: nameZh,
  sizeName: name,
  active: true,
  priceMinor: price,
  offeredHere: true,
});
let released: string | null = null;
let refuseListing = false;
let listingStops = false;
let dishSaveStops = false;
/** WP-2423 (v15 2026-11-05): the next one-page command is refused with this answer (409). */
let oneStoreRefusal: Record<string, unknown> | null = null;
const choiceGroupProblem = (productName: string) => ({
  missing: "Stopped",
  reason: "ChoiceGroupDefault",
  productName,
  sizeName: null,
  optionName: "Serve (TEST)",
  quantity: null,
  ingredientName: null,
});
function builder(version: number, order: number[][]) {
  return {
    screenId: "CAT-MENU-BUILDER",
    sourceAsOf: at,
    viewer: id(50),
    permissions: {
      mayRead: true,
      mayEdit: true,
      maySubmit: true,
      mayApprove: true,
      mayPublish: true,
    },
    menus: [],
    menu: {
      menuReference: MENU,
      internalCode: "MAIN",
      aggregateVersion: version,
      versionReference: id(2),
      name: "TEST menu",
      storeReferences: [scope.storeReference],
      channelCodes: ["CUSTOMER_PWA"],
      orderTypeCodes: ["DINE_IN"],
      sections: [
        {
          sectionReference: id(10),
          code: "DIM",
          name: "Dim sum (TEST)",
          nameZh: "点心",
          items: [],
        },
        {
          sectionReference: id(11),
          code: "NOODLE",
          name: "Noodles (TEST)",
          nameZh: "面",
          items: [],
        },
      ].map((section, index) => ({
        ...section,
        items: (order[index] ?? []).map((n) => ({
          placementReference: id(200 + n),
          skuReference: id(n),
          featured: false,
        })),
      })),
    },
    publication: null,
    // As on v15 (2026-10-28 finding a): the release names the menu's current version, which is
    // not the draft version id the builder shows; the server's listing step decides.
    latestRelease:
      released === null
        ? null
        : { releaseReference: id(7), sequence: 1, menuVersionReference: released, createdAt: at },
    listingStep: released === null ? "Submit" : "Listed",
    submittedBy: null,
    soleOperator: null,
    sellables: [
      sellable(30, "Har gow (TEST)", "虾饺", "788"),
      sellable(31, "Siu mai (TEST)", "烧卖", "728"),
      sellable(32, "Dan dan noodles (TEST)", "", "1288"),
      sellable(33, "Beef chow fun (TEST)", "干炒牛河", null),
    ],
    mayOfferHere: true,
    allergenRegistry: false,
    customerView: null,
  };
}
async function session(page: Page) {
  // No combos unless a test makes one (WP-2423 item 8 ⑥ part 4).
  await page.route("**/merchant/commerce/one-store-combos/query", (route) =>
    route.fulfill({ headers, json: { combos: [] } }),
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
          businessDate: "2026-10-28",
          storeStatus: "Open",
          freshness: "Current",
          dashboardAvailability: "UnavailableUntilWP1905",
          navigation: [
            {
              screenId: "CAT-MENU-LIST",
              label: "Menus",
              href: "/app/commerce/menus",
              permission: "catalog.menu.read",
            },
          ],
        },
      },
    }),
  );
}

test("@production a single store's menu on one page: search, filters, sold out, hide and reorder", async ({
  page,
}) => {
  await session(page);
  let version = 3;
  let order = [
    [30, 31],
    [32, 33],
  ];
  const status = new Map<string, string>([[id(33), "NotOffered"]]);
  const menuCommands: Record<string, unknown>[] = [];
  const stockCommands: Record<string, unknown>[] = [];
  await page.route("**/merchant/commerce/menus/query", (route) => {
    const body = route.request().postDataJSON() as { menuReference: string | null };
    if (body.menuReference === null)
      return route.fulfill({
        headers,
        json: {
          screenId: "CAT-MENU-LIST",
          sourceAsOf: at,
          viewer: id(50),
          permissions: builder(version, order).permissions,
          menus: [
            {
              menuReference: MENU,
              internalCode: "MAIN",
              aggregateVersion: version,
              currentVersionReference: id(2),
              localizedNames: { "en-CA": "TEST menu" },
              placements: 4,
              publication: null,
              latestRelease: null,
            },
          ],
        },
      });
    return route.fulfill({ headers, json: builder(version, order) });
  });
  await page.route("**/merchant/commerce/menus/command", (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    menuCommands.push(body);
    if (body.action === "List") {
      if (refuseListing)
        return route.fulfill({ status: 409, headers, json: { error: "NotSingleStore" } });
      released = id(8);
      return route.fulfill({ headers, json: { status: "Listed", menuReference: MENU } });
    }
    const sections = body.sections as { items: { skuReference: string }[] }[] | undefined;
    if (sections)
      order = sections.map((section) =>
        section.items.map((item) => Number.parseInt(item.skuReference.slice(-12), 16)),
      );
    version += 1;
    return route.fulfill({ headers, json: { ok: true } });
  });
  // "List it" lists the open price book, waiting choice prices and the menu together.
  await page.route("**/merchant/commerce/one-store-dishes/command", (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    menuCommands.push({ ...body, action: body.action === "ListAll" ? "List" : body.action });
    if (listingStops)
      return route.fulfill({ status: 503, headers, json: { error: "retry_later" } });
    if (oneStoreRefusal !== null) {
      const json = oneStoreRefusal;
      oneStoreRefusal = null;
      return route.fulfill({ status: 409, headers, json });
    }
    if (refuseListing)
      return route.fulfill({
        status: 409,
        headers,
        json: { error: "NotSingleStore", part: "Menu" },
      });
    released = id(8);
    return route.fulfill({ headers, json: { status: "Listed", menuReference: MENU } });
  });
  await page.route("**/merchant/commerce/availability/query", (route) =>
    route.fulfill({
      headers,
      json: {
        screenId: "CAT-AVAILABILITY",
        sourceAsOf: at,
        viewer: id(50),
        timeZone: scope.timeZone,
        permissions: { mayOffer: true, mayMarkSoldOut: true, mayMarkUntilBack: true },
        items: [30, 31, 32, 33].map((n) => ({
          skuReference: id(n),
          skuCode: "SKU_" + n,
          productName: "x",
          sizeName: "x",
          status: status.get(id(n)) ?? "Available",
          soldOutUntil: status.get(id(n)) === "SoldOut" ? "2026-10-29T08:00:00.000Z" : null,
        })),
      },
    }),
  );
  await page.route("**/merchant/commerce/availability/command", (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    stockCommands.push(body);
    const sku = String(body.skuReference);
    status.set(
      sku,
      body.action === "SoldOut"
        ? "SoldOut"
        : body.action === "StopOffering"
          ? "NotOffered"
          : "Available",
    );
    return route.fulfill({ headers, json: { ok: true } });
  });

  await page.goto("/app/commerce/menus");
  await expect(page.getByRole("heading", { name: "Menu", exact: true })).toBeVisible();
  const dishes = page.locator(".one-menu__dish .one-menu__name");
  await expect(dishes).toHaveText([
    "Har gow (TEST)",
    "Siu mai (TEST)",
    "Dan dan noodles (TEST)",
    "Beef chow fun (TEST)",
  ]);
  await expect(page.getByText("虾饺")).toBeVisible();
  await expect(page.getByText("No Chinese name")).toBeVisible();
  await expect(page.locator(".one-menu__dish").nth(3)).toContainText("No price");
  await expect(page.locator(".one-menu__dish").nth(3)).toContainText("Hidden");
  await expect(
    page.getByText("This menu has not been listed yet.", { exact: false }),
  ).toBeVisible();

  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.screenshot({ path: `test-results/one-store-menu-${width}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  const axe = await new AxeBuilder({ page }).include(".one-menu").analyze();
  expect(axe.violations).toEqual([]);
  await expectNoInternalText(page);

  // Search by either name; filters narrow (and reordering waits until they are cleared).
  await page.getByRole("searchbox", { name: "Search dishes" }).fill("牛");
  await expect(dishes).toHaveText(["Beef chow fun (TEST)"]);
  await expect(page.getByText("Clear the search and filters to reorder dishes.")).toBeVisible();
  await page.getByRole("searchbox", { name: "Search dishes" }).fill("");
  await page
    .getByRole("group", { name: "Show only" })
    .getByRole("button", { name: "Missing a name" })
    .click();
  await expect(dishes).toHaveText(["Dan dan noodles (TEST)"]);
  await page
    .getByRole("group", { name: "Show only" })
    .getByRole("button", { name: "Missing a name" })
    .click();

  // Sold out today and hide take effect at once (the Store's item availability).
  await page
    .locator(".one-menu__dish")
    .filter({ hasText: "Siu mai" })
    .getByRole("button", { name: "Sold out today" })
    .click();
  await expect(page.locator(".one-menu__dish").filter({ hasText: "Siu mai" })).toContainText(
    "Sold out today",
  );
  await page
    .getByRole("group", { name: "Show only" })
    .getByRole("button", { name: "Sold out" })
    .click();
  await expect(dishes).toHaveText(["Siu mai (TEST)"]);
  await page
    .getByRole("group", { name: "Show only" })
    .getByRole("button", { name: "Sold out" })
    .click();
  await page
    .locator(".one-menu__dish")
    .filter({ hasText: "Beef chow fun" })
    .getByRole("button", { name: "Show to guests" })
    .click();
  await expect(
    page.locator(".one-menu__dish").filter({ hasText: "Beef chow fun" }).getByRole("button", {
      name: "Hide",
    }),
  ).toBeVisible();
  expect(stockCommands.map((command) => command.action)).toEqual(["SoldOut", "Offer"]);
  expect(stockCommands[0]).toMatchObject({ skuReference: id(31), until: "EndOfDay" });

  // Reorder with the keyboard buttons, then save: the draft gets the new order.
  await page.getByRole("button", { name: "Move Siu mai (TEST) up" }).click();
  await expect(dishes.first()).toHaveText("Siu mai (TEST)");
  await expect(page.getByText("You moved dishes.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Save order" }).click();
  await expect(page.getByText("New order saved.", { exact: false })).toBeVisible();
  expect(menuCommands).toMatchObject([
    {
      action: "SaveDraft",
      menuReference: MENU,
      expectedAggregateVersion: 3,
      sections: [
        { code: "DIM", items: [{ skuReference: id(31) }, { skuReference: id(30) }] },
        { code: "NOODLE", items: [{ skuReference: id(32) }, { skuReference: id(33) }] },
      ],
    },
  ]);
  await expect(dishes.first()).toHaveText("Siu mai (TEST)");

  // WP-2423 item 8 ⑥ part 2: "List it" — no review at a single store.
  refuseListing = true;
  await listIt(page);
  await expect(
    page.getByText("This Brand has more than one store, so the Brand Owner lists menu changes", {
      exact: false,
    }),
  ).toBeVisible();
  refuseListing = false;
  // WP-2423 (v15 2026-11-05): a dish's choice group with no offered default is named, with where
  // it is fixed; nothing was listed, so the page never says prices may be showing.
  oneStoreRefusal = {
    error: "ReviewBlocked",
    part: "Menu",
    problem: choiceGroupProblem("Soy milk (TEST)"),
  };
  await listIt(page);
  await expect(
    page.getByText(
      "Soy milk (TEST): Serve (TEST) has no choice guests start with that is still offered. Under Option sets, open Serve (TEST) and offer that choice again, or let another choice be the default. Then list the menu again. Nothing was listed.",
    ),
  ).toBeVisible();
  await expect(page.getByText("Listing stopped part-way", { exact: false })).toHaveCount(0);
  await expect(page.getByText("Each section needs a distinct name", { exact: false })).toHaveCount(
    0,
  );
  await expectNoInternalText(page);
  // WP-2423 (v15 2026-11-05): a stop while carrying "no change" choices to a group's new
  // quantities comes before anything is listed: it says so, and the same listing goes again.
  oneStoreRefusal = { error: "ChoiceRecipesStopped", part: "OneStoreDish" };
  await listIt(page);
  await expect(
    page.getByText(
      "Listing stopped before anything was listed: some choices were set to make no change at their new quantities, the rest not yet. Guests see nothing new. List it again to finish.",
    ),
  ).toBeVisible();
  await expect(page.getByText("New prices may already be showing", { exact: false })).toHaveCount(
    0,
  );
  // WP-2423 item 10: a stop on the server may be after the prices went live, so it does not say
  // guests see nothing new; listing again carries on as the same listing.
  listingStops = true;
  await listIt(page);
  await expect(
    page.getByText(
      "Listing stopped part-way. New prices may already be showing to guests; the menu is not updated yet. List it again to finish.",
    ),
  ).toBeVisible();
  const stopped = menuCommands.at(-1);
  listingStops = false;
  await listIt(page);
  await expect.poll(() => menuCommands.at(-1)).not.toBe(stopped);
  expect(menuCommands.at(-1)?.operationReference).toBe(stopped?.operationReference);
  await expect(page.getByText("Listed. Guests see the menu as it is now.")).toBeVisible();
  await expect(page.getByRole("button", { name: "List it" })).toHaveCount(0);
  // Still listed after a reload: no "List it", no "saved changes not listed".
  await page.reload();
  await expect(page.locator(".one-menu__dish").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "List it" })).toHaveCount(0);
  await expect(
    page.getByText("There are saved changes not listed yet.", { exact: false }),
  ).toHaveCount(0);
  const listings = menuCommands.filter((command) => command.action === "List");
  expect(listings).toHaveLength(5);
  // WP-2423 M71: with the menu's price draft as the review showed it (none here).
  expect(Object.keys(listings[2] ?? {}).sort()).toEqual([
    "action",
    "confirmedPriceBook",
    "menuReference",
    "operationReference",
  ]);
  expect(listings[2]).toMatchObject({ confirmedPriceBook: null });
  // A refused listing is finished; the next press is a new listing, and a stopped one goes on.
  expect(listings[0]?.operationReference).not.toBe(listings[1]?.operationReference);
  expect(listings[1]?.operationReference).not.toBe(listings[2]?.operationReference);
  expect(listings[3]?.operationReference).toBe(listings[2]?.operationReference);
  expect(listings[4]?.operationReference).toBe(listings[2]?.operationReference);
});

test("@production one dish edited on the one-page menu: names, price, choices, allergens; new dish and section; List it", async ({
  page,
}) => {
  // The menu has not been listed yet (state left by the test before is reset).
  released = null;
  refuseListing = false;
  await session(page);
  const peanut = id(60),
    sesame = id(61),
    wheat = id(62),
    spice = id(70),
    mild = id(71),
    hot = id(72),
    tax = id(75);
  const declared = new Map<string, { allergenReference: string; classification: string }[]>([
    [id(30), [{ allergenReference: wheat, classification: "Contains" }]],
  ]);
  const pending = new Map<string, string>();
  let keepsStock = false;
  // WP-2423 item 8 ⑦: a new tea dish saved as a charge with no stock ingredients joins the menu.
  let teaSaved = false;
  const order = [
    [30, 31],
    [32, 33],
  ];
  let extraSections: { code: string; name: string; nameZh: string }[] = [];
  const dishCommands: Record<string, unknown>[] = [];
  const menuCommands: Record<string, unknown>[] = [];
  const view = () => {
    const base = builder(3, order);
    return {
      ...base,
      menu: {
        ...base.menu,
        sections: [
          ...base.menu.sections.map((section, index) =>
            index === 0 && teaSaved
              ? {
                  ...section,
                  items: [
                    ...section.items,
                    { placementReference: id(234), skuReference: id(34), featured: false },
                  ],
                }
              : section,
          ),
          ...extraSections.map((x, n) => ({
            sectionReference: id(12 + n),
            code: x.code,
            name: x.name,
            nameZh: x.nameZh,
            items: [],
          })),
        ],
      },
      allergenRegistry: true,
      allergenChoices: [
        { allergenReference: peanut, name: "Peanuts", nameZh: "花生" },
        { allergenReference: sesame, name: "Sesame", nameZh: "芝麻" },
        { allergenReference: wheat, name: "Wheat", nameZh: "小麦" },
      ],
      keepsStock,
      sellables: [
        ...base.sellables,
        ...(teaSaved ? [sellable(34, "Tea charge (TEST)", "茶位", "150")] : []),
      ].map((s) => ({
        ...s,
        productReference: id(Number.parseInt(s.skuReference.slice(-12), 16) + 100),
        pendingPriceMinor: pending.get(s.skuReference) ?? null,
        // TEST-ONLY: the mock's listing accepts these dishes (WP-2423 M69's review only waits for
        // dishes the server reports unanswered).
        allergensAnswered: true,
        allergens:
          s.skuReference === id(34)
            ? { source: "StaffDeclared", declared: [], noIngredients: true }
            : s.skuReference === id(33)
              ? { source: "Recipe", declared: [] }
              : declared.has(s.skuReference)
                ? { source: "StaffDeclared", declared: declared.get(s.skuReference) }
                : { source: "None", declared: [] },
      })),
    };
  };
  await page.route("**/merchant/commerce/menus/query", (route) => {
    const body = route.request().postDataJSON() as { menuReference: string | null };
    if (body.menuReference !== null) return route.fulfill({ headers, json: view() });
    return route.fulfill({
      headers,
      json: {
        screenId: "CAT-MENU-LIST",
        sourceAsOf: at,
        viewer: id(50),
        permissions: view().permissions,
        menus: [
          {
            menuReference: MENU,
            internalCode: "MAIN",
            aggregateVersion: 3,
            currentVersionReference: id(2),
            localizedNames: { "en-CA": "TEST menu" },
            placements: 4,
            publication: null,
            latestRelease: null,
          },
        ],
      },
    });
  });
  await page.route("**/merchant/commerce/menus/command", (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    menuCommands.push(body);
    const sections = body.sections as { code: string; name: string; nameZh: string }[];
    extraSections = sections.filter((x) => !["DIM", "NOODLE"].includes(x.code));
    return route.fulfill({ headers, json: { ok: true } });
  });
  const groups = [
    {
      optionSetReference: spice,
      name: "Spice level",
      archived: false,
      displayStyle: "SingleChoice",
      minimum: 1,
      maximum: 1,
      perOptionMaximum: 1,
      options: [
        { optionReference: mild, name: "Mild", offered: true },
        { optionReference: hot, name: "Hot", offered: true },
      ],
    },
  ];
  const taxClasses = [
    {
      taxClassificationReference: tax,
      rules: [
        {
          orderType: "DineIn",
          taxComponentCode: "TEST_TAX",
          treatment: "Taxable",
          rate: "0.13",
          priceInclusion: "Exclusive",
        },
      ],
    },
  ];
  // WP-2423 item 8 ⑦: the Kitchen's "not prepared by the kitchen" mark of the dish.
  const marks: Record<string, unknown>[] = [];
  let marked = { notPrepared: false, version: 0 };
  await page.route("**/merchant/commerce/kitchen-not-prepared/command", (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    marks.push(body);
    if (body.action === "Change") marked = { notPrepared: body.notPrepared === true, version: 1 };
    const products =
      body.action === "Read"
        ? (body.productReferences as string[])
        : [body.productReference as string];
    return route.fulfill({
      headers,
      json: { products: products.map((productReference) => ({ productReference, ...marked })) },
    });
  });
  // WP-2423 item 8 ⑧: the Store's kitchen sections and the dish's section.
  const sectionCommands: Record<string, unknown>[] = [];
  let dishSection = { sectionReference: null as string | null, version: 0 };
  await page.route("**/merchant/commerce/kitchen-sections/command", (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    sectionCommands.push(body);
    if (body.action === "ChangeDish")
      dishSection = { sectionReference: body.sectionReference as string | null, version: 1 };
    const products =
      body.action === "Read"
        ? (body.productReferences as string[])
        : [body.productReference as string];
    return route.fulfill({
      headers,
      json: {
        version: 1,
        sections: [
          { sectionReference: id(140), name: "炒锅" },
          { sectionReference: id(141), name: "蒸柜" },
        ],
        products: products.map((productReference) => ({ productReference, ...dishSection })),
      },
    });
  });
  await page.route("**/merchant/commerce/products/query", (route) => {
    const body = route.request().postDataJSON() as { productReference: string | null };
    const base = {
      sourceAsOf: at,
      locale: "en-CA",
      permissions: {},
      productTypes: [],
      sellingUnits: [],
      taxClasses,
      optionSetChoices: groups,
    };
    if (body.productReference === null)
      return route.fulfill({
        headers,
        json: { screenId: "CAT-PRODUCT-LIST", ...base, products: [] },
      });
    const sku = Number.parseInt(body.productReference.slice(-12), 16) - 100;
    const row = view().sellables.find((x) => x.skuReference === id(sku));
    return route.fulfill({
      headers,
      json: {
        screenId: "CAT-PRODUCT-DETAIL",
        ...base,
        product: {
          productReference: body.productReference,
          name: row?.productName,
          nameZh: row?.productNameZh,
          taxClassificationReference: tax,
          sizes: [
            { skuReference: id(sku), skuCode: "SKU_" + sku, name: row?.productName, nameZh: "" },
          ],
          optionSets: [],
          presentation: { description: "Steamed (TEST)", descriptionZh: "", photo: null },
        },
      },
    });
  });
  await page.route("**/merchant/commerce/option-prices/query", (route) =>
    route.fulfill({ headers, json: { screenId: "PRICE-OPTION-LIST", products: [] } }),
  );
  // A simple choice group made from the dish editor (saved directly, as the choice groups page).
  const groupCommands: Record<string, unknown>[] = [];
  await page.route("**/merchant/commerce/option-sets/command", (route) => {
    const body = route.request().postDataJSON() as {
      name: string;
      options: { name: string }[];
    } & Record<string, unknown>;
    groupCommands.push(body);
    const optionSetReference = id(80 + groupCommands.length);
    groups.push({
      optionSetReference,
      name: body.name,
      archived: false,
      displayStyle: "SingleChoice",
      minimum: 0,
      maximum: 1,
      perOptionMaximum: 1,
      options: body.options.map((o, n) => ({
        optionReference: id(90 + n),
        name: o.name,
        offered: true,
      })),
    });
    return route.fulfill({
      headers,
      json: { status: "Applied", optionSet: { optionSetReference } },
    });
  });
  await page.route("**/merchant/commerce/one-store-dishes/command", (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    dishCommands.push(body);
    if (dishSaveStops) {
      dishSaveStops = false;
      return route.fulfill({ status: 503, headers, json: { error: "retry_later" } });
    }
    if (oneStoreRefusal !== null) {
      const json = oneStoreRefusal;
      oneStoreRefusal = null;
      return route.fulfill({ status: 409, headers, json });
    }
    if (body.action === "SaveDish" && body.allergens === "NoIngredients") teaSaved = true;
    if (body.action === "SaveDish" && body.productReference !== null) {
      const sku = id(Number.parseInt(String(body.productReference).slice(-12), 16) - 100);
      pending.set(sku, String(body.priceMinor));
      if (body.allergens !== null)
        // As the server records it: the No answers are never stored (WP-2423 M76).
        declared.set(
          sku,
          (body.allergens as { allergenReference: string; classification: string }[]).filter(
            (a) => a.classification !== "None",
          ),
        );
    }
    return route.fulfill({
      headers,
      json: { status: body.action === "ListAll" ? "Listed" : "Saved" },
    });
  });
  await page.route("**/merchant/commerce/availability/query", (route) =>
    route.fulfill({
      headers,
      json: {
        screenId: "CAT-AVAILABILITY",
        sourceAsOf: at,
        viewer: id(50),
        timeZone: scope.timeZone,
        permissions: { mayOffer: true, mayMarkSoldOut: true, mayMarkUntilBack: true },
        items: [30, 31, 32, 33].map((n) => ({
          skuReference: id(n),
          skuCode: "SKU_" + n,
          productName: "x",
          sizeName: "x",
          status: "Available",
          soldOutUntil: null,
        })),
      },
    }),
  );

  await page.goto("/app/commerce/menus");
  const row = (name: string) => page.locator(".one-menu__dish").filter({ hasText: name });
  await expect(row("Har gow")).toContainText("Contains Wheat");
  await expect(row("Siu mai")).toContainText("Allergens not declared");
  await expect(row("Beef chow fun")).toContainText("Allergens from its recipe");
  await page
    .getByRole("group", { name: "Show only" })
    .getByRole("button", { name: "Allergens not declared" })
    .click();
  await expect(page.locator(".one-menu__dish .one-menu__name")).toHaveText([
    "Siu mai (TEST)",
    "Dan dan noodles (TEST)",
  ]);
  await page
    .getByRole("group", { name: "Show only" })
    .getByRole("button", { name: "Allergens not declared" })
    .click();

  // Siu mai: Chinese description, a new price, the spice group (hot +0.50) and its allergens.
  await page.getByRole("button", { name: "Edit Siu mai (TEST) 烧卖" }).click();
  const editor = page.getByRole("form", { name: "Siu mai (TEST) 烧卖" });
  await expect(editor.getByLabel("English name")).toHaveValue("Siu mai (TEST)");
  await expect(editor.getByLabel("English description")).toHaveValue("Steamed (TEST)");
  await editor.getByLabel("Chinese description").fill("蒸（测试）");
  await editor.getByLabel("Price ($)").fill("7.50");
  await editor.getByRole("checkbox", { name: "Spice level" }).check();
  await editor.getByLabel("Extra ($) for Hot").fill("0.50");
  await expect(editor.getByText("Allergens declared by staff")).toBeVisible();
  // WP-2423 (M76): every allergen starts unanswered; the tick waits until each one is answered.
  await expect(
    editor.getByRole("radiogroup", { name: "Wheat" }).getByLabel("No"),
  ).not.toBeChecked();
  await editor.getByRole("radiogroup", { name: "Peanuts" }).getByLabel("Contains").check();
  await editor.getByRole("radiogroup", { name: "Sesame" }).getByLabel("May contain").check();
  await expect(
    editor.getByRole("checkbox", { name: "I checked every allergen of this dish." }),
  ).toBeDisabled();
  await expect(editor.getByText("1 allergen is not answered yet.", { exact: false })).toBeVisible();
  await expect(editor.getByRole("button", { name: "Save dish" })).toBeDisabled();
  await editor.getByRole("radiogroup", { name: "Wheat" }).getByLabel("No").check();
  await expect(
    editor.getByRole("checkbox", { name: "I checked every allergen of this dish." }),
  ).toBeChecked();
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.screenshot({ path: `test-results/dish-editor-${width}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  const axe = await new AxeBuilder({ page }).include(".one-menu").analyze();
  expect(axe.violations).toEqual([]);
  await expectNoInternalText(page);
  // Not prepared by the kitchen: said in the owner's words, saved on its own.
  await expect(editor).toContainText(
    "This dish does not appear on the kitchen board; it counts as served once ordered and never holds up checkout.",
  );
  const kitchenMark = editor.getByRole("checkbox", { name: /Not prepared by the kitchen/u });
  await expect(kitchenMark).not.toBeChecked();
  // Shown as marked once the Kitchen recorded it.
  await kitchenMark.click();
  await expect(kitchenMark).toBeChecked();
  expect(marks.at(-1)).toMatchObject({
    action: "Change",
    productReference: id(131),
    expectedVersion: 0,
    notPrepared: true,
  });
  // WP-2423 item 8 ⑧: its kitchen section, saved on its own (the Kitchen's record).
  const kitchenSection = editor.getByRole("combobox", { name: "Kitchen section" });
  await expect(kitchenSection).toHaveValue("");
  await kitchenSection.selectOption({ label: "蒸柜" });
  await expect(kitchenSection).toHaveValue(id(141));
  expect(sectionCommands.at(-1)).toMatchObject({
    action: "ChangeDish",
    productReference: id(131),
    expectedVersion: 0,
    sectionReference: id(141),
  });
  // b7 (M166): its choices never said whether they add allergens; staff are told, not left guessing.
  await expect(editor.getByRole("note").filter({ hasText: "Not answered yet" })).toContainText(
    "Not answered yet whether these choices add allergens:",
  );
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await editor.getByRole("note").filter({ hasText: "Not answered yet" }).scrollIntoViewIfNeeded();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.screenshot({ path: `test-results/one-store-choices-unanswered-${width}.png` });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await editor.getByRole("button", { name: "Save dish" }).click();
  await expect(
    page.getByText("Siu mai (TEST) saved. Guests see it when the menu is listed."),
  ).toBeVisible();
  await expect(row("Siu mai")).toContainText("→ $7.50 when listed");
  await expect(row("Siu mai")).toContainText("Contains Peanuts · May contain Sesame");
  expect(dishCommands[0]).toMatchObject({
    action: "SaveDish",
    menuReference: MENU,
    productReference: id(131),
    sectionCode: "DIM",
    name: "Siu mai (TEST)",
    nameZh: "烧卖",
    description: "Steamed (TEST)",
    descriptionZh: "蒸（测试）",
    taxClassificationReference: tax,
    priceMinor: "750",
    choiceGroups: [
      {
        optionSetReference: spice,
        options: [
          { optionReference: mild, amountMinor: "0" },
          { optionReference: hot, amountMinor: "50" },
        ],
      },
    ],
    allergens: [
      { allergenReference: peanut, classification: "Contains" },
      { allergenReference: sesame, classification: "CrossContactPossible" },
      { allergenReference: wheat, classification: "None" },
    ],
  });

  // v15 2026-10-30: Siu mai again, only its kitchen section changed (saved on its own; guests never
  // see it): "Save dish" records nothing, so the menu has no change to list.
  await page.getByRole("button", { name: "Edit Siu mai (TEST) 烧卖" }).click();
  const again = page.getByRole("form", { name: "Siu mai (TEST) 烧卖" });
  await expect(again.getByLabel("English name")).toHaveValue("Siu mai (TEST)");
  const savedDishes = dishCommands.length;
  // b76 (polish 72): only section changes are counted. Opening the form reads the dish's section
  // (a "Read" command); on a slow runner that read could arrive after the count was taken and was
  // counted as a second save. The select is enabled once that read has answered.
  const sectionSaves = () => sectionCommands.filter((command) => command.action === "ChangeDish");
  const againSection = again.getByRole("combobox", { name: "Kitchen section" });
  await expect(againSection).toBeEnabled();
  const sectionChanges = sectionSaves().length;
  await againSection.selectOption({ label: "炒锅" });
  await expect.poll(() => sectionSaves().length).toBe(sectionChanges + 1);
  expect(sectionSaves().at(-1)).toMatchObject({
    productReference: id(131),
    sectionReference: id(140),
  });
  await again.getByRole("button", { name: "Save dish" }).click();
  await expect(
    page.getByText("Nothing in Siu mai (TEST) changed; there is nothing new to list."),
  ).toBeVisible();
  expect(dishCommands).toHaveLength(savedDishes);

  // A dish with a real recipe takes its allergens from it; nothing is declared over it.
  await page.getByRole("button", { name: "Edit Beef chow fun (TEST) 干炒牛河" }).click();
  await expect(
    page.getByText("This dish has a recipe, so its allergens come from the recipe's ingredients."),
  ).toBeVisible();
  // A new section, then a new dish in it.
  await page.getByRole("button", { name: "New section" }).click();
  const sectionForm = page.getByRole("form", { name: "New section" });
  await sectionForm.getByLabel("English name").fill("Soups (TEST)");
  await sectionForm.getByLabel("Chinese name").fill("汤");
  await sectionForm.getByRole("button", { name: "Add section" }).click();
  await expect(page.getByText("Section added.", { exact: false })).toBeVisible();
  expect(menuCommands.at(-1)).toMatchObject({
    action: "SaveDraft",
    sections: [
      { code: "DIM" },
      { code: "NOODLE" },
      { sectionReference: null, code: "SOUPS-TEST", name: "Soups (TEST)", nameZh: "汤", items: [] },
    ],
  });
  await page.getByRole("button", { name: "New dish" }).click();
  const fresh = page.getByRole("form", { name: "New dish" });
  await fresh.getByLabel("English name").fill("Hot and sour soup (TEST)");
  await fresh.getByLabel("Chinese name").fill("酸辣汤");
  await fresh.getByLabel("Price ($)").fill("6.50");
  await fresh.getByRole("combobox", { name: "Section", exact: true }).selectOption("SOUPS-TEST");
  await fresh.getByRole("radiogroup", { name: "Wheat" }).getByLabel("Contains").check();
  await fresh.getByRole("radiogroup", { name: "Peanuts" }).getByLabel("No").check();
  await fresh.getByRole("radiogroup", { name: "Sesame" }).getByLabel("No").check();
  // WP-2423 (v15 2026-11-05): a choice group the save cannot keep is named with where it is
  // fixed, never the menu's section rule.
  oneStoreRefusal = {
    error: "ChoiceGroup",
    part: "Product",
    problem: choiceGroupProblem("Hot and sour soup (TEST)"),
  };
  await fresh.getByRole("button", { name: "Save dish" }).click();
  await expect(fresh.getByRole("alert")).toContainText(
    "Hot and sour soup (TEST): Serve (TEST) has no choice guests start with that is still offered. Under Option sets, open Serve (TEST) and offer that choice again, or let another choice be the default. Then save the dish.",
  );
  await expect(fresh.getByText("Each section needs a distinct name", { exact: false })).toHaveCount(
    0,
  );
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await fresh.getByRole("alert").scrollIntoViewIfNeeded();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.screenshot({ path: `test-results/one-store-choice-group-${width}.png` });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  // WP-2423 item 10: the server fails on a new dish: nothing is claimed about what was saved, the
  // form stays, and saving again is the same operation, so it can't make a second dish.
  dishSaveStops = true;
  await fresh.getByRole("button", { name: "Save dish" }).click();
  await expect(
    fresh.getByText("Something went wrong on our side.", { exact: false }),
  ).toBeVisible();
  const stoppedSave = dishCommands.at(-1);
  // Different content can't go under that operation.
  await fresh.getByLabel("Price ($)").fill("6.75");
  await fresh.getByRole("button", { name: "Save dish" }).click();
  await expect(
    fresh.getByText("This form changed after saving stopped.", { exact: false }),
  ).toBeVisible();
  expect(dishCommands.at(-1)).toBe(stoppedSave);
  await fresh.getByLabel("Price ($)").fill("6.50");
  await fresh.getByRole("button", { name: "Save dish" }).click();
  await expect(page.getByText("Hot and sour soup (TEST) saved.", { exact: false })).toBeVisible();
  expect(dishCommands.at(-1)?.operationReference).toBe(stoppedSave?.operationReference);
  expect(dishCommands.at(-1)).toMatchObject({
    action: "SaveDish",
    productReference: null,
    sectionCode: "SOUPS-TEST",
    name: "Hot and sour soup (TEST)",
    nameZh: "酸辣汤",
    priceMinor: "650",
    choiceGroups: [],
    allergens: [
      { allergenReference: peanut, classification: "None" },
      { allergenReference: sesame, classification: "None" },
      { allergenReference: wheat, classification: "Contains" },
    ],
  });

  // WP-2423 item 8 ⑦ (v15 2026-10-29): the per-head tea, a new dish declared in the editor as a
  // charge with no stock ingredients (no allergens asked), so the listing accepts it.
  await page.getByRole("button", { name: "New dish" }).click();
  const tea = page.getByRole("form", { name: "New dish" });
  await tea.getByLabel("English name").fill("Tea charge (TEST)");
  await tea.getByLabel("Chinese name").fill("茶位");
  await tea.getByLabel("Price ($)").fill("1.50");
  const kind = tea.getByRole("radiogroup", { name: "What" });
  await expect(kind.getByLabel("A dish: declare its allergens")).toBeChecked();
  await kind
    .getByLabel(
      "A fee, not food (tea, corkage, sauce bar): no allergens, never goes to the kitchen",
    )
    .check();
  // WP-2423 item 8a: nothing more to mark; the tick shows it does not go to the kitchen.
  await expect(tea.getByText("A charge does not go to the kitchen.")).toBeVisible();
  await expect(tea.getByRole("checkbox", { name: /Not prepared by the kitchen/u })).toBeChecked();
  await expect(tea.getByRole("radiogroup", { name: "Wheat" })).toHaveCount(0);
  await expect(
    tea.getByText("Declared a charge that uses no stock ingredients (such as tea)", {
      exact: false,
    }),
  ).toBeVisible();
  await tea.getByRole("button", { name: "Save dish" }).click();
  await expect(page.getByText("Tea charge (TEST) saved.", { exact: false })).toBeVisible();
  expect(dishCommands.at(-1)).toMatchObject({
    action: "SaveDish",
    productReference: null,
    name: "Tea charge (TEST)",
    nameZh: "茶位",
    priceMinor: "150",
    allergens: "NoIngredients",
  });
  // Its row says so; its editor shows the declaration, with no way to switch it.
  const teaRow = page.getByRole("listitem").filter({ hasText: "Tea charge (TEST)" }).last();
  await expect(teaRow).toContainText("A charge, no stock ingredients");
  await page.getByRole("button", { name: "Edit Tea charge (TEST) 茶位" }).click();
  const declaredTea = page.getByRole("form", { name: "Tea charge (TEST)" });
  await expect(declaredTea.getByRole("radiogroup", { name: "What" })).toHaveCount(0);
  await expect(
    declaredTea.getByText("Declared a charge that uses no stock ingredients (such as tea)", {
      exact: false,
    }),
  ).toBeVisible();
  await declaredTea.getByRole("button", { name: "Close" }).last().click();

  // List it: the price book, choice prices and menu together.
  await listIt(page);
  await expect(page.getByText("Listed. Guests see the menu as it is now.")).toBeVisible();
  expect(dishCommands.at(-1)).toMatchObject({ action: "ListAll", menuReference: MENU });

  // 加饭 made from the editor: at most one, optional; it is chosen for the dish at once.
  await page.getByRole("button", { name: "Edit Dan dan noodles (TEST)" }).click();
  const noodles = page.getByRole("form", { name: "Dan dan noodles (TEST)" });
  await noodles.getByRole("button", { name: "New choice group" }).click();
  const made = noodles.getByRole("group", { name: "New choice group" });
  await made.getByLabel("Group name (English)").fill("Add rice (TEST)");
  await made.getByLabel("Group name (Chinese)").fill("加饭");
  await made.getByLabel("Required; the first choice is the default").uncheck();
  await made.getByLabel("Choice 1 (English)").fill("Steamed rice");
  await made.getByLabel("Choice 1 (Chinese)").fill("加一碗白饭");
  await made.getByLabel("Choice 2 (English)").fill("Egg fried rice");
  await made.getByLabel("Choice 2 (Chinese)").fill("加一份蛋炒饭");
  await made.getByRole("button", { name: "Make the group" }).click();
  await expect(noodles.getByRole("checkbox", { name: "Add rice (TEST)" })).toBeChecked();
  await noodles.getByLabel("Extra ($) for Steamed rice").fill("2.50");
  expect(groupCommands[0]).toMatchObject({
    action: "Create",
    name: "Add rice (TEST)",
    nameZh: "加饭",
    kind: "One",
    minimum: 0,
    maximum: 1,
    options: [
      { name: "Steamed rice", nameZh: "加一碗白饭", defaultChoice: false },
      { name: "Egg fried rice", nameZh: "加一份蛋炒饭", defaultChoice: false },
    ],
  });
  const axeGroups = await new AxeBuilder({ page }).include(".one-menu").analyze();
  expect(axeGroups.violations).toEqual([]);
  await noodles.getByRole("button", { name: "Close" }).last().click();

  // Once the store keeps stock, staff are asked to replace declared allergens with a recipe.
  keepsStock = true;
  await page.reload();
  await page.getByRole("button", { name: "Edit Har gow (TEST) 虾饺" }).click();
  await expect(
    page.getByText("This store keeps stock and recipes. Replace these declared allergens", {
      exact: false,
    }),
  ).toBeVisible();
});

test("@production a dish with sizes is one row: its sizes inside, hidden together, sold out per size", async ({
  page,
}) => {
  released = null;
  refuseListing = false;
  await session(page);
  const status = new Map<string, string>();
  const stockCommands: Record<string, unknown>[] = [];
  const menuCommands: Record<string, unknown>[] = [];
  let order = [[40, 41, 30, 42], [32]];
  const latte = (n: number, size: string, price: string) => ({
    ...sellable(n, "Latte (TEST)", "拿铁", price),
    sizeName: size,
    productReference: id(70),
  });
  const view = () => {
    const base = builder(3, order);
    return {
      ...base,
      sellables: [
        { ...sellable(30, "Har gow (TEST)", "虾饺", "788"), productReference: id(71) },
        { ...sellable(32, "Dan dan noodles (TEST)", "担担面", "1288"), productReference: id(72) },
        latte(40, "Small", "450"),
        latte(41, "Regular", "495"),
        latte(42, "Large", "550"),
      ],
    };
  };
  await page.route("**/merchant/commerce/menus/query", (route) => {
    const body = route.request().postDataJSON() as { menuReference: string | null };
    if (body.menuReference !== null) return route.fulfill({ headers, json: view() });
    return route.fulfill({
      headers,
      json: {
        screenId: "CAT-MENU-LIST",
        sourceAsOf: at,
        viewer: id(50),
        permissions: view().permissions,
        menus: [
          {
            menuReference: MENU,
            internalCode: "MAIN",
            aggregateVersion: 3,
            currentVersionReference: id(2),
            localizedNames: { "en-CA": "TEST menu" },
            placements: 5,
            publication: null,
            latestRelease: null,
          },
        ],
      },
    });
  });
  await page.route("**/merchant/commerce/menus/command", (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    menuCommands.push(body);
    const sections = body.sections as { items: { skuReference: string }[] }[] | undefined;
    if (sections)
      order = sections.map((section) =>
        section.items.map((item) => Number.parseInt(item.skuReference.slice(-12), 16)),
      );
    return route.fulfill({ headers, json: { ok: true } });
  });
  await page.route("**/merchant/commerce/availability/query", (route) =>
    route.fulfill({
      headers,
      json: {
        screenId: "CAT-AVAILABILITY",
        sourceAsOf: at,
        viewer: id(50),
        timeZone: scope.timeZone,
        permissions: { mayOffer: true, mayMarkSoldOut: true, mayMarkUntilBack: true },
        items: [30, 32, 40, 41, 42].map((n) => ({
          skuReference: id(n),
          skuCode: "SKU_" + n,
          productName: "x",
          sizeName: "x",
          status: status.get(id(n)) ?? "Available",
          soldOutUntil: status.get(id(n)) === "SoldOut" ? "2026-10-29T08:00:00.000Z" : null,
        })),
      },
    }),
  );
  await page.route("**/merchant/commerce/availability/command", (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    stockCommands.push(body);
    status.set(
      String(body.skuReference),
      body.action === "SoldOut"
        ? "SoldOut"
        : body.action === "StopOffering"
          ? "NotOffered"
          : "Available",
    );
    return route.fulfill({ headers, json: { ok: true } });
  });

  await page.goto("/app/commerce/menus");
  const dishes = page.locator(".one-menu__dish .one-menu__name");
  // Latte once, with its three sizes and prices inside; the other dishes as before.
  await expect(dishes).toHaveText(["Latte (TEST)", "Har gow (TEST)", "Dan dan noodles (TEST)"]);
  const latteRow = page.locator(".one-menu__dish").filter({ hasText: "Latte" });
  await expect(
    latteRow.getByRole("list", { name: "Sizes of Latte (TEST)" }).getByRole("listitem"),
  ).toHaveText([/Small\s*\$4\.50/u, /Regular\s*\$4\.95/u, /Large\s*\$5\.50/u]);
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.screenshot({ path: `test-results/dish-sizes-${width}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  const axe = await new AxeBuilder({ page }).include(".one-menu").analyze();
  expect(axe.violations).toEqual([]);

  // Sold out per size, inside the row.
  await latteRow.getByRole("button", { name: "Sold out today: Latte (TEST) — Large" }).click();
  await expect(latteRow.getByRole("listitem").filter({ hasText: "Large" })).toContainText(
    "Sold out today",
  );
  expect(stockCommands.at(-1)).toMatchObject({ action: "SoldOut", skuReference: id(42) });
  // Hide acts on the whole dish: every size.
  await latteRow.getByRole("button", { name: "Hide" }).click();
  await expect(latteRow.getByRole("button", { name: "Show to guests" })).toBeVisible();
  expect(stockCommands.slice(-3).map((c) => [c.action, c.skuReference])).toEqual([
    ["StopOffering", id(40)],
    ["StopOffering", id(41)],
    ["StopOffering", id(42)],
  ]);

  // Moving the dish moves its sizes together; the draft keeps them in their order.
  await page.getByRole("button", { name: "Move Latte (TEST) down" }).click();
  await expect(dishes).toHaveText(["Har gow (TEST)", "Latte (TEST)", "Dan dan noodles (TEST)"]);
  await page.getByRole("button", { name: "Save order" }).click();
  await expect(page.getByText("New order saved.", { exact: false })).toBeVisible();
  expect(menuCommands.at(-1)).toMatchObject({
    action: "SaveDraft",
    sections: [
      {
        code: "DIM",
        items: [
          { skuReference: id(30) },
          { skuReference: id(40) },
          { skuReference: id(41) },
          { skuReference: id(42) },
        ],
      },
      { code: "NOODLE", items: [{ skuReference: id(32) }] },
    ],
  });
});

test("@production a listing in progress shows as such, also after a reload, until it is live", async ({
  page,
}) => {
  released = null;
  refuseListing = false;
  let underway = false;
  await session(page);
  await page.route("**/merchant/commerce/menus/query", (route) => {
    const body = route.request().postDataJSON() as { menuReference: string | null };
    const view = {
      ...builder(3, [
        [30, 31],
        [32, 33],
      ]),
      ...(underway && released === null ? { listingStep: "Approve" } : {}),
    };
    if (body.menuReference !== null) return route.fulfill({ headers, json: view });
    return route.fulfill({
      headers,
      json: {
        screenId: "CAT-MENU-LIST",
        sourceAsOf: at,
        viewer: id(50),
        permissions: view.permissions,
        menus: [
          {
            menuReference: MENU,
            internalCode: "MAIN",
            aggregateVersion: 3,
            currentVersionReference: id(2),
            localizedNames: { "en-CA": "TEST menu" },
            placements: 4,
            publication: null,
            latestRelease: null,
          },
        ],
      },
    });
  });
  const listings: Record<string, unknown>[] = [];
  // The listing takes 5 s on the server; it finishes even if the page that asked is reloaded.
  await page.route("**/merchant/commerce/one-store-dishes/command", async (route) => {
    listings.push(route.request().postDataJSON() as Record<string, unknown>);
    await new Promise((resolve) => setTimeout(resolve, 5000));
    released = id(8);
    await route
      .fulfill({ headers, json: { status: "Listed", menuReference: MENU } })
      .catch(() => undefined);
  });
  await page.route("**/merchant/commerce/availability/query", (route) =>
    route.fulfill({
      headers,
      json: {
        screenId: "CAT-AVAILABILITY",
        sourceAsOf: at,
        viewer: id(50),
        timeZone: scope.timeZone,
        permissions: { mayOffer: true, mayMarkSoldOut: true, mayMarkUntilBack: true },
        items: [30, 31, 32, 33].map((n) => ({
          skuReference: id(n),
          skuCode: "SKU_" + n,
          productName: "x",
          sizeName: "x",
          status: "Available",
          soldOutUntil: null,
        })),
      },
    }),
  );

  const stockCommands: Record<string, unknown>[] = [];
  await page.route("**/merchant/commerce/availability/command", (route) => {
    stockCommands.push(route.request().postDataJSON() as Record<string, unknown>);
    return route.fulfill({ headers, json: { status: "Applied" } });
  });

  await page.goto("/app/commerce/menus");
  await listIt(page);
  await expect(
    page.getByText(
      "Listing… New prices go live first, then the menu. This usually takes under a minute",
      { exact: false },
    ),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "List it" })).toHaveCount(0);
  // WP-2423: the kitchen runs out while the menu is listing: staff mark it at once, one iPad or not.
  await page.getByRole("button", { name: "Sold out today" }).first().click();
  await expect(page.getByText("is sold out for today.", { exact: false })).toBeVisible();
  expect(stockCommands.map((command) => command.action)).toEqual(["SoldOut"]);
  await expect(
    page.getByText(
      "Listing… New prices go live first, then the menu. This usually takes under a minute",
      { exact: false },
    ),
  ).toBeVisible();
  // A reload during the listing still shows it in progress, with no second "List it".
  await page.reload();
  await expect(
    page.getByText(
      "Listing… New prices go live first, then the menu. This usually takes under a minute",
      { exact: false },
    ),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "List it" })).toHaveCount(0);
  await expect(
    page.getByText("There are saved changes not listed yet.", { exact: false }),
  ).toHaveCount(0);
  // When the server has it live, the page says nothing is waiting.
  await expect(page.getByText("Listing…", { exact: false })).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByRole("button", { name: "List it" })).toHaveCount(0);
  expect(listings).toHaveLength(1);

  // The server shows a listing part-way (in review), started elsewhere or stopped: the page
  // says so and offers to continue it, never a fresh "List it".
  released = null;
  underway = true;
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(
    page.getByText("A listing is under way or stopped part-way.", { exact: false }),
  ).toBeVisible();
  // Prices went live before the menu: the owner is told so, not that guests see the old menu.
  await expect(
    page.getByText(
      "New prices are already live; guests still see the rest of the menu as it was.",
      {
        exact: false,
      },
    ),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue listing" })).toBeVisible();
});

test("@production a combo made on the one-page menu: parts, extra price, saved, then List it", async ({
  page,
}) => {
  // WP-2423 item 8 ⑥ part 4 DEC-SINGLE-STORE-COMBO: one price, a choice in each part.
  released = null;
  refuseListing = false;
  await session(page);
  const tax = id(75),
    combo = id(34),
    bundle = id(120);
  const order = [
    [30, 31],
    [32, 33],
  ];
  const combos: Record<string, unknown>[] = [];
  const dishCommands: Record<string, unknown>[] = [];
  const view = () => {
    const base = builder(3, order);
    return {
      ...base,
      sellables: [
        ...base.sellables,
        ...(combos.length === 0 ? [] : [sellable(34, "Combo for two (TEST)", "二人套餐", null)]),
      ].map((s) => ({
        ...s,
        productReference: id(Number.parseInt(s.skuReference.slice(-12), 16) + 100),
        pendingPriceMinor: s.skuReference === combo ? "2880" : null,
        // TEST-ONLY: the mock's listing accepts these dishes (WP-2423 M69's review only waits for
        // dishes the server reports unanswered).
        allergensAnswered: true,
        allergens: { source: "None", declared: [] },
      })),
      allergenChoices: [],
      keepsStock: false,
    };
  };
  await page.route("**/merchant/commerce/menus/query", (route) => {
    const body = route.request().postDataJSON() as { menuReference: string | null };
    if (body.menuReference !== null) return route.fulfill({ headers, json: view() });
    return route.fulfill({
      headers,
      json: {
        screenId: "CAT-MENU-LIST",
        sourceAsOf: at,
        viewer: id(50),
        permissions: view().permissions,
        menus: [
          {
            menuReference: MENU,
            internalCode: "MAIN",
            aggregateVersion: 3,
            currentVersionReference: id(2),
            localizedNames: { "en-CA": "TEST menu" },
            placements: 4,
            publication: null,
            latestRelease: null,
          },
        ],
      },
    });
  });
  await page.route("**/merchant/commerce/products/query", (route) =>
    route.fulfill({
      headers,
      json: {
        screenId: "CAT-PRODUCT-LIST",
        sourceAsOf: at,
        locale: "en-CA",
        permissions: {},
        productTypes: [],
        sellingUnits: [],
        taxClasses: [
          {
            taxClassificationReference: tax,
            rules: [
              {
                orderType: "DineIn",
                taxComponentCode: "TEST_TAX",
                treatment: "Taxable",
                rate: "0.13",
                priceInclusion: "Exclusive",
              },
            ],
          },
        ],
        optionSetChoices: [],
        products: [],
      },
    }),
  );
  await page.route("**/merchant/commerce/option-prices/query", (route) =>
    route.fulfill({ headers, json: { screenId: "PRICE-OPTION-LIST", products: [] } }),
  );
  await page.route("**/merchant/commerce/one-store-combos/query", (route) =>
    route.fulfill({ headers, json: { combos } }),
  );
  await page.route("**/merchant/commerce/one-store-dishes/command", (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    dishCommands.push(body);
    if (body.action === "SaveCombo") {
      // The combo is compiled into a dish placed in its section; it waits to be listed.
      order[1] = [...(order[1] ?? []).filter((n) => n !== 34), 34];
      combos.splice(0, combos.length, {
        bundleReference: bundle,
        aggregateVersion: 1,
        name: body.name,
        nameZh: body.nameZh,
        description: "",
        descriptionZh: "",
        priceMinor: body.priceMinor,
        productReference: id(134),
        skuReference: combo,
        state: "Waiting",
        slots: (body.slots as Record<string, unknown>[]).map((slot, n) => ({
          ...slot,
          code: "SLOT-" + (n + 1),
        })),
      });
    }
    if (body.action === "ListAll") {
      released = id(8);
      for (const c of combos) c.state = "Listed";
    }
    return route.fulfill({
      headers,
      json: { status: body.action === "ListAll" ? "Listed" : "Saved" },
    });
  });
  await page.route("**/merchant/commerce/availability/query", (route) =>
    route.fulfill({
      headers,
      json: {
        screenId: "CAT-AVAILABILITY",
        sourceAsOf: at,
        viewer: id(50),
        timeZone: scope.timeZone,
        permissions: { mayOffer: true, mayMarkSoldOut: true, mayMarkUntilBack: true },
        items: [30, 31, 32, 33, 34].map((n) => ({
          skuReference: id(n),
          skuCode: "SKU_" + n,
          productName: "x",
          sizeName: "x",
          status: "Available",
          soldOutUntil: null,
        })),
      },
    }),
  );

  await page.goto("/app/commerce/menus");
  await page.getByRole("button", { name: "New combo" }).click();
  const editor = page.getByRole("form", { name: "New combo" });
  await editor.getByLabel("English name").first().fill("Combo for two (TEST)");
  await editor.getByLabel("Chinese name").first().fill("二人套餐");
  await editor.getByLabel("Combo price ($)").fill("28.80");
  await editor.getByLabel("Section").selectOption("NOODLE");
  const first = editor.getByRole("group", { name: "Part 1" });
  await first.getByLabel("English name").fill("Dim sum");
  await first.getByLabel("Chinese name").fill("点心");
  await first.getByRole("checkbox", { name: "Har gow (TEST) 虾饺" }).check();
  await first.getByRole("checkbox", { name: "Siu mai (TEST) 烧卖" }).check();
  await first.getByLabel("Extra ($) for Siu mai (TEST) 烧卖").fill("1.00");
  await editor.getByRole("button", { name: "Add part" }).click();
  const second = editor.getByRole("group", { name: "Part 2" });
  await second.getByLabel("English name").fill("Noodles");
  await second.getByLabel("Chinese name").fill("面");
  await second.getByRole("checkbox", { name: "Dan dan noodles (TEST)" }).check();
  const axe = await new AxeBuilder({ page }).include(".one-menu").analyze();
  expect(axe.violations).toEqual([]);
  await editor.getByRole("button", { name: "Save combo" }).click();
  await expect(
    page.getByText("Combo for two (TEST) saved. Guests see it when the menu is listed."),
  ).toBeVisible();
  expect(dishCommands.at(-1)).toMatchObject({
    action: "SaveCombo",
    menuReference: MENU,
    bundleReference: null,
    sectionCode: "NOODLE",
    name: "Combo for two (TEST)",
    nameZh: "二人套餐",
    taxClassificationReference: tax,
    priceMinor: "2880",
    slots: [
      {
        code: null,
        name: "Dim sum",
        nameZh: "点心",
        minimum: 1,
        maximum: 1,
        dishes: [
          { skuReference: id(30), upgradeMinor: "0" },
          { skuReference: id(31), upgradeMinor: "100" },
        ],
      },
      {
        code: null,
        name: "Noodles",
        nameZh: "面",
        minimum: 1,
        maximum: 1,
        dishes: [{ skuReference: id(32), upgradeMinor: "0" }],
      },
    ],
  });
  // The combo is a row of its section with its parts; it waits for "List it".
  const row = page.locator(".one-menu__dish").filter({ hasText: "Combo for two (TEST)" });
  await expect(row).toContainText("Combo: 点心 choose 1 · 面 choose 1 · allergens by choice");
  await expect(row).toContainText("→ $28.80 when listed");
  await expect(
    page.getByText("This menu has not been listed yet. Guests do not see it."),
  ).toBeVisible();
  await expectNoInternalText(page);
  // Owner 2026-10-29: once listed, a dish the guest app cannot read is named to staff. The guest
  // menu captured from the real projection, its combo changed into a form guests cannot read.
  const guestMenu = JSON.parse(
    readFileSync(
      new URL("../../customer-pwa/src/menu/combo-menu.captured.json", import.meta.url),
      "utf8",
    ),
  ) as { menu: { sections: { sellables: Record<string, unknown>[] }[] } };
  for (const section of guestMenu.menu.sections)
    section.sellables = section.sellables.map((item) =>
      item.name === "Combo for two (TEST)" ? { ...item, servedWith: "TEST" } : item,
    );
  const listed = () => dishCommands.some((c) => c.action === "ListAll");
  await page.route("**/merchant/counter/menu*", (route) =>
    route.fulfill({
      headers,
      status: listed() ? 200 : 503,
      json: listed()
        ? { screenId: "OPS-ORDER-ENTRY", menu: guestMenu }
        : { error: "counter_menu_unavailable" },
    }),
  );
  await expect(page.getByRole("alert")).toHaveCount(0);
  await listIt(page);
  await expect(page.getByText("Listed. Guests see the menu as it is now.")).toBeVisible();
  expect(dishCommands.at(-1)).toMatchObject({ action: "ListAll", menuReference: MENU });
  await expect(page.getByRole("alert")).toHaveText(
    "Guests can't be shown 1 dish: Combo for two (TEST). They can still order everything else. Tell BOP support so it can be fixed.",
  );

  // Editing it opens the combo, as saved.
  await page.getByRole("button", { name: "Edit Combo for two (TEST) 二人套餐" }).click();
  const again = page.getByRole("form", { name: "Combo for two (TEST) 二人套餐" });
  await expect(again.getByLabel("Combo price ($)")).toHaveValue("28.80");
  await expect(
    again
      .getByRole("group", { name: "Part 1" })
      .getByRole("checkbox", { name: "Siu mai (TEST) 烧卖" }),
  ).toBeChecked();
  await expect(
    again.getByRole("group", { name: "Part 1" }).getByLabel("Extra ($) for Siu mai (TEST) 烧卖"),
  ).toHaveValue("1.00");
  await expect(again.getByRole("checkbox", { name: "Combo for two (TEST) 二人套餐" })).toHaveCount(
    0,
  );
});

// merchant-outage-recovery M103: the network drops while listing. The List it button comes back
// at once with a plain message, and the next tap continues the same listing (never a second one).
test("@production a listing whose answer the dropped network lost continues with the same listing", async ({
  page,
  context,
}) => {
  released = null;
  refuseListing = false;
  await session(page);
  await page.route("**/merchant/commerce/menus/query", (route) => {
    const body = route.request().postDataJSON() as { menuReference: string | null };
    const view = builder(3, [
      [30, 31],
      [32, 33],
    ]);
    if (body.menuReference !== null) return route.fulfill({ headers, json: view });
    return route.fulfill({
      headers,
      json: {
        screenId: "CAT-MENU-LIST",
        sourceAsOf: at,
        viewer: id(50),
        permissions: view.permissions,
        menus: [
          {
            menuReference: MENU,
            internalCode: "MAIN",
            aggregateVersion: 3,
            currentVersionReference: id(2),
            localizedNames: { "en-CA": "TEST menu" },
            placements: 4,
            publication: null,
            latestRelease: null,
          },
        ],
      },
    });
  });
  await page.route("**/merchant/commerce/availability/query", (route) =>
    route.fulfill({
      headers,
      json: {
        screenId: "CAT-AVAILABILITY",
        sourceAsOf: at,
        viewer: id(50),
        timeZone: scope.timeZone,
        permissions: { mayOffer: true, mayMarkSoldOut: true, mayMarkUntilBack: true },
        items: [30, 31, 32, 33].map((n) => ({
          skuReference: id(n),
          skuCode: "SKU_" + n,
          productName: "x",
          sizeName: "x",
          status: "Available",
          soldOutUntil: null,
        })),
      },
    }),
  );
  const listings: Record<string, unknown>[] = [];
  let drop = true;
  await page.route("**/merchant/commerce/one-store-dishes/command", async (route) => {
    listings.push(route.request().postDataJSON() as Record<string, unknown>);
    if (drop) {
      await context.setOffline(true);
      return route.abort("internetdisconnected");
    }
    return route.fulfill({ headers, json: { status: "Listed", menuReference: MENU } });
  });
  await page.goto("/app/commerce/menus");
  // Batch 5: List it first shows what goes live; its own List it sends the listing.
  await listIt(page);
  await expect(
    page.getByText("The network dropped, so we can't tell whether the menu was listed.", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(page.getByText("Listing…", { exact: false })).toHaveCount(0);
  const list = page.getByRole("button", { name: "List it" });
  await expect(list).toBeVisible();
  // Still offline: nothing is sent.
  await list.click();
  await expect(
    page.getByText("You're offline, so the menu wasn't listed.", { exact: false }),
  ).toBeVisible();
  expect(listings).toHaveLength(1);
  drop = false;
  await context.setOffline(false);
  await list.click();
  await expect(page.getByText("Listed. Guests see the menu as it is now.")).toBeVisible();
  expect(listings).toHaveLength(2);
  expect(listings[1]?.operationReference).toBe(listings[0]?.operationReference);
});

/**
 * b7 (sold-out-allergens): switching the language reloads the page. With a new dish half typed,
 * the browser asks first; staying keeps every field, and once the dish is closed the switch goes on.
 */
test("@production switching the language with an unsaved new dish asks first and keeps the draft", async ({
  page,
}) => {
  released = null;
  refuseListing = false;
  await session(page);
  await page.route("**/merchant/commerce/menus/query", (route) => {
    const body = route.request().postDataJSON() as { menuReference: string | null };
    const view = builder(3, [
      [30, 31],
      [32, 33],
    ]);
    if (body.menuReference !== null) return route.fulfill({ headers, json: view });
    return route.fulfill({
      headers,
      json: {
        screenId: "CAT-MENU-LIST",
        sourceAsOf: at,
        viewer: id(50),
        permissions: view.permissions,
        menus: [
          {
            menuReference: MENU,
            internalCode: "MAIN",
            aggregateVersion: 3,
            currentVersionReference: id(2),
            localizedNames: { "en-CA": "TEST menu" },
            placements: 4,
            publication: null,
            latestRelease: null,
          },
        ],
      },
    });
  });
  await page.route("**/merchant/commerce/availability/query", (route) =>
    route.fulfill({
      headers,
      json: {
        screenId: "CAT-AVAILABILITY",
        sourceAsOf: at,
        viewer: id(50),
        timeZone: scope.timeZone,
        permissions: { mayOffer: true, mayMarkSoldOut: true, mayMarkUntilBack: true },
        items: [30, 31, 32, 33].map((n) => ({
          skuReference: id(n),
          skuCode: "SKU_" + n,
          productName: "x",
          sizeName: "x",
          status: "Available",
          soldOutUntil: null,
        })),
      },
    }),
  );
  // A new dish reads the Brand's tax classes and choice groups.
  await page.route("**/merchant/commerce/products/query", (route) =>
    route.fulfill({
      headers,
      json: {
        screenId: "CAT-PRODUCT-LIST",
        sourceAsOf: at,
        locale: "en-CA",
        permissions: {},
        productTypes: [],
        sellingUnits: [],
        taxClasses: [],
        optionSetChoices: [],
        products: [],
      },
    }),
  );
  await page.route("**/merchant/commerce/option-prices/query", (route) =>
    route.fulfill({ headers, json: { screenId: "PRICE-OPTION-LIST", products: [] } }),
  );
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.goto("/app/commerce/menus");
    await page.getByRole("button", { name: "New dish" }).click();
    const fresh = page.getByRole("form", { name: "New dish" });
    await fresh.getByLabel("English name").fill("Hot and sour soup (TEST)");
    await fresh.getByLabel("Price ($)").fill("6.50");
    const asked: string[] = [];
    page.once("dialog", (dialog) => {
      asked.push(dialog.type() + ": " + dialog.message());
      void dialog.dismiss();
    });
    await page.getByRole("button", { name: "切换到中文" }).first().click();
    await expect
      .poll(() => asked)
      .toEqual([
        "confirm: What you typed here is not saved yet. Switching the language reloads the page and loses it. Switch anyway?",
      ]);
    // Staff stayed: still English, nothing typed is lost.
    await expect(fresh.getByLabel("English name")).toHaveValue("Hot and sour soup (TEST)");
    await expect(fresh.getByLabel("Price ($)")).toHaveValue("6.50");
    await expect(page.getByRole("button", { name: "切换到中文" }).first()).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.screenshot({ path: `test-results/one-store-language-draft-${width}.png` });
    // Closed, nothing is left to keep: the switch would go on without asking.
    await fresh.getByRole("button", { name: "Close" }).click();
    await expect(fresh).toHaveCount(0);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  // Staff who say "switch anyway" are asked once, and the page comes back in Chinese.
  await page.getByRole("button", { name: "New dish" }).click();
  await page.getByRole("form", { name: "New dish" }).getByLabel("English name").fill("Soup (TEST)");
  const dialogs: string[] = [];
  page.on("dialog", (dialog) => {
    dialogs.push(dialog.type());
    void dialog.accept();
  });
  await page.getByRole("button", { name: "切换到中文" }).first().click();
  await expect(page.getByRole("button", { name: "Switch to English" }).first()).toBeVisible();
  expect(dialogs).toEqual(["confirm"]);
});
