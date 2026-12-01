import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectNoInternalText } from "./internal-text-guard";

/**
 * Batch 55 (v15 b54 live, guest-bill-closed-by-staff): after a guest paid the whole table on their
 * phone (order 63: "Paid in full. Close the table when the guests have left."), the Tables panel
 * still linked "Take order for <table>", order entry opened and let staff build a round, and Send
 * then got POST /merchant/dining/staff-rounds 409 table_unavailable. A table checking out (its
 * dining session Closing, paid or not) takes no staff round. The panel and order entry now follow
 * that rule: no link, a plain note with what to do next; order entry opened directly says so; and
 * a send refused because checkout began while staff built the round says why in plain words and
 * keeps the round on screen.
 *
 * The replies are the live shapes: the Tables list and the table's own bill (settlement Online,
 * owed 0) as v15 served them for L54 GB3 (TEST), with synthetic names and references.
 */
const id = (n: number) => "01909955-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const headers = { "cache-control": "no-store" };
const csrf = "a".repeat(43);
const tableReference = id(40);
const session = id(41);
const order = id(42);
const shots = process.env.B55_SHOTS ?? "test-results-b55/shots";
const widths = [1440, 1024, 390] as const;
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
const price = (amount: string) => ({ status: "Available", amount, currency: "CAD", reason: null });

const menu = {
  screenId: "OPS-ORDER-ENTRY",
  menu: {
    status: "Found",
    schemaVersion: 1,
    projection: {},
    scope: {},
    menu: {
      menuReference: id(1),
      menuVersionReference: id(2),
      releaseReference: id(3),
      locale: "en-CA",
      name: "Dine-in menu",
      effectiveFrom: "2026-10-01T00:00:00.000Z",
      effectiveUntil: null,
      sections: [
        {
          sectionReference: id(4),
          name: "Noodles",
          sellables: [
            {
              sellableReference: id(5),
              productVersionReference: id(6),
              name: "Beef noodles",
              presentationRole: "Standard",
              pinned: false,
              availability: "Available",
              optionRules: [],
              allergenDisclosure: {},
              displayPrice: price("12.50"),
              taxDisplayContext: {},
            },
          ],
        },
      ],
    },
  },
};

interface State {
  phase: "Active" | "Closing";
  version: number;
  paid: boolean;
  /** Marked unavailable on the Tables page (being cleaned). */
  blocked?: boolean;
}

const round = (n: number, paid: boolean) => ({
  roundNumber: n,
  orderBatchReference: id(60 + n),
  items: [
    {
      orderItemReference: id(70 + n),
      quantity: 1,
      displayName: "Beef noodles",
      subtotalMinor: "1250",
      totalMinor: n === 1 ? "1413" : "1412",
      reduction: null,
    },
  ],
  takenOffDishes: [],
  subtotalMinor: "1250",
  taxMinor: n === 1 ? "163" : "162",
  totalMinor: n === 1 ? "1413" : "1412",
  taxRoundingMinor: "0",
  paid,
  orderedBy: n,
  fromTableLabel: null,
  liveOrderedAt: "2026-11-22T19:58:00.000Z",
});
const bill = (state: State) => ({
  diningSessionReference: session,
  sessionPhase: state.phase,
  sessionVersion: state.version,
  paymentTiming: "PayLater",
  tableLabel: "T7",
  orderReference: order,
  rounds: [round(1, state.paid), round(2, state.paid)],
  owed: state.paid
    ? { subtotalMinor: "0", taxMinor: "0", totalMinor: "0" }
    : { subtotalMinor: "2500", taxMinor: "325", totalMinor: "2825" },
  waitingRounds: [],
  taxRoundingMinor: "0",
  consistent: true,
  tips: { enabled: true, tierPercents: [10, 15, 18] },
  // A guest paid the whole table on their phone, no tip.
  settlement: state.paid
    ? {
        method: "Online",
        roundsMinor: "2825",
        tipMinor: "0",
        roundingMinor: "0",
        totalMinor: "2825",
        tenderedMinor: null,
        changeMinor: null,
        recordedAt: "2026-11-22T20:01:00.000Z",
        recordedAfterOutage: false,
      }
    : null,
  split: null,
  writeOff: null,
  onlinePayment: state.paid
    ? { status: "Captured", totalMinor: "2825", startedAt: "2026-11-22T20:00:30.000Z" }
    : null,
});

async function signIn(page: Page, state: State, language: "en" | "zh-Hans") {
  if (language === "zh-Hans")
    await page.addInitScript(() => window.localStorage.setItem("bop.merchant.language", "zh-Hans"));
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
          businessDate: "2026-11-22",
          storeStatus: "Open",
          freshness: "Current",
          dashboardAvailability: "UnavailableUntilWP1905",
          navigation: [
            {
              screenId: "OPS-ORDER-ENTRY",
              label: "Counter order",
              href: "/operations/order-entry",
              permission: "ordering.order.create_staff",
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
  await page.route("**/merchant/dining/tables", (route) =>
    route.fulfill({
      headers,
      json: {
        canOperateTables: false,
        canCloseSessions: true,
        items: [
          {
            tableReference,
            stableLabel: "T7",
            areaCode: "MAIN",
            capacity: 4,
            lifecycle: "Published",
            operationalState: state.blocked === true ? "TemporarilyBlocked" : "Available",
            blockReasonCode: state.blocked === true ? "CLEANING" : null,
            aggregateVersion: 2,
            currentDiningSessionReference: session,
            elapsedMinutes: 3,
            qrCodeValidUntil: "2027-04-12T13:00:00.000Z",
            paymentTiming: "PayLater",
            staffCall: null,
            session: {
              phase: state.phase,
              version: state.version,
              orderReference: order,
              paymentStarted: state.paid,
              mergedTables: [],
            },
            staffRoundsAwaitingPayment: [],
            guestRoundsAwaitingPayment: [],
            roundsAwaitingAcceptance: [],
          },
        ],
        nextAfterTableReference: null,
      },
    }),
  );
  await page.route("**/merchant/dining/table-bill", (route) =>
    route.fulfill({ headers, json: bill(state) }),
  );
  await page.route("**/merchant/dining/table-close-plan", (route) =>
    route.fulfill({
      headers,
      json: {
        orderReference: order,
        diningSessionReference: session,
        orderVersion: 4,
        observedAt: "2026-11-22T20:02:00.000Z",
        rounds: [],
        closeBlockers: state.paid ? [] : ["ORDER_BALANCE_UNPAID"],
        totals: { onlineMinor: state.paid ? "2825" : "0", cardMachineMinor: "0" },
      },
    }),
  );
  await page.route("**/merchant/dining/order-progress", (route) =>
    route.fulfill({
      headers,
      json: {
        orderReference: order,
        tableLabel: "T7",
        diningSessionReference: session,
        sessionPhase: state.phase,
        closureStatus: "Open",
        closureVersion: 0,
        currentOrderVersion: 4,
        sessionVersion: state.version,
        tableAssignmentVersion: 1,
        orderVersion: 4,
        phase: "Fulfilled",
        observedAt: "2026-11-22T20:02:00.000Z",
        items: [1, 2].map((n) => ({
          orderItemReference: id(70 + n),
          orderBatchReference: id(60 + n),
          displayName: "Beef noodles",
          batchSequence: n,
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
  await page.route("**/merchant/dining/closing", (route) => {
    const body = JSON.parse(route.request().postData() ?? "{}") as Record<string, unknown>;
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
  await page.route("**/merchant/dining/sessions/table-cart", (route) =>
    route.fulfill({ headers, json: { cart: null } }),
  );
  await page.route("**/merchant/counter/menu**", (route) => route.fulfill({ headers, json: menu }));
}

const words = {
  en: {
    paid: "Table T7's bill is paid, so no more rounds can be added to it. If the guests want to order more, close the table and press Cleaned, then take their order: it starts a new bill.",
    checkingOut:
      "Table T7 is checking out, so no round can be added to its bill. If the guests want to order more, press Cancel checkout on the table before anyone pays.",
    kept: "Nothing was sent or charged, and this order is still here.",
    // b63 (F35): the table's own panel says it in one short line.
    panelPaid:
      "No new rounds on a paid bill. New dishes start a new bill once the table is closed.",
    panelCheckingOut: "No new rounds while checking out. To add dishes, cancel checkout first.",
    heading: "No round can be added for this table now",
    take: "Take order for table T7",
    select: "Select T7",
    panel: "Selected table details",
    paidInFull: "Paid in full.",
    cancel: "Cancel checkout",
    add: /^Add Beef noodles$/u,
    send: "Send order",
    ticket: "Items in this order",
    // Batch 56: once the table reads as taking no round, the header says so (no bill promise).
    billMeta: "Synthetic Store · Dine-in · added to the table's bill · the table pays at the end",
    heldMeta: "Synthetic Store · Dine-in · no round can be added to this table now",
    checkAgain: "Check the table again",
    openOnTables: "Open table T7 on Tables",
    refused:
      "Table T7 can't take an order now (marked unavailable, or it is checking out or being closed). Check the table on the Tables page.",
    unavailableHeading: "This table can't take an order now",
    unavailable:
      "It may be marked unavailable, or it may not be set up for orders yet. Check it on the Tables page.",
  },
  "zh-Hans": {
    paid: "T7 号桌的账单已付清，不能再加单。客人如还要点，请先关台，再按“已清洁”，然后为他们点单：这会开一张新账单。",
    checkingOut:
      "T7 号桌正在结账，不能再往这张账单加单。客人如还要点，在有人付款前请在这桌按“取消结账”。",
    kept: "没有下单，也没有收款；这张单还在这里。",
    panelPaid: "已付的账不能再加菜。关台后再点，会开一张新账单。",
    panelCheckingOut: "结账中不能加菜。要加菜，先取消结账。",
    heading: "这桌现在不能加单",
    take: "为桌台 T7 点单",
    select: "选择 T7",
    panel: "所选桌台详情",
    paidInFull: "已全部付清。",
    cancel: "取消结账",
    add: /^添加\s?Beef noodles$/u,
    send: "发送订单",
    ticket: "此订单中的商品",
    billMeta: "Synthetic Store · 堂食 · 记入本桌账单 · 最后一起结账",
    heldMeta: "Synthetic Store · 堂食 · 这桌现在不能加单",
    checkAgain: "再查看一次这桌",
    openOnTables: "在桌台页打开 T7 号桌",
    refused: "桌台 T7 目前不能点单（被标记为不可用，或正在结账、关台）。请在桌台页查看这张桌台。",
    unavailableHeading: "这张桌台目前不能点单",
    unavailable: "它可能被标记为不可用，或尚未设置好接受点单。请在桌台页查看。",
  },
} as const;

async function openTable(page: Page, language: "en" | "zh-Hans"): Promise<Locator> {
  await page.goto("/operations/dining");
  await page.getByRole("button", { name: words[language].select, exact: true }).click();
  return page.getByRole("complementary", { name: words[language].panel });
}

/** At each width: nothing runs off the screen and the note sits inside the panel with room left. */
async function fitsAtEachWidth(page: Page, note: Locator, name: string) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await expect(note).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    const box = await note.boundingBox();
    expect(box).not.toBeNull();
    // Wrapped, never clipped: DejaVu (Linux CI) is wider than the macOS fonts.
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width);
    expect(await note.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(
      true,
    );
    await page.screenshot({ path: `${shots}/${name}-${width}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

for (const language of ["en", "zh-Hans"] as const) {
  const said = words[language];

  test(`@production a table a guest paid in full offers no staff round, and says what to do next (${language})`, async ({
    page,
  }) => {
    const state: State = { phase: "Closing", version: 8, paid: true };
    await signIn(page, state, language);
    const rounds: unknown[] = [];
    await page.route("**/merchant/dining/staff-rounds", (route) => {
      rounds.push(route.request().postDataJSON());
      return route.fulfill({ status: 409, headers, json: { error: "table_unavailable" } });
    });
    const panel = await openTable(page, language);
    await expect(panel).toContainText(said.paidInFull);
    await expect(panel.getByRole("link", { name: said.take })).toHaveCount(0);
    const note = panel.getByRole("note").filter({ hasText: said.panelPaid });
    await expect(note).toHaveText(said.panelPaid);
    await fitsAtEachWidth(page, note, `tables-paid-${language}`);
    await expectNoInternalText(page, ["Temporarily unavailable", "暂时不可用"]);

    // Opened directly (a bookmark, or a tab left open), order entry says the same and offers no
    // menu to build a round on.
    await page.goto(`/operations/order-entry?table=${tableReference}`);
    await expect(page.getByRole("heading", { name: said.heading })).toBeVisible();
    const refused = page.getByText(said.paid);
    await expect(refused).toBeVisible();
    await expect(page.getByRole("button", { name: said.send })).toHaveCount(0);
    await fitsAtEachWidth(page, refused, `entry-paid-${language}`);
    await expectNoInternalText(page);
    expect(rounds).toEqual([]);
  });

  test(`@production a table marked unavailable, opened directly, says why without naming checkout (${language})`, async ({
    page,
  }) => {
    // Batch 57 (review): a table checking out or paid gets its own message on direct open, so this
    // one never says "checking out" / "结账".
    const state: State = { phase: "Active", version: 6, paid: false, blocked: true };
    await signIn(page, state, language);
    await page.goto(`/operations/order-entry?table=${tableReference}`);
    await expect(page.getByRole("heading", { name: said.unavailableHeading })).toBeVisible();
    const reason = page.getByText(said.unavailable, { exact: true });
    await expect(reason).toBeVisible();
    await expect(page.getByText(/checking out|结账/u)).toHaveCount(0);
    await expect(page.getByRole("button", { name: said.send })).toHaveCount(0);
    await fitsAtEachWidth(page, reason, `entry-unavailable-${language}`);
    // "marked unavailable" names the state staff set on the Tables page, not a placeholder.
    await expectNoInternalText(page, ["marked unavailable"]);
  });

  test(`@production a table checking out before anyone paid offers no staff round until checkout is cancelled (${language})`, async ({
    page,
  }) => {
    const state: State = { phase: "Closing", version: 7, paid: false };
    await signIn(page, state, language);
    const panel = await openTable(page, language);
    await expect(panel.getByRole("button", { name: said.cancel })).toBeVisible();
    await expect(panel.getByRole("link", { name: said.take })).toHaveCount(0);
    const note = panel.getByRole("note").filter({ hasText: said.panelCheckingOut });
    await expect(note).toBeVisible();
    await fitsAtEachWidth(page, note, `tables-checking-out-${language}`);
    // The guests want more: Cancel checkout, and the round is offered again.
    await panel.getByRole("button", { name: said.cancel }).click();
    await expect(panel.getByRole("link", { name: said.take })).toBeVisible();
    await expect(panel.getByRole("note").filter({ hasText: said.panelCheckingOut })).toHaveCount(0);
  });

  test(`@production a send refused because the guest paid meanwhile says why and keeps the round (${language})`, async ({
    page,
  }) => {
    const state: State = { phase: "Active", version: 6, paid: false };
    await signIn(page, state, language);
    let sends = 0;
    await page.route("**/merchant/dining/staff-rounds", (route) => {
      sends += 1;
      return route.fulfill({ status: 409, headers, json: { error: "table_unavailable" } });
    });
    const panel = await openTable(page, language);
    await panel.getByRole("link", { name: said.take }).click();
    await page.getByRole("button", { name: said.add }).click();
    // Meanwhile staff started checkout and the guest paid the whole table on their phone.
    state.phase = "Closing";
    state.version = 8;
    state.paid = true;
    await page.getByRole("button", { name: said.send }).click();
    const alert = page.getByRole("alert").filter({ hasText: said.kept });
    // Batch 56 (v15 b55 live "…新账单。 没有下单…"): no space after a Chinese full stop.
    await expect(alert).toHaveText(
      language === "en" ? `${said.paid} ${said.kept}` : `${said.paid}${said.kept}`,
    );
    expect(sends).toBe(1);
    // The round is still on screen, as built.
    const ticket = page.getByRole("list", { name: said.ticket });
    await expect(ticket).toContainText("Beef noodles");
    // Batch 56 (v15 b55 live): Send is held with the reason beside it, and the header no longer
    // says the round goes on the table's bill; pressing it posts nothing more.
    const sendButton = page.getByRole("button", { name: said.send });
    await expect(sendButton).toBeDisabled();
    await expect(sendButton).toHaveAccessibleDescription(
      language === "en" ? `${said.paid} ${said.kept}` : `${said.paid}${said.kept}`,
    );
    await expect(page.locator(".workspace-page__meta")).toHaveText(said.heldMeta);
    await expect(
      page.getByText(/goes on the table's bill|记入本桌账单|own join code|入桌码/u),
    ).toHaveCount(0);
    await sendButton.click({ force: true });
    expect(sends).toBe(1);
    // Batch 57 (v15 b56 live): a paid bill takes no round however often the table is read, so
    // only the reason's own next step is offered, never "Check the table again".
    await expect(page.getByRole("button", { name: said.checkAgain })).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: /Checking the table|正在查看这桌/u }),
    ).toHaveCount(0);
    await fitsAtEachWidth(page, alert, `entry-refused-${language}`);
    await expectNoInternalText(page);
    // Batch 58 (v15 b57 live): the next step is on the table's panel on Tables, one link away,
    // and reachable from the keyboard.
    const toTable = page.getByRole("link", { name: said.openOnTables, exact: true });
    await fitsAtEachWidth(page, toTable, `entry-refused-link-${language}`);
    await toTable.focus();
    await expect(toTable).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/operations\/dining$/u);
    const tablePanel = page.getByRole("complementary", { name: said.panel });
    await expect(tablePanel).toContainText(said.paidInFull);
    await expect(tablePanel.getByRole("note").filter({ hasText: said.panelPaid })).toBeVisible();
    // Opened once: a reload finds Tables with no table chosen, as staff would open it.
    await page.reload();
    await expect(page.getByRole("button", { name: said.select, exact: true })).toBeVisible();
    await expect(tablePanel).not.toContainText(said.paidInFull);
    expect(sends).toBe(1);
  });

  test(`@production a refused send whose table can't be read again keeps its message and reads again, never sends again (${language})`, async ({
    page,
  }) => {
    const state: State = { phase: "Active", version: 6, paid: false };
    await signIn(page, state, language);
    let sends = 0;
    await page.route("**/merchant/dining/staff-rounds", (route) => {
      sends += 1;
      return route.fulfill({ status: 409, headers, json: { error: "table_unavailable" } });
    });
    const panel = await openTable(page, language);
    await panel.getByRole("link", { name: said.take }).click();
    await page.getByRole("button", { name: said.add }).click();
    await expect(page.locator(".workspace-page__meta")).toHaveText(said.billMeta);
    // Staff started checkout elsewhere; the Tables list can't be read right after the refusal.
    state.phase = "Closing";
    state.version = 7;
    let tablesDown = true;
    await page.route("**/merchant/dining/tables", (route) =>
      tablesDown ? route.fulfill({ status: 503, headers, json: {} }) : route.fallback(),
    );
    await page.getByRole("button", { name: said.send }).click();
    const sendButton = page.getByRole("button", { name: said.send });
    const again = page.getByRole("button", { name: said.checkAgain });
    await expect(again).toBeEnabled();
    // The refusal's own message stays; Send stays held.
    const held = page.locator("#counter-order-table-hold");
    await expect(held).toHaveText(said.refused);
    // Batch 57 (b56 build): staff words, never the internal "session" / "会话".
    await expect(held).not.toHaveText(/session|会话/iu);
    await expect(sendButton).toBeDisabled();
    await expect(page.locator(".workspace-page__meta")).toHaveText(said.heldMeta);
    expect(sends).toBe(1);
    await fitsAtEachWidth(page, held, `entry-reread-failed-${language}`);
    // The connection is back: reading again says the table is checking out, and still holds Send.
    tablesDown = false;
    await again.click();
    await expect(held).toHaveText(
      language === "en"
        ? new RegExp(`^${escape(said.checkingOut)}.* ${escape(said.kept)}$`, "u")
        : new RegExp(`^${escape(said.checkingOut)}.*。${escape(said.kept)}$`, "u"),
    );
    await expect(sendButton).toBeDisabled();
    // Batch 58: Cancel checkout is on the table's panel on Tables, one link away.
    await expect(page.getByRole("link", { name: said.openOnTables, exact: true })).toHaveAttribute(
      "href",
      /\/operations\/dining$/u,
    );
    // The guests want more: checkout is cancelled on the table, and reading again frees Send.
    state.phase = "Active";
    state.version = 8;
    await again.click();
    await expect(held).toHaveCount(0);
    await expect(sendButton).toBeEnabled();
    await expect(page.locator(".workspace-page__meta")).toHaveText(said.billMeta);
    await expect(page.getByRole("list", { name: said.ticket })).toContainText("Beef noodles");
    expect(sends).toBe(1);
  });

  // Batch 76 (b69 live, merged table C): after 确认已收 the paid line showed at once, but the
  // panel kept "No new rounds while checking out. To add dishes, cancel checkout first." (取消结账)
  // for about 0.5 s, until the floor's next read said the table had paid. A payment this panel
  // just recorded is said by the panel at once, whatever the floor read is still on its way.
  test(`@production b76: a table paid here says so at once, never "cancel checkout first" meanwhile (${language})`, async ({
    page,
  }) => {
    const state: State = { phase: "Closing", version: 7, paid: false };
    await signIn(page, state, language);
    await page.route("**/merchant/dining/table-settle", (route) => {
      state.paid = true;
      return route.fulfill({
        headers,
        json: {
          status: "Recorded",
          bill: {
            ...bill(state),
            settlement: {
              method: "CardMachine",
              roundsMinor: "2825",
              tipMinor: "0",
              roundingMinor: "0",
              totalMinor: "2825",
              tenderedMinor: null,
              changeMinor: null,
              recordedAt: "2026-11-22T20:01:00.000Z",
              recordedAfterOutage: false,
            },
            onlinePayment: null,
          },
        },
      });
    });
    const panel = await openTable(page, language);
    await expect(panel.getByRole("note").filter({ hasText: said.panelCheckingOut })).toBeVisible();
    // From the payment on, the floor's reads are slow to answer (held until released).
    const held: (() => Promise<void>)[] = [];
    let holding = false;
    await page.route("**/merchant/dining/tables", (route) => {
      if (!holding) return route.fallback();
      held.push(() => route.fallback());
      return undefined;
    });
    const checkout = panel.getByRole("region", { name: language === "en" ? "Checkout" : "结账" });
    await checkout.getByRole("radio", { name: language === "en" ? "No tip" : "不加小费" }).check();
    await checkout
      .getByRole("radio", { name: language === "en" ? "Card machine" : "刷卡机" })
      .check();
    await checkout
      .getByRole("button", {
        name: language === "en" ? "Paid on card machine · $28.25" : "已用刷卡机付款 · $28.25",
      })
      .click();
    holding = true;
    await checkout
      .getByRole("button", {
        name: language === "en" ? "Confirm $28.25 paid" : "确认已收 $28.25",
      })
      .click();
    await expect(checkout).toContainText(said.paidInFull);
    // The floor has not answered yet; the panel already says the bill is paid.
    await expect.poll(() => held.length).toBeGreaterThan(0);
    await expect(panel.getByRole("note").filter({ hasText: said.panelPaid })).toBeVisible();
    await expect(panel).not.toContainText(language === "en" ? /cancel checkout/iu : "取消结账");
    for (const release of held.splice(0)) await release();
    holding = false;
    await expect(panel.getByRole("note").filter({ hasText: said.panelPaid })).toBeVisible();
    await expect(panel).not.toContainText(language === "en" ? /cancel checkout/iu : "取消结账");
  });
}
