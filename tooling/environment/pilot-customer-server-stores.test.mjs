import { Buffer } from "node:buffer";
import console from "node:console";
import { createServer } from "node:http";
import { request } from "node:https";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { startInternalCustomerServer } from "./pilot-customer-server.mjs";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const ref = (n) => "0190aa21-0000-7000-8000-" + String(n).padStart(12, "0");
/** A Store of its own merchant (Tenant `n`), its public reference `50 + n`. */
const merchantResources = (n, close = vi.fn(async () => undefined)) => ({
  scope: { storeReference: ref(10 + n), brandReference: ref(20 + n) },
  publicProfile: {
    binding: { tenantReference: ref(30 + n), publicStoreReference: ref(50 + n) },
  },
  transactions: {},
  credentials: { sessions: { hashCredential: () => "selector-" + n } },
  close,
});
const stack = {
  createInternalSimulatedProvider: async () => ({ close: vi.fn() }),
  createInternalCustomerEntry: async () => ({ dining: {} }),
  createInternalTestItems: async () => ({ catalogCartItems: [] }),
  createInternalCheckout: () => ({ preparation: {}, accessOptions: {} }),
  createInternalOrder: async () => ({}),
  createInternalDiningCheckout: () => ({ preparation: {} }),
  createInternalChannelPayment: async () => ({}),
  createInternalPaymentTerminal: () => ({}),
};
const staffComposition = (seen) => async (resources) => {
  seen.push(resources);
  return {
    staffSignInMode: "cognito",
    bff: { exactOrigin: "https://order.store-pilot.ca", acceptedHost: "order.store-pilot.ca" },
    persistence: {
      identity: { hasher: {} },
      now: () => new Date(),
      currentActor: async () => null,
      validateAssociation: async () => false,
      transactions: { run: async () => null },
    },
  };
};
/** A Store's customer API stand-in: answers which Store it is. */
async function storeApi(name) {
  const server = createServer((req, res) =>
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ name })),
  );
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return server;
}
const otherStore = (n, port, close) => ({
  storeReference: ref(10 + n),
  apiPort: port,
  customer: stack,
  loadPickupQr: async () => ({
    publicStoreReference: ref(50 + n),
    qr: { token: () => "pickup-token-" + n },
  }),
  createInternalTestResources: async () => merchantResources(n, close),
  createInternalMerchant: staffComposition([]),
});
const code = (n) =>
  "x." +
  Buffer.from(JSON.stringify({ publicStoreReference: ref(50 + n) })).toString("base64url") +
  ".y";

/** One HTTPS request to the installation's entry, as the guest's or staff member's browser. */
const callServer = (server, certificates, path, { method = "GET", body, cookie } = {}) =>
  new Promise((resolve, reject) => {
    const text = body === undefined ? undefined : JSON.stringify(body);
    const sent = request(
      {
        host: "127.0.0.1",
        port: server.address().port,
        path,
        method,
        servername: "order.store-pilot.ca",
        ca: [certificates.root],
        headers: {
          host: "order.store-pilot.ca",
          origin: "https://order.store-pilot.ca",
          "sec-fetch-site": "same-origin",
          ...(cookie === undefined ? {} : { cookie }),
          ...(text === undefined
            ? {}
            : {
                "content-type": "application/json",
                "content-length": Buffer.byteLength(text),
              }),
        },
      },
      (response) => {
        let answer = "";
        response.on("data", (chunk) => (answer += String(chunk)));
        response.on("end", () => {
          let parsed;
          try {
            parsed = JSON.parse(answer || "null");
          } catch {
            parsed = answer;
          }
          resolve({ status: response.statusCode, body: parsed });
        });
      },
    );
    sent.on("error", reject);
    sent.end(text);
  });

test("batch 79: a Store opened while running is served at once; a retired one is refused, never retried", async () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("BOP_PILOT_ENVIRONMENT", "Pilot");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const directory = await mkdtemp(join(tmpdir(), "bop-https-reload-"));
  const { createTestCertificates } = await import("./pilot-test-certificates.mjs");
  const certificates = await createTestCertificates(directory, {
    hostname: "order.store-pilot.ca",
  });
  const apis = {
    one: await storeApi("one"),
    two: await storeApi("two"),
    three: await storeApi("three"),
  };
  const twoClosed = vi.fn(async () => undefined);
  const ownComposition = [];
  let control = null,
    server;
  try {
    server = await startInternalCustomerServer({
      ...stack,
      publicOrigin: "https://order.store-pilot.ca",
      listenPort: 0,
      apiPort: apis.one.address().port,
      keyFile: certificates.keyFile,
      certificateFile: certificates.certificateFile,
      loadProfile: async () => ({
        environment: "Pilot",
        binding: { publicStoreReference: ref(51) },
      }),
      loadInternalPickupQr: async () => ({ token: () => "pickup-token-1" }),
      diningEntries: [],
      createInternalTestResources: async () => merchantResources(1),
      createInternalMerchant: staffComposition(ownComposition),
      additionalStores: [otherStore(2, apis.two.address().port, twoClosed)],
      configuredAdditionalStores: 1,
      retiredStoreDrainMs: 0,
      onStoresControl: (value) => {
        control = value;
      },
    });
    if (!server.listening) await new Promise((resolve) => server.once("listening", resolve));
    const call = (path, options) => callServer(server, certificates, path, options);
    const menu = (n) => call("/api/v1/public/stores/" + ref(50 + n) + "/menu");
    const scan = (n) => call("/bff/customer/entry", { method: "POST", body: { qrToken: code(n) } });
    expect((await menu(2)).body).toEqual({ name: "two" });
    // Store 3 (a new merchant) is not in stores.json yet: its guests reach no other merchant.
    expect((await menu(3)).status).toBe(404);
    expect(control.served()).toEqual([ref(12)]);

    // Opened in stores.json: served at once, by its own API, without a restart.
    await control.configure({ configuredStores: 2 });
    expect(await control.openStore(otherStore(3, apis.three.address().port))).toBe(true);
    expect(await control.openStore(otherStore(3, apis.three.address().port))).toBe(false);
    expect((await menu(3)).body).toEqual({ name: "three" });
    expect((await scan(3)).body).toEqual({ name: "three" });
    expect((await call("/bff/customer/pickup-entry?store=" + ref(53))).body).toEqual({
      schemaVersion: 1,
      qrToken: "pickup-token-3",
    });
    // The other Stores carry on, each to its own API.
    expect((await menu(1)).body).toEqual({ name: "one" });
    expect((await scan(2)).body).toEqual({ name: "two" });
    // The installation's own staff side now offers it, read when used.
    expect(
      ownComposition[0]
        .servedStores()
        .map((store) => store.storeReference)
        .sort(),
    ).toEqual([ref(12), ref(13)]);

    // Store 2 retired: its codes are refused as a Store not served here (no "try again"), its
    // pickup link is unknown, and its resources close once its requests have drained.
    expect(await control.retireStore(ref(12))).toBe(true);
    await control.configure({ configuredStores: 1, retiredPublicStores: [ref(52)] });
    const retiredScan = await scan(2);
    expect(retiredScan.status).toBe(404);
    expect(retiredScan.body).toEqual({ code: "CUSTOMER_STORE_NOT_FOUND" });
    expect((await menu(2)).status).toBe(404);
    expect((await call("/bff/customer/pickup-entry?store=" + ref(52))).status).toBe(404);
    await vi.waitFor(() => expect(twoClosed).toHaveBeenCalledOnce());
    expect(ownComposition[0].servedStores().map((store) => store.storeReference)).toEqual([
      ref(13),
    ]);
    // A code of any other Store not served now (not retired) is still a retryable outage.
    expect((await scan(4)).body).toEqual({ code: "CUSTOMER_STORE_UNAVAILABLE" });
    expect((await scan(3)).body).toEqual({ name: "three" });
    expect((await menu(1)).body).toEqual({ name: "one" });
  } finally {
    await new Promise((resolve) => (server ? server.close(resolve) : resolve()));
    for (const api of Object.values(apis)) api.close();
  }
});

test("batch 81: with every other Store gone, another merchant's staff Session reaches no data here", async () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("BOP_PILOT_ENVIRONMENT", "Pilot");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const directory = await mkdtemp(join(tmpdir(), "bop-https-retired-staff-"));
  const { createTestCertificates } = await import("./pilot-test-certificates.mjs");
  const certificates = await createTestCertificates(directory, {
    hostname: "order.store-pilot.ca",
  });
  const apis = { one: await storeApi("one"), two: await storeApi("two") };
  // The Store the server has bound to the staff member's Session (null: signed out).
  let sessionStore = null;
  // What this Store's own staff routes were asked: each read of this Store's staff data.
  const primaryReads = [];
  const primaryComposition = async () => {
    const composition = await staffComposition([])();
    return {
      ...composition,
      bff: {
        ...composition.bff,
        service: {
          bootstrap: async (credential) => {
            primaryReads.push(credential);
            throw Error("TEST_STAFF_BOOTSTRAP_REFUSED");
          },
        },
      },
      persistence: {
        ...composition.persistence,
        transactions: { run: async () => sessionStore },
      },
    };
  };
  let control = null,
    server;
  try {
    server = await startInternalCustomerServer({
      ...stack,
      publicOrigin: "https://order.store-pilot.ca",
      listenPort: 0,
      apiPort: apis.one.address().port,
      keyFile: certificates.keyFile,
      certificateFile: certificates.certificateFile,
      loadProfile: async () => ({
        environment: "Pilot",
        binding: { publicStoreReference: ref(51) },
      }),
      loadInternalPickupQr: async () => ({ token: () => "pickup-token-1" }),
      diningEntries: [],
      createInternalTestResources: async () => merchantResources(1),
      createInternalMerchant: primaryComposition,
      additionalStores: [otherStore(2, apis.two.address().port)],
      configuredAdditionalStores: 1,
      retiredStoreDrainMs: 0,
      onStoresControl: (value) => {
        control = value;
      },
    });
    if (!server.listening) await new Promise((resolve) => server.once("listening", resolve));
    const call = (path, options) => callServer(server, certificates, path, options);
    const scan = (n) => call("/bff/customer/entry", { method: "POST", body: { qrToken: code(n) } });
    const staff = () =>
      call("/merchant/session", { cookie: "__Host-bop-merchant=staff-session-credential" });

    // Store 2 no longer fits the database role's connections: it leaves, not retired, so its
    // codes stay a retryable outage and never become "not served here".
    expect(await control.retireStore(ref(12), { retired: false })).toBe(true);
    expect((await scan(2)).body).toEqual({ code: "CUSTOMER_STORE_UNAVAILABLE" });

    // Store 2 retired: only this Store is served, and stores.json still lists the other one.
    await control.configure({
      configuredStores: 0,
      multiStore: true,
      retiredPublicStores: [ref(52)],
    });
    expect((await scan(2)).body).toEqual({ code: "CUSTOMER_STORE_NOT_FOUND" });
    // A staff member of the retired Store still holding a Session gets nothing of this Store:
    // this Store's staff routes are never asked.
    sessionStore = ref(12);
    const refused = await staff();
    expect(refused.status).toBe(403);
    expect(refused.body).toEqual({ code: "MERCHANT_STORE_NOT_SERVED" });
    expect(primaryReads).toEqual([]);
    // This Store's own staff (and a signed-out browser) still reach this Store's routes.
    sessionStore = ref(11);
    expect((await staff()).body).not.toEqual({ code: "MERCHANT_STORE_NOT_SERVED" });
    sessionStore = null;
    expect((await staff()).body).not.toEqual({ code: "MERCHANT_STORE_NOT_SERVED" });
    expect(primaryReads).toEqual(["staff-session-credential", "staff-session-credential"]);
  } finally {
    await new Promise((resolve) => (server ? server.close(resolve) : resolve()));
    for (const api of Object.values(apis)) api.close();
  }
});
