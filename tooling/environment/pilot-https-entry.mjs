import console from "node:console";
import process from "node:process";
import path from "node:path";
import { URL, fileURLToPath, pathToFileURL } from "node:url";
import { loadPilotInstallation } from "./pilot-installation.mjs";
import { createConfiguredPilotResources } from "./pilot-configured-resources.mjs";
import { composeCustomerDependencies } from "./pilot-customer-composition.mjs";
import { composeConfiguredMerchant } from "./pilot-merchant-composition.mjs";
import { createInternalQrLoaders } from "./pilot-qr.mjs";
import { startInternalCustomerServer } from "./pilot-customer-server.mjs";
import { parsePilotRuntimeDirectory } from "./pilot-service.mjs";
import { loadPilotHosting } from "./pilot-hosting.mjs";
import { isPilotRuntime } from "./pilot-environment.mjs";
export { loadServedStoreDirectories } from "./pilot-served-stores.mjs";
import { admitStoresIn } from "./pilot-admitted-stores.mjs";
import {
  gatherStorePhotos,
  installationMediaDirectory,
  readServedStoresFile,
  servedStoreApiPort,
} from "./pilot-served-stores.mjs";
import { createServedStoresReconciler, watchServedStores } from "./pilot-served-stores-reload.mjs";
import { reportUnexpected } from "./pilot-merchant-pickup.mjs";
export function parsePilotHttpsArguments(args) {
  if (!Array.isArray(args) || args.length !== 1 || typeof args[0] !== "string")
    throw Error("PILOT_HTTPS_ARGUMENT_INVALID");
  return parsePilotRuntimeDirectory(args[0]);
}
export async function startConfiguredPilotHttps(
  directory,
  {
    loadInstallation = loadPilotInstallation,
    createResources = createConfiguredPilotResources,
    composeCustomer = composeCustomerDependencies,
    composeMerchant = composeConfiguredMerchant,
    createQr = createInternalQrLoaders,
    startServer = startInternalCustomerServer,
    loadHosting = loadPilotHosting,
    readStores = readServedStoresFile,
    admit = admitStoresIn,
    watch = watchServedStores,
  } = {},
) {
  const installation = await loadInstallation(directory),
    customerConfig = await installation.loadCustomerRuntime(),
    merchantConfig = await installation.loadMerchantRuntime();
  if (
    Object.entries(customerConfig.scope).some(([key, value]) => merchantConfig.scope[key] !== value)
  )
    throw Error("PILOT_HTTPS_SCOPE_CHANGED");
  const customer = composeCustomer(
    directory,
    installation,
    customerConfig,
    await loadHosting(directory),
  );
  const merchant = composeMerchant(
    directory,
    installation,
    merchantConfig,
    customerConfig,
    customer,
  );
  const qr = createQr({
    file: path.join(directory, "internal-test-qr-key.pem"),
    loadProfile: installation.loadProfile,
    expectedDatabaseName: installation.database,
  });
  // WP-2423 Q11: the DEMO launcher opens each listed table's current issued code (DIN-TABLE-LIST).
  const diningEntries = await Promise.all(
    customerConfig.diningTableFiles.map(async (name, index) => {
      const table = await installation.loadCustomerData(name);
      return {
        selector: "table-" + (index + 1),
        label: table.label,
        tableReference: table.tableReference,
      };
    }),
  );
  // DEC-BRAND-MULTI-STORE-ONE-INSTALLATION: the other Stores this installation serves, each a
  // complete Store runtime directory of the same database (absent: one Store).
  // DEC-MULTI-MERCHANT-ONE-INSTALLATION: each of its own Tenant and Brand.
  // v15 2026-10-31: one Store that cannot be loaded never stops the others; it is logged (its
  // code) and not served. Batch 79 (store-hot-reload): it is tried again while running, and a
  // Store opened or retired in stores.json is served or no longer served without a restart.
  const describeStore = async ({ relative, slot }) => {
    const storeDirectory = path.join(directory, relative);
    const storeInstallation = await loadInstallation(storeDirectory),
      storeCustomerConfig = await storeInstallation.loadCustomerRuntime(),
      storeMerchantConfig = await storeInstallation.loadMerchantRuntime();
    if (
      storeInstallation.database !== installation.database ||
      storeCustomerConfig.scope.storeReference === customerConfig.scope.storeReference ||
      Object.entries(storeCustomerConfig.scope).some(
        ([key, value]) => storeMerchantConfig.scope[key] !== value,
      )
    )
      throw Error("PILOT_HTTPS_SCOPE_CHANGED");
    const storeCustomer = composeCustomer(
      storeDirectory,
      storeInstallation,
      storeCustomerConfig,
      await loadHosting(directory),
    );
    // 2026-11-01: its own pickup link (`/#pickup=<public Store reference>`), signed with its
    // own copy of the TEST-ONLY QR key for its own public Store reference.
    const storeQr = createQr({
      file: path.join(storeDirectory, "internal-test-qr-key.pem"),
      loadProfile: storeInstallation.loadProfile,
      expectedDatabaseName: installation.database,
    });
    return {
      storeReference: storeCustomerConfig.scope.storeReference,
      // 2026-11-01: its own guest payment stack (its simulator, checkout and terminal).
      customer: storeCustomer,
      loadPickupQr: async () => {
        const storeProfile = await storeInstallation.loadProfile();
        return {
          publicStoreReference: storeProfile.binding.publicStoreReference,
          qr: await storeQr.loadInternalPickupQr(storeProfile),
        };
      },
      // Its customer API's local port, by its place in stores.json (pilot-api-entry).
      apiPort: servedStoreApiPort(slot),
      createInternalMerchant: composeMerchant(
        storeDirectory,
        storeInstallation,
        storeMerchantConfig,
        storeCustomerConfig,
        storeCustomer,
      ),
      createInternalTestResources: async () => {
        const r = await createResources(storeDirectory);
        if (
          Object.entries(storeCustomerConfig.scope).some(
            ([key, value]) => r.publicProfile.binding[key] !== value,
          )
        ) {
          await r.close();
          throw Error("PILOT_HTTPS_SCOPE_CHANGED");
        }
        return r;
      },
    };
  };
  const file = await readStores(directory);
  const admitted = await admit(
    directory,
    file.active.map((entry) => entry.relative),
  );
  const additionalStores = [],
    described = new Map();
  const failed = [];
  for (const entry of file.active) {
    if (!admitted.includes(entry.relative)) continue;
    try {
      const store = await describeStore(entry);
      additionalStores.push(store);
      described.set(entry.relative, store.storeReference);
    } catch (error) {
      reportUnexpected("PILOT_HTTPS_STORE_UNAVAILABLE", error, { store: entry.relative });
      failed.push(entry.relative);
    }
  }
  // A retired Store's public reference, from its own directory (unreadable: not known, so its
  // codes are answered as a Store not served now).
  const retiredCodes = async (retired) => {
    const codes = [];
    for (const relative of retired)
      try {
        const profile = await (
          await loadInstallation(path.join(directory, relative))
        ).loadProfile();
        if (typeof profile?.binding?.publicStoreReference === "string")
          codes.push(profile.binding.publicStoreReference);
      } catch {
        // Not known: treated as any Store not served now.
      }
    return codes;
  };
  let control = null;
  // WP-2423 M73: photos an added Store kept in its own directory are served from the shared one.
  // Counts only; a copy that fails leaves the photo where it is and never stops the service.
  await gatherStorePhotos(directory).then(
    (counts) => {
      if (counts.copied > 0 || counts.refused > 0)
        console.info(
          `pilot photos: ${counts.copied} copied to the shared directory, ${counts.refused} not matching their name`,
        );
    },
    (error) => console.warn("pilot photos: not gathered (" + (error?.code ?? "error") + ")"),
  );
  const server = await startServer({
    ...customer,
    additionalStores,
    // M02: several Stores in stores.json, even when one of them was refused or could not load
    // (batch 79: or retired, so its codes are refused rather than taken by this Store).
    multiStore: file.stores.length > 0,
    // Batch 34: every other Store stores.json names, served or not.
    configuredAdditionalStores: file.active.length,
    // Batch 79: retired Stores' codes are refused, never "try again".
    retiredPublicStores: await retiredCodes(file.retired),
    onStoresControl: (value) => {
      control = value;
    },
    createInternalMerchant: merchant,
    loadInternalPickupQr: qr.loadInternalPickupQr,
    diningEntries,
    loadProfile: installation.loadProfile,
    // WP-2423 menu descriptions and photos: product photo sizes (pilot storage adapter).
    productImageDirectory: installationMediaDirectory(directory),
    keyFile: path.join(directory, "customer-tls-key.pem"),
    certificateFile: path.join(directory, "customer-tls-cert.pem"),
    createInternalTestResources: async () => {
      const r = await createResources(directory);
      if (
        Object.entries(customerConfig.scope).some(
          ([key, value]) => r.publicProfile.binding[key] !== value,
        )
      ) {
        await r.close();
        throw Error("PILOT_HTTPS_SCOPE_CHANGED");
      }
      return r;
    },
  });
  if (control !== null) {
    // Batch 79 (store-hot-reload): from here on the entry follows stores.json.
    const servedNow = new Set(control.served());
    const started = [...described].filter(([, store]) => servedNow.has(store)).map(([r]) => r);
    // The file taken last: whether a Store leaving now was retired in it, or only no longer fits
    // the database role's connections (its codes stay a retryable outage, never a refusal).
    let taken = file;
    const reconciler = createServedStoresReconciler({
      directory,
      service: "https",
      read: () => readStores(directory),
      admit: (relatives) => admit(directory, relatives),
      onAccepted: async (next) => {
        taken = next;
        await control.configure({
          configuredStores: next.active.length,
          multiStore: next.stores.length > 0,
          retiredPublicStores: await retiredCodes(next.retired),
        });
      },
      attach: async (entry) => {
        let store;
        try {
          store = await describeStore(entry);
        } catch (error) {
          reportUnexpected("PILOT_HTTPS_STORE_UNAVAILABLE", error, { store: entry.relative });
          return false;
        }
        if (!(await control.openStore(store))) return false;
        described.set(entry.relative, store.storeReference);
        return true;
      },
      detach: async ({ relative }) => {
        const storeReference = described.get(relative);
        described.delete(relative);
        if (storeReference !== undefined)
          await control.retireStore(storeReference, {
            retired: taken.retired.includes(relative),
          });
      },
    });
    reconciler.seed({
      file,
      admitted,
      started,
      failed: admitted.filter((relative) => !started.includes(relative)),
    });
    const following = new globalThis.AbortController();
    server.once?.("close", () => following.abort());
    watch(reconciler, { signal: following.signal });
  }
  return server;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    // DEC-PILOT-RUNTIME-ENVIRONMENT: InternalTest or a Pilot Store process; nothing else.
    if (!isPilotRuntime()) throw Error("PILOT_HTTPS_ENVIRONMENT_INVALID");
    const dir = path.join(
      fileURLToPath(new URL("../../", import.meta.url)),
      parsePilotHttpsArguments(process.argv.slice(2)),
    );
    await startConfiguredPilotHttps(dir);
  } catch (error) {
    // The real cause as a code (never message text, paths or secrets), then the fixed line.
    reportUnexpected("PILOT_HTTPS_START_UNAVAILABLE", error);
    console.error("PILOT_HTTPS_START_UNAVAILABLE");
    process.exitCode = 1;
  }
}
