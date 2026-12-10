import console from "node:console";
import { expect, it, vi } from "vitest";
import {
  loadServedStoreDirectories,
  startConfiguredPilotHttps,
  parsePilotHttpsArguments,
} from "./pilot-https-entry.mjs";
import {
  composeMerchantDependencies,
  operationsAlertAudienceOf,
} from "./pilot-merchant-composition.mjs";
const scope = { tenantReference: "tenant", brandReference: "brand", storeReference: "store" };
const customerConfig = { scope, diningTableFiles: ["internal-test-dining-table.json"] };
const merchantConfig = {
  scope,
  roleMapping: { Manager: ["synthetic"], Owner: [], Finance: [] },
  workstation: { deviceReference: "device", pickupLocationReference: "location" },
};
const installation = {
  database: "synthetic",
  loadCustomerRuntime: async () => customerConfig,
  loadMerchantRuntime: async () => merchantConfig,
  loadCustomerData: async () => ({ label: "Synthetic table" }),
  loadProfile: async () => ({ profile: true }),
};
const setup = () => ({
  loadInstallation: async () => installation,
  composeCustomer: () => ({}),
  composeMerchant: () => vi.fn(),
  createQr: () => ({ loadInternalPickupQr: vi.fn(), loadInternalDiningQr: vi.fn() }),
});
it("preserves existing table selectors and protected TLS paths without opening resources eagerly", async () => {
  const resources = { publicProfile: { binding: scope } },
    createResources = vi.fn(async () => resources);
  const result = await startConfiguredPilotHttps("/synthetic", {
    ...setup(),
    createResources,
    startServer: async (options) => {
      expect(createResources).not.toHaveBeenCalled();
      expect(options.keyFile).toBe("/synthetic/customer-tls-key.pem");
      expect(options.certificateFile).toBe("/synthetic/customer-tls-cert.pem");
      // WP-2423 menu descriptions and photos: pilot storage adapter under the runtime directory.
      expect(options.productImageDirectory).toBe("/synthetic/media/product-images");
      expect(options.diningEntries[0].selector).toBe("table-1");
      expect(options.diningEntries[0].label).toBe("Synthetic table");
      expect(typeof options.createInternalMerchant).toBe("function");
      expect(await options.createInternalTestResources()).toBe(resources);
      return "server";
    },
  });
  expect(result).toBe("server");
});
it("rejects inconsistent merchant/customer scope before composing or starting", async () => {
  const composeCustomer = vi.fn(),
    startServer = vi.fn();
  await expect(
    startConfiguredPilotHttps("/synthetic", {
      ...setup(),
      loadInstallation: async () => ({
        ...installation,
        loadMerchantRuntime: async () => ({
          ...merchantConfig,
          scope: { ...scope, storeReference: "other" },
        }),
      }),
      composeCustomer,
      startServer,
    }),
  ).rejects.toThrow("PILOT_HTTPS_SCOPE_CHANGED");
  expect(composeCustomer).not.toHaveBeenCalled();
  expect(startServer).not.toHaveBeenCalled();
});
it("closes resources if binding changes during startup", async () => {
  const close = vi.fn(async () => undefined);
  await expect(
    startConfiguredPilotHttps("/synthetic", {
      ...setup(),
      createResources: async () => ({
        close,
        publicProfile: { binding: { ...scope, storeReference: "other" } },
      }),
      startServer: async (opts) => opts.createInternalTestResources(),
    }),
  ).rejects.toThrow("PILOT_HTTPS_SCOPE_CHANGED");
  expect(close).toHaveBeenCalledOnce();
});
it("preserves configured refund roles, provider and Pickup workstation without granting anything", () => {
  const provider = vi.fn(),
    send = vi.fn(),
    reconcile = vi.fn(),
    pickup = vi.fn();
  const dependencies = composeMerchantDependencies(
    "/synthetic",
    installation,
    merchantConfig,
    { providerAccountReference: "account" },
    {
      createInternalSimulatedProvider: provider,
      createInternalPickupProof: vi.fn(),
      paymentChannel: "InternalTestOnlineCardAutomatic",
    },
    {
      implementations: {
        createInternalCredentialLoaders: () => ({ createInternalMerchantCredentials: vi.fn() }),
        createInternalDiningCredentialLoaders: () => ({ createInternalDiningCredentials: vi.fn() }),
        createInternalRefundSend: send,
        createInternalRefundReconciliation: reconcile,
        createInternalMerchantPickup: pickup,
      },
    },
  );
  expect(dependencies.roleMapping).toBe(merchantConfig.roleMapping);
  expect(dependencies.exceptionPaymentMode).toBe("InternalTestOnlineCardAutomatic");
  dependencies.createInternalRefundSend({ request: "existing" });
  dependencies.createInternalRefundReconciliation({ request: "existing" });
  dependencies.createInternalMerchantPickup({}, {});
  expect(send.mock.calls[0][0]).toMatchObject({
    request: "existing",
    providerAccountReference: "account",
    createSimulatedProvider: provider,
  });
  expect(typeof reconcile.mock.calls[0][0].refreshOrderReceiptObservations).toBe("function");
  expect(pickup.mock.calls[0][3].workstation).toBe(merchantConfig.workstation);
  expect(typeof dependencies.onUnexpectedFailure).toBe("function");
  expect(Object.keys(dependencies).sort()).toEqual(
    [
      "cancellationRefundProvider",
      "createInternalCounterOrder",
      "readOperationsAlertBoard",
      // DEC-PILOT-ALERTS-BACKUP correction 2: a Store below stores/ reads as a merchant.
      "operationsAlertAudience",
      // WP-2423 (settlement-coverage): where this Store's day-end checks start.
      "dayEndCheckCoveredFrom",
      "exceptionPaymentMode",
      "providerAccountReference",
      "createInternalUnpaidRoundCancellation",
      "expectedDatabaseName",
      "roleMapping",
      "loadTaskQueue",
      "loadPricingCurrencyMetadata",
      "createInternalRefundPreparation",
      "createInternalRefundSend",
      "createInternalRefundReconciliation",
      "createInternalDiningCredentials",
      "createInternalMerchantDining",
      "createInternalKitchenCommand",
      "createInternalKitchenStep",
      "createInternalMerchantPickup",
      "createInternalMerchantAcceptance",
      "createInternalMerchantSession",
      // WP-2423 item 4: refresh online rounds before a card-machine refund's receipt version.
      "refreshOrderReceiptObservations",
      // WP-2423 P6: the unmatched capture refund is sent through the configured provider.
      "refundUnmatchedCapture",
      // WP-2423 Q5: TEST-ONLY authenticator step-up verifier over the private runtime directory.
      "staffTotpVerifier",
      "tableOnlinePaymentProvider",
      // WP-2423 Q11: table QR codes signed with the TEST-ONLY local QR key.
      "createInternalTableQr",
      // WP-2423 Q18 option A: TEST-ONLY derived staff PIN pepper and shared-tablet key.
      "createInternalStaffPinCredentials",
      // WP-2423 menu descriptions and photos: product photo storage in the runtime directory.
      "productImageDirectory",
      // DEC-PILOT-MAINTENANCE-PAGE: exact origin/host of the staff pages (hosting.json).
      "publicOrigin",
      // WP-2423 item 10: a merchant request that failed for a reason that is not a refusal.
      "onUnexpectedFailure",
    ].sort(),
  );
  expect(dependencies.publicOrigin).toBe("https://127.0.0.1:4443");
  expect(typeof dependencies.refundUnmatchedCapture).toBe("function");
  // DEC-MERCHANT-OPENING-COMMAND rule 4: a root Store not proven BOP's own TEST Store reads as a merchant.
  expect(dependencies.operationsAlertAudience).toBe("Merchant");
});
it("DEC-PILOT-ALERTS-BACKUP correction 2: a Store below stores/ reads as a merchant, the runtime root as the installation", () => {
  for (const directory of ["/app/.local/pilot-v15/stores/tea", ".local/pilot-v15/stores/demo-2/"])
    expect(operationsAlertAudienceOf(directory)).toBe("Merchant");
  const own = {
    environment: "InternalTest",
    scope: { brandReference: "00000000-0000-7000-8000-000000000002" },
  };
  for (const directory of [
    "/app/.local/pilot-v15",
    "/app/.local/stores",
    "/app/.local/pilot-v15/stores/tea/ops",
    "/app/.local/pilot-v15/stores/../x",
  ])
    expect(operationsAlertAudienceOf(directory, own)).toBe("Installation");
});
it("accepts only an explicit safe installation", () => {
  expect(parsePilotHttpsArguments([".local/pilot-example"])).toBe(".local/pilot-example");
  for (const args of [[], ["../other"], [".local/pilot", "extra"], [null]])
    expect(() => parsePilotHttpsArguments(args)).toThrow();
});
it("opens Product credentials and handlers only through the explicitly configured composition", async () => {
  const product = {
      contentPolicy: {
        configurationVersionReference: "configuration",
        expectedBrandVersion: 2,
        policyReference: "policy",
        policyVersion: 3,
      },
      maximumApprovalValiditySeconds: 3600,
    },
    cursor = vi.fn(async () => new Uint8Array(32)),
    createProduct = vi.fn(async (_resources, options) => {
      await options.createCursorKey();
      return { productList: "configured" };
    }),
    dependencies = composeMerchantDependencies(
      "/synthetic",
      installation,
      { ...merchantConfig, product },
      { providerAccountReference: "account" },
      {},
      {
        implementations: {
          createInternalCredentialLoaders: () => ({ createInternalCatalogCursorKey: cursor }),
          createInternalDiningCredentialLoaders: () => ({}),
          createInternalMerchantProduct: createProduct,
        },
      },
    ),
    resources = { actual: "resources" },
    persistence = { actual: "persistence" },
    authentication = { actual: "authentication" };
  expect(createProduct).not.toHaveBeenCalled();
  expect(cursor).not.toHaveBeenCalled();
  expect(
    await dependencies.createInternalMerchantProduct(resources, persistence, authentication),
  ).toEqual({ productList: "configured" });
  expect(createProduct).toHaveBeenCalledWith(resources, {
    persistence,
    authentication,
    configuration: { scope, product },
    createCursorKey: cursor,
  });
  expect(cursor).toHaveBeenCalledOnce();
});
it("DEC-BRAND-MULTI-STORE-ONE-INSTALLATION: reads the other served Store directories, none without stores.json", async () => {
  const { mkdtemp, writeFile, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const directory = await mkdtemp(join(tmpdir(), "served-stores-"));
  try {
    expect(await loadServedStoreDirectories(directory)).toEqual([]);
    await writeFile(
      join(directory, "stores.json"),
      JSON.stringify({ schemaVersion: 1, stores: ["stores/demo-2"] }),
    );
    expect(await loadServedStoreDirectories(directory)).toEqual(["stores/demo-2"]);
    for (const bad of [
      { schemaVersion: 1, stores: ["../elsewhere"] },
      { schemaVersion: 1, stores: ["stores/a", "stores/a"] },
      { schemaVersion: 1, stores: ["stores/A"] },
      { schemaVersion: 2, stores: [] },
      { schemaVersion: 1, stores: [], extra: true },
    ]) {
      await writeFile(join(directory, "stores.json"), JSON.stringify(bad));
      await expect(loadServedStoreDirectories(directory)).rejects.toThrow(
        "PILOT_HTTPS_STORES_INVALID",
      );
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
it("DEC-BRAND-MULTI-STORE-ONE-INSTALLATION: serves each listed Store of the same database, Tenant and Brand", async () => {
  const { mkdtemp, writeFile, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const directory = await mkdtemp(join(tmpdir(), "https-stores-"));
  try {
    await writeFile(
      join(directory, "stores.json"),
      JSON.stringify({ schemaVersion: 1, stores: ["stores/demo-2"] }),
    );
    const second = { ...scope, storeReference: "store-2" };
    const storeInstallation = (overrides = {}) => ({
      ...installation,
      loadCustomerRuntime: async () => ({ scope: second, diningTableFiles: [] }),
      loadMerchantRuntime: async () => ({ ...merchantConfig, scope: second }),
      ...overrides,
    });
    const loadFor = (other) => async (dir) =>
      dir === join(directory, "stores/demo-2") ? other : installation;
    const serve = (loadInstallation) =>
      startConfiguredPilotHttps(directory, {
        ...setup(),
        loadInstallation,
        createResources: async (dir) => ({
          publicProfile: { binding: dir.endsWith("demo-2") ? second : scope },
        }),
        loadHosting: async () => ({}),
        startServer: async (options) => options,
      });
    const options = await serve(loadFor(storeInstallation()));
    expect(options.additionalStores.map((store) => store.storeReference)).toEqual(["store-2"]);
    expect(options.additionalStores[0].apiPort).toBe(4301);
    expect(
      (await options.additionalStores[0].createInternalTestResources()).publicProfile.binding,
    ).toEqual(second);
    // DEC-MULTI-MERCHANT-ONE-INSTALLATION: a Store of another Tenant and Brand is served.
    const merchantTwo = {
      tenantReference: "tenant-2",
      brandReference: "brand-2",
      storeReference: "store-2",
    };
    const another = await startConfiguredPilotHttps(directory, {
      ...setup(),
      loadInstallation: loadFor(
        storeInstallation({
          loadCustomerRuntime: async () => ({ scope: merchantTwo, diningTableFiles: [] }),
          loadMerchantRuntime: async () => ({ ...merchantConfig, scope: merchantTwo }),
        }),
      ),
      createResources: async (dir) => ({
        publicProfile: { binding: dir.endsWith("demo-2") ? merchantTwo : scope },
      }),
      loadHosting: async () => ({}),
      startServer: async (options) => options,
    });
    expect(another.additionalStores.map((store) => store.storeReference)).toEqual(["store-2"]);
    // Another database, a Store whose customer and staff scopes differ, or the installation's own
    // Store is never served; v15 2026-10-31: the installation's own Store still is (the Store is
    // logged and skipped, not the service).
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      for (const other of [
        storeInstallation({ database: "other" }),
        storeInstallation({
          loadCustomerRuntime: async () => ({
            scope: { ...second, brandReference: "other" },
            diningTableFiles: [],
          }),
        }),
        storeInstallation({
          loadCustomerRuntime: async () => ({ scope, diningTableFiles: [] }),
          loadMerchantRuntime: async () => merchantConfig,
        }),
      ]) {
        logged.mockClear();
        const started = await serve(loadFor(other));
        expect(started.additionalStores).toEqual([]);
        expect(JSON.parse(String(logged.mock.calls[0]?.[0]))).toMatchObject({
          event: "PILOT_HTTPS_STORE_UNAVAILABLE",
          store: "stores/demo-2",
        });
      }
    } finally {
      logged.mockRestore();
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
it("v15 2026-10-31: a broken Store directory is logged and skipped; the other Stores keep serving", async () => {
  const { mkdtemp, writeFile, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const directory = await mkdtemp(join(tmpdir(), "https-stores-"));
  const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
  try {
    await writeFile(
      join(directory, "stores.json"),
      JSON.stringify({ schemaVersion: 1, stores: ["stores/demo-2", "stores/demo-3"] }),
    );
    const third = { ...scope, storeReference: "store-3" };
    const options = await startConfiguredPilotHttps(directory, {
      ...setup(),
      loadInstallation: async (dir) => {
        // demo-2 as v15 had it: its customer runtime does not load.
        if (dir === join(directory, "stores/demo-2"))
          return {
            ...installation,
            loadCustomerRuntime: async () => {
              throw new Error("PILOT_INSTALLATION_UNAVAILABLE");
            },
          };
        if (dir === join(directory, "stores/demo-3"))
          return {
            ...installation,
            loadCustomerRuntime: async () => ({ scope: third, diningTableFiles: [] }),
            loadMerchantRuntime: async () => ({ ...merchantConfig, scope: third }),
          };
        return installation;
      },
      createResources: async () => ({ publicProfile: { binding: third } }),
      loadHosting: async () => ({}),
      startServer: async (started) => started,
    });
    // The installation's own Store and demo-3 are served; demo-3 keeps its own port.
    expect(options.additionalStores.map((store) => [store.storeReference, store.apiPort])).toEqual([
      ["store-3", 4302],
    ]);
    expect(logged.mock.calls.map(([line]) => JSON.parse(String(line)))).toEqual([
      expect.objectContaining({
        event: "PILOT_HTTPS_STORE_UNAVAILABLE",
        code: "PILOT_INSTALLATION_UNAVAILABLE",
        store: "stores/demo-2",
      }),
    ]);
  } finally {
    logged.mockRestore();
    await rm(directory, { recursive: true, force: true });
  }
});

it("batch 79: the entry follows stores.json while running: opens, retires, refuses a bad file", async () => {
  const { mkdtemp, writeFile, rename, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const directory = await mkdtemp(join(tmpdir(), "https-reload-"));
  const write = async (value) => {
    await writeFile(join(directory, "stores.json.next"), JSON.stringify(value));
    await rename(join(directory, "stores.json.next"), join(directory, "stores.json"));
  };
  const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
  try {
    await write({ schemaVersion: 1, stores: ["stores/demo-2"] });
    const scopeOf = (name) => ({ ...scope, storeReference: "store-" + name });
    const storeInstallation = (name) => ({
      ...installation,
      loadCustomerRuntime: async () => ({ scope: scopeOf(name), diningTableFiles: [] }),
      loadMerchantRuntime: async () => ({ ...merchantConfig, scope: scopeOf(name) }),
      loadProfile: async () => ({ binding: { publicStoreReference: "public-" + name } }),
    });
    const broken = new Set(["stores/broken"]);
    const loadInstallation = async (dir) => {
      const name = dir.match(/stores\/([^/]+)$/u)?.[1];
      if (name === undefined) return installation;
      if (broken.has("stores/" + name)) throw Error("PILOT_INSTALLATION_UNAVAILABLE");
      return storeInstallation(name);
    };
    const calls = [];
    const served = new Set();
    // Stores listed and not retired that no longer fit the database role's connections.
    const squeezed = new Set();
    const control = {
      served: () => [...served],
      openStore: async (store) => {
        calls.push(["open", store.storeReference, store.apiPort]);
        served.add(store.storeReference);
        return true;
      },
      retireStore: async (reference, how) => {
        calls.push(["retire", reference, how]);
        served.delete(reference);
        return true;
      },
      configure: async (value) => calls.push(["configure", value]),
    };
    let reconciler = null,
      options = null;
    const server = await startConfiguredPilotHttps(directory, {
      ...setup(),
      loadInstallation,
      createResources: async () => ({ publicProfile: { binding: scope } }),
      loadHosting: async () => ({}),
      admit: async (_dir, relatives) => relatives.filter((relative) => !squeezed.has(relative)),
      startServer: async (given) => {
        options = given;
        for (const store of given.additionalStores) served.add(store.storeReference);
        given.onStoresControl(control);
        return { once: () => undefined };
      },
      watch: (value) => {
        reconciler = value;
        return () => undefined;
      },
    });
    expect(server).toBeTruthy();
    expect(options.additionalStores.map((store) => store.apiPort)).toEqual([4301]);
    expect(options.retiredPublicStores).toEqual([]);
    // A new merchant's Store listed after it (and one whose directory is broken): the new one is
    // opened on the port of its place; the broken one is logged and not opened.
    await write({
      schemaVersion: 1,
      stores: ["stores/demo-2", "stores/broken", "stores/tea"],
    });
    await reconciler.reconcile();
    expect(calls).toEqual([
      ["configure", { configuredStores: 3, multiStore: true, retiredPublicStores: [] }],
      ["open", "store-tea", 4303],
    ]);
    expect(logged.mock.calls.map(([line]) => String(line)).join("\n")).toContain(
      "PILOT_HTTPS_STORE_UNAVAILABLE",
    );
    // tea no longer fits the database role's connections: it leaves, but it is not retired, so
    // its codes stay a retryable outage (never "this Store is not served here").
    calls.length = 0;
    squeezed.add("stores/tea");
    await write({
      schemaVersion: 1,
      stores: ["stores/demo-2", "stores/broken", "stores/tea", "stores/later"],
    });
    await reconciler.reconcile();
    expect(calls).toEqual([
      ["configure", { configuredStores: 4, multiStore: true, retiredPublicStores: [] }],
      ["retire", "store-tea", { retired: false }],
      ["open", "store-later", 4304],
    ]);
    // demo-2 retired (and tea fits again): demo-2 alone leaves, and its codes become a refusal.
    squeezed.delete("stores/tea");
    calls.length = 0;
    await write({
      schemaVersion: 1,
      stores: ["stores/demo-2", "stores/broken", "stores/tea", "stores/later"],
      retired: ["stores/demo-2"],
    });
    await reconciler.reconcile();
    expect(calls).toEqual([
      [
        "configure",
        { configuredStores: 3, multiStore: true, retiredPublicStores: ["public-demo-2"] },
      ],
      ["retire", "store-demo-2", { retired: true }],
      ["open", "store-tea", 4303],
    ]);
    // A bad file: nothing opened or retired.
    calls.length = 0;
    await writeFile(join(directory, "stores.json"), '{"schemaVersion":1,');
    await reconciler.reconcile();
    expect(calls).toEqual([]);
    expect([...served].sort()).toEqual(["store-later", "store-tea"]);
  } finally {
    logged.mockRestore();
    await rm(directory, { recursive: true, force: true });
  }
});
