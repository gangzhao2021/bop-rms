import {
  readContinuityToken,
  refreshContinuityToken,
  rememberContinuityToken,
} from "./table-continuity.js";
import { guestReadRetryWaitsMs } from "../network/read-retry.js";
import { qrCodePrefix } from "./entry-address.js";
import type {
  CustomerEntryBrowseContext,
  CustomerEntryClient,
  CustomerEntryEstablishedContext,
  CustomerEntryIntent,
  CustomerEntryScreenState,
  CustomerEntryServiceMode,
  CustomerTableWaitAnswer,
} from "./types.js";
import {
  captureCustomerCsrfContext,
  setCustomerCsrfCredential,
  setPaymentOperationReference,
  setUnseatedTableScan,
} from "../session/customer-transaction-context.js";
import { restoreCustomerSession, type CustomerCurrentOrder } from "../session/session-bootstrap.js";

const scanRetryWaitsMs = Object.freeze([
  ...guestReadRetryWaitsMs,
  ...Array<number>(10).fill(3_000),
]);
const compactTokenPattern = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/u;
const uuidV7Pattern = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const localePattern = /^[a-z]{2,3}(?:-[A-Z][a-z]{3})?(?:-[A-Z]{2}|\d{3})?$/u;
const instantPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u;
const credentialPattern = /^[A-Za-z0-9_-]{43}$/u;
const publicLabelForbidden = /[\p{Cc}\p{Cf}<>{}[\]`*_#]/u;
/**
 * Batch 33: the waiting check's refusals. 400 the request or code is malformed, 404 no Store of the
 * installation has this code or this browser's waiting scan is gone, 410 the code was retired, 422
 * the Store refuses the code. Each means the link doesn't work, never that the table opened.
 */
const refusedTableWait: ReadonlySet<number> = new Set([400, 404, 410, 422]);

export interface CustomerEntryBrowserBoundary {
  readonly fetch: typeof globalThis.fetch;
  readonly hash: string;
  readonly pathname: string;
  readonly search: string;
  readonly replaceState: (data: unknown, unused: string, url?: string | URL | null) => void;
  readonly online: () => boolean;
  /**
   * Batch 79 (DEC-PER-STORE-PAYMENT-KEY): the phone is now in this Store's visit (a new one, or one
   * going on), possibly another merchant's: its payment form is read again from it. Batch 81: with
   * that Store's public reference, so a form already known to be its own stays meanwhile.
   */
  readonly onEntered?: (publicStoreReference: string) => void;
}

function exact(value: unknown, fields: readonly string[]): Readonly<Record<string, unknown>> {
  if (
    value === null ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Object.prototype
  )
    throw new TypeError("closed response required");
  const keys = Reflect.ownKeys(value);
  const descriptors = Object.getOwnPropertyDescriptors(value);
  if (
    keys.length !== fields.length ||
    keys.some((key) => typeof key !== "string" || !fields.includes(key)) ||
    fields.some((field) => {
      const descriptor = descriptors[field];
      return (
        descriptor === undefined ||
        !("value" in descriptor) ||
        !descriptor.enumerable ||
        descriptor.get !== undefined ||
        descriptor.set !== undefined
      );
    })
  )
    throw new TypeError("closed response required");
  return Object.freeze(
    Object.fromEntries(fields.map((field) => [field, descriptors[field]?.value])),
  );
}

function publicLabel(value: unknown): string {
  if (
    typeof value !== "string" ||
    value.length < 1 ||
    value.length > 120 ||
    value !== value.normalize("NFC") ||
    value !== value.trim() ||
    publicLabelForbidden.test(value)
  )
    throw new TypeError("public label required");
  return value;
}

function reference(value: unknown): string {
  if (typeof value !== "string" || !uuidV7Pattern.test(value))
    throw new TypeError("public reference required");
  return value;
}

function instant(value: unknown): string {
  if (
    typeof value !== "string" ||
    !instantPattern.test(value) ||
    new Date(Date.parse(value)).toISOString() !== value
  )
    throw new TypeError("canonical instant required");
  return value;
}

function parseSuccess(value: unknown): CustomerEntryEstablishedContext {
  const raw = exact(value, [
    "schemaVersion",
    "status",
    "brandDisplayName",
    "storeDisplayName",
    "publicStoreReference",
    "publicTableReference",
    "channel",
    "operatingState",
    "availableServiceModes",
    "locale",
    "contextExpiresAt",
    "csrfToken",
    ...(["tableOpen", "table", "resumed", "previousVisit"] as const).filter(
      (key) => value !== null && typeof value === "object" && Object.hasOwn(value, key),
    ),
  ]);
  if (
    (raw.resumed !== undefined && (raw.resumed !== true || raw.channel !== "Pickup")) ||
    (raw.previousVisit !== undefined &&
      raw.previousVisit !== "Ended" &&
      raw.previousVisit !== "EndedReceiptsKept")
  )
    throw new TypeError("malformed entry result");
  if (
    (raw.tableOpen !== undefined &&
      (typeof raw.tableOpen !== "boolean" || raw.channel !== "DineIn")) ||
    raw.schemaVersion !== 2 ||
    raw.status !== "Established" ||
    (raw.channel !== "DineIn" && raw.channel !== "Pickup") ||
    !["Open", "Closed", "TemporarilyClosed"].includes(String(raw.operatingState)) ||
    typeof raw.locale !== "string" ||
    !localePattern.test(raw.locale) ||
    typeof raw.csrfToken !== "string" ||
    !credentialPattern.test(raw.csrfToken) ||
    !Array.isArray(raw.availableServiceModes)
  )
    throw new TypeError("malformed entry result");
  const publicTableReference =
    raw.publicTableReference === null ? null : reference(raw.publicTableReference);
  if ((raw.channel === "DineIn") !== (publicTableReference !== null))
    throw new TypeError("Table context mismatch");
  // Batch 64 (F11): the table's printed name, only at a table. A name this page can't show safely
  // is left out: the guest still joins, at an unnamed table.
  if (raw.table !== undefined && raw.channel !== "DineIn")
    throw new TypeError("Table context mismatch");
  const tableLabel = (() => {
    if (raw.table === undefined) return null;
    try {
      return publicLabel(exact(raw.table, ["label"]).label);
    } catch {
      return null;
    }
  })();
  const modes = Object.freeze(
    raw.availableServiceModes.map((mode) => {
      if (!(["DineIn", "Pickup", "Delivery"] as const).includes(mode as never))
        throw new TypeError("unknown service mode");
      return mode as CustomerEntryServiceMode;
    }),
  );
  if (
    new Set(modes).size !== modes.length ||
    // M104/M105: a resumed visit goes on whatever the Store takes from new guests now.
    (raw.resumed !== true && (raw.operatingState === "Open") !== modes.includes(raw.channel)) ||
    (raw.operatingState !== "Open" && modes.length !== 0)
  )
    throw new TypeError("operating context conflict");
  return Object.freeze({
    brandDisplayName: publicLabel(raw.brandDisplayName),
    storeDisplayName: publicLabel(raw.storeDisplayName),
    publicStoreReference: reference(raw.publicStoreReference),
    publicTableReference,
    channel: raw.channel,
    operatingState: raw.operatingState as CustomerEntryEstablishedContext["operatingState"],
    availableServiceModes: modes,
    locale: raw.locale,
    contextExpiresAt: instant(raw.contextExpiresAt),
    csrfToken: raw.csrfToken,
    ...(raw.tableOpen === undefined ? {} : { tableOpen: raw.tableOpen as boolean }),
    ...(tableLabel === null ? {} : { tableLabel }),
    ...(raw.resumed === true ? { resumed: true as const } : {}),
    ...(raw.previousVisit === undefined
      ? {}
      : { previousVisit: raw.previousVisit as "Ended" | "EndedReceiptsKept" }),
  });
}

/**
 * WP-2423 shared-table-checkout (b): this phone is already seated at the scanned table; the server
 * started nothing and set no cookie. The visit's own CSRF comes back through the session bootstrap.
 */
function parseAlreadyAtTable(value: unknown) {
  const raw = exact(value, [
    "schemaVersion",
    "status",
    "brandDisplayName",
    "storeDisplayName",
    "publicStoreReference",
    "publicTableReference",
    "channel",
    "locale",
    // WP-2423 shared-table-checkout (b): a phone back after losing its cookie gets a new token.
    ...(value !== null && typeof value === "object" && "continuityToken" in value
      ? ["continuityToken"]
      : []),
  ]);
  if (
    raw.continuityToken !== undefined &&
    !/^[A-Za-z0-9_-]{43}$/u.test(String(raw.continuityToken))
  )
    throw new TypeError("malformed entry result");
  if (
    raw.schemaVersion !== 2 ||
    raw.status !== "AlreadyAtTable" ||
    raw.channel !== "DineIn" ||
    typeof raw.locale !== "string" ||
    !localePattern.test(raw.locale)
  )
    throw new TypeError("malformed entry result");
  return Object.freeze({
    publicStoreReference: reference(raw.publicStoreReference),
    channel: "DineIn" as const,
    locale: raw.locale,
    brandDisplayName: publicLabel(raw.brandDisplayName),
    storeDisplayName: publicLabel(raw.storeDisplayName),
    publicTableReference: reference(raw.publicTableReference),
    joined: true,
    alreadyAtTable: true as const,
  });
}

function alreadyAtTableOrNull(value: unknown) {
  try {
    return parseAlreadyAtTable(value);
  } catch {
    // Anything else on a 200 is no answer this app knows: the store couldn't be reached properly.
    return null;
  }
}

/** WP-2423 Q4: a closed or paused Store, with today's published hours. */
function parseNotAccepting(value: unknown): CustomerEntryScreenState {
  const raw = exact(value, ["schemaVersion", "code", "messageKey", "recovery", "store"]);
  const recovery = exact(raw.recovery, ["action", "storeSelection"]);
  const store = exact(raw.store, [
    "storeDisplayName",
    "operatingState",
    "todayHours",
    "todayKind",
    "nextOpening",
    "localDate",
    ...((raw.store as { notReadyForOrders?: unknown } | null)?.notReadyForOrders === true
      ? ["notReadyForOrders"]
      : []),
    ...((raw.store as { newGuestsPaused?: unknown } | null)?.newGuestsPaused === true
      ? ["newGuestsPaused"]
      : []),
    ...(raw.store !== null && typeof raw.store === "object" && Object.hasOwn(raw.store, "browse")
      ? ["browse"]
      : []),
  ]);
  const date = /^\d{4}-\d{2}-\d{2}$/u;
  const time = /^([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/u;
  if (
    raw.schemaVersion !== 1 ||
    raw.messageKey !== "customer.entry.not_accepting" ||
    recovery.action !== "TryLaterOrAskStaff" ||
    recovery.storeSelection !== "Hidden" ||
    !["Closed", "TemporarilyClosed", "Open"].includes(String(store.operatingState)) ||
    !Array.isArray(store.todayHours) ||
    store.todayHours.length > 12 ||
    (store.todayKind !== null &&
      !["Holiday", "TemporaryClosure", "Override"].includes(String(store.todayKind))) ||
    (store.localDate !== null &&
      (typeof store.localDate !== "string" || !date.test(store.localDate)))
  )
    return Object.freeze({ kind: "ServiceUnavailable" });
  try {
    const todayHours = store.todayHours.map((entry: unknown) => {
      const interval = exact(entry, ["startLocalTime", "endLocalTime", "endsNextDay"]);
      if (
        typeof interval.startLocalTime !== "string" ||
        !time.test(interval.startLocalTime) ||
        typeof interval.endLocalTime !== "string" ||
        !time.test(interval.endLocalTime) ||
        typeof interval.endsNextDay !== "boolean"
      )
        throw new TypeError("invalid hours");
      return Object.freeze({
        start: interval.startLocalTime,
        end: interval.endLocalTime,
        endsNextDay: interval.endsNextDay,
      });
    });
    let nextOpening: { localDate: string; startLocalTime: string } | null = null;
    if (store.nextOpening !== null) {
      const next = exact(store.nextOpening, ["localDate", "startLocalTime"]);
      if (
        typeof next.localDate !== "string" ||
        !date.test(next.localDate) ||
        typeof next.startLocalTime !== "string" ||
        !time.test(next.startLocalTime)
      )
        throw new TypeError("invalid next opening");
      nextOpening = Object.freeze({
        localDate: next.localDate,
        startLocalTime: next.startLocalTime,
      });
    }
    // M116: closed or paused, the menu can still be looked at (no visit, no cart).
    let browse: CustomerEntryBrowseContext | undefined;
    if (store.browse !== undefined) {
      if (store.notReadyForOrders === true || store.newGuestsPaused === true)
        throw new TypeError("no menu without hours");
      const menu = exact(store.browse, [
        "brandDisplayName",
        "publicStoreReference",
        "locale",
        "channel",
      ]);
      if (
        typeof menu.locale !== "string" ||
        !localePattern.test(menu.locale) ||
        (menu.channel !== "DineIn" && menu.channel !== "Pickup")
      )
        throw new TypeError("invalid menu context");
      browse = Object.freeze({
        publicStoreReference: reference(menu.publicStoreReference),
        channel: menu.channel,
        locale: menu.locale,
        brandDisplayName: publicLabel(menu.brandDisplayName),
        storeDisplayName: publicLabel(store.storeDisplayName),
      });
    }
    return Object.freeze({
      kind: "NotAccepting",
      storeDisplayName: publicLabel(store.storeDisplayName),
      // Open with this service unavailable, or temporarily closed, is a pause, not closing time.
      paused: store.operatingState !== "Closed",
      todayHours: Object.freeze(todayHours),
      todayKind: store.todayKind as "Holiday" | "TemporaryClosure" | "Override" | null,
      nextOpening,
      localDate: store.localDate as string | null,
      ...(store.notReadyForOrders === true ? { notReady: true as const } : {}),
      ...(store.newGuestsPaused === true ? { newGuestsPaused: true as const } : {}),
      ...(browse === undefined ? {} : { browse }),
    });
  } catch {
    return Object.freeze({ kind: "ServiceUnavailable" });
  }
}

const tableAnswers: Readonly<
  Record<
    string,
    {
      readonly kind: "TableNotOpen" | "TableMayStart" | "TableBeingCleaned" | "TableAskNewParty";
      readonly messageKey: string;
    }
  >
> = Object.freeze({
  entry_table_not_open: { kind: "TableNotOpen", messageKey: "customer.entry.table_not_open" },
  entry_table_may_start: { kind: "TableMayStart", messageKey: "customer.entry.table_may_start" },
  entry_table_being_cleaned: {
    kind: "TableBeingCleaned",
    messageKey: "customer.entry.table_being_cleaned",
  },
  entry_table_ask_new_party: {
    kind: "TableAskNewParty",
    messageKey: "customer.entry.table_ask_new_party",
  },
});

function parseError(
  status: number,
  value: unknown,
  retryAfter: string | null,
  replay: boolean,
): CustomerEntryScreenState {
  if (
    status === 409 &&
    value !== null &&
    typeof value === "object" &&
    (value as { code?: unknown }).code === "entry_not_accepting"
  )
    return parseNotAccepting(value);
  // Coordinator 2026-10-30: no party is seated at this table; no visit was started.
  // WP-2423 DEC-DINING-GUEST-TABLE-START: nor at a table the guest may start, or is asked about.
  const tableAnswer =
    status === 409 && value !== null && typeof value === "object"
      ? tableAnswers[String((value as { code?: unknown }).code)]
      : undefined;
  if (tableAnswer !== undefined) {
    // The scanned table's name comes only with "not open yet" (and may be left out).
    const named = tableAnswer.kind === "TableNotOpen" && Object.hasOwn(value as object, "table");
    const raw = exact(value, [
      "schemaVersion",
      "code",
      "messageKey",
      "recovery",
      "store",
      ...(named ? ["table"] : []),
    ]);
    const table = named ? exact(raw.table, ["label"]) : null;
    // A name this page can't show safely is left out: the guest still learns the table isn't open.
    const tableLabel = (() => {
      try {
        return table === null ? null : publicLabel(table.label);
      } catch {
        return null;
      }
    })();
    const store = exact(raw.store, [
      "brandDisplayName",
      "storeDisplayName",
      "publicStoreReference",
      "locale",
    ]);
    if (
      raw.schemaVersion !== 1 ||
      raw.messageKey !== tableAnswer.messageKey ||
      typeof store.locale !== "string" ||
      !localePattern.test(store.locale)
    )
      return Object.freeze({ kind: "ServiceUnavailable" });
    setUnseatedTableScan(true);
    return Object.freeze({
      kind: tableAnswer.kind,
      context: Object.freeze({
        publicStoreReference: reference(store.publicStoreReference),
        channel: "DineIn" as const,
        locale: store.locale,
        brandDisplayName: publicLabel(store.brandDisplayName),
        storeDisplayName: publicLabel(store.storeDisplayName),
      }),
      ...(tableLabel === null ? {} : { tableLabel }),
    });
  }
  // WP-2423 item 8 ⑦ 1b: the Store takes dine-in orders only.
  if (
    status === 409 &&
    value !== null &&
    typeof value === "object" &&
    (value as { code?: unknown }).code === "entry_service_not_offered"
  ) {
    const raw = exact(value, ["schemaVersion", "code", "messageKey", "recovery", "store"]);
    const recovery = exact(raw.recovery, ["action", "storeSelection"]);
    const store = exact(raw.store, ["storeDisplayName"]);
    if (
      raw.schemaVersion !== 1 ||
      raw.messageKey !== "customer.entry.pickup_not_offered" ||
      recovery.action !== "AskStaff" ||
      recovery.storeSelection !== "Hidden" ||
      typeof store.storeDisplayName !== "string" ||
      !/^[^\p{Cc}\p{Cf}<>]{1,120}$/u.test(store.storeDisplayName)
    )
      return Object.freeze({ kind: "ServiceUnavailable" });
    return Object.freeze({ kind: "PickupNotOffered", storeDisplayName: store.storeDisplayName });
  }
  // M02: a replay with no waiting scan here (or none any merchant owns): the guest is asked to scan.
  // A fresh scan that reaches no Store is an outage to try again, never "scan the code".
  if (
    replay &&
    status === 404 &&
    value !== null &&
    typeof value === "object" &&
    ((value as { code?: unknown }).code === "entry_scan_missing" ||
      (value as { code?: unknown }).code === "CUSTOMER_STORE_NOT_FOUND")
  )
    return Object.freeze({ kind: "Missing" });
  const raw = exact(value, ["schemaVersion", "code", "messageKey", "recovery"]);
  const recovery = exact(raw.recovery, ["action", "storeSelection"]);
  if (raw.schemaVersion !== 1 || recovery.storeSelection !== "Hidden")
    return Object.freeze({ kind: "ServiceUnavailable" });
  if (
    status === 400 &&
    raw.code === "entry_request_invalid" &&
    raw.messageKey === "customer.entry.request_invalid" &&
    recovery.action === "Rescan"
  )
    return Object.freeze({ kind: "RequestInvalid" });
  if (
    status === 422 &&
    raw.code === "entry_unavailable" &&
    raw.messageKey === "customer.entry.unavailable" &&
    recovery.action === "RescanOrAskStaff"
  )
    return Object.freeze({ kind: "EntryUnavailable" });
  if (
    status === 410 &&
    raw.code === "entry_qr_retired" &&
    (raw.messageKey === "customer.entry.qr_replaced" ||
      raw.messageKey === "customer.entry.qr_turned_off") &&
    recovery.action === "AskStaff"
  )
    return Object.freeze({
      kind: "TableCodeRetired",
      replaced: raw.messageKey === "customer.entry.qr_replaced",
    });
  if (
    status === 429 &&
    raw.code === "entry_rate_limited" &&
    raw.messageKey === "customer.entry.rate_limited" &&
    recovery.action === "RetryOrAskStaff" &&
    retryAfter !== null &&
    /^[1-9][0-9]{0,4}$/u.test(retryAfter) &&
    Number(retryAfter) <= 86400
  )
    return Object.freeze({ kind: "RateLimited", retryAfterSeconds: Number(retryAfter) });
  if (
    status === 503 &&
    raw.code === "entry_service_unavailable" &&
    raw.messageKey === "customer.entry.service_unavailable" &&
    recovery.action === "RetryOrAskStaff"
  )
    return Object.freeze({ kind: "ServiceUnavailable" });
  return Object.freeze({ kind: "ServiceUnavailable" });
}

export function consumeCustomerQrFragment(input: {
  readonly hash: string;
  readonly pathname: string;
  readonly search: string;
  readonly replaceState: CustomerEntryBrowserBoundary["replaceState"];
}): string | null {
  input.replaceState(null, "", input.pathname);
  if (input.pathname !== "/" || input.search !== "" || !input.hash.startsWith(qrCodePrefix))
    return null;
  const token = input.hash.slice(qrCodePrefix.length);
  if (
    token.length < 1 ||
    token.length > 2048 ||
    token.includes("%") ||
    !compactTokenPattern.test(token)
  )
    return null;
  return token;
}

export function createCustomerEntryClient(
  boundary: CustomerEntryBrowserBoundary,
  inMemoryToken?: string,
  /**
   * M02: with no code, replay this browser's waiting scan (`{resume:true}`; the server holds the
   * code). The restored visit's credential stays in place unless a new visit is issued.
   */
  options?: Readonly<{ resume?: boolean }>,
): CustomerEntryClient {
  const fragmentToken = consumeCustomerQrFragment(boundary);
  const token =
    inMemoryToken === undefined
      ? fragmentToken
      : boundary.pathname === "/" &&
          boundary.search === "" &&
          inMemoryToken.length > 0 &&
          inMemoryToken.length <= 2048 &&
          compactTokenPattern.test(inMemoryToken)
        ? inMemoryToken
        : null;
  const replay = token === null && options?.resume === true;
  let settled: Promise<CustomerEntryScreenState> | null = null;
  let retryUntil: number | null = null;
  const cooldown = (): CustomerEntryScreenState =>
    Object.freeze({
      kind: "RateLimited",
      retryAfterSeconds: Math.max(0, Math.ceil(((retryUntil ?? 0) - performance.now()) / 1000)),
    });
  let flight: Promise<CustomerEntryScreenState> | null = null;
  // WP-2423 (rush-logging-and-entry): the store answered busy and the scan is asked again after
  // a short wait. The page says so (busy, Try again) instead of only "checking"; Try again asks
  // at once. A 503 issued nothing, so asking again never starts two visits.
  const busyListeners = new Set<(busy: boolean) => void>();
  let busyNow = false;
  const setBusy = (busy: boolean) => {
    if (busyNow === busy) return;
    busyNow = busy;
    for (const listener of busyListeners) {
      try {
        listener(busy);
      } catch {
        /* A listener never changes the scan. */
      }
    }
  };
  let wakeWait: (() => void) | null = null;
  const busyWait = (ms: number) =>
    new Promise<void>((resolve) => {
      const timer = setTimeout(done, ms);
      function done() {
        clearTimeout(timer);
        if (wakeWait === done) wakeWait = null;
        resolve();
      }
      wakeWait = done;
    });
  // M116: the last answer was "not taking orders now", which is worth asking again on return.
  let closedAnswer = false;
  const fetcher = boundary.fetch;
  const entered = (publicStoreReference: string) => {
    try {
      boundary.onEntered?.(publicStoreReference);
    } catch {
      /* Reading the Store's payment form never changes the entry. */
    }
  };
  const online = () => {
    try {
      return boundary.online() === true;
    } catch {
      return false;
    }
  };

  async function receive(current: () => boolean, intent: CustomerEntryIntent | null) {
    const controller = new AbortController();
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const guard = () => {
      if (!online() || !current() || controller.signal.aborted)
        throw new Error("entry unavailable");
    };
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        reject(new Error("entry unavailable"));
        controller.abort();
      }, 15_000);
    });
    const continuity = readContinuityToken();
    const request = async () => {
      guard();
      const response = await fetcher("/bff/customer/entry", {
        method: "POST",
        mode: "cors",
        credentials: "same-origin",
        cache: "no-store",
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal: controller.signal,
        // Batch 64: this page reads an open table's printed name on its visit answer.
        headers: { "content-type": "application/json", "bop-entry-accepts": "table-label" },
        body: JSON.stringify({
          ...(replay
            ? intent === null
              ? { resume: true }
              : { resume: true, intent }
            : intent === null
              ? { qrToken: token }
              : { qrToken: token, intent }),
          // WP-2423 shared-table-checkout (b): only used by the server when this browser has no
          // seated cookie: the same phone comes back instead of joining as a new one.
          ...(continuity === null ? {} : { continuity }),
        }),
      });
      try {
        guard();
        if (
          response.redirected ||
          response.body === null ||
          !response.headers
            .get("cache-control")
            ?.split(",")
            .some((part) => part.trim().toLowerCase() === "no-store") ||
          !/^application\/json(?:\s*;|$)/iu.test(response.headers.get("content-type") ?? "")
        )
          throw new Error("entry unavailable");
      } catch {
        if (response.body) void response.body.cancel().catch(() => undefined);
        throw new Error("entry unavailable");
      }
      if (response.body === null) throw new Error("entry unavailable");
      reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      while (true) {
        guard();
        const part = await reader.read();
        guard();
        if (part.done) break;
        size += part.value.byteLength;
        if (size > 16_384) throw new Error("entry unavailable");
        chunks.push(part.value);
      }
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.byteLength;
      }
      const body: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
      guard();
      return { status: response.status, body, retryAfter: response.headers.get("retry-after") };
    };
    try {
      return await Promise.race([request(), timeout]);
    } finally {
      clearTimeout(timer);
      controller.abort();
      if (reader) {
        void reader.cancel().catch(() => undefined);
        reader.releaseLock();
      }
    }
  }
  const execute = async (
    intent: CustomerEntryIntent | null = null,
  ): Promise<CustomerEntryScreenState> => {
    // A scan replaces the visit on this phone; a replay keeps the restored one until it is replaced.
    if (!replay) {
      setCustomerCsrfCredential(null);
      setPaymentOperationReference(null);
    }
    const current = captureCustomerCsrfContext();
    if (token === null && !replay) return Object.freeze({ kind: "Missing" });
    if (!online()) return Object.freeze({ kind: "Offline" });
    try {
      let answer = await receive(current, intent);
      // WP-2423: a 503 issued nothing, so a scan in a burst is tried again before the guest sees it.
      // Owner 2026-11-04: nor is a Store busy for half a minute (a menu being listed) an error yet.
      for (const ms of scanRetryWaitsMs) {
        if (answer.status !== 503) break;
        setBusy(true);
        await busyWait(ms);
        if (!online() || !current()) throw new Error("entry unavailable");
        answer = await receive(current, intent);
      }
      setBusy(false);
      const { status, body, retryAfter } = answer;
      if (!online() || !current()) throw new Error("entry unavailable");
      // M104/M105: 200 is this phone's visit going on (nothing new started), 201 a new visit.
      const resumedAnswer =
        status === 200 &&
        body !== null &&
        typeof body === "object" &&
        (body as { resumed?: unknown }).resumed === true;
      if (status === 201 || resumedAnswer) {
        const context = parseSuccess(body);
        if ((status === 200) !== (context.resumed === true)) throw new Error("entry unavailable");
        if (!online() || !current()) throw new Error("entry unavailable");
        if (replay && context.resumed !== true) setPaymentOperationReference(null);
        // M105 (B.3): a pickup visit this phone kept at another Store went on. Its order (and its
        // checkout) is read back as a reload reads it, so this Store's code shows that order;
        // when it can't be read, the visit still goes on with the token the entry gave.
        if (context.resumed === true) {
          let order: CustomerCurrentOrder | undefined;
          setCustomerCsrfCredential(null);
          const read = await restoreCustomerSession(fetcher, undefined, (found) => {
            order = found;
          }).catch(() => false);
          if (!online()) throw new Error("entry unavailable");
          if (!read) setCustomerCsrfCredential(context.csrfToken);
          entered(context.publicStoreReference);
          return Object.freeze({
            kind: "Established",
            context,
            ...(read && order !== undefined ? { currentOrder: order } : {}),
          });
        }
        setCustomerCsrfCredential(context.csrfToken);
        entered(context.publicStoreReference);
        return Object.freeze({ kind: "Established", context });
      }
      const already = status === 200 ? alreadyAtTableOrNull(body) : null;
      if (already !== null) {
        const context = already;
        // The scan cleared this page's CSRF; the visit it is already in gives it back.
        // (Restoring it starts a new CSRF context, so only the connection is checked after.)
        if (!(await restoreCustomerSession(fetcher))) throw new Error("entry unavailable");
        if (!online()) throw new Error("entry unavailable");
        // WP-2423 shared-table-checkout (b): back after a lost cookie, with a new token; or the
        // cookie was there and this page has none yet.
        const token = (body as { continuityToken?: unknown } | null)?.continuityToken;
        if (token !== undefined) rememberContinuityToken(token);
        else if (readContinuityToken() === null) void refreshContinuityToken(fetcher);
        entered(context.publicStoreReference);
        return Object.freeze({ kind: "Resumed", context });
      }
      const error = parseError(status, body, retryAfter, replay);
      retryUntil =
        error.kind === "RateLimited" ? performance.now() + error.retryAfterSeconds * 1000 : null;
      return error;
    } catch {
      return Object.freeze({ kind: online() ? "CommandFailed" : "Offline" });
    } finally {
      setBusy(false);
    }
  };
  function launch(intent: CustomerEntryIntent | null = null) {
    if (flight) return flight;
    if (retryUntil !== null && performance.now() < retryUntil) return Promise.resolve(cooldown());
    retryUntil = null;
    const pending = execute(intent);
    flight = pending;
    settled = pending;
    closedAnswer = false;
    void pending.then((answer) => {
      if (flight === pending) flight = null;
      if (settled === pending) closedAnswer = answer.kind === "NotAccepting";
    });
    return pending;
  }
  /**
   * WP-2423 (guest-waits-and-refund-lock): "is the table open now?", the same code as the scan (in
   * the page, or this browser's waiting scan). Never changes this page's visit or its CSRF.
   */
  async function waitForTable(): Promise<CustomerTableWaitAnswer> {
    if ((token === null && !replay) || !online()) return Object.freeze({ kind: "Busy" });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetcher("/bff/customer/entry/table-wait", {
        method: "POST",
        mode: "cors",
        credentials: "same-origin",
        cache: "no-store",
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal: controller.signal,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(replay ? { resume: true } : { qrToken: token }),
      });
      const retryAfter = response.headers.get("retry-after");
      const seconds =
        retryAfter !== null && /^[1-9][0-9]{0,4}$/u.test(retryAfter) && Number(retryAfter) <= 3600
          ? Number(retryAfter)
          : undefined;
      if (response.status === 200) {
        const body: unknown = await response.json();
        const status = (body as { status?: unknown } | null)?.status;
        if (status === "Waiting" || status === "Changed") return Object.freeze({ kind: status });
        return Object.freeze({ kind: "Busy" });
      }
      void response.body?.cancel().catch(() => undefined);
      // Limited: the waiting checks' budget is spent, so the page asks the entry instead. Busy: wait
      // (as long as asked). Batch 33 (v15 b32 live): a refusal (an unknown Store or code, a code no
      // longer this table's, the waiting scan gone) is "this link doesn't work", never "changed":
      // the page stops checking and never enters on it. Anything else is a passing failure.
      if (refusedTableWait.has(response.status)) return Object.freeze({ kind: "Refused" });
      if (response.status === 429)
        return Object.freeze(
          seconds === undefined
            ? { kind: "Limited" }
            : { kind: "Limited", retryAfterSeconds: seconds },
        );
      return Object.freeze(
        seconds === undefined ? { kind: "Busy" } : { kind: "Busy", retryAfterSeconds: seconds },
      );
    } catch {
      return Object.freeze({ kind: "Busy" });
    } finally {
      clearTimeout(timer);
    }
  }
  return Object.freeze({
    waitForTable,
    hasEntry: token !== null || replay,
    start() {
      if (retryUntil !== null) return Promise.resolve(cooldown());
      // M116: back from looking at a closed Store's menu, the page asks again whether it's open.
      return settled !== null && !closedAnswer ? settled : launch();
    },
    retry() {
      // Asked while the store is busy: the waiting scan is sent again now.
      wakeWait?.();
      return flight ?? launch();
    },
    onBusy(listener: (busy: boolean) => void) {
      busyListeners.add(listener);
      return () => {
        busyListeners.delete(listener);
      };
    },
    enter(intent: CustomerEntryIntent) {
      return flight ?? launch(intent);
    },
  });
}
