import { expect, it } from "vitest";
import { createPilotInstallationSweep } from "./pilot-supervisor.mjs";
import { parsePilotRuntimeDirectory } from "./pilot-service.mjs";

it("DEC-BRAND-MULTI-STORE-ONE-INSTALLATION: another Store's directory is a runtime directory, nothing else", () => {
  expect(parsePilotRuntimeDirectory(".local/pilot-v15/stores/demo-2")).toBe(
    ".local/pilot-v15/stores/demo-2",
  );
  for (const bad of [
    ".local/pilot-v15/stores/../x",
    ".local/pilot-v15/other/demo-2",
    ".local/pilot-v15/stores/demo-2/stores/x",
    "/abs/stores/demo-2",
  ])
    expect(() => parsePilotRuntimeDirectory(bad)).toThrow();
});

it("DEC-MULTI-MERCHANT-ONE-INSTALLATION A5: the other Stores run in one process, each reported on its own", async () => {
  const created = [];
  const createSweep = (options) => {
    created.push(options);
    return {
      sweep: async () => [
        { service: "api", state: "running", pid: 1 },
        { service: "store-workers", state: "running", pid: 42 },
      ],
    };
  };
  const read = [];
  const sweep = createPilotInstallationSweep({
    runtimeDirectory: ".local/pilot-v15",
    createSweep,
    root: () => "/app",
    listStores: async () => ["stores/demo-2", "stores/demo-3"],
    admit: async (relatives) => ({ admitted: relatives, refused: [] }),
    readLiveness: async () => ({
      "business-worker": { state: "running", sinceMs: 0 },
      "kitchen-queue-worker": { state: "running", sinceMs: 0 },
      "reconciliation-worker": { state: "running", sinceMs: 0 },
      "daily-settlement-worker": { state: "starting", sinceMs: Date.now() },
      "dining-exception-worker": { state: "running", sinceMs: 0 },
    }),
    readHealth: async (directory, service, pid) => {
      read.push(pid);
      return directory.endsWith("demo-3") && service === "business-worker"
        ? { attention: ["events"] }
        : {};
    },
  });
  const services = await sweep.sweep({});
  expect(created).toHaveLength(1);
  expect(created[0].runtimeDirectory).toBe(".local/pilot-v15");
  expect(created[0].services).toContain("store-workers");
  expect(created[0].services).toContain("api");
  expect(new Set(read)).toEqual(new Set([42]));
  // Each Store on its own; one Store needing a person never hides another. A service not started
  // yet is listed as starting, never dropped.
  expect(services).toContainEqual({ service: "stores/demo-2:business-worker", state: "running" });
  expect(services).toContainEqual({
    service: "stores/demo-3:business-worker",
    state: "running",
    attention: ["events"],
  });
  expect(services).toContainEqual({
    service: "stores/demo-2:daily-settlement-worker",
    state: "starting",
  });
  // The Store list is read once per supervisor run.
  await sweep.sweep({});
  expect(created).toHaveLength(1);
});

it("while the shared process isn't running, its Stores say so", async () => {
  const sweep = createPilotInstallationSweep({
    runtimeDirectory: ".local/pilot-v15",
    createSweep: () => ({
      sweep: async () => [{ service: "store-workers", state: "backoff" }],
    }),
    listStores: async () => ["stores/demo-2"],
    admit: async (relatives) => ({ admitted: relatives, refused: [] }),
  });
  expect(await sweep.sweep({})).toContainEqual({ service: "stores/demo-2", state: "backoff" });
});

it("a single-Store installation supervises exactly its own services", async () => {
  const created = [];
  const sweep = createPilotInstallationSweep({
    runtimeDirectory: ".local/pilot-v15",
    createSweep: (options) => {
      created.push(options);
      return { sweep: async () => [{ service: "api", state: "running" }] };
    },
    listStores: async () => [],
    admit: async (relatives) => ({ admitted: relatives, refused: [] }),
  });
  expect(await sweep.sweep({})).toEqual([{ service: "api", state: "running" }]);
  expect(created).toHaveLength(1);
  expect(created[0].services).toBeUndefined();
});
it("v15 2026-10-31: the sweep starts a Store's worker with no window open and not while the installation's is", async () => {
  const fs = await import("node:fs/promises");
  const { randomUUID } = await import("node:crypto");
  const { assertPilotMaintenanceAccess } = await import("./pilot-maintenance.mjs");
  const { createPilotRecoverySweep } = await import("./pilot-recovery-sweep.mjs");
  const directory = ".local/sweep-stores-" + randomUUID();
  await fs.mkdir(directory + "/stores/demo-2", { recursive: true, mode: 0o700 });
  try {
    const started = [];
    // Nothing is running; a start makes the real maintenance check every start makes
    // (pilot-service), then reports the started process.
    const service = async (action, name, dir) => {
      if (action === "status") return { service: name, state: "stopped" };
      await assertPilotMaintenanceAccess(dir, action);
      started.push(dir + ":" + name);
      return { service: name, state: "running", pid: 4242 };
    };
    const sweep = () =>
      createPilotInstallationSweep({
        runtimeDirectory: directory,
        createSweep: (options) =>
          createPilotRecoverySweep({ ...options, service, workloadHealth: null }),
        listStores: async () => ["stores/demo-2"],
        admit: async (relatives) => ({ admitted: relatives, refused: [] }),
        readLiveness: async () => null,
        readHealth: async () => ({}),
      }).sweep();
    await sweep();
    expect(started).toContain(directory + ":store-workers");
    // The installation's planned update window is open: no start, its own or the Store's workers.
    await fs.writeFile(directory + "/maintenance.lock", "{}", { mode: 0o600 });
    started.length = 0;
    await sweep();
    expect(started).toEqual([]);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

it("WP-2423: a Store over the connection budget is reported, and its workers aren't started", async () => {
  const created = [];
  const sweep = createPilotInstallationSweep({
    runtimeDirectory: ".local/pilot-v15",
    createSweep: (options) => {
      created.push(options.runtimeDirectory);
      return { sweep: async () => [{ service: "store-workers", state: "running", pid: 42 }] };
    },
    listStores: async () => ["stores/demo-2", "stores/demo-3"],
    admit: async () => ({ admitted: ["stores/demo-2"], refused: ["stores/demo-3"] }),
    readLiveness: async () =>
      Object.fromEntries(
        [
          "business-worker",
          "kitchen-queue-worker",
          "reconciliation-worker",
          "daily-settlement-worker",
          "dining-exception-worker",
        ].map((service) => [service, { state: "running", sinceMs: 0 }]),
      ),
    readHealth: async () => ({}),
  });
  const services = await sweep.sweep();
  expect(created).toEqual([".local/pilot-v15"]);
  expect(services).toContainEqual({ service: "stores/demo-2:business-worker", state: "running" });
  expect(services).toContainEqual({ service: "stores/demo-3", state: "attention_required" });
});

// WP-2423 (settlement-coverage), DEC-WORKER-HEALTH-TRUTH: a Store worker the shared process says
// nothing about is starting for 5 minutes after the process is first seen, then not running.
// Healthy-looking health files never make it running (v15 bc7e2965: files left by the process
// before read as running while six Stores' dining-exception workers refused to start).
const hostedSweep = ({ liveness, health = async () => ({}), clock, pid = () => 42 }) =>
  createPilotInstallationSweep({
    runtimeDirectory: ".local/pilot-v15",
    createSweep: () => ({
      sweep: async () => [{ service: "store-workers", state: "running", pid: pid() }],
    }),
    root: () => "/app",
    listStores: async () => ["stores/tea"],
    admit: async (relatives) => ({ admitted: relatives, refused: [] }),
    now: () => clock(),
    readLiveness: liveness,
    readHealth: health,
  });
const entryOf = async (sweep, service) =>
  (await sweep.sweep({})).find((entry) => entry.service === "stores/tea:" + service);

it("a Store service the shared process says nothing about is starting for 5 minutes, then down", async () => {
  let clock = 0,
    pid = 42,
    said = null;
  const sweep = hostedSweep({
    liveness: async () => said,
    // Its health files look fine: that alone never makes it running.
    health: async () => ({}),
    clock: () => clock,
    pid: () => pid,
  });
  const settlement = () => entryOf(sweep, "daily-settlement-worker");
  expect(await settlement()).toEqual({
    service: "stores/tea:daily-settlement-worker",
    state: "starting",
    liveness: "unconfirmed",
  });
  clock = 4 * 60_000;
  expect((await settlement()).state).toBe("starting");
  clock = 5 * 60_000;
  expect(await settlement()).toEqual({
    service: "stores/tea:daily-settlement-worker",
    state: "down",
    liveness: "unconfirmed",
  });
  // Unreadable (foreign, stale or broken) is no better than nothing.
  said = "unavailable";
  expect((await settlement()).state).toBe("down");
  // A restarted shared process starts its own count again.
  pid = 43;
  expect((await settlement()).state).toBe("starting");
  said = { "daily-settlement-worker": { state: "running", sinceMs: clock } };
  expect(await settlement()).toEqual({
    service: "stores/tea:daily-settlement-worker",
    state: "running",
  });
});

it("v15 bc7e2965: a Store worker the shared process says is down is down, whatever its health files say", async () => {
  const sweep = hostedSweep({
    liveness: async () => ({
      "dining-exception-worker": { state: "down", sinceMs: 0 },
      "business-worker": { state: "running", sinceMs: 0 },
    }),
    health: async () => ({}),
    clock: () => 60_000,
  });
  const services = await sweep.sweep({});
  expect(services).toContainEqual({ service: "stores/tea:dining-exception-worker", state: "down" });
  expect(services).toContainEqual({ service: "stores/tea:business-worker", state: "running" });
});

it("a Store worker still not started 5 minutes after the process began starting it is down", async () => {
  let clock = 60_000;
  const sweep = hostedSweep({
    liveness: async () => ({ "kitchen-queue-worker": { state: "starting", sinceMs: 0 } }),
    clock: () => clock,
  });
  expect((await entryOf(sweep, "kitchen-queue-worker")).state).toBe("starting");
  clock = 5 * 60_000;
  expect(await entryOf(sweep, "kitchen-queue-worker")).toEqual({
    service: "stores/tea:kitchen-queue-worker",
    state: "down",
  });
});

it("a running Store worker with a part that has no current health names that part", async () => {
  const sweep = hostedSweep({
    liveness: async () => ({ "dining-exception-worker": { state: "running", sinceMs: 0 } }),
    health: async (_directory, service) =>
      service === "dining-exception-worker" ? { attention: ["memberPoints"] } : {},
    clock: () => 0,
  });
  expect(await entryOf(sweep, "dining-exception-worker")).toEqual({
    service: "stores/tea:dining-exception-worker",
    state: "running",
    attention: ["memberPoints"],
  });
});

const allRunning = async () =>
  Object.fromEntries(
    [
      "business-worker",
      "kitchen-queue-worker",
      "reconciliation-worker",
      "daily-settlement-worker",
      "dining-exception-worker",
    ].map((service) => [service, { state: "running", sinceMs: 0 }]),
  );
it("batch 79: a Store opened while running is supervised and reported, the first one starting the shared process", async () => {
  const { mkdtemp, rename, rm, writeFile } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const { readServedStoresFile } = await import("./pilot-served-stores.mjs");
  const directory = await mkdtemp(path.join(tmpdir(), "supervisor-reload-"));
  const write = async (value) => {
    await writeFile(path.join(directory, "stores.json.next"), value);
    await rename(path.join(directory, "stores.json.next"), path.join(directory, "stores.json"));
  };
  try {
    const created = [],
      admitted = [],
      report = [];
    const sweep = createPilotInstallationSweep({
      runtimeDirectory: ".local/pilot-v15",
      createSweep: (options) => {
        created.push(options.services);
        return {
          sweep: async () => [
            { service: "api", state: "running", pid: 1 },
            ...(options.services?.includes("store-workers")
              ? [{ service: "store-workers", state: "running", pid: 42 }]
              : []),
          ],
        };
      },
      root: () => "/app",
      readStores: () => readServedStoresFile(directory),
      admit: async (relatives) => {
        admitted.push(relatives);
        return { admitted: relatives, refused: [] };
      },
      readLiveness: allRunning,
      readHealth: async () => ({}),
      report: (line) => report.push(JSON.parse(line)),
    });
    // One Store: its own services only.
    expect((await sweep.sweep({})).map((entry) => entry.service)).toEqual(["api"]);
    expect(created).toEqual([undefined]);
    // A new merchant's first Store: the shared process is supervised (started) and its workers
    // are reported, without restarting anything else.
    await write(JSON.stringify({ schemaVersion: 1, stores: ["stores/tea"] }));
    const opened = await sweep.sweep({});
    expect(created).toHaveLength(2);
    expect(created[1]).toContain("store-workers");
    expect(opened).toContainEqual({ service: "stores/tea:business-worker", state: "running" });
    // The budget is read once per changed file, not every sweep.
    await sweep.sweep({});
    expect(admitted).toEqual([[], ["stores/tea"]]);
    // A second Store: reported too, with the same shared process.
    await write(JSON.stringify({ schemaVersion: 1, stores: ["stores/tea", "stores/hotpot"] }));
    expect(await sweep.sweep({})).toContainEqual({
      service: "stores/hotpot:kitchen-queue-worker",
      state: "running",
    });
    expect(created).toHaveLength(2);
    // A bad file: the running Stores are still reported, and the file needs a person.
    await write('{"schemaVersion":1,"stores":["stores/tea"');
    const refused = await sweep.sweep({});
    expect(refused).toContainEqual({ service: "stores.json", state: "attention_required" });
    expect(refused).toContainEqual({
      service: "stores/hotpot:kitchen-queue-worker",
      state: "running",
    });
    expect(report.map((line) => line.event)).toContain("PILOT_STORES_RELOAD_REFUSED");
    // Retired: no longer reported; the shared process stays supervised for the others.
    await write(
      JSON.stringify({
        schemaVersion: 1,
        stores: ["stores/tea", "stores/hotpot"],
        retired: ["stores/hotpot"],
      }),
    );
    const retired = await sweep.sweep({});
    expect(retired.some((entry) => entry.service.startsWith("stores/hotpot"))).toBe(false);
    expect(retired.some((entry) => entry.service === "stores.json")).toBe(false);
    expect(retired).toContainEqual({ service: "stores/tea:business-worker", state: "running" });
    expect(retired).toContainEqual({ service: "store-workers", state: "running", pid: 42 });
    expect(created).toHaveLength(2);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

// Batch 81 (shared-process-resilience): a Store being opened, before its Workflow release files
// are installed, has its business worker "awaiting_setup", not a fault; once its files are there,
// or a day after its directory was written, the worker not running is down as before. Only the
// business worker loads Workflows, so the Store's other jobs keep their own states.
it("a Store being opened without its Workflows is awaiting setup, not down", async () => {
  let at = 1_000_000;
  let missing = { setup: "workflow", sinceMs: at };
  const sweep = createPilotInstallationSweep({
    runtimeDirectory: ".local/pilot-v15",
    createSweep: () => ({
      sweep: async () => [{ service: "store-workers", state: "running", pid: 42 }],
    }),
    root: () => "/app",
    listStores: async () => ["stores/new"],
    admit: async (relatives) => ({ admitted: relatives, refused: [] }),
    now: () => at,
    readSetup: async (directory) => {
      expect(directory).toBe("/app/.local/pilot-v15/stores/new");
      return missing;
    },
    readLiveness: async () => ({
      "business-worker": { state: "down", sinceMs: 0 },
      "kitchen-queue-worker": { state: "running", sinceMs: 0 },
      "reconciliation-worker": { state: "down", sinceMs: 0 },
      "daily-settlement-worker": { state: "running", sinceMs: 0 },
      "dining-exception-worker": { state: "running", sinceMs: 0 },
    }),
    readHealth: async () => ({}),
    report: () => undefined,
  });
  const first = await sweep.sweep({});
  expect(first).toContainEqual({
    service: "stores/new:business-worker",
    state: "awaiting_setup",
    setup: "workflow",
  });
  // A job that does run is reported running, whatever the setup.
  expect(first).toContainEqual({ service: "stores/new:kitchen-queue-worker", state: "running" });
  // Another job down for its own reason is down, setup or not.
  expect(first).toContainEqual({ service: "stores/new:reconciliation-worker", state: "down" });
  expect(first.filter((entry) => entry.state === "awaiting_setup")).toHaveLength(1);
  // A day after its directory was written it is a forgotten step: down, for a person to look at.
  at += 24 * 60 * 60_000;
  expect(await sweep.sweep({})).toContainEqual({
    service: "stores/new:business-worker",
    state: "down",
  });
  // Installed but still not running: down at once.
  at = 1_000_000;
  missing = null;
  expect(await sweep.sweep({})).toContainEqual({
    service: "stores/new:business-worker",
    state: "down",
  });
});

// Review of batch 81: the window comes from the Store's directory on disk, not from when this
// supervisor first saw the Store, so a restart (every deploy) never hides an old Store's outage.
it("after a supervisor restart, a Store listed long ago missing a Workflow file is down", async () => {
  const fs = await import("node:fs/promises");
  const os = await import("node:os");
  const path = await import("node:path");
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "store-restart-"));
  const store = path.join(root, ".local/pilot-v15/stores/old");
  try {
    await fs.mkdir(store, { recursive: true });
    await fs.writeFile(path.join(store, "installation.json"), "{}");
    const listed = Date.now() - 30 * 24 * 60 * 60_000;
    await fs.utimes(path.join(store, "installation.json"), listed / 1000, listed / 1000);
    const start = () =>
      createPilotInstallationSweep({
        runtimeDirectory: ".local/pilot-v15",
        createSweep: () => ({
          sweep: async () => [{ service: "store-workers", state: "running", pid: 42 }],
        }),
        root: () => root,
        listStores: async () => ["stores/old"],
        admit: async (relatives) => ({ admitted: relatives, refused: [] }),
        readLiveness: async () => ({ "business-worker": { state: "down", sinceMs: 0 } }),
        readHealth: async () => ({}),
        report: () => undefined,
      });
    for (const sweep of [start(), start()])
      expect(await sweep.sweep({})).toContainEqual({
        service: "stores/old:business-worker",
        state: "down",
      });
    // Even freshly written, a Store whose business worker has run there before is down.
    await fs.utimes(path.join(store, "installation.json"), new Date(), new Date());
    await fs.writeFile(path.join(store, "business-events.health.json"), "{}");
    expect(await start().sweep({})).toContainEqual({
      service: "stores/old:business-worker",
      state: "down",
    });
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

it("reads whether a Store is being opened from its directory", async () => {
  const fs = await import("node:fs/promises");
  const os = await import("node:os");
  const path = await import("node:path");
  const { readHostedStoreSetup } = await import("./pilot-supervisor.mjs");
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "store-setup-"));
  try {
    // Not written by the opening step yet: nothing to say.
    expect(await readHostedStoreSetup(directory)).toBe(null);
    await fs.writeFile(path.join(directory, "installation.json"), "{}");
    const opened = (await fs.stat(path.join(directory, "installation.json"))).mtimeMs;
    expect(await readHostedStoreSetup(directory)).toEqual({ setup: "workflow", sinceMs: opened });
    for (const binding of ["Pickup", "DineIn", "AdditionalRelease"])
      await fs.writeFile(path.join(directory, `internal-test-workflow-${binding}.json`), "{}");
    expect(await readHostedStoreSetup(directory)).toBe(null);
    await fs.writeFile(
      path.join(directory, "business-worker.json"),
      JSON.stringify({ workloads: { batchCancellation: true } }),
    );
    expect(await readHostedStoreSetup(directory)).toEqual({ setup: "workflow", sinceMs: opened });
    // Its business worker has run here before: a missing file is an outage, not an opening.
    await fs.writeFile(path.join(directory, "business-payment-wait.health.json"), "{}");
    expect(await readHostedStoreSetup(directory)).toBe(null);
    await fs.rm(path.join(directory, "business-payment-wait.health.json"));
    await fs.writeFile(path.join(directory, "cancellation-workflow-draft-result.json"), "{}");
    expect(await readHostedStoreSetup(directory)).toBe(null);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

// Batch 81: the shared process (or any service) stopping by itself and started again by the
// supervisor is named for 30 minutes, so the root board says it happened; a first start is not.
it("names a service the supervisor started again after it stopped by itself", async () => {
  let at = 5_000_000;
  const states = [
    [{ service: "store-workers", state: "started", pid: 41 }],
    [{ service: "store-workers", state: "running", pid: 41 }],
    [{ service: "store-workers", state: "started", pid: 42 }],
    [{ service: "store-workers", state: "running", pid: 42 }],
  ];
  const lines = [];
  const sweep = createPilotInstallationSweep({
    runtimeDirectory: ".local/pilot-v15",
    createSweep: () => ({ sweep: async () => states.shift() }),
    listStores: async () => [],
    admit: async (relatives) => ({ admitted: relatives, refused: [] }),
    now: () => at,
    report: (line) => lines.push(line),
  });
  expect(await sweep.sweep({})).toEqual([{ service: "store-workers", state: "started", pid: 41 }]);
  expect(await sweep.sweep({})).toEqual([{ service: "store-workers", state: "running", pid: 41 }]);
  at += 5000;
  const restarted = new Date(at).toISOString();
  expect(await sweep.sweep({})).toEqual([
    { service: "store-workers", state: "started", pid: 42, restartedAt: restarted },
  ]);
  expect(lines.map((line) => JSON.parse(line))).toEqual([
    { level: 40, time: restarted, event: "pilot_service_restarted", service: "store-workers" },
  ]);
  at += 30 * 60_000;
  expect(await sweep.sweep({})).toEqual([{ service: "store-workers", state: "running", pid: 42 }]);
});
