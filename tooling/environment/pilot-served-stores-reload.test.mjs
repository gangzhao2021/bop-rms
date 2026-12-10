import { mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it, vi } from "vitest";
import {
  loadServedStoreDirectories,
  parseServedStoresList,
  readServedStoresFile,
  servedStoreApiPort,
} from "./pilot-served-stores.mjs";
import {
  createServedStoresReconciler,
  servedStoresReloadRefusal,
  watchServedStores,
} from "./pilot-served-stores-reload.mjs";

const list = (stores, retired) =>
  JSON.stringify({ schemaVersion: 1, stores, ...(retired === undefined ? {} : { retired }) });
/** An installation directory whose stores.json is replaced the way an operator must: atomically. */
async function installation() {
  const directory = await mkdtemp(path.join(tmpdir(), "stores-reload-"));
  return {
    directory,
    async write(text) {
      await writeFile(path.join(directory, "stores.json.next"), text, { mode: 0o600 });
      await rename(path.join(directory, "stores.json.next"), path.join(directory, "stores.json"));
    },
    remove: () => rm(directory, { recursive: true, force: true }),
  };
}
/** A process's Stores as `attach`/`detach` see them, with every call in order. */
function processStores({ failing = new Set() } = {}) {
  const running = new Map(),
    calls = [];
  return {
    running,
    calls,
    attach: vi.fn(async ({ relative, slot }) => {
      calls.push("attach " + relative + "@" + slot);
      if (failing.has(relative)) return false;
      running.set(relative, slot);
      return true;
    }),
    detach: vi.fn(async ({ relative }) => {
      calls.push("detach " + relative);
      running.delete(relative);
    }),
  };
}
const lines = (report) => report.mock.calls.map(([line]) => JSON.parse(line));

it("stores.json: an optional retired list keeps every Store's place; only served Stores are listed", async () => {
  expect(parseServedStoresList(list(["stores/a", "stores/b", "stores/c"], ["stores/b"]))).toEqual({
    stores: ["stores/a", "stores/b", "stores/c"],
    retired: ["stores/b"],
    active: [
      { relative: "stores/a", slot: 0 },
      { relative: "stores/c", slot: 2 },
    ],
  });
  for (const bad of [
    '{"schemaVersion":1,"stores":["stores/a"]',
    list(["stores/a"], ["stores/x"]),
    list(["stores/a"], ["stores/a", "stores/a"]),
    list(["stores/a"], "stores/a"),
    list(["../a"]),
    JSON.stringify({ schemaVersion: 1, stores: [], other: 1 }),
  ])
    expect(() => parseServedStoresList(bad)).toThrow("PILOT_HTTPS_STORES_INVALID");
  // The port of a Store is its place in the list, retired Stores included.
  expect(servedStoreApiPort(2)).toBe(4303);
  const site = await installation();
  try {
    expect((await readServedStoresFile(site.directory)).active).toEqual([]);
    await site.write(list(["stores/a", "stores/b"], ["stores/a"]));
    expect(await loadServedStoreDirectories(site.directory)).toEqual(["stores/b"]);
  } finally {
    await site.remove();
  }
});

it("a Store added to stores.json starts in the running process; the others are not touched", async () => {
  const site = await installation();
  try {
    await site.write(list(["stores/a"]));
    const stores = processStores(),
      report = vi.fn();
    const reconciler = createServedStoresReconciler({
      directory: site.directory,
      service: "api",
      attach: stores.attach,
      detach: stores.detach,
      report,
    });
    reconciler.seed({
      file: await readServedStoresFile(site.directory),
      admitted: ["stores/a"],
      started: ["stores/a"],
    });
    stores.running.set("stores/a", 0);
    await reconciler.reconcile();
    expect(stores.calls).toEqual([]);
    await site.write(list(["stores/a", "stores/new-merchant"]));
    await reconciler.reconcile();
    expect(stores.calls).toEqual(["attach stores/new-merchant@1"]);
    expect(reconciler.attached()).toEqual(["stores/a", "stores/new-merchant"]);
    expect(lines(report).map((line) => line.event)).toEqual([
      "PILOT_STORES_RELOAD_ACCEPTED",
      "PILOT_STORE_STARTED",
    ]);
    // Names and codes only.
    expect(lines(report)[1]).toEqual({
      level: 30,
      event: "PILOT_STORE_STARTED",
      service: "api",
      store: "stores/new-merchant",
    });
    // Nothing changed: nothing happens.
    await reconciler.reconcile();
    expect(stores.calls).toHaveLength(1);
  } finally {
    await site.remove();
  }
});

it("a bad stores.json is refused with one line and every running Store keeps running", async () => {
  const site = await installation();
  try {
    await site.write(list(["stores/a", "stores/b"]));
    const stores = processStores(),
      report = vi.fn();
    const reconciler = createServedStoresReconciler({
      directory: site.directory,
      attach: stores.attach,
      detach: stores.detach,
      report,
    });
    await reconciler.reconcile();
    expect([...stores.running.keys()]).toEqual(["stores/a", "stores/b"]);
    for (const bad of [
      // Half written, not JSON, an unknown key, a name outside stores/, an empty list by mistake.
      '{"schemaVersion":1,"stores":["stores/a",',
      "not json",
      JSON.stringify({ schemaVersion: 1, stores: ["stores/a", "stores/b"], extra: true }),
      list(["stores/a", "stores/b", "/etc/x"]),
      JSON.stringify({ schemaVersion: 2, stores: [] }),
    ]) {
      report.mockClear();
      await site.write(bad);
      await reconciler.reconcile();
      await reconciler.reconcile();
      expect(stores.detach).not.toHaveBeenCalled();
      expect([...stores.running.keys()]).toEqual(["stores/a", "stores/b"]);
      expect(reconciler.refusal()).toBe("file-invalid");
      // One line for that file, however often it is read.
      expect(lines(report)).toEqual([
        {
          level: 50,
          event: "PILOT_STORES_RELOAD_REFUSED",
          reason: "file-invalid",
          keeping: ["stores/a", "stores/b"],
        },
      ]);
    }
    // Fixed: taken, and a Store added with it starts.
    await site.write(list(["stores/a", "stores/b", "stores/c"]));
    await reconciler.reconcile();
    expect(reconciler.refusal()).toBeNull();
    expect([...stores.running.keys()]).toEqual(["stores/a", "stores/b", "stores/c"]);
  } finally {
    await site.remove();
  }
});

it("removing or reordering a running Store's entry waits for a restart; retiring it stops only that Store", async () => {
  const site = await installation();
  try {
    await site.write(list(["stores/a", "stores/b", "stores/c"]));
    const stores = processStores(),
      report = vi.fn();
    const reconciler = createServedStoresReconciler({
      directory: site.directory,
      attach: stores.attach,
      detach: stores.detach,
      report,
    });
    await reconciler.reconcile();
    // Removing b would move c to b's place (and port) under it: refused, all three keep running.
    for (const moved of [
      list(["stores/a", "stores/c"]),
      list(["stores/b", "stores/a", "stores/c"]),
    ]) {
      await site.write(moved);
      await reconciler.reconcile();
      expect(reconciler.refusal()).toBe("restart-required");
      expect([...stores.running]).toEqual([
        ["stores/a", 0],
        ["stores/b", 1],
        ["stores/c", 2],
      ]);
    }
    expect(servedStoresReloadRefusal({ stores: ["stores/a"] }, { stores: ["stores/a", "x"] })).toBe(
      null,
    );
    // Retired: b alone stops; a and c keep their places.
    stores.calls.length = 0;
    await site.write(list(["stores/a", "stores/b", "stores/c"], ["stores/b"]));
    await reconciler.reconcile();
    expect(stores.calls).toEqual(["detach stores/b"]);
    expect([...stores.running]).toEqual([
      ["stores/a", 0],
      ["stores/c", 2],
    ]);
    // Back in service: in its own place again.
    await site.write(list(["stores/a", "stores/b", "stores/c"]));
    await reconciler.reconcile();
    expect(stores.calls).toEqual(["detach stores/b", "attach stores/b@1"]);
  } finally {
    await site.remove();
  }
});

it("a Store whose start failed is tried again later; one over the connection budget is not started", async () => {
  const site = await installation();
  try {
    await site.write(list(["stores/a", "stores/broken", "stores/over"]));
    const failing = new Set(["stores/broken"]);
    const stores = processStores({ failing });
    let clock = 0;
    const reconciler = createServedStoresReconciler({
      directory: site.directory,
      attach: stores.attach,
      detach: stores.detach,
      admit: async (relatives) => relatives.filter((relative) => relative !== "stores/over"),
      report: vi.fn(),
      retryMs: 60_000,
      now: () => clock,
    });
    await reconciler.reconcile();
    expect(stores.calls).toEqual(["attach stores/a@0", "attach stores/broken@1"]);
    clock = 30_000;
    await reconciler.reconcile();
    expect(stores.calls).toHaveLength(2);
    // Its directory fixed: it starts on the next try, with no restart.
    failing.clear();
    clock = 60_000;
    await reconciler.reconcile();
    expect(stores.calls.at(-1)).toBe("attach stores/broken@1");
    expect(reconciler.attached()).toEqual(["stores/a", "stores/broken"]);
  } finally {
    await site.remove();
  }
});

it("passes never overlap, and the watch stops with its signal", async () => {
  let release;
  const read = vi.fn(
    () =>
      new Promise((resolve) => {
        release = () => resolve({ text: "", stores: [], retired: [], active: [] });
      }),
  );
  const reconciler = createServedStoresReconciler({
    read,
    attach: async () => true,
    detach: async () => undefined,
  });
  const first = reconciler.reconcile(),
    second = reconciler.reconcile();
  expect(second).toBe(first);
  release();
  await first;
  expect(read).toHaveBeenCalledTimes(1);
  let tick = null,
    stopped = 0;
  const controller = new globalThis.AbortController();
  watchServedStores(reconciler, {
    signal: controller.signal,
    every: (task) => {
      tick = task;
      return () => {
        stopped += 1;
      };
    },
  });
  tick();
  release();
  controller.abort();
  expect(stopped).toBe(1);
});
