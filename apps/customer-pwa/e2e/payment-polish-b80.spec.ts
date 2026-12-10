import { expect, test, type Page } from "@playwright/test";
import { routeStorefrontReads } from "./storefront-reads";

// Batch 80 polish (v15 b79 live, DEMO Store 2): 95, the simulated payment page's "Simulate a
// declined card (test only)" touched "Back to checkout"; 94, the "Payment not confirmed yet" page
// showed two solid actions and named "Done" the current step. Synthetic HTTP fixtures; the
// simulated card form is only served at the internal test origin, so this spec opens the built
// PWA there (every request answered here or from the local preview, never the network).
test.beforeEach(({ context }) => routeStorefrontReads(context));
test.use({ serviceWorkers: "block" });

const simulationOrigin = "https://127.0.0.1:4443";
const id = (n: number) => "0198b080-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const session = id(10);
const widths = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
] as const;

/**
 * The built PWA at the internal test origin; spec routes registered later answer first. Nothing at
 * that origin reaches the network: the storefront reads go to their shared fixture and anything
 * else goes to the local preview, as it does at the preview's own origin (unanswered API reads are
 * listed, so a missing fixture shows).
 */
async function servePwaAtSimulationOrigin(page: Page): Promise<string[]> {
  const preview = test.info().project.use.baseURL ?? "http://127.0.0.1:4174";
  const unanswered: string[] = [];
  await page.route(`${simulationOrigin}/**`, async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/bff/")) {
      if (
        url.pathname.startsWith("/api/v1/dine-in/session") ||
        url.pathname === "/api/v1/customer/store" ||
        /^\/api\/v1\/public\/stores\/[^/]+\/menu$/u.test(url.pathname)
      )
        return route.fallback();
      unanswered.push(route.request().method() + " " + url.pathname);
    }
    const response = await route.fetch({ url: preview + url.pathname + url.search });
    return route.fulfill({ response });
  });
  return unanswered;
}

async function pickupCheckout(page: Page) {
  const expiresAt = new Date(Date.now() + 600_000).toISOString();
  const json = (value: unknown, status = 200) => ({
    status,
    headers: { "cache-control": "no-store" },
    json: value,
  });
  await page.route("**/bff/customer/payment-configuration", (route) =>
    route.fulfill(json({ schemaVersion: 1, mode: "simulation", internalTestEntry: true })),
  );
  await page.route("**/api/v1/customer/order-messages", (route) =>
    route.fulfill(json({ schemaVersion: 1, orderMessages: { sms: false, email: false } })),
  );
  await page.route("**/bff/customer/entry", (route) =>
    route.fulfill(
      json(
        {
          schemaVersion: 2,
          status: "Established",
          brandDisplayName: "Synthetic Brand",
          storeDisplayName: "Synthetic Store",
          publicStoreReference: id(4),
          publicTableReference: null,
          channel: "Pickup",
          operatingState: "Open",
          availableServiceModes: ["Pickup"],
          locale: "en-CA",
          contextExpiresAt: expiresAt,
          csrfToken: "d".repeat(43),
        },
        201,
      ),
    ),
  );
  await page.route(/\/bff\/customer\/cart(?:\?.*)?$/u, (route) =>
    route.fulfill(
      json({
        schemaVersion: 1,
        cart: {
          cartReference: id(1),
          version: 3,
          orderType: "Pickup",
          serviceMode: "Pickup",
          context: { brandName: "Synthetic Brand", storeName: "Synthetic Store" },
          lifecycle: { status: "Active", idleExpiresAt: expiresAt, absoluteExpiresAt: expiresAt },
          items: [
            {
              cartItemReference: id(2),
              sellableReference: id(3),
              displayName: "Synthetic noodles",
              quantity: 1,
              configuration: [],
              customerNote: null,
              lineEstimate: { status: "Unavailable", reasonCode: "QUOTE_REQUIRED" },
              warnings: [],
            },
          ],
          quote: null,
          warnings: [],
        },
      }),
    ),
  );
  await page.route("**/api/v1/carts/*/quote", (route) =>
    route.fulfill(
      json(
        {
          schemaVersion: 1,
          tips: { enabled: false, tierPercents: [10, 15, 18] },
          quote: {
            quoteReference: id(6),
            quoteVersion: 1,
            cartVersion: 3,
            currency: "CAD",
            subtotal: { amountMinor: "2000", currency: "CAD" },
            discount: { amountMinor: "0", currency: "CAD" },
            tax: { amountMinor: "260", currency: "CAD" },
            fee: { amountMinor: "0", currency: "CAD" },
            total: { amountMinor: "2260", currency: "CAD" },
            expiresAt,
            warnings: [],
            blockingReasons: [],
            priceChange: null,
          },
        },
        201,
      ),
    ),
  );
  await page.route("**/bff/customer/checkout-details/current", (route) =>
    route.fulfill(
      json({
        schemaVersion: 1,
        checkout: {
          cartReference: id(1),
          cartVersion: 3,
          orderType: "Pickup",
          details: {
            detailsReference: id(7),
            detailsVersion: 1,
            cartReference: id(1),
            cartVersion: 3,
            quoteReference: id(6),
            quoteVersion: 1,
            pickupContact: { name: "Synthetic Guest", channel: "Phone", value: "+14165550123" },
            receipt: { choice: "InSession", email: null },
            policies: [],
            recordedAt: new Date(Date.now() - 1000).toISOString(),
          },
        },
      }),
    ),
  );
  await page.route("**/bff/customer/checkout-details/policy", (route) =>
    route.fulfill(
      json({
        schemaVersion: 1,
        policy: {
          cartReference: id(1),
          cartVersion: 3,
          orderType: "Pickup",
          checkedAt: new Date(Date.now() - 1000).toISOString(),
          validUntil: expiresAt,
          documents: [],
        },
      }),
    ),
  );
  await page.route("**/bff/customer/checkout-details", async (route) => {
    const request = route.request(),
      body = request.postDataJSON() as Record<string, unknown>;
    await route.fulfill(
      json(
        {
          schemaVersion: 1,
          details: {
            operationReference: request.headers()["idempotency-key"],
            detailsReference: body.detailsReference,
            detailsVersion: Number(body.expectedVersion) + 1,
            cartReference: id(1),
            cartVersion: 3,
            quoteReference: body.quoteReference,
            quoteVersion: 1,
            orderType: "Pickup",
            receiptChoice: "InSession",
            recordedAt: new Date().toISOString(),
          },
        },
        201,
      ),
    );
  });
  const sessionView = {
    schemaVersion: 1,
    session: {
      checkoutSessionReference: session,
      cartReference: id(1),
      cartVersion: 3,
      quoteReference: id(6),
      quoteVersion: 1,
      createdAt: new Date().toISOString(),
    },
  };
  await page.route("**/api/v1/carts/*/checkout-sessions", (route) =>
    route.fulfill(json(sessionView, 201)),
  );
  await page.route(`**/api/v1/checkout-sessions/${session}`, (route) =>
    route.fulfill(json(sessionView)),
  );
  await page.route(`**/api/v1/checkout-sessions/${session}/payment-intents`, (route) =>
    route.fulfill(
      json(
        {
          schemaVersion: 1,
          payment: {
            checkoutSessionReference: session,
            paymentIntentReference: id(11),
            orderReference: id(12),
            creationStatus: "Created",
            total: { amountMinor: "2260", currency: "CAD" },
          },
        },
        201,
      ),
    ),
  );
}

/** How far apart two boxes are: across when side by side, down when one wrapped below. */
async function separation(page: Page, first: string, second: string) {
  return page.evaluate(
    ([a, b]) => {
      const box = (selector: string) => {
        const element = document.querySelector(selector);
        if (element === null) throw new Error(selector + " is not on the page");
        return element.getBoundingClientRect();
      };
      const one = box(a),
        two = box(b);
      const sameRow = one.top < two.bottom && two.top < one.bottom;
      return sameRow
        ? { sameRow, gap: Math.round(two.left - one.right) }
        : { sameRow, gap: Math.round(two.top - one.bottom) };
    },
    [first, second] as const,
  );
}

test("@production polish 95: the simulated decline keeps a gap from “Back to checkout” (1440/1024/390, en and zh-Hans)", async ({
  page,
}) => {
  const unanswered = await servePwaAtSimulationOrigin(page);
  await pickupCheckout(page);
  await page.setViewportSize(widths[0]);
  await page.goto(`${simulationOrigin}/#qr=aaa.bbb.ccc`);
  await expect(
    page.getByRole("heading", { level: 1, name: "Synthetic Store", exact: true }),
    JSON.stringify(unanswered),
  ).toBeVisible();
  await page.evaluate(() => {
    history.pushState(null, "", "/checkout");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  const proceed = page.getByRole("button", { name: /Continue to payment/u });
  await expect(proceed).toBeEnabled();
  await proceed.click();
  await expect(page).toHaveURL(/\/checkout\/payment$/u);
  for (const language of ["en", "zh-Hans"] as const) {
    if (language === "zh-Hans") await page.getByRole("button", { name: "切换到中文" }).click();
    await expect(
      page.getByRole("button", {
        name:
          language === "en" ? "Simulate a declined card (test only)" : "模拟银行卡被拒（仅测试）",
      }),
    ).toBeVisible();
    for (const viewport of widths) {
      await page.setViewportSize(viewport);
      const apart = await separation(page, ".payment-page__pay + button", ".payment-page__back");
      // The standard gap: 20 px (--bop-space-5) beside, at least 8 px (--bop-space-2) below.
      expect(
        apart.gap,
        `${language} ${viewport.width}px ${JSON.stringify(apart)}`,
      ).toBeGreaterThanOrEqual(apart.sameRow ? 16 : 8);
      // Only the gap changed: it is still the outlined test-only button.
      await expect(page.locator(".payment-page__pay + button")).toHaveCSS(
        "border-top-width",
        "1px",
      );
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
    }
  }
});

test("@production polish 94: a payment still to finish shows one solid action and “Pay” as the step (1440/1024/390, en and zh-Hans)", async ({
  page,
}) => {
  await servePwaAtSimulationOrigin(page);
  await page.route("**/bff/customer/payment-configuration", (route) =>
    route.fulfill({
      headers: { "cache-control": "no-store" },
      json: { schemaVersion: 1, mode: "simulation", internalTestEntry: true },
    }),
  );
  await page.route("**/api/**", (route) => {
    const url = new URL(route.request().url());
    const json = (value: unknown) =>
      route.fulfill({ json: value, headers: { "cache-control": "no-store" } });
    if (url.pathname === "/api/v1/customer/session/csrf")
      return json({
        schemaVersion: 1,
        csrfToken: "B".repeat(43),
        checkoutSessionReference: session,
      });
    if (
      url.pathname.endsWith("/payment-result") ||
      url.pathname.endsWith("/payment-reconciliation")
    )
      return json({
        schemaVersion: 1,
        payment: {
          checkoutSessionReference: session,
          paymentIntentReference: id(11),
          orderReference: id(12),
          status: "Pending",
          total: { amountMinor: "777", currency: "CAD" },
          payBy: "2099-01-01T12:30:00.000Z",
          failure: null,
        },
      });
    return route.fallback();
  });
  await page.goto(`${simulationOrigin}/checkout/result`);
  for (const language of ["en", "zh-Hans"] as const) {
    const text =
      language === "en"
        ? {
            heading: "Payment not confirmed yet",
            finish: "Finish paying",
            check: "Check payment status",
            pay: "Pay",
          }
        : { heading: "付款尚未确认", finish: "完成付款", check: "查看付款状态", pay: "付款" };
    if (language === "zh-Hans") await page.getByRole("button", { name: "切换到中文" }).click();
    await expect(page.getByRole("heading", { name: text.heading })).toBeVisible();
    await expect(page.getByRole("button", { name: text.finish })).toBeVisible();
    await expect(page.getByRole("button", { name: text.check })).toBeVisible();
    for (const viewport of widths) {
      await page.setViewportSize(viewport);
      const looks = await page.evaluate((check) => {
        const filled = (element: Element) => {
          const style = getComputedStyle(element);
          return (
            style.backgroundColor !== "rgba(0, 0, 0, 0)" && style.backgroundColor !== "transparent"
          );
        };
        const main = document.querySelector("main") ?? document.body;
        return {
          solid: [...main.querySelectorAll("button, a")]
            .filter((element) => element.getBoundingClientRect().height > 0 && filled(element))
            .map((element) => element.textContent?.trim()),
          checkHeight:
            [...main.querySelectorAll("button")]
              .find((button) => button.textContent?.trim() === check)
              ?.getBoundingClientRect().height ?? 0,
        };
      }, text.check);
      expect(looks.solid, `${language} ${viewport.width}px`).toEqual([text.finish]);
      // Still a full tap target.
      expect(looks.checkHeight, `${language} ${viewport.width}px`).toBeGreaterThanOrEqual(44);
    }
    await expect(page.locator('.checkout-progress [aria-current="step"]')).toHaveText(text.pay);
  }
});
