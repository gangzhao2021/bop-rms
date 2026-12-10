export const internalSimulationOrigin = "https://127.0.0.1:4443";

export type PaymentConfiguration =
  | { readonly mode: "simulation" }
  | {
      readonly mode: "stripe";
      readonly publishableKey: string;
      readonly returnUrl: string;
      /** Apple Pay / Google Pay: only on a wallet domain registered and verified with Stripe. */
      readonly wallets: boolean;
    };

/**
 * Validates a Stripe publishable key and return URL. The return URL must be HTTPS, carry no
 * credentials, query or fragment, and point at a host other than the customer app itself.
 */
export function stripePaymentConfiguration(
  key: unknown,
  target: unknown,
  currentHostname: string | undefined,
  wallets = false,
): PaymentConfiguration | null {
  if (
    typeof key !== "string" ||
    typeof target !== "string" ||
    !/^pk_(?:test|live)_[A-Za-z0-9]+$/u.test(key)
  )
    return null;
  try {
    const url = new URL(target);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      (currentHostname !== undefined && url.hostname === currentHostname)
    )
      return null;
    return { mode: "stripe", publishableKey: key, returnUrl: url.href, wallets };
  } catch {
    return null;
  }
}

/**
 * Deployment payment mode served by the customer host; held in memory only, never persisted.
 * Batch 79 (DEC-PER-STORE-PAYMENT-KEY): each merchant takes payment into its own Stripe account,
 * so the form is the Store's the guest is in. `payment` null: an installation of several Stores
 * said the Store the guest enters chooses it and no Store's answer is read (yet): no card form
 * (the page says to ask staff), never another Store's key.
 */
export interface RuntimePaymentConfiguration {
  readonly payment: PaymentConfiguration | null;
  readonly internalTestEntry: boolean;
}

interface RuntimeLocation {
  readonly origin: string;
  readonly hostname: string;
}

export const paymentConfigurationPath = "/bff/customer/payment-configuration";

let loaded: RuntimePaymentConfiguration | undefined;
/**
 * Batch 81: whose form `loaded` is. A public Store reference: that Store's own answer. Null: the
 * page loaded with a form and no visit, which only a one-Store installation answers (several
 * Stores answer "chosen by the Store you enter" to a browser in no Store). Undefined: not known.
 */
let loadedStore: string | null | undefined;
/** The latest read: an earlier, slower one never replaces its answer. */
let generation = 0;

export function runtimePaymentConfiguration(): RuntimePaymentConfiguration | undefined {
  return loaded;
}

/** Test seam: forget the configuration loaded by a previous test. */
export function resetRuntimePaymentConfiguration(): void {
  loaded = undefined;
  loadedStore = undefined;
  generation += 1;
}

/**
 * Batch 81: the page has restored this browser's visit (or found none) after the start-up read.
 * The start-up answer is read with the same Session, so it is that visit's Store's form, or, with
 * no visit, the only Store's. A read started since then decides for itself.
 */
export function rememberStartupPaymentStore(publicStoreReference: string | null): void {
  if (startupGeneration === generation) loadedStore = publicStoreReference;
}
let startupGeneration = -1;

function hasExactKeys(value: object, keys: readonly string[]): boolean {
  const actual = Object.keys(value);
  return actual.length === keys.length && keys.every((key) => actual.includes(key));
}

export function parseRuntimePaymentConfiguration(
  value: unknown,
  location: RuntimeLocation,
): RuntimePaymentConfiguration | undefined {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  if (record.schemaVersion !== 1) return undefined;
  if (record.mode === "simulation") {
    if (
      !hasExactKeys(record, ["schemaVersion", "mode", "internalTestEntry"]) ||
      record.internalTestEntry !== true ||
      location.origin !== internalSimulationOrigin
    )
      return undefined;
    return { payment: { mode: "simulation" }, internalTestEntry: true };
  }
  // Batch 79: several Stores, and this browser is in none of them yet.
  if (record.mode === "byStore") {
    if (
      !hasExactKeys(record, ["schemaVersion", "mode", "internalTestEntry"]) ||
      typeof record.internalTestEntry !== "boolean"
    )
      return undefined;
    return { payment: null, internalTestEntry: record.internalTestEntry };
  }
  if (record.mode === "stripe") {
    // `wallets` is optional for hosts that predate wallet support; absent means card only.
    const keys = ["schemaVersion", "mode", "publishableKey", "returnUrl", "internalTestEntry"];
    if (
      !hasExactKeys(record, "wallets" in record ? [...keys, "wallets"] : keys) ||
      typeof record.internalTestEntry !== "boolean" ||
      ("wallets" in record && typeof record.wallets !== "boolean")
    )
      return undefined;
    const payment = stripePaymentConfiguration(
      record.publishableKey,
      record.returnUrl,
      location.hostname,
      record.wallets === true,
    );
    return payment ? { payment, internalTestEntry: record.internalTestEntry } : undefined;
  }
  return undefined;
}

interface RuntimeRead {
  readonly location: RuntimeLocation;
  readonly fetcher: typeof fetch;
  readonly timeoutMilliseconds?: number;
}

async function readRuntimePaymentConfiguration({
  location,
  fetcher,
  timeoutMilliseconds = 5000,
}: RuntimeRead): Promise<RuntimePaymentConfiguration | undefined> {
  try {
    const response = await fetcher(paymentConfigurationPath, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMilliseconds),
    });
    if (response.status !== 200) return undefined;
    const text = await response.text();
    if (text.length > 4096) return undefined;
    return parseRuntimePaymentConfiguration(JSON.parse(text), location);
  } catch {
    /* Network failure, timeout or malformed body. */
    return undefined;
  }
}

/**
 * Loads the deployment payment mode once at startup. Any failure leaves no runtime configuration,
 * so the build-time configuration applies.
 */
export async function loadRuntimePaymentConfiguration(
  read: RuntimeRead,
): Promise<RuntimePaymentConfiguration | undefined> {
  loaded = undefined;
  loadedStore = undefined;
  const mine = ++generation;
  startupGeneration = mine;
  const answer = await readRuntimePaymentConfiguration(read);
  if (mine === generation) loaded = answer;
  return loaded;
}

/** How long to wait before asking the entered Store again (it was busy or out of reach). */
export const storePaymentConfigurationWaitsMs: readonly number[] = Object.freeze([
  1000, 3000, 9000,
]);

/**
 * Batch 79 (DEC-PER-STORE-PAYMENT-KEY): the guest has just entered a Store (a scan, a pickup
 * link, a visit going on), possibly another merchant's than the one this page loaded with. The
 * form is read again from the entered Store (the request carries its new visit); until it answers,
 * and if it never does, there is no card form, never another Store's. A page that never had a
 * runtime answer (a development or test build) keeps its build-time form when no answer comes.
 *
 * Batch 81: a form already known to be the entered Store's own (read for it before, or the only
 * Store's at a one-Store installation) stays while the Store is asked and when it can't answer, so
 * a busy moment never takes the card form away from a guest of that Store.
 */
export async function reloadStorePaymentConfiguration({
  waitsMilliseconds = storePaymentConfigurationWaitsMs,
  wait = (milliseconds: number) =>
    new Promise<void>((resolve) => {
      setTimeout(resolve, milliseconds);
    }),
  enteredStore,
  ...read
}: RuntimeRead & {
  readonly waitsMilliseconds?: readonly number[];
  readonly wait?: (milliseconds: number) => Promise<void>;
  /** The public reference of the Store just entered (unknown: undefined, nothing is kept). */
  readonly enteredStore?: string;
}): Promise<RuntimePaymentConfiguration | undefined> {
  const mine = ++generation;
  const own =
    loaded !== undefined &&
    loaded.payment !== null &&
    enteredStore !== undefined &&
    (loadedStore === null || loadedStore === enteredStore);
  if (loaded !== undefined && !own) {
    loaded = { payment: null, internalTestEntry: loaded.internalTestEntry };
    loadedStore = undefined;
  }
  for (let attempt = 0; ; attempt += 1) {
    const answer = await readRuntimePaymentConfiguration(read);
    if (mine !== generation) return loaded;
    // The Store's own answer; "chosen by the Store you enter" means the visit isn't found yet.
    if (answer !== undefined && answer.payment !== null) {
      loaded = answer;
      // A one-Store installation's form stays the only Store's.
      if (loadedStore !== null) loadedStore = enteredStore;
      return loaded;
    }
    // The visit isn't found yet: a form already known to be this Store's stays.
    if (answer !== undefined && !own) loaded = answer;
    const milliseconds = waitsMilliseconds[attempt];
    if (milliseconds === undefined) return loaded;
    await wait(milliseconds);
    if (mine !== generation) return loaded;
  }
}
