import { Buffer } from "node:buffer";
import { createPostgresGuestSessionEntryStore } from "../../packages/bop/identity/src/index.ts";

/**
 * WP-2423 DEC-BRAND-MULTI-STORE-ONE-INSTALLATION segment 4: which of the installation's Stores a
 * guest request belongs to, from server-side facts only, so it reaches that Store's own customer
 * API (each Store's runtime then verifies everything itself, exactly as a single-Store
 * installation does):
 *
 * - the public menu: the Store whose public Store reference is in the path;
 * - the table or pickup entry, and the waiting page's "is the table open now?" (table-wait, batch
 *   33: the same code or replay as the entry): the public Store reference in the signed QR token
 *   (decoded only to choose the Store; that Store's runtime verifies the signature and the
 *   table); for a replay of a
 *   scan that started no visit yet (`{resume:true}`, M02), the token in the `__Secure-bop-scan`
 *   cookie. At an installation whose stores.json names several Stores (`multiStore`, even when
 *   only one of them is served now), a scan or replay naming a Store not served right now (it
 *   failed to load) answers 503 CUSTOMER_STORE_UNAVAILABLE: a retryable outage, never another
 *   Store (which would refuse the code and lose the guest's place) nor "scan the code";
 * - every other guest request: the Store whose own records hold the guest's Session (the guest
 *   cookie, hashed with the installation's guest key, looked up through Identity's Store-scoped
 *   owner read in every Store at once (batch 81); a found answer is remembered for that Session);
 * - otherwise (no Session, unknown token or reference): the installation's first Store, which
 *   answers as a single-Store installation would (a refusal for anything not its own). With Stores
 *   of more than one Tenant (DEC-MULTI-MERCHANT-ONE-INSTALLATION) no merchant answers for a request
 *   that isn't its own: null, and the entry refuses it without reaching any Store.
 *
 * Batch 33 audit of the guest paths that carry no Session and name no Store in the path: the CSRF
 * token (BEFORE_ANY_STORE), the payment configuration (batch 79: the guest's own Store's only), the menu, the entry and its waiting check are
 * routed above; the pickup poster's code is answered by this server itself. Batch 34: the one-time
 * order link (`/api/v1/customer/order-recovery`; its token names no Store) and the providers' own
 * callbacks (SES feedback, the Stripe webhook) are routed by pilot-customer-callback-routing.mjs.
 */
const GUEST_COOKIE = "__Host-bop-guest";
const SCAN_COOKIE = "__Secure-bop-scan";
const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const MENU = /^\/api\/v1\/public\/stores\/([^/?]+)\/menu(?:[?].*)?$/u;
const ENTRY = /^\/bff\/customer\/entry(?:[?].*)?$/u;
/**
 * WP-2423 batch 33 (v15 b32 live): the waiting page's check carries the entry's own code (or its
 * replay), and nothing else names its Store: a guest waiting at a table has no Session yet. Not
 * routed by its body, it reached no Store at an installation of several merchants (404
 * CUSTOMER_STORE_NOT_FOUND) and the page fell back to full entries on the entry's budget.
 */
const TABLE_WAIT = /^\/bff\/customer\/entry\/table-wait(?:[?].*)?$/u;
/** What a fresh browser reads before it belongs to any Store: its CSRF token (no merchant's data). */
const BEFORE_ANY_STORE = /^\/api\/v1\/customer\/session\/csrf(?:[?].*)?$/u;
/**
 * Batch 79 (DEC-PER-STORE-PAYMENT-KEY): how the app takes payment (the mode and the Stripe
 * publishable key) is the guest's own Store's: each merchant keeps its own Stripe account. At an
 * installation whose stores.json names several Stores it is never the first Store's for a browser
 * that is in no Store yet (or whose Store isn't served now): `storeOf` answers null, and the
 * installation answers that the payment form is chosen by the Store the guest enters (the app asks
 * again once it is in one).
 */
const PAYMENT_CONFIGURATION = /^\/bff\/customer\/payment-configuration(?:[?].*)?$/u;
export const isPaymentConfiguration = (method, url) =>
  method === "GET" && typeof url === "string" && PAYMENT_CONFIGURATION.test(url);
/** Requests whose Store is in their body (read before forwarding, at most this many bytes). */
export const bodyRoutedLimit = 16 * 1024;
export const isBodyRouted = (method, url) =>
  method === "POST" && (ENTRY.test(url) || TABLE_WAIT.test(url));
/** Only the entry itself keeps a scan (the waiting check starts and remembers nothing). */
const isEntry = (method, url) => method === "POST" && ENTRY.test(url);

function guestCookie(header) {
  if (typeof header !== "string" || header.length > 8192) return null;
  const matches = header
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.startsWith(GUEST_COOKIE + "="));
  if (matches.length !== 1) return null;
  const value = matches[0].slice(GUEST_COOKIE.length + 1);
  return /^[A-Za-z0-9_-]{43}$/u.test(value) ? value : null;
}
function tokenPublicStore(token) {
  try {
    if (typeof token !== "string" || token.length > 4096) return null;
    const payload = JSON.parse(
      Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8"),
    );
    return typeof payload?.publicStoreReference === "string" ? payload.publicStoreReference : null;
  } catch {
    return null;
  }
}
/** The public Store reference a QR token's payload names (unverified; only to choose the Store). */
export function qrTokenPublicStore(body) {
  try {
    return tokenPublicStore(JSON.parse(body.toString("utf8"))?.qrToken);
  } catch {
    return null;
  }
}
/** M02: whether an entry body replays this browser's waiting scan instead of carrying a code. */
function isResume(body) {
  try {
    return JSON.parse(body.toString("utf8"))?.resume === true;
  } catch {
    return false;
  }
}
/** The public Store reference of the one waiting-scan cookie (unverified), or null. */
function scanCookiePublicStore(header) {
  if (typeof header !== "string" || header.length > 8192) return null;
  const matches = header
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.startsWith(SCAN_COOKIE + "="));
  return matches.length === 1 ? tokenPublicStore(matches[0].slice(SCAN_COOKIE.length + 1)) : null;
}

/**
 * WP-2423 live minor 25: the waiting-scan cookie for a fresh scan answered "Store unavailable".
 * The app has already taken the code out of the address, and only a Store that answers sets this
 * cookie, so without it a reload during the outage had nothing to replay and asked the guest to
 * scan again. Exactly the cookie a Store's own entry sets (same name, attributes and lifetime, no
 * Domain), so the Store's own answer replaces or clears it once it is back. Only a code framed as
 * the Store's entry accepts it (at most 2048 characters, compact JWS framing with a 64-byte
 * signature); it is the guest's own code, unverified here and verified by the Store's runtime on
 * replay, and never logged. A replay (`{resume:true}`) or anything else sets nothing.
 */
const SCAN_COOKIE_ATTRIBUTES =
  "Max-Age=1800; Path=/bff/customer/entry; Secure; HttpOnly; SameSite=Strict";
const COMPACT_SEGMENT = /^[A-Za-z0-9_-]+$/u;
function compactFraming(value) {
  const parts = value.split(".");
  if (parts.length !== 3 || parts.some((part) => !COMPACT_SEGMENT.test(part))) return false;
  const bytes = Buffer.from(parts[2], "base64url");
  return bytes.length === 64 && bytes.toString("base64url") === parts[2];
}
export function outageScanCookie(body) {
  let parsed;
  try {
    parsed = JSON.parse(Buffer.from(body ?? "").toString("utf8"));
  } catch {
    return null;
  }
  const token = parsed?.qrToken;
  if (parsed?.resume === true || typeof token !== "string" || token.length > 2048) return null;
  return compactFraming(token) ? SCAN_COOKIE + "=" + token + "; " + SCAN_COOKIE_ATTRIBUTES : null;
}

/**
 * What the installation answers when routing a request failed: a scan or replay of a Store not
 * served now is a retryable outage (a fresh scan keeps its code, `outageScanCookie`); anything
 * else is the internal API being unavailable, with nothing set.
 */
export function routingFailureAnswer(error, { method, url, body }) {
  if (error?.message !== "CUSTOMER_STORE_UNAVAILABLE")
    return { code: "INTERNAL_API_UNAVAILABLE", setCookie: null };
  return {
    code: "CUSTOMER_STORE_UNAVAILABLE",
    setCookie: isEntry(method, url) ? outageScanCookie(body) : null,
  };
}

/**
 * `stores`: the installation's Stores, its own first: { storeReference, brandReference,
 * tenantReference, publicStoreReference, target, transactions, hashSession(cookie) → hex selector }.
 */
export function createCustomerStoreRouting({
  stores,
  // M02 (v15 07b7a1b7): stores.json names more than one Store, whichever of them are served now.
  multiStore = Array.isArray(stores) && stores.length > 1,
  cacheLimit = 10_000,
  createSessions = createPostgresGuestSessionEntryStore,
  // Batch 79 (store-hot-reload): public references of Stores retired in stores.json. Their codes
  // are a Store not served here (a refusal), never "unavailable, try again".
  retiredPublicStores = [],
}) {
  if (!Array.isArray(stores) || stores.length < 1)
    throw new Error("CUSTOMER_STORE_ROUTING_INVALID");
  const primary = stores[0];
  const unowned = new Set(stores.map((store) => store.tenantReference)).size > 1 ? null : primary;
  const sessionStores = new Map();
  const remember = (selector, store) => {
    if (sessionStores.size >= cacheLimit) sessionStores.delete(sessionStores.keys().next().value);
    sessionStores.set(selector, store);
  };
  const byPublic = new Map(stores.map((store) => [store.publicStoreReference, store]));
  const retired = new Set(retiredPublicStores);
  const owners = stores.map((store) => ({
    store,
    sessions: createSessions(store.transactions, {
      brandReference: store.brandReference,
      storeReference: store.storeReference,
    }),
  }));
  /** The Store a request goes to (its `target`). */
  /** The Store a scanned (or replayed) code names; null when the code names none. */
  const scannedStore = (reference) => {
    if (reference === null || !UUID_V7.test(reference)) return null;
    const store = byPublic.get(reference);
    // The Store the guest scanned isn't being served now (it failed to start): say so, keep the
    // scan for when it is back, and never hand it to a Store that would refuse it.
    if (store === undefined && multiStore) throw new Error("CUSTOMER_STORE_UNAVAILABLE");
    return store ?? null;
  };
  /** A retired Store's reference: no Store answers it (a refusal, never another merchant). */
  const isRetired = (reference) =>
    reference !== null && retired.has(reference) && !byPublic.has(reference);
  return async function storeOf({ method, url, cookie, body }) {
    const entry = isBodyRouted(method, url) && body !== undefined;
    if (entry && multiStore) {
      const scanned = isResume(body) ? scanCookiePublicStore(cookie) : qrTokenPublicStore(body);
      if (isRetired(scanned)) return null;
      return scannedStore(scanned) ?? unowned;
    }
    // Batch 79: at several Stores the payment form is only ever the guest's own Store's (its
    // Session, looked up even when only one Store is served now), never a default Store's.
    const ownPaymentForm = multiStore && isPaymentConfiguration(method, url);
    if (stores.length === 1 && !ownPaymentForm) return primary;
    const nobody = ownPaymentForm
      ? null
      : typeof url === "string" && BEFORE_ANY_STORE.test(url)
        ? primary
        : unowned;

    const menu = typeof url === "string" ? MENU.exec(url) : null;
    if (menu) {
      const reference = decodeURIComponent(menu[1]);
      return byPublic.get(reference) ?? (isRetired(reference) ? null : unowned);
    }
    if (entry) return scannedStore(qrTokenPublicStore(body)) ?? unowned;
    const credential = guestCookie(cookie);
    if (credential === null) return nobody;
    // Each Store's own hash of the cookie, in its own records (merchants don't share a guest key).
    const asked = [];
    for (const { store, sessions } of owners) {
      let selector;
      try {
        selector = store.hashSession(credential);
      } catch {
        continue;
      }
      const known = sessionStores.get(selector);
      if (known !== undefined) return known;
      asked.push({ store, sessions, selector });
    }
    // Batch 81: every Store's records are read at once, so a guest at a busy installation waits
    // for the slowest Store, never for every Store in turn. The first Store (in stores.json order)
    // that holds the Session is the guest's. A Store whose records can't be read now is an outage,
    // never "no Store has this visit": the guest is asked to try again (503), never shown an empty
    // cart or told to scan.
    const answers = await Promise.allSettled(
      asked.map(({ sessions, selector }) => sessions.resolve(selector)),
    );
    const found = answers.findIndex(
      (answer) => answer.status === "fulfilled" && answer.value !== null,
    );
    if (found !== -1) {
      const { store, selector } = asked[found];
      remember(selector, store);
      return store;
    }
    if (answers.some((answer) => answer.status === "rejected"))
      throw new Error("CUSTOMER_STORE_UNAVAILABLE");
    return nobody;
  };
}
