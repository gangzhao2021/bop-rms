import { expect, test, type Page, type Route } from "@playwright/test";
import { expectNoInternalText } from "./internal-text-guard";

/**
 * Batch 76 polish (Owner 2026-12-01 "小问题集中修"; backlog items 42, 44, 45, 25, 24, 57, 59, 61).
 * Synthetic Store; the server is answered in the browser in the shapes the API sends (TEST-only
 * data). Measured at 390, 1024 and 1440 in English and Chinese, with room left for Linux fonts.
 *  - 42: the take-payment panel's Cancel starts under the record button and stays inside the panel
 *    at 390; every row of quick cash amounts starts at the same left edge.
 *  - 57/59/61: after staff stop the guest's phone payment to take it at the table, the round never
 *    says "ask them to finish paying on their phone" or "Payment failed".
 *  - 45/44: the side panel offers Undo comp, a text button apart from the amount; an open undo
 *    panel keeps a gap above the next record.
 *  - 25: the open order's row has no coloured side bar.
 *  - 24: a refund's date and time in the Record section stay on one line (zh 390).
 */
const id = (n: number) => "0190b176-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const headers = { "cache-control": "no-store" };
const csrf = "a".repeat(43);
const money = (amountMinor: string) => ({ amountMinor, currencyCode: "CAD" });
const sizes = [
  [1440, 900],
  [1024, 768],
  [390, 844],
] as const;

async function signedIn(page: Page, zh: boolean, businessDate = "2026-11-30") {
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
          businessDate,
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
async function noSideways(page: Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
}
const line = (
  reference: string,
  batch: string,
  name: string,
  subtotal: string,
  tax: string,
  total: string,
) => ({
  orderItemReference: reference,
  orderBatchReference: batch,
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

/* ---------- 42, 57, 59, 61: taking a guest's round at the table ---------- */

/** A pay-first table's round 1 the guest has not paid; the phone payment is open, then stopped. */
async function unpaidRound(page: Page, phone: "None" | "Open") {
  const cancelsAt = new Date(Date.now() + 25 * 60_000).toISOString();
  let stopped = false;
  const round = () => ({
    orderBatchReference: id(2),
    sequence: 1,
    submittedAt: new Date(Date.now() - 5 * 60_000).toISOString(),
    acceptanceStatus: "NotAccepted",
    canRequestAcceptance: false,
    canCancel: false,
    staffCancellation: null,
    canCancelItems: false,
    canCancelUnpaid: true,
    // Staff stopping the phone payment ends it: the server then reads it as a payment that ended.
    paymentDue: { status: stopped ? "Failed" : "Awaiting", cancelsAt },
  });
  const order = () => ({
    orderReference: id(1),
    orderNumber: "12",
    orderType: "DineIn",
    sourceChannel: "Qr",
    submittedAt: new Date(Date.now() - 5 * 60_000).toISOString(),
    observedAt: new Date().toISOString(),
    initialBatchReference: id(2),
    canRecordCardMachinePayment: true,
    canViewPayments: false,
    batches: [round()],
    canRequestAcceptance: false,
    currentPhase: "Submitted",
    currentVersion: 1,
    unfulfillable: null,
    pickupNotCollected: false,
    acceptBy: null,
    awaitingPayment: true,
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
          items: [line(id(201), id(2), "Beef noodles (TEST)", "2200", "286", "2486")],
          totals: {
            subtotal: money("2200"),
            discount: money("0"),
            tax: money("286"),
            fee: money("0"),
            taxRounding: money("0"),
            total: money("2486"),
          },
        },
      },
    }),
  );
  const due = (route: Route, url: "preview" | "stop") => {
    if (url === "stop") stopped = true;
    return route.fulfill({
      headers,
      json: {
        orderReference: id(1),
        orderBatchReference: id(2),
        orderMinor: "2486",
        tipMinor: "0",
        totalMinor: "2486",
        cashTotalMinor: "2485",
        payBy: cancelsAt,
        enteredByStaff: false,
        cashAllowed: true,
        phonePayment: url === "stop" ? "Started" : phone,
      },
    });
  };
  await page.route("**/merchant/orders/round-payment/preview", (route) => due(route, "preview"));
  await page.route("**/merchant/orders/round-payment/stop-phone-payment", (route) =>
    due(route, "stop"),
  );
}

for (const language of ["en", "zh-Hans"] as const)
  for (const [width, height] of sizes)
    test(`@production b76: the take-payment panel lines up, and a stopped phone payment is said as taken at the table (${language}, ${width})`, async ({
      page,
    }) => {
      const zh = language === "zh-Hans";
      await page.setViewportSize({ width, height });
      await signedIn(page, zh);
      await unpaidRound(page, "Open");
      await page.goto("/operations/orders");
      const number = page
        .locator("li.order-row .order-row__number")
        .getByRole("button", { name: "12", exact: true });
      const take = page.getByRole("button", {
        name: zh ? "在桌边收款" : "Take payment at the table",
      });
      // On a phone the only order opens by itself, over the list.
      await expect(take.or(number).filter({ visible: true }).first()).toBeVisible();
      if (!(await take.isVisible())) await number.click();
      await take.click();
      await page
        .getByRole("button", { name: zh ? "停止手机付款" : "Stop the phone payment" })
        .click();
      const form = page.locator("form.staff-round-payment");
      await expect(form).toBeVisible();
      await form.getByLabel(zh ? "现金" : "Cash", { exact: true }).check();
      // 57: the round's own words no longer send the guest back to a phone that can't pay.
      const panel = page.locator("aside.order-panel, .order-workbench-detail").first();
      await expect(panel).not.toContainText(
        zh ? "请顾客在手机上完成付款" : "Ask them to finish paying on their phone",
      );
      await expect(panel).toContainText(
        zh
          ? "先不要制作：顾客的手机付款已停止，改在桌边收款，手机上没有扣款。"
          : "Don't prepare it yet: the guest's phone payment was stopped so it can be taken at the table, and nothing was charged on it.",
      );
      // 42: the message says round, and the buttons and amounts line up.
      await expect(form).toContainText(
        zh ? "记录后厨房才开始做这一轮。" : "The kitchen starts this round once it is recorded.",
      );
      const look = await form.evaluate((node) => {
        const box = (element: Element | null | undefined) => element?.getBoundingClientRect();
        const actions = node.querySelector(":scope > .card-actions");
        const [record, cancel] = [...(actions?.querySelectorAll("button") ?? [])].map((button) =>
          button.getBoundingClientRect(),
        );
        const quick = [...node.querySelectorAll(".cash-tender__quick button")].map((button) =>
          button.getBoundingClientRect(),
        );
        const rows = new Map<number, number>();
        for (const button of quick) {
          const top = Math.round(button.top);
          rows.set(top, Math.min(rows.get(top) ?? Infinity, button.left));
        }
        const form = box(node);
        return {
          recordLeft: record?.left ?? 0,
          recordRight: record?.right ?? 0,
          cancelLeft: cancel?.left ?? 0,
          cancelRight: cancel?.right ?? 0,
          formLeft: form?.left ?? 0,
          formRight: form?.right ?? 0,
          rowLefts: [...rows.values()],
          viewport: window.innerWidth,
        };
      });
      expect(look.cancelLeft).toBeGreaterThanOrEqual(look.formLeft - 0.5);
      expect(look.cancelRight).toBeLessThanOrEqual(look.formRight + 0.5);
      expect(look.cancelRight).toBeLessThanOrEqual(look.viewport - 16 + 0.5);
      // Under the record button it starts where it starts; beside it, after it.
      if (look.cancelLeft < look.recordRight)
        expect(Math.abs(look.cancelLeft - look.recordLeft)).toBeLessThanOrEqual(0.5);
      for (const left of look.rowLefts)
        expect(Math.abs(left - (look.rowLefts[0] ?? 0))).toBeLessThanOrEqual(0.5);
      // 59/61: read again (the list refreshes, or the order is opened again), the round's dish
      // line says what is happening, never "Payment failed"; the form's state stays as it was.
      await page.getByRole("button", { name: zh ? "关闭详情" : "Close details" }).click();
      // (On a phone the only order opens again by itself.)
      await expect(take.or(number).filter({ visible: true }).first()).toBeVisible();
      if (!(await take.isVisible())) await number.click();
      await expect(panel).toContainText(
        zh ? "在桌边收款 · 先不要制作" : "Taking payment at the table · don't prepare yet",
      );
      await expect(panel).not.toContainText(zh ? "付款失败" : "Payment failed");
      await expect(panel).not.toContainText(
        zh ? "请顾客在手机上完成付款" : "Ask them to finish paying on their phone",
      );
      await noSideways(page);
      await expectNoInternalText(page);
      await page.screenshot({
        path: `test-results-pow/b76-take-payment-${language}-${width}.png`,
        fullPage: true,
      });
    });

/* ---------- 45, 44, 25: comps on the side panel, and the open row ---------- */

/** A pay-later table: two dishes comped, undone on Orders; another order listed above it. */
async function tableWithComps(page: Page) {
  const tofu = id(301),
    rice = id(302);
  const sent: Record<string, unknown>[] = [];
  const comp = (reference: string, amountMinor: string, reduction: string) => ({
    orderItemReference: reference,
    kind: "Comp",
    percent: null,
    amountMinor,
    reasonCode: "WRONG_DISH",
    decidedAt: "2026-11-30T23:20:00.000Z",
    byLabel: "You",
    compedQuantity: 1,
    lineQuantity: 1,
    reductionReference: reduction,
    reversible: true,
  });
  const table = {
    orderReference: id(41),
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
        compableItems: [],
        compedItems: [comp(tofu, "1413", id(401)), comp(rice, "339", id(402))],
        compReversals: [],
      },
    ],
    canRequestAcceptance: false,
    tableBill: { totalMinor: "0", paid: null },
    currentPhase: "InProgress",
    currentVersion: 4,
    unfulfillable: null,
    pickupNotCollected: false,
    acceptBy: null,
    awaitingPayment: false,
  };
  const other = {
    ...table,
    orderReference: id(42),
    orderNumber: "42",
    initialBatchReference: id(52),
    submittedAt: "2026-11-30T23:10:00.000Z",
    batches: [{ ...table.batches[0], orderBatchReference: id(52), compedItems: [] }],
    tableBill: { totalMinor: "1413", paid: null },
  };
  await page.route("**/merchant/orders*", (route) =>
    route.fulfill({ headers, json: { items: [other, table], nextAfterOrderReference: null } }),
  );
  await page.route("**/merchant/orders/detail*", (route) =>
    route.fulfill({
      headers,
      json: {
        screenId: "OPS-ORDER-DETAIL",
        pickupContact: null,
        order: route.request().url().includes(id(41)) ? table : other,
        lines: {
          items: [
            line(tofu, id(51), "Mapo tofu (TEST)", "1250", "163", "1413"),
            line(rice, id(51), "Steamed rice (TEST)", "300", "39", "339"),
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
    await route.fulfill({ headers, status: 409, json: { code: "ORDER_CHANGED" } });
  });
  return { sent };
}

/** How the first comp record's Undo button looks beside its amount. */
async function undoLook(page: Page) {
  return page
    .locator(".order-comp-records")
    .first()
    .locator("li")
    .first()
    .evaluate((node) => {
      const amount = node.querySelector(".bop-amount")?.getBoundingClientRect();
      const button = node.querySelector("button.comp-undo__open");
      const box = button?.getBoundingClientRect();
      const style = button === null ? null : getComputedStyle(button);
      return {
        sameLine:
          amount !== undefined &&
          box !== undefined &&
          Math.abs(amount.top + amount.height / 2 - (box.top + box.height / 2)) < 12,
        gap: (box?.left ?? 0) - (amount?.right ?? 0),
        below: (box?.top ?? 0) - (amount?.bottom ?? 0),
        right: box?.right ?? 0,
        border: style?.borderTopWidth,
        background: style?.backgroundColor,
        color: style?.color,
        viewport: window.innerWidth,
      };
    });
}

for (const language of ["en", "zh-Hans"] as const)
  for (const [width, height] of sizes)
    test(`@production b76: the side panel offers Undo comp, and the open row has no side bar (${language}, ${width})`, async ({
      page,
    }) => {
      const zh = language === "zh-Hans";
      await page.setViewportSize({ width, height });
      await signedIn(page, zh);
      await tableWithComps(page);
      await page.goto("/operations/orders");
      const row = page.locator("li.order-row").filter({
        has: page.locator(".order-row__number", { hasText: /^\s*41\b/u }),
      });
      await row.locator(".order-row__open").click();
      const records = page.locator(".order-comp-records").first();
      await expect(records.locator("li")).toHaveCount(2);
      // 25: the open row has no coloured side bar; its hairlines are drawn dark.
      const open = await row.evaluate((node) => {
        const style = getComputedStyle(node);
        const next = node.nextElementSibling;
        const previous = node.previousElementSibling;
        return {
          shadow: style.boxShadow,
          paddingLeft: style.paddingLeft,
          lines: [
            previous === null ? null : style.borderTopColor,
            next === null ? null : getComputedStyle(next).borderTopColor,
          ].filter((color) => color !== null),
          closedPaddingLeft:
            previous === null ? style.paddingLeft : getComputedStyle(previous).paddingLeft,
        };
      });
      expect.soft(open.shadow).toBe("none");
      expect.soft(open.paddingLeft).toBe(open.closedPaddingLeft);
      expect.soft(open.lines.length).toBeGreaterThan(0);
      for (const color of open.lines) expect.soft(color).toBe("rgb(23, 23, 23)");
      // 45: the side panel (not only the full page) offers it, once per standing comp.
      const undo = records.getByRole("button", { name: zh ? "撤销免单" : "Undo comp" });
      await expect(undo).toHaveCount(2);
      const look = await undoLook(page);
      if (look.sameLine) expect(look.gap).toBeGreaterThanOrEqual(12);
      else expect(look.below).toBeGreaterThanOrEqual(-8);
      await noSideways(page);
      await expectNoInternalText(page);
      await page.screenshot({
        path: `test-results-pow/b76-side-panel-comps-${language}-${width}.png`,
        fullPage: true,
      });
    });

for (const language of ["en", "zh-Hans"] as const)
  for (const [width, height] of sizes)
    test(`@production b76: Undo comp is a text button apart from the amount, and its open panel keeps a gap (${language}, ${width})`, async ({
      page,
    }) => {
      const zh = language === "zh-Hans";
      await page.setViewportSize({ width, height });
      await signedIn(page, zh);
      await tableWithComps(page);
      await page.goto("/operations/orders/" + id(41));
      const records = page.locator(".order-comp-records").first();
      const undo = records.getByRole("button", { name: zh ? "撤销免单" : "Undo comp" });
      await expect(undo).toHaveCount(2);
      // 44: a text button in the accent, with room after the amount (never "incl. taxUndo comp").
      const look = await undoLook(page);
      if (look.sameLine) expect.soft(look.gap).toBeGreaterThanOrEqual(12);
      else expect.soft(look.below).toBeGreaterThanOrEqual(-8);
      expect.soft(look.right).toBeLessThanOrEqual(look.viewport);
      expect.soft(look.border).toBe("0px");
      expect.soft(look.background).toBe("rgba(0, 0, 0, 0)");
      expect.soft(look.color).not.toBe("rgb(23, 23, 23)");
      // 44: an open undo panel keeps a gap above the next comp record.
      await undo.first().click();
      await expect(
        records.getByRole("group", { name: zh ? "撤销免单" : "Undo comp" }),
      ).toBeVisible();
      const gap = await records.evaluate((node) => {
        const [first, second] = [...node.querySelectorAll(":scope > li")];
        const cancel = [...(first?.querySelectorAll(".comp-undo button") ?? [])].pop();
        return (
          (second?.getBoundingClientRect().top ?? 0) - (cancel?.getBoundingClientRect().bottom ?? 0)
        );
      });
      expect.soft(gap).toBeGreaterThanOrEqual(12);
      await noSideways(page);
      await page.screenshot({
        path: `test-results-pow/b76-full-page-undo-${language}-${width}.png`,
        fullPage: true,
      });
    });

/* ---------- 24: a refund's date and time in the Record section ---------- */

/** A counter pickup paid in cash, refunded at 01:32 (before the 04:00 start of the day). */
const cashOrder = {
  orderReference: id(79),
  orderNumber: "12",
  businessDate: "2026-11-26",
  listedBusinessDate: "2026-11-26",
  submittedAt: "2026-11-27T06:20:00.000Z",
  observedAt: "2026-11-27T09:20:00.000Z",
  initialBatchReference: id(81),
  canRequestAcceptance: false,
  canViewPayments: false,
  canRecordCardMachinePayment: false,
  currentVersion: 4,
  unfulfillable: null,
  pickupNotCollected: false,
  acceptBy: null,
  awaitingPayment: false,
  currentPhase: "Fulfilled",
  orderType: "Pickup",
  sourceChannel: "Pos",
  counter: {
    recordedAfterOutage: false,
    paidOnCardMachine: {
      amountMinor: "1413",
      takenAt: "2026-11-27T06:21:00.000Z",
      recordedAfterOutage: false,
      refundedMinor: "365",
      cash: { tenderedMinor: "2000", changeMinor: "585", roundingMinor: "2" },
    },
  },
  batches: [
    {
      orderBatchReference: id(81),
      sequence: 1,
      acceptanceStatus: "Accepted",
      canRequestAcceptance: false,
      canCancel: false,
      staffCancellation: null,
      canCancelItems: false,
    },
  ],
};

for (const language of ["en", "zh-Hans"] as const)
  for (const [width, height] of sizes)
    test(`@production b76: a refund's date and time in the order's Record stay together (${language}, ${width})`, async ({
      page,
    }) => {
      const zh = language === "zh-Hans";
      await page.setViewportSize({ width, height });
      await signedIn(page, zh, "2026-11-26");
      await page.route("**/merchant/business-day", (route) =>
        route.fulfill({
          headers,
          json: {
            businessDate: "2026-11-26",
            startsAt: "2026-11-26T09:00:00.000Z",
            endsAt: "2026-11-27T09:00:00.000Z",
            timeZone: "America/Toronto",
            observedAt: new Date().toISOString(),
          },
        }),
      );
      await page.route("**/merchant/orders*", (route) =>
        route.fulfill({ headers, json: { items: [cashOrder], nextAfterOrderReference: null } }),
      );
      await page.route("**/merchant/orders/detail*", (route) =>
        route.fulfill({
          headers,
          json: {
            screenId: "OPS-ORDER-DETAIL",
            pickupContact: null,
            order: cashOrder,
            lines: {
              items: [line(id(201), id(81), "Beef noodles (TEST)", "1250", "163", "1413")],
              totals: {
                subtotal: money("1250"),
                discount: money("0"),
                tax: money("163"),
                fee: money("0"),
                taxRounding: money("0"),
                total: money("1413"),
              },
            },
            record: {
              accepted: [],
              handedOver: [],
              payments: [
                {
                  method: "Cash",
                  part: null,
                  round: null,
                  by: "You",
                  at: "2026-11-27T06:21:00.000Z",
                },
              ],
              cancellations: [],
              refunds: [
                {
                  method: "Cash",
                  amountMinor: "367",
                  by: "You",
                  approvedBy: null,
                  at: "2026-11-27T06:32:00.000Z",
                  cashGivenBackMinor: "365",
                  reasonCode: "CUSTOMER_REQUEST",
                },
              ],
              writeOff: null,
              paidOnlineByGuest: false,
            },
          },
        }),
      );
      await page.goto("/operations/orders");
      const opener = page.locator("li.order-row .order-row__open").first();
      if ((await opener.getAttribute("aria-expanded")) !== "true") await opener.click();
      const record = page.getByRole("region", { name: zh ? "记录" : "Record", exact: true });
      const when = zh ? "11月27日周五 01:32" : "Fri, Nov 27 01:32";
      const entries = record.locator("dd").filter({ hasText: /01.32/u });
      await expect(entries.first()).toBeVisible();
      for (const entry of await entries.all()) {
        // Read as before: the joiners are invisible and never read aloud.
        expect(
          (await entry.textContent())?.replace(/\u2060/gu, "").replace(/\u00a0/gu, " "),
        ).toContain(when);
        const lines = await entry.evaluate((node, text) => {
          const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
          for (let current = walker.nextNode(); current !== null; current = walker.nextNode()) {
            const data = (current as Text).data.replace(/\u2060/gu, "").replace(/\u00a0/gu, " ");
            const at = data.indexOf(text);
            if (at < 0) continue;
            // The raw offsets: count the joiners before and inside it.
            const raw = (current as Text).data;
            let start = 0;
            for (let seen = 0; seen < at; start += 1) if (raw[start] !== "\u2060") seen += 1;
            const range = document.createRange();
            range.setStart(current, start);
            range.setEnd(current, raw.length);
            return new Set(
              [...range.getClientRects()]
                .filter((rect) => rect.width > 0)
                .map((rect) => Math.round(rect.top)),
            ).size;
          }
          return -1;
        }, when);
        expect(lines, when).toBe(1);
      }
      await noSideways(page);
      await page.screenshot({
        path: `test-results-pow/b76-record-when-${language}-${width}.png`,
        fullPage: true,
      });
    });
