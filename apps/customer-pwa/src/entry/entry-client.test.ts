import {
  isUnseatedTableScan,
  setUnseatedTableScan,
} from "../session/customer-transaction-context.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { consumeCustomerQrFragment, createCustomerEntryClient } from "./entry-client.js";
import {
  getCustomerCsrfCredential,
  getPaymentOperationReference,
  setPaymentOperationReference,
  setCustomerCsrfCredential,
} from "../session/customer-transaction-context.js";

const established = Object.freeze({
  schemaVersion: 2,
  status: "Established",
  brandDisplayName: "BOP Test Kitchen",
  storeDisplayName: "Harbour Test Store",
  publicStoreReference: "018f2a1b-7c3d-7a4e-8b5c-1234567890ab",
  publicTableReference: "018f2a1b-7c3d-7a4e-9b5c-1234567890ab",
  channel: "DineIn",
  operatingState: "Open",
  availableServiceModes: ["DineIn", "Pickup"],
  locale: "en-CA",
  contextExpiresAt: "2026-08-11T20:00:00.000Z",
  csrfToken: "A".repeat(43),
});

function response(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

describe("customer entry browser boundary", () => {
  it("removes the fragment before returning the compact credential", () => {
    const calls: unknown[][] = [];
    expect(
      consumeCustomerQrFragment({
        hash: "#qr=aaa.bbb.ccc",
        pathname: "/",
        search: "",
        replaceState: (...args) => calls.push(args),
      }),
    ).toBe("aaa.bbb.ccc");
    expect(calls).toEqual([[null, "", "/"]]);
  });

  it.each(["", "#other=aaa.bbb.ccc", "#qr=a%2Eb.c", "#qr=only.two"])(
    "fails closed and still clears an invalid fragment: %s",
    (hash) => {
      const replaceState = vi.fn();
      expect(
        consumeCustomerQrFragment({ hash, pathname: "/", search: "", replaceState }),
      ).toBeNull();
      expect(replaceState).toHaveBeenCalledWith(null, "", "/");
    },
  );

  it("posts once across repeated starts and keeps browser storage out of the boundary", async () => {
    setPaymentOperationReference("018f7900-0000-7000-8000-000000000001");
    const events: string[] = [];
    const fetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      events.push("fetch");
      expect(init).toMatchObject({
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        referrerPolicy: "no-referrer",
      });
      expect(JSON.parse(String(init?.body))).toEqual({ qrToken: "aaa.bbb.ccc" });
      return response(201, established);
    });
    const client = createCustomerEntryClient({
      fetch,
      hash: "#qr=aaa.bbb.ccc",
      pathname: "/",
      search: "",
      replaceState: () => events.push("clear"),
      online: () => true,
    });
    const [first, second] = await Promise.all([client.start(), client.start()]);
    expect(events).toEqual(["clear", "fetch"]);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(first).toEqual(second);
    expect(first.kind).toBe("Established");
    expect(getCustomerCsrfCredential()).toBe(established.csrfToken);
    expect(getPaymentOperationReference()).toBeNull();
  });

  // Batch 79 (DEC-PER-STORE-PAYMENT-KEY): the Store just entered gives its own payment form.
  it("says the phone entered a Store after a new visit, never after a refusal or a failure", async () => {
    const onEntered = vi.fn();
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(response(201, established))
      .mockResolvedValueOnce(
        response(422, {
          schemaVersion: 1,
          code: "entry_unavailable",
          messageKey: "customer.entry.unavailable",
          recovery: { action: "RescanOrAskStaff", storeSelection: "Hidden" },
        }),
      )
      .mockRejectedValueOnce(new TypeError("offline"));
    const start = () =>
      createCustomerEntryClient({
        fetch,
        hash: "#qr=aaa.bbb.ccc",
        pathname: "/",
        search: "",
        replaceState: vi.fn(),
        online: () => true,
        onEntered,
      }).start();
    await expect(start()).resolves.toMatchObject({ kind: "Established" });
    expect(onEntered).toHaveBeenCalledTimes(1);
    // Batch 81: with the entered Store, so a form known to be its own stays meanwhile.
    expect(onEntered).toHaveBeenCalledWith(established.publicStoreReference);
    await expect(start()).resolves.toEqual({ kind: "EntryUnavailable" });
    await expect(start()).resolves.toEqual({ kind: "CommandFailed" });
    expect(onEntered).toHaveBeenCalledTimes(1);
  });

  it("a failing payment-form read never changes the entry", async () => {
    const client = createCustomerEntryClient({
      fetch: vi.fn(async () => response(201, established)),
      hash: "#qr=aaa.bbb.ccc",
      pathname: "/",
      search: "",
      replaceState: vi.fn(),
      online: () => true,
      onEntered: () => {
        throw new Error("payment form");
      },
    });
    await expect(client.start()).resolves.toMatchObject({ kind: "Established" });
  });

  it("maps closed error contracts without exposing an oracle", async () => {
    const fetch = vi.fn(async () =>
      response(422, {
        schemaVersion: 1,
        code: "entry_unavailable",
        messageKey: "customer.entry.unavailable",
        recovery: { action: "RescanOrAskStaff", storeSelection: "Hidden" },
      }),
    );
    const client = createCustomerEntryClient({
      fetch,
      hash: "#qr=aaa.bbb.ccc",
      pathname: "/",
      search: "",
      replaceState: vi.fn(),
      online: () => true,
    });
    await expect(client.start()).resolves.toEqual({ kind: "EntryUnavailable" });
  });

  it("WP-2423 Q11: reads a replaced or turned-off table code as ask-staff guidance", async () => {
    const body = (messageKey: string) => ({
      schemaVersion: 1,
      code: "entry_qr_retired",
      messageKey,
      recovery: { action: "AskStaff", storeSelection: "Hidden" },
    });
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(response(410, body("customer.entry.qr_replaced")))
      .mockResolvedValueOnce(response(410, body("customer.entry.qr_turned_off")))
      .mockResolvedValueOnce(response(410, body("customer.entry.other")));
    const start = () =>
      createCustomerEntryClient({
        fetch,
        hash: "#qr=aaa.bbb.ccc",
        pathname: "/",
        search: "",
        replaceState: vi.fn(),
        online: () => true,
      }).start();
    await expect(start()).resolves.toEqual({ kind: "TableCodeRetired", replaced: true });
    await expect(start()).resolves.toEqual({ kind: "TableCodeRetired", replaced: false });
    await expect(start()).resolves.toEqual({ kind: "ServiceUnavailable" });
  });

  it("WP-2423 item 8 ⑦ 1b: reads a Store that takes dine-in orders only", async () => {
    const body = (storeDisplayName: unknown) => ({
      schemaVersion: 1,
      code: "entry_service_not_offered",
      messageKey: "customer.entry.pickup_not_offered",
      recovery: { action: "AskStaff", storeSelection: "Hidden" },
      store: { storeDisplayName },
    });
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(response(409, body("TEST Noodle House")))
      .mockResolvedValueOnce(response(409, body("<b>")))
      .mockResolvedValueOnce(response(409, { ...body("TEST"), extra: true }));
    const start = () =>
      createCustomerEntryClient({
        fetch,
        hash: "#qr=aaa.bbb.ccc",
        pathname: "/",
        search: "",
        replaceState: vi.fn(),
        online: () => true,
      }).start();
    await expect(start()).resolves.toEqual({
      kind: "PickupNotOffered",
      storeDisplayName: "TEST Noodle House",
    });
    await expect(start()).resolves.toEqual({ kind: "ServiceUnavailable" });
    // An answer in an unknown form is never shown as a store's state.
    await expect(start()).resolves.toEqual({ kind: "CommandFailed" });
  });

  it.each([
    ["entry_table_may_start", "customer.entry.table_may_start", "TableMayStart"],
    ["entry_table_being_cleaned", "customer.entry.table_being_cleaned", "TableBeingCleaned"],
    ["entry_table_ask_new_party", "customer.entry.table_ask_new_party", "TableAskNewParty"],
  ])(
    "DEC-DINING-GUEST-TABLE-START: %s is the table's choice, with the menu's public context and no visit",
    async (code, messageKey, kind) => {
      const body = {
        schemaVersion: 1,
        code,
        messageKey,
        recovery: { action: "StartTable", storeSelection: "Hidden" },
        store: {
          brandDisplayName: "TEST Brand",
          storeDisplayName: "TEST Noodle House",
          publicStoreReference: "018f2a1b-7c3d-7a4e-8b5c-1234567890ab",
          locale: "en-CA",
        },
      };
      setUnseatedTableScan(false);
      const state = await createCustomerEntryClient({
        fetch: vi.fn().mockResolvedValueOnce(response(409, body)),
        hash: "#qr=aaa.bbb.ccc",
        pathname: "/",
        search: "",
        replaceState: vi.fn(),
        online: () => true,
      }).start();
      expect(state.kind).toBe(kind);
      expect(isUnseatedTableScan()).toBe(true);
      setUnseatedTableScan(false);
    },
  );

  it("DEC-DINING-GUEST-TABLE-START: a guest's answer is a second entry carrying what they tapped", async () => {
    const fetch = vi.fn().mockResolvedValue(
      response(409, {
        schemaVersion: 1,
        code: "entry_table_being_cleaned",
        messageKey: "customer.entry.table_being_cleaned",
        recovery: { action: "AskStaff", storeSelection: "Hidden" },
        store: {
          brandDisplayName: "TEST Brand",
          storeDisplayName: "TEST Noodle House",
          publicStoreReference: "018f2a1b-7c3d-7a4e-8b5c-1234567890ab",
          locale: "en-CA",
        },
      }),
    );
    const client = createCustomerEntryClient({
      fetch,
      hash: "#qr=aaa.bbb.ccc",
      pathname: "/",
      search: "",
      replaceState: vi.fn(),
      online: () => true,
    });
    await client.enter?.("Start");
    expect(JSON.parse(String(fetch.mock.calls[0]?.[1]?.body))).toEqual({
      qrToken: "aaa.bbb.ccc",
      intent: "Start",
    });
    setUnseatedTableScan(false);
  });

  it("reads a table no party is seated at: the menu's public context, and ordering waits", async () => {
    const body = {
      schemaVersion: 1,
      code: "entry_table_not_open",
      messageKey: "customer.entry.table_not_open",
      recovery: { action: "AskStaff", storeSelection: "Hidden" },
      store: {
        brandDisplayName: "TEST Brand",
        storeDisplayName: "TEST Noodle House",
        publicStoreReference: "018f2a1b-7c3d-7a4e-8b5c-1234567890ab",
        locale: "en-CA",
      },
    };
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(response(409, body))
      .mockResolvedValueOnce(response(409, { ...body, store: { ...body.store, locale: "x" } }));
    const start = () =>
      createCustomerEntryClient({
        fetch,
        hash: "#qr=aaa.bbb.ccc",
        pathname: "/",
        search: "",
        replaceState: vi.fn(),
        online: () => true,
      }).start();
    setUnseatedTableScan(false);
    await expect(start()).resolves.toEqual({
      kind: "TableNotOpen",
      context: {
        publicStoreReference: "018f2a1b-7c3d-7a4e-8b5c-1234567890ab",
        channel: "DineIn",
        locale: "en-CA",
        brandDisplayName: "TEST Brand",
        storeDisplayName: "TEST Noodle House",
      },
    });
    expect(isUnseatedTableScan()).toBe(true);
    await expect(start()).resolves.toEqual({ kind: "ServiceUnavailable" });
    setUnseatedTableScan(false);
  });

  it("reads which table a not-open code is for, as printed on its card", async () => {
    const body = {
      schemaVersion: 1,
      code: "entry_table_not_open",
      messageKey: "customer.entry.table_not_open",
      recovery: { action: "AskStaff", storeSelection: "Hidden" },
      store: {
        brandDisplayName: "TEST Brand",
        storeDisplayName: "TEST Noodle House",
        publicStoreReference: "018f2a1b-7c3d-7a4e-8b5c-1234567890ab",
        locale: "en-CA",
      },
      table: { label: "PH 1 (TEST)" },
    };
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(response(409, body))
      .mockResolvedValueOnce(response(409, { ...body, table: { label: "<b>1</b>" } }));
    const start = () =>
      createCustomerEntryClient({
        fetch,
        hash: "#qr=aaa.bbb.ccc",
        pathname: "/",
        search: "",
        replaceState: vi.fn(),
        online: () => true,
      }).start();
    await expect(start()).resolves.toMatchObject({
      kind: "TableNotOpen",
      tableLabel: "PH 1 (TEST)",
    });
    // A name it can't show safely is left out; the answer stays "not open yet".
    const unsafe = await start();
    expect(unsafe).toMatchObject({ kind: "TableNotOpen" });
    expect(Object.hasOwn(unsafe, "tableLabel")).toBe(false);
    setUnseatedTableScan(false);
  });

  it("batch 64 (F11): reads an open table's printed name from its visit, and only a safe one", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(response(201, { ...established, table: { label: "V63 A (TEST)" } }))
      .mockResolvedValueOnce(response(201, { ...established, table: { label: "<b>1</b>" } }));
    const start = () =>
      createCustomerEntryClient({
        fetch,
        hash: "#qr=aaa.bbb.ccc",
        pathname: "/",
        search: "",
        replaceState: vi.fn(),
        online: () => true,
      }).start();
    await expect(start()).resolves.toMatchObject({
      kind: "Established",
      context: { tableLabel: "V63 A (TEST)" },
    });
    // It says it reads the name, so the api sends it (a page cached before batch 64 does not).
    expect(fetch.mock.calls[0]?.[1]).toMatchObject({
      headers: { "bop-entry-accepts": "table-label" },
    });
    // A name it can't show safely is left out; the guest still joins.
    const unsafe = await start();
    expect(unsafe).toMatchObject({ kind: "Established" });
    expect(Object.hasOwn((unsafe as { context: object }).context, "tableLabel")).toBe(false);
  });

  it("WP-2423 Q4: reads a closed or paused Store with today's hours", async () => {
    const body = (operatingState: string) => ({
      schemaVersion: 1,
      code: "entry_not_accepting",
      messageKey: "customer.entry.not_accepting",
      recovery: { action: "TryLaterOrAskStaff", storeSelection: "Hidden" },
      store: {
        storeDisplayName: "Synthetic Store",
        operatingState,
        todayHours: [{ startLocalTime: "11:00:00", endLocalTime: "21:30:00", endsNextDay: false }],
        todayKind: null,
        nextOpening: { localDate: "2026-12-23", startLocalTime: "11:00:00" },
        localDate: "2026-12-22",
      },
    });
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(response(409, body("Closed")))
      .mockResolvedValueOnce(response(409, body("TemporarilyClosed")))
      .mockResolvedValueOnce(response(409, { ...body("Closed"), store: { storeDisplayName: "x" } }))
      // WP-2423 item 13 ②: the platform paused this merchant's new guests.
      .mockResolvedValueOnce(
        response(409, {
          ...body("Open"),
          store: { ...body("Open").store, newGuestsPaused: true },
        }),
      );
    const start = () =>
      createCustomerEntryClient({
        fetch,
        hash: "#qr=aaa.bbb.ccc",
        pathname: "/",
        search: "",
        replaceState: vi.fn(),
        online: () => true,
      }).start();
    await expect(start()).resolves.toEqual({
      kind: "NotAccepting",
      storeDisplayName: "Synthetic Store",
      paused: false,
      todayHours: [{ start: "11:00:00", end: "21:30:00", endsNextDay: false }],
      todayKind: null,
      nextOpening: { localDate: "2026-12-23", startLocalTime: "11:00:00" },
      localDate: "2026-12-22",
    });
    await expect(start()).resolves.toMatchObject({ kind: "NotAccepting", paused: true });
    // A malformed body is a failed command, never a guessed Store state.
    await expect(start()).resolves.toEqual({ kind: "CommandFailed" });
    await expect(start()).resolves.toMatchObject({ kind: "NotAccepting", newGuestsPaused: true });
  });

  it("M116: a closed Store's menu can be looked at, and coming back asks again whether it's open", async () => {
    const browse = {
      brandDisplayName: "Synthetic Brand",
      publicStoreReference: "0190a4c0-0000-7000-8000-000000000004",
      locale: "en-CA",
      channel: "Pickup",
    };
    const closed = {
      schemaVersion: 1,
      code: "entry_not_accepting",
      messageKey: "customer.entry.not_accepting",
      recovery: { action: "TryLaterOrAskStaff", storeSelection: "Hidden" },
      store: {
        storeDisplayName: "Synthetic Store",
        operatingState: "Closed",
        todayHours: [],
        todayKind: null,
        nextOpening: { localDate: "2026-12-23", startLocalTime: "11:00:00" },
        localDate: "2026-12-22",
        browse,
      },
    };
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(response(409, closed))
      .mockResolvedValueOnce(response(409, closed))
      .mockResolvedValueOnce(
        response(409, {
          ...closed,
          store: { ...closed.store, browse: { ...browse, channel: "Delivery" } },
        }),
      )
      .mockResolvedValueOnce(
        response(409, { ...closed, store: { ...closed.store, newGuestsPaused: true } }),
      );
    const client = createCustomerEntryClient({
      fetch,
      hash: "#qr=aaa.bbb.ccc",
      pathname: "/",
      search: "",
      replaceState: vi.fn(),
      online: () => true,
    });
    await expect(client.start()).resolves.toMatchObject({
      kind: "NotAccepting",
      browse: {
        publicStoreReference: browse.publicStoreReference,
        channel: "Pickup",
        locale: "en-CA",
        brandDisplayName: "Synthetic Brand",
        storeDisplayName: "Synthetic Store",
      },
    });
    // The entry page opened again (back from the menu) asks the Store again, not the old answer.
    await expect(client.start()).resolves.toMatchObject({ kind: "NotAccepting" });
    expect(fetch).toHaveBeenCalledTimes(2);
    // A menu context that isn't a guest channel, or one beside a pause, is never trusted.
    await expect(client.start()).resolves.toEqual({ kind: "ServiceUnavailable" });
    await expect(client.retry()).resolves.toEqual({ kind: "ServiceUnavailable" });
  });

  it("reports offline without sending a request and retries only when explicitly asked", async () => {
    let online = false;
    const fetch = vi.fn(async () => response(201, established));
    const client = createCustomerEntryClient({
      fetch,
      hash: "#qr=aaa.bbb.ccc",
      pathname: "/",
      search: "",
      replaceState: vi.fn(),
      online: () => online,
    });
    await expect(client.start()).resolves.toEqual({ kind: "Offline" });
    expect(fetch).not.toHaveBeenCalled();
    online = true;
    await expect(client.retry()).resolves.toMatchObject({ kind: "Established" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    { ...established, schemaVersion: 1 },
    { ...established, storeDisplayName: " <script>" },
    { ...established, availableServiceModes: ["DineIn", "DineIn"] },
    { ...established, operatingState: "Closed", availableServiceModes: ["DineIn"] },
    { ...established, unexpected: true },
  ])("fails a malformed success closed", async (body) => {
    const client = createCustomerEntryClient({
      fetch: async () => response(201, body),
      hash: "#qr=aaa.bbb.ccc",
      pathname: "/",
      search: "",
      replaceState: vi.fn(),
      online: () => true,
    });
    await expect(client.start()).resolves.toEqual({ kind: "CommandFailed" });
  });

  it("rejects a query-bearing entry URL and removes the query and fragment", () => {
    const replaceState = vi.fn();
    expect(
      consumeCustomerQrFragment({
        hash: "#qr=aaa.bbb.ccc",
        pathname: "/",
        search: "?qr=aaa.bbb.ccc",
        replaceState,
      }),
    ).toBeNull();
    expect(replaceState).toHaveBeenCalledWith(null, "", "/");
  });
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
function client(fetch: typeof globalThis.fetch, online = () => true) {
  return createCustomerEntryClient({
    fetch,
    online,
    hash: "#qr=aaa.bbb.ccc",
    pathname: "/",
    search: "",
    replaceState: vi.fn(),
  });
}
const headers = { "content-type": "application/json", "cache-control": "no-store" };
const flush = async () => {
  for (let i = 0; i < 12; i++) await Promise.resolve();
};
it("WP-2423: a scan answered 503 is tried again, and the guest gets in with no action", async () => {
  const fetcher = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(
      response(503, {
        schemaVersion: 1,
        code: "entry_service_unavailable",
        messageKey: "customer.entry.service_unavailable",
        recovery: { action: "RetryOrAskStaff", storeSelection: "Hidden" },
      }),
    )
    .mockResolvedValueOnce(response(201, established));
  await expect(client(fetcher).start()).resolves.toMatchObject({ kind: "Established" });
  expect(fetcher).toHaveBeenCalledTimes(2);
});
it("WP-2423 (rush-logging-and-entry): while the store answers busy the page is told so, and Try again asks at once", async () => {
  // v15 2026-11-13: a new phone opening the pickup link in a rush waited about 8 s through four
  // busy answers and their waits, told only that the location was being checked.
  vi.useFakeTimers();
  const busy = {
    schemaVersion: 1,
    code: "entry_service_unavailable",
    messageKey: "customer.entry.service_unavailable",
    recovery: { action: "RetryOrAskStaff", storeSelection: "Hidden" },
  };
  const fetcher = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(response(503, busy))
    .mockResolvedValueOnce(response(503, busy))
    .mockResolvedValueOnce(response(503, busy))
    .mockResolvedValueOnce(response(201, established));
  const entry = client(fetcher);
  const said: boolean[] = [];
  const stop = entry.onBusy?.((value) => said.push(value));
  const answer = entry.start();
  await vi.advanceTimersByTimeAsync(0);
  expect(said).toEqual([true]);
  // The first waits pass by themselves; the third (3 s) is cut short by Try again.
  await vi.advanceTimersByTimeAsync(400 + 1200);
  expect(fetcher).toHaveBeenCalledTimes(3);
  const again = entry.retry();
  await vi.advanceTimersByTimeAsync(0);
  expect(fetcher).toHaveBeenCalledTimes(4);
  await expect(answer).resolves.toMatchObject({ kind: "Established" });
  // Try again joined the same scan: one visit, never two.
  expect(await again).toBe(await answer);
  expect(said).toEqual([true, false]);
  stop?.();
});
afterEach(() => {
  vi.useRealTimers();
  setCustomerCsrfCredential(null);
  setPaymentOperationReference(null);
});

describe("entry response ownership and bounded delivery", () => {
  it("never lets an older client's response overwrite a newer established credential", async () => {
    const older = deferred<Response>();
    const first = client(() => older.promise).start();
    const newer = "B".repeat(43);
    await expect(
      client(async () => response(201, { ...established, csrfToken: newer })).start(),
    ).resolves.toMatchObject({ kind: "Established" });
    older.resolve(response(201, established));
    await expect(first).resolves.toEqual({ kind: "CommandFailed" });
    expect(getCustomerCsrfCredential()).toBe(newer);
  });
  it.each([null, "A".repeat(43)])(
    "rejects same-value generation replacement before headers: %s",
    async (value) => {
      const pending = deferred<Response>();
      const first = client(() => pending.promise).start();
      setCustomerCsrfCredential(value);
      setCustomerCsrfCredential(null);
      pending.resolve(response(201, established));
      await expect(first).resolves.toEqual({ kind: "CommandFailed" });
      expect(getCustomerCsrfCredential()).toBeNull();
    },
  );
  it("checks generation again after a pending body read", async () => {
    let stream!: ReadableStreamDefaultController<Uint8Array>;
    const cancel = vi.fn();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        stream = controller;
      },
      cancel,
    });
    const pending = client(async () => new Response(body, { status: 201, headers })).start();
    await flush();
    setCustomerCsrfCredential("B".repeat(43));
    stream.enqueue(new TextEncoder().encode(JSON.stringify(established)));
    await expect(pending).resolves.toEqual({ kind: "CommandFailed" });
    expect(getCustomerCsrfCredential()).toBe("B".repeat(43));
    expect(cancel).toHaveBeenCalledTimes(1);
  });
  it("failure leaves a newer credential and payment operation untouched", async () => {
    const responsePending = deferred<Response>();
    const pending = client(() => responsePending.promise).start();
    setCustomerCsrfCredential("B".repeat(43));
    setPaymentOperationReference("current-operation");
    responsePending.reject(new Error("private diagnostic"));
    await expect(pending).resolves.toEqual({ kind: "CommandFailed" });
    expect(getCustomerCsrfCredential()).toBe("B".repeat(43));
    expect(getPaymentOperationReference()).toBe("current-operation");
  });
  it("shares a pending request across start/retry and permits a later explicit retry", async () => {
    const delivery = deferred<Response>();
    const fetch = vi.fn(() => delivery.promise);
    const entry = client(fetch);
    const first = entry.start();
    expect(entry.retry()).toBe(first);
    expect(entry.start()).toBe(first);
    expect(fetch).toHaveBeenCalledTimes(1);
    delivery.resolve(response(201, established));
    await first;
    fetch.mockImplementation(async () => response(201, established));
    await entry.retry();
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it("ignores an offline response without publishing a credential", async () => {
    let online = true;
    const delivery = deferred<Response>();
    const pending = client(
      () => delivery.promise,
      () => online,
    ).start();
    online = false;
    delivery.resolve(response(201, established));
    await expect(pending).resolves.toEqual({ kind: "Offline" });
    expect(getCustomerCsrfCredential()).toBeNull();
  });
  it("treats a throwing online boundary as offline with no request", async () => {
    const fetch = vi.fn();
    await expect(
      client(fetch, () => {
        throw new Error("private");
      }).start(),
    ).resolves.toEqual({ kind: "Offline" });
    expect(fetch).not.toHaveBeenCalled();
  });
  it("times out even when fetch ignores abort and cancels a late response", async () => {
    vi.useFakeTimers();
    const delivery = deferred<Response>();
    let signal: AbortSignal | null | undefined;
    const pending = client((_url, init) => {
      signal = init?.signal;
      return delivery.promise;
    }).start();
    await vi.advanceTimersByTimeAsync(15_000);
    await expect(pending).resolves.toEqual({ kind: "CommandFailed" });
    expect(signal?.aborted).toBe(true);
    const cancel = vi.fn();
    delivery.resolve(new Response(new ReadableStream({ cancel }), { status: 201, headers }));
    await flush();
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(getCustomerCsrfCredential()).toBeNull();
  });
  it("keeps the deadline through body reads and cancels stalled streams", async () => {
    vi.useFakeTimers();
    const cancel = vi.fn();
    const pending = client(
      async () => new Response(new ReadableStream({ cancel }), { status: 201, headers }),
    ).start();
    await flush();
    await vi.advanceTimersByTimeAsync(15_000);
    await expect(pending).resolves.toEqual({ kind: "CommandFailed" });
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(getCustomerCsrfCredential()).toBeNull();
  });
  it("counts actual UTF-8 bytes and cancels oversize bodies", async () => {
    const cancel = vi.fn();
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("界".repeat(6000)));
      },
      cancel,
    });
    await expect(
      client(
        async () =>
          new Response(body, { status: 201, headers: { ...headers, "content-length": "1" } }),
      ).start(),
    ).resolves.toEqual({ kind: "CommandFailed" });
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(getCustomerCsrfCredential()).toBeNull();
  });
  it("accepts permitted Unicode public labels within the bounded response", async () => {
    await expect(
      client(async () =>
        response(201, {
          ...established,
          brandDisplayName: "界".repeat(120),
          storeDisplayName: "店".repeat(120),
        }),
      ).start(),
    ).resolves.toMatchObject({ kind: "Established" });
  });
  it.each(["cache", "type", "redirect", "empty"] as const)(
    "rejects the %s envelope",
    async (kind) => {
      const cancel = vi.fn();
      const delivery = new Response(kind === "empty" ? null : new ReadableStream({ cancel }), {
        status: 201,
        headers: {
          "content-type": kind === "type" ? "text/html" : "application/json",
          "cache-control": kind === "cache" ? "public" : "no-store",
        },
      });
      if (kind === "redirect") Object.defineProperty(delivery, "redirected", { value: true });
      await expect(client(async () => delivery).start()).resolves.toEqual({
        kind: "CommandFailed",
      });
      expect(cancel).toHaveBeenCalledTimes(kind === "empty" ? 0 : 1);
    },
  );
  it.each([new Uint8Array([0xff]), new TextEncoder().encode("{")])(
    "rejects invalid UTF-8 or JSON without credential publication",
    async (bytes) => {
      await expect(
        client(async () => new Response(bytes, { status: 201, headers })).start(),
      ).resolves.toEqual({ kind: "CommandFailed" });
      expect(getCustomerCsrfCredential()).toBeNull();
    },
  );
  it.each([
    [400, "entry_request_invalid", "customer.entry.request_invalid", "Rescan", "RequestInvalid"],
    [
      422,
      "entry_unavailable",
      "customer.entry.unavailable",
      "RescanOrAskStaff",
      "EntryUnavailable",
    ],
    [
      503,
      "entry_service_unavailable",
      "customer.entry.service_unavailable",
      "RetryOrAskStaff",
      "ServiceUnavailable",
    ],
  ] as const)(
    "requires exact HTTP status for the %s failure contract",
    async (status, code, messageKey, action, kind) => {
      const error = {
        schemaVersion: 1,
        code,
        messageKey,
        recovery: { action, storeSelection: "Hidden" },
      };
      // A 503 is asked again for about half a minute before the guest is told.
      vi.useFakeTimers();
      const fetcher = vi.fn(async () => response(status, error));
      const answer = client(fetcher).start();
      await vi.runAllTimersAsync();
      await expect(answer).resolves.toEqual({ kind });
      expect(fetcher).toHaveBeenCalledTimes(status === 503 ? 13 : 1);
      vi.useRealTimers();
      await expect(client(async () => response(200, error)).start()).resolves.toEqual({
        kind: "ServiceUnavailable",
      });
      expect(getCustomerCsrfCredential()).toBeNull();
    },
  );
});

describe("entry rate limiting", () => {
  const body = {
    schemaVersion: 1,
    code: "entry_rate_limited",
    messageKey: "customer.entry.rate_limited",
    recovery: { action: "RetryOrAskStaff", storeSelection: "Hidden" },
  };
  function limited(header: string | null) {
    const result = response(429, body);
    if (header !== null) result.headers.set("retry-after", header);
    return result;
  }
  it("blocks early manual retries in memory and requires explicit retry after expiry", async () => {
    let clock = 1000;
    vi.spyOn(performance, "now").mockImplementation(() => clock);
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(limited("5"))
      .mockResolvedValueOnce(response(201, established));
    const client = createCustomerEntryClient({
      hash: "#qr=aaa.bbb.ccc",
      pathname: "/",
      search: "",
      replaceState: vi.fn(),
      online: () => true,
      fetch,
    });
    expect(await client.start()).toEqual({ kind: "RateLimited", retryAfterSeconds: 5 });
    clock = 4000;
    expect(await client.retry()).toEqual({ kind: "RateLimited", retryAfterSeconds: 2 });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(getCustomerCsrfCredential()).toBeNull();
    clock = 6000;
    expect(await client.start()).toEqual({ kind: "RateLimited", retryAfterSeconds: 0 });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect((await client.retry()).kind).toBe("Established");
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it.each([null, "0", "-1", "1.5", "86401", "Wed, 21 Oct 2026 07:28:00 GMT"])(
    "rejects unbounded or unsupported retry timing %s",
    async (header) => {
      const client = createCustomerEntryClient({
        hash: "#qr=aaa.bbb.ccc",
        pathname: "/",
        search: "",
        replaceState: vi.fn(),
        online: () => true,
        fetch: vi.fn(async () => limited(header)),
      });
      expect(await client.start()).toEqual({ kind: "ServiceUnavailable" });
    },
  );
});

it("accepts a validated in-memory entry token without putting it into history", async () => {
  const fetcher = vi.fn(async () => response(201, established));
  const replaceState = vi.fn();
  const client = createCustomerEntryClient(
    {
      fetch: fetcher,
      hash: "#internal-dining=table-2",
      pathname: "/",
      search: "",
      replaceState,
      online: () => true,
    },
    "synthetic.qr.token",
  );
  expect((await client.start()).kind).toBe("Established");
  expect(replaceState).toHaveBeenCalledExactlyOnceWith(null, "", "/");
  expect(fetcher).toHaveBeenCalledWith(
    "/bff/customer/entry",
    expect.objectContaining({ body: JSON.stringify({ qrToken: "synthetic.qr.token" }) }),
  );
});
it.each(["", "invalid", "a.b.c".repeat(500)])(
  "invalid in-memory token never sends an entry request",
  async (token) => {
    const fetcher = vi.fn<typeof fetch>();
    const client = createCustomerEntryClient(
      {
        fetch: fetcher,
        hash: "",
        pathname: "/",
        search: "",
        replaceState: vi.fn(),
        online: () => true,
      },
      token,
    );
    expect((await client.start()).kind).toBe("Missing");
    expect(fetcher).not.toHaveBeenCalled();
  },
);

// M02 (v15 07b7a1b7): with no code in the address, the page replays this browser's waiting scan.
describe("M02 replay of a waiting scan", () => {
  const boundary = (fetch: typeof globalThis.fetch) => ({
    fetch,
    hash: "",
    pathname: "/",
    search: "",
    replaceState: () => undefined,
    online: () => true,
  });
  it("sends {resume:true} (with the guest's answer) and keeps the restored visit until replaced", async () => {
    setCustomerCsrfCredential("R".repeat(43));
    setPaymentOperationReference("018f7900-0000-7000-8000-000000000001");
    const bodies: unknown[] = [];
    const fetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      bodies.push(JSON.parse(String(init?.body)));
      return bodies.length === 1
        ? response(404, {
            schemaVersion: 1,
            code: "entry_scan_missing",
            messageKey: "customer.entry.scan_missing",
            recovery: { action: "Rescan", storeSelection: "Hidden" },
          })
        : response(201, established);
    });
    const client = createCustomerEntryClient(boundary(fetch), undefined, { resume: true });
    expect(client.hasEntry).toBe(true);
    expect(await client.start()).toEqual({ kind: "Missing" });
    // Nothing was waiting: the restored visit's credential is untouched.
    expect(getCustomerCsrfCredential()).toBe("R".repeat(43));
    expect(getPaymentOperationReference()).toBe("018f7900-0000-7000-8000-000000000001");
    expect((await client.enter?.("Join"))?.kind).toBe("Established");
    expect(bodies).toEqual([{ resume: true }, { resume: true, intent: "Join" }]);
    expect(getCustomerCsrfCredential()).toBe("A".repeat(43));
    expect(getPaymentOperationReference()).toBeNull();
    setCustomerCsrfCredential(null);
  });
  it("reads 'no merchant owns this' as asked to scan, and without resume a missing code sends nothing", async () => {
    const fetch = vi.fn(async () =>
      response(404, { code: "CUSTOMER_STORE_NOT_FOUND" }),
    ) as unknown as typeof globalThis.fetch;
    expect(
      await createCustomerEntryClient(boundary(fetch), undefined, { resume: true }).start(),
    ).toEqual({ kind: "Missing" });
    const silent = vi.fn();
    const plain = createCustomerEntryClient(boundary(silent as never));
    expect(plain.hasEntry).toBe(false);
    expect(await plain.start()).toEqual({ kind: "Missing" });
    expect(silent).not.toHaveBeenCalled();
  });
  it("a fresh scan that reaches no Store, or a Store not served now, is an outage to retry, never 'scan the code'", async () => {
    const fresh = (fetch: typeof globalThis.fetch) =>
      createCustomerEntryClient(boundary(fetch), "aaa.bbb.ccc").start();
    const bodies: unknown[] = [];
    const notFound = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      bodies.push(JSON.parse(String(init?.body)));
      return response(404, { code: "CUSTOMER_STORE_NOT_FOUND" });
    });
    expect(await fresh(notFound as unknown as typeof globalThis.fetch)).toEqual({
      kind: "CommandFailed",
    });
    expect(bodies).toEqual([{ qrToken: "aaa.bbb.ccc" }]);
    vi.useFakeTimers();
    try {
      const down = vi.fn(async () => response(503, { code: "CUSTOMER_STORE_UNAVAILABLE" }));
      const answer = fresh(down as unknown as typeof globalThis.fetch);
      await vi.runAllTimersAsync();
      expect((await answer).kind).toBe("CommandFailed");
      // Asked again for about half a minute before the guest is told.
      expect(down).toHaveBeenCalledTimes(13);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("M104/M105: the entry answers that this phone's visit goes on", () => {
  const pickup = {
    ...established,
    publicTableReference: null,
    channel: "Pickup",
    availableServiceModes: ["Pickup"],
  };
  it("takes a 200 resumed pickup visit, even while the Store takes no new guests", async () => {
    for (const body of [
      { ...pickup, resumed: true },
      { ...pickup, resumed: true, operatingState: "Closed", availableServiceModes: [] },
    ]) {
      const answer = await client(async () => response(200, body)).start();
      expect(answer).toMatchObject({ kind: "Established", context: { resumed: true } });
    }
  });
  it("M105 B.3: reads back the kept visit's order and checkout, so this Store's code shows it", async () => {
    const order = {
      orderReference: "0190aa21-0000-7000-8000-0000000000c1",
      orderNumber: "13",
      orderType: "Pickup",
    };
    const urls: string[] = [];
    const fetch = vi.fn(async (input: RequestInfo | URL) => {
      urls.push(String(input));
      return String(input) === "/api/v1/customer/session/csrf"
        ? response(200, {
            schemaVersion: 1,
            csrfToken: "K".repeat(43),
            menuContext: {
              publicStoreReference: pickup.publicStoreReference,
              channel: "Pickup",
              locale: "en-CA",
              brandDisplayName: pickup.brandDisplayName,
              storeDisplayName: pickup.storeDisplayName,
            },
            currentOrder: order,
            checkoutSessionReference: "0190aa21-0000-7000-8000-0000000000e1",
          })
        : response(200, { ...pickup, resumed: true });
    });
    try {
      const answer = await client(fetch as unknown as typeof globalThis.fetch).start();
      expect(answer).toMatchObject({
        kind: "Established",
        context: { resumed: true },
        currentOrder: order,
      });
      expect(urls).toEqual(["/bff/customer/entry", "/api/v1/customer/session/csrf"]);
      expect(getCustomerCsrfCredential()).toBe("K".repeat(43));
    } finally {
      setCustomerCsrfCredential(null);
    }
  });
  it("a kept visit whose order can't be read back still goes on, with no order shown", async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL) =>
      String(input) === "/api/v1/customer/session/csrf"
        ? response(503, { code: "CUSTOMER_SESSION_UNAVAILABLE" })
        : response(200, { ...pickup, resumed: true }),
    );
    try {
      const answer = await client(fetch as unknown as typeof globalThis.fetch).start();
      expect(answer.kind).toBe("Established");
      expect(answer).not.toHaveProperty("currentOrder");
      expect(getCustomerCsrfCredential()).toBe(pickup.csrfToken);
    } finally {
      setCustomerCsrfCredential(null);
    }
  });
  it("refuses a resumed answer with the wrong status or at a table, and reads a previous visit", async () => {
    expect(
      (await client(async () => response(201, { ...pickup, resumed: true })).start()).kind,
    ).not.toBe("Established");
    expect(
      (await client(async () => response(200, { ...established, resumed: true })).start()).kind,
    ).not.toBe("Established");
    expect(
      await client(async () =>
        response(201, { ...pickup, previousVisit: "EndedReceiptsKept" }),
      ).start(),
    ).toMatchObject({ kind: "Established", context: { previousVisit: "EndedReceiptsKept" } });
  });
});

describe("WP-2423 shared-table-checkout (b): a re-scan on a phone already at the table", () => {
  const already = Object.freeze({
    schemaVersion: 2,
    status: "AlreadyAtTable",
    brandDisplayName: "BOP Test Kitchen",
    storeDisplayName: "Harbour Test Store",
    publicStoreReference: "018f2a1b-7c3d-7a4e-8b5c-1234567890ab",
    publicTableReference: "018f2a1b-7c3d-7a4e-9b5c-1234567890ab",
    channel: "DineIn",
    locale: "en-CA",
  });
  afterEach(() => setCustomerCsrfCredential(null));

  it("keeps the visit it is in: the CSRF comes back from the session, no join is offered", async () => {
    const urls: string[] = [];
    const fetch = vi.fn(async (input: RequestInfo | URL) => {
      urls.push(String(input));
      if (String(input) === "/api/v1/customer/session/csrf")
        return response(200, { schemaVersion: 1, csrfToken: "B".repeat(43) });
      return response(200, already);
    });
    const client = createCustomerEntryClient({
      fetch,
      hash: "#qr=aaa.bbb.ccc",
      pathname: "/",
      search: "",
      replaceState: () => undefined,
      online: () => true,
    });
    const state = await client.start();
    expect(state).toEqual({
      kind: "Resumed",
      context: {
        publicStoreReference: already.publicStoreReference,
        channel: "DineIn",
        locale: "en-CA",
        brandDisplayName: already.brandDisplayName,
        storeDisplayName: already.storeDisplayName,
        publicTableReference: already.publicTableReference,
        joined: true,
        alreadyAtTable: true,
      },
    });
    // This page had no continuity token yet: it asks for one for its seat (lost-cookie re-scan).
    await Promise.resolve();
    expect(urls).toEqual([
      "/bff/customer/entry",
      "/api/v1/customer/session/csrf",
      "/api/v1/dine-in/continuity",
    ]);
    expect(getCustomerCsrfCredential()).toBe("B".repeat(43));
  });

  it("WP-2423 shared-table-checkout (b): a phone that lost its cookie sends its token and keeps the new one", async () => {
    const stored = new Map<string, string>([["bop.customer.table-continuity", "T".repeat(43)]]);
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => stored.get(key) ?? null,
        setItem: (key: string, value: string) => void stored.set(key, value),
      },
    });
    const bodies: unknown[] = [];
    const urls: string[] = [];
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      urls.push(String(input));
      if (String(input) === "/api/v1/customer/session/csrf")
        return response(200, { schemaVersion: 1, csrfToken: "B".repeat(43) });
      bodies.push(JSON.parse(String(init?.body)));
      return response(200, { ...already, continuityToken: "U".repeat(43) });
    });
    try {
      const client = createCustomerEntryClient({
        fetch,
        hash: "#qr=aaa.bbb.ccc",
        pathname: "/",
        search: "",
        replaceState: () => undefined,
        online: () => true,
      });
      expect((await client.start()).kind).toBe("Resumed");
      expect(bodies).toEqual([{ qrToken: "aaa.bbb.ccc", continuity: "T".repeat(43) }]);
      expect(stored.get("bop.customer.table-continuity")).toBe("U".repeat(43));
      // It already holds a token: nothing more is asked.
      expect(urls).not.toContain("/api/v1/dine-in/continuity");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("if the visit's CSRF can't be read back, says the step failed (a retry asks again)", async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL) =>
      String(input) === "/api/v1/customer/session/csrf"
        ? new Response(null, { status: 204, headers: { "cache-control": "no-store" } })
        : response(200, already),
    );
    const client = createCustomerEntryClient({
      fetch,
      hash: "#qr=aaa.bbb.ccc",
      pathname: "/",
      search: "",
      replaceState: () => undefined,
      online: () => true,
    });
    expect((await client.start()).kind).toBe("CommandFailed");
  });
});

// WP-2423 (guest-waits-and-refund-lock): the cheap "is the table open now?" check.
describe("waiting for a table to open", () => {
  const client = (fetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>) =>
    createCustomerEntryClient({
      fetch,
      hash: "#qr=aaa.bbb.ccc",
      pathname: "/",
      search: "",
      replaceState: () => undefined,
      online: () => true,
    });
  it("asks with the scanned code, starts nothing, and reads Waiting, Changed and busy answers", async () => {
    setCustomerCsrfCredential("K".repeat(43));
    const answers = [
      response(200, { schemaVersion: 1, status: "Waiting" }),
      response(200, { schemaVersion: 1, status: "Changed" }),
      new Response(JSON.stringify({ code: "entry_rate_limited" }), {
        status: 429,
        headers: { "content-type": "application/json", "retry-after": "40" },
      }),
      new Response(JSON.stringify({ code: "entry_service_unavailable" }), {
        status: 503,
        headers: { "content-type": "application/json", "retry-after": "30" },
      }),
      response(410, { code: "entry_qr_retired" }),
    ];
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("/bff/customer/entry/table-wait");
      expect(init).toMatchObject({ method: "POST", credentials: "same-origin", cache: "no-store" });
      expect(JSON.parse(String(init?.body))).toEqual({ qrToken: "aaa.bbb.ccc" });
      return answers.shift() as Response;
    });
    const entry = client(fetch);
    expect(await entry.waitForTable?.()).toEqual({ kind: "Waiting" });
    expect(await entry.waitForTable?.()).toEqual({ kind: "Changed" });
    // Review (batch 32): the waiting checks' own budget spent is not an outage: the page enters.
    expect(await entry.waitForTable?.()).toEqual({ kind: "Limited", retryAfterSeconds: 40 });
    expect(await entry.waitForTable?.()).toEqual({ kind: "Busy", retryAfterSeconds: 30 });
    // Batch 33: a retired code is a refusal (the link doesn't work), never "changed".
    expect(await entry.waitForTable?.()).toEqual({ kind: "Refused" });
    // The check never touches this page's visit.
    expect(getCustomerCsrfCredential()).toBe("K".repeat(43));
    setCustomerCsrfCredential(null);
  });
  // Batch 33 (v15 b32 live): the installation's 404 CUSTOMER_STORE_NOT_FOUND was read as "changed"
  // and every waiting phone entered every 3 s, on the Store's entry budget.
  it("only an explicit Changed is 'changed': refusals are refused, anything else is busy", async () => {
    const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
      new Response(typeof body === "string" ? body : JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json", ...headers },
      });
    const answers: [Response, unknown][] = [
      [json(404, { code: "CUSTOMER_STORE_NOT_FOUND" }), { kind: "Refused" }],
      [json(404, { schemaVersion: 1, code: "entry_scan_missing" }), { kind: "Refused" }],
      [json(422, { schemaVersion: 1, code: "entry_unavailable" }), { kind: "Refused" }],
      [json(400, { schemaVersion: 1, code: "entry_request_invalid" }), { kind: "Refused" }],
      [json(502, { code: "INTERNAL_API_UNAVAILABLE" }), { kind: "Busy" }],
      [
        json(503, { code: "CUSTOMER_STORE_UNAVAILABLE" }, { "retry-after": "5" }),
        { kind: "Busy", retryAfterSeconds: 5 },
      ],
      [json(409, { code: "something_new" }), { kind: "Busy" }],
      [json(200, "not json"), { kind: "Busy" }],
      [json(200, { schemaVersion: 1, status: "Open" }), { kind: "Busy" }],
      [json(200, { schemaVersion: 1, status: "Changed" }), { kind: "Changed" }],
    ];
    const queue = answers.map(([answer]) => answer);
    const entry = client(vi.fn(async () => queue.shift() as Response));
    for (const [, expected] of answers) expect(await entry.waitForTable?.()).toEqual(expected);
  });
  it("a lost connection is busy, never 'open'", async () => {
    const entry = client(
      vi.fn(async () => {
        throw new TypeError("network");
      }),
    );
    expect(await entry.waitForTable?.()).toEqual({ kind: "Busy" });
  });
});
