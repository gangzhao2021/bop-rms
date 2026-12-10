import { afterEach, describe, expect, it, vi } from "vitest";
import { paymentConfiguration } from "./payment-configuration.js";
import {
  loadRuntimePaymentConfiguration,
  paymentConfigurationPath,
  paymentStoreHeader,
  rememberStartupPaymentStore,
  reloadStorePaymentConfiguration,
  resetRuntimePaymentConfiguration,
  runtimePaymentConfiguration,
} from "./payment-runtime-configuration.js";

const local = { origin: "https://127.0.0.1:4443", hostname: "127.0.0.1" };
const hosted = { origin: "https://order.example.test", hostname: "order.example.test" };
const key = "pk_test_Abc123";
const returnUrl = "https://pay.example.test/return";
const stripe = { schemaVersion: 1, mode: "stripe", publishableKey: key, returnUrl };
const simulation = { schemaVersion: 1, mode: "simulation", internalTestEntry: true };

function jsonFetcher(body: unknown, status = 200) {
  return vi.fn<typeof fetch>(async () =>
    Promise.resolve(
      new Response(typeof body === "string" ? body : JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json", "cache-control": "no-store" },
      }),
    ),
  );
}

afterEach(() => {
  resetRuntimePaymentConfiguration();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("runtime payment configuration", () => {
  it("requests the same-origin endpoint without caching", async () => {
    const fetcher = jsonFetcher(simulation);
    await loadRuntimePaymentConfiguration({ location: local, fetcher });
    expect(fetcher).toHaveBeenCalledTimes(1);
    const [path, init] = fetcher.mock.calls[0] ?? [];
    expect(path).toBe(paymentConfigurationPath);
    expect(init).toMatchObject({
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
    });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(init?.body).toBeUndefined();
  });

  it("accepts the internal simulation on the local InternalTest origin", async () => {
    const result = await loadRuntimePaymentConfiguration({
      location: local,
      fetcher: jsonFetcher(simulation),
    });
    expect(result).toEqual({ payment: { mode: "simulation" }, internalTestEntry: true });
    vi.stubGlobal("window", { location: local });
    expect(paymentConfiguration()).toEqual({ mode: "simulation" });
  });

  it("refuses the simulation on any other origin and falls back to the build", async () => {
    vi.stubEnv("VITE_BOP_INTERNAL_SIMULATED_PAYMENT", "1");
    vi.stubGlobal("window", { location: hosted });
    const result = await loadRuntimePaymentConfiguration({
      location: hosted,
      fetcher: jsonFetcher(simulation),
    });
    expect(result).toBeUndefined();
    expect(runtimePaymentConfiguration()).toBeUndefined();
    expect(paymentConfiguration()).toBeNull();
  });

  it.each([true, false])("accepts Stripe with internalTestEntry %s", async (entry) => {
    const result = await loadRuntimePaymentConfiguration({
      location: hosted,
      fetcher: jsonFetcher({ ...stripe, internalTestEntry: entry }),
    });
    expect(result).toEqual({
      payment: { mode: "stripe", publishableKey: key, returnUrl, wallets: false },
      internalTestEntry: entry,
    });
    vi.stubGlobal("window", { location: hosted });
    expect(paymentConfiguration()).toEqual({
      mode: "stripe",
      publishableKey: key,
      returnUrl,
      wallets: false,
    });
  });

  it.each([true, false])("carries the host's wallet decision %s", async (wallets) => {
    const result = await loadRuntimePaymentConfiguration({
      location: hosted,
      fetcher: jsonFetcher({ ...stripe, internalTestEntry: false, wallets }),
    });
    expect(result?.payment).toEqual({ mode: "stripe", publishableKey: key, returnUrl, wallets });
  });

  it("accepts a live publishable key", async () => {
    const result = await loadRuntimePaymentConfiguration({
      location: hosted,
      fetcher: jsonFetcher({ ...stripe, publishableKey: "pk_live_Z9", internalTestEntry: false }),
    });
    expect(result?.payment).toMatchObject({ mode: "stripe", publishableKey: "pk_live_Z9" });
  });

  it.each([
    ["null", null],
    ["array", [simulation]],
    ["string body", "not json"],
    ["wrong schema version", { ...simulation, schemaVersion: 2 }],
    ["missing schema version", { mode: "simulation", internalTestEntry: true }],
    ["unknown mode", { schemaVersion: 1, mode: "cash", internalTestEntry: true }],
    ["simulation extra key", { ...simulation, publishableKey: key }],
    ["simulation without entry", { schemaVersion: 1, mode: "simulation" }],
    ["simulation entry false", { ...simulation, internalTestEntry: false }],
    ["stripe extra key", { ...stripe, internalTestEntry: false, secretKey: "sk_test_x" }],
    ["stripe missing entry", stripe],
    ["stripe entry not boolean", { ...stripe, internalTestEntry: "true" }],
    ["wallets not boolean", { ...stripe, internalTestEntry: false, wallets: "yes" }],
    ["secret key", { ...stripe, publishableKey: "sk_test_Abc", internalTestEntry: false }],
    ["key with symbols", { ...stripe, publishableKey: "pk_test_a-b", internalTestEntry: false }],
    ["key wrong prefix", { ...stripe, publishableKey: "pk_prod_Abc", internalTestEntry: false }],
    [
      "http return",
      { ...stripe, returnUrl: "http://pay.example.test/r", internalTestEntry: false },
    ],
    [
      "credential return",
      { ...stripe, returnUrl: "https://u:p@pay.example.test/r", internalTestEntry: false },
    ],
    ["query return", { ...stripe, returnUrl: `${returnUrl}?a=1`, internalTestEntry: false }],
    ["hash return", { ...stripe, returnUrl: `${returnUrl}#a`, internalTestEntry: false }],
    ["relative return", { ...stripe, returnUrl: "/return", internalTestEntry: false }],
    [
      "same-host return",
      { ...stripe, returnUrl: "https://order.example.test/return", internalTestEntry: false },
    ],
  ])("rejects %s and falls back to the build", async (_name, body) => {
    vi.stubGlobal("window", { location: hosted });
    const result = await loadRuntimePaymentConfiguration({
      location: hosted,
      fetcher: jsonFetcher(body),
    });
    expect(result).toBeUndefined();
    expect(runtimePaymentConfiguration()).toBeUndefined();
    expect(paymentConfiguration()).toBeNull();
  });

  it.each([201, 202, 404, 500, 503])("ignores a valid body sent with HTTP %s", async (status) => {
    const result = await loadRuntimePaymentConfiguration({
      location: hosted,
      fetcher: jsonFetcher({ ...stripe, internalTestEntry: false }, status),
    });
    expect(result).toBeUndefined();
  });

  it("falls back to the build-time configuration after a network failure", async () => {
    vi.stubEnv("VITE_BOP_STRIPE_PUBLISHABLE_KEY", "pk_test_Build1");
    vi.stubEnv("VITE_BOP_PAYMENT_RETURN_URL", returnUrl);
    vi.stubGlobal("window", { location: hosted });
    const fetcher = vi.fn<typeof fetch>(async () => Promise.reject(new TypeError("offline")));
    expect(await loadRuntimePaymentConfiguration({ location: hosted, fetcher })).toBeUndefined();
    expect(paymentConfiguration()).toEqual({
      mode: "stripe",
      publishableKey: "pk_test_Build1",
      returnUrl,
      wallets: false,
    });
  });

  it("gives up after the timeout and falls back", async () => {
    const fetcher = vi.fn<typeof fetch>(
      async (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(init.signal?.reason);
          });
        }),
    );
    const result = await loadRuntimePaymentConfiguration({
      location: hosted,
      fetcher,
      timeoutMilliseconds: 10,
    });
    expect(result).toBeUndefined();
  });

  it("keeps the build-time simulation when no runtime configuration loaded", async () => {
    vi.stubEnv("VITE_BOP_INTERNAL_SIMULATED_PAYMENT", "1");
    vi.stubGlobal("window", { location: local });
    await loadRuntimePaymentConfiguration({ location: local, fetcher: jsonFetcher({}, 404) });
    expect(paymentConfiguration()).toEqual({ mode: "simulation" });
  });

  it("replaces an earlier runtime configuration when a later load fails", async () => {
    await loadRuntimePaymentConfiguration({ location: local, fetcher: jsonFetcher(simulation) });
    expect(runtimePaymentConfiguration()).toBeDefined();
    await loadRuntimePaymentConfiguration({ location: local, fetcher: jsonFetcher({}, 500) });
    expect(runtimePaymentConfiguration()).toBeUndefined();
  });
});

// Batch 79 (DEC-PER-STORE-PAYMENT-KEY): two merchants, each with its own Stripe account.
describe("the payment form of the Store the guest entered", () => {
  const storeA = { ...stripe, publishableKey: "pk_test_MerchantA", internalTestEntry: true };
  const storeB = { ...stripe, publishableKey: "pk_test_MerchantB", internalTestEntry: true };
  const byStore = { schemaVersion: 1, mode: "byStore", internalTestEntry: true };
  const noWait = { waitsMilliseconds: [1, 1, 1], wait: async () => undefined };
  /** Batch 81: an answer that names the Store whose form it is (the host's header). */
  class Named {
    constructor(
      readonly store: string,
      readonly body: unknown,
    ) {}
  }
  const named = (store: string, body: unknown) => new Named(store, body);
  const answers = (...replies: unknown[]) => {
    const fetcher = vi.fn<typeof fetch>();
    for (const reply of replies) {
      const body = reply instanceof Named ? reply.body : reply;
      fetcher.mockImplementationOnce(async () =>
        body instanceof Error
          ? Promise.reject(body)
          : new Response(JSON.stringify(body), {
              status: body === null ? 503 : 200,
              headers: {
                "content-type": "application/json",
                "cache-control": "no-store",
                ...(reply instanceof Named ? { [paymentStoreHeader]: reply.store } : {}),
              },
            }),
      );
    }
    return fetcher;
  };

  it("an installation of several Stores gives no card form before the phone is in one", async () => {
    vi.stubEnv("VITE_BOP_STRIPE_PUBLISHABLE_KEY", "pk_test_Build1");
    vi.stubEnv("VITE_BOP_PAYMENT_RETURN_URL", returnUrl);
    vi.stubGlobal("window", { location: hosted });
    expect(
      await loadRuntimePaymentConfiguration({ location: hosted, fetcher: answers(byStore) }),
    ).toEqual({
      payment: null,
      internalTestEntry: true,
    });
    // Neither a merchant's key nor the build's.
    expect(paymentConfiguration()).toBeNull();
  });

  it.each([
    ["no Store yet", byStore],
    ["the first merchant's Store", storeA],
  ])(
    "after entering merchant B's Store (loaded at %s), its key, never A's",
    async (_name, first) => {
      vi.stubGlobal("window", { location: hosted });
      await loadRuntimePaymentConfiguration({ location: hosted, fetcher: answers(first) });
      const fetcher = answers(storeB);
      await reloadStorePaymentConfiguration({ location: hosted, fetcher, ...noWait });
      expect(fetcher).toHaveBeenCalledWith(
        paymentConfigurationPath,
        expect.objectContaining({ credentials: "same-origin", cache: "no-store" }),
      );
      expect(paymentConfiguration()).toEqual({
        mode: "stripe",
        publishableKey: "pk_test_MerchantB",
        returnUrl,
        wallets: false,
      });
    },
  );

  it("while the entered Store is read, and when it never answers, no card form: never the earlier Store's", async () => {
    vi.stubGlobal("window", { location: hosted });
    await loadRuntimePaymentConfiguration({ location: hosted, fetcher: answers(storeA) });
    let release: () => void = () => undefined;
    const waiting = new Promise<void>((resolve) => {
      release = resolve;
    });
    const fetcher = answers(null, new TypeError("offline"), byStore, null);
    const reload = reloadStorePaymentConfiguration({
      location: hosted,
      fetcher,
      waitsMilliseconds: [1, 1, 1],
      wait: () => waiting,
    });
    expect(paymentConfiguration()).toBeNull();
    release();
    await reload;
    // Asked four times (busy, offline, visit not found yet, busy), then gave up.
    expect(fetcher).toHaveBeenCalledTimes(4);
    expect(paymentConfiguration()).toBeNull();
  });

  it("asks again when the Store was busy, and takes its answer", async () => {
    vi.stubGlobal("window", { location: hosted });
    await loadRuntimePaymentConfiguration({ location: hosted, fetcher: answers(storeA) });
    const waits: number[] = [];
    const fetcher = answers(null, storeB);
    await reloadStorePaymentConfiguration({
      location: hosted,
      fetcher,
      waitsMilliseconds: [1000, 3000],
      wait: async (ms) => {
        waits.push(ms);
      },
    });
    expect(waits).toEqual([1000]);
    expect(paymentConfiguration()).toMatchObject({ publishableKey: "pk_test_MerchantB" });
  });

  it("a later entry's answer wins over an earlier, slower one", async () => {
    vi.stubGlobal("window", { location: hosted });
    await loadRuntimePaymentConfiguration({ location: hosted, fetcher: answers(byStore) });
    let answerA: (response: Response) => void = () => undefined;
    const slowA = vi.fn<typeof fetch>(
      async () =>
        new Promise<Response>((resolve) => {
          answerA = resolve;
        }),
    );
    const first = reloadStorePaymentConfiguration({ location: hosted, fetcher: slowA, ...noWait });
    await reloadStorePaymentConfiguration({
      location: hosted,
      fetcher: answers(storeB),
      ...noWait,
    });
    answerA(
      new Response(JSON.stringify(storeA), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    await first;
    expect(paymentConfiguration()).toMatchObject({ publishableKey: "pk_test_MerchantB" });
  });

  it("a build without any runtime answer keeps its own form when the Store doesn't answer", async () => {
    vi.stubEnv("VITE_BOP_STRIPE_PUBLISHABLE_KEY", "pk_test_Build1");
    vi.stubEnv("VITE_BOP_PAYMENT_RETURN_URL", returnUrl);
    vi.stubGlobal("window", { location: hosted });
    await loadRuntimePaymentConfiguration({ location: hosted, fetcher: answers(null) });
    await reloadStorePaymentConfiguration({
      location: hosted,
      fetcher: answers(null, null, null, null),
      ...noWait,
    });
    expect(paymentConfiguration()).toMatchObject({ publishableKey: "pk_test_Build1" });
  });

  // Batch 81: a busy moment never takes the card form from a guest of the Store whose form it is.
  const publicA = "019a0000-0000-7000-8000-00000000000a";
  const publicB = "019a0000-0000-7000-8000-00000000000b";
  const keyOf = () => {
    const form = paymentConfiguration();
    return form?.mode === "stripe" ? form.publishableKey : null;
  };
  const never = () => answers(null, new TypeError("offline"), byStore, null);

  it("one Store: entering it keeps its form while it is asked and when it can't answer", async () => {
    vi.stubGlobal("window", { location: hosted });
    await loadRuntimePaymentConfiguration({
      location: hosted,
      fetcher: answers(named(publicA, storeA)),
    });
    // The page loaded with no visit; the answer named the Store whose form it is.
    rememberStartupPaymentStore(null);
    let release: () => void = () => undefined;
    const waiting = new Promise<void>((resolve) => {
      release = resolve;
    });
    const fetcher = never();
    const reload = reloadStorePaymentConfiguration({
      location: hosted,
      fetcher,
      enteredStore: publicA,
      waitsMilliseconds: [1, 1, 1],
      wait: () => waiting,
    });
    expect(keyOf()).toBe("pk_test_MerchantA");
    release();
    await reload;
    expect(fetcher).toHaveBeenCalledTimes(4);
    expect(keyOf()).toBe("pk_test_MerchantA");
    // Its own later answer still replaces it, and it stays that Store's.
    await reloadStorePaymentConfiguration({
      location: hosted,
      fetcher: answers(named(publicA, { ...storeA, publishableKey: "pk_test_MerchantA2" })),
      enteredStore: publicA,
      ...noWait,
    });
    await reloadStorePaymentConfiguration({
      location: hosted,
      fetcher: never(),
      enteredStore: publicA,
      ...noWait,
    });
    expect(keyOf()).toBe("pk_test_MerchantA2");
  });

  it("several Stores: a form stays only for the Store it was read for, never for another", async () => {
    vi.stubGlobal("window", { location: hosted });
    await loadRuntimePaymentConfiguration({ location: hosted, fetcher: answers(storeA) });
    // The page restored a visit at A: the start-up form is A's.
    rememberStartupPaymentStore(publicA);
    await reloadStorePaymentConfiguration({
      location: hosted,
      fetcher: never(),
      enteredStore: publicA,
      ...noWait,
    });
    expect(keyOf()).toBe("pk_test_MerchantA");
    // B entered and B can't answer: no card form, never A's.
    await reloadStorePaymentConfiguration({
      location: hosted,
      fetcher: never(),
      enteredStore: publicB,
      ...noWait,
    });
    expect(paymentConfiguration()).toBeNull();
    // B answered once: B's form stays for B, and goes when A is entered again.
    await reloadStorePaymentConfiguration({
      location: hosted,
      fetcher: answers(storeB),
      enteredStore: publicB,
      ...noWait,
    });
    await reloadStorePaymentConfiguration({
      location: hosted,
      fetcher: never(),
      enteredStore: publicB,
      ...noWait,
    });
    expect(keyOf()).toBe("pk_test_MerchantB");
    await reloadStorePaymentConfiguration({
      location: hosted,
      fetcher: never(),
      enteredStore: publicA,
      ...noWait,
    });
    expect(paymentConfiguration()).toBeNull();
  });

  it("several Stores: the page loaded in none, so nothing is kept for the first Store entered", async () => {
    vi.stubGlobal("window", { location: hosted });
    await loadRuntimePaymentConfiguration({ location: hosted, fetcher: answers(byStore) });
    rememberStartupPaymentStore(null);
    await reloadStorePaymentConfiguration({
      location: hosted,
      fetcher: never(),
      enteredStore: publicA,
      ...noWait,
    });
    expect(paymentConfiguration()).toBeNull();
  });

  // Batch 81 review: a Session whose visit at A has ended is still routed to A at an installation of
  // several merchants, so the page loads with A's form and no visit. That is never "the only Store".
  it("several Stores: A's form read with an ended visit is never kept for B", async () => {
    vi.stubGlobal("window", { location: hosted });
    await loadRuntimePaymentConfiguration({
      location: hosted,
      fetcher: answers(named(publicA, storeA)),
    });
    rememberStartupPaymentStore(null);
    const fetcher = answers(null, new TypeError("offline"), named(publicA, storeA), byStore);
    let held: string | null | undefined;
    await reloadStorePaymentConfiguration({
      location: hosted,
      fetcher,
      enteredStore: publicB,
      waitsMilliseconds: [1, 1, 1],
      wait: async () => {
        held ??= keyOf();
      },
    });
    expect(fetcher).toHaveBeenCalledTimes(4);
    // Neither while B is asked, nor when B only answers A's form (or nothing): never A's key.
    expect(held).toBeNull();
    expect(paymentConfiguration()).toBeNull();
  });

  it("an answer that names no Store and came with no visit is kept for no Store", async () => {
    vi.stubGlobal("window", { location: hosted });
    await loadRuntimePaymentConfiguration({ location: hosted, fetcher: answers(storeA) });
    rememberStartupPaymentStore(null);
    await reloadStorePaymentConfiguration({
      location: hosted,
      fetcher: never(),
      enteredStore: publicB,
      ...noWait,
    });
    expect(paymentConfiguration()).toBeNull();
  });

  it("a re-read answering another Store's form is not taken as the entered Store's", async () => {
    vi.stubGlobal("window", { location: hosted });
    await loadRuntimePaymentConfiguration({ location: hosted, fetcher: answers(byStore) });
    rememberStartupPaymentStore(null);
    await reloadStorePaymentConfiguration({
      location: hosted,
      fetcher: answers(named(publicA, storeA), null, null, null),
      enteredStore: publicB,
      ...noWait,
    });
    expect(paymentConfiguration()).toBeNull();
    // B's own named answer is taken, and kept for B.
    await reloadStorePaymentConfiguration({
      location: hosted,
      fetcher: answers(named(publicB, storeB)),
      enteredStore: publicB,
      ...noWait,
    });
    await reloadStorePaymentConfiguration({
      location: hosted,
      fetcher: answers(named(publicA, storeA), null, null, null),
      enteredStore: publicB,
      ...noWait,
    });
    expect(keyOf()).toBe("pk_test_MerchantB");
  });

  it("a Store not named (or not known) keeps nothing", async () => {
    vi.stubGlobal("window", { location: hosted });
    await loadRuntimePaymentConfiguration({ location: hosted, fetcher: answers(storeA) });
    await reloadStorePaymentConfiguration({
      location: hosted,
      fetcher: never(),
      enteredStore: publicA,
      ...noWait,
    });
    // Never told whose the start-up form was.
    expect(paymentConfiguration()).toBeNull();
    await loadRuntimePaymentConfiguration({ location: hosted, fetcher: answers(storeA) });
    rememberStartupPaymentStore(null);
    await reloadStorePaymentConfiguration({ location: hosted, fetcher: never(), ...noWait });
    expect(paymentConfiguration()).toBeNull();
  });

  it("the start-up Store is not taken for a read started after the page loaded", async () => {
    vi.stubGlobal("window", { location: hosted });
    await loadRuntimePaymentConfiguration({ location: hosted, fetcher: answers(storeA) });
    await reloadStorePaymentConfiguration({
      location: hosted,
      fetcher: answers(storeB),
      enteredStore: publicB,
      ...noWait,
    });
    // Too late: B's form was read for B, not "the only Store's".
    rememberStartupPaymentStore(null);
    await reloadStorePaymentConfiguration({
      location: hosted,
      fetcher: never(),
      enteredStore: publicA,
      ...noWait,
    });
    expect(paymentConfiguration()).toBeNull();
  });

  it.each([
    { schemaVersion: 1, mode: "byStore" },
    { schemaVersion: 1, mode: "byStore", internalTestEntry: "yes" },
    { ...byStore, publishableKey: "pk_test_MerchantA" },
  ])("refuses a malformed answer %j", async (body) => {
    expect(
      await loadRuntimePaymentConfiguration({ location: hosted, fetcher: answers(body) }),
    ).toBeUndefined();
  });
});
