import { describe, expect, it } from "vitest";
import {
  assignKitchenDisplays,
  createDrillRecorder,
  drillBudget,
  drillDigest,
  isTestPickupContact,
  kitchenDisplayForms,
  loadDrillTargets,
  parseDrill,
  parseDrillArguments,
  percentile,
  runGuestVisit,
  runLoadDrill,
} from "./pilot-load-drill.mjs";

const UUID = (n) => `0190fa21-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
const drillText = (change = {}) =>
  JSON.stringify({ schemaVersion: 1, stores: [".", "stores/tea"], ...change });

describe("batch 81 load drill: what it may run against", () => {
  it("reads the drill file with its defaults and refuses anything else", () => {
    expect(parseDrill(drillText())).toMatchObject({
      stores: [".", "stores/tea"],
      durationSeconds: 300,
      guestsPerStore: 4,
      ordersPerStore: 10,
      plannedStores: 18,
      pickupContact: null,
    });
    for (const bad of [
      "{",
      drillText({ schemaVersion: 2 }),
      drillText({ stores: [] }),
      drillText({ stores: ["../x"] }),
      drillText({ stores: ["stores/tea", "stores/tea"] }),
      drillText({ guestsPerStore: 0 }),
      drillText({ durationSeconds: 99_999 }),
      drillText({ extra: true }),
    ])
      expect(() => parseDrill(bad)).toThrow("PILOT_LOAD_DRILL_REFUSED");
    // A pickup contact is only one the file labels TEST, never a person's.
    expect(() => parseDrill(drillText({ pickupContact: { name: "Ann Lee" } }))).toThrow(
      expect.objectContaining({ reason: "pickup-contact-not-test" }),
    );
    const contact = { name: "TEST drill guest", channel: "Phone", value: "+14165550123" };
    expect(parseDrill(drillText({ pickupContact: contact })).pickupContact).toEqual(contact);
  });
  // Review of batch 81: every field of the contact is a TEST one, not only its name.
  it("takes only a pickup contact that is TEST in every field", () => {
    const test = { name: "TEST drill guest", channel: "Email", value: "drill@guest.test" };
    expect(isTestPickupContact(test)).toBe(true);
    expect(isTestPickupContact({ ...test, value: "drill@example.com" })).toBe(true);
    expect(isTestPickupContact({ ...test, channel: "Phone", value: "+16475550199" })).toBe(true);
    for (const bad of [
      { name: "TEST drill guest" },
      { ...test, value: "ann.lee@gmail.com" },
      { ...test, value: "ann@test.example.ca" },
      { ...test, channel: "Phone", value: "+14165551234" },
      { ...test, channel: "Phone", value: "4165550123" },
      { ...test, channel: "Sms" },
      { ...test, name: "Ann Lee" },
      { ...test, note: "x" },
    ]) {
      expect(isTestPickupContact(bad)).toBe(false);
      expect(() => parseDrill(drillText({ pickupContact: bad }))).toThrow(
        expect.objectContaining({ reason: "pickup-contact-not-test" }),
      );
    }
  });
  it("runs only after the dry run, against the named InternalTest database, by an operator", () => {
    expect(
      parseDrillArguments(["plan", "--runtime", ".local/pilot-v15", "--drill", "/tmp/d.json"]),
    ).toEqual({ command: "plan", runtime: ".local/pilot-v15", drill: "/tmp/d.json" });
    const run = [
      "run",
      "--runtime",
      ".local/pilot-v15",
      "--drill",
      "/tmp/d.json",
      "--plan-digest",
      "a".repeat(64),
      "--confirm-target",
      "InternalTest:bop_pilot",
      "--operator",
      UUID(1),
    ];
    expect(parseDrillArguments(run).command).toBe("run");
    for (const bad of [
      run.slice(0, 5),
      run.map((value) => (value === "InternalTest:bop_pilot" ? "Pilot:bop_pilot" : value)),
      run.map((value) => (value === UUID(1) ? "me" : value)),
      ["plan", "--runtime", ".local/pilot-v15", "--drill", "/d", "--operator", UUID(1)],
      ["plan", "--runtime", "/abs", "--drill", "/d"],
      ["drop"],
    ])
      expect(() => parseDrillArguments(bad)).toThrow();
  });
  it("targets only InternalTest Stores served by stores.json, or the installation's own", async () => {
    const files = {
      "/i/installation.json": { environment: "InternalTest", database: "bop_pilot" },
      "/i/internal-test-profile.json": { environment: "InternalTest" },
      "/i/stores/tea/internal-test-profile.json": { environment: "InternalTest" },
      "/i/stores/live/internal-test-profile.json": { environment: "Pilot" },
    };
    const io = (overrides = {}) => ({
      read: async (file) => {
        const all = { ...files, ...overrides };
        if (!(file in all)) throw Object.assign(Error("missing"), { code: "ENOENT" });
        return JSON.stringify(all[file]);
      },
      readStores: async () => ({
        active: [{ relative: "stores/tea" }, { relative: "stores/live" }],
      }),
    });
    const loaded = await loadDrillTargets("/i", parseDrill(drillText()), io());
    expect(loaded.database).toBe("bop_pilot");
    expect(loaded.targets.map((target) => [target.relative, target.directory])).toEqual([
      [".", "/i"],
      ["stores/tea", "/i/stores/tea"],
    ]);
    const reason = (drill, overrides) =>
      loadDrillTargets("/i", parseDrill(drill), io(overrides)).catch((error) => error.reason);
    expect(await reason(drillText({ stores: ["stores/live"] }))).toBe("store-not-internal-test");
    expect(await reason(drillText({ stores: ["stores/gone"] }))).toBe("store-not-served");
    expect(
      await reason(drillText(), {
        "/i/installation.json": { environment: "Pilot", database: "bop_pilot" },
      }),
    ).toBe("not-internal-test");
  });
  it("the digest changes with the drill file and with the Stores found", () => {
    const one = drillDigest("a", [{ relative: "." }]);
    expect(one).toMatch(/^[0-9a-f]{64}$/u);
    expect(drillDigest("b", [{ relative: "." }])).not.toBe(one);
    expect(drillDigest("a", [{ relative: "." }, { relative: "stores/tea" }])).not.toBe(one);
  });
});

describe("batch 81 load drill: the budget and the numbers", () => {
  it("checks the planned 18 Stores against the role's limit of 80 (WP-2423 A5)", () => {
    const budget = drillBudget({ plannedStores: 18, servedStores: 3 });
    expect(budget).toMatchObject({ roleLimit: 80, plannedStores: 18, plannedStoresFit: true });
    expect(budget.plannedPools).toBeLessThanOrEqual(80 - 10);
    expect(budget.servedPools).toBeLessThanOrEqual(80 - 10);
    expect(drillBudget({ plannedStores: 40, servedStores: 3 }).plannedStoresFit).toBe(false);
  });
  it("p95 is the nearest rank, and a step's refusals are counted apart from its timings", () => {
    expect(percentile([], 95)).toBe(null);
    expect(percentile([5], 95)).toBe(5);
    expect(percentile([...Array.from({ length: 100 }, (_, i) => i + 1)], 95)).toBe(95);
    const recorder = createDrillRecorder();
    for (let i = 1; i <= 20; i += 1) recorder.record("stores/tea", "menu", i * 10, "200");
    recorder.record("stores/tea", "menu", 900, "503");
    recorder.record(".", "menu", 30, "200");
    recorder.record(".", "scan", 12, "unreachable");
    const summary = recorder.summary();
    expect(summary.menu).toMatchObject({
      count: 22,
      failed: 1,
      p95Ms: 200,
      maxMs: 900,
      statuses: { 200: 21, 503: 1 },
      slowestStore: { store: "stores/tea" },
    });
    expect(summary.scan).toMatchObject({ count: 1, failed: 1 });
    // Counts, statuses and milliseconds only: no reference, code or cookie.
    expect(JSON.stringify(summary)).not.toMatch(/cookie|token|[0-9a-f]{8}-[0-9a-f]{4}/u);
  });
});

/** The guest and staff routes the drill uses, answering as the entry does (TEST values only). */
function fakeEntry({ refuse = null, storeOf = () => UUID(20) } = {}) {
  const calls = [];
  // A kitchen sign-in's session is for the Store its form names (`storeOf`), by its cookie.
  const sessions = new Map();
  const sessionStore = (cookie) => sessions.get(cookie) ?? null;
  const json = (status, value, headers = {}) => ({ status, headers, text: JSON.stringify(value) });
  const call = async (pathname, method, body, headers) => {
    calls.push({ pathname, method, body: body === null ? null : body, headers });
    if (refuse !== null && pathname.endsWith(refuse)) return json(503, { error: "x" });
    if (pathname === "/bff/customer/entry")
      return json(
        201,
        { csrfToken: "c".repeat(43), publicStoreReference: UUID(2), channel: "Pickup" },
        { "set-cookie": ["__Host-bop-guest=g1; Path=/; Secure"] },
      );
    if (pathname.endsWith("/menu"))
      return json(200, {
        sections: [
          {
            sellables: [
              { sellableReference: UUID(3), availability: "SoldOut", optionRules: [] },
              {
                sellableReference: UUID(9),
                availability: "Available",
                price: { amount: "5.00", currency: "CAD" },
                optionRules: [{ minimumSelections: 1 }],
              },
              {
                sellableReference: UUID(4),
                availability: "Available",
                price: { amount: "4.00", currency: "CAD" },
                optionRules: [{ minimumSelections: 0 }],
              },
            ],
          },
        ],
      });
    if (pathname === "/api/v1/carts")
      return json(201, { cart: { cartReference: UUID(5), version: 1 } });
    if (pathname.endsWith("/items"))
      return json(200, { cart: { cartReference: UUID(5), version: 2 } });
    if (pathname.endsWith("/quote"))
      return json(201, { quote: { quoteReference: UUID(6), quoteVersion: 1 } });
    if (pathname.endsWith("/checkout-details/policy"))
      return json(200, {
        policy: {
          documents: [
            {
              documentReference: UUID(7),
              documentVersion: 1,
              documentDigest: "d",
              purposeCode: "Terms",
              bodyText: "TEST",
            },
          ],
        },
      });
    if (pathname === "/bff/customer/checkout-details") return json(201, { saved: true });
    if (pathname.endsWith("/checkout-sessions"))
      return json(201, { session: { checkoutSessionReference: UUID(8) } });
    if (pathname.endsWith("/payment-intents") || pathname.endsWith("/simulation-confirm"))
      return json(201, { payment: {} });
    if (pathname === "/merchant/internal-test/login") {
      const form = new globalThis.URLSearchParams(body);
      const store = storeOf(form.get("store"), form.get("staffSelector"));
      if (store === null) return json(503, { error: "retry_later" });
      const cookie = "m" + (sessions.size + 1);
      sessions.set("__Host-bop-merchant=" + cookie, store);
      return {
        status: 303,
        headers: { "set-cookie": [`__Host-bop-merchant=${cookie}; Path=/`] },
        text: "",
      };
    }
    if (pathname === "/merchant/session")
      return json(200, {
        csrf: "s".repeat(43),
        workspace: { selectedScope: { storeReference: sessionStore(headers?.cookie) } },
      });
    if (pathname === "/merchant/kitchen/query") return json(200, { items: [] });
    return json(404, {});
  };
  return { calls, call };
}

describe("batch 81 load drill: a guest's visit and a kitchen display", () => {
  it("orders one available dish and confirms it with the payment simulator, as the guest app does", async () => {
    const { calls, call } = fakeEntry();
    const recorder = createDrillRecorder();
    let n = 100;
    const outcome = await runGuestVisit({
      call,
      store: "stores/tea",
      qrToken: "signed-pickup-code",
      order: true,
      record: recorder.record,
      operation: () => UUID(n++),
    });
    expect(outcome).toBe("paid");
    expect(calls.map((c) => c.pathname)).toEqual([
      "/bff/customer/entry",
      `/api/v1/public/stores/${UUID(2)}/menu`,
      "/api/v1/carts",
      `/api/v1/carts/${UUID(5)}/items`,
      `/api/v1/carts/${UUID(5)}/quote`,
      "/bff/customer/checkout-details/policy",
      "/bff/customer/checkout-details",
      `/api/v1/carts/${UUID(5)}/checkout-sessions`,
      `/api/v1/checkout-sessions/${UUID(8)}/payment-intents`,
      `/api/v1/checkout-sessions/${UUID(8)}/simulation-confirm`,
    ]);
    // The dish a guest can add as it is (not the sold-out one, nor one with a required choice), the guest's own cookie and CSRF, the
    // payment confirmed by the simulator under the same key that started it.
    expect(JSON.parse(calls[3].body).sellableReference).toBe(UUID(4));
    expect(calls[3].headers).toMatchObject({ cookie: "__Host-bop-guest=g1", "if-match": '"1"' });
    expect(calls[2].headers["x-csrf-token"]).toBe("c".repeat(43));
    expect(calls[9].headers).toMatchObject({
      "x-bop-simulation-confirmation": "SIMULATE_CAPTURE",
      "idempotency-key": calls[8].headers["idempotency-key"],
    });
    expect(JSON.parse(calls[6].body)).toMatchObject({ pickupContact: null, expectedVersion: 0 });
    expect(Object.keys(recorder.summary())).toEqual([
      "scan",
      "menu",
      "cart",
      "order",
      "quote",
      "details",
      "payment",
      "simulatedCapture",
    ]);
  });
  it("a browsing guest scans and reads the menu only; a refused step ends the visit there", async () => {
    const browsing = fakeEntry();
    const recorder = createDrillRecorder();
    expect(
      await runGuestVisit({
        call: browsing.call,
        store: ".",
        qrToken: "q",
        order: false,
        record: recorder.record,
      }),
    ).toBe("browsed");
    expect(browsing.calls).toHaveLength(2);
    const refused = fakeEntry({ refuse: "/quote" });
    const counted = createDrillRecorder();
    expect(
      await runGuestVisit({
        call: refused.call,
        store: ".",
        qrToken: "q",
        order: true,
        record: counted.record,
      }),
    ).toBe("quote");
    expect(counted.summary().quote).toMatchObject({ count: 1, failed: 1, statuses: { 503: 1 } });
    expect(counted.summary().payment).toBeUndefined();
  });
  it("finds one kitchen display sign-in per Store on the TEST staff page", () => {
    const hidden = `<input type="hidden" name="confirmation" value="DEMO_STAFF_LOGIN">`;
    const kitchen = (store, selector) =>
      `<form method="post" action="/merchant/internal-test/login">${hidden}<input type="hidden" name="purpose" value="KitchenDisplay"><input type="hidden" name="store" value="${store}"><button name="staffSelector" value="${selector}" type="submit">x</button></form>`;
    const html =
      `<form method="post" action="/merchant/internal-test/login">${hidden}<button name="staffSelector" value="owner-1" type="submit">Enter</button></form>` +
      kitchen("1", "kitchen-1") +
      kitchen("1", "kitchen-2") +
      kitchen("2", "kitchen-3");
    expect(kitchenDisplayForms(html)).toEqual([
      { store: "1", selector: "kitchen-1" },
      { store: "2", selector: "kitchen-3" },
    ]);
    // A single-Store page draws its one kitchen start without a Store choice.
    const single = `<form method="post" action="/merchant/internal-test/login">${hidden}<input type="hidden" name="purpose" value="KitchenDisplay"><button name="staffSelector" value="kitchen-1" type="submit">x</button></form>`;
    expect(kitchenDisplayForms(single)).toEqual([{ store: null, selector: "kitchen-1" }]);
  });
  // Review of batch 81: each drilled Store's kitchen display is the one whose session is for that
  // Store, never the first forms on the page; a Store none is for is named.
  it("gives each drilled Store the kitchen display whose session is for it", async () => {
    const byPlace = { 1: UUID(30), 2: UUID(31), 3: UUID(32), 4: null };
    const { call } = fakeEntry({ storeOf: (store) => byPlace[store] });
    const targets = [
      { relative: "stores/tea", profile: { binding: { storeReference: UUID(32) } } },
      { relative: "stores/hotpot", profile: { binding: { storeReference: UUID(33) } } },
      { relative: ".", profile: { binding: { storeReference: UUID(30) } } },
    ];
    const forms = ["1", "2", "3", "4"].map((store) => ({ store, selector: "k" + store }));
    const kitchen = await assignKitchenDisplays({ call, forms, targets });
    expect(kitchen.displays.map((display) => display.relative)).toEqual([".", "stores/tea"]);
    expect(kitchen.missing).toEqual(["stores/hotpot"]);
    expect(kitchen.refused).toBe(1);
  });
});

describe("batch 81 load drill: every Store at once", () => {
  it("runs each Store's guests and kitchen display for the duration and reports peaks and the budget", async () => {
    const { call } = fakeEntry();
    let clock = 0;
    const wait = async (ms) => {
      clock += Math.max(ms, 1);
    };
    const drill = parseDrill(
      drillText({ durationSeconds: 10, guestsPerStore: 2, ordersPerStore: 1, thinkMs: 2000 }),
    );
    const counts = [{ api: 12, worker: 3 }, { api: 20 }];
    const result = await runLoadDrill({
      drill,
      targets: [{ relative: "." }, { relative: "stores/tea" }],
      call,
      pickupToken: async () => "q",
      kitchen: {
        displays: [{ relative: "stores/tea", cookie: "__Host-bop-merchant=m1", csrf: "s" }],
        missing: ["."],
        refused: 0,
      },
      queryConnections: async () => counts.shift() ?? { api: 5 },
      budget: drillBudget({ plannedStores: 18, servedStores: 2 }),
      wait,
      clock: () => clock,
      now: () => clock,
    });
    expect(result.stores).toBe(2);
    expect(result.visits.paid).toBe(2);
    expect(result.visits.browsed).toBeGreaterThan(0);
    expect(result.steps.kitchenPoll.count).toBeGreaterThan(0);
    expect(result).toMatchObject({
      kitchenDisplays: 1,
      storesWithoutKitchenDisplay: ["."],
      kitchenSignInsRefused: 0,
    });
    expect(result.connections.peak).toEqual({ api: 20, worker: 3 });
    expect(result.connections).toMatchObject({ apiWithinRoleLimit: true, apiWithinPlan: true });
    expect(result.budget.plannedStoresFit).toBe(true);
  });
});
