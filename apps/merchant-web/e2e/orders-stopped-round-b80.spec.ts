import { expect, test, type Page, type Route } from "@playwright/test";
import { expectNoInternalText } from "./internal-text-guard";

/**
 * Batch 80 polish (b78 live, DEMO Store 2; backlog items 80, 83, 81 and 82). Synthetic Store; the
 * server is answered in the browser in the shapes the API sends (TEST-only data). English and
 * Chinese at 390, 1024 and 1440, with room left for Linux fonts.
 *  - 80: right after staff stop the guest's phone payment (before the order is read again), the
 *    round's state and its dish say "Taking payment at the table · don't prepare yet", never
 *    "Waiting for the guest to pay"; the dish says it once.
 *  - 83: the side panel says the stopped facts once (the round's guidance), not again in the
 *    take-payment form.
 *  - 81: the Chinese guidance has no space after a full stop and one wording for 先不要制作.
 *  - 82: the language switch reloads Orders with the order open in the side panel still open.
 */
const id = (n: number) => "0190b180-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const headers = { "cache-control": "no-store" };
const csrf = "a".repeat(43);
const money = (amountMinor: string) => ({ amountMinor, currencyCode: "CAD" });
const sizes = [
  [1440, 900],
  [1024, 768],
  [390, 844],
] as const;

async function signedIn(page: Page, zh: boolean) {
  if (zh)
    await page.addInitScript(() => {
      try {
        // Once per tab: the in-app switch may reload the page in the other language.
        if (window.sessionStorage.getItem("b80.language") === null) {
          window.sessionStorage.setItem("b80.language", "set");
          window.localStorage.setItem("bop.merchant.language", "zh-Hans");
        }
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
}

const cancelsAt = new Date(Date.now() + 25 * 60_000).toISOString();
const submittedAt = new Date(Date.now() - 5 * 60_000).toISOString();
/** A pay-first table's order: round 1 the guest has not paid, its phone payment open. */
const tableOrder = (n: number, number: string) => ({
  orderReference: id(n),
  orderNumber: number,
  orderType: "DineIn",
  sourceChannel: "Qr",
  submittedAt,
  observedAt: new Date().toISOString(),
  initialBatchReference: id(n + 1),
  canRecordCardMachinePayment: true,
  canViewPayments: false,
  batches: [
    {
      orderBatchReference: id(n + 1),
      sequence: 1,
      submittedAt,
      acceptanceStatus: "NotAccepted",
      canRequestAcceptance: false,
      canCancel: false,
      staffCancellation: null,
      canCancelItems: false,
      canCancelUnpaid: true,
      // The order is not read again in these steps: the server's copy still says Awaiting.
      paymentDue: { status: "Awaiting", cancelsAt },
    },
  ],
  canRequestAcceptance: false,
  currentPhase: "Submitted",
  currentVersion: 1,
  unfulfillable: null,
  pickupNotCollected: false,
  acceptBy: null,
  awaitingPayment: true,
});
const dish = (n: number, name: string) => ({
  orderItemReference: id(n + 100),
  orderBatchReference: id(n + 1),
  name,
  options: [],
  quantity: 1,
  customerNote: null,
  unitPrice: money("788"),
  subtotal: money("788"),
  discount: money("0"),
  tax: money("102"),
  fee: money("0"),
  total: money("890"),
  canCancel: false,
  cancellation: null,
});

async function orders(page: Page, listed: readonly (readonly [number, string, string])[]) {
  await page.route("**/merchant/orders*", (route) =>
    route.fulfill({
      headers,
      json: {
        items: listed.map(([n, number]) => tableOrder(n, number)),
        nextAfterOrderReference: null,
      },
    }),
  );
  await page.route("**/merchant/orders/detail*", (route) => {
    const asked = new URL(route.request().url()).searchParams.get("orderReference");
    const [n, number, name] = listed.find(([entry]) => id(entry) === asked) ?? listed[0] ?? [];
    return route.fulfill({
      headers,
      json: {
        screenId: "OPS-ORDER-DETAIL",
        pickupContact: null,
        order: tableOrder(n ?? 0, number ?? ""),
        lines: {
          items: [dish(n ?? 0, name ?? "")],
          totals: {
            subtotal: money("788"),
            discount: money("0"),
            tax: money("102"),
            fee: money("0"),
            taxRounding: money("0"),
            total: money("890"),
          },
        },
      },
    });
  });
  await page.route("**/merchant/dining/order-progress", async (route) => {
    const asked = (route.request().postDataJSON() as { orderReference: string }).orderReference;
    const [n, , name] = listed.find(([entry]) => id(entry) === asked) ?? listed[0] ?? [];
    await route.fulfill({
      headers,
      json: {
        orderReference: asked,
        tableLabel: "B80 A (TEST)",
        sessionVersion: 2,
        diningSessionReference: id(55),
        sessionPhase: "Active",
        tableAssignmentVersion: 3,
        closureStatus: "Open",
        closureVersion: 0,
        currentOrderVersion: 1,
        orderVersion: 1,
        phase: "Submitted",
        observedAt: new Date().toISOString(),
        items: [
          {
            orderItemReference: id((n ?? 0) + 100),
            orderBatchReference: id((n ?? 0) + 1),
            displayName: name,
            batchSequence: 1,
            itemOrdinal: 1,
            phase: "Submitted",
            orderedQuantity: 1,
            deliveredQuantity: 0,
            remainingQuantity: 1,
            itemServiceVersion: 1,
          },
        ],
      },
    });
  });
  const due = (route: Route, stop: boolean) =>
    route.fulfill({
      headers,
      json: {
        orderReference: id(1),
        orderBatchReference: id(2),
        orderMinor: "890",
        tipMinor: "0",
        totalMinor: "890",
        cashTotalMinor: "890",
        payBy: cancelsAt,
        enteredByStaff: false,
        cashAllowed: true,
        phonePayment: stop ? "Started" : "Open",
      },
    });
  await page.route("**/merchant/orders/round-payment/preview", (route) => due(route, false));
  await page.route("**/merchant/orders/round-payment/stop-phone-payment", (route) =>
    due(route, true),
  );
}
/**
 * Batch 80 review: the round's "Served x/y · state" may wrap, but no line starts with "·": the
 * state begins on the line of "Served x/y" (its "·" there), or at the start of the next line after
 * a "·" that ended the line above; no later line begins with "·".
 */
async function stateWrapsWithoutLeadingDot(page: Page) {
  const look = await page
    .locator(".order-workbench-detail .dining-round__progress")
    .filter({ visible: true })
    .first()
    .evaluate((node) => {
      const left = node.getBoundingClientRect().left;
      const state = node.querySelector(".dining-round__state");
      // "Served x/y": the first thing in the line that is not the state (a text or its holder).
      const count = [...node.childNodes].find((child) => child !== state) ?? null;
      const chars = (holder: Node | null) => {
        const text = holder instanceof Text ? holder : holder?.firstChild;
        if (!(text instanceof Text)) return [];
        return [...(text.data ?? "")].map((char, at) => {
          const range = document.createRange();
          range.setStart(text, at);
          range.setEnd(text, at + 1);
          const box = range.getBoundingClientRect();
          return { char, left: box.left, top: box.top };
        });
      };
      const counted = chars(count);
      const stated = chars(state);
      const lastCount = counted.at(-1);
      const first = stated.find((entry) => entry.char.trim() !== "");
      const lineStarts = stated.filter(
        (entry, at) => at > 0 && entry.char.trim() !== "" && Math.abs(entry.left - left) <= 0.5,
      );
      return {
        hasCount: lastCount !== undefined,
        firstOnCountLine:
          lastCount !== undefined && first !== undefined && Math.abs(first.top - lastCount.top) < 2,
        firstAtLineStart: first !== undefined && Math.abs(first.left - left) <= 0.5,
        lineStartChars: lineStarts.map((entry) => entry.char),
      };
    });
  expect(look.hasCount).toBe(true);
  // Its "·" (drawn before the state) is never alone at the start of a line.
  expect(look.firstOnCountLine || look.firstAtLineStart).toBe(true);
  expect(look.lineStartChars).not.toContain("·");
}
async function noSideways(page: Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
}

for (const language of ["en", "zh-Hans"] as const)
  for (const [width, height] of sizes)
    test(`@production b80: right after Stop the phone payment, the round says it is taken at the table, once (${language}, ${width})`, async ({
      page,
    }) => {
      const zh = language === "zh-Hans";
      await page.setViewportSize({ width, height });
      await signedIn(page, zh);
      await orders(page, [[1, "12", "Har gow (TEST)"]]);
      await page.goto("/operations/orders");
      const take = page.getByRole("button", {
        name: zh ? "在桌边收款" : "Take payment at the table",
      });
      const number = page
        .locator("li.order-row .order-row__number")
        .getByRole("button", { name: "12", exact: true });
      // On a phone the only order opens by itself, over the list.
      await expect(take.or(number).filter({ visible: true }).first()).toBeVisible();
      if (!(await take.isVisible())) await number.click();
      const panel = page.locator(".order-workbench-detail").filter({ visible: true });
      const state = panel.locator(".dining-round__state");
      // Before: the guest may still pay on the phone.
      await expect(state).toHaveText(zh ? "等客人付款" : "Waiting for the guest to pay");
      await take.click();
      await page
        .getByRole("button", { name: zh ? "停止手机付款" : "Stop the phone payment" })
        .click();
      await expect(page.locator("form.staff-round-payment")).toBeVisible();
      const stopped = zh
        ? "在桌边收款 · 先不要制作"
        : "Taking payment at the table · don't prepare yet";
      // 80: the round's state and its dish, at once (the order was not read again).
      await expect(state).toHaveText(stopped);
      await stateWrapsWithoutLeadingDot(page);
      await expect(panel.locator(".order-line-cancellation")).toHaveText(stopped);
      await expect(panel.locator(".dining-round-item__state")).toHaveCount(0);
      await expect(panel).not.toContainText(zh ? "等客人付款" : "Waiting for the guest to pay");
      // 83: the stopped facts are said once, in the round's guidance.
      const text = (await panel.innerText()).replace(/\s+/gu, " ");
      const once = zh ? "顾客的手机已不能再付这一轮" : "their phone can't pay this round any more";
      expect(text.split(once).length - 1).toBe(1);
      expect(text).not.toContain(
        zh ? "顾客的手机付款已停止，没有扣款" : "The guest's phone payment is stopped and",
      );
      // 81: Chinese sentences follow each other with no space, and one wording.
      if (zh) {
        const guidance = await panel
          .locator(".order-workbench-closed")
          .filter({ hasText: "先不要制作：" })
          .textContent();
        expect(guidance ?? "").not.toMatch(/[。！？；] /u);
        expect(text).not.toContain("先不要做");
        expect(text).toContain("顾客的手机已不能再付这一轮。如果顾客不付款，请在下方取消。");
      }
      // The dish's line keeps to the panel.
      const look = await panel.evaluate((node) => {
        const box = node.getBoundingClientRect();
        const line = node.querySelector(".order-line-cancellation")?.getBoundingClientRect();
        return {
          left: box.left,
          right: box.right,
          lineLeft: line?.left ?? -1,
          lineRight: line?.right ?? Infinity,
        };
      });
      expect(look.lineLeft).toBeGreaterThanOrEqual(look.left - 0.5);
      expect(look.lineRight).toBeLessThanOrEqual(look.right + 0.5);
      await noSideways(page);
      await expectNoInternalText(page);
      await page.screenshot({
        path: test.info().outputPath(`b80-stopped-${language}-${width}.png`),
        fullPage: true,
      });
    });

for (const language of ["en", "zh-Hans"] as const)
  for (const [width, height] of sizes)
    test(`@production b80: the language switch keeps the order open in the side panel (${language}, ${width})`, async ({
      page,
    }) => {
      const zh = language === "zh-Hans";
      await page.setViewportSize({ width, height });
      await signedIn(page, zh);
      // Newest first, as the server lists them.
      await orders(page, [
        [11, "13", "BBQ pork buns (TEST)"],
        [1, "12", "Har gow (TEST)"],
      ]);
      await page.goto("/operations/orders");
      const panel = page.locator(".order-workbench-detail").filter({ visible: true });
      await expect(page.locator("li.order-row")).toHaveCount(2);
      await expect(panel).toHaveCount(0);
      await page
        .locator("li.order-row .order-row__number")
        .getByRole("button", { name: "13", exact: true })
        .click();
      await expect(panel).toContainText("BBQ pork buns (TEST)");
      const toOther = page
        .getByRole("button", { name: zh ? "Switch to English" : "切换到中文" })
        .filter({ visible: true });
      await expect(toOther).toHaveCount(1);
      await toOther.click();
      // Reloaded in the other language with the same order open (before: none open).
      await expect(
        page
          .getByRole("button", { name: zh ? "切换到中文" : "Switch to English" })
          .filter({ visible: true }),
      ).toHaveCount(1);
      await expect(panel).toHaveCount(1);
      await expect(panel).toContainText("BBQ pork buns (TEST)");
      await expect(panel).not.toContainText("Har gow (TEST)");
      await noSideways(page);
      // Closed, it stays closed after another switch.
      await page.getByRole("button", { name: zh ? "Close details" : "关闭详情" }).click();
      await expect(panel).toHaveCount(0);
      await page
        .getByRole("button", { name: zh ? "切换到中文" : "Switch to English" })
        .filter({ visible: true })
        .click();
      await expect(
        page
          .getByRole("button", { name: zh ? "Switch to English" : "切换到中文" })
          .filter({ visible: true }),
      ).toHaveCount(1);
      await expect(page.locator("li.order-row")).toHaveCount(2);
      await expect(panel).toHaveCount(0);
      await expectNoInternalText(page);
    });
