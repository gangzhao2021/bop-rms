import process from "node:process";
import { setTimeout, clearTimeout } from "node:timers";
import { expect, it, vi } from "vitest";
import { spawnSync } from "node:child_process";
import { URL, fileURLToPath } from "node:url";
import {
  createStoreWorkersWorkload,
  installStoreWorkersCrashGuards,
  parseStoreWorkersArguments,
} from "./pilot-store-workers.mjs";
import { startPilotDiningExceptionWorker } from "./pilot-dining-exception-worker.mjs";

// Health files are written under /proc identities (Linux); here only their snapshots are kept.
const health = vi.hoisted(() => []);
vi.mock("./pilot-workload-health.mjs", async (importOriginal) => ({
  ...(await importOriginal()),
  createPilotWorkloadHealthObserver: (_directory, component) => (snapshot) =>
    health.push({ component, state: snapshot.state }),
}));

const quick = (ms, _value, { signal } = {}) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(Error("aborted"));
    const timer = setTimeout(resolve, Math.min(ms, 1));
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(Error("aborted"));
    });
  });
const settle = async (until) => {
  for (let i = 0; i < 500 && !until(); i += 1) await new Promise((r) => setTimeout(r, 2));
  expect(until()).toBe(true);
};
const workload = (log, name) => {
  let end;
  const completion = new Promise((resolve) => {
    end = resolve;
  });
  return {
    end,
    completion,
    start: vi.fn(async () => log.push("start " + name)),
    stop: vi.fn(async () => log.push("stop " + name)),
  };
};
const options = (services, overrides = {}) => ({
  directory: "/install",
  stores: ["stores/a", "stores/b"],
  services,
  wait: quick,
  report: vi.fn(),
  liveness: () => () => undefined,
  ...overrides,
});
/** What each Store's liveness file last said, and every write. */
const livenessRecorder = () => {
  const latest = {},
    writes = [],
    history = [];
  return {
    latest,
    writes,
    history,
    liveness: (directory) => (services) => {
      latest[directory] = services;
      writes.push(directory);
      history.push({ directory, services });
    },
  };
};

it("runs each Store's workers from that Store's directory and stops them all", async () => {
  const log = [],
    seen = [];
  const host = createStoreWorkersWorkload(
    options({
      "kitchen-queue-worker": async ({ directory, startRuntime }) => {
        seen.push(directory);
        await startRuntime({ workload: workload(log, directory) });
      },
    }),
  );
  await host.start();
  await settle(() => log.length === 2);
  expect(seen.sort()).toEqual(["/install/stores/a", "/install/stores/b"]);
  await host.stop();
  expect(await host.completion).toBe("stopped");
  expect(log.filter((line) => line.startsWith("stop"))).toHaveLength(2);
});

it("one Store's workload failing restarts on its own; the other is untouched", async () => {
  const log = [],
    started = { "/install/stores/a": [], "/install/stores/b": [] };
  const report = vi.fn();
  const host = createStoreWorkersWorkload(
    options(
      {
        "business-worker": async ({ directory, startRuntime }) => {
          const made = workload(log, directory);
          started[directory].push(made);
          await startRuntime({ workload: made });
        },
      },
      { report },
    ),
  );
  await host.start();
  await settle(
    () => started["/install/stores/a"].length === 1 && started["/install/stores/b"].length === 1,
  );
  started["/install/stores/a"][0].end("failed");
  await settle(() => started["/install/stores/a"].length === 2);
  expect(started["/install/stores/a"][0].stop).toHaveBeenCalledOnce();
  expect(started["/install/stores/b"]).toHaveLength(1);
  expect(started["/install/stores/b"][0].stop).not.toHaveBeenCalled();
  expect(report.mock.calls[0][2]).toEqual({ store: "stores/a:business-worker" });
  await host.stop();
});

it("a Store that can't start is logged and retried, without marking the process failed", async () => {
  const report = vi.fn(),
    log = [];
  let attempts = 0;
  const host = createStoreWorkersWorkload(
    options(
      {
        "business-worker": async ({ directory, startRuntime }) => {
          if (directory.endsWith("/a")) {
            attempts += 1;
            // A worker's start reports its failure on the process and returns.
            process.exitCode = 1;
            return;
          }
          await startRuntime({ workload: workload(log, directory) });
        },
      },
      { report },
    ),
  );
  await host.start();
  await settle(() => attempts >= 2 && log.length === 1);
  expect(process.exitCode).toBeUndefined();
  await host.stop();
  expect(report.mock.calls[0][2]).toEqual({ store: "stores/a:business-worker" });
});

// WP-2423 (settlement-coverage): no Store waits for a coverage file nobody writes; the worker
// itself waits until the Store's first business day has closed.
it("a Store's settlement worker starts on the first pass, with no coverage file", async () => {
  const log = [];
  const host = createStoreWorkersWorkload(
    options(
      {
        "daily-settlement-worker": async ({ directory, startRuntime }) => {
          await startRuntime({ workload: workload(log, directory) });
        },
      },
      { stores: ["stores/a"], directory: "/no-such-install" },
    ),
  );
  await host.start();
  await settle(() => log.length === 1);
  expect(log).toEqual(["start /no-such-install/stores/a"]);
  await host.stop();
});

it("takes one runtime directory", () => {
  expect(parseStoreWorkersArguments([".local/pilot-v15"])).toBe(".local/pilot-v15");
  expect(() => parseStoreWorkersArguments([])).toThrow("STORE_WORKERS_ARGUMENT_INVALID");
});

// v15 2026-11-06 (points-sweep): the dining-exception worker's recovery and points sweep reach the
// Stores' shared process as the one workload it keeps; both run at each Store.
it("hosts a Store's dining-exception worker, its recovery and its points sweep, as one workload", async () => {
  const recover = vi.fn(async () => ({ projectedCount: 0, scanComplete: true }));
  const settlePoints = vi.fn(async () => 0);
  const close = vi.fn(async () => undefined);
  const report = vi.fn();
  const host = createStoreWorkersWorkload(
    options(
      {
        "dining-exception-worker": ({ directory, startRuntime }) =>
          startPilotDiningExceptionWorker({
            directory,
            startRuntime,
            providerAccountReference: "provider",
            createResources: async () => ({ close, publicProfile: { binding: {} } }),
            createRecovery: () => recover,
            createMemberSweep: async () => ({
              settlePoints,
              expirePoints: async () => ({ notified: 0, expired: 0 }),
            }),
          }),
      },
      { stores: ["stores/a"], report },
    ),
  );
  await host.start();
  await settle(() => recover.mock.calls.length > 0 && settlePoints.mock.calls.length > 0);
  expect(report).not.toHaveBeenCalled();
  expect(health.map((entry) => entry.component)).toContain("dining-exception-member-points");
  await host.stop();
  expect(close).toHaveBeenCalledOnce();
});

// DEC-WORKER-HEALTH-TRUTH (v15 bc7e2965): six Stores' dining-exception workers refused to start for
// about 5 hours while everything read as running. The shared process now says, per Store, which of
// its workers has really started.
it("a Store worker that refuses to start is down until a start succeeds, and down again when it ends", async () => {
  const recorder = livenessRecorder();
  let clock = Date.parse("2026-11-11T10:00:00.000Z");
  let refusals = 3;
  const made = [];
  const host = createStoreWorkersWorkload(
    options(
      {
        "dining-exception-worker": async ({ startRuntime }) => {
          clock += 1000;
          if (refusals > 0) {
            refusals -= 1;
            // As the real worker does: its start fails, it reports and returns with no workload.
            process.exitCode = 1;
            return;
          }
          const one = workload([], "dining");
          made.push(one);
          await startRuntime({ workload: one });
        },
        "kitchen-queue-worker": async ({ startRuntime }) => {
          await startRuntime({ workload: workload([], "kitchen") });
        },
      },
      { stores: ["stores/a"], liveness: recorder.liveness, now: () => clock },
    ),
  );
  const dining = () => recorder.latest["/install/stores/a"]?.["dining-exception-worker"];
  await host.start();
  await settle(() => dining()?.state === "down");
  const downSince = dining().since;
  // Retried: still down, since the first failure (not reset by each new attempt).
  await settle(() => refusals === 0);
  expect(dining().state === "down" || dining().state === "running").toBe(true);
  await settle(() => dining()?.state === "running");
  expect(downSince).toBe("2026-11-11T10:00:01.000Z");
  expect(recorder.latest["/install/stores/a"]["kitchen-queue-worker"].state).toBe("running");
  // The worker ends by itself: down, not running, until its restart has started.
  const seen = recorder.history.length;
  made[0].end("failed");
  await settle(() => made.length === 2 && dining()?.state === "running");
  expect(
    recorder.history
      .slice(seen)
      .map(({ services }) => services["dining-exception-worker"].state)
      .filter((state, i, all) => state !== all[i - 1]),
  ).toEqual(["down", "running"]);
  await host.stop();
});

it("every Store's liveness is written at start, before any worker has started, and kept fresh", async () => {
  const recorder = livenessRecorder();
  let beat = null;
  const host = createStoreWorkersWorkload(
    options(
      {
        "business-worker": async () => new Promise(() => undefined),
      },
      {
        liveness: recorder.liveness,
        repeat: (task, ms) => {
          beat = { task, ms };
          return () => {
            beat = null;
          };
        },
      },
    ),
  );
  await host.start();
  expect(recorder.latest).toEqual({
    "/install/stores/a": { "business-worker": { state: "starting", since: expect.any(String) } },
    "/install/stores/b": { "business-worker": { state: "starting", since: expect.any(String) } },
  });
  expect(beat.ms).toBe(30_000);
  const before = recorder.writes.length;
  beat.task();
  expect(recorder.writes.length).toBe(before + 2);
  const stopping = host.stop();
  // Stopping clears the heartbeat; nothing claims a stopped worker is running.
  expect(beat).toBeNull();
  await Promise.race([stopping, new Promise((r) => setTimeout(r, 20))]);
});

it("batch 79: a Store opened while running gets its workers; a retired one stops alone", async () => {
  const log = [],
    started = {};
  const recorder = livenessRecorder();
  const host = createStoreWorkersWorkload(
    options(
      {
        "business-worker": async ({ directory, startRuntime }) => {
          const made = workload(log, directory);
          (started[directory] ??= []).push(made);
          await startRuntime({ workload: made });
        },
      },
      { stores: ["stores/a"], liveness: recorder.liveness },
    ),
  );
  await host.start();
  await settle(() => started["/install/stores/a"]?.length === 1);
  // Opened: its workers start now, from its own directory, and it says so in its own file.
  expect(host.addStore("stores/new")).toBe(true);
  expect(host.addStore("stores/new")).toBe(false);
  await settle(() => started["/install/stores/new"]?.length === 1);
  expect(recorder.latest["/install/stores/new"]["business-worker"].state).toBe("running");
  expect(host.stores()).toEqual(["stores/a", "stores/new"]);
  // Retired: only its workers stop, and it is no longer published or restarted.
  expect(await host.removeStore("stores/new")).toBe(true);
  expect(started["/install/stores/new"][0].stop).toHaveBeenCalledOnce();
  expect(started["/install/stores/a"][0].stop).not.toHaveBeenCalled();
  expect(host.stores()).toEqual(["stores/a"]);
  const writes = recorder.writes.length;
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(recorder.writes.slice(writes)).not.toContain("/install/stores/new");
  expect(started["/install/stores/new"]).toHaveLength(1);
  expect(await host.removeStore("stores/new")).toBe(false);
  await host.stop();
  expect(started["/install/stores/a"][0].stop).toHaveBeenCalledOnce();
  // Stopped: nothing more is opened.
  expect(host.addStore("stores/late")).toBe(false);
});

it("batch 79: a Store listed before the start runs with the others", async () => {
  const seen = [];
  const host = createStoreWorkersWorkload(
    options(
      {
        "kitchen-queue-worker": async ({ directory, startRuntime }) => {
          seen.push(directory);
          await startRuntime({ workload: workload([], directory) });
        },
      },
      { stores: [] },
    ),
  );
  host.addStore("stores/a");
  expect(seen).toEqual([]);
  await host.start();
  await settle(() => seen.length === 1);
  expect(seen).toEqual(["/install/stores/a"]);
  await host.stop();
});

// Batch 81 (shared-process-resilience): a fault in one Store's supervision loop itself (here its
// workload's stop throws at once instead of answering) used to end that loop with a rejected
// promise nobody awaited until shutdown: the job was never restarted, and Node ends the whole
// process on an unhandled rejection, stopping every Store's work.
it("a Store whose workload breaks its own loop is reported and restarted; the others carry on", async () => {
  const log = [],
    started = { "/install/stores/a": [], "/install/stores/b": [] };
  const report = vi.fn();
  const unhandled = vi.fn();
  process.on("unhandledRejection", unhandled);
  try {
    const host = createStoreWorkersWorkload(
      options(
        {
          "business-worker": async ({ directory, startRuntime }) => {
            const made = workload(log, directory);
            if (directory === "/install/stores/a")
              made.stop = () => {
                throw Error("STOP_BROKEN");
              };
            started[directory].push(made);
            await startRuntime({ workload: made });
          },
        },
        { report },
      ),
    );
    await host.start();
    await settle(() => started["/install/stores/a"].length === 1);
    started["/install/stores/a"][0].end("failed");
    await settle(() => started["/install/stores/a"].length === 2);
    expect(started["/install/stores/b"]).toHaveLength(1);
    expect(started["/install/stores/b"][0].stop).not.toHaveBeenCalled();
    expect(
      report.mock.calls.some(
        ([event, , details]) =>
          event === "STORE_WORKLOAD_FAILED" && details?.store === "stores/a:business-worker",
      ),
    ).toBe(true);
    await host.stop();
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(unhandled).not.toHaveBeenCalled();
  } finally {
    process.off("unhandledRejection", unhandled);
  }
});

// Batch 81: the shared process outlives one Store's stray rejected promise (Node's default ends it
// and every Store's work); an exception outside any job ends it with 1 for the supervisor to start.
const guardsChild = (body) =>
  spawnSync(
    process.execPath,
    [
      "--import",
      fileURLToPath(new URL("./register-workspace-typescript.mjs", import.meta.url)),
      "--input-type=module",
      "-e",
      `import { installStoreWorkersCrashGuards } from ${JSON.stringify(
        fileURLToPath(new URL("./pilot-store-workers.mjs", import.meta.url)),
      )};
installStoreWorkersCrashGuards({ report: (event) => console.log("reported " + event) });
${body}`,
    ],
    { encoding: "utf8", timeout: 60_000 },
  );
it("keeps the shared process serving after one Store's unhandled rejection", () => {
  const result = guardsChild(
    'Promise.reject(Error("ONE_STORE_FAILED")); setTimeout(() => console.log("still serving"), 50);',
  );
  expect(result.stdout).toContain("reported STORE_WORKERS_UNHANDLED_REJECTION");
  expect(result.stdout).toContain("still serving");
  expect(result.status).toBe(0);
}, 60_000);
it("ends the shared process with 1 on an exception outside any job, for the supervisor to restart", () => {
  const result = guardsChild(
    'setTimeout(() => { throw Error("BROKEN"); }, 1); setTimeout(() => console.log("kept"), 200);',
  );
  expect(result.stdout).toContain("reported STORE_WORKERS_UNCAUGHT_EXCEPTION");
  expect(result.stdout).not.toContain("kept");
  expect(result.status).toBe(1);
}, 60_000);
it("removes its guards when asked", () => {
  const events = new Map();
  const target = {
    on: (name, listener) => events.set(name, listener),
    off: (name) => events.delete(name),
  };
  const remove = installStoreWorkersCrashGuards({ target, report: vi.fn(), exit: vi.fn() });
  expect([...events.keys()].sort()).toEqual(["uncaughtException", "unhandledRejection"]);
  remove();
  expect(events.size).toBe(0);
});
