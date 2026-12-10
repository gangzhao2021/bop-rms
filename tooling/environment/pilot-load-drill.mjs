import { Buffer } from "node:buffer";
import console from "node:console";
import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs/promises";
import https from "node:https";
import path from "node:path";
import process from "node:process";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath, pathToFileURL, URL, URLSearchParams } from "node:url";
import { planPilotConnections } from "./pilot-connection-budget.mjs";
import { readServedStoresFile } from "./pilot-served-stores.mjs";
import { parsePilotRuntimeDirectory } from "./pilot-service.mjs";

/**
 * Batch 81 (shared-process-resilience, DEC-MULTI-MERCHANT-ONE-INSTALLATION A5): a peak-load drill
 * for an installation serving several TEST Stores at once. WP-2423 history :835/:836/:838 called
 * the connection budget a planned value never stress-tested; this measures it.
 *
 *   node --import ./tooling/environment/register-workspace-typescript.mjs \
 *     tooling/environment/pilot-load-drill.mjs plan --runtime <dir> --drill <drill.json>
 *   … pilot-load-drill.mjs run --runtime <dir> --drill <drill.json> --plan-digest <hex>
 *     --confirm-target InternalTest:<database> --operator <uuid>
 *
 * `plan` is the dry run: it checks every target and the budget, prints what `run` would do and the
 * digest `run` needs, and writes nothing. `run` refuses without that digest (the same drill file,
 * the same Stores listed) and outside an InternalTest installation, and any Store that is not an
 * InternalTest Store listed in `stores.json` (or the installation's own, `.`). Each Store at once:
 *
 * - guests scan the Store's pickup code (the same signed code its poster carries) and read the
 *   menu; up to `ordersPerStore` of them also order one dish, quote, save the checkout
 *   details, start the payment and confirm it with the payment simulator (never a real card);
 * - one kitchen display per Store asks for its work every few seconds: a TEST kitchen sign-in from
 *   the staff page whose session is for that Store (shared DEMO identities); a Store none could be
 *   signed in for is named in the result (`storesWithoutKitchenDisplay`), never polled as another;
 * - the api role's connections are counted every second (pg_stat_activity, counts only).
 *
 * Its orders are TEST orders of TEST Stores and are kept as every order is (append-only): unaccepted
 * pickup orders are refunded at their acceptance deadline by the simulator, as any would be. The
 * result (step timings, p95, status counts, connection peaks and the budget for the planned number
 * of Stores at the role's limit) is printed and kept as a private file in `<runtime>/ops/`, with the
 * operator: no cookie, code, token, reference or contact ever leaves the process.
 */
export const DRILL_PLANNED_STORES = 18;
export const DRILL_ROLE_LIMIT = 80;
const STEPS = Object.freeze([
  "scan",
  "menu",
  "cart",
  "order",
  "quote",
  "details",
  "payment",
  "simulatedCapture",
  "kitchenPoll",
]);
const RELATIVE = /^(?:\.|stores\/[a-z0-9][a-z0-9-]{0,62})$/u;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const refuse = (reason) => {
  const error = Error("PILOT_LOAD_DRILL_REFUSED");
  error.reason = reason;
  return error;
};
const integer = (value, fallback, min, max) => {
  if (value === undefined) return fallback;
  if (!Number.isSafeInteger(value) || value < min || value > max) throw refuse("drill-invalid");
  return value;
};

export function uuidV7(now = Date.now(), random = randomBytes(10)) {
  const time = now.toString(16).padStart(12, "0"),
    hex = random.toString("hex");
  const variant = ((parseInt(hex.slice(3, 4), 16) & 0x3) | 0x8).toString(16);
  return `${time.slice(0, 8)}-${time.slice(8, 12)}-7${hex.slice(0, 3)}-${variant}${hex.slice(4, 7)}-${hex.slice(7, 19)}`;
}

/**
 * Review of batch 81: a drill's pickup contact is a TEST one in every field, never a person's: only
 * `name`, `channel` and `value`; the name starts with TEST; an email is at a domain reserved for
 * tests (RFC 2606/6761: `.test`, `.invalid`, `example.com|net|org`); a phone number is one of the
 * North American numbers reserved for fiction (555-0100 to 555-0199).
 */
export function isTestPickupContact(contact) {
  if (contact === null || typeof contact !== "object" || Array.isArray(contact)) return false;
  const keys = Object.keys(contact).sort().join(",");
  if (keys !== "channel,name,value") return false;
  const { name, channel, value } = contact;
  if (typeof name !== "string" || name.length > 120 || !/^TEST\b/u.test(name)) return false;
  if (typeof value !== "string" || value.length > 254) return false;
  if (channel === "Email")
    return /^[a-z0-9._+-]{1,64}@(?:[a-z0-9-]{1,63}\.)*(?:[a-z0-9-]{1,63}\.(?:test|invalid)|example\.(?:com|net|org))$/iu.test(
      value,
    );
  if (channel === "Phone") return /^\+1[2-9][0-9]{2}55501[0-9]{2}$/u.test(value);
  return false;
}
/** The drill file: which Stores, how many guests, for how long. Unknown fields are refused. */
export function parseDrill(text) {
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    throw refuse("drill-invalid");
  }
  const keys = [
    "schemaVersion",
    "stores",
    "durationSeconds",
    "guestsPerStore",
    "ordersPerStore",
    "thinkMs",
    "kitchenPollMs",
    "plannedStores",
    "pickupContact",
  ];
  if (
    value === null ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    value.schemaVersion !== 1 ||
    Object.keys(value).some((key) => !keys.includes(key)) ||
    !Array.isArray(value.stores) ||
    value.stores.length < 1 ||
    value.stores.length > 99 ||
    value.stores.some((store) => typeof store !== "string" || !RELATIVE.test(store)) ||
    new Set(value.stores).size !== value.stores.length
  )
    throw refuse("drill-invalid");
  const contact = value.pickupContact ?? null;
  if (contact !== null && !isTestPickupContact(contact)) throw refuse("pickup-contact-not-test");
  return Object.freeze({
    stores: Object.freeze([...value.stores]),
    durationSeconds: integer(value.durationSeconds, 300, 10, 3600),
    guestsPerStore: integer(value.guestsPerStore, 4, 1, 20),
    ordersPerStore: integer(value.ordersPerStore, 10, 0, 200),
    thinkMs: integer(value.thinkMs, 2000, 0, 60_000),
    kitchenPollMs: integer(value.kitchenPollMs, 3000, 1000, 60_000),
    plannedStores: integer(value.plannedStores, DRILL_PLANNED_STORES, 1, 99),
    pickupContact: contact,
  });
}

/** The digest `run` must be given: the drill file and the Stores it found, from `plan`. */
export function drillDigest(text, targets) {
  return createHash("sha256")
    .update(text)
    .update("\0")
    .update(targets.map((target) => target.relative).join("\n"))
    .digest("hex");
}

/**
 * Every target must be an InternalTest Store of an InternalTest installation, listed (not retired)
 * in `stores.json`, or the installation's own (`.`).
 */
export async function loadDrillTargets(
  directory,
  drill,
  { read = (file) => fs.readFile(file, "utf8"), readStores = readServedStoresFile } = {},
) {
  const json = async (file) => {
    try {
      return JSON.parse(await read(file));
    } catch {
      throw refuse("store-unreadable");
    }
  };
  const installation = await json(path.join(directory, "installation.json"));
  if (installation?.environment !== "InternalTest") throw refuse("not-internal-test");
  let listed = [];
  if (drill.stores.some((relative) => relative !== "."))
    listed = (await readStores(directory)).active.map((entry) => entry.relative);
  const targets = [];
  for (const relative of drill.stores) {
    if (relative !== "." && !listed.includes(relative)) throw refuse("store-not-served");
    const storeDirectory = relative === "." ? directory : path.join(directory, relative);
    const profile = await json(path.join(storeDirectory, "internal-test-profile.json"));
    if (profile?.environment !== "InternalTest") throw refuse("store-not-internal-test");
    targets.push(Object.freeze({ relative, directory: storeDirectory, profile }));
  }
  return Object.freeze({ database: installation.database, targets: Object.freeze(targets) });
}

/**
 * The connection budget for the planned number of Stores at the role's limit (80, WP-2423 A5:
 * about 18 Stores), and the most this installation's role may hold for the Stores it serves now.
 */
export function drillBudget({ plannedStores, roleLimit = DRILL_ROLE_LIMIT, servedStores }) {
  const total = (plan) =>
    plan.pools.business +
    4 * plan.pools.worker +
    plan.hostedWorkers +
    plan.entries.api +
    plan.entries.https;
  const planned = planPilotConnections({ storeCount: plannedStores, limit: roleLimit });
  const now = planPilotConnections({ storeCount: servedStores, limit: roleLimit });
  return Object.freeze({
    roleLimit,
    plannedStores,
    plannedStoresFit: planned.admittedStores >= plannedStores,
    plannedAdmitted: planned.admittedStores,
    plannedPools: total(planned),
    servedStores,
    servedPools: total(now),
  });
}

/** Nearest-rank percentile of millisecond timings; null for none. */
export function percentile(values, p) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))];
}

/** Step timings by Store; the summary carries counts, statuses and milliseconds only. */
export function createDrillRecorder() {
  const steps = new Map();
  return Object.freeze({
    record(store, step, ms, status) {
      const key = step + "\0" + store;
      const entry = steps.get(key) ?? { step, store, ms: [], statuses: {} };
      entry.ms.push(Math.max(0, Math.round(ms)));
      entry.statuses[status] = (entry.statuses[status] ?? 0) + 1;
      steps.set(key, entry);
    },
    summary() {
      const out = {};
      for (const step of STEPS) {
        const entries = [...steps.values()].filter((entry) => entry.step === step);
        if (entries.length === 0) continue;
        const all = entries.flatMap((entry) => entry.ms);
        const statuses = {};
        for (const entry of entries)
          for (const [status, n] of Object.entries(entry.statuses))
            statuses[status] = (statuses[status] ?? 0) + n;
        const ok = Object.entries(statuses)
          .filter(([status]) => /^2\d\d$/u.test(status))
          .reduce((sum, [, n]) => sum + n, 0);
        const slowest = entries
          .map((entry) => ({ store: entry.store, p95Ms: percentile(entry.ms, 95) }))
          .sort((a, b) => b.p95Ms - a.p95Ms)[0];
        out[step] = {
          count: all.length,
          failed: all.length - ok,
          p50Ms: percentile(all, 50),
          p95Ms: percentile(all, 95),
          maxMs: Math.max(...all),
          statuses,
          slowestStore: slowest,
        };
      }
      return out;
    },
  });
}

/**
 * The first dish a guest can add as it is: on sale now, priced, and with no choice it requires
 * (the published menu's `optionRules`); null when the menu offers none.
 */
export function orderableDish(value, depth = 0) {
  if (depth > 8 || value === null || typeof value !== "object") return null;
  if (
    !Array.isArray(value) &&
    typeof value.sellableReference === "string" &&
    UUID.test(value.sellableReference)
  )
    return value.availability !== "SoldOut" &&
      value.alcohol !== "OutsideHours" &&
      value.price !== null &&
      (value.optionRules ?? []).every((rule) => rule?.minimumSelections === 0)
      ? value.sellableReference
      : null;
  for (const child of Object.values(value)) {
    const found = orderableDish(child, depth + 1);
    if (found !== null) return found;
  }
  return null;
}
const cookieOf = (headers, name) =>
  [headers?.["set-cookie"] ?? []]
    .flat()
    .find((value) => value.startsWith(name + "="))
    ?.split(";")[0] ?? null;

/**
 * One guest's visit, as the guest app makes it: scan and menu, and (when `order`) a cart with one
 * dish, its quote and checkout details, and a payment the simulator confirms. Each request is timed under its step; the visit ends at the first refusal
 * (its later steps are never counted as passed).
 */
export async function runGuestVisit({
  call,
  store,
  qrToken,
  order,
  pickupContact = null,
  record,
  now = () => globalThis.performance.now(),
  operation = () => uuidV7(),
}) {
  const timed = async (step, request) => {
    const started = now();
    let response;
    try {
      response = await request();
    } catch {
      record(store, step, now() - started, "unreachable");
      return null;
    }
    record(store, step, now() - started, String(response.status));
    if (response.status < 200 || response.status > 299) return null;
    try {
      return { ...response, value: JSON.parse(response.text) };
    } catch {
      return null;
    }
  };
  const entry = await timed("scan", () =>
    call("/bff/customer/entry", "POST", JSON.stringify({ qrToken }), {
      "content-type": "application/json",
    }),
  );
  const cookie = cookieOf(entry?.headers, "__Host-bop-guest");
  const csrf = entry?.value?.csrfToken;
  if (entry === null || cookie === null || typeof csrf !== "string") return "scan";
  const guest = { cookie, "x-csrf-token": csrf, "content-type": "application/json" };
  const reference = entry.value.publicStoreReference;
  const menu =
    typeof reference === "string" && UUID.test(reference)
      ? await timed("menu", () =>
          call(`/api/v1/public/stores/${reference}/menu`, "GET", null, { cookie }),
        )
      : null;
  if (menu === null) return "menu";
  if (!order) return "browsed";
  const sellable = orderableDish(menu.value);
  const cart = await timed("cart", () =>
    call("/api/v1/carts", "POST", "{}", { ...guest, "idempotency-key": operation() }),
  );
  const cartReference = cart?.value?.cart?.cartReference;
  if (sellable === null || typeof cartReference !== "string") return "cart";
  const added = await timed("order", () =>
    call(
      `/api/v1/carts/${cartReference}/items`,
      "POST",
      JSON.stringify({
        sellableReference: sellable,
        quantity: 1,
        optionSelections: [],
        customerNote: null,
      }),
      { ...guest, "idempotency-key": operation(), "if-match": `"${cart.value.cart.version}"` },
    ),
  );
  const version = added?.value?.cart?.version;
  if (!Number.isSafeInteger(version)) return "order";
  const quoted = await timed("quote", () =>
    call(`/api/v1/carts/${cartReference}/quote`, "POST", JSON.stringify({ cartVersion: version }), {
      ...guest,
      "idempotency-key": operation(),
    }),
  );
  const quote = quoted?.value?.quote;
  if (typeof quote?.quoteReference !== "string") return "quote";
  const policy = await timed("details", () =>
    call(
      "/bff/customer/checkout-details/policy",
      "POST",
      JSON.stringify({ cartReference, cartVersion: version }),
      guest,
    ),
  );
  const documents = policy?.value?.policy?.documents;
  if (!Array.isArray(documents)) return "details";
  const details = await timed("details", () =>
    call(
      "/bff/customer/checkout-details",
      "POST",
      JSON.stringify({
        detailsReference: operation(),
        expectedVersion: 0,
        cartReference,
        cartVersion: version,
        quoteReference: quote.quoteReference,
        quoteVersion: quote.quoteVersion,
        pickupContact,
        receipt: { choice: "InSession", email: null },
        policies: documents.map(
          ({ documentReference, documentVersion, documentDigest, purposeCode }) => ({
            documentReference,
            documentVersion,
            documentDigest,
            purposeCode,
          }),
        ),
      }),
      { ...guest, "idempotency-key": operation() },
    ),
  );
  if (details === null) return "details";
  const checkout = await timed("payment", () =>
    call(
      `/api/v1/carts/${cartReference}/checkout-sessions`,
      "POST",
      JSON.stringify({ cartVersion: version, quoteReference: quote.quoteReference }),
      { ...guest, "idempotency-key": operation() },
    ),
  );
  const session = checkout?.value?.session?.checkoutSessionReference;
  if (typeof session !== "string") return "payment";
  const intentKey = operation();
  const body = JSON.stringify({ tip: { amountMinor: "0", currency: "CAD" } });
  const intent = await timed("payment", () =>
    call(`/api/v1/checkout-sessions/${session}/payment-intents`, "POST", body, {
      ...guest,
      "idempotency-key": intentKey,
    }),
  );
  if (intent === null) return "payment";
  const captured = await timed("simulatedCapture", () =>
    call(`/api/v1/checkout-sessions/${session}/simulation-confirm`, "POST", body, {
      ...guest,
      "idempotency-key": intentKey,
      "x-bop-simulation-confirmation": "SIMULATE_CAPTURE",
    }),
  );
  return captured === null ? "simulatedCapture" : "paid";
}

/**
 * The kitchen display sign-ins on the TEST staff page: one per Store choice (`store` is the page's
 * position of the Store), or, on a single-Store page, its one start (`store` null).
 */
export function kitchenDisplayForms(html) {
  const forms = [];
  for (const match of String(html).matchAll(
    /<form method="post" action="\/merchant\/internal-test\/login">(.*?)<\/form>/gsu,
  )) {
    const form = match[1];
    if (!form.includes('name="purpose" value="KitchenDisplay"')) continue;
    const store = /name="store" value="([1-9][0-9]?)"/u.exec(form)?.[1] ?? null;
    const selector = /name="staffSelector" value="([^"]{1,80})"/u.exec(form)?.[1];
    if (selector !== undefined && !forms.some((f) => f.store === store))
      forms.push({ store, selector });
  }
  return forms;
}

/**
 * One kitchen display signed in from a form: its cookie, CSRF value and the Store the session is
 * for (as the session itself says), or null when the sign-in or the session read is refused.
 */
export async function signInKitchenDisplay({ call, form }) {
  const login = await call(
    "/merchant/internal-test/login",
    "POST",
    new URLSearchParams({
      confirmation: "DEMO_STAFF_LOGIN",
      purpose: "KitchenDisplay",
      staffSelector: form.selector,
      ...(form.store === null ? {} : { store: form.store }),
    }).toString(),
    { "content-type": "application/x-www-form-urlencoded" },
  ).catch(() => null);
  const cookie = cookieOf(login?.headers, "__Host-bop-merchant");
  if (login?.status !== 303 || cookie === null) return null;
  const session = await call("/merchant/session", "GET", null, { cookie }).catch(() => null);
  let value;
  try {
    value = JSON.parse(session?.text ?? "null");
  } catch {
    value = null;
  }
  const csrf = value?.csrf;
  const storeReference = value?.workspace?.selectedScope?.storeReference;
  if (session?.status !== 200 || typeof csrf !== "string" || typeof storeReference !== "string")
    return null;
  return { cookie, csrf, storeReference };
}

/**
 * Review of batch 81: each drilled Store's own kitchen display. Every form is signed in once and
 * kept only when its session is for a drilled Store that has none yet (matched by the Store's
 * reference from its profile, never by place on the page). The Stores left without one are named,
 * and so are the sign-ins refused (DEMO identities are shared: a refusal is a finding, not a fault
 * of the drill).
 */
export async function assignKitchenDisplays({ call, forms, targets }) {
  const wanted = new Map(
    targets.map((target) => [target.profile?.binding?.storeReference, target.relative]),
  );
  const displays = [];
  let refused = 0;
  for (const form of forms) {
    if (displays.length === targets.length) break;
    const signedIn = await signInKitchenDisplay({ call, form });
    if (signedIn === null) {
      refused += 1;
      continue;
    }
    const relative = wanted.get(signedIn.storeReference);
    if (relative === undefined || displays.some((display) => display.relative === relative))
      continue;
    displays.push({ relative, cookie: signedIn.cookie, csrf: signedIn.csrf });
  }
  return Object.freeze({
    displays,
    missing: targets
      .map((target) => target.relative)
      .filter((relative) => !displays.some((display) => display.relative === relative)),
    refused,
  });
}

/** A drilled Store's kitchen display, signed in, asking for its work until `until`. */
export async function runKitchenDisplay({
  call,
  display,
  record,
  until,
  intervalMs,
  wait = delay,
  clock = Date.now,
  now = () => globalThis.performance.now(),
}) {
  const store = "kitchen:" + display.relative;
  const body = JSON.stringify({
    kind: "List",
    filters: {
      orderReference: null,
      ticketReference: null,
      workItemReference: null,
      stationReference: null,
      status: null,
    },
    cursor: null,
    limit: 50,
  });
  while (clock() < until) {
    const started = now();
    try {
      const response = await call("/merchant/kitchen/query", "POST", body, {
        cookie: display.cookie,
        "x-bop-csrf": display.csrf,
        "content-type": "application/json",
      });
      record(store, "kitchenPoll", now() - started, String(response.status));
    } catch {
      record(store, "kitchenPoll", now() - started, "unreachable");
    }
    await wait(intervalMs);
  }
}

/** The api role's (and the others') connections each second: counts by role only. */
export async function sampleConnections({
  query,
  until,
  intervalMs = 1000,
  wait = delay,
  clock = Date.now,
}) {
  const peak = {};
  let samples = 0,
    failed = 0;
  while (clock() < until) {
    try {
      const counts = await query();
      samples += 1;
      for (const [role, n] of Object.entries(counts)) peak[role] = Math.max(peak[role] ?? 0, n);
    } catch {
      failed += 1;
    }
    await wait(intervalMs);
  }
  return { peak, samples, failed };
}

/**
 * The drill itself: every Store's guests and kitchen display at once, for the drill's duration.
 * Each guest visits again after `thinkMs`; the first `ordersPerStore` visits of a Store order and
 * pay, the rest browse (most guests at a rush read the menu; fewer pay at the same moment).
 */
export async function runLoadDrill({
  drill,
  targets,
  call,
  pickupToken,
  kitchen = { displays: [], missing: [], refused: 0 },
  queryConnections,
  budget,
  wait = delay,
  clock = Date.now,
  now,
}) {
  const recorder = createDrillRecorder();
  const record = recorder.record;
  const startedAt = clock();
  const until = startedAt + drill.durationSeconds * 1000;
  const outcomes = {};
  const guests = targets.flatMap((target) => {
    let orders = 0;
    return Array.from({ length: drill.guestsPerStore }, async (_, index) => {
      await wait(index * 250);
      while (clock() < until) {
        const order = orders < drill.ordersPerStore;
        if (order) orders += 1;
        const outcome = await runGuestVisit({
          call,
          store: target.relative,
          qrToken: await pickupToken(target),
          order,
          pickupContact: drill.pickupContact,
          record,
          ...(now === undefined ? {} : { now }),
        });
        outcomes[outcome] = (outcomes[outcome] ?? 0) + 1;
        await wait(drill.thinkMs);
      }
    });
  });
  const kitchens = kitchen.displays.map((display) =>
    runKitchenDisplay({
      call,
      display,
      record,
      until,
      intervalMs: drill.kitchenPollMs,
      wait,
      clock,
      ...(now === undefined ? {} : { now }),
    }),
  );
  const connections = sampleConnections({ query: queryConnections, until, wait, clock });
  await Promise.all([...guests, ...kitchens]);
  const sampled = await connections;
  const peakApi = sampled.peak.api ?? null;
  return Object.freeze({
    schemaVersion: 1,
    startedAt: new Date(startedAt).toISOString(),
    endedAt: new Date(clock()).toISOString(),
    stores: targets.length,
    kitchenDisplays: kitchen.displays.length,
    // The drilled Stores no kitchen display could be signed in for, and the sign-ins refused.
    storesWithoutKitchenDisplay: [...kitchen.missing],
    kitchenSignInsRefused: kitchen.refused,
    drill: {
      durationSeconds: drill.durationSeconds,
      guestsPerStore: drill.guestsPerStore,
      ordersPerStore: drill.ordersPerStore,
      thinkMs: drill.thinkMs,
      kitchenPollMs: drill.kitchenPollMs,
    },
    visits: outcomes,
    steps: recorder.summary(),
    connections: {
      ...sampled,
      // The role's connections never went past its limit, nor past what the plan gives the
      // Stores served now.
      apiWithinRoleLimit: peakApi === null ? null : peakApi <= budget.roleLimit,
      apiWithinPlan: peakApi === null ? null : peakApi <= budget.servedPools,
    },
    budget,
  });
}

export function parseDrillArguments(args) {
  const [command, ...rest] = Array.isArray(args) ? args : [];
  if (!["plan", "run"].includes(command)) throw refuse("arguments-invalid");
  const names = {
    "--runtime": "runtime",
    "--drill": "drill",
    "--plan-digest": "digest",
    "--confirm-target": "target",
    "--operator": "operator",
  };
  const options = { command };
  for (let index = 0; index < rest.length; index += 2) {
    const name = names[rest[index]];
    if (name === undefined || typeof rest[index + 1] !== "string" || name in options)
      throw refuse("arguments-invalid");
    options[name] = rest[index + 1];
  }
  if (options.runtime === undefined || options.drill === undefined)
    throw refuse("arguments-invalid");
  options.runtime = parsePilotRuntimeDirectory(options.runtime);
  if (command === "plan" && ["digest", "target", "operator"].some((name) => name in options))
    throw refuse("arguments-invalid");
  if (
    command === "run" &&
    (!/^[0-9a-f]{64}$/u.test(options.digest ?? "") ||
      !/^InternalTest:[a-z0-9_]{1,63}$/u.test(options.target ?? "") ||
      !UUID.test(options.operator ?? ""))
  )
    throw refuse("arguments-invalid");
  return Object.freeze(options);
}

/** The installation's HTTPS entry as staff and guests reach it, the pilot certificate trusted. */
function httpsCaller(ca, origin = "https://127.0.0.1:4443") {
  const agent = new https.Agent({ keepAlive: true, maxSockets: 512 });
  return (pathname, method = "GET", body = null, headers = {}) =>
    new Promise((resolve, reject) => {
      const request = https.request(
        {
          hostname: "127.0.0.1",
          port: 4443,
          path: pathname,
          method,
          ca,
          agent,
          rejectUnauthorized: true,
          timeout: 15_000,
          headers: {
            origin,
            "sec-fetch-site": "same-origin",
            "sec-fetch-mode": "cors",
            ...headers,
            ...(body === null ? {} : { "content-length": Buffer.byteLength(body) }),
          },
        },
        (response) => {
          let text = "";
          response.setEncoding("utf8");
          response.on("data", (chunk) => {
            text += chunk;
            if (text.length > 2_000_000) response.destroy(Error("RESPONSE_TOO_LARGE"));
          });
          response.on("end", () =>
            resolve({ status: response.statusCode, headers: response.headers, text }),
          );
          response.on("error", reject);
        },
      );
      request.on("timeout", () => request.destroy(Error("TIMEOUT")));
      request.on("error", reject);
      request.end(body ?? undefined);
    });
}

async function main(args) {
  const options = parseDrillArguments(args);
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const directory = path.join(root, options.runtime);
  const text = await fs.readFile(path.resolve(options.drill), "utf8");
  const drill = parseDrill(text);
  const { database, targets } = await loadDrillTargets(directory, drill);
  const served = (await readServedStoresFile(directory).catch(() => ({ active: [] }))).active
    .length;
  const { loadPilotInstallation } = await import("./pilot-installation.mjs");
  const { readPilotRoleLimit } = await import("./pilot-connections.mjs");
  const { connection } = await loadPilotInstallation(directory);
  const password = (await fs.readFile(connection.passwordFile("api"), "utf8")).trim();
  const config = {
    host: connection.host,
    port: connection.port,
    database: connection.database,
    user: connection.user("api"),
    password,
    ssl: false,
    connectionTimeoutMillis: 2000,
  };
  const measuredLimit = await readPilotRoleLimit(config);
  const budget = drillBudget({
    plannedStores: drill.plannedStores,
    servedStores: 1 + served,
  });
  const digest = drillDigest(text, targets);
  if (options.command === "plan") {
    console.log(
      JSON.stringify({
        status: "Planned",
        stores: targets.map((target) => target.relative),
        drill: { ...drill, stores: undefined, pickupContact: drill.pickupContact !== null },
        roleLimitNow: measuredLimit,
        budget,
        digest,
      }),
    );
    return;
  }
  if (options.digest !== digest) throw refuse("plan-digest-mismatch");
  if (options.target !== "InternalTest:" + database) throw refuse("target-mismatch");
  if (!budget.plannedStoresFit) throw refuse("planned-stores-do-not-fit");
  const ca = await fs.readFile(path.join(directory, "customer-tls-cert.pem"));
  const call = httpsCaller(ca);
  const { createInternalQrLoaders } = await import("./pilot-qr.mjs");
  const tokens = new Map();
  const pickupToken = async (target) => {
    if (!tokens.has(target.relative)) {
      const { loadInternalPickupQr } = createInternalQrLoaders({
        file: path.join(target.directory, "internal-test-qr-key.pem"),
        loadProfile: async () => target.profile,
        expectedDatabaseName: database,
      });
      tokens.set(target.relative, (await loadInternalPickupQr(target.profile)).token());
    }
    return tokens.get(target.relative);
  };
  const staffPage = await call("/merchant/internal-test/staff");
  const kitchen = await assignKitchenDisplays({
    call,
    forms: kitchenDisplayForms(staffPage.text),
    targets,
  });
  const { createRequire } = await import("node:module");
  const { Client } = createRequire(
    new URL("../../packages/database/package.json", import.meta.url),
  )("pg");
  const client = new Client(config);
  await client.connect();
  const roles = Object.fromEntries(
    ["api", "worker", "admin"].map((role) => {
      try {
        return [connection.user(role), role];
      } catch {
        return [null, role];
      }
    }),
  );
  const queryConnections = async () => {
    const rows = (
      await client.query(
        "SELECT usename AS name, count(*)::int AS n FROM pg_catalog.pg_stat_activity WHERE datname = current_database() GROUP BY usename",
      )
    ).rows;
    const counts = {};
    for (const row of rows) {
      const role = roles[row.name] ?? "other";
      // This sampler's own connection is not the services'.
      counts[role] = (counts[role] ?? 0) + row.n - (role === "api" ? 1 : 0);
    }
    return counts;
  };
  let result;
  try {
    result = await runLoadDrill({
      drill,
      targets,
      call,
      pickupToken,
      kitchen,
      queryConnections,
      budget: { ...budget, roleLimitNow: measuredLimit },
    });
  } finally {
    await client.end().catch(() => undefined);
  }
  const record = { ...result, operator: options.operator, digest };
  const ops = path.join(directory, "ops");
  await fs.mkdir(ops, { recursive: true, mode: 0o700 });
  const file = path.join(ops, `load-drill-${result.startedAt.replace(/[:.]/gu, "-")}.json`);
  await fs.writeFile(file, JSON.stringify(record) + "\n", { mode: 0o600, flag: "wx" });
  console.log(JSON.stringify({ status: "Completed", ...result }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await main(process.argv.slice(2));
  } catch (error) {
    // Fixed codes only: never a path, a reference or a value from the drill file.
    console.error(
      JSON.stringify({
        status: "Refused",
        code:
          error?.message === "PILOT_LOAD_DRILL_REFUSED"
            ? error.message
            : "PILOT_LOAD_DRILL_UNAVAILABLE",
        ...(typeof error?.reason === "string" ? { reason: error.reason } : {}),
      }),
    );
    process.exitCode = 1;
  }
}
