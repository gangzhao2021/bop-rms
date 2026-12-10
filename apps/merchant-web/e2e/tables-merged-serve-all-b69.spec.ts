import { expect, test } from "@playwright/test";
import { expectNoInternalText } from "./internal-text-guard";

/**
 * Batch 69 (inventory 2026-11-30): table M2's party was merged into M1. On the Tables page, M1's
 * row counted and served only M1's own order: "Serve all" marked M1's dish served and said "All 1
 * item marked served." while M2's two dishes were still waiting at the pass. The row now counts
 * every order on the table and Serve all serves them all, each with its own request (the same one
 * the table's panel sends for that order). Synthetic Store.
 */
const id = (n: number) => "0190a690-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const headers = { "cache-control": "no-store" };
const csrf = "a".repeat(43);
const scope = {
  brandLabel: "Synthetic Brand",
  storeLabel: "Synthetic Store",
  storeReference: id(99),
};
const own = id(1),
  merged = id(2);
// M1's own order: one dish ready. M2's order (merged in): two dishes ready.
const dishes: Record<string, readonly { item: number; name: string }[]> = {
  [own]: [{ item: 11, name: "Beef noodles (TEST)" }],
  [merged]: [
    { item: 21, name: "Dumplings (TEST)" },
    { item: 22, name: "Soy milk (TEST)" },
  ],
};
const sizes = [
  [1440, 900],
  [1024, 768],
  [390, 844],
] as const;

for (const [width, height] of sizes)
  test(`@production b69: Serve all on a merged table serves the merged table's dishes too, at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const served = new Set<string>();
    const sent: { orderReference: string; lines: { orderItemReference: string }[] }[] = [];
    await page.route("**/merchant/session", (route) =>
      route.fulfill({
        headers,
        json: {
          authenticated: true,
          csrf,
          workspace: {
            screenId: "HOME-OVERVIEW",
            selectedScope: { ...scope, timeZone: "America/Toronto" },
            authorizedStores: [scope],
            businessDate: "2026-11-30",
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
          canOperateTables: true,
          canCloseSessions: true,
          items: [
            {
              tableReference: id(70),
              stableLabel: "M1",
              areaCode: "MAIN",
              capacity: 8,
              lifecycle: "Published",
              operationalState: "Available",
              blockReasonCode: null,
              aggregateVersion: 5,
              currentDiningSessionReference: id(71),
              elapsedMinutes: 40,
              qrCodeValidUntil: "2027-04-12T13:00:00.000Z",
              paymentTiming: "PayLater",
              session: {
                phase: "Closing",
                version: 6,
                orderReference: own,
                paymentStarted: false,
                mergedTables: [{ fromTableLabel: "M2", orderReference: merged }],
              },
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
    await page.route("**/merchant/orders", (route) =>
      route.fulfill({ headers, json: { items: [], nextAfterOrderReference: null } }),
    );
    await page.route("**/merchant/dining/order-progress", (route) => {
      const order = (route.request().postDataJSON() as { orderReference: string }).orderReference;
      return route.fulfill({
        headers,
        json: {
          orderReference: order,
          tableLabel: "M1",
          diningSessionReference: id(71),
          sessionPhase: "Closing",
          closureStatus: "Open",
          closureVersion: 0,
          currentOrderVersion: 4,
          sessionVersion: 6,
          tableAssignmentVersion: 2,
          orderVersion: 4,
          phase: "Ready",
          observedAt: "2026-11-30T19:00:00.000Z",
          items: (dishes[order] ?? []).map((dish, index) => {
            const done = served.has(id(dish.item));
            return {
              orderItemReference: id(dish.item),
              orderBatchReference: id(dish.item + 100),
              displayName: dish.name,
              batchSequence: 1,
              itemOrdinal: index + 1,
              phase: done ? "Fulfilled" : "Ready",
              orderedQuantity: 1,
              deliveredQuantity: done ? 1 : 0,
              remainingQuantity: done ? 0 : 1,
              itemServiceVersion: done ? 2 : 1,
            };
          }),
        },
      });
    });
    await page.route("**/merchant/dining/serve-ready", (route) => {
      const body = route.request().postDataJSON() as {
        operationReference: string;
        orderReference: string;
        lines: { orderItemReference: string }[];
      };
      sent.push(body);
      for (const line of body.lines) served.add(line.orderItemReference);
      return route.fulfill({
        headers,
        json: {
          operationReference: body.operationReference,
          served: body.lines.length,
          alreadyServed: 0,
          changed: 0,
          failed: 0,
          lines: body.lines.map((line) => ({
            orderItemReference: line.orderItemReference,
            outcome: "Served",
          })),
        },
      });
    });
    await page.route("**/merchant/dining/table-bill", (route) =>
      route.fulfill({ headers, status: 503, json: { error: "retry_later" } }),
    );

    await page.goto("/operations/dining");
    // Every dish at the pass is counted: M1's one and M2's two.
    await expect(page.getByText("3 dishes ready to serve")).toBeVisible();
    await page.screenshot({
      path: test.info().outputPath(`b69-merged-ready-${width}.png`),
      fullPage: true,
    });
    await page.getByRole("button", { name: "Serve all", exact: true }).click();
    await expect(page.getByText("Table M1: All 3 items marked served.")).toBeVisible();
    expect(sent.map((body) => body.orderReference).sort()).toEqual([own, merged].sort());
    expect(
      sent.flatMap((body) => body.lines.map((line) => line.orderItemReference)).sort(),
    ).toEqual([id(11), id(21), id(22)].sort());
    // Nothing is left at the pass, so the row no longer offers Serve all.
    await expect(page.getByRole("button", { name: "Serve all", exact: true })).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(0);
    await page.screenshot({
      path: test.info().outputPath(`b69-merged-served-${width}.png`),
      fullPage: true,
    });
    await expectNoInternalText(page, ["Temporarily unavailable"]);
  });
