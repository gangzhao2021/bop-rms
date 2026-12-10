import { createHash } from "node:crypto";
import {
  chmod,
  lstat,
  mkdir,
  readdir,
  readFile,
  realpath,
  rename,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";

/**
 * WP-2423 DEC-BRAND-MULTI-STORE-ONE-INSTALLATION segment 3d — InternalTest only, a
 * test-environment-only shortcut. The runtime directory of another TEST Store this InternalTest
 * installation serves (`stores/<name>/`, listed in `stores.json`), derived from the installation's
 * own directory: the same database, roles, keys and staff sign-in; the new Store's scope wherever
 * the installation's Store appears; its own identities where a Store must have its own (public
 * Store, task queue and exception policy, payment admission control, pickup counter, receipt
 * template, provider account); no dining tables yet (staff add them in the product). Secrets are
 * copied byte for byte (owner-only); nothing is read from or sent anywhere else.
 * v15 2026-10-31: only the files a Store's services read are written (`storeConfigurationFiles`,
 * `storeSecretFiles`, an empty payment simulator) — never another Store's pids, locks, health,
 * logs, evidence or provider state, which made the new Store's services refuse to start — and
 * the Store's own stock site (created under Supply → Locations) replaces the installation's.
 */
const SIMULATOR = "simulated-provider.sqlite";
const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const NAME = /^[a-z0-9][a-z0-9-]{0,62}$/u;
export class InternalTestStoreDirectoryError extends Error {
  constructor(reason) {
    super("INTERNAL_TEST_STORE_DIRECTORY_UNAVAILABLE");
    this.reason = reason;
    this.name = "InternalTestStoreDirectoryError";
  }
}
const refuse = (reason) => {
  throw new InternalTestStoreDirectoryError(reason);
};
/** Per file, the fields whose value is a Store's own identity: the new Store gets its own. */
export const storeOwnReferenceFields = Object.freeze({
  "internal-test-profile.json": [
    "publicStoreReference",
    "lookupEvidenceReference",
    "profileReference",
  ],
  "internal-test-task-queue.json": [
    "queueReference",
    "managerQueueReference",
    "policyReference",
    "escalationPolicyReference",
  ],
  "customer-runtime.json": ["controlReference", "providerAccountReference"],
  "merchant-runtime.json": [
    "deviceReference",
    "pickupLocationReference",
    "providerAccountReference",
  ],
  "business-worker.json": ["providerAccountReference"],
  // v15 2026-11-06: its points sweep and payment finality read the Store's own ledger.
  "dining-exception-worker.json": ["providerAccountReference"],
  "internal-test-receipt-template.json": ["familyReference", "versionReference"],
});
/**
 * The Store's own configuration, rewritten for it. Required ones must exist in the installation;
 * the others are copied when present.
 */
export const storeConfigurationFiles = Object.freeze({
  required: Object.freeze([
    "installation.json",
    "internal-test-profile.json",
    "internal-test-menu.json",
    "internal-test-inventory.json",
    "internal-test-task-queue.json",
    "internal-test-receipt-template.json",
    "customer-runtime.json",
    "merchant-runtime.json",
    "business-worker.json",
    "kitchen-queue-worker.json",
    "dining-exception-worker.json",
  ]),
  optional: Object.freeze([
    "internal-test-merchant.json",
    "internal-test-workflow-Pickup.json",
    "internal-test-workflow-DineIn.json",
    "internal-test-workflow-AdditionalRelease.json",
    "cancellation-workflow-draft-result.json",
    "notification.json",
  ]),
});
/** The installation's keys and passwords the Store's services use, copied byte for byte. */
export const storeSecretFiles = Object.freeze({
  required: Object.freeze([
    "api-password",
    "worker-password",
    "guest-abuse-pepper",
    "internal-test-keys.json",
  ]),
  optional: Object.freeze([
    "internal-test-dining-key",
    "internal-test-qr-key.pem",
    "internal-test-staff-totp.json",
  ]),
});
/** A new merchant's own: never derived from the installation's. */
const merchantOwnFiles = new Set([
  "internal-test-merchant.json",
  "internal-test-workflow-Pickup.json",
  "internal-test-workflow-DineIn.json",
  "internal-test-workflow-AdditionalRelease.json",
  "cancellation-workflow-draft-result.json",
]);
/** A new merchant's keys are its own, created for it (`pilot-qr`, `pilot-dining`), never copied. */
const merchantOwnKeys = new Set([
  "internal-test-dining-key",
  "internal-test-qr-key.pem",
  "internal-test-staff-totp.json",
]);
/** Files that name one Store's dining tables; the new Store has none until staff add them. */
const isTableFile = (name) => /^internal-test-dining-table.*\.json$/u.test(name);
/** Historical copies and records the new Store never had. */
/**
 * The day-end settlement coverage names the installation Store's first closed business day; the
 * new Store's settlement starts on its own first business day without a file (WP-2423
 * settlement-coverage). `pilot-internal-test-store-open.mjs settlement` may record that start.
 */
const isOwnSettlementCoverage = (name) => name === "daily-settlement-coverage.json";
const isHistory = (name) =>
  /\.v\d+-backup\.json$/u.test(name) ||
  /^internal-test-renewal-log\.jsonl$/u.test(name) ||
  name === "stores.json";

/** A stable UUIDv7-shaped reference of the new Store from the setup operation and a label. */
export function storeDirectoryReference(operationReference, label) {
  const digest = createHash("sha256")
    .update("bop-rms/internal-test-store-directory/v1:" + operationReference + ":" + label)
    .digest("hex");
  return (
    operationReference.slice(0, 14) +
    "7" +
    digest.slice(0, 3) +
    "-" +
    ((parseInt(digest.slice(3, 4), 16) & 3) | 8).toString(16) +
    digest.slice(4, 7) +
    "-" +
    digest.slice(7, 19)
  );
}

/** Pure: the new Store's JSON files from the installation's (parsed). */
export function deriveInternalTestStoreFiles(
  files,
  { storeReference, operationReference, stockSiteReference, merchant },
) {
  const profile = files["internal-test-profile.json"];
  const installation = files["installation.json"];
  if (
    installation?.environment !== "InternalTest" ||
    profile?.environment !== "InternalTest" ||
    typeof profile?.binding?.storeReference !== "string" ||
    !UUID_V7.test(storeReference) ||
    !UUID_V7.test(operationReference) ||
    storeReference === profile.binding.storeReference
  )
    return refuse("not-internal-test");
  // Its own stock site (orders reserve stock there); never the installation Store's.
  if (
    typeof stockSiteReference !== "string" ||
    !UUID_V7.test(stockSiteReference) ||
    stockSiteReference === files["internal-test-inventory.json"]?.scope?.stockSiteReference
  )
    return refuse("stock-site-required");
  const primary = profile.binding.storeReference;
  // DEC-MULTI-MERCHANT-ONE-INSTALLATION: a new merchant's first Store: its own Tenant and Brand, tax
  // class and menu wherever the installation's appear, and its own identities for what it sells.
  const merchantValue = new Map(
    merchant === undefined
      ? []
      : [
          [profile.binding.tenantReference, merchant.tenantReference],
          [profile.binding.brandReference, merchant.brandReference],
          [files["internal-test-menu.json"]?.menuReference, merchant.menuReference],
          [
            files["internal-test-menu.json"]?.taxClassificationReference,
            merchant.taxClassificationReference,
          ],
        ],
  );
  const merchantFields =
    merchant === undefined
      ? {}
      : {
          "internal-test-menu.json": ["generationReference", "skuReference", "productReference"],
          "internal-test-inventory.json": ["recipeReference"],
        };
  const derived = new Map();
  const own = (field, value) => {
    const key = field + ":" + value;
    if (!derived.has(key)) derived.set(key, storeDirectoryReference(operationReference, key));
    return derived.get(key);
  };
  const rewrite = (value, field, fields) => {
    if (Array.isArray(value)) return value.map((entry) => rewrite(entry, field, fields));
    if (value !== null && typeof value === "object")
      return Object.fromEntries(
        Object.entries(value).map(([key, entry]) => [key, rewrite(entry, key, fields)]),
      );
    if (value === primary) return storeReference;
    if (merchantValue.has(value)) return merchantValue.get(value);
    if (typeof value === "string" && UUID_V7.test(value) && fields.includes(field))
      return own(field, value);
    return value;
  };
  const result = {};
  const configuration = [...storeConfigurationFiles.required, ...storeConfigurationFiles.optional];
  for (const [name, value] of Object.entries(files)) {
    if (
      !configuration.includes(name) ||
      isTableFile(name) ||
      isHistory(name) ||
      isOwnSettlementCoverage(name) ||
      // Its own workflow releases and staff are written for it (`workflow-release-install`, below).
      (merchant !== undefined && merchantOwnFiles.has(name))
    )
      continue;
    const next = rewrite(value, "", [
      ...(storeOwnReferenceFields[name] ?? []),
      ...(merchantFields[name] ?? []),
    ]);
    if (name === "customer-runtime.json" && Array.isArray(next.diningTableFiles))
      next.diningTableFiles = [];
    result[name] = next;
  }
  const inventory = result["internal-test-inventory.json"];
  if (inventory?.scope) inventory.scope.stockSiteReference = stockSiteReference;
  // The same queue named twice stays one queue.
  const queue = result["internal-test-task-queue.json"];
  if (queue?.exceptionTaskPolicy && queue.queueReference)
    queue.exceptionTaskPolicy.managerQueueReference = queue.queueReference;
  if (merchant !== undefined)
    result["internal-test-merchant.json"] = {
      schemaVersion: 2,
      environment: "InternalTest",
      database: profile.database,
      scope: {
        tenantReference: merchant.tenantReference,
        brandReference: merchant.brandReference,
        storeReference,
      },
      actors: [merchant.owner],
    };
  return Object.freeze(result);
}

/**
 * Writes `stores/<name>/` below the installation directory and lists it in `stores.json`. Refuses
 * outside InternalTest, an existing directory, a name or Store already listed.
 */
export async function issueInternalTestStoreDirectory({
  directory,
  name,
  storeReference,
  operationReference,
  stockSiteReference,
  merchant,
}) {
  if (!NAME.test(name)) return refuse("name-invalid");
  const present = new Set(
    (await readdir(directory, { withFileTypes: true }))
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name),
  );
  const pick = ({ required, optional }) => {
    const missing = required.filter((file) => !present.has(file));
    if (missing.length > 0) return refuse("installation-file-missing");
    return [...required, ...optional.filter((file) => present.has(file))];
  };
  const files = {},
    copies = pick(storeSecretFiles);
  for (const file of [...pick(storeConfigurationFiles), ...copies]) {
    const stat = await lstat(join(directory, file));
    if (stat.isSymbolicLink() || !stat.isFile()) return refuse("symbolic-link");
  }
  for (const file of pick(storeConfigurationFiles))
    files[file] = JSON.parse(await readFile(join(directory, file), "utf8"));
  const derived = deriveInternalTestStoreFiles(files, {
    storeReference,
    operationReference,
    stockSiteReference,
    ...(merchant === undefined ? {} : { merchant }),
  });
  const listPath = join(directory, "stores.json");
  let list = { schemaVersion: 1, stores: [] };
  try {
    list = JSON.parse(await readFile(listPath, "utf8"));
  } catch (error) {
    if (error?.code !== "ENOENT") return refuse("stores-list-invalid");
  }
  const relative = "stores/" + name;
  if (
    list?.schemaVersion !== 1 ||
    !Array.isArray(list.stores) ||
    list.stores.includes(relative) ||
    list.stores.length >= 99
  )
    return refuse("stores-list-invalid");
  for (const other of list.stores) {
    const profile = JSON.parse(
      await readFile(join(directory, other, "internal-test-profile.json"), "utf8"),
    );
    if (profile?.binding?.storeReference === storeReference) return refuse("store-already-served");
  }
  await mkdir(join(directory, "stores"), { recursive: true, mode: 0o700 });
  const target = join(directory, relative);
  try {
    await mkdir(target, { mode: 0o700 });
  } catch {
    return refuse("directory-exists");
  }
  for (const file of copies) {
    if (merchant !== undefined && merchantOwnKeys.has(file)) continue;
    await writeFile(join(target, file), await readFile(join(directory, file)), { mode: 0o600 });
    await chmod(join(target, file), 0o600);
  }
  // The profile last: services refuse to start until it exists.
  const names = Object.keys(derived).sort((a, b) =>
    a === "internal-test-profile.json"
      ? 1
      : b === "internal-test-profile.json"
        ? -1
        : a < b
          ? -1
          : 1,
  );
  for (const file of names)
    await writeFile(join(target, file), JSON.stringify(derived[file], null, 2) + "\n", {
      mode: 0o600,
    });
  // Segment 6: the Store's own TEST payment simulator, empty (never another Store's records),
  // created by the simulator's own initialiser — never a bare file (v15 2026-10-31: a 0-byte one
  // had no tables, and the Store's reconciliation worker could not start). Before the Store is
  // listed, so a Store whose simulator cannot be created is never served.
  await provisionStoreSimulator(target);
  if (merchant !== undefined) await provisionMerchantOwn(directory, target, merchant);
  // Batch 79: appended, so every running Store keeps its place; retired Stores stay listed.
  const next = {
    schemaVersion: 1,
    stores: [...list.stores, relative],
    ...(Array.isArray(list.retired) ? { retired: list.retired } : {}),
  };
  await writeFile(listPath + ".next", JSON.stringify(next, null, 2) + "\n", { mode: 0o600 });
  await rename(listPath + ".next", listPath);
  return Object.freeze({ directory: relative, files: names.length + copies.length + 1 });
}

/**
 * A new merchant's own table and pickup signing keys, through their own initialisers, and its Owner
 * on the installation's TEST-ONLY staff page (a signed-out sign-in is answered by the installation's
 * first Store, which sends them to their own merchant).
 */
async function provisionMerchantOwn(directory, target, merchant) {
  const { createInternalDiningCredentialLoaders } = await import("./pilot-dining-credentials.mjs");
  const { createInternalQrLoaders } = await import("./pilot-qr.mjs");
  const profile = JSON.parse(await readFile(join(target, "internal-test-profile.json"), "utf8"));
  const common = { loadProfile: async () => profile, expectedDatabaseName: profile.database };
  await createInternalDiningCredentialLoaders({
    path: join(target, "internal-test-dining-key"),
  }).provisionInternalDiningCredentials();
  await createInternalQrLoaders({
    ...common,
    file: join(target, "internal-test-qr-key.pem"),
  }).provisionInternalQr();
  // Its Owner's own TEST authenticator; no other merchant's secrets.
  const { provisionInternalStaffTotp } = await import("./pilot-staff-totp.mjs");
  await provisionInternalStaffTotp({ directory: target, selectors: [merchant.owner.selector] });
  const file = join(directory, "internal-test-merchant.json");
  const staff = JSON.parse(await readFile(file, "utf8"));
  if (!staff.actors.some((entry) => entry.selector === merchant.owner.selector)) {
    const nextStaff = { ...staff, actors: [...staff.actors, merchant.owner] };
    await writeFile(file + ".next", JSON.stringify(nextStaff, null, 2) + "\n", { mode: 0o600 });
    await rename(file + ".next", file);
  }
}

/**
 * The Store's TEST payment simulator, through its own initialiser: created when absent, its tables
 * added when missing, never a record removed or changed. Also the repair for a Store directory
 * written before the initialiser ran (`provider`). Development mode (InternalTest) only.
 */
export async function provisionStoreSimulator(storeDirectory) {
  const { loadPilotInstallation } = await import("./pilot-installation.mjs");
  const { createInternalSimulatedProvider } = await import("./pilot-payment-provider.mjs");
  const directory = await realpath(storeDirectory);
  const store = await loadPilotInstallation(directory);
  const simulator = await createInternalSimulatedProvider(
    { provision: true },
    {
      path: join(directory, SIMULATOR),
      loadProfile: store.loadProfile,
      expectedDatabaseName: store.database,
    },
  );
  simulator.close();
  return Object.freeze({ simulator: SIMULATOR, status: "Ready" });
}
