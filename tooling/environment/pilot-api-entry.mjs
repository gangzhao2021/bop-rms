import console from "node:console";
import process from "node:process";
import path from "node:path";
import { URL, fileURLToPath, pathToFileURL } from "node:url";
import { parsePilotRuntimeDirectory } from "./pilot-service.mjs";
import { createConfiguredPilotApiRuntime } from "./pilot-customer-composition.mjs";
import { startApiRuntime } from "../../apps/api/dist/server.js";
import { isPilotRuntime } from "./pilot-environment.mjs";
import { admitStoresIn } from "./pilot-admitted-stores.mjs";
import { readServedStoresFile, servedStoreApiPort } from "./pilot-served-stores.mjs";
import { createServedStoresReconciler, watchServedStores } from "./pilot-served-stores-reload.mjs";
import { reportUnexpected } from "./pilot-merchant-pickup.mjs";

/**
 * Another Store's API in this process: it listens; the process signals stop it with the first one.
 * Batch 79: answers its own stop, for a Store retired while running (its listener and the signal
 * handlers go; its resources are closed by its own shutdown).
 */
export async function startStoreApiRuntime(runtime, { on = process } = {}) {
  try {
    await runtime.listen();
  } catch (error) {
    await runtime.shutdown("SIGTERM").catch(() => undefined);
    throw error;
  }
  const handlers = ["SIGINT", "SIGTERM"].map((signal) => {
    const handler = () => void runtime.shutdown(signal).catch(() => undefined);
    on.once(signal, handler);
    return [signal, handler];
  });
  return async () => {
    for (const [signal, handler] of handlers) on.removeListener(signal, handler);
    await runtime.shutdown("SIGTERM");
  };
}
/**
 * Batch 79 (store-hot-reload): the other Stores' APIs follow stores.json while running: a Store
 * listed (and within the role's connections) starts on its own port (4301 + its place in the
 * list), a retired one stops; a bad file is refused and every running Store keeps serving.
 */
export async function startServedStoreApis(
  dir,
  {
    readFile = readServedStoresFile,
    admit = admitStoresIn,
    createRuntime = createConfiguredPilotApiRuntime,
    startStore = startStoreApiRuntime,
    report = reportUnexpected,
    watch = watchServedStores,
    signal,
  } = {},
) {
  const stops = new Map();
  const attach = async ({ relative, slot }) => {
    try {
      stops.set(
        relative,
        await startStore(
          await createRuntime(path.join(dir, relative), { port: servedStoreApiPort(slot) }),
        ),
      );
      return true;
    } catch (error) {
      report("PILOT_API_STORE_UNAVAILABLE", error, { store: relative });
      return false;
    }
  };
  const file = await readFile(dir);
  const admitted = await admit(
    dir,
    file.active.map((entry) => entry.relative),
  );
  // DEC-BRAND-MULTI-STORE-ONE-INSTALLATION: each other Store this installation serves has its
  // own customer API on its own local port, in this same process. One that cannot start is logged
  // (its code) and tried again later; the others keep serving (v15 2026-10-31).
  const started = [],
    failed = [];
  for (const entry of file.active)
    if (admitted.includes(entry.relative))
      ((await attach(entry)) ? started : failed).push(entry.relative);
  const reconciler = createServedStoresReconciler({
    directory: dir,
    service: "api",
    read: () => readFile(dir),
    admit: (relatives) => admit(dir, relatives),
    attach,
    detach: async ({ relative }) => {
      const stop = stops.get(relative);
      stops.delete(relative);
      await stop?.();
    },
  });
  reconciler.seed({ file, admitted, started, failed });
  return { reconciler, stop: watch(reconciler, { signal }) };
}
export function parsePilotApiArguments(args) {
  if (!Array.isArray(args) || args.length !== 1 || typeof args[0] !== "string")
    throw Error("PILOT_API_ARGUMENT_INVALID");
  return parsePilotRuntimeDirectory(args[0]);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (!isPilotRuntime() || process.env.PORT !== "4300")
      throw Error("PILOT_API_ENVIRONMENT_INVALID");
    const dir = path.join(
      fileURLToPath(new URL("../../", import.meta.url)),
      parsePilotApiArguments(process.argv.slice(2)),
    );
    startApiRuntime(await createConfiguredPilotApiRuntime(dir, { port: 4300 }));
    const following = new globalThis.AbortController();
    for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => following.abort());
    await startServedStoreApis(dir, { signal: following.signal });
  } catch (error) {
    reportUnexpected("PILOT_API_START_UNAVAILABLE", error);
    console.error("PILOT_API_START_UNAVAILABLE");
    process.exitCode = 1;
  }
}
