import console from "node:console";
import path from "node:path";
import process from "node:process";
import { setTimeout as delay } from "node:timers/promises";
import { URL, fileURLToPath, pathToFileURL } from "node:url";
import { startWorkerRuntime } from "../../apps/worker/dist/index.js";
import { admitStoresIn } from "./pilot-admitted-stores.mjs";
import { readServedStoresFile } from "./pilot-served-stores.mjs";
import { createServedStoresReconciler, watchServedStores } from "./pilot-served-stores-reload.mjs";
import { startConfiguredBusinessWorker } from "./pilot-business-worker.mjs";
import { createBackgroundPilotResources } from "./pilot-configured-resources.mjs";
import { startPilotDailySettlementWorker } from "./pilot-daily-settlement-worker.mjs";
import { startConfiguredDiningExceptionWorker } from "./pilot-dining-exception-worker.mjs";
import { startConfiguredKitchenWorker } from "./pilot-kitchen-queue-worker.mjs";
import { startPilotReconciliationWorker } from "./pilot-reconciliation-worker.mjs";
import { parsePilotRuntimeDirectory } from "./pilot-service.mjs";
import { reportUnexpected } from "./pilot-unexpected.mjs";
import { startPilotBusinessWorker, startPilotKitchenWorker } from "./pilot-worker-entry.mjs";
import {
  HOSTED_LIVENESS_HEARTBEAT_MS,
  createHostedLivenessWriter,
} from "./pilot-workload-health.mjs";

/**
 * DEC-MULTI-MERCHANT-ONE-INSTALLATION A5: the workers of every Store after the installation's first,
 * in one process and one connection pool. Each Store's memory and connections no longer pay for five
 * processes. One Store's workload failing is logged and restarted on its own; the others carry on.
 * Every service starts for every admitted Store: a Store's day-end settlement worker waits on its
 * own until the Store's first business day has closed (WP-2423), it is never left unstarted.
 */
const RESTART_MS = 30_000,
  STAGGER_MS = 250;
const starters = Object.freeze({
  "business-worker": ({ directory, startRuntime }) =>
    startConfiguredBusinessWorker({
      directory,
      startWorker: (options) => startPilotBusinessWorker({ ...options, startRuntime }),
    }),
  "kitchen-queue-worker": ({ directory, startRuntime }) =>
    startConfiguredKitchenWorker({
      directory,
      startWorker: (options) => startPilotKitchenWorker({ ...options, startRuntime }),
    }),
  "reconciliation-worker": ({ directory, startRuntime }) =>
    startPilotReconciliationWorker({
      directory,
      operational: true,
      providerCaptureReview: true,
      startRuntime,
      createResources: () => createBackgroundPilotResources(directory),
    }),
  "daily-settlement-worker": ({ directory, startRuntime }) =>
    startPilotDailySettlementWorker({
      directory,
      startRuntime,
      createResources: () => createBackgroundPilotResources(directory),
    }),
  "dining-exception-worker": ({ directory, startRuntime }) =>
    startConfiguredDiningExceptionWorker({ directory, startRuntime }),
});

const every = (task, ms) => {
  const timer = globalThis.setInterval(task, ms);
  timer.unref?.();
  return () => globalThis.clearInterval(timer);
};
/**
 * DEC-WORKER-HEALTH-TRUTH (v15 bc7e2965): each Store's workers as this process really has them,
 * in that Store's `store-workers.liveness.json`: `starting` until a first start, `running` once its
 * start succeeded and until it ends, `down` while its start failed or after it ended (since the
 * first failure, through the retries). Written on every change and every 30 s, so the supervisor
 * never reads a worker that refused to start as running.
 */
export function createStoreWorkersWorkload({
  directory,
  stores,
  services = starters,
  wait = delay,
  report = reportUnexpected,
  restartMs = RESTART_MS,
  staggerMs = STAGGER_MS,
  liveness = (storeDirectory) => createHostedLivenessWriter(storeDirectory),
  heartbeatMs = HOSTED_LIVENESS_HEARTBEAT_MS,
  repeat = every,
  now = Date.now,
}) {
  // Batch 81: reporting and liveness never end a Store's supervision, however they fail.
  const tell = (...args) => {
    try {
      report(...args);
    } catch {
      // The log is unwritable; supervision goes on and the liveness file still says the truth.
    }
  };
  const stopping = new globalThis.AbortController();
  const running = new Set();
  // Batch 79 (store-hot-reload): each Store's own stop, so one Store leaves service while the
  // others keep running.
  const createState = (relative) => ({
    write: liveness(path.join(directory, relative)),
    services: {},
    stopping: new globalThis.AbortController(),
    tasks: [],
  });
  const states = new Map(stores.map((relative) => [relative, createState(relative)]));
  const publish = (relative) => {
    const store = states.get(relative);
    try {
      store?.write({ ...store.services });
    } catch (error) {
      tell("STORE_WORKLOAD_LIVENESS_UNAVAILABLE", error, { store: relative });
    }
  };
  const ended = (store) => stopping.signal.aborted || store.stopping.signal.aborted;
  const mark = (relative, service, state) => {
    const store = states.get(relative);
    if (store === undefined || ended(store)) return;
    if (store.services[service]?.state === state) return;
    store.services[service] = { state, since: new Date(now()).toISOString() };
    publish(relative);
  };
  let stopHeartbeat = () => undefined;
  const pause = (ms, signal) => wait(ms, undefined, { signal }).catch(() => undefined);
  let finished;
  const completion = new Promise((resolve) => {
    finished = resolve;
  });
  async function supervise(relative, service, start, store) {
    const storeDirectory = path.join(directory, relative);
    const details = { store: relative + ":" + service };
    const signal = globalThis.AbortSignal.any([stopping.signal, store.stopping.signal]);
    while (!signal.aborted) {
      let workload = null;
      // A worker's start reports its own failure on the process; this process keeps serving.
      const exitCode = process.exitCode;
      try {
        await start({
          directory: storeDirectory,
          startRuntime: async (options) => {
            workload = options.workload;
          },
        });
      } catch (error) {
        tell("STORE_WORKLOAD_START_UNAVAILABLE", error, details);
      }
      process.exitCode = exitCode;
      if (workload === null) {
        mark(relative, service, "down");
        tell("STORE_WORKLOAD_START_UNAVAILABLE", Error("STORE_WORKLOAD_NOT_STARTED"), details);
        await pause(restartMs, signal);
        continue;
      }
      running.add(workload);
      try {
        await workload.start();
        mark(relative, service, "running");
        await Promise.race([
          ...(workload.completion === undefined ? [] : [workload.completion]),
          new Promise((resolve) => signal.addEventListener("abort", resolve)),
        ]);
      } catch (error) {
        tell("STORE_WORKLOAD_FAILED", error, details);
      }
      running.delete(workload);
      mark(relative, service, "down");
      // Batch 81: a stop that throws at once is the same failure as one that rejects.
      await Promise.resolve()
        .then(() => workload.stop())
        .catch((error) => tell("STORE_WORKLOAD_FAILED", error, details));
      if (signal.aborted) break;
      tell("STORE_WORKLOAD_FAILED", Error("STORE_WORKLOAD_ENDED"), details);
      await pause(restartMs, signal);
    }
  }
  /**
   * Batch 81 (shared-process-resilience): whatever breaks one Store's job, even its supervision
   * loop itself, is reported as that job's failure, marked down and started again after the same
   * pause. Its promise never rejects: an unawaited rejection ended the loop for good (the job was
   * never restarted) and, unhandled, ends the whole process with every other Store's work.
   */
  async function keepSupervising(relative, service, start, store) {
    const details = { store: relative + ":" + service };
    const signal = globalThis.AbortSignal.any([stopping.signal, store.stopping.signal]);
    while (!signal.aborted) {
      try {
        await supervise(relative, service, start, store);
        return;
      } catch (error) {
        tell("STORE_WORKLOAD_FAILED", error, details);
        mark(relative, service, "down");
        await pause(restartMs, signal);
      }
    }
  }
  let started = false;
  const launch = (relative, store, offset = 0) => {
    const at = new Date(now()).toISOString();
    for (const service of Object.keys(services))
      store.services[service] = { state: "starting", since: at };
    publish(relative);
    let order = offset;
    for (const [service, start] of Object.entries(services)) {
      const position = order++;
      store.tasks.push(
        pause(position * staggerMs, store.stopping.signal).then(() =>
          ended(store) ? undefined : keepSupervising(relative, service, start, store),
        ),
      );
    }
    return order;
  };
  return Object.freeze({
    completion,
    async start() {
      started = true;
      stopHeartbeat = repeat(() => {
        if (!stopping.signal.aborted) for (const relative of states.keys()) publish(relative);
      }, heartbeatMs);
      let order = 0;
      for (const [relative, store] of states) order = launch(relative, store, order);
    },
    /** Batch 79: a Store opened while running; its workers start now, the others carry on. */
    addStore(relative) {
      if (stopping.signal.aborted || states.has(relative)) return false;
      const store = createState(relative);
      states.set(relative, store);
      if (started) launch(relative, store);
      return true;
    },
    /** Batch 79: a Store no longer served; its workers stop cleanly, the others carry on. */
    async removeStore(relative) {
      const store = states.get(relative);
      if (store === undefined) return false;
      store.stopping.abort();
      await Promise.allSettled(store.tasks);
      states.delete(relative);
      return true;
    },
    stores: () => Object.freeze([...states.keys()]),
    async stop() {
      stopping.abort();
      stopHeartbeat();
      await Promise.allSettled([...states.values()].flatMap((store) => store.tasks));
      finished("stopped");
    },
  });
}

/**
 * Batch 79 (store-hot-reload): the shared process follows stores.json (pilot-served-stores-reload):
 * a Store listed (and within the role's connections) gets its workers, a retired one has them
 * stopped, the others are never touched; a bad file is refused and the running Stores kept.
 */
export function followServedStores({
  directory,
  workload,
  file,
  stores,
  admit = (relatives) => admitStoresIn(directory, relatives),
  watch = watchServedStores,
  signal,
}) {
  const reconciler = createServedStoresReconciler({
    directory,
    service: "store-workers",
    admit,
    attach: async ({ relative }) => workload.addStore(relative),
    detach: async ({ relative }) => workload.removeStore(relative),
  });
  reconciler.seed({ file, admitted: stores, started: stores });
  return { reconciler, stop: watch(reconciler, { signal }) };
}
/**
 * Batch 81 (shared-process-resilience): the process every Store after the first shares. A promise
 * one Store's job left unhandled is logged by its code and the process carries on: Node's default
 * ends the process, and with it every other Store's work, for one Store's stray failure. The job it
 * came from keeps its own health heartbeat, so a job that really stopped is still named by the
 * supervisor. An exception thrown outside any job leaves the process in an unknown state: it is
 * logged and the process ends, and the supervisor starts a new one within seconds and reports the
 * restart on the root board.
 */
export function installStoreWorkersCrashGuards({
  target = process,
  report = reportUnexpected,
  exit = (code) => process.exit(code),
} = {}) {
  const rejected = (reason) => {
    try {
      report("STORE_WORKERS_UNHANDLED_REJECTION", reason);
    } catch {
      // Logging failed; the process still keeps serving every Store.
    }
  };
  const thrown = (error) => {
    try {
      report("STORE_WORKERS_UNCAUGHT_EXCEPTION", error);
      console.error("STORE_WORKERS_UNCAUGHT_EXCEPTION");
    } finally {
      exit(1);
    }
  };
  target.on("unhandledRejection", rejected);
  target.on("uncaughtException", thrown);
  return () => {
    target.off("unhandledRejection", rejected);
    target.off("uncaughtException", thrown);
  };
}
export function parseStoreWorkersArguments(args) {
  if (!Array.isArray(args) || args.length !== 1 || typeof args[0] !== "string")
    throw Error("STORE_WORKERS_ARGUMENT_INVALID");
  return parsePilotRuntimeDirectory(args[0]);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  installStoreWorkersCrashGuards();
  try {
    const runtimeDirectory = parseStoreWorkersArguments(process.argv.slice(2));
    const directory = path.join(
      fileURLToPath(new URL("../../", import.meta.url)),
      runtimeDirectory,
    );
    const file = await readServedStoresFile(directory);
    const stores = await admitStoresIn(
      directory,
      file.active.map((entry) => entry.relative),
    );
    const workload = createStoreWorkersWorkload({ directory, stores });
    await startWorkerRuntime({ workload });
    // Batch 79 (store-hot-reload): a Store opened or retired in stores.json while running.
    const following = new globalThis.AbortController();
    void workload.completion.then(() => following.abort());
    followServedStores({ directory, workload, file, stores, signal: following.signal });
  } catch (error) {
    reportUnexpected("STORE_WORKERS_START_UNAVAILABLE", error);
    console.error("STORE_WORKERS_START_UNAVAILABLE");
    process.exitCode = 1;
  }
}
