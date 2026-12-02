import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { expectNoInternalText } from "./internal-text-guard";
import type {
  TableClosePlan,
  TableCloseRound,
  TableCloseRoundState,
} from "../../../apps/api/src/merchant-dining-table-close-plan.js";
import {
  tableClosePlanResponse,
  tableCloseRoundResponse,
} from "../../../apps/api/src/merchant-dining-table-close-plan-response.js";

/**
 * DEC-TABLE-CLOSE-GUESTS-LEFT (WP-2423): a manager closes a table whose guests left. The close
 * dialog lists every round still open in staff words with the refunds, cancels them with the
 * existing staff cancellations (reason "Guests left"), and then closes the table as usual.
 */
const id = (n: number) => "01909968-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const headers = { "cache-control": "no-store" };
const csrf = "a".repeat(43);

async function floor(page: Page, session = { phase: "Active", version: 19 }) {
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
        // Closing out a departed table's rounds cancels and refunds them: a manager.
        canCancelUnpaidRounds: true,
        items: [
          {
            tableReference: id(1),
            stableLabel: "T2",
            areaCode: "MAIN",
            capacity: 4,
            lifecycle: "Published",
            operationalState: "Available",
            aggregateVersion: 2,
            currentDiningSessionReference: id(2),
            elapsedMinutes: 4 * 24 * 60,
            qrCodeValidUntil: "2027-04-12T13:00:00.000Z",
            session: { ...session, orderReference: id(3) },
            staffRoundsAwaitingPayment: [],
          },
        ],
        nextAfterTableReference: null,
      },
    }),
  );
}

const progressItem = (n: number, batch: number, sequence: number, phase: string) => ({
  orderItemReference: id(100 + n),
  orderBatchReference: id(batch),
  displayName: "Latte",
  batchSequence: sequence,
  itemOrdinal: 1,
  phase,
  orderedQuantity: 1,
  deliveredQuantity: 0,
  remainingQuantity: 1,
  itemServiceVersion: 0,
});
const progress = (phase: string, items: unknown[], orderVersion = 19) => ({
  orderReference: id(3),
  tableLabel: "T2",
  diningSessionReference: id(2),
  sessionPhase: "Active",
  closureStatus: "Open",
  closureVersion: 0,
  currentOrderVersion: orderVersion,
  sessionVersion: 19,
  tableAssignmentVersion: 1,
  orderVersion,
  phase,
  observedAt: "2026-10-15T19:00:00.000Z",
  items,
});
// v15 2026-11-06: replies are built with the route's own serializer from a typed plan, so the
// browser reads the shape the server really sends (the route once dropped kitchenReceivedAt).
const planRound = (
  batch: number,
  sequence: number,
  state: TableCloseRoundState,
  refund: TableCloseRound["refund"],
  kitchenReceivedAt: string | null = null,
) =>
  tableCloseRoundResponse({
    orderBatchReference: id(batch),
    sequence,
    state,
    openItemCount: 1,
    startedItemCount: 0,
    readyItemCount: 0,
    cancellableItemReferences: [],
    refund,
    paidAtTable:
      refund?.method === "CardMachine" || refund?.method === "Cash" ? refund.method : null,
    cancelsAt: null,
    kitchenReceivedAt,
  });
const planReply = (
  rounds: readonly TableCloseRound[],
  orderVersion = 19,
  totals: TableClosePlan["totals"] = { onlineMinor: "0", cardMachineMinor: "0", cashMinor: "0" },
  closeBlockers: readonly string[] = [],
) =>
  tableClosePlanResponse({
    orderReference: id(3),
    diningSessionReference: id(2),
    orderVersion,
    observedAt: "2026-10-15T19:00:00.000Z",
    rounds,
    totals,
    closeBlockers,
  });

test("@production a manager closes out a table whose guests left: rounds cancelled with refunds shown first, then the table closes", async ({
  page,
}) => {
  await floor(page);
  let resolved = 0;
  let orderVersion = 19;
  const cancels: Record<string, unknown>[] = [];
  const closing: Record<string, unknown>[] = [];
  const rounds = () =>
    [
      planRound(21, 1, "AlreadyRefunded", { method: "Online", amountMinor: "0" }),
      planRound(24, 4, "PaidNotSent", { method: "Online", amountMinor: "1130" }),
      planRound(29, 9, "NotStarted", { method: "CardMachine", amountMinor: "593" }),
      // v15 DEMO-02 round 16: refunded in full on the card machine item by item already.
      planRound(30, 10, "NotStarted", { method: "CardMachine", amountMinor: "0" }),
    ].slice(resolved);
  await page.route("**/merchant/dining/order-progress", (route) =>
    route.fulfill({
      headers,
      json:
        resolved < 4
          ? progress(
              "Accepted",
              [
                progressItem(1, 21, 1, "Submitted"),
                progressItem(4, 24, 4, "Submitted"),
                progressItem(9, 29, 9, "Accepted"),
                progressItem(10, 30, 10, "Accepted"),
              ],
              orderVersion,
            )
          : progress(
              "Cancelled",
              [
                { ...progressItem(1, 21, 1, "Cancelled") },
                { ...progressItem(4, 24, 4, "Cancelled") },
                { ...progressItem(9, 29, 9, "Cancelled") },
                { ...progressItem(10, 30, 10, "Cancelled") },
              ],
              orderVersion,
            ),
    }),
  );
  await page.route("**/merchant/dining/table-close-plan", (route) => {
    expect(JSON.parse(route.request().postData() ?? "{}")).toEqual({
      orderReference: id(3),
      diningSessionReference: id(2),
    });
    const left = rounds();
    return route.fulfill({
      headers,
      json: planReply(left, orderVersion, {
        onlineMinor: left.some((round) => round.state === "PaidNotSent") ? "1130" : "0",
        cardMachineMinor: left.some((round) => round.orderBatchReference === id(29)) ? "593" : "0",
        cashMinor: "0",
      }),
    });
  });
  await page.route("**/merchant/orders/cancel", (route) => {
    const body = JSON.parse(route.request().postData() ?? "{}") as Record<string, unknown>;
    expect(route.request().headers()["x-bop-csrf"]).toBe(csrf);
    cancels.push(body);
    // The answer for the second round is lost: the same operation is sent again.
    if (cancels.length === 2) return route.abort("failed");
    resolved += 1;
    orderVersion += 1;
    return route.fulfill({
      headers,
      json: {
        status: "Cancelled",
        orderReference: id(3),
        orderBatchReference: body.orderBatchReference,
        cancelledAt: "2026-10-15T19:01:00.000Z",
        refundStatus: "Pending",
        refundMethod: "Online",
        refundAmountMinor: null,
      },
    });
  });
  await page.route("**/merchant/dining/closing", (route) => {
    const body = JSON.parse(route.request().postData() ?? "{}") as Record<string, unknown>;
    closing.push(body);
    return route.fulfill({
      headers,
      json:
        body.action === "Begin"
          ? { status: "Applied", phase: "Closing", sessionVersion: 20 }
          : { status: "Applied", phase: "Closed", sessionVersion: 21 },
    });
  });
  await page.route("**/merchant/orders/close", (route) => {
    closing.push(JSON.parse(route.request().postData() ?? "{}") as Record<string, unknown>);
    return route.fulfill({
      headers,
      json: { status: "Committed", closureVersion: 1, closedOrderVersion: orderVersion },
    });
  });

  await page.goto("/operations/dining");
  await page.getByRole("button", { name: "Select T2", exact: true }).click();
  const dialog = page.getByRole("region", { name: "Close this table" });
  const guests = dialog.getByRole("region", { name: "Guests have left" });
  await expect(guests).toContainText(
    "Round 1: never sent to the kitchen and already refunded in full. It will be closed; nothing more is refunded.",
  );
  await expect(guests).toContainText(
    "Round 4: paid $11.30 online but never sent to the kitchen. It will be cancelled and the guest refunded.",
  );
  await expect(guests).toContainText(
    "Round 9: 1 item not marked started in the kitchen. It will be cancelled; then refund $5.93 on the card machine",
  );
  await expect(guests).toContainText(
    "Round 10: 1 item not marked started in the kitchen, already refunded in full. It will be cancelled; nothing is left to refund.",
  );
  await expect(guests).not.toContainText("$0.00");
  await expect(guests).toContainText(
    // Batch 76 (b73 live): what staff still hand back is its own sentence.
    "refunds $11.30 to the guest online. Staff still refund $5.93 on the card machine.",
  );
  await expect(dialog.getByRole("button", { name: /^Close table/u })).toHaveCount(0);
  const confirm = guests.getByRole("button", { name: "Cancel 4 rounds and refund", exact: true });
  await expect(confirm).toBeDisabled();
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await expect(guests).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.screenshot({ path: `test-results/dining-guests-left-${width}.png`, fullPage: true });
  }
  // The table-state filter offers "Temporarily unavailable" (a blocked table), not a stub.
  await expectNoInternalText(page, ["Temporarily unavailable"]);
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.filter((v) => v.impact === "critical" || v.impact === "serious")).toEqual(
    [],
  );

  await guests.getByRole("checkbox", { name: "The guests at table T2 have left" }).check();
  // Owner 2026-10-25: a danger action is red words without a fill (the lighter red is AA on
  // white only); checked with the button enabled, since axe skips disabled controls.
  await expect(confirm).toBeEnabled();
  await expect(confirm).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(confirm).toHaveCSS("color", "rgb(191, 85, 82)");
  const enabledAxe = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
  expect(enabledAxe.violations).toEqual([]);
  await confirm.click();
  // The lost answer: retry resends the same operation; nothing is done twice.
  const retry = guests.getByRole("button", { name: "Try again", exact: true });
  await expect(retry).toBeEnabled();
  await expect(guests).toContainText("nothing is cancelled or refunded twice");
  // The list is read again after the failed step: round 1, already closed out, is gone.
  await expect(guests).toContainText("Round 4: paid $11.30 online");
  await expect(guests).not.toContainText("Round 1:");
  await retry.click();
  await expect(dialog.getByRole("button", { name: "Close table T2", exact: true })).toBeVisible();
  expect(cancels).toHaveLength(5);
  expect(cancels[2]).toEqual(cancels[1]);
  expect(cancels.map((body) => [body.orderBatchReference, body.expectedOrderVersion])).toEqual([
    [id(21), 19],
    [id(24), 20],
    [id(24), 20],
    [id(29), 21],
    [id(30), 22],
  ]);
  for (const body of cancels) expect(body.reasonCode).toBe("GUEST_LEFT");

  // The table then closes as usual; its fully cancelled order is closed as cancelled.
  await dialog.getByRole("button", { name: "Close table T2", exact: true }).click();
  await expect(page.getByText("Table T2 is closed. Clean it, then mark it cleaned.")).toBeVisible();
  expect(closing.map((body) => body.action ?? body.reasonCode)).toEqual([
    "Begin",
    "ORDER_CANCELLED",
    "Finalize",
  ]);
});

test("@production a table whose order is no longer found says so instead of blaming the connection", async ({
  page,
}) => {
  await floor(page);
  await page.route("**/merchant/dining/order-progress", (route) =>
    route.fulfill({ status: 404, headers, json: { error: "dining_order_progress_unavailable" } }),
  );
  await page.route("**/merchant/dining/table-close-plan", (route) =>
    route.fulfill({ status: 404, headers, json: { error: "dining_table_close_plan_not_found" } }),
  );
  await page.goto("/operations/dining");
  await page.getByRole("button", { name: "Select T2", exact: true }).click();
  await expect(
    page.getByText(
      "This table's order wasn't found at this store. Refresh the tables and try again.",
    ),
  ).toBeVisible();
  await expect(page.getByText(/Check the connection/u)).toHaveCount(0);
});

test("@production B759: a table left in Closing names what still stops it, then closing continues from there", async ({
  page,
}) => {
  // v15 DEMO-02: every round cancelled and refunded, the session already Closing (v20), the
  // order still open. The close dialog says what the server's close evaluation still waits for,
  // never an empty list or a permission message; once resolved, Close continues from Closing.
  await floor(page, { phase: "Closing", version: 20 });
  let blockers = ["REFUND_PENDING"];
  let closeAnswers = 0;
  const closing: Record<string, unknown>[] = [];
  await page.route("**/merchant/dining/order-progress", (route) =>
    route.fulfill({
      headers,
      json: {
        ...progress("Cancelled", [{ ...progressItem(1, 21, 1, "Cancelled") }], 38),
        sessionPhase: "Closing",
        sessionVersion: 20,
      },
    }),
  );
  await page.route("**/merchant/dining/table-close-plan", (route) =>
    route.fulfill({
      headers,
      json: planReply([], 38, undefined, blockers),
    }),
  );
  await page.route("**/merchant/orders/close", (route) => {
    closing.push(JSON.parse(route.request().postData() ?? "{}") as Record<string, unknown>);
    closeAnswers += 1;
    return closeAnswers === 1
      ? route.fulfill({
          status: 409,
          headers,
          json: { error: "order_not_ready", reasons: ["REFUND_PENDING"] },
        })
      : route.fulfill({
          headers,
          json: { status: "Committed", closureVersion: 1, closedOrderVersion: 38 },
        });
  });
  await page.route("**/merchant/dining/closing", (route) => {
    closing.push(JSON.parse(route.request().postData() ?? "{}") as Record<string, unknown>);
    return route.fulfill({
      headers,
      json: { status: "Applied", phase: "Closed", sessionVersion: 21 },
    });
  });

  await page.goto("/operations/dining");
  await page.getByRole("button", { name: "Select T2", exact: true }).click();
  const dialog = page.getByRole("region", { name: "Close this table" });
  await expect(dialog).toContainText("This table can't be closed yet:");
  await expect(dialog.getByRole("listitem")).toContainText([
    "A refund is still being made (online, or not yet recorded as refunded on the card machine).",
  ]);
  await expect(dialog.getByRole("button", { name: /^Close table/u })).toHaveCount(0);
  await expectNoInternalText(page, ["Temporarily unavailable"]);

  // The refund is made; checking again offers Close. A refusal still names why, not access.
  blockers = [];
  await dialog.getByRole("button", { name: "Check again", exact: true }).click();
  const close = dialog.getByRole("button", { name: "Close table T2", exact: true });
  await expect(close).toBeVisible();
  await expect(dialog).not.toContainText("can't be closed yet");
  await close.click();
  const alert = dialog.getByRole("alert");
  await expect(alert).toContainText("The table wasn't closed yet:");
  await expect(alert).toContainText("A refund is still being made");
  await expect(page.getByText(/access doesn't allow/u)).toHaveCount(0);
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.screenshot({
      path: `test-results/dining-b759-closing-${width}.png`,
      fullPage: true,
    });
  }
  await dialog.getByRole("button", { name: "Close table T2", exact: true }).click();
  await expect(page.getByText("Table T2 is closed. Clean it, then mark it cleaned.")).toBeVisible();
  // No new Begin: the order close, then Finalize at the Closing session's version.
  expect(closing.map((body) => body.action ?? body.reasonCode)).toEqual([
    "ORDER_CANCELLED",
    "ORDER_CANCELLED",
    "Finalize",
  ]);
  expect(closing[2]).toMatchObject({ expectedSessionVersion: 20 });
});

async function openRounds(page: Page, reply: unknown, items: unknown[]) {
  await page.route("**/merchant/dining/order-progress", (route) =>
    route.fulfill({ headers, json: progress("Accepted", items) }),
  );
  await page.route("**/merchant/dining/table-close-plan", (route) =>
    route.fulfill({ headers, json: reply }),
  );
  await page.goto("/operations/dining");
  await page.getByRole("button", { name: "Select T2", exact: true }).click();
  return page.getByRole("region", { name: "Close this table" });
}

test("@production v15 2026-11-06: a pay-later table with a dish still to serve shows its round, not a read failure", async ({
  page,
}) => {
  // Live repro (Fireside Hotpot): one staff round on the table bill, a dish not yet served.
  await floor(page);
  const dialog = await openRounds(
    page,
    planReply([planRound(21, 1, "OnTableBill", null, "2026-10-15T18:50:00.000Z")]),
    [progressItem(1, 21, 1, "Accepted")],
  );
  const serve = dialog.getByRole("region", { name: "Dishes still to serve" });
  await expect(serve).toContainText("Round 1:");
  await expect(serve).toContainText("Serve them when they're ready");
  await expect(page.getByText("Couldn't check the table's open rounds. Try again.")).toHaveCount(0);
  await expect(dialog.getByRole("region", { name: "Guests have left" })).toHaveCount(0);
  await expectNoInternalText(page, ["Temporarily unavailable"]);
});

test("@production v15 2026-11-06: the kitchen note names the round the kitchen has had a while", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-10-15T19:00:00.000Z"));
  await floor(page);
  const dialog = await openRounds(
    page,
    planReply(
      [
        // Received a minute ago: no warning of its own.
        planRound(
          21,
          1,
          "NotStarted",
          { method: "Online", amountMinor: "500" },
          "2026-10-15T18:59:00.000Z",
        ),
        // Received five minutes ago: the kitchen may already be making it.
        planRound(
          22,
          2,
          "NotStarted",
          { method: "Online", amountMinor: "700" },
          "2026-10-15T18:55:00.000Z",
        ),
      ],
      19,
      { onlineMinor: "1200", cardMachineMinor: "0", cashMinor: "0" },
    ),
    [progressItem(1, 21, 1, "Accepted"), progressItem(2, 22, 2, "Accepted")],
  );
  const guests = dialog.getByRole("region", { name: "Guests have left" });
  await expect(guests).toContainText("Round 2:");
  await expect(guests.getByRole("note")).toHaveText(
    "The kitchen got this 5 min ago and may already be making it. Ask them first.",
  );
  await expect(page.getByText("Couldn't check the table's open rounds. Try again.")).toHaveCount(0);
});

test("@production v15 2026-11-06: a reply from an older server without the kitchen time still shows the rounds", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-10-15T19:00:00.000Z"));
  await floor(page);
  const reply = planReply(
    [planRound(21, 1, "NotStarted", { method: "Online", amountMinor: "500" })],
    19,
    { onlineMinor: "500", cardMachineMinor: "0", cashMinor: "0" },
  );
  const older = {
    ...reply,
    rounds: reply.rounds.map((round) =>
      Object.fromEntries(Object.entries(round).filter(([key]) => key !== "kitchenReceivedAt")),
    ),
  };
  const dialog = await openRounds(page, older, [progressItem(1, 21, 1, "Accepted")]);
  const guests = dialog.getByRole("region", { name: "Guests have left" });
  await expect(guests).toContainText("Round 1: 1 item not marked started in the kitchen");
  await expect(guests.getByText(/may already be making it/u)).toHaveCount(0);
  await expect(page.getByText("Couldn't check the table's open rounds. Try again.")).toHaveCount(0);
});

test("@production v15 staff-round-speed: closing out 3 rounds shows each go, warns before leaving, and never stops silently", async ({
  page,
}) => {
  await floor(page);
  let resolved = 0;
  let planReads = 0;
  const all = [
    planRound(21, 1, "NotPaid", null),
    planRound(22, 2, "NotPaid", null),
    planRound(23, 3, "NotPaid", null),
  ];
  await page.route("**/merchant/dining/order-progress", (route) =>
    route.fulfill({
      headers,
      json:
        resolved < 3
          ? progress("Submitted", [
              progressItem(1, 21, 1, "Submitted"),
              progressItem(2, 22, 2, "Submitted"),
              progressItem(3, 23, 3, "Submitted"),
            ])
          : progress("Cancelled", [
              progressItem(1, 21, 1, "Cancelled"),
              progressItem(2, 22, 2, "Cancelled"),
              progressItem(3, 23, 3, "Cancelled"),
            ]),
    }),
  );
  let failReadOnce = false;
  await page.route("**/merchant/dining/table-close-plan", (route) => {
    planReads += 1;
    // The table can't be read once just after a round was closed out.
    if (failReadOnce) {
      failReadOnce = false;
      return route.abort("failed");
    }
    return route.fulfill({ headers, json: planReply(all.slice(resolved)) });
  });
  let release: (() => void) | null = null;
  const cancels: Record<string, unknown>[] = [];
  await page.route("**/merchant/orders/cancel-unpaid-round", async (route) => {
    const body = JSON.parse(route.request().postData() ?? "{}") as Record<string, unknown>;
    cancels.push(body);
    // The second round's cancellation takes a while: staff see where it stands meanwhile.
    if (cancels.length === 2) await new Promise<void>((resolve) => (release = resolve));
    resolved += 1;
    if (resolved === 2) failReadOnce = true;
    return route.fulfill({
      headers,
      json: {
        status: "Cancelled",
        orderReference: id(3),
        orderBatchReference: body.orderBatchReference,
      },
    });
  });

  await page.goto("/operations/dining");
  await page.getByRole("button", { name: "Select T2", exact: true }).click();
  const guests = page
    .getByRole("region", { name: "Close this table" })
    .getByRole("region", { name: "Guests have left" });
  await guests.getByRole("checkbox", { name: "The guests at table T2 have left" }).check();
  await guests.getByRole("button", { name: "Cancel 3 rounds", exact: true }).click();
  // Round 1 is gone from the list, round 2 is going, and staff are asked to stay.
  await expect(guests.getByRole("button", { name: "Closing out round 2 of 3…" })).toBeDisabled();
  await expect(guests.getByRole("status")).toHaveText(
    "1 of 3 rounds closed out. Stay on this page until every round is closed out.",
  );
  await expect(guests).not.toContainText("Round 1:");
  expect(
    await page.evaluate(() => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    }),
  ).toBe(true);
  await expectNoInternalText(page, ["Temporarily unavailable"]);
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  }
  (release as (() => void) | null)?.();
  // The table could not be read after round 2: said so, never a silent stop with round 3 open.
  await expect(guests.getByRole("alert")).toContainText(
    "We couldn't confirm every round was closed out",
  );
  await expect(guests).toContainText("Round 3:");
  await guests.getByRole("button", { name: "Try again", exact: true }).click();
  await expect(page.getByRole("button", { name: "Close table T2", exact: true })).toBeVisible();
  expect(cancels.map((body) => body.orderBatchReference)).toEqual([id(21), id(22), id(23)]);
  // Nothing to warn about once every round is closed out.
  expect(
    await page.evaluate(() => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    }),
  ).toBe(false);
  expect(planReads).toBeGreaterThan(3);
});
