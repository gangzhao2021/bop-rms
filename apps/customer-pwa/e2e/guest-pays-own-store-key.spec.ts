import { expect, test, type Page } from "@playwright/test";
import { expectNoInternalText } from "./internal-text-guard";
import { routeStorefrontReads } from "./storefront-reads";

// Batch 79 (DEC-PER-STORE-PAYMENT-KEY): two merchants on one installation, each taking payment into
// its own Stripe account. Before, the app read the payment form once, from the Store this phone
// was in when the page loaded (or the installation's first Store), and kept that merchant's key
// after the guest scanned the other merchant's code: the card form could not open there. Synthetic
// answers and a synthetic Stripe SDK on the production PWA; the server side (each Store's own key,
// nothing before a Store) is covered by the routing and restricted-role database tests.
test.beforeEach(({ context }) => routeStorefrontReads(context));
test.use({ serviceWorkers: "block" });

const id = (n: number) => `018f8a00-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
const LANE = id(0xb2);
const HARBOUR = id(0xd1);
const checkout = id(0xe11);
const intent = id(0xe12);
const order = id(0xe13);
const json = { "content-type": "application/json", "cache-control": "no-store" };
const names: Record<string, string> = { [LANE]: "Lane Tea", [HARBOUR]: "Harbour Dessert" };
/** Each merchant's own (synthetic) publishable key. */
const keys: Record<string, string> = {
  [LANE]: "pk_test_SyntheticLaneTeaOnly",
  [HARBOUR]: "pk_test_SyntheticHarbourDessertOnly",
};
const pickupCode = (store: string) =>
  "h." +
  Buffer.from(JSON.stringify({ publicStoreReference: store, publicTableReference: null })).toString(
    "base64url",
  ) +
  "." +
  Buffer.alloc(64, 7).toString("base64url");
const established = (store: string, resumed: boolean) => ({
  schemaVersion: 2,
  status: "Established",
  ...(resumed ? { resumed: true } : {}),
  brandDisplayName: names[store],
  storeDisplayName: names[store],
  publicStoreReference: store,
  publicTableReference: null,
  channel: "Pickup",
  operatingState: "Open",
  availableServiceModes: ["Pickup"],
  locale: "en-CA",
  contextExpiresAt: new Date(Date.now() + 3_600_000).toISOString(),
  csrfToken: "N".repeat(43),
});

const syntheticStripe = `window.syntheticCard = { keys: [] };
window.Stripe = function(key) { window.syntheticCard.keys.push(key); return {
  elements: function() { return {
    create: function(type, options) {
      var handlers = {}, host;
      return {
        on: function(event, callback) { handlers[event] = callback; },
        mount: function(target) {
          host = target; host.textContent = "Synthetic secure card component";
          queueMicrotask(function() { handlers.ready(); });
        },
        destroy: function() { if (host) host.textContent = ""; }
      };
    },
    submit: async function() { return {}; }
  }; },
  confirmPayment: async function() { return { paymentIntent: { status: "succeeded" } }; }
}; };`;

/**
 * An installation of two merchants; `phone.store` is the Store its cookie's visit is at, as the
 * server routes it. `unreadable`: Stores whose payment form can't be read now.
 */
async function installation(
  page: Page,
  phone: { store: string; kept?: string | undefined },
  unreadable: string[] = [],
) {
  const forms: (string | null)[] = [];
  await page.route("**/bff/customer/payment-configuration", (route) => {
    forms.push(phone.store);
    if (unreadable.includes(phone.store))
      return route.fulfill({
        status: 503,
        headers: json,
        body: JSON.stringify({ code: "INTERNAL_API_UNAVAILABLE" }),
      });
    return route.fulfill({
      headers: json,
      body: JSON.stringify({
        schemaVersion: 1,
        mode: "stripe",
        publishableKey: keys[phone.store],
        returnUrl: "https://synthetic-return.invalid/return",
        wallets: false,
        internalTestEntry: true,
      }),
    });
  });
  await page.route("https://js.stripe.com/**", (route) =>
    route.fulfill({ contentType: "application/javascript", body: syntheticStripe }),
  );
  await page.route("**/api/v1/customer/session/csrf", (route) =>
    route.fulfill({
      headers: json,
      body: JSON.stringify({
        schemaVersion: 1,
        csrfToken: "K".repeat(43),
        checkoutSessionReference: checkout,
        menuContext: {
          publicStoreReference: phone.store,
          channel: "Pickup",
          locale: "en-CA",
          brandDisplayName: names[phone.store],
          storeDisplayName: names[phone.store],
        },
      }),
    }),
  );
  await page.route("**/bff/customer/entry", (route) => {
    const body = JSON.parse(route.request().postData() ?? "null") as { qrToken: string };
    const place = JSON.parse(
      Buffer.from(body.qrToken.split(".")[1] ?? "", "base64url").toString(),
    ) as { publicStoreReference: string };
    // The phone's visit kept at that Store goes on (200), or a new one starts (201).
    const resumed = phone.kept === place.publicStoreReference;
    phone.kept = resumed ? phone.store : phone.kept;
    phone.store = place.publicStoreReference;
    return route.fulfill({
      status: resumed ? 200 : 201,
      headers: json,
      body: JSON.stringify(established(phone.store, resumed)),
    });
  });
  await page.route("**/bff/customer/pickup-entry*", (route) =>
    route.fulfill({
      headers: json,
      body: JSON.stringify({
        schemaVersion: 1,
        qrToken: pickupCode(new URL(route.request().url()).searchParams.get("store") ?? ""),
      }),
    }),
  );
  // The declined payment at the entered Store: another card can be tried.
  await page.route(`**/api/v1/checkout-sessions/${checkout}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    const reply = (value: unknown, status = 200) =>
      route.fulfill({ status, headers: json, body: JSON.stringify(value) });
    if (path.endsWith("/payment-result") || path.endsWith("/payment-reconciliation"))
      return reply({
        schemaVersion: 1,
        payment: {
          checkoutSessionReference: checkout,
          paymentIntentReference: intent,
          orderReference: order,
          status: "Failed",
          total: { amountMinor: "2260", currency: "CAD" },
          payBy: "2099-01-01T12:30:00.000Z",
          failure: "Declined",
        },
      });
    if (path.endsWith("/payment-intents"))
      return reply(
        {
          schemaVersion: 1,
          payment: {
            checkoutSessionReference: checkout,
            paymentIntentReference: intent,
            orderReference: order,
            creationStatus: "Created",
            total: { amountMinor: "2260", currency: "CAD" },
          },
        },
        201,
      );
    if (path.endsWith("/payment-handoff"))
      return reply({ schemaVersion: 1, clientSecret: "pi_SyntheticStoreKey_secret_SyntheticOnly" });
    return reply({ unavailable: true }, 503);
  });
  return forms;
}

/** Inside the app (a link, the back button): no new page load reads the form again. */
async function openInApp(page: Page, path: string) {
  await page.evaluate((target) => {
    window.history.pushState({}, "", target);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, path);
}
async function noHorizontalOverflow(page: Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
  ).toBe(true);
}

for (const width of [390, 1024, 1440])
  test.describe(`@production each merchant's own payment form (${width}px)`, () => {
    test.use({ viewport: { width, height: 900 } });

    test("a phone that was at Lane Tea pays at Harbour Dessert with Harbour Dessert's key", async ({
      page,
    }) => {
      // Harbour Dessert's checkout was declined; its visit is kept on the phone.
      const phone = { store: LANE, kept: HARBOUR };
      const forms = await installation(page, phone);
      await page.goto(`/#pickup=${HARBOUR}`);
      await expect(page.getByRole("banner")).toContainText("Harbour Dessert");
      // Read at load (Lane Tea's visit), then again from the Store just entered.
      await expect.poll(() => forms).toEqual([LANE, HARBOUR]);
      await openInApp(page, "/checkout/result");
      await expect(page.getByRole("heading", { name: "Payment declined" })).toBeVisible();
      await page.getByRole("button", { name: "Try another card", exact: true }).click();
      await expect(page.getByText("Synthetic secure card component")).toBeVisible();
      expect(
        await page.evaluate(
          () => (window as unknown as { syntheticCard: { keys: string[] } }).syntheticCard.keys,
        ),
      ).toEqual([keys[HARBOUR]]);
      await noHorizontalOverflow(page);
      await expectNoInternalText(page);
      await page.screenshot({ path: `test-results/own-store-key-${width}.png`, fullPage: true });
      await page.getByRole("button", { name: "切换到中文" }).click();
      await expect(page.getByRole("heading", { name: "付款被拒" })).toBeVisible();
      await expect(page.getByText("Synthetic secure card component")).toBeVisible();
      await noHorizontalOverflow(page);
    });

    test("when the entered Store's payment form can't be read, the page says to ask staff, never the other merchant's form", async ({
      page,
    }) => {
      const phone = { store: LANE };
      const forms = await installation(page, phone, [HARBOUR]);
      await page.goto(`/#pickup=${HARBOUR}`);
      await expect(page.getByRole("main")).toContainText(
        "Pickup from Harbour Dessert is selected.",
      );
      await expect.poll(() => forms.length).toBeGreaterThanOrEqual(2);
      await openInApp(page, "/checkout/payment");
      const unavailable = page
        .getByRole("alert")
        .filter({ hasText: "Online payment is unavailable" });
      await expect(unavailable).toBeVisible();
      await expect(unavailable).toContainText(
        "Card payment isn’t set up at this location yet. Ask staff how to pay.",
      );
      await expect(page.getByText("Synthetic secure card component")).toHaveCount(0);
      expect(
        await page.evaluate(
          () =>
            (window as unknown as { syntheticCard?: { keys: string[] } }).syntheticCard?.keys ?? [],
        ),
      ).toEqual([]);
      await noHorizontalOverflow(page);
      // The page's existing heading names the state in plain words.
      await expectNoInternalText(page, ["Online payment is unavailable"]);
      await page.screenshot({
        path: `test-results/own-store-key-unavailable-${width}.png`,
        fullPage: true,
      });
      await page.getByRole("button", { name: "切换到中文" }).click();
      await expect(page.getByRole("alert").filter({ hasText: "在线付款暂不可用" })).toContainText(
        "请询问店员如何付款",
      );
      await noHorizontalOverflow(page);
    });
  });
