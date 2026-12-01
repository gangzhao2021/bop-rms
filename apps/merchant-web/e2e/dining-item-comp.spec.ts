import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { expectNoInternalText } from "./internal-text-guard";
import { accent, choiceLook, filledPrimaries } from "./tables-v3-look";

/**
 * WP-2423 item 8 ① segment 2 (Owner decision 2, Figma 45:315): on the Tables page a manager comps
 * or discounts a dish the kitchen started, before the table pays. Money, so it is confirmed with
 * the exact amount; the browser sends only the choice and a reason; the comp stays on the table.
 */
const id = (n: number) => "01909969-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const headers = { "cache-control": "no-store" };
const csrf = "a".repeat(43);

test("@production a manager discounts a started dish from the Tables page; only the choice is sent", async ({
  page,
}) => {
  const scope = {
    brandLabel: "Synthetic Brand",
    storeLabel: "Synthetic Store",
    storeReference: id(99),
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
          businessDate: "2026-10-27",
          storeStatus: "Open",
          freshness: "Current",
          dashboardAvailability: "UnavailableUntilWP1905",
          navigation: [
            {
              screenId: "DIN-FLOOR-BOARD",
              label: "Tables",
              href: "/operations/dining",
              permission: "dining.operate",
            },
          ],
        },
      },
    }),
  );
  await page.route("**/merchant/dining/tables", (route) =>
    route.fulfill({
      headers,
      json: {
        canOperateTables: false,
        canCloseSessions: true,
        canTransferHost: false,
        canCancelUnpaidRounds: true,
        canWriteOff: true,
        items: [
          {
            tableReference: id(70),
            stableLabel: "T3",
            areaCode: "MAIN",
            capacity: 4,
            lifecycle: "Published",
            operationalState: "Available",
            blockReasonCode: null,
            aggregateVersion: 2,
            currentDiningSessionReference: id(71),
            elapsedMinutes: 48,
            qrCodeValidUntil: "2027-04-12T13:00:00.000Z",
            paymentTiming: "PayLater",
            session: { phase: "Active", version: 3, orderReference: id(1) },
            staffRoundsAwaitingPayment: [],
            guestRoundsAwaitingPayment: [],
            roundsAwaitingAcceptance: [],
            staffCall: null,
          },
        ],
        nextAfterTableReference: null,
      },
    }),
  );
  const money = (amountMinor: string) => ({ amountMinor, currencyCode: "CAD" });
  const line = (n: number, name: string) => ({
    orderItemReference: id(200 + n),
    orderBatchReference: id(51),
    name,
    options: [],
    quantity: 1,
    customerNote: null,
    unitPrice: money("1000"),
    subtotal: money("1000"),
    discount: money("0"),
    tax: money("130"),
    fee: money("0"),
    total: money("1130"),
    canCancel: false,
    cancellation: null,
  });
  let discounted = false;
  const order = () => ({
    orderReference: id(1),
    orderNumber: "T-1",
    orderType: "DineIn",
    sourceChannel: "Qr",
    submittedAt: "2026-10-27T23:00:00.000Z",
    observedAt: "2026-10-27T23:40:00.000Z",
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
        // The kitchen started the fish; the tofu reached it but nobody marked it started, so it
        // can still come off the bill as well as be comped.
        unpaidRemovableItems: discounted ? [] : [id(201)],
        unpaidRemovedItems: [],
        compableItems: discounted ? [id(201)] : [id(201), id(202)],
        compedItems: discounted
          ? [{ orderItemReference: id(202), kind: "Percent", percent: 15, amountMinor: "169" }]
          : [],
      },
    ],
    canRequestAcceptance: false,
    // The table's bill (Payment's figure): 22.60, then 15 % off the fish. The whole bill's tax
    // (DEC-TAX-WHOLE-RECEIPT: 18.50 × 13% = 2.405 → 2.41) is a cent more than the dishes' own
    // (2.40), so v15 b16 (DEC-COMP-BILL-CENT): the discount takes off 1.69, exactly what the
    // bill goes down by, and the bill has no tax rounding left to say: 20.91.
    tableBill: discounted ? { totalMinor: "2091", paid: null } : { totalMinor: "2260", paid: null },
    currentPhase: "InProgress",
    currentVersion: 3,
    unfulfillable: null,
    pickupNotCollected: false,
    acceptBy: null,
    awaitingPayment: false,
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
        order: discounted ? { ...order(), tableBill: { totalMinor: "2091", paid: null } } : order(),
        lines: {
          items: [line(1, "Synthetic mapo tofu"), line(2, "Synthetic boiled fish")],
          totals: {
            subtotal: money("2000"),
            discount: money("0"),
            tax: money("260"),
            fee: money("0"),
            // v15 batch 9: an Order with comps keeps its Total as ordered; the bill's rounding,
            // worked out after the comps, is under them (tableBill.taxRoundingMinor).
            taxRounding: money("0"),
            total: money("2260"),
          },
        },
      },
    }),
  );
  const sent: Record<string, unknown>[] = [];
  // v15 b16 (DEC-COMP-BILL-CENT): the button names what the server will take off the bill, the
  // whole bill's tax cent included ($1.70, then $1.69 once the bill changed).
  const previews: Record<string, unknown>[] = [];
  let previewDown = false;
  let previewTotal = "170";
  // The first confirm finds the table changed (another comp, a dish taken off meanwhile).
  let refuseOnce = true;
  await page.route("**/merchant/orders/comp-items/preview", (route) => {
    previews.push(route.request().postDataJSON() as Record<string, unknown>);
    if (previewDown) return route.fulfill({ status: 503, headers, json: { error: "unavailable" } });
    return route.fulfill({
      headers,
      json: {
        status: "Preview",
        totalMinor: previewTotal,
        lines: [{ orderItemReference: id(202), amountMinor: previewTotal }],
      },
    });
  });
  await page.route("**/merchant/orders/comp-items", (route) => {
    sent.push(route.request().postDataJSON() as Record<string, unknown>);
    if (refuseOnce) {
      refuseOnce = false;
      previewTotal = "169";
      return route.fulfill({ status: 409, headers, json: { error: "conflict" } });
    }
    discounted = true;
    return route.fulfill({
      headers,
      json: {
        status: "Recorded",
        reductions: [
          {
            orderItemReference: id(202),
            kind: "Percent",
            percent: 15,
            amountMinor: "169",
            reasonCode: "LONG_WAIT",
            decidedAt: "2026-10-27T23:41:00.000Z",
          },
        ],
      },
    });
  });

  await page.goto("/operations/dining");
  await page.getByRole("button", { name: "Select T3", exact: true }).click();
  const details = page.getByRole("complementary", { name: "Selected table details" });
  await details.getByRole("button", { name: "Comp or discount" }).click();
  const group = details.getByRole("group", { name: "Comp or discount" });
  await group.getByLabel(/Synthetic boiled fish/u).check();
  const removableNote = group.getByRole("note").filter({ hasText: "hasn't marked" });
  await expect(removableNote).toHaveCount(0);
  // A dish the kitchen hasn't started may simply come off the bill instead: said before the comp.
  // (Batch 70: a comped dish can still come off later, by a manager, with its comp undone.)
  await group.getByLabel(/Synthetic mapo tofu/u).check();
  await expect(removableNote).toContainText(
    "The kitchen hasn't marked Synthetic mapo tofu started. If the guests may not want it, take it off the bill instead",
  );
  await group.getByLabel(/Synthetic mapo tofu/u).uncheck();
  await expect(removableNote).toHaveCount(0);
  // Nothing is sent without a reason; the amount is shown exactly before it is recorded. While
  // the amount can't be worked out (the connection dropped) nothing can be confirmed: staff are
  // told and work it out again, never shown a guess.
  previewDown = true;
  await group.getByRole("radio", { name: "Percent off" }).check();
  await group.getByRole("textbox", { name: "Percent off (1–99)" }).fill("15");
  await expect(group.getByRole("alert")).toHaveText(
    "We couldn't work out the amount. Check the connection, then try again.",
  );
  await expect(group.getByRole("button", { name: /Take .* off/u })).toHaveCount(0);
  previewDown = false;
  await group.getByRole("button", { name: "Work out the amount again" }).click();
  await expect(group.getByRole("button", { name: "Take $1.70 off" })).toBeDisabled();
  await group.getByRole("radio", { name: "Waited too long" }).check();
  // 15 % of 10.00 = 1.50 and its tax, as the server works it out on the whole bill.
  const first = group.getByRole("button", { name: "Take $1.70 off" });
  await expect(first).toBeEnabled();
  const confirm = group.getByRole("button", { name: "Take $1.69 off" });
  // The preview asks with the choice only: no reason, no reference, no amount. (b23: each dish is
  // also asked about alone, for its own figure.)
  expect(
    previews
      .filter((body) => JSON.stringify(body.orderItemReferences) === JSON.stringify([id(202)]))
      .at(-1),
  ).toEqual({
    orderReference: id(1),
    orderItemReferences: [id(202)],
    kind: "Percent",
    percent: 15,
    amountOffMinor: null,
  });
  await expect(group).toContainText("It can't be deleted.");
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.screenshot({ path: `test-results/dining-item-comp-${width}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    axe.violations
      .filter((v) => v.impact === "serious" || v.impact === "critical")
      .map((v) => v.id),
  ).toEqual([]);
  await first.click();
  // b63 (F36): what is recorded, said once more; Confirm records it.
  await expect(group.getByRole("alertdialog")).toHaveText(
    /^15% off Synthetic boiled fish · bill goes down \$1\.70 · Waited too long/u,
  );
  await group.getByRole("button", { name: "Confirm", exact: true }).click();
  // The bill changed meanwhile (the whole bill's tax cent now falls on this dish): refused,
  // nothing recorded, and the button is worked out again before the manager can confirm.
  await expect(group.getByRole("alert")).toHaveText(
    "This table changed since it was shown. Refresh it, then try again.",
  );
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await group.getByRole("button", { name: "Confirm", exact: true }).click();
  // The browser sends the choice, the reason and what the button showed — never an amount owed:
  // the server refuses a different amount as a changed table.
  const asked = {
    orderReference: id(1),
    orderItemReferences: [id(202)],
    kind: "Percent",
    percent: 15,
    amountOffMinor: null,
    reasonCode: "LONG_WAIT",
    operationReference: expect.stringMatching(/^[0-9a-f-]{36}$/u),
  };
  expect(sent).toEqual([
    { ...asked, expectedTotalMinor: "170" },
    { ...asked, expectedTotalMinor: "169" },
  ]);
  expect(sent[1]?.operationReference).not.toBe(sent[0]?.operationReference);
  // The discount stays on the table's order, with what came off.
  await expect(details.getByRole("list", { name: "Comps and discounts" })).toContainText(
    "Synthetic boiled fish · 15% off−$1.69",
  );
  // What is left to pay shows under it at once, before checkout.
  await expect(details.getByRole("list", { name: "Comps and discounts" })).toContainText(
    "Whole bill to pay after comps$20.91",
  );
  // b24 (live23): the mapo tofu can still be comped, so its button stays; the floor reread locks
  // the table panel while the confirm settles, and the focus still goes back to that button.
  await expect(details.getByRole("button", { name: "Comp or discount" })).toBeFocused();
  // v15 batch 9 (DEC-TAX-WHOLE-RECEIPT): the order's Total stays what was ordered ($22.60).
  // v15 b16 (DEC-COMP-BILL-CENT): $22.60 − $1.69 is the bill, $20.91: the discount took off
  // exactly what the bill went down by, so there is no separate "tax worked out again" cent.
  const tableOrder = details.getByRole("region", { name: "This table's order" });
  const comps = details.getByRole("list", { name: "Comps and discounts" });
  await expect(comps.getByRole("listitem")).toHaveText([
    "Synthetic boiled fish · 15% off−$1.69",
    "Whole bill to pay after comps$20.91",
  ]);
  await expect(tableOrder.locator(".order-lines-totals").first()).toContainText("Total$22.60");
  await expect(tableOrder.locator(".order-lines-totals").first()).not.toContainText("Tax rounding");
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await expect(comps).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    // v15 b11: each amount stays on one line ("−$1.70", never "−" alone over "$1.70"), even
    // beside a comp line as long as v15's ("Beef noodles (TEST) · 10% off · Goodwill · by You,
    // 18:34"): the words wrap, the amount does not.
    const amountLines = await comps.locator("li").evaluateAll((items) =>
      items.map((item) => {
        const [label, amount] = item.querySelectorAll(":scope > span");
        if (label === undefined || amount === undefined) return 0;
        const saved = label.textContent;
        label.textContent =
          "Synthetic boiled fish with chilli oil (TEST) · 15% off · Goodwill · by You, 18:34";
        const range = document.createRange();
        range.selectNodeContents(amount);
        const lines = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top)));
        label.textContent = saved;
        return lines.size;
      }),
    );
    expect(amountLines).toEqual([1, 1]);
    await page.screenshot({
      path: `test-results/dining-item-comp-rounding-${width}.png`,
      fullPage: true,
    });
  }
  await expectNoInternalText(page, ["Temporarily unavailable"]);
});

// v15 b17 (DEC-COMP-BILL-CENT): two $12.50 Beef noodles at 13 % are $14.13 each alone, but the
// whole bill's tax makes the comp $28.25. Each ticked dish shows what really comes off it, so the
// ticked dishes add up to the button, in English and Chinese.
for (const language of ["en", "zh-Hans"] as const)
  test(`@production the comp's ticked dishes add up to the button (${language})`, async ({
    page,
  }) => {
    const zh = language === "zh-Hans";
    if (zh)
      await page.addInitScript(() => {
        window.localStorage.setItem("bop.merchant.language", "zh-Hans");
      });
    const scope = {
      brandLabel: "Synthetic Brand",
      storeLabel: "Synthetic Store",
      storeReference: id(99),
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
            businessDate: "2026-10-27",
            storeStatus: "Open",
            freshness: "Current",
            dashboardAvailability: "UnavailableUntilWP1905",
            navigation: [
              {
                screenId: "DIN-FLOOR-BOARD",
                label: "Tables",
                href: "/operations/dining",
                permission: "dining.operate",
              },
            ],
          },
        },
      }),
    );
    await page.route("**/merchant/dining/tables", (route) =>
      route.fulfill({
        headers,
        json: {
          canOperateTables: false,
          canCloseSessions: true,
          canTransferHost: false,
          canCancelUnpaidRounds: true,
          canWriteOff: true,
          items: [
            {
              tableReference: id(70),
              stableLabel: "T3",
              areaCode: "MAIN",
              capacity: 4,
              lifecycle: "Published",
              operationalState: "Available",
              blockReasonCode: null,
              aggregateVersion: 2,
              currentDiningSessionReference: id(71),
              elapsedMinutes: 48,
              qrCodeValidUntil: "2027-04-12T13:00:00.000Z",
              paymentTiming: "PayLater",
              session: { phase: "Active", version: 3, orderReference: id(1) },
              staffRoundsAwaitingPayment: [],
              guestRoundsAwaitingPayment: [],
              roundsAwaitingAcceptance: [],
              staffCall: null,
            },
          ],
          nextAfterTableReference: null,
        },
      }),
    );
    const money = (amountMinor: string) => ({ amountMinor, currencyCode: "CAD" });
    const line = (n: number) => ({
      orderItemReference: id(200 + n),
      orderBatchReference: id(50 + n),
      name: "Synthetic beef noodles",
      options: [],
      quantity: 1,
      customerNote: null,
      unitPrice: money("1250"),
      subtotal: money("1250"),
      discount: money("0"),
      tax: money("163"),
      fee: money("0"),
      total: money("1413"),
      canCancel: false,
      cancellation: null,
    });
    const batch = (n: number) => ({
      orderBatchReference: id(50 + n),
      sequence: n,
      acceptanceStatus: "Accepted",
      canRequestAcceptance: false,
      canCancel: false,
      staffCancellation: null,
      canCancelItems: false,
      unpaidRemovableItems: [],
      unpaidRemovedItems: [],
      compableItems: [id(200 + n)],
      compedItems: [],
    });
    const order = {
      orderReference: id(1),
      orderNumber: "T-1",
      orderType: "DineIn",
      sourceChannel: "Qr",
      submittedAt: "2026-10-27T23:00:00.000Z",
      observedAt: "2026-10-27T23:40:00.000Z",
      initialBatchReference: id(51),
      batches: [batch(1), batch(2)],
      canRequestAcceptance: false,
      // DEC-TAX-WHOLE-RECEIPT: 25.00 × 13 % = 3.25 on the whole bill, a cent under the dishes' own.
      tableBill: { totalMinor: "2825", paid: null },
      currentPhase: "InProgress",
      currentVersion: 3,
      unfulfillable: null,
      pickupNotCollected: false,
      acceptBy: null,
      awaitingPayment: false,
    };
    await page.route("**/merchant/orders*", (route) =>
      route.fulfill({ headers, json: { items: [order], nextAfterOrderReference: null } }),
    );
    await page.route("**/merchant/orders/detail*", (route) =>
      route.fulfill({
        headers,
        json: {
          screenId: "OPS-ORDER-DETAIL",
          pickupContact: null,
          order,
          lines: {
            items: [line(1), line(2)],
            totals: {
              subtotal: money("2500"),
              discount: money("0"),
              tax: money("326"),
              fee: money("0"),
              taxRounding: money("-1"),
              total: money("2825"),
            },
          },
        },
      }),
    );
    await page.route("**/merchant/orders/comp-items/preview", (route) => {
      const asked = route.request().postDataJSON() as { orderItemReferences: string[] };
      const both = asked.orderItemReferences.length === 2;
      return route.fulfill({
        headers,
        json: {
          status: "Preview",
          totalMinor: both ? "2825" : "1413",
          lines: both
            ? [
                { orderItemReference: id(201), amountMinor: "1413" },
                { orderItemReference: id(202), amountMinor: "1412" },
              ]
            : asked.orderItemReferences.map((item) => ({
                orderItemReference: item,
                amountMinor: "1413",
              })),
        },
      });
    });

    await page.goto("/operations/dining");
    await page.getByRole("button", { name: zh ? "选择 T3" : "Select T3", exact: true }).click();
    const details = page.getByRole("complementary", {
      name: zh ? "所选桌台详情" : "Selected table details",
    });
    const title = zh ? "免单或折让" : "Comp or discount";
    // b23 review: at most one filled primary on the table's panel before the comp is opened.
    const shut = await filledPrimaries(details);
    expect(shut.length).toBeLessThanOrEqual(1);
    await details.getByRole("button", { name: title }).click();
    const group = details.getByRole("group", { name: title });
    const choices = group.locator(".pay-later-remove__lines label");
    // b23 (live22): each dish says what the bill goes down by if it alone is comped (the server's
    // figure, as the button and the take-off panel say it), never its order-time price.
    const down = (amount: string) =>
      zh ? `账单减 ${amount}（含税）` : `bill goes down ${amount} with tax`;
    await expect(choices).toHaveText([
      `1 × Synthetic beef noodles · ${down("$14.13")}`,
      `1 × Synthetic beef noodles · ${down("$14.13")}`,
    ]);
    // b23: the panel took the focus from the opener it replaced.
    await expect(group).toBeFocused();
    await choices.nth(0).getByRole("checkbox").check();
    await choices.nth(1).getByRole("checkbox").check();
    // What comes off each ticked dish together, from the server: $14.13 and $14.12, the button's
    // $28.25.
    await expect(choices).toHaveText([
      `1 × Synthetic beef noodles · ${down("$14.13")}`,
      `1 × Synthetic beef noodles · ${down("$14.12")}`,
    ]);
    await expect(
      group.getByRole("button", { name: zh ? "免单 $28.25" : "Comp $28.25" }),
    ).toBeVisible();
    // Unticked again: what the bill goes down by for it alone.
    await choices.nth(1).getByRole("checkbox").uncheck();
    await expect(choices).toHaveText([
      `1 × Synthetic beef noodles · ${down("$14.13")}`,
      `1 × Synthetic beef noodles · ${down("$14.13")}`,
    ]);
    const confirm = group.getByRole("button", { name: zh ? "免单 $14.13" : "Comp $14.13" });
    await expect(confirm).toBeVisible();
    // b23: with a reason the confirm is the filled primary, as the take-off's on every screen.
    await group.getByRole("radio", { name: zh ? "致歉/好意" : "Goodwill" }).check();
    await expect(confirm).toBeEnabled();
    expect(
      await confirm.evaluate((element) => {
        const style = getComputedStyle(element);
        return { background: style.backgroundColor, color: style.color };
      }),
    ).toEqual({ background: "rgb(31, 99, 224)", color: "rgb(255, 255, 255)" });
    // b23 review: the chosen "how much" and reason read as v3's chosen filter (accent words at
    // 600 over an accent line), the rest as plain words; never a black pill.
    const chips = group.locator(".table-checkout__method label");
    for (const index of Array.from({ length: await chips.count() }, (_, n) => n)) {
      const chip = chips.nth(index);
      const chosen = await chip.getByRole("radio").isChecked();
      expect(await choiceLook(chip)).toEqual(
        chosen
          ? { background: "rgba(0, 0, 0, 0)", color: accent, weight: "600", line: accent }
          : {
              background: "rgba(0, 0, 0, 0)",
              color: "rgb(23, 23, 23)",
              weight: "400",
              line: "rgba(0, 0, 0, 0)",
            },
      );
    }
    for (const width of [1440, 1024, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      // The comp's confirm is the step being taken: the panel's only filled primary.
      expect(await filledPrimaries(details)).toEqual([zh ? "免单 $14.13" : "Comp $14.13"]);
      await page.screenshot({
        path: `${process.env.B23_SHOTS ?? "test-results-b23/shots"}/tables-comp-${zh ? "zh-Hans" : "en"}-${width}.png`,
        fullPage: true,
      });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    // Cancel gives the focus back to the opener.
    await group.getByRole("button", { name: zh ? "取消" : "Cancel" }).click();
    await expect(details.getByRole("button", { name: title })).toBeFocused();
    expect(await filledPrimaries(details)).toEqual(shut);
    await expectNoInternalText(page, ["Temporarily unavailable"]);
  });
