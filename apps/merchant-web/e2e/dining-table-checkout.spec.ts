import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { expectNoInternalText } from "./internal-text-guard";
import { accent, choiceLook, filledPrimaries } from "./tables-v3-look";

/**
 * WP-2423 DEC-DINE-IN-PAY-LATER (DIN-FLOOR-BOARD): a pay-later table pays once at the end. Staff
 * start checkout from Tables, read the whole table's bill, choose the tip and take cash — rounded
 * to 5 cents, with the change shown — then see the table's receipt and close it as usual.
 */
const id = (n: number) => "01909969-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const headers = { "cache-control": "no-store" };
const csrf = "a".repeat(43);
const shots23 = process.env.B23_SHOTS ?? "test-results-b23/shots";

/**
 * b23 review (brief §2: one filled primary, for the step being taken): on Tables a panel-wide
 * accent-words rule outranked the primaries, so "Start checkout" and the payment buttons read as
 * words. At each step and width the table's panel has exactly that step's filled primary (none
 * while it can't be pressed), never a second one.
 */
async function onePrimary(page: Page, step: string, expected: readonly string[]) {
  const panel = page.getByRole("complementary", { name: "Selected table details" });
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    expect(await filledPrimaries(panel)).toEqual(expected);
    await page.screenshot({
      path: `${shots23}/tables-primary-${step}-${width}.png`,
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

const unpaidBill = (phase: "Active" | "Closing", version: number) => ({
  diningSessionReference: id(2),
  sessionPhase: phase,
  sessionVersion: version,
  paymentTiming: "PayLater",
  tableLabel: "T2",
  orderReference: id(3),
  rounds: [
    {
      roundNumber: 1,
      orderBatchReference: id(21),
      submissionReference: id(31),
      items: [
        {
          orderItemReference: id(901),
          quantity: 1,
          displayName: "Shoyu Ramen",
          subtotalMinor: "2003",
          totalMinor: "2263",
        },
      ],
      subtotalMinor: "2003",
      taxMinor: "260",
      totalMinor: "2263",
      paid: false,
    },
    {
      roundNumber: 2,
      orderBatchReference: id(22),
      submissionReference: id(32),
      items: [
        {
          orderItemReference: id(902),
          quantity: 1,
          displayName: "Gyoza",
          subtotalMinor: "1000",
          totalMinor: "1130",
        },
      ],
      subtotalMinor: "1000",
      taxMinor: "130",
      totalMinor: "1130",
      paid: false,
    },
  ],
  owed: { subtotalMinor: "3003", taxMinor: "390", totalMinor: "3393" },
  consistent: true,
  settlement: null,
});

async function floor(
  page: Page,
  state: { phase: "Active" | "Closing"; version: number },
  options: { canWriteOff?: boolean; timeZone?: string } = {},
) {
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
          selectedScope:
            options.timeZone === undefined ? scope : { ...scope, timeZone: options.timeZone },
          authorizedStores: [scope],
          businessDate: "2026-10-15",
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
        ...(options.canWriteOff ? { canWriteOff: true } : {}),
        items: [
          {
            tableReference: id(1),
            stableLabel: "T2",
            areaCode: "MAIN",
            capacity: 4,
            lifecycle: "Published",
            operationalState: "Available",
            blockReasonCode: null,
            aggregateVersion: 2,
            currentDiningSessionReference: id(2),
            elapsedMinutes: 55,
            qrCodeValidUntil: "2027-04-12T13:00:00.000Z",
            paymentTiming: "PayLater",
            session: { phase: state.phase, version: state.version, orderReference: id(3) },
            staffRoundsAwaitingPayment: [],
          },
        ],
        nextAfterTableReference: null,
      },
    }),
  );
  await page.route("**/merchant/dining/order-progress", (route) =>
    route.fulfill({
      headers,
      json: {
        orderReference: id(3),
        tableLabel: "T2",
        diningSessionReference: id(2),
        sessionPhase: state.phase,
        closureStatus: "Open",
        closureVersion: 0,
        currentOrderVersion: 4,
        sessionVersion: state.version,
        tableAssignmentVersion: 1,
        orderVersion: 4,
        phase: "Fulfilled",
        observedAt: "2026-10-15T19:00:00.000Z",
        // Every dish served.
        items: [21, 22].map((batch, index) => ({
          orderItemReference: id(100 + batch),
          orderBatchReference: id(batch),
          displayName: index === 0 ? "Shoyu Ramen" : "Gyoza",
          batchSequence: index + 1,
          itemOrdinal: 1,
          phase: "Fulfilled",
          orderedQuantity: 1,
          deliveredQuantity: 1,
          remainingQuantity: 0,
          itemServiceVersion: 1,
        })),
      },
    }),
  );
}

test("@production DEC-DINE-IN-PAY-LATER: staff start checkout, take cash rounded to 5 cents with change, and see the table's receipt", async ({
  page,
}) => {
  const state: { phase: "Active" | "Closing"; version: number } = { phase: "Active", version: 6 };
  await floor(page, state);
  let paid = false;
  const closing: Record<string, unknown>[] = [];
  const settles: Record<string, unknown>[] = [];
  await page.route("**/merchant/dining/closing", (route) => {
    const body = JSON.parse(route.request().postData() ?? "{}") as Record<string, unknown>;
    closing.push(body);
    // Begin starts checkout; Cancel takes the table back to ordering (DEC rule 3).
    state.phase = body.action === "Cancel" ? "Active" : "Closing";
    state.version += 1;
    return route.fulfill({
      headers: { ...headers, "content-type": "application/json" },
      body: JSON.stringify({
        status: "Applied",
        phase: state.phase,
        sessionVersion: state.version,
      }),
    });
  });
  await page.route("**/merchant/dining/table-close-plan", (route) =>
    route.fulfill({
      headers,
      json: {
        orderReference: id(3),
        diningSessionReference: id(2),
        orderVersion: 4,
        observedAt: "2026-10-15T19:00:00.000Z",
        rounds: [],
        closeBlockers: paid ? [] : ["ORDER_BALANCE_UNPAID"],
        totals: { onlineMinor: "0", cardMachineMinor: "0" },
      },
    }),
  );
  const paidBill = () => ({
    ...unpaidBill("Closing", 7),
    rounds: unpaidBill("Closing", 7).rounds.map((round) => ({ ...round, paid: true })),
    owed: { subtotalMinor: "0", taxMinor: "0", totalMinor: "0" },
    settlement: {
      method: "Cash",
      roundsMinor: "3393",
      tipMinor: "450",
      roundingMinor: "2",
      totalMinor: "3845",
      tenderedMinor: "5000",
      changeMinor: "1155",
      recordedAt: "2026-10-15T19:05:00.000Z",
      recordedAfterOutage: false,
    },
  });
  await page.route("**/merchant/dining/table-bill", (route) =>
    route.fulfill({ headers, json: paid ? paidBill() : unpaidBill(state.phase, state.version) }),
  );
  await page.route("**/merchant/dining/table-settle", (route) => {
    settles.push(JSON.parse(route.request().postData() ?? "{}") as Record<string, unknown>);
    paid = true;
    return route.fulfill({ headers, json: { status: "Recorded", bill: paidBill() } });
  });

  await page.goto("/operations/dining");
  await page.getByRole("button", { name: "Select T2", exact: true }).click();
  const checkout = page.getByRole("region", { name: "Checkout" });
  await expect(checkout).toContainText("This table pays once at the end.");
  await onePrimary(page, "start-checkout", ["Start checkout"]);
  await checkout.getByRole("button", { name: "Start checkout" }).click();
  expect(closing[0]).toMatchObject({
    action: "Begin",
    diningSessionReference: id(2),
    expectedSessionVersion: 6,
  });

  // The guests want more after all: checkout is cancelled and the table orders again.
  await expect(checkout.getByText("Round 1")).toBeVisible();
  await checkout.getByRole("button", { name: "Cancel checkout" }).click();
  await expect(checkout.getByRole("button", { name: "Start checkout" })).toBeVisible();
  expect(closing[1]).toMatchObject({ action: "Cancel", expectedSessionVersion: 7 });
  await checkout.getByRole("button", { name: "Start checkout" }).click();
  expect(closing[2]).toMatchObject({ action: "Begin", expectedSessionVersion: 8 });

  // The whole table's bill, round by round, then subtotal, tax and total.
  await expect(checkout.getByText("Round 1")).toBeVisible();
  await expect(checkout).toContainText("Shoyu Ramen");
  await expect(checkout).toContainText("Gyoza");
  await expect(checkout).toContainText("$33.93");
  // Not paid: the table can't be closed yet.
  await expect(page.getByRole("button", { name: "Close table T2", exact: true })).toHaveCount(0);

  // WP-2423 item 8 ① (Owner 2026-10-27): no tip is chosen for the guests; staff ask first.
  await expect(checkout.getByRole("radio", { name: /15%/u })).not.toBeChecked();
  await expect(checkout.getByRole("radio", { name: "No tip" })).not.toBeChecked();
  await expect(
    checkout.getByRole("button", { name: "Choose a tip to take payment" }),
  ).toBeDisabled();
  await onePrimary(page, "choose-tip", []);
  await checkout.getByRole("radio", { name: /15%/u }).check();
  await checkout.getByRole("radio", { name: "Cash" }).check();
  // 33.93 + tip 4.50 = 38.43 → 38.45 in cash.
  await expect(checkout.getByText("Cash total $38.45 (rounded to 5 cents)")).toBeVisible();
  await checkout.getByRole("textbox", { name: "Cash received" }).fill("50");
  await expect(checkout.getByText("Change $11.55")).toBeVisible();
  await onePrimary(page, "take-cash", ["Cash received · $38.45"]);
  // "Temporarily unavailable" is the Tables state filter's own wording.
  await expectNoInternalText(page, ["Temporarily unavailable"]);
  await checkout.getByRole("button", { name: "Cash received · $38.45" }).click();
  // Money is confirmed: cash due (rounded), received and change, once more, before it is recorded.
  const confirm = checkout.getByRole("alertdialog", { name: "Confirm the payment" });
  await expect(confirm).toContainText("Cash due (rounded to 5 cents)$38.45");
  await expect(confirm).toContainText("Cash received$50.00");
  await expect(confirm).toContainText("Change to give$11.55");
  expect(settles).toEqual([]);
  await onePrimary(page, "confirm-cash", ["Confirm $38.45 cash received"]);
  await page.screenshot({ path: "test-results/dining-table-checkout-confirm.png", fullPage: true });
  await confirm.getByRole("button", { name: "Confirm $38.45 cash received" }).click();
  // The browser sends intent only: method, tip choice and the cash handed over. The server prices
  // the payment; the bill staff saw goes along only to be checked (refused if it changed since).
  expect(settles).toEqual([
    {
      operationReference: expect.stringMatching(/^[0-9a-f-]{36}$/u),
      diningSessionReference: id(2),
      method: "Cash",
      tip: { kind: "Percent", percent: 15 },
      tenderedMinor: "5000",
      slipReference: null,
      recordedAfterOutage: false,
      takenAt: null,
      owedMinor: "3393",
    },
  ]);
  // One receipt for the whole table: tip, cash rounding, total, how it was paid and the change.
  const receipt = checkout.getByLabel("Paid bill for table T2");
  await expect(receipt).toContainText("Cash rounding");
  await expect(receipt).toContainText("$38.45");
  await expect(receipt).toContainText("$11.55");
  await expect(checkout.getByRole("button", { name: "Print paid bill" })).toBeVisible();
  // v15 batch 7 (M50): printed, the paid bill starts at the top of the page — even from the
  // scrolled side panel at 1440/1024 — and says the Store, the table, when and every dish; the
  // Store/table header and dish list are for paper only.
  await expect(receipt.getByText("Synthetic Store")).toBeHidden();
  await page.evaluate(() => {
    (window as unknown as { printed: number }).printed = 0;
    window.print = () => {
      (window as unknown as { printed: number }).printed += 1;
    };
  });
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.evaluate(() => {
      const aside = document.querySelector(".dining-session-detail");
      if (aside !== null) aside.scrollTop = aside.scrollHeight;
      window.scrollTo(0, document.body.scrollHeight);
    });
    await checkout.getByRole("button", { name: "Print paid bill" }).click();
    await page.emulateMedia({ media: "print" });
    const printed = await page.evaluate(() => {
      const root = document.querySelector("[data-print-root]");
      const rect = root?.getBoundingClientRect();
      return {
        top: rect === undefined ? null : rect.top + window.scrollY,
        height: rect?.height ?? 0,
        text: root instanceof HTMLElement ? root.innerText : "",
        printing: document.body.getAttribute("data-printing"),
        bottom: rect === undefined ? 0 : rect.bottom + window.scrollY,
        pageHeight: document.documentElement.scrollHeight,
        windowHeight: window.innerHeight,
      };
    });
    expect(printed.printing).toBe("table-bill");
    expect(printed.top).not.toBeNull();
    expect(printed.top as number).toBeGreaterThanOrEqual(0);
    expect(printed.top as number).toBeLessThan(80);
    expect(printed.height).toBeGreaterThan(100);
    // Nothing but the bill is laid out: no blank pages after it.
    expect(printed.pageHeight).toBeLessThanOrEqual(
      Math.max(printed.windowHeight, printed.bottom + 100),
    );
    for (const words of ["Synthetic Store", "Table T2", "Paid ", "1 × Shoyu Ramen", "1 × Gyoza"])
      expect(printed.text).toContain(words);
    expect(printed.text).toContain("Total paid");
    expect(printed.text).not.toContain("Print paid bill");
    expect(printed.text).not.toContain("Close the table when the guests have left");
    await page.screenshot({ path: `test-results/dining-table-paid-bill-print-${width}.png` });
    await page.emulateMedia({ media: "screen" });
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  }
  expect(await page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(3);
  await page.setViewportSize({ width: 1440, height: 900 });
  // A paid table never goes back to ordering: no Cancel checkout.
  await expect(checkout.getByRole("button", { name: "Cancel checkout" })).toHaveCount(0);
  // Paid in full and every dish served: the table can now be closed as usual.
  await expect(page.getByRole("button", { name: "Close table T2", exact: true })).toBeVisible();

  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.screenshot({
      path: `test-results/dining-table-checkout-${width}.png`,
      fullPage: true,
    });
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
});

test("@production the printed paid bill adds up: each dish less its comp or discount comes to the Subtotal", async ({
  page,
}) => {
  const state: { phase: "Active" | "Closing"; version: number } = {
    phase: "Closing",
    version: 7,
  };
  await floor(page, state);
  await page.route("**/merchant/dining/table-close-plan", (route) =>
    route.fulfill({
      headers,
      json: {
        orderReference: id(3),
        diningSessionReference: id(2),
        orderVersion: 4,
        observedAt: "2026-10-15T19:00:00.000Z",
        rounds: [],
        closeBlockers: [],
        totals: { onlineMinor: "0", cardMachineMinor: "0" },
      },
    }),
  );
  // Two $12.50 dishes at a 13 % TEST tax: one comped in full ($14.13 with tax), one 10 % off
  // ($1.25 before tax, $1.41 with it). The round is $11.25 after comps, $1.47 tax.
  const bill = unpaidBill("Closing", 7);
  await page.route("**/merchant/dining/table-bill", (route) =>
    route.fulfill({
      headers,
      json: {
        ...bill,
        rounds: [
          {
            ...bill.rounds[0],
            items: [
              {
                orderItemReference: id(901),
                quantity: 1,
                displayName: "Synthetic noodles",
                subtotalMinor: "1250",
                totalMinor: "0",
                reduction: { kind: "Comp", percent: null, amountMinor: "1413", netMinor: "1250" },
              },
              {
                orderItemReference: id(903),
                quantity: 1,
                displayName: "Synthetic dumplings",
                subtotalMinor: "1250",
                totalMinor: "1272",
                reduction: { kind: "Percent", percent: 10, amountMinor: "141", netMinor: "125" },
              },
            ],
            subtotalMinor: "1125",
            taxMinor: "147",
            totalMinor: "1272",
            taxRoundingMinor: "0",
            paid: true,
          },
        ],
        taxRoundingMinor: "0",
        owed: { subtotalMinor: "0", taxMinor: "0", totalMinor: "0" },
        tips: { enabled: false, tierPercents: [12, 18, 20] },
        settlement: {
          method: "CardMachine",
          roundsMinor: "1272",
          tipMinor: "0",
          roundingMinor: "0",
          totalMinor: "1272",
          tenderedMinor: null,
          changeMinor: null,
          recordedAt: "2026-10-15T19:05:00.000Z",
          recordedAfterOutage: false,
        },
      },
    }),
  );
  await page.goto("/operations/dining");
  await page.getByRole("button", { name: "Select T2", exact: true }).click();
  const checkout = page.getByRole("region", { name: "Checkout" });
  await expect(checkout.getByRole("button", { name: "Print paid bill" })).toBeVisible();
  await page.evaluate(() => {
    window.print = () => undefined;
  });
  await checkout.getByRole("button", { name: "Print paid bill" }).click();
  await page.emulateMedia({ media: "print" });
  const paper = await page.evaluate(() => {
    const cents = (text: string) => {
      const found = /(−?)\$(\d+)\.(\d\d)/u.exec(text);
      if (found === null) return null;
      const value = Number(found[2]) * 100 + Number(found[3]);
      return found[1] === "−" ? -value : value;
    };
    const lines = [...document.querySelectorAll(".table-receipt__dishes > li")].map((li) => ({
      dish: cents((li.children[1] as HTMLElement).innerText),
      off: li.children[2] === undefined ? 0 : cents((li.children[2] as HTMLElement).innerText),
    }));
    const subtotal = [...document.querySelectorAll(".table-receipt dt")].find(
      (dt) => (dt as HTMLElement).innerText === "Subtotal",
    )?.nextElementSibling as HTMLElement | undefined;
    return {
      lines,
      subtotal: subtotal === undefined ? null : cents(subtotal.innerText),
      text: (document.querySelector("[data-print-root]") as HTMLElement | null)?.innerText ?? "",
    };
  });
  expect(paper.lines).toEqual([
    { dish: 1250, off: -1250 },
    { dish: 1250, off: -125 },
  ]);
  expect(paper.subtotal).toBe(1125);
  expect(paper.lines.reduce((sum, line) => sum + (line.dish ?? 0) + (line.off ?? 0), 0)).toBe(
    paper.subtotal,
  );
  expect(paper.text).toContain("Total paid");
  expect(paper.text).toContain("$12.72");
  await page.emulateMedia({ media: "screen" });
});

test("@production the paid bill states one tax, the bill's own: $2.93 on $22.50, no separate rounding", async ({
  page,
}) => {
  const state: { phase: "Active" | "Closing"; version: number } = {
    phase: "Closing",
    version: 7,
  };
  await floor(page, state);
  await page.route("**/merchant/dining/table-close-plan", (route) =>
    route.fulfill({
      headers,
      json: {
        orderReference: id(3),
        diningSessionReference: id(2),
        orderVersion: 4,
        observedAt: "2026-10-15T19:00:00.000Z",
        rounds: [],
        closeBlockers: [],
        totals: { onlineMinor: "0", cardMachineMinor: "0" },
      },
    }),
  );
  // v15 batch 9 live finding (P7 C): 2 × $12.50, then 1 × $12.50, at a 13 % TEST tax. The second
  // round was comped; 10 % came off the first ($2.50 and $0.33 of its tax). The rounds were then
  // charged $2.92 of tax, and the bill's tax is round(22.50 × 13 %) = $2.93: the round's tax holds
  // that cent (its share of the bill's tax rounding).
  const bill = unpaidBill("Closing", 7);
  await page.route("**/merchant/dining/table-bill", (route) =>
    route.fulfill({
      headers,
      json: {
        ...bill,
        rounds: [
          {
            ...bill.rounds[0],
            items: [
              {
                orderItemReference: id(911),
                quantity: 2,
                displayName: "Synthetic noodles",
                subtotalMinor: "2500",
                totalMinor: "2542",
                reduction: { kind: "Percent", percent: 10, amountMinor: "283", netMinor: "250" },
              },
            ],
            subtotalMinor: "2250",
            taxMinor: "293",
            totalMinor: "2543",
            taxRoundingMinor: "1",
            paid: true,
          },
          {
            ...bill.rounds[1],
            items: [
              {
                orderItemReference: id(912),
                quantity: 1,
                displayName: "Synthetic noodles",
                subtotalMinor: "1250",
                totalMinor: "0",
                reduction: { kind: "Comp", percent: null, amountMinor: "1413", netMinor: "1250" },
              },
            ],
            subtotalMinor: "0",
            taxMinor: "0",
            totalMinor: "0",
            taxRoundingMinor: "0",
            paid: true,
          },
        ],
        taxRoundingMinor: "1",
        owed: { subtotalMinor: "0", taxMinor: "0", totalMinor: "0" },
        tips: { enabled: false, tierPercents: [12, 18, 20] },
        settlement: {
          method: "CardMachine",
          roundsMinor: "2543",
          tipMinor: "0",
          roundingMinor: "0",
          totalMinor: "2543",
          tenderedMinor: null,
          changeMinor: null,
          recordedAt: "2026-10-15T19:05:00.000Z",
          recordedAfterOutage: false,
        },
      },
    }),
  );
  await page.goto("/operations/dining");
  await page.getByRole("button", { name: "Select T2", exact: true }).click();
  const checkout = page.getByRole("region", { name: "Checkout" });
  const receipt = checkout.getByLabel("Paid bill for table T2");
  await expect(receipt).toContainText("Subtotal$22.50");
  await expect(receipt).toContainText("Tax$2.93");
  await expect(receipt).not.toContainText("Tax rounding");
  await expect(receipt).toContainText("Total paid$25.43");
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await expect(receipt).toContainText("Tax$2.93");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.screenshot({ path: `test-results/paid-bill-one-tax-${width}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => {
    window.print = () => undefined;
  });
  await checkout.getByRole("button", { name: "Print paid bill" }).click();
  await page.emulateMedia({ media: "print" });
  const paper = await page.evaluate(
    () => (document.querySelector("[data-print-root]") as HTMLElement | null)?.innerText ?? "",
  );
  expect(paper).toContain("$2.93");
  expect(paper).not.toContain("$2.92");
  expect(paper).not.toContain("Tax rounding");
  await page.emulateMedia({ media: "screen" });
});

test("@production DEC-DINE-IN-PAY-LATER: a table the guests left without paying shows it was written off and offers no payment", async ({
  page,
}) => {
  const state: { phase: "Active" | "Closing"; version: number } = {
    phase: "Closing",
    version: 7,
  };
  await floor(page, state);
  await page.route("**/merchant/dining/table-close-plan", (route) =>
    route.fulfill({
      headers,
      json: {
        orderReference: id(3),
        diningSessionReference: id(2),
        orderVersion: 4,
        observedAt: "2026-10-15T19:00:00.000Z",
        rounds: [],
        closeBlockers: [],
        totals: { onlineMinor: "0", cardMachineMinor: "0" },
      },
    }),
  );
  await page.route("**/merchant/dining/table-bill", (route) =>
    route.fulfill({
      headers,
      json: {
        ...unpaidBill("Closing", 7),
        writeOff: { amountMinor: "3393", decidedAt: "2026-10-15T19:05:00.000Z" },
      },
    }),
  );
  await page.goto("/operations/dining");
  await page.getByRole("button", { name: "Select T2", exact: true }).click();
  const checkout = page.getByRole("region", { name: "Checkout" });
  await expect(checkout.getByRole("heading", { name: "Written off" })).toBeVisible();
  await expect(checkout).toContainText("$33.93 was written off");
  // Nothing to take, no second decision and no way back to ordering.
  await expect(checkout.getByRole("radio", { name: "Cash" })).toHaveCount(0);
  await expect(checkout.getByRole("button", { name: "Guests left without paying" })).toHaveCount(0);
  await expect(checkout.getByRole("button", { name: "Cancel checkout" })).toHaveCount(0);
  await expectNoInternalText(page, ["Temporarily unavailable"]);
});

// A phone joined after the table was shown: the refused start reads the table again and tries once
// more as a new operation at the new version (live check 2026-11-03: it took a second tap).
test("@production staff can start checkout after a phone joined the table", async ({ page }) => {
  const state: { phase: "Active" | "Closing"; version: number } = { phase: "Active", version: 6 };
  await floor(page, state);
  const closing: Record<string, unknown>[] = [];
  await page.route("**/merchant/dining/closing", (route) => {
    const body = JSON.parse(route.request().postData() ?? "{}") as Record<string, unknown>;
    closing.push(body);
    if (body.expectedSessionVersion !== state.version)
      return route.fulfill({ status: 409, headers, json: { error: "version_conflict" } });
    state.phase = "Closing";
    state.version += 1;
    return route.fulfill({
      headers: { ...headers, "content-type": "application/json" },
      body: JSON.stringify({
        status: "Applied",
        phase: state.phase,
        sessionVersion: state.version,
      }),
    });
  });
  await page.route("**/merchant/dining/table-bill", (route) =>
    route.fulfill({ headers, json: unpaidBill(state.phase, state.version) }),
  );

  await page.goto("/operations/dining");
  await page.getByRole("button", { name: "Select T2", exact: true }).click();
  const checkout = page.getByRole("region", { name: "Checkout" });
  const start = checkout.getByRole("button", { name: "Start checkout" });
  await expect(start).toBeVisible();
  state.version = 7;
  await start.click();
  // No second tap and no message: the refusal was only about the phone that joined.
  await expect.poll(() => closing.length).toBe(2);
  await expect(page.getByText("This table changed since it was shown.")).toHaveCount(0);
  await expect(checkout.getByText("Round 1")).toBeVisible();
  const last = closing.at(-1) as Record<string, unknown>;
  expect(last).toMatchObject({ action: "Begin", expectedSessionVersion: 7 });
  expect(last.operationReference).not.toBe(closing[0]?.operationReference);
  expect(state.phase).toBe("Closing");
});

// WP-2423 item 8 ⑦ (Owner decision 11): with tips off, staff are asked no tip and the payment is
// recorded with none; the Store's own percentages are offered while tips are on.
test("@production a store with tips off takes the table's payment with no tip", async ({
  page,
}) => {
  const state: { phase: "Active" | "Closing"; version: number } = {
    phase: "Closing",
    version: 7,
  };
  await floor(page, state);
  await page.route("**/merchant/dining/table-close-plan", (route) =>
    route.fulfill({
      headers,
      json: {
        orderReference: id(3),
        diningSessionReference: id(2),
        orderVersion: 4,
        observedAt: "2026-10-15T19:00:00.000Z",
        rounds: [],
        closeBlockers: ["ORDER_BALANCE_UNPAID"],
        totals: { onlineMinor: "0", cardMachineMinor: "0" },
      },
    }),
  );
  let tips = { enabled: true, tierPercents: [12, 18, 20] };
  await page.route("**/merchant/dining/table-bill", (route) =>
    route.fulfill({ headers, json: { ...unpaidBill("Closing", 7), tips } }),
  );
  const sent: Record<string, unknown>[] = [];
  await page.route("**/merchant/dining/table-settle", (route) => {
    sent.push(route.request().postDataJSON() as Record<string, unknown>);
    return route.fulfill({ headers, status: 409, json: { error: "tips_off" } });
  });
  await page.goto("/operations/dining");
  await page.getByRole("button", { name: "Select T2", exact: true }).click();
  const checkout = page.getByRole("region", { name: "Checkout" });
  const tip = checkout.getByRole("group", { name: "Tip" });
  await expect(tip.getByRole("radio", { name: /^12% · /u })).toBeVisible();
  await expect(tip.getByRole("radio", { name: /^15%/u })).toHaveCount(0);
  // Tips turned off meanwhile: refused, the bill is read again and no tip is asked.
  await tip.getByRole("radio", { name: /^20% · /u }).check();
  await checkout.getByRole("radio", { name: "Card machine" }).check();
  tips = { enabled: false, tierPercents: [12, 18, 20] };
  await checkout.getByRole("button", { name: /^Paid on card machine · /u }).click();
  await checkout
    .getByRole("alertdialog", { name: "Confirm the payment" })
    .getByRole("button", { name: /^Confirm /u })
    .click();
  expect(sent[0]).toMatchObject({ tip: { kind: "Percent", percent: 20 } });
  await expect(checkout).toContainText(
    "Tips are turned off for this store, so nothing was recorded.",
  );
  await expect(tip).toBeHidden();
  // With no tip to choose, the payment is the bill as it stands.
  await expect(
    checkout.getByRole("button", { name: "Paid on card machine · $33.93" }),
  ).toBeEnabled();
  await expectNoInternalText(page, ["Temporarily unavailable"]);
});

// Batch 69 (polish backlog, the fb685f722 CI race): the bill is read every 5 s while it is unpaid.
// A read sent just before staff confirm the payment and answered after it carries the older,
// unpaid bill; it must not replace the paid bill the payment answered with.
test("@production a bill read sent before the payment and answered after it never shows the table unpaid again", async ({
  page,
}) => {
  await floor(page, { phase: "Closing", version: 7 });
  await page.route("**/merchant/dining/table-close-plan", (route) =>
    route.fulfill({
      headers,
      json: {
        orderReference: id(3),
        diningSessionReference: id(2),
        orderVersion: 4,
        observedAt: "2026-10-15T19:00:00.000Z",
        rounds: [],
        closeBlockers: [],
        totals: { onlineMinor: "0", cardMachineMinor: "0" },
      },
    }),
  );
  const paidBill = {
    ...unpaidBill("Closing", 7),
    rounds: unpaidBill("Closing", 7).rounds.map((round) => ({ ...round, paid: true })),
    owed: { subtotalMinor: "0", taxMinor: "0", totalMinor: "0" },
    settlement: {
      method: "CardMachine",
      roundsMinor: "3393",
      tipMinor: "0",
      roundingMinor: "0",
      totalMinor: "3393",
      tenderedMinor: null,
      changeMinor: null,
      recordedAt: "2026-10-15T19:05:00.000Z",
      recordedAfterOutage: false,
    },
  };
  let recorded = false;
  let hold = false;
  const held: (() => Promise<void>)[] = [];
  await page.route("**/merchant/dining/table-bill", (route) => {
    // What the server held when the read arrived: a held read was sent before the payment.
    const json = recorded ? paidBill : unpaidBill("Closing", 7);
    if (!hold) return route.fulfill({ headers, json });
    held.push(() => route.fulfill({ headers, json }));
    return undefined;
  });
  await page.route("**/merchant/dining/table-settle", (route) => {
    recorded = true;
    return route.fulfill({ headers, json: { status: "Recorded", bill: paidBill } });
  });
  await page.goto("/operations/dining");
  await page.getByRole("button", { name: "Select T2", exact: true }).click();
  const checkout = page.getByRole("region", { name: "Checkout" });
  await checkout.getByRole("radio", { name: "No tip" }).check();
  await checkout.getByRole("radio", { name: "Card machine" }).check();
  await checkout.getByRole("button", { name: "Paid on card machine · $33.93" }).click();
  const confirm = checkout.getByRole("alertdialog", { name: "Confirm the payment" });
  await expect(confirm).toBeVisible();
  // The bill reads sent now (the 5 s one among them) are on their way, their answers not yet
  // back, as staff confirm.
  hold = true;
  await page.waitForTimeout(6_000);
  expect(held.length).toBeGreaterThan(0);
  hold = false;
  await confirm.getByRole("button", { name: /^Confirm /u }).click();
  const receipt = checkout.getByLabel("Paid bill for table T2");
  await expect(receipt).toContainText("$33.93");
  // The older reads answer now, with the bill as it was before the payment.
  for (const answer of held.splice(0)) await answer();
  await page.waitForTimeout(500);
  // Still paid, at once (the next read would put it right only seconds later): no payment to take
  // and no going back to ordering.
  const now = await checkout.innerText();
  expect(now).not.toContain("How the table pays");
  expect(now).not.toContain("Cancel checkout");
  expect(now).toContain("Print paid bill");
});

// Batch 43 (v15 Fireside Hotpot, published Tip Off): after both guests paid their even part on
// their phones, the staff paid summary — and the paper "Print paid bill" gives the guests — read
// "Tip $0.00" at a store that takes no tips; so did the Cash / Card machine review. With tips off
// and no tip taken there is no Tip line; a tip actually taken is always shown.
for (const language of ["en", "zh-Hans"] as const)
  test(`@production batch 43: a tips-off store's paid bill and payment review carry no Tip line (${language})`, async ({
    page,
  }) => {
    const zh = language === "zh-Hans";
    if (zh)
      await page.addInitScript(() => {
        try {
          window.localStorage.setItem("bop.merchant.language", "zh-Hans");
        } catch {
          /* the page falls back to English */
        }
      });
    const tipWord = zh ? "小费" : "Tip";
    await floor(page, { phase: "Closing", version: 7 });
    await page.route("**/merchant/dining/table-close-plan", (route) =>
      route.fulfill({
        headers,
        json: {
          orderReference: id(3),
          diningSessionReference: id(2),
          orderVersion: 4,
          observedAt: "2026-10-15T19:00:00.000Z",
          rounds: [],
          closeBlockers: [],
          totals: { onlineMinor: "4854", cardMachineMinor: "0" },
        },
      }),
    );
    // The v15 shape: split evenly in two, each part paid online with tip 0, tips off.
    const { splitBillFixture } = await import("../src/table-split.fixtures.js");
    const onlinePart = (partNumber: number, tipMinor: string, totalMinor: string) => ({
      partNumber,
      amountMinor: "2427",
      subtotalMinor: "2148",
      taxMinor: "279",
      roundNumbers: [1, 2],
      dishes: [],
      payment: {
        method: "Online",
        tipMinor,
        roundingMinor: "0",
        totalMinor,
        tenderedMinor: null,
        changeMinor: null,
        recordedAt: "2026-11-21T18:4" + partNumber + ":00.000Z",
        recordedAfterOutage: false,
      },
      guestPaying: false,
    });
    const paidBill = (tipMinor: string) => {
      const bill = {
        ...splitBillFixture(),
        diningSessionReference: id(2),
        orderReference: id(3),
        owed: { subtotalMinor: "0", taxMinor: "0", totalMinor: "0" },
        tips: { enabled: false, tierPercents: [12, 18, 20] },
      } as Record<string, unknown>;
      bill.split = {
        mode: "Even",
        stale: false,
        dishChoices: [],
        paidParts: 2,
        paidInFull: true,
        remainingMinor: "0",
        parts: [
          onlinePart(1, "0", "2427"),
          onlinePart(2, tipMinor, String(2427 + Number(tipMinor))),
        ],
      };
      return bill;
    };
    let bill: Record<string, unknown> = paidBill("0");
    await page.route("**/merchant/dining/table-bill", (route) =>
      route.fulfill({ headers, json: bill }),
    );
    const receiptTerms = () =>
      page.evaluate(() =>
        [...document.querySelectorAll(".table-receipt dt")].map((dt) => dt.textContent ?? ""),
      );
    await page.goto("/operations/dining");
    await page.getByRole("button", { name: zh ? "选择 T2" : "Select T2", exact: true }).click();
    const checkout = page.getByRole("region", { name: zh ? "结账" : "Checkout" });
    const print = checkout.getByRole("button", { name: zh ? "打印已付账单" : "Print paid bill" });
    await expect(print).toBeVisible();
    expect(await receiptTerms()).toContain(zh ? "实付合计" : "Total paid");
    expect(await receiptTerms()).not.toContain(tipWord);
    await page.evaluate(() => {
      window.print = () => undefined;
    });
    await print.click();
    await page.emulateMedia({ media: "print" });
    const paper = await page.evaluate(
      () => (document.querySelector("[data-print-root]") as HTMLElement | null)?.innerText ?? "",
    );
    expect(paper).toContain("$48.54");
    expect(paper).not.toContain(tipWord);
    await page.emulateMedia({ media: "screen" });
    for (const width of [1440, 1024, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      await page.screenshot({
        path: test.info().outputPath(`b43-tips-off-paid-${language}-${width}.png`),
        fullPage: true,
      });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    // A tip a guest did give (taken before tips were turned off) is still on the paper.
    bill = paidBill("300");
    await page.reload();
    await page.getByRole("button", { name: zh ? "选择 T2" : "Select T2", exact: true }).click();
    await expect(print).toBeVisible();
    expect(await receiptTerms()).toContain(tipWord);
    await expect(checkout.locator(".table-receipt")).toContainText("$3.00");
    // The staff Cash / Card machine review at the same store: Table, Bill, no Tip line.
    bill = {
      ...unpaidBill("Closing", 7),
      tips: { enabled: false, tierPercents: [12, 18, 20] },
    };
    await page.reload();
    await page.getByRole("button", { name: zh ? "选择 T2" : "Select T2", exact: true }).click();
    await checkout.getByRole("radio", { name: zh ? "现金" : "Cash" }).check();
    await checkout.getByRole("textbox", { name: zh ? "实收现金" : "Cash received" }).fill("40");
    await checkout
      .getByRole("button", { name: zh ? "已收现金 · $33.95" : "Cash received · $33.95" })
      .click();
    const confirm = checkout.getByRole("alertdialog", {
      name: zh ? "确认收款" : "Confirm the payment",
    });
    await expect(confirm).toBeVisible();
    const terms = await confirm.locator("dt").allTextContents();
    expect(terms).toContain(zh ? "账单" : "Bill");
    expect(terms).not.toContain(tipWord);
    await expectNoInternalText(page, ["Temporarily unavailable"]);
  });

// WP-2423 (v15 fabf0261, Hotpot PC 9): a table paid on paper is entered with its slip's time. A
// date other than today and a time a little before the last round was ordered are warned about
// (a card machine's clock drifts); a time well before it is refused by the server, and staff
// correct it in the paid-at field, where the refusal is said.
test("@production a table's paper paid-at is checked against when it ordered, and corrected where it is refused", async ({
  page,
}) => {
  const state: { phase: "Active" | "Closing"; version: number } = {
    phase: "Closing",
    version: 7,
  };
  await floor(page, state, { timeZone: "America/Toronto" });
  await page.route("**/merchant/dining/table-close-plan", (route) =>
    route.fulfill({
      headers,
      json: {
        orderReference: id(3),
        diningSessionReference: id(2),
        orderVersion: 4,
        observedAt: "2026-10-15T19:00:00.000Z",
        rounds: [],
        closeBlockers: ["ORDER_BALANCE_UNPAID"],
        totals: { onlineMinor: "0", cardMachineMinor: "0" },
      },
    }),
  );
  const minute = 60_000;
  // A fixed afternoon in the Store's zone: minutes before it are the same business day, so the
  // check never meets midnight (a run just after 00:00 read "not today" on 2026-11-18).
  const now = Date.parse("2026-10-15T19:00:00.000Z");
  await page.clock.install({ time: new Date(now) });
  const lastRoundAt = now - 20 * minute;
  const bill = unpaidBill("Closing", 7);
  const liveBill = {
    ...bill,
    rounds: [
      { ...bill.rounds[0], liveOrderedAt: new Date(now - 50 * minute).toISOString() },
      { ...bill.rounds[1], liveOrderedAt: new Date(lastRoundAt).toISOString() },
    ],
  };
  await page.route("**/merchant/dining/table-bill", (route) =>
    route.fulfill({ headers, json: liveBill }),
  );
  const sent: Record<string, unknown>[] = [];
  await page.route("**/merchant/dining/table-settle", (route) => {
    sent.push(route.request().postDataJSON() as Record<string, unknown>);
    return route.fulfill({ headers, status: 409, json: { error: "taken_before_ordered" } });
  });
  const storeLocal = (at: number) => {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Toronto",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      })
        .formatToParts(new Date(at))
        .map((part) => [part.type, part.value]),
    );
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
  };
  await page.goto("/operations/dining");
  await page.getByRole("button", { name: "Select T2", exact: true }).click();
  const checkout = page.getByRole("region", { name: "Checkout" });
  await checkout.getByRole("radio", { name: "No tip" }).check();
  await checkout.getByRole("radio", { name: "Card machine" }).check();
  await checkout
    .getByRole("checkbox", { name: "Paid while the system was down (enter it from paper now)" })
    .check();
  const paidAt = checkout.getByLabel("Paid at (store time)");
  // A slip from yesterday: the date is asked to be checked (it counts on the day it was paid).
  await paidAt.fill(storeLocal(now - 26 * 60 * minute));
  await expect(checkout.getByRole("note").filter({ hasText: "is not today" })).toBeVisible();
  // A typo well before the table ordered: the server refuses it, and the field says so.
  await checkout.getByRole("button", { name: /^Paid on card machine · /u }).click();
  const confirm = checkout.getByRole("alertdialog", { name: "Confirm the payment" });
  await expect(confirm).toContainText("Paid at");
  await expect(confirm).toContainText("is not today");
  await confirm.getByRole("button", { name: /^Confirm /u }).click();
  expect(sent[0]).toMatchObject({ recordedAfterOutage: true, takenAt: expect.any(String) });
  const refusal = checkout
    .getByRole("alert")
    .filter({ hasText: "before this table's last round was ordered in the system" });
  await expect(refusal).toBeVisible();
  await expect(paidAt).toBeFocused();
  await expect(paidAt).toHaveAttribute("aria-invalid", "true");
  await expect(paidAt).toHaveAttribute("aria-describedby", "table-checkout-paid-at-refused");
  // Corrected to the slip's time, a few minutes before the last round by the machine's clock:
  // warned about, not refused here, and the refusal is gone.
  await paidAt.fill(storeLocal(lastRoundAt - 5 * minute));
  await expect(paidAt).toHaveAttribute("aria-invalid", "false");
  await expect(refusal).toHaveCount(0);
  await checkout.getByRole("button", { name: /^Paid on card machine · /u }).click();
  await expect(confirm).toContainText(
    "This is before this table's last round was ordered in the system",
  );
  await expect(confirm).not.toContainText("is not today");
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.screenshot({
      path: `test-results/dining-table-paper-paid-at-${width}.png`,
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await expectNoInternalText(page, ["Temporarily unavailable"]);
});

test("@production DEC-DINE-IN-PAY-LATER S4: while a guest pays on their phone staff take nothing else, and can stop a payment the guest gave up on", async ({
  page,
}) => {
  const state: { phase: "Active" | "Closing"; version: number } = {
    phase: "Closing",
    version: 7,
  };
  await floor(page, state);
  let stopped = false;
  const stops: unknown[] = [];
  await page.route("**/merchant/dining/table-close-plan", (route) =>
    route.fulfill({
      headers,
      json: {
        orderReference: id(3),
        diningSessionReference: id(2),
        orderVersion: 4,
        observedAt: "2026-10-15T19:00:00.000Z",
        rounds: [],
        closeBlockers: ["ORDER_BALANCE_UNPAID"],
        totals: { onlineMinor: "0", cardMachineMinor: "0" },
      },
    }),
  );
  const billNow = () => ({
    ...unpaidBill("Closing", 7),
    onlinePayment: {
      status: stopped ? "Cancelled" : "InProgress",
      totalMinor: "3843",
      tipMinor: "450",
      startedAt: "2026-10-15T19:01:00.000Z",
    },
  });
  await page.route("**/merchant/dining/table-bill", (route) =>
    route.fulfill({ headers, json: billNow() }),
  );
  await page.route("**/merchant/dining/table-online-payment/stop", (route) => {
    stops.push(route.request().postDataJSON());
    stopped = true;
    return route.fulfill({ headers, json: { status: "Stopped", bill: billNow() } });
  });
  await page.goto("/operations/dining");
  await page.getByRole("button", { name: "Select T2", exact: true }).click();
  const checkout = page.getByRole("region", { name: "Checkout" });
  await expect(checkout).toContainText("A guest is paying the whole table on their phone: $38.43.");
  // Nothing else to take, and no way back to ordering, while the guest pays.
  await expect(checkout.getByRole("radio", { name: "Cash" })).toHaveCount(0);
  await expect(checkout.getByRole("button", { name: "Cancel checkout" })).toHaveCount(0);
  await checkout.getByRole("button", { name: "Stop the phone payment" }).click();
  expect(stops).toEqual([{ diningSessionReference: id(2) }]);
  // Stopped: the table is paid here as usual.
  await expect(checkout.getByRole("radio", { name: "Cash" })).toBeVisible();
  await expectNoInternalText(page, ["Temporarily unavailable"]);
});

/**
 * WP-2423 item 8 ④ (Figma "分单 / AA · v3"): a table split evenly in three — part 1 paid on the
 * card machine, part 3 being paid on a guest's phone — staff collect part 2 in cash with its own
 * rounding and change; the browser sends only the part number and intent.
 */
test("@production split bill: staff collect one part in cash while the others are paid or being paid", async ({
  page,
}) => {
  const state: { phase: "Active" | "Closing"; version: number } = {
    phase: "Closing",
    version: 7,
  };
  await floor(page, state, { canWriteOff: true });
  await page.route("**/merchant/dining/table-close-plan", (route) =>
    route.fulfill({
      headers,
      json: {
        orderReference: id(3),
        diningSessionReference: id(2),
        orderVersion: 4,
        observedAt: "2026-10-15T19:00:00.000Z",
        rounds: [],
        closeBlockers: [],
        totals: { onlineMinor: "0", cardMachineMinor: "0" },
      },
    }),
  );
  const { splitBillFixture } = await import("../src/table-split.fixtures.js");
  const split = { ...splitBillFixture(), diningSessionReference: id(2), orderReference: id(3) };
  await page.route("**/merchant/dining/table-bill", (route) =>
    route.fulfill({ headers, json: split }),
  );
  const sent: unknown[] = [];
  await page.route("**/merchant/dining/table-settle", (route) => {
    sent.push(route.request().postDataJSON());
    const paid = structuredClone(split) as typeof split & {
      split: { parts: Record<string, unknown>[]; paidParts: number; remainingMinor: string };
    };
    paid.split.parts[1] = {
      ...paid.split.parts[1],
      payment: {
        method: "Cash",
        tipMinor: "0",
        roundingMinor: "1",
        totalMinor: "3165",
        tenderedMinor: "4000",
        changeMinor: "835",
        recordedAt: "2026-10-29T00:50:00.000Z",
        recordedAfterOutage: false,
      },
    };
    paid.split.paidParts = 2;
    paid.split.remainingMinor = "3164";
    return route.fulfill({ headers, json: { status: "Recorded", bill: paid } });
  });
  await page.goto("/operations/dining");
  await page.getByRole("button", { name: "Select T2", exact: true }).click();
  const checkout = page.getByRole("region", { name: "Checkout" });
  const parts = checkout.getByRole("list", { name: "Parts" });
  await expect(parts).toContainText("Part 1 · $31.64");
  await expect(parts).toContainText("Paid $35.84 · card machine");
  await expect(parts).toContainText("A guest is paying on their phone");
  await expect(checkout).toContainText("1 of 3 parts paid · $63.28 to go");
  // v15 2026-10-28: a part is paid, so checkout can't be cancelled.
  await expect(checkout.getByRole("button", { name: "Cancel checkout" })).toHaveCount(0);
  // v15 2026-10-28 b: with parts unpaid, the write-off is offered for those parts only.
  await checkout.getByRole("button", { name: "Guests left without paying the rest" }).click();
  await expect(checkout.getByRole("group", { name: "Guests left without paying" })).toContainText(
    "left without paying the 2 parts still unpaid ($63.28)? The parts already paid stay paid.",
  );
  await checkout.getByRole("button", { name: "Cancel", exact: true }).click();
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await checkout.screenshot({ path: `test-results/split-bill-${width}.png` });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await checkout.getByRole("button", { name: "Collect this part" }).click();
  await expect(checkout.getByRole("heading", { name: "Collect part 2 of 3" })).toBeVisible();
  await expect(checkout).toContainText("This part with tax$31.64");
  await checkout.getByRole("radio", { name: "No tip" }).check();
  await checkout.getByRole("radio", { name: "Cash" }).check();
  await checkout.getByRole("textbox", { name: "Cash received" }).fill("40");
  await checkout.screenshot({ path: "test-results/split-bill-collect-1440.png" });
  // The part's own cash total, rounded to 5 cents: $31.64 → $31.65.
  await checkout.getByRole("button", { name: "Cash received · $31.65" }).click();
  const confirm = checkout.getByRole("alertdialog", { name: "Confirm the payment" });
  await confirm.getByRole("button", { name: "Confirm $31.65 cash received" }).click();
  await expect(checkout).toContainText("2 of 3 parts paid · $31.64 to go");
  // Once every part is paid, nothing is left to write off: not offered.
  const allPaid = structuredClone(split) as typeof split & {
    split: { parts: Record<string, unknown>[]; paidParts: number; remainingMinor: string };
    owed: { subtotalMinor: string; taxMinor: string; totalMinor: string };
  };
  for (const entry of allPaid.split.parts)
    entry.payment ??= {
      method: "Cash",
      tipMinor: "0",
      roundingMinor: "1",
      totalMinor: "3165",
      tenderedMinor: "4000",
      changeMinor: "835",
      recordedAt: "2026-10-29T00:55:00.000Z",
      recordedAfterOutage: false,
    };
  for (const entry of allPaid.split.parts) entry.guestPaying = false;
  allPaid.split.paidParts = 3;
  allPaid.split.remainingMinor = "0";
  allPaid.owed = { subtotalMinor: "0", taxMinor: "0", totalMinor: "0" };
  await page.unroute("**/merchant/dining/table-bill");
  await page.route("**/merchant/dining/table-bill", (route) =>
    route.fulfill({ headers, json: allPaid }),
  );
  await page.reload();
  await page.getByRole("button", { name: "Select T2", exact: true }).click();
  await expect(checkout.getByRole("heading", { name: "Paid" })).toBeVisible();
  await expect(checkout.getByRole("button", { name: "Cancel checkout" })).toHaveCount(0);
  await expect(checkout.getByRole("button", { name: /Guests left without paying/u })).toHaveCount(
    0,
  );
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({
    diningSessionReference: id(2),
    method: "Cash",
    tip: { kind: "None" },
    tenderedMinor: "4000",
    partNumber: 2,
  });
  await expectNoInternalText(page, ["Temporarily unavailable"]);
});

/**
 * Batch 58 (v15 b57 live, Test Merchant 2): the bill split evenly in two, part 1 paid on a guest's
 * phone ($14.13), part 2 still to pay ($14.12). The guest's phone read "2 份付了 1 份 · 还差
 * $14.12"; the staff panel read "已付 1/2 份 · 还差 $14.12". Staff now say it as the guest does.
 */
for (const language of ["en", "zh-Hans"] as const)
  test(`@production b58: a split's progress reads as on the guest's phone (${language})`, async ({
    page,
  }) => {
    const zh = language === "zh-Hans";
    if (zh)
      await page.addInitScript(() => {
        try {
          window.localStorage.setItem("bop.merchant.language", "zh-Hans");
        } catch {
          /* the page falls back to English */
        }
      });
    await floor(page, { phase: "Closing", version: 7 });
    await page.route("**/merchant/dining/table-close-plan", (route) =>
      route.fulfill({
        headers,
        json: {
          orderReference: id(3),
          diningSessionReference: id(2),
          orderVersion: 4,
          observedAt: "2026-10-15T19:00:00.000Z",
          rounds: [],
          closeBlockers: [],
          totals: { onlineMinor: "1413", cardMachineMinor: "0" },
        },
      }),
    );
    const round = (n: number, taxMinor: string, totalMinor: string) => ({
      roundNumber: n,
      orderBatchReference: id(20 + n),
      submissionReference: id(30 + n),
      items: [
        {
          orderItemReference: id(900 + n),
          quantity: 1,
          displayName: "Beef noodles (TEST)",
          subtotalMinor: "1250",
          totalMinor,
          reduction: null,
        },
      ],
      subtotalMinor: "1250",
      taxMinor,
      totalMinor,
      paid: false,
      orderedBy: n,
    });
    const part = (n: number, amountMinor: string, taxMinor: string, payment: unknown) => ({
      partNumber: n,
      amountMinor,
      subtotalMinor: "1250",
      taxMinor,
      roundNumbers: [1, 2],
      dishes: [],
      payment,
      guestPaying: false,
    });
    await page.route("**/merchant/dining/table-bill", (route) =>
      route.fulfill({
        headers,
        json: {
          diningSessionReference: id(2),
          sessionPhase: "Closing",
          sessionVersion: 7,
          paymentTiming: "PayLater",
          tableLabel: "T2",
          orderReference: id(3),
          rounds: [round(1, "163", "1413"), round(2, "162", "1412")],
          owed: { subtotalMinor: "2500", taxMinor: "325", totalMinor: "2825" },
          consistent: true,
          settlement: null,
          split: {
            mode: "Even",
            stale: false,
            dishChoices: [],
            paidParts: 1,
            remainingMinor: "1412",
            parts: [
              part(1, "1413", "163", {
                method: "Online",
                tipMinor: "0",
                roundingMinor: "0",
                totalMinor: "1413",
                tenderedMinor: null,
                changeMinor: null,
                recordedAt: "2026-10-15T18:55:00.000Z",
                recordedAfterOutage: false,
              }),
              part(2, "1412", "162", null),
            ],
          },
          writeOff: null,
          onlinePayment: null,
        },
      }),
    );
    await page.goto("/operations/dining");
    await page.getByRole("button", { name: zh ? "选择 T2" : "Select T2", exact: true }).click();
    const checkout = page.getByRole("region", { name: zh ? "结账" : "Checkout" });
    const progress = checkout.locator(".table-split__progress");
    for (const [width, height] of [
      [1440, 900],
      [1024, 768],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width, height });
      await expect(progress).toHaveText(
        zh ? "2\u00a0份付了 1\u00a0份 · 还差 $14.12" : "1 of 2 parts paid · $14.12 to go",
      );
      await expect(checkout).not.toContainText(/已付 \d+\/\d+/u);
      // Room to spare for wider Linux fonts (DejaVu): one line, ending 40 px inside the panel.
      const fit = await progress.evaluate((node) => {
        const range = document.createRange();
        range.selectNodeContents(node);
        const rects = [...range.getClientRects()];
        const box = node.getBoundingClientRect();
        return {
          lines: new Set(rects.map((rect) => Math.round(rect.top))).size,
          room: box.right - Math.max(...rects.map((rect) => rect.right)),
        };
      });
      expect(fit.lines).toBe(1);
      expect(fit.room).toBeGreaterThanOrEqual(40);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      await checkout.screenshot({
        path: `test-results/b58-split-progress-${language}-${width}.png`,
      });
    }
  });

/**
 * WP-2423 同桌结账 (DEC-OWNER-DEFAULTS-2026-11-06): guests pay by dish on their phones — one paid
 * the noodles online, another is paying the dumplings — and staff take the dishes nobody chose at
 * the counter: the rest's own amount, the browser sending no part (the server appends it).
 */
test("@production guests paying by dish: staff see each guest's dishes and take the rest", async ({
  page,
}) => {
  const state: { phase: "Active" | "Closing"; version: number } = {
    phase: "Closing",
    version: 7,
  };
  await floor(page, state, { canWriteOff: true });
  await page.route("**/merchant/dining/table-close-plan", (route) =>
    route.fulfill({
      headers,
      json: {
        orderReference: id(3),
        diningSessionReference: id(2),
        orderVersion: 4,
        observedAt: "2026-10-15T19:00:00.000Z",
        rounds: [],
        closeBlockers: [],
        totals: { onlineMinor: "0", cardMachineMinor: "0" },
      },
    }),
  );
  const { splitBillFixture } = await import("../src/table-split.fixtures.js");
  const base: Record<string, unknown> = {
    ...splitBillFixture(),
    diningSessionReference: id(2),
    orderReference: id(3),
  };
  const fixtureParts = (base.split as { parts: Record<string, unknown>[] }).parts;
  const byDish = (restPaid: boolean) =>
    structuredClone({
      ...base,
      owed: restPaid
        ? { subtotalMinor: "0", taxMinor: "0", totalMinor: "0" }
        : { subtotalMinor: "1900", taxMinor: "248", totalMinor: "2148" },
      split: {
        ...(base.split as Record<string, unknown>),
        mode: "ByGuests",
        stale: false,
        dishChoices: [],
        paidInFull: restPaid,
        paidParts: restPaid ? 3 : 1,
        remainingMinor: restPaid ? "0" : "2148",
        restMinor: restPaid ? null : "1131",
        restSubtotalMinor: restPaid ? null : "1000",
        parts: [
          {
            ...fixtureParts[0],
            partNumber: 2,
            amountMinor: "1356",
            subtotalMinor: "1200",
            taxMinor: "156",
            dishes: [{ displayName: "Beef noodle soup", quantity: 1, shared: false }],
            payment: {
              ...(fixtureParts[0]?.payment as object),
              method: "Online",
              totalMinor: "1356",
            },
            guestPaying: false,
            choice: "Mine",
          },
          {
            ...fixtureParts[2],
            partNumber: 3,
            amountMinor: "1017",
            subtotalMinor: "900",
            taxMinor: "117",
            dishes: [{ displayName: "Pork dumplings", quantity: 3, shared: false }],
            payment: restPaid
              ? { ...(fixtureParts[0]?.payment as object), method: "Online", totalMinor: "1017" }
              : null,
            guestPaying: !restPaid,
            choice: "Chosen",
          },
          ...(restPaid
            ? [
                {
                  ...fixtureParts[1],
                  partNumber: 4,
                  amountMinor: "1131",
                  subtotalMinor: "1000",
                  taxMinor: "131",
                  dishes: [{ displayName: "Jasmine tea", quantity: 2, shared: false }],
                  payment: {
                    method: "Cash",
                    tipMinor: "0",
                    roundingMinor: "-1",
                    totalMinor: "1130",
                    tenderedMinor: "2000",
                    changeMinor: "870",
                    recordedAt: "2026-10-29T00:50:00.000Z",
                    recordedAfterOutage: false,
                  },
                  guestPaying: false,
                  choice: "Rest",
                  byStaff: true,
                },
              ]
            : []),
        ],
      },
    });
  const sent: Record<string, unknown>[] = [];
  // The bill read answers what the server holds: paid once the rest is recorded, so the 5 s bill
  // poll landing just after the payment (slow CI, fb685f722) cannot bring the unpaid bill back.
  await page.route("**/merchant/dining/table-bill", (route) =>
    route.fulfill({ headers, json: byDish(sent.length > 0) }),
  );
  await page.route("**/merchant/dining/table-settle", (route) => {
    sent.push(route.request().postDataJSON() as Record<string, unknown>);
    return route.fulfill({ headers, json: { status: "Recorded", bill: byDish(true) } });
  });
  await page.goto("/operations/dining");
  await page.getByRole("button", { name: "Select T2", exact: true }).click();
  const checkout = page.getByRole("region", { name: "Checkout" });
  const parts = checkout.getByRole("list", { name: "Payments by dish" });
  await expect(checkout.getByRole("heading", { name: "Guests paying by dish" })).toBeVisible();
  await expect(parts).toContainText("Beef noodle soup");
  await expect(parts).toContainText("Paid $13.56");
  await expect(parts).toContainText("3 × Pork dumplings");
  await expect(parts).toContainText("A guest is paying on their phone");
  await expect(checkout).toContainText("Not chosen yet · $11.31. Take it at the counter below.");
  await expect(
    checkout.getByRole("heading", { name: "Take the rest at the counter" }),
  ).toBeVisible();
  await expect(checkout).toContainText("The rest with tax$11.31");
  // Guests are paying: checkout can't go back to ordering.
  await expect(checkout.getByRole("button", { name: "Cancel checkout" })).toHaveCount(0);
  await checkout.getByRole("radio", { name: "No tip" }).check();
  await checkout.getByRole("radio", { name: "Cash" }).check();
  await checkout.getByRole("textbox", { name: "Cash received" }).fill("20");
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await checkout.screenshot({ path: `test-results/pay-by-dish-staff-${width}.png` });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  // The rest's own cash total, rounded to 5 cents: $11.31 → $11.30.
  await checkout.getByRole("button", { name: "Cash received · $11.30" }).click();
  const confirm = checkout.getByRole("alertdialog", { name: "Confirm the payment" });
  await confirm.getByRole("button", { name: "Confirm $11.30 cash received" }).click();
  await expect(checkout.getByText("Every dish is paid.")).toBeVisible();
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({
    diningSessionReference: id(2),
    method: "Cash",
    tip: { kind: "None" },
    tenderedMinor: "2000",
    owedMinor: "1131",
  });
  expect(sent[0]).not.toHaveProperty("partNumber");
  await expectNoInternalText(page, ["Temporarily unavailable"]);
});

test("@production DEC-TAX-WHOLE-RECEIPT: checkout states one tax, the bill's own, as the paid bill does", async ({
  page,
}) => {
  const state: { phase: "Active" | "Closing"; version: number } = {
    phase: "Closing",
    version: 7,
  };
  await floor(page, state);
  await page.route("**/merchant/dining/table-close-plan", (route) =>
    route.fulfill({
      headers,
      json: {
        orderReference: id(3),
        diningSessionReference: id(2),
        orderVersion: 4,
        observedAt: "2026-10-15T19:00:00.000Z",
        rounds: [],
        closeBlockers: ["ORDER_BALANCE_UNPAID"],
        totals: { onlineMinor: "0", cardMachineMinor: "0" },
      },
    }),
  );
  // The rounds were charged 260¢ + 130¢; the whole bill's tax is 1¢ less (on round 2).
  const bill = unpaidBill("Closing", 7);
  const rounds = bill.rounds.map((round, index) =>
    index === 1
      ? { ...round, taxMinor: "129", totalMinor: "1129", taxRoundingMinor: "-1" }
      : { ...round, taxRoundingMinor: "0" },
  );
  await page.route("**/merchant/dining/table-bill", (route) =>
    route.fulfill({
      headers,
      json: {
        ...bill,
        rounds,
        taxRoundingMinor: "-1",
        owed: { subtotalMinor: "3003", taxMinor: "389", totalMinor: "3392" },
        tips: { enabled: false, tierPercents: [12, 18, 20] },
      },
    }),
  );
  await page.goto("/operations/dining");
  await page.getByRole("button", { name: "Select T2", exact: true }).click();
  const checkout = page.getByRole("region", { name: "Checkout" });
  // v15 b11: one tax, the whole bill's ($3.89), as the printed paid bill; no "Tax rounding" line.
  await expect(checkout).toContainText("Tax$3.89");
  await expect(checkout).not.toContainText("Tax rounding");
  // Each round as the bill charges it (its share of the rounding in its tax): they add up.
  await expect(checkout.locator(".table-checkout__rounds > li").nth(1)).toContainText(
    "Round 2$11.29",
  );
  await expect(checkout).toContainText("Total with tax$33.92");
  await checkout.getByRole("radio", { name: "Card machine" }).check();
  await expect(
    checkout.getByRole("button", { name: "Paid on card machine · $33.92" }),
  ).toBeEnabled();
  await expectNoInternalText(page, ["Temporarily unavailable"]);
});

for (const width of [1440, 1024, 390])
  test(`@production a bill comped to nothing after a split asks for no tip, part or payment at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const state: { phase: "Active" | "Closing"; version: number } = {
      phase: "Closing",
      version: 7,
    };
    await floor(page, state);
    await page.route("**/merchant/dining/table-close-plan", (route) =>
      route.fulfill({
        headers,
        json: {
          orderReference: id(3),
          diningSessionReference: id(2),
          orderVersion: 4,
          observedAt: "2026-10-15T19:00:00.000Z",
          rounds: [],
          closeBlockers: [],
          totals: { onlineMinor: "0", cardMachineMinor: "0" },
        },
      }),
    );
    // v15 b12 (L10 BCS 1): split evenly in 2 at $28.25, then every dish comped. The server says
    // nothing is owed; the split is stale (its old parts are not the bill).
    const bill = unpaidBill("Closing", 7);
    const part = (partNumber: number, amountMinor: string) => ({
      partNumber,
      amountMinor,
      subtotalMinor: "1250",
      taxMinor: "163",
      roundNumbers: [1, 2],
      dishes: [],
      payment: null,
      guestPaying: false,
    });
    await page.route("**/merchant/dining/table-bill", (route) =>
      route.fulfill({
        headers,
        json: {
          ...bill,
          rounds: bill.rounds.map((round) => ({
            ...round,
            items: round.items.map((item) => ({
              ...item,
              reduction: {
                kind: "Comp",
                percent: null,
                amountMinor: item.totalMinor,
                netMinor: item.subtotalMinor,
              },
            })),
            subtotalMinor: "0",
            taxMinor: "0",
            totalMinor: "0",
            taxRoundingMinor: "0",
          })),
          taxRoundingMinor: "0",
          owed: { subtotalMinor: "0", taxMinor: "0", totalMinor: "0" },
          consistent: false,
          // Nothing else is changing: only the split is out of date.
          matchesOrderApartFromSplit: true,
          tips: { enabled: true, tierPercents: [10, 15, 18] },
          split: {
            mode: "Even",
            stale: true,
            paidInFull: false,
            dishChoices: [],
            parts: [part(1, "1413"), part(2, "1412")],
            paidParts: 0,
            remainingMinor: "0",
          },
        },
      }),
    );
    await page.goto("/operations/dining");
    // The Tables row says nothing is to pay, never the old split's $28.25.
    await expect(page.getByText("Nothing to pay · close when the guests leave")).toBeVisible();
    await expect(page.getByText("$28.25")).toHaveCount(0);
    await page.getByRole("button", { name: "Select T2", exact: true }).click();
    const checkout = page.getByRole("region", { name: "Checkout" });
    await expect(
      checkout.getByText(
        "Nothing to pay: everything on this bill was taken off. Close the table when the guests leave.",
      ),
    ).toBeVisible();
    // No tip tiers at $0.00, no payment method, no split to redo.
    await expect(checkout.getByRole("group", { name: "Tip" })).toHaveCount(0);
    await expect(checkout.getByText("10% · $0.00")).toHaveCount(0);
    await expect(
      checkout.getByRole("button", { name: "Choose a tip to take payment" }),
    ).toHaveCount(0);
    await expect(checkout.getByRole("radio", { name: "Card machine" })).toHaveCount(0);
    await expect(checkout.getByText("Split it again", { exact: false })).toHaveCount(0);
    await expect(checkout.getByText("Part 1 · $14.13")).toHaveCount(0);
    await expect(checkout.getByRole("button", { name: "Cancel checkout" })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `test-results/b12-nothing-to-pay-${width}.png`, fullPage: true });
    await expectNoInternalText(page, ["Temporarily unavailable"]);
  });

test("@production a table payment the server failed goes again as the same request, so it is recorded once", async ({
  page,
}) => {
  await floor(page, { phase: "Closing", version: 7 });
  await page.route("**/merchant/dining/table-close-plan", (route) =>
    route.fulfill({
      headers,
      json: {
        orderReference: id(3),
        diningSessionReference: id(2),
        orderVersion: 4,
        observedAt: "2026-10-15T19:00:00.000Z",
        rounds: [],
        closeBlockers: ["ORDER_BALANCE_UNPAID"],
        totals: { onlineMinor: "0", cardMachineMinor: "0" },
      },
    }),
  );
  const settles: { operationReference: string }[] = [];
  let failing = true;
  const unpaid = unpaidBill("Closing", 8);
  const paidBill = {
    ...unpaid,
    rounds: unpaid.rounds.map((round) => ({ ...round, paid: true })),
    owed: { subtotalMinor: "0", taxMinor: "0", totalMinor: "0" },
    settlement: {
      method: "Cash",
      roundsMinor: "3393",
      tipMinor: "0",
      roundingMinor: "2",
      totalMinor: "3395",
      tenderedMinor: "5000",
      changeMinor: "1605",
      recordedAt: "2026-10-15T19:05:00.000Z",
      recordedAfterOutage: false,
    },
  };
  // Batch 65: a paid bill is read again when the floor refreshes, so the server's bill read
  // answers what the server holds once the payment is recorded (as a real server does).
  let recorded = false;
  await page.route("**/merchant/dining/table-bill", (route) =>
    route.fulfill({ headers, json: recorded ? paidBill : unpaidBill("Closing", 7) }),
  );
  await page.route("**/merchant/dining/table-settle", (route) => {
    settles.push(route.request().postDataJSON() as { operationReference: string });
    if (failing) return route.fulfill({ status: 503, headers, json: { error: "retry_later" } });
    recorded = true;
    return route.fulfill({ headers, json: { status: "Recorded", bill: paidBill } });
  });
  await page.goto("/operations/dining");
  await page.getByRole("button", { name: "Select T2", exact: true }).click();
  const checkout = page.getByRole("region", { name: "Checkout" });
  await checkout.getByRole("radio", { name: "No tip" }).check();
  await checkout.getByRole("radio", { name: "Cash" }).check();
  await checkout.getByRole("textbox", { name: "Cash received" }).fill("50");
  const pay = async () => {
    await checkout.getByRole("button", { name: "Cash received · $33.95" }).click();
    await checkout
      .getByRole("alertdialog", { name: "Confirm the payment" })
      .getByRole("button", { name: "Confirm $33.95 cash received" })
      .click();
  };
  await pay();
  await expect(
    checkout.getByText("We couldn't confirm the result. Press again: it is never recorded twice.", {
      exact: false,
    }),
  ).toBeVisible();
  // The payment may already be recorded: never "card machine for payment" here.
  await expect(checkout.getByText("do not charge them again", { exact: false })).toBeVisible();
  const words = (await checkout.innerText()).toLowerCase();
  expect(words).not.toContain("connection");
  expect(words).not.toContain("permission");
  expect(words).not.toContain("card machine for payment");
  failing = false;
  await pay();
  await expect(checkout.getByLabel("Paid bill for table T2")).toContainText("$33.95");
  expect(settles).toHaveLength(2);
  expect(settles[1]?.operationReference).toBe(settles[0]?.operationReference);
});

// v15 2026-11-06 (Fireside Table 5): a guest round waiting for staff OK is not on the bill and
// no payment is taken until staff decide it, right in checkout. Sending it puts it on the bill.
test("@production a round waiting for staff OK is decided in checkout before the table pays", async ({
  page,
}) => {
  const state: { phase: "Active" | "Closing"; version: number } = {
    phase: "Closing",
    version: 7,
  };
  await floor(page, state);
  await page.route("**/merchant/dining/table-close-plan", (route) =>
    route.fulfill({
      headers,
      json: {
        orderReference: id(3),
        diningSessionReference: id(2),
        orderVersion: 4,
        observedAt: "2026-10-15T19:00:00.000Z",
        rounds: [],
        closeBlockers: ["ORDER_BALANCE_UNPAID"],
        totals: { onlineMinor: "0", cardMachineMinor: "0" },
      },
    }),
  );
  let sent = false;
  const decisions: Record<string, unknown>[] = [];
  const settles: Record<string, unknown>[] = [];
  const waiting = {
    ...unpaidBill("Closing", 7),
    rounds: unpaidBill("Closing", 7).rounds.slice(0, 1),
    owed: { subtotalMinor: "2003", taxMinor: "260", totalMinor: "2263" },
    waitingRounds: [
      {
        orderReference: id(3),
        orderBatchReference: id(22),
        heldAt: "2026-10-15T18:50:00.000Z",
        reason: "PhoneRapid",
        itemCount: 1,
        totalMinor: "1130",
        orderedBy: 2,
      },
    ],
    tips: { enabled: false, tierPercents: [12, 18, 20] },
  };
  const afterSend = {
    ...unpaidBill("Closing", 7),
    waitingRounds: [],
    tips: { enabled: false, tierPercents: [12, 18, 20] },
  };
  await page.route("**/merchant/dining/table-bill", (route) =>
    route.fulfill({ headers, json: sent ? afterSend : waiting }),
  );
  await page.route("**/merchant/dining/held-round", (route) => {
    decisions.push(JSON.parse(route.request().postData() ?? "{}") as Record<string, unknown>);
    sent = true;
    return route.fulfill({ headers, json: { status: "Sent" } });
  });
  await page.route("**/merchant/dining/table-settle", (route) => {
    settles.push(JSON.parse(route.request().postData() ?? "{}") as Record<string, unknown>);
    return route.fulfill({
      headers,
      json: {
        status: "Recorded",
        bill: {
          ...afterSend,
          rounds: afterSend.rounds.map((round) => ({ ...round, paid: true })),
          owed: { subtotalMinor: "0", taxMinor: "0", totalMinor: "0" },
          settlement: {
            method: "CardMachine",
            roundsMinor: "3393",
            tipMinor: "0",
            roundingMinor: "0",
            totalMinor: "3393",
            tenderedMinor: null,
            changeMinor: null,
            recordedAt: "2026-10-15T19:05:00.000Z",
            recordedAfterOutage: false,
          },
        },
      },
    });
  });
  await page.goto("/operations/dining");
  await page.getByRole("button", { name: "Select T2", exact: true }).click();
  const checkout = page.getByRole("region", { name: "Checkout" });
  await expect(checkout).toContainText(
    "1 round is waiting for your OK and is not on this bill ($11.30). Send it to the kitchen or cancel it before taking payment.",
  );
  await expect(checkout).toContainText("A round the guests were already served or charged for");
  // The bill is round 1 only; no payment until the waiting round is decided.
  await expect(checkout).toContainText("Total with tax$22.63");
  await checkout.getByRole("radio", { name: "Card machine" }).check();
  const blocked = checkout.getByRole("button", {
    name: "Decide the rounds waiting for your OK first",
  });
  await expect(blocked).toBeDisabled();
  await expect(page.getByText("cancelled automatically")).toHaveCount(0);
  await expect(page.getByText("Card payment not confirmed")).toHaveCount(0);
  const results = await new AxeBuilder({ page }).include(".table-checkout").analyze();
  expect(results.violations).toEqual([]);
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await checkout.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: `test-results/held-round-checkout-${width}.png`,
      fullPage: false,
    });
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  // Staff send it to the kitchen: it is on the bill, and the payment takes the new total.
  await checkout.getByRole("button", { name: "Send to kitchen" }).click();
  expect(decisions[0]).toMatchObject({
    action: "Confirm",
    orderReference: id(3),
    orderBatchReference: id(22),
  });
  await expect(checkout).toContainText("Total with tax$33.93");
  await expect(checkout).not.toContainText("waiting for your OK and is not on this bill");
  const pay = checkout.getByRole("button", { name: "Paid on card machine · $33.93" });
  await expect(pay).toBeEnabled();
  await pay.click();
  await checkout.getByRole("button", { name: "Confirm $33.93 paid" }).click();
  await expect.poll(() => settles.length).toBe(1);
  expect(settles[0]).toMatchObject({ method: "CardMachine", owedMinor: "3393" });
  await expectNoInternalText(page, ["Temporarily unavailable"]);
});

// v15 batch 8 (table-pay-by-dish, print-orders-records): a table paid in full reads paid on the
// Tables list even when the order queue read is slow or fails: the row is said from the table's
// own bill (the panel's), never "Checking the bill" while the money is in.
for (const width of [1440, 1024, 390])
  test(`@production a table paid in full reads paid on the list without the order queue at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await floor(page, { phase: "Closing", version: 7 });
    // The order queue never answers in time (load on the server).
    await page.route("**/merchant/orders*", (route) => route.abort("timedout"));
    await page.route("**/merchant/dining/table-bill", (route) =>
      route.fulfill({
        headers,
        json: {
          ...unpaidBill("Closing", 7),
          rounds: unpaidBill("Closing", 7).rounds.map((round) => ({ ...round, paid: true })),
          owed: { subtotalMinor: "0", taxMinor: "0", totalMinor: "0" },
          settlement: {
            method: "Online",
            roundsMinor: "3393",
            tipMinor: "0",
            roundingMinor: "0",
            totalMinor: "3393",
            tenderedMinor: null,
            changeMinor: null,
            recordedAt: "2026-10-15T19:05:00.000Z",
            recordedAfterOutage: false,
          },
        },
      }),
    );
    await page.goto("/operations/dining");
    const row = page
      .locator(".table-row")
      .filter({ has: page.getByRole("button", { name: "Select T2", exact: true }) });
    await expect(row).toContainText("Paid · close when the guests leave");
    await expect(row).toContainText("$33.93");
    await expect(row).not.toContainText("Checking the bill");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await row.screenshot({ path: `test-results/tables-paid-row-${width}.png` });
  });

// Review of f9d052f0: a table checking out that the order queue never brings is read from its own
// bill on every list read, so a guest who pays on the phone between two reads turns the row to
// paid at the next read — the row never keeps telling staff to take a payment already made.
test("@production a table checking out the queue never brings reads paid once the guest pays between two reads", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-10-15T19:00:00.000Z") });
  await floor(page, { phase: "Closing", version: 7 });
  await page.route("**/merchant/orders*", (route) => route.abort("timedout"));
  let guestPaid = false;
  let billReads = 0;
  await page.route("**/merchant/dining/table-bill", (route) => {
    billReads += 1;
    const bill = unpaidBill("Closing", 7);
    return route.fulfill({
      headers,
      json: guestPaid
        ? {
            ...bill,
            rounds: bill.rounds.map((round) => ({ ...round, paid: true })),
            owed: { subtotalMinor: "0", taxMinor: "0", totalMinor: "0" },
            settlement: {
              method: "Online",
              roundsMinor: "3393",
              tipMinor: "0",
              roundingMinor: "0",
              totalMinor: "3393",
              tenderedMinor: null,
              changeMinor: null,
              recordedAt: "2026-10-15T19:00:20.000Z",
              recordedAfterOutage: false,
            },
          }
        : bill,
    });
  });
  await page.goto("/operations/dining");
  const row = page
    .locator(".table-row")
    .filter({ has: page.getByRole("button", { name: "Select T2", exact: true }) });
  await expect(row).toContainText("Waiting for payment");
  await expect(row).toContainText("$33.93");
  const firstReads = billReads;
  // The guest pays in full on the phone; the queue still never answers.
  guestPaid = true;
  // The list reads again every 30 seconds (two 15-second ticks).
  await page.clock.fastForward(15_500);
  await page.clock.fastForward(15_500);
  await expect(row).toContainText("Paid · close when the guests leave");
  await expect(row).not.toContainText("Waiting for payment");
  await expect(row).not.toContainText("Checking the bill");
  expect(billReads).toBeGreaterThan(firstReads);
});

for (const width of [390, 1024, 1440])
  test(`@production a bill that is slow to read tells staff it is still coming, then shows, at ${width}`, async ({
    page,
  }) => {
    // v15 2026-11-11: on a busy evening a merged table's bill took 7–8 s, with only "Reading the
    // bill…" on screen, and staff wondered whether to tap again.
    await page.setViewportSize({ width, height: 900 });
    await floor(page, { phase: "Closing", version: 7 });
    await page.route("**/merchant/dining/table-close-plan", (route) =>
      route.fulfill({
        headers,
        json: {
          orderReference: id(3),
          diningSessionReference: id(2),
          orderVersion: 4,
          observedAt: "2026-10-15T19:00:00.000Z",
          rounds: [],
          closeBlockers: [],
          totals: { onlineMinor: "0", cardMachineMinor: "0" },
        },
      }),
    );
    await page.route("**/merchant/dining/table-bill", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 5_000));
      await route.fulfill({
        headers,
        json: {
          ...unpaidBill("Closing", 7),
          taxRoundingMinor: "0",
          owed: { subtotalMinor: "3003", taxMinor: "390", totalMinor: "3393" },
          tips: { enabled: false, tierPercents: [12, 18, 20] },
        },
      });
    });
    await page.goto("/operations/dining");
    await page.getByRole("button", { name: "Select T2", exact: true }).click();
    const checkout = page.getByRole("region", { name: "Checkout" });
    await expect(checkout.getByText("Reading the bill…")).toBeVisible();
    await expect(
      checkout.getByText("Still working; the system is busy.", { exact: false }),
    ).toBeVisible({
      timeout: 4_500,
    });
    await expect(checkout.getByText("Round 1")).toBeVisible({ timeout: 8_000 });
    await expect(
      checkout.getByText("Still working; the system is busy.", { exact: false }),
    ).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await expectNoInternalText(page);
  });

for (const width of [390, 1024, 1440])
  test(`@production a bill read that never answers is given up, staff are told, and the next read shows the bill, at ${width}`, async ({
    page,
  }) => {
    // Review of checkout-session-outage: a re-read waits for the one still running, so a read that
    // never settles (tablet Wi-Fi dropped mid-request) would stop every later re-read.
    await page.clock.install();
    await page.setViewportSize({ width, height: 900 });
    await floor(page, { phase: "Closing", version: 7 });
    await page.route("**/merchant/dining/table-close-plan", (route) =>
      route.fulfill({
        headers,
        json: {
          orderReference: id(3),
          diningSessionReference: id(2),
          orderVersion: 4,
          observedAt: "2026-10-15T19:00:00.000Z",
          rounds: [],
          closeBlockers: [],
          totals: { onlineMinor: "0", cardMachineMinor: "0" },
        },
      }),
    );
    // The Tables list reads a table checking out from its own bill too (v15 batch 8), on the same
    // route and often first, so counting requests never says which read is the panel's. Instead
    // every bill read sent while the connection is down never answers, as when the Wi-Fi drops.
    let down = true;
    let reads = 0;
    let answered = 0;
    await page.route("**/merchant/dining/table-bill", async (route) => {
      reads += 1;
      if (down) return;
      answered += 1;
      await route.fulfill({
        headers,
        json: {
          ...unpaidBill("Closing", 7),
          taxRoundingMinor: "0",
          owed: { subtotalMinor: "3003", taxMinor: "390", totalMinor: "3393" },
          tips: { enabled: false, tierPercents: [12, 18, 20] },
        },
      });
    });
    await page.goto("/operations/dining");
    await page.getByRole("button", { name: "Select T2", exact: true }).click();
    const checkout = page.getByRole("region", { name: "Checkout" });
    await expect(checkout.getByText("Reading the bill…")).toBeVisible();
    await expect.poll(() => reads).toBeGreaterThanOrEqual(1);
    // Before the ceiling the open read is waited for: staff still see it reading, not given up.
    await page.clock.runFor(20_000);
    await expect(checkout.getByText("Reading the bill…")).toBeVisible();
    await expect(checkout.getByText("couldn't be read just now", { exact: false })).toHaveCount(0);
    await page.clock.runFor(5_500);
    await expect(
      checkout.getByText("The bill couldn't be read just now. Trying again by itself."),
    ).toBeVisible();
    // The re-read sent as the first was given up is lost too (still down): it is given up in turn,
    // and once the connection is back the read after it shows the bill.
    down = false;
    await page.clock.runFor(25_000);
    await expect(checkout.getByText("Round 1")).toBeVisible();
    await expect(checkout.getByText("couldn't be read just now", { exact: false })).toHaveCount(0);
    expect(answered).toBeGreaterThanOrEqual(1);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await expectNoInternalText(page);
  });

// v15 batch 11 (tables-list-bill-reads): three tables checking out while the order queue fails.
// One table's bill answers 503 every time (BR C at Test Merchant 2): the other two are still read
// and shown, each on its own, and a guest who pays on the phone turns that table's row to paid.
const threeClosing = (page: Page) =>
  page.route("**/merchant/dining/tables", (route) =>
    route.fulfill({
      headers,
      json: {
        canOperateTables: false,
        canCloseSessions: true,
        items: [1, 2, 3].map((n) => ({
          tableReference: id(10 + n),
          stableLabel: "C" + String(n),
          areaCode: "MAIN",
          capacity: 4,
          lifecycle: "Published",
          operationalState: "Available",
          blockReasonCode: null,
          aggregateVersion: 2,
          currentDiningSessionReference: id(20 + n),
          elapsedMinutes: 55,
          qrCodeValidUntil: "2027-04-12T13:00:00.000Z",
          paymentTiming: "PayLater",
          session: { phase: "Closing", version: 7, orderReference: id(30 + n) },
          staffRoundsAwaitingPayment: [],
        })),
        nextAfterTableReference: null,
      },
    }),
  );
const paidOnPhone = (bill: ReturnType<typeof unpaidBill>) => ({
  ...bill,
  rounds: bill.rounds.map((round) => ({ ...round, paid: true })),
  owed: { subtotalMinor: "0", taxMinor: "0", totalMinor: "0" },
  settlement: {
    method: "Online",
    roundsMinor: "3393",
    tipMinor: "0",
    roundingMinor: "0",
    totalMinor: "3393",
    tenderedMinor: null,
    changeMinor: null,
    recordedAt: "2026-10-15T19:00:20.000Z",
    recordedAfterOutage: false,
  },
});
for (const width of [390, 1024, 1440])
  test(`@production one table whose bill can't be read never holds back the others on the list at ${width}`, async ({
    page,
  }) => {
    await page.clock.install({ time: new Date("2026-10-15T19:00:00.000Z") });
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await floor(page, { phase: "Closing", version: 7 });
    await threeClosing(page);
    await page.route("**/merchant/orders*", (route) => route.abort("timedout"));
    let guestPaid = false;
    const reads: string[] = [];
    await page.route("**/merchant/dining/table-bill", (route) => {
      const session = (route.request().postDataJSON() as { diningSessionReference: string })
        .diningSessionReference;
      reads.push(session);
      // C1's bill answers "try again later" every time.
      if (session === id(21))
        return route.fulfill({ status: 503, headers, json: { error: "retry_later" } });
      const n = Number.parseInt(session.slice(-2), 16) - 0x20;
      const bill = {
        ...unpaidBill("Closing", 7),
        diningSessionReference: session,
        orderReference: id(30 + n),
        tableLabel: "C" + String(n),
      };
      return route.fulfill({
        headers,
        json: guestPaid && session === id(23) ? paidOnPhone(bill) : bill,
      });
    });
    await page.goto("/operations/dining");
    const row = (label: string) =>
      page
        .locator(".table-row")
        .filter({ has: page.getByRole("button", { name: `Select ${label}`, exact: true }) });
    await expect(row("C2")).toContainText("Waiting for payment");
    await expect(row("C2")).toContainText("$33.93");
    await expect(row("C3")).toContainText("Waiting for payment");
    // v15 b12: C1's own bill and the queue both failed: it stays in "Needs action" with its Take
    // payment step, never moved among the seated tables as "Checking the bill".
    await expect(row("C1")).toContainText("Checking out · bill not read");
    await expect(row("C1")).toContainText("open the table to see what is owed");
    await expect(row("C1").getByRole("button", { name: "Take payment" })).toBeVisible();
    await expect(
      page.getByRole("button", { name: /^Needs action/u }).locator(".table-tabs__count"),
    ).toHaveText("3");
    // The guest at C3 pays in full on the phone; C1 still fails and the queue still never answers.
    guestPaid = true;
    await page.clock.fastForward(15_500);
    await page.clock.fastForward(15_500);
    await expect(row("C3")).toContainText("Paid · close when the guests leave");
    await expect(row("C3")).not.toContainText("Waiting for payment");
    await expect(row("C2")).toContainText("Waiting for payment");
    // Every table checking out was read in each list read, C1 included.
    expect(reads.filter((session) => session === id(23)).length).toBeGreaterThanOrEqual(2);
    expect(reads.filter((session) => session === id(21)).length).toBeGreaterThanOrEqual(2);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.screenshot({ path: `test-results/tables-one-bill-fails-${width}.png` });
  });

// v15 batch 11: the queue answered once (the table owes $33.93), then fails. The guest pays in full
// on the phone: the table's own bill, read after it, turns the row to paid.
test("@production a table the queue last said owes money reads paid once its own bill says the guest paid", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-10-15T19:00:00.000Z") });
  await floor(page, { phase: "Closing", version: 7 });
  let queueFails = false;
  await page.route("**/merchant/orders*", (route) =>
    queueFails
      ? route.abort("timedout")
      : route.fulfill({
          headers,
          json: {
            items: [
              {
                orderReference: id(3),
                orderNumber: "ORD-3",
                orderType: "DineIn",
                sourceChannel: "Qr",
                submittedAt: "2026-10-15T18:10:00.000Z",
                observedAt: "2026-10-15T19:00:00.000Z",
                initialBatchReference: id(21),
                batches: [
                  {
                    orderBatchReference: id(21),
                    sequence: 1,
                    acceptanceStatus: "Accepted",
                    canRequestAcceptance: false,
                    canCancel: false,
                    staffCancellation: null,
                    canCancelItems: false,
                  },
                ],
                canRequestAcceptance: false,
                readyToServeItemCount: 0,
                tableBill: { totalMinor: "3393", paid: null },
                currentPhase: "Fulfilled",
                currentVersion: 4,
                unfulfillable: null,
                pickupNotCollected: false,
                acceptBy: null,
                awaitingPayment: false,
              },
            ],
            nextAfterOrderReference: null,
          },
        }),
  );
  let guestPaid = false;
  await page.route("**/merchant/dining/table-bill", (route) =>
    route.fulfill({
      headers,
      json: guestPaid ? paidOnPhone(unpaidBill("Closing", 7)) : unpaidBill("Closing", 7),
    }),
  );
  await page.goto("/operations/dining");
  const row = page
    .locator(".table-row")
    .filter({ has: page.getByRole("button", { name: "Select T2", exact: true }) });
  await expect(row).toContainText("Waiting for payment");
  await expect(row).toContainText("$33.93");
  queueFails = true;
  guestPaid = true;
  await page.clock.fastForward(15_500);
  await page.clock.fastForward(15_500);
  await expect(row).toContainText("Paid · close when the guests leave");
  await expect(row).not.toContainText("Waiting for payment");
});

// v15 batch 11: stopping a phone payment asks the payment company, which can take a while on a busy
// evening. Staff are told what is happening and not to take the payment another way meanwhile;
// the bill's own re-reads wait, and a bill read before the stop answers never puts the phone
// payment back on screen.
for (const width of [390, 1024, 1440])
  test(`@production stopping a phone payment says what staff wait for at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await floor(page, { phase: "Closing", version: 7 });
    await page.route("**/merchant/dining/table-close-plan", (route) =>
      route.fulfill({
        headers,
        json: {
          orderReference: id(3),
          diningSessionReference: id(2),
          orderVersion: 4,
          observedAt: "2026-10-15T19:00:00.000Z",
          rounds: [],
          closeBlockers: ["ORDER_BALANCE_UNPAID"],
          totals: { onlineMinor: "0", cardMachineMinor: "0" },
        },
      }),
    );
    let stopped = false;
    let billReadsDuringStop = 0;
    let stopping = false;
    const billOf = (status: string) => ({
      ...unpaidBill("Closing", 7),
      onlinePayment: {
        status,
        totalMinor: "3843",
        tipMinor: "450",
        startedAt: "2026-10-15T19:01:00.000Z",
      },
    });
    await page.route("**/merchant/dining/table-bill", (route) => {
      if (stopping) billReadsDuringStop += 1;
      return route.fulfill({ headers, json: billOf(stopped ? "Cancelled" : "InProgress") });
    });
    let answerStop: () => void = () => undefined;
    await page.route("**/merchant/dining/table-online-payment/stop", async (route) => {
      stopping = true;
      await new Promise<void>((resolve) => (answerStop = resolve));
      stopped = true;
      stopping = false;
      return route.fulfill({ headers, json: { status: "Stopped", bill: billOf("Cancelled") } });
    });
    await page.goto("/operations/dining");
    await page.getByRole("button", { name: "Select T2", exact: true }).click();
    const checkout = page.getByRole("region", { name: "Checkout" });
    await checkout.getByRole("button", { name: "Stop the phone payment" }).click();
    await expect(
      checkout.getByRole("button", { name: "Stopping the phone payment…" }),
    ).toBeDisabled();
    await expect(checkout).toContainText(
      "Asking the payment company whether the guest finished paying. Don't take the payment another way until it answers.",
    );
    // Longer than the bill's 5-second re-read: it waits for the stop.
    await page.waitForTimeout(6_500);
    expect(billReadsDuringStop).toBe(0);
    await checkout.screenshot({ path: `test-results/table-phone-stopping-${width}.png` });
    answerStop();
    await expect(checkout).toContainText("Phone payment stopped. Take the payment here.");
    await expect(checkout.getByRole("radio", { name: "Cash" })).toBeVisible();
    // v15 b12: said where the phone payment was, above how the table pays — not under "Cancel
    // checkout" — and in the panel's own text size.
    const stoppedLine = checkout.locator(".table-checkout__phone-stopped");
    await expect(stoppedLine).toHaveText("Phone payment stopped. Take the payment here.");
    const before = (a: string, b: string) =>
      page.evaluate(
        ({ first, second }) => {
          const x = document.querySelector(first);
          const y = document.querySelector(second);
          return (
            x !== null &&
            y !== null &&
            (x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
          );
        },
        { first: a, second: b },
      );
    expect(await before(".table-checkout__phone-stopped", ".table-checkout__method")).toBe(true);
    expect(await before(".table-checkout__phone-stopped", ".table-checkout__cancel")).toBe(true);
    expect(
      await stoppedLine.evaluate((element) =>
        Number.parseFloat(getComputedStyle(element).fontSize),
      ),
    ).toBeGreaterThanOrEqual(16);
    await checkout.screenshot({ path: `test-results/table-phone-stopped-${width}.png` });
    await expect(checkout).not.toContainText("Asking the payment company");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  });

// v15 batch 11 review: a stop that never answers (Wi-Fi dropped mid-request) is given up. Staff are
// told it isn't known whether it stopped, never that they lack access or were signed out, and the
// bill's re-reads start again, so a guest who finished paying meanwhile reads paid.
for (const width of [390, 1024, 1440])
  test(`@production a phone payment stop that never answers is given up and the bill read again at ${width}`, async ({
    page,
  }) => {
    await page.clock.install({ time: new Date("2026-10-15T19:02:00.000Z") });
    await page.setViewportSize({ width, height: 900 });
    await floor(page, { phase: "Closing", version: 7 });
    await page.route("**/merchant/dining/table-close-plan", (route) =>
      route.fulfill({
        headers,
        json: {
          orderReference: id(3),
          diningSessionReference: id(2),
          orderVersion: 4,
          observedAt: "2026-10-15T19:00:00.000Z",
          rounds: [],
          closeBlockers: ["ORDER_BALANCE_UNPAID"],
          totals: { onlineMinor: "0", cardMachineMinor: "0" },
        },
      }),
    );
    let guestPaid = false;
    const paying = {
      ...unpaidBill("Closing", 7),
      onlinePayment: {
        status: "InProgress",
        totalMinor: "3843",
        tipMinor: "450",
        startedAt: "2026-10-15T19:01:00.000Z",
      },
    };
    const paid = {
      ...unpaidBill("Closing", 7),
      rounds: unpaidBill("Closing", 7).rounds.map((round) => ({ ...round, paid: true })),
      owed: { subtotalMinor: "0", taxMinor: "0", totalMinor: "0" },
      settlement: {
        method: "Online",
        roundsMinor: "3393",
        tipMinor: "450",
        roundingMinor: "0",
        totalMinor: "3843",
        tenderedMinor: null,
        changeMinor: null,
        recordedAt: "2026-10-15T19:02:10.000Z",
        recordedAfterOutage: false,
      },
    };
    // While the connection is down, a bill read sent never answers either.
    let down = false;
    await page.route("**/merchant/dining/table-bill", async (route) => {
      if (down) return;
      await route.fulfill({ headers, json: guestPaid ? paid : paying });
    });
    let stopsSent = 0;
    // The stop never answers.
    await page.route("**/merchant/dining/table-online-payment/stop", () => {
      stopsSent += 1;
    });
    await page.goto("/operations/dining");
    await page.getByRole("button", { name: "Select T2", exact: true }).click();
    const checkout = page.getByRole("region", { name: "Checkout" });
    const stop = checkout.getByRole("button", { name: "Stop the phone payment" });
    await expect(stop).toBeVisible();
    // The connection drops: the bill's next re-read is sent and never answers, then Stop is pressed.
    down = true;
    await page.clock.runFor(5_500);
    await stop.click();
    await expect(
      checkout.getByRole("button", { name: "Stopping the phone payment…" }),
    ).toBeDisabled();
    await expect.poll(() => stopsSent).toBe(1);
    // The re-read reaches its own limit during the stop: no "trying again" is said, as none runs.
    await page.clock.runFor(25_000);
    await expect(checkout).toContainText("Asking the payment company");
    await expect(checkout).not.toContainText("Trying again by itself");
    // The connection is back; the stop itself never answers and is given up.
    down = false;
    await page.clock.runFor(6_000);
    await expect(
      checkout.getByText(
        "No answer came about stopping the phone payment, so it isn't known whether it stopped or whether the guest paid. The bill is being read again: check it before taking the payment another way.",
      ),
    ).toBeVisible();
    await expect(checkout).not.toContainText("Asking the payment company");
    await expect(checkout).not.toContainText("Your access doesn't allow this");
    await expect(page.getByText("signed out", { exact: false })).toHaveCount(0);
    // The bill was read again: the phone payment still reads open, and Stop can be pressed again.
    await expect(stop).toBeEnabled();
    await checkout.screenshot({ path: `test-results/table-phone-stop-unanswered-${width}.png` });
    // The guest finishes paying on the phone: the next re-read shows it paid, nothing more to take.
    guestPaid = true;
    await page.clock.runFor(5_500);
    await expect(checkout).toContainText("Paid in full.");
    await expect(checkout.getByRole("radio", { name: "Cash" })).toHaveCount(0);
    await expect(stop).toHaveCount(0);
    expect(stopsSent).toBe(1);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await expectNoInternalText(page);
  });

// b13 (v15 b12 live, TM2 by-rounds split): after round 1 was comped, staff read "Part 1 · $14.13
// / Part 2 · $14.12" next to "$14.13 to go". A split the bill outgrew lists no old parts.
for (const width of [1440, 1024, 390])
  test(`@production a split a comp made stale shows the whole bill only, never its old parts, at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await floor(page, { phase: "Closing", version: 7 });
    await page.route("**/merchant/dining/table-close-plan", (route) =>
      route.fulfill({
        headers,
        json: {
          orderReference: id(3),
          diningSessionReference: id(2),
          orderVersion: 4,
          observedAt: "2026-10-15T19:00:00.000Z",
          rounds: [],
          closeBlockers: ["ORDER_BALANCE_UNPAID"],
          totals: { onlineMinor: "0", cardMachineMinor: "0" },
        },
      }),
    );
    const bill = unpaidBill("Closing", 7);
    const part = (partNumber: number, amountMinor: string, round: number) => ({
      partNumber,
      amountMinor,
      subtotalMinor: "1250",
      taxMinor: "163",
      roundNumbers: [round],
      dishes: [],
      payment: null,
      guestPaying: false,
    });
    const [first, second] = bill.rounds;
    if (first === undefined || second === undefined) throw new Error("fixture");
    await page.route("**/merchant/dining/table-bill", (route) =>
      route.fulfill({
        headers,
        json: {
          ...bill,
          rounds: [
            {
              ...first,
              items: first.items.map((item) => ({
                ...item,
                reduction: {
                  kind: "Comp",
                  percent: null,
                  amountMinor: item.totalMinor,
                  netMinor: item.subtotalMinor,
                },
                totalMinor: "0",
              })),
              subtotalMinor: "0",
              taxMinor: "0",
              totalMinor: "0",
              taxRoundingMinor: "0",
            },
            { ...second, taxRoundingMinor: "0" },
          ],
          taxRoundingMinor: "0",
          owed: { subtotalMinor: "1000", taxMinor: "130", totalMinor: "1130" },
          consistent: false,
          matchesOrderApartFromSplit: true,
          tips: { enabled: true, tierPercents: [10, 15, 18] },
          split: {
            mode: "ByRounds",
            stale: true,
            paidInFull: false,
            dishChoices: [],
            parts: [part(1, "2263", 1), part(2, "1130", 2)],
            paidParts: 0,
            remainingMinor: "1130",
          },
        },
      }),
    );
    await page.goto("/operations/dining");
    await page.getByRole("button", { name: "Select T2", exact: true }).click();
    const checkout = page.getByRole("region", { name: "Checkout" });
    await expect(
      checkout.getByText(
        "The bill changed after it was split: it is now $11.30 for the whole table. Split it again before taking payments.",
      ),
    ).toBeVisible();
    await expect(checkout.getByText(/Part 1 ·|Part 2 ·/u)).toHaveCount(0);
    await expect(checkout.getByText(/parts paid/u)).toHaveCount(0);
    await expect(checkout.getByRole("button", { name: "Collect this part" })).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(0);
    await page.screenshot({
      path: test.info().outputPath(`b13-stale-split-${width}.png`),
      fullPage: true,
    });
  });

// b13 (v15 b12 live, SBC 1): a table comped to $0 with 3 dishes ready read "Nothing to pay ·
// close when the guests leave" and offered no Serve all (dining-serving.spec covers Mark served).
for (const width of [1440, 1024, 390])
  test(`@production a table comped to nothing with dishes ready offers Serve all on its row at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await floor(page, { phase: "Closing", version: 7 });
    // The table's serving progress: two dishes ready at the pass.
    await page.route("**/merchant/dining/order-progress", (route) =>
      route.fulfill({
        headers,
        json: {
          orderReference: id(3),
          tableLabel: "T2",
          diningSessionReference: id(2),
          sessionPhase: "Closing",
          closureStatus: "Open",
          closureVersion: 0,
          currentOrderVersion: 4,
          sessionVersion: 7,
          tableAssignmentVersion: 1,
          orderVersion: 4,
          phase: "Accepted",
          observedAt: "2026-10-15T19:00:00.000Z",
          items: [21, 22].map((batch, index) => ({
            orderItemReference: id(100 + batch),
            orderBatchReference: id(batch),
            displayName: index === 0 ? "Shoyu Ramen" : "Gyoza",
            batchSequence: index + 1,
            itemOrdinal: 1,
            phase: "Ready",
            orderedQuantity: 1,
            deliveredQuantity: 0,
            remainingQuantity: 1,
            itemServiceVersion: 1,
          })),
        },
      }),
    );
    await page.route("**/merchant/dining/table-close-plan", (route) =>
      route.fulfill({
        headers,
        json: {
          orderReference: id(3),
          diningSessionReference: id(2),
          orderVersion: 4,
          observedAt: "2026-10-15T19:00:00.000Z",
          rounds: [],
          closeBlockers: ["DINING_ITEMS_UNSERVED"],
          totals: { onlineMinor: "0", cardMachineMinor: "0" },
        },
      }),
    );
    const bill = unpaidBill("Closing", 7);
    await page.route("**/merchant/dining/table-bill", (route) =>
      route.fulfill({
        headers,
        json: {
          ...bill,
          rounds: bill.rounds.map((round) => ({
            ...round,
            items: round.items.map((item) => ({
              ...item,
              reduction: {
                kind: "Comp",
                percent: null,
                amountMinor: item.totalMinor,
                netMinor: item.subtotalMinor,
              },
              totalMinor: "0",
            })),
            subtotalMinor: "0",
            taxMinor: "0",
            totalMinor: "0",
            taxRoundingMinor: "0",
          })),
          taxRoundingMinor: "0",
          owed: { subtotalMinor: "0", taxMinor: "0", totalMinor: "0" },
          tips: { enabled: true, tierPercents: [10, 15, 18] },
          split: null,
        },
      }),
    );
    await page.goto("/operations/dining");
    await expect(page.getByText("2 dishes ready to serve")).toBeVisible();
    await expect(page.getByRole("button", { name: "Serve all" })).toBeVisible();
    await expect(page.getByText("Nothing to pay · close when the guests leave")).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(0);
    await page.screenshot({
      path: test.info().outputPath(`b13-serve-at-zero-${width}.png`),
      fullPage: true,
    });
  });

// b24 (b23 live check): checkout's tip and "How the table pays" were drawn as chips with the chosen
// one a black pill. v3 chooses as Orders' filters and the comp panel do: plain words, the chosen
// one accent words at 600 over an accent line; still radios (arrow keys move the choice), with a
// visible focus ring and 44px targets on a phone.
for (const language of ["en", "zh-Hans"] as const)
  test(`@production checkout's tip and payment choices read as v3 choices, not black pills (${language})`, async ({
    page,
  }) => {
    const zh = language === "zh-Hans";
    if (zh)
      await page.addInitScript(() => {
        window.localStorage.setItem("bop.merchant.language", "zh-Hans");
      });
    const state: { phase: "Active" | "Closing"; version: number } = {
      phase: "Closing",
      version: 7,
    };
    await floor(page, state);
    await page.route("**/merchant/dining/table-close-plan", (route) =>
      route.fulfill({
        headers,
        json: {
          orderReference: id(3),
          diningSessionReference: id(2),
          orderVersion: 4,
          observedAt: "2026-10-15T19:00:00.000Z",
          rounds: [],
          closeBlockers: ["ORDER_BALANCE_UNPAID"],
          totals: { onlineMinor: "0", cardMachineMinor: "0" },
        },
      }),
    );
    await page.route("**/merchant/dining/table-bill", (route) =>
      route.fulfill({ headers, json: unpaidBill("Closing", 7) }),
    );
    await page.goto("/operations/dining");
    await page.getByRole("button", { name: zh ? "选择 T2" : "Select T2", exact: true }).click();
    const checkout = page.getByRole("region", { name: zh ? "结账" : "Checkout" });
    const tip = checkout.getByRole("group", { name: zh ? "小费" : "Tip" });
    const method = checkout.getByRole("group", { name: zh ? "付款方式" : "How the table pays" });
    await tip.getByRole("radio", { name: /15%/u }).check();
    await method.getByRole("radio", { name: zh ? "现金" : "Cash" }).check();
    const plain = {
      background: "rgba(0, 0, 0, 0)",
      color: "rgb(23, 23, 23)",
      weight: "400",
      line: "rgba(0, 0, 0, 0)",
    };
    const chosen = { background: "rgba(0, 0, 0, 0)", color: accent, weight: "600", line: accent };
    for (const group of [tip, method]) {
      const labels = group.locator("label");
      for (const index of Array.from({ length: await labels.count() }, (_, n) => n)) {
        const label = labels.nth(index);
        const checked = await label.getByRole("radio").isChecked();
        expect(await choiceLook(label)).toEqual(checked ? chosen : plain);
      }
    }
    // The split beside them chooses the same way (the Owner's 2026-11-03 "looks chosen, as the
    // tip and payment method do"), not a black pill.
    const modes = checkout.locator(".table-split__modes button");
    for (const index of Array.from({ length: await modes.count() }, (_, n) => n)) {
      const mode = modes.nth(index);
      const pressed = (await mode.getAttribute("aria-pressed")) === "true";
      expect(await choiceLook(mode)).toEqual(pressed ? chosen : plain);
    }
    // Still a radio group: the arrow key moves the choice, and the focus ring shows where it is.
    const cash = method.getByRole("radio", { name: zh ? "现金" : "Cash" });
    await cash.focus();
    await page.keyboard.press("ArrowLeft");
    const card = method.getByRole("radio", { name: zh ? "刷卡机" : "Card machine" });
    await expect(card).toBeChecked();
    await expect(card).toBeFocused();
    const ring = await card.locator("xpath=..").evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        style: style.outlineStyle,
        width: style.outlineWidth,
        color: style.outlineColor,
        offset: style.outlineOffset,
      };
    });
    expect(ring).toEqual({ style: "solid", width: "2px", color: accent, offset: "2px" });
    // b24 review: the words kept for the width at 600 are never read out.
    await expect(
      method.getByRole("radio", { name: zh ? "现金" : "Cash", exact: true }),
    ).toHaveCount(1);
    await expect(
      checkout.getByRole("button", { name: zh ? "整桌一起" : "All together", exact: true }),
    ).toHaveCount(1);
    const shots = process.env.B24_SHOTS ?? "test-results-b24/shots";
    for (const width of [1440, 1024, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      if (width === 390)
        for (const group of [tip, method]) {
          const heights = await group
            .locator("label")
            .evaluateAll((labels) => labels.map((label) => label.getBoundingClientRect().height));
          expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
        }
      // b24 review (seen at 390 zh-Hans): choosing another tip or method moves nothing, at any width.
      const boxes = () =>
        checkout
          .locator(
            ".table-checkout__tip label, .table-checkout__method label, .table-split__modes button",
          )
          .evaluateAll((elements) =>
            elements.map((element) => {
              // Where each choice sits in its own group (the page may scroll to the one checked).
              const box = element.getBoundingClientRect();
              const group = element.parentElement?.getBoundingClientRect() ?? box;
              return [box.x - group.x, box.y - group.y, box.width, box.height].map((value) =>
                Math.round(value * 4),
              );
            }),
          );
      const before = await boxes();
      await tip.getByRole("radio", { name: zh ? "不加小费" : "No tip" }).check();
      await method.getByRole("radio", { name: zh ? "现金" : "Cash", exact: true }).check();
      expect(await boxes()).toEqual(before);
      await tip.getByRole("radio", { name: /15%/u }).check();
      await card.check();
      expect(await boxes()).toEqual(before);
      await checkout.scrollIntoViewIfNeeded();
      await page.screenshot({
        path: `${shots}/tables-checkout-choices-${language}-${String(width)}.png`,
        fullPage: true,
      });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    const axe = await new AxeBuilder({ page })
      .include(".table-checkout")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      axe.violations
        .filter((v) => v.impact === "serious" || v.impact === "critical")
        .map((v) => v.id),
    ).toEqual([]);
  });

// b25 (live24): a round taken off the bill whole read "Round 1 $0.00" with no dishes and no word,
// while the table above said "Taken off the bill · not charged". Checkout names its dishes with
// the same words as Orders; the money is unchanged (the round owes nothing, the bill is round 2).
const shots25 = process.env.B25_SHOTS ?? "test-results-b25/shots";
for (const language of ["en", "zh-Hans"] as const)
  test(`@production checkout names the dishes of a round taken off the bill whole (${language})`, async ({
    page,
  }) => {
    if (language === "zh-Hans")
      await page.addInitScript(() =>
        window.localStorage.setItem("bop.merchant.language", "zh-Hans"),
      );
    await floor(page, { phase: "Closing", version: 7 });
    await page.route("**/merchant/dining/table-close-plan", (route) =>
      route.fulfill({
        headers,
        json: {
          orderReference: id(3),
          diningSessionReference: id(2),
          orderVersion: 4,
          observedAt: "2026-10-15T19:00:00.000Z",
          rounds: [],
          closeBlockers: ["ORDER_BALANCE_UNPAID"],
          totals: { onlineMinor: "0", cardMachineMinor: "0" },
        },
      }),
    );
    const bill = unpaidBill("Closing", 7);
    const [first, second] = bill.rounds;
    await page.route("**/merchant/dining/table-bill", (route) =>
      route.fulfill({
        headers,
        json: {
          ...bill,
          rounds: [
            {
              ...first,
              items: [],
              takenOffDishes: [
                { orderItemReference: id(901), quantity: 1, displayName: "Shoyu Ramen" },
                { orderItemReference: id(903), quantity: 2, displayName: "Edamame" },
              ],
              subtotalMinor: "0",
              taxMinor: "0",
              totalMinor: "0",
            },
            second,
          ],
          owed: { subtotalMinor: "1000", taxMinor: "130", totalMinor: "1130" },
          tips: { enabled: false, tierPercents: [12, 18, 20] },
        },
      }),
    );
    // b25 review: the table's order is answered too, the same as the bill (round 1 taken off
    // whole), so the evidence shows a normal checkout, never the order's outage line beside it.
    const money = (amountMinor: string) => ({ amountMinor, currencyCode: "CAD" });
    const batch = (round: number, removed: string[]) => ({
      orderBatchReference: id(20 + round),
      sequence: round,
      acceptanceStatus: "Accepted",
      canRequestAcceptance: false,
      canCancel: false,
      staffCancellation: null,
      canCancelItems: false,
      unpaidRemovableItems: [],
      unpaidRemovedItems: removed,
      compableItems: [],
      compedItems: [],
    });
    const order = {
      orderReference: id(3),
      orderNumber: "ORD-3",
      orderType: "DineIn",
      sourceChannel: "Qr",
      submittedAt: "2026-10-15T18:10:00.000Z",
      observedAt: "2026-10-15T19:00:00.000Z",
      initialBatchReference: id(21),
      batches: [batch(1, [id(901), id(903)]), batch(2, [])],
      canRequestAcceptance: false,
      readyToServeItemCount: 0,
      tableBill: { totalMinor: "1130", paid: null },
      currentPhase: "Fulfilled",
      currentVersion: 4,
      unfulfillable: null,
      pickupNotCollected: false,
      acceptBy: null,
      awaitingPayment: false,
    };
    const line = (n: number, round: number, name: string, quantity: number, minor: number) => ({
      orderItemReference: id(n),
      orderBatchReference: id(20 + round),
      name,
      options: [],
      quantity,
      customerNote: null,
      unitPrice: money(String(minor)),
      subtotal: money(String(minor * quantity)),
      discount: money("0"),
      tax: money(String(Math.round(minor * quantity * 0.13))),
      fee: money("0"),
      total: money(String(minor * quantity + Math.round(minor * quantity * 0.13))),
      canCancel: false,
      cancellation: null,
    });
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
            items: [
              line(901, 1, "Shoyu Ramen", 1, 2003),
              line(903, 1, "Edamame", 2, 500),
              line(902, 2, "Gyoza", 1, 1000),
            ],
            // The order's lines as ordered; the page takes round 1's off the bill itself.
            totals: {
              subtotal: money("4003"),
              discount: money("0"),
              tax: money("520"),
              fee: money("0"),
              taxRounding: money("0"),
              total: money("4523"),
            },
          },
        },
      }),
    );
    await page.goto("/operations/dining");
    const zh = language === "zh-Hans";
    await page.getByRole("button", { name: zh ? "选择 T2" : "Select T2", exact: true }).click();
    const checkout = page.getByRole("region", { name: zh ? "结账" : "Checkout" });
    const round1 = checkout.locator(".table-checkout__rounds > li").first();
    const off = zh ? "已从账单删除 · 不收费" : "Taken off the bill · not charged";
    await expect(round1).toContainText(zh ? "第 1 轮" : "Round 1");
    await expect(round1).toContainText("$0.00");
    await expect(round1.getByRole("listitem")).toHaveCount(2);
    await expect(round1.getByRole("listitem").first()).toContainText(`Shoyu Ramen · ${off}`);
    await expect(round1.getByRole("listitem").nth(1)).toContainText(`2 × Edamame · ${off}`);
    // Not charged: no amount beside them, and the total is round 2's alone.
    await expect(round1.getByRole("listitem").first()).not.toContainText("$");
    await expect(checkout).toContainText(zh ? "含税合计$11.30" : "Total with tax$11.30");
    // The table's order above reads normally, with the same words for round 1.
    const tableOrder = page.getByRole("region", { name: zh ? "这桌的订单" : "This table's order" });
    await expect(tableOrder).toContainText(zh ? "第 2 轮" : "Round 2");
    await expect(tableOrder).toContainText(zh ? "已从账单删除" : "Taken off the bill");
    // The table's order adds up to the same bill as checkout: never a negative total.
    await expect(tableOrder).not.toContainText("−$");
    await expect(tableOrder).toContainText("$11.30");
    await expect(
      page.getByText(
        zh
          ? /读不到这桌的订单/u
          : "The table's order could not be read. It is read again with the table.",
      ),
    ).toHaveCount(0);
    for (const width of [1440, 1024, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await round1.scrollIntoViewIfNeeded();
      await page.screenshot({
        path: `${shots25}/tables-checkout-taken-off-${language}-${width}.png`,
        fullPage: true,
      });
    }
    await expectNoInternalText(page, ["Temporarily unavailable"]);
  });

// b26 (v15 live25, TM2 'L25 TCP (TEST)'): three staff rounds of Soy milk $3.25 + Smashed cucumber
// $6.25 ($32.21). Round 1's Soy milk came off ($3.68), round 2 whole ($10.73), then round 1's
// cucumber was comped ($7.06): $10.74 to pay. Staff read "Taken off the bill · not charged $14.40"
// (32.20 with Total and comp) and checkout's round 1 "Comped −$7.06" beside a $6.25 dish at a
// $0.00 round. Now taken off is $14.41 (10.74 + 7.06 + 14.41 = 32.21), and every round reads its
// dishes and comps before tax plus its Tax line, adding up to its total, on Tables and Orders.
const shots26 = process.env.B26_SHOTS ?? "test-results-b26/shots";
for (const language of ["en", "zh-Hans"] as const)
  test(`@production b26: taken off reads what the bill went down by, and each round adds up (${language})`, async ({
    page,
  }) => {
    const zh = language === "zh-Hans";
    if (zh)
      await page.addInitScript(() =>
        window.localStorage.setItem("bop.merchant.language", "zh-Hans"),
      );
    await floor(page, { phase: "Closing", version: 7 }, { timeZone: "America/Toronto" });
    await page.route("**/merchant/dining/table-close-plan", (route) =>
      route.fulfill({
        headers,
        json: {
          orderReference: id(3),
          diningSessionReference: id(2),
          orderVersion: 6,
          observedAt: "2026-10-15T19:00:00.000Z",
          rounds: [],
          closeBlockers: ["ORDER_BALANCE_UNPAID"],
          totals: { onlineMinor: "0", cardMachineMinor: "0" },
        },
      }),
    );
    const base = unpaidBill("Closing", 7);
    const roundOf = (n: number) => ({
      roundNumber: n,
      orderBatchReference: id(20 + n),
      submissionReference: id(30 + n),
      paid: false,
    });
    const soy = (n: number) => ({
      orderItemReference: id(n),
      quantity: 1,
      displayName: "Soy milk",
    });
    const cucumber = (n: number) => ({
      orderItemReference: id(n),
      quantity: 1,
      displayName: "Smashed cucumber",
    });
    await page.route("**/merchant/dining/table-bill", (route) =>
      route.fulfill({
        headers,
        json: {
          ...base,
          rounds: [
            {
              ...roundOf(1),
              items: [
                {
                  ...cucumber(912),
                  subtotalMinor: "625",
                  totalMinor: "1",
                  reduction: {
                    kind: "Comp",
                    percent: null,
                    amountMinor: "706",
                    netMinor: "625",
                  },
                },
              ],
              takenOffDishes: [soy(911)],
              subtotalMinor: "0",
              taxMinor: "0",
              totalMinor: "0",
              taxRoundingMinor: "-1",
            },
            {
              ...roundOf(2),
              items: [],
              takenOffDishes: [soy(921), cucumber(922)],
              subtotalMinor: "0",
              taxMinor: "0",
              totalMinor: "0",
              taxRoundingMinor: "0",
            },
            {
              ...roundOf(3),
              items: [
                { ...soy(931), subtotalMinor: "325", totalMinor: "367", reduction: null },
                { ...cucumber(932), subtotalMinor: "625", totalMinor: "707", reduction: null },
              ],
              takenOffDishes: [],
              subtotalMinor: "950",
              taxMinor: "124",
              totalMinor: "1074",
              taxRoundingMinor: "0",
            },
          ],
          owed: { subtotalMinor: "950", taxMinor: "124", totalMinor: "1074" },
          taxRoundingMinor: "-1",
          tips: { enabled: false, tierPercents: [12, 18, 20] },
        },
      }),
    );
    const money = (amountMinor: string) => ({ amountMinor, currencyCode: "CAD" });
    const batch = (round: number, removed: string[], comped: unknown[]) => ({
      orderBatchReference: id(20 + round),
      sequence: round,
      acceptanceStatus: "Accepted",
      canRequestAcceptance: false,
      canCancel: false,
      staffCancellation: null,
      canCancelItems: false,
      unpaidRemovableItems: [],
      unpaidRemovedItems: removed,
      compableItems: [],
      compedItems: comped,
    });
    const order = {
      orderReference: id(3),
      orderNumber: "ORD-3",
      orderType: "DineIn",
      sourceChannel: "Qr",
      submittedAt: "2026-10-15T18:10:00.000Z",
      observedAt: "2026-10-15T19:00:00.000Z",
      initialBatchReference: id(21),
      batches: [
        batch(
          1,
          [id(911)],
          [
            {
              orderItemReference: id(912),
              kind: "Comp",
              percent: null,
              amountMinor: "706",
              reasonCode: "GOODWILL",
              decidedAt: "2026-10-15T18:50:00.000Z",
              byLabel: "Li",
            },
          ],
        ),
        batch(2, [id(921), id(922)], []),
        batch(3, [], []),
      ],
      canRequestAcceptance: false,
      readyToServeItemCount: 0,
      tableBill: {
        totalMinor: "1074",
        paid: null,
        rounds: [
          { orderBatchReference: id(21), subtotalMinor: "0", taxMinor: "0", totalMinor: "0" },
          { orderBatchReference: id(22), subtotalMinor: "0", taxMinor: "0", totalMinor: "0" },
          {
            orderBatchReference: id(23),
            subtotalMinor: "950",
            taxMinor: "124",
            totalMinor: "1074",
          },
        ],
        removedMinor: "1441",
      },
      currentPhase: "Fulfilled",
      currentVersion: 6,
      unfulfillable: null,
      pickupNotCollected: false,
      acceptBy: null,
      awaitingPayment: false,
    };
    const line = (n: number, round: number, name: string, net: number, tax: number) => ({
      orderItemReference: id(n),
      orderBatchReference: id(20 + round),
      name,
      options: [],
      quantity: 1,
      customerNote: null,
      unitPrice: money(String(net)),
      subtotal: money(String(net)),
      discount: money("0"),
      tax: money(String(tax)),
      fee: money("0"),
      total: money(String(net + tax)),
      canCancel: false,
      cancellation: null,
    });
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
            items: [1, 2, 3].flatMap((round) => [
              line(900 + round * 10 + 1, round, "Soy milk", 325, 42),
              line(900 + round * 10 + 2, round, "Smashed cucumber", 625, 82),
            ]),
            totals: {
              subtotal: money("2850"),
              discount: money("0"),
              tax: money("372"),
              fee: money("0"),
              taxRounding: money("0"),
              total: money("3222"),
            },
          },
        },
      }),
    );
    await page.goto("/operations/dining");
    await page.getByRole("button", { name: zh ? "选择 T2" : "Select T2", exact: true }).click();
    const checkout = page.getByRole("region", { name: zh ? "结账" : "Checkout" });
    const rounds = checkout.locator(".table-checkout__rounds > li");
    const tax = zh ? "税" : "Tax";
    // Round 1: cucumber comped — b63 (F36): one amount, $0.00 after its comp — Tax $0.00: the
    // round's $0.00.
    await expect(rounds.nth(0).locator("ul > li").first()).toContainText(
      zh ? "已免单$0.00" : "Comped$0.00",
    );
    await expect(rounds.nth(0)).not.toContainText("−$6.25");
    await expect(rounds.nth(0)).not.toContainText("$7.06");
    await expect(rounds.nth(0).locator(".table-checkout__round-tax")).toHaveText(`${tax}$0.00`);
    // Round 3: $3.25 + $6.25 + Tax $1.24 = $10.74.
    await expect(rounds.nth(2).locator(".table-checkout__round-tax")).toHaveText(`${tax}$1.24`);
    await expect(rounds.nth(2)).toContainText("$10.74");
    // A round taken off whole has no Tax line: nothing on it is charged.
    await expect(rounds.nth(1).locator(".table-checkout__round-tax")).toHaveCount(0);
    // The table's order: Total $10.74, comp $7.06 with tax, taken off $14.41 — $32.21 as ordered.
    const tableOrder = page.getByRole("region", { name: zh ? "这桌的订单" : "This table's order" });
    await expect(tableOrder).toContainText("$14.41");
    await expect(tableOrder).not.toContainText("$14.40");
    // b63 review (F36, T6): one comp in one form — the cucumber marked comped at $0.00 on its
    // round (no "before tax" comp line), and the comp recorded once, tax included, above Total.
    await expect(tableOrder).not.toContainText(
      zh ? "免单/折让（税前）" : "Comps and discounts, before tax",
    );
    const round1 = tableOrder.getByRole("region", { name: zh ? "第 1 轮" : "Round 1" });
    await expect(round1.locator(".order-line-comped")).toHaveText(zh ? "已免单" : "Comped");
    await expect(
      round1
        .locator("li")
        .filter({ has: page.locator(".order-line-comped") })
        .locator(".order-line-amount"),
    ).toHaveText("$0.00");
    const comps = tableOrder.getByRole("list", { name: zh ? "免单/折让" : "Comps and discounts" });
    await expect(comps.getByRole("listitem")).toHaveCount(1);
    await expect(comps.getByRole("listitem").first()).toContainText(
      zh ? "含税 $7.06" : "$7.06 with tax",
    );
    await expect(tableOrder).not.toContainText("−$7.06");
    // Above the Total, never under it.
    expect((await comps.boundingBox())?.y ?? 0).toBeLessThan(
      (await tableOrder.locator(".order-lines-totals").first().boundingBox())?.y ?? 0,
    );
    for (const width of [1440, 1024, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await expect
        .poll(() =>
          page.evaluate(
            () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
          ),
        )
        .toBe(true);
      await page.screenshot({
        path: `${shots26}/tables-round-lines-${language}-${width}.png`,
        fullPage: true,
      });
      // The panel scrolls on its own: checkout and the comps under the table's order, as staff
      // scroll to them.
      await checkout.scrollIntoViewIfNeeded();
      await checkout.screenshot({ path: `${shots26}/tables-checkout-${language}-${width}.png` });
      await tableOrder.screenshot({
        path: `${shots26}/tables-order-${language}-${width}.png`,
      });
    }
    await expectNoInternalText(page, ["Temporarily unavailable"]);
    // The Orders page reads the same figures.
    await page.route("**/merchant/session", (route) =>
      route.fulfill({
        headers,
        json: {
          authenticated: true,
          csrf,
          workspace: {
            screenId: "HOME-OVERVIEW",
            selectedScope: {
              brandLabel: "Synthetic Brand",
              storeLabel: "Synthetic Store",
              storeReference: id(99),
              timeZone: "America/Toronto",
            },
            authorizedStores: [
              {
                brandLabel: "Synthetic Brand",
                storeLabel: "Synthetic Store",
                storeReference: id(99),
              },
            ],
            businessDate: "2026-10-15",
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
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/operations/orders/" + id(3));
    const lines = page.getByRole("region", { name: zh ? "所点商品" : "Items ordered" }).first();
    await expect(lines).toContainText("$14.41");
    await expect(lines).not.toContainText("$14.40");
    await expect(lines).toContainText(zh ? "免单/折让（税前）" : "Comps and discounts, before tax");
    for (const width of [1440, 1024, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await page.screenshot({
        path: `${shots26}/orders-round-lines-${language}-${width}.png`,
        fullPage: true,
      });
    }
    await expectNoInternalText(page, ["Temporarily unavailable"]);
  });

// Batch 42 (v15 TM2 zh-Hans): after 按菜分 a part read "牛肉面, 豆浆" with an English comma, while
// the Orders rows of the same Store list "1× 牛肉面、1× 豆浆（热）". Each part now lists its dishes
// as the screen's language does; English keeps its comma.
for (const language of ["en", "zh-Hans"] as const)
  for (const width of [1440, 390])
    test(`@production batch 42: a by-dish part lists its dishes in the screen's language, ${language} ${width}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      if (language === "zh-Hans")
        await page.addInitScript(() => {
          try {
            window.localStorage.setItem("bop.merchant.language", "zh-Hans");
          } catch {
            /* the page falls back to English */
          }
        });
      await floor(page, { phase: "Closing", version: 7 }, { canWriteOff: true });
      await page.route("**/merchant/dining/table-close-plan", (route) =>
        route.fulfill({
          headers,
          json: {
            orderReference: id(3),
            diningSessionReference: id(2),
            orderVersion: 4,
            observedAt: "2026-10-15T19:00:00.000Z",
            rounds: [],
            closeBlockers: [],
            totals: { onlineMinor: "0", cardMachineMinor: "0" },
          },
        }),
      );
      const { splitBillFixture } = await import("../src/table-split.fixtures.js");
      const bill: Record<string, unknown> = {
        ...splitBillFixture(),
        diningSessionReference: id(2),
        orderReference: id(3),
      };
      const split = bill.split as Record<string, unknown>;
      split.mode = "ByItems";
      split.paidParts = 0;
      split.parts = (split.parts as Record<string, unknown>[]).map((part, index) => ({
        ...part,
        payment: null,
        guestPaying: false,
        dishes:
          index === 0
            ? [
                { displayName: "牛肉面", quantity: 1, shared: false },
                { displayName: "豆浆", quantity: 1, shared: false },
              ]
            : [{ displayName: "虾饺", quantity: 2, shared: false }],
      }));
      await page.route("**/merchant/dining/table-bill", (route) =>
        route.fulfill({ headers, json: bill }),
      );
      await page.goto("/operations/dining");
      const zh = language === "zh-Hans";
      await page.getByRole("button", { name: zh ? "选择 T2" : "Select T2", exact: true }).click();
      const first = page.locator(".table-split__dishes").first();
      await expect(first).toHaveText(zh ? "牛肉面、豆浆" : "牛肉面, 豆浆");
      await expect(page.locator(".table-split__dishes").nth(1)).toHaveText("2 × 虾饺");
      const box = await first.boundingBox();
      expect(box).not.toBeNull();
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      await page.screenshot({ path: `test-results/by-dish-parts-${language}-${width}.png` });
    });

// WP-2423 batch 72 (DEC-PAPER-SLIP-AMOUNT for table bills; v15 batch 70 live check, major): a
// pay-at-end table paid on paper during the outage says what the slip took. A difference above
// $5.00 is a manager's (the page says so and that the guests are not charged again); within it, the
// bill is recorded as paid and the slip's amount beside it. Paid in cash on paper, the cash and the
// change were handled then: no cash received to type, the cash total is what is recorded.
for (const language of ["en", "zh-Hans"] as const)
  test(`@production batch 72: a table paid on paper records what the slip took, a manager above $5.00 (${language})`, async ({
    page,
  }) => {
    const zh = language === "zh-Hans";
    if (zh)
      await page.addInitScript(() => {
        try {
          window.localStorage.setItem("bop.merchant.language", "zh-Hans");
        } catch {
          /* the page falls back to English */
        }
      });
    await floor(page, { phase: "Closing", version: 7 }, { timeZone: "America/Toronto" });
    await page.route("**/merchant/dining/table-close-plan", (route) =>
      route.fulfill({
        headers,
        json: {
          orderReference: id(3),
          diningSessionReference: id(2),
          orderVersion: 4,
          observedAt: "2026-10-15T19:00:00.000Z",
          rounds: [],
          closeBlockers: ["ORDER_BALANCE_UNPAID"],
          totals: { onlineMinor: "0", cardMachineMinor: "0" },
        },
      }),
    );
    const now = Date.parse("2026-10-15T19:00:00.000Z");
    await page.clock.install({ time: new Date(now) });
    const paidBill = {
      ...unpaidBill("Closing", 7),
      rounds: unpaidBill("Closing", 7).rounds.map((round) => ({ ...round, paid: true })),
      owed: { subtotalMinor: "0", taxMinor: "0", totalMinor: "0" },
      settlement: {
        method: "Cash",
        roundsMinor: "3393",
        tipMinor: "0",
        roundingMinor: "2",
        totalMinor: "3395",
        tenderedMinor: "3395",
        changeMinor: "0",
        recordedAt: "2026-10-15T19:00:00.000Z",
        recordedAfterOutage: true,
      },
    };
    let recorded = false;
    await page.route("**/merchant/dining/table-bill", (route) =>
      route.fulfill({ headers, json: recorded ? paidBill : unpaidBill("Closing", 7) }),
    );
    const sent: Record<string, unknown>[] = [];
    await page.route("**/merchant/dining/table-settle", (route) => {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      sent.push(body);
      if (body.method === "CardMachine")
        return route.fulfill({
          headers,
          status: 409,
          json: { error: "slip_difference_needs_manager", totalMinor: "3393" },
        });
      recorded = true;
      return route.fulfill({ headers, json: { status: "Recorded", bill: paidBill } });
    });
    const shots = async (step: string) => {
      for (const width of [1440, 1024, 390]) {
        await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        ).toBe(true);
        await page.screenshot({
          path: test.info().outputPath(`b72-table-paper-slip-${step}-${language}-${width}.png`),
          fullPage: true,
        });
      }
      await page.setViewportSize({ width: 1440, height: 900 });
    };
    await page.goto("/operations/dining");
    await page.getByRole("button", { name: zh ? "选择 T2" : "Select T2", exact: true }).click();
    const checkout = page.getByRole("region", { name: zh ? "结账" : "Checkout" });
    await checkout.getByRole("radio", { name: zh ? "不加小费" : "No tip" }).check();
    await checkout.getByRole("radio", { name: zh ? "刷卡机" : "Card machine" }).check();
    await checkout
      .getByRole("checkbox", {
        name: zh
          ? "断网时已收款（现在按纸单补录）"
          : "Paid while the system was down (enter it from paper now)",
      })
      .check();
    await checkout
      .getByLabel(zh ? "付款时间（门店时间）" : "Paid at (store time)")
      .fill("2026-10-15T14:30");
    // The slip took $7.00 less than the $33.93 bill: the staff member charged a wrong amount.
    await checkout
      .getByLabel(zh ? "刷卡机签购单上的金额（$）" : "Amount on the card machine slip ($)")
      .fill("26.93");
    await checkout
      .getByRole("radio", { name: zh ? "刷错了金额" : "Charged the wrong amount" })
      .check();
    await shots("form");
    await checkout
      .getByRole("button", {
        name: zh ? "已用刷卡机付款 · $33.93" : "Paid on card machine · $33.93",
      })
      .click();
    const confirm = checkout.getByRole("alertdialog", {
      name: zh ? "确认收款" : "Confirm the payment",
    });
    await expect(confirm).toContainText(zh ? "纸单实收" : "The paper slip took");
    await expect(confirm).toContainText("$26.93");
    await expect(confirm).toContainText("−$7.00");
    // The machine charged what the slip says: the bill is what is recorded as paid, never
    // "charged on the card machine".
    await expect(confirm).toContainText(zh ? "按账单记为已付" : "Recorded as paid (the bill)");
    await expect(confirm).not.toContainText(zh ? "刷卡机实收" : "Charged on the card machine");
    await shots("confirm");
    await confirm
      .getByRole("button", { name: zh ? "确认已收 $33.93" : "Confirm $33.93 paid" })
      .click();
    expect(sent[0]).toMatchObject({
      method: "CardMachine",
      recordedAfterOutage: true,
      takenAt: "2026-10-15T18:30:00.000Z",
      owedMinor: "3393",
      slipAmountMinor: "2693",
      slipDifferenceReason: "ChargedWrongAmount",
    });
    // Above $5.00: nothing recorded; a manager records it here, and the guests are not charged again.
    const refusal = checkout.getByRole("alert").filter({ hasText: "$33.93" });
    await expect(refusal).toContainText(
      zh ? "经理在这张桌的结账里录入。不要再向客人收款。" : "Don't charge the guests again.",
    );
    await shots("needs-manager");
    // Paid in cash on paper instead: the cash and change were handled then, nothing to type but
    // what the slip says it took ($0.50 less than the $33.95 cash total: a price changed).
    await checkout.getByRole("radio", { name: zh ? "现金" : "Cash" }).check();
    await expect(
      checkout.getByRole("textbox", { name: zh ? "实收现金" : "Cash received" }),
    ).toHaveCount(0);
    await checkout
      .getByLabel(zh ? "纸单上收的现金（$）" : "Cash taken, from the slip ($)")
      .fill("33.45");
    await checkout
      .getByRole("radio", {
        name: zh ? "写纸单后价格改过" : "A price changed since the slip was written",
      })
      .check();
    await checkout
      .getByRole("button", { name: zh ? "已收现金 · $33.95" : "Cash received · $33.95" })
      .click();
    await expect(confirm).toContainText("$33.45");
    await expect(confirm).toContainText("−$0.50");
    await confirm
      .getByRole("button", { name: zh ? "确认已收现金 $33.95" : "Confirm $33.95 cash received" })
      .click();
    expect(sent[1]).toMatchObject({
      method: "Cash",
      tenderedMinor: "3395",
      recordedAfterOutage: true,
      slipAmountMinor: "3345",
      slipDifferenceReason: "PriceChanged",
    });
    await expect(
      page.getByText(
        zh
          ? "T2 号桌：纸单付款已按账单 $33.95 记下。纸单实收 $33.45，差额已连同原因记下。"
          : "Table T2: paid on paper, recorded at the bill's $33.95. The slip took $33.45; the difference is recorded with why.",
      ),
    ).toBeVisible();
    await shots("recorded");
    await expectNoInternalText(page, ["Temporarily unavailable"]);
  });

// Batch 76 (b72 live table-paper-slip-amount, shots/b-confirm-zh-390.png): after a refused slip
// amount (422 slip_amount_invalid) the message sat below Cancel checkout, off screen at 390 while
// staff fixed the slip, and stayed on the confirm step after the slip was corrected. It is said
// under the slip field, in view with it at each width, and is gone once the slip is corrected.
for (const language of ["en", "zh-Hans"] as const)
  test(`@production batch 76: a refused slip amount is said under the slip, in view, and goes once corrected (${language})`, async ({
    page,
  }) => {
    const zh = language === "zh-Hans";
    if (zh)
      await page.addInitScript(() => {
        try {
          window.localStorage.setItem("bop.merchant.language", "zh-Hans");
        } catch {
          /* the page falls back to English */
        }
      });
    await floor(page, { phase: "Closing", version: 7 }, { timeZone: "America/Toronto" });
    await page.route("**/merchant/dining/table-close-plan", (route) =>
      route.fulfill({
        headers,
        json: {
          orderReference: id(3),
          diningSessionReference: id(2),
          orderVersion: 4,
          observedAt: "2026-10-15T19:00:00.000Z",
          rounds: [],
          closeBlockers: ["ORDER_BALANCE_UNPAID"],
          totals: { onlineMinor: "0", cardMachineMinor: "0" },
        },
      }),
    );
    await page.clock.install({ time: new Date("2026-10-15T19:00:00.000Z") });
    await page.route("**/merchant/dining/table-bill", (route) =>
      route.fulfill({ headers, json: unpaidBill("Closing", 7) }),
    );
    const sent: Record<string, unknown>[] = [];
    await page.route("**/merchant/dining/table-settle", (route) => {
      sent.push(route.request().postDataJSON() as Record<string, unknown>);
      return route.fulfill({ headers, status: 422, json: { error: "slip_amount_invalid" } });
    });
    await page.goto("/operations/dining");
    await page.getByRole("button", { name: zh ? "选择 T2" : "Select T2", exact: true }).click();
    const checkout = page.getByRole("region", { name: zh ? "结账" : "Checkout" });
    await checkout.getByRole("radio", { name: zh ? "不加小费" : "No tip" }).check();
    await checkout.getByRole("radio", { name: zh ? "刷卡机" : "Card machine" }).check();
    await checkout
      .getByRole("checkbox", {
        name: zh
          ? "断网时已收款（现在按纸单补录）"
          : "Paid while the system was down (enter it from paper now)",
      })
      .check();
    await checkout
      .getByLabel(zh ? "付款时间（门店时间）" : "Paid at (store time)")
      .fill("2026-10-15T14:30");
    const slip = checkout.getByLabel(
      zh ? "刷卡机签购单上的金额（$）" : "Amount on the card machine slip ($)",
    );
    // A typo: $500.00 for $33.93, and a reason chosen.
    await slip.fill("500.00");
    await checkout
      .getByRole("radio", { name: zh ? "刷错了金额" : "Charged the wrong amount" })
      .check();
    const pay = checkout.getByRole("button", {
      name: zh ? "已用刷卡机付款 · $33.93" : "Paid on card machine · $33.93",
    });
    await pay.click();
    await checkout
      .getByRole("alertdialog", { name: zh ? "确认收款" : "Confirm the payment" })
      .getByRole("button", { name: zh ? "确认已收 $33.93" : "Confirm $33.93 paid" })
      .click();
    expect(sent).toHaveLength(1);
    const refusal = checkout.locator(".table-checkout__slip-amount [role='alert']");
    await expect(refusal).toHaveText(
      zh
        ? "请核对从纸单抄的金额：不能超过账单的两倍，现金要以 5 分为单位。这次没有记下任何内容。"
        : "Check the amount copied from the slip: it can't be more than twice the bill, and cash is in 5 cents. Nothing was recorded.",
    );
    // Said once: not again at the end of the panel.
    await expect(checkout.getByRole("alert")).toHaveCount(1);
    await expect(slip).toHaveAttribute("aria-invalid", "true");
    const cancel = checkout.getByRole("button", { name: zh ? "取消结账" : "Cancel checkout" });
    for (const [width, height] of [
      [1440, 900],
      [1024, 768],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width, height });
      // Staff look at the slip field to fix it: the refusal is on screen with it.
      await slip.scrollIntoViewIfNeeded();
      await expect(refusal, `${language} ${width}`).toBeInViewport();
      const field = await slip.boundingBox();
      const said = await refusal.boundingBox();
      const below = await cancel.boundingBox();
      expect(field && said && below, `${language} ${width}`).toBeTruthy();
      if (field === null || said === null || below === null) return;
      // Under the slip (its hint and reasons between), above Cancel checkout, inside the screen.
      expect(said.y, `${language} ${width}`).toBeGreaterThan(field.y + field.height);
      expect(said.y + said.height, `${language} ${width}`).toBeLessThan(below.y);
      expect(said.x + said.width, `${language} ${width}`).toBeLessThanOrEqual(width);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      await page.screenshot({
        path: test.info().outputPath(`b76-slip-refused-${language}-${width}.png`),
        fullPage: true,
      });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    // Corrected: the refusal is gone, on the form and on the confirm step.
    await slip.fill("33.93");
    await expect(checkout.getByRole("alert")).toHaveCount(0);
    await pay.click();
    await expect(
      checkout.getByRole("alertdialog", { name: zh ? "确认收款" : "Confirm the payment" }),
    ).toBeVisible();
    await expect(checkout).not.toContainText(
      zh ? "请核对从纸单抄的金额" : "Check the amount copied",
    );
    await expectNoInternalText(page, ["Temporarily unavailable"]);
  });
