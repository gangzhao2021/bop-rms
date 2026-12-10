import { EventEmitter } from "node:events";
import { mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it, vi } from "vitest";
import { startServedStoreApis, startStoreApiRuntime } from "./pilot-api-entry.mjs";

const quiet = () => () => undefined;

it("batch 79: the other Stores' APIs follow stores.json, each on the port of its place in the list", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "api-entry-reload-"));
  const write = async (value) => {
    await writeFile(path.join(directory, "stores.json.next"), JSON.stringify(value));
    await rename(path.join(directory, "stores.json.next"), path.join(directory, "stores.json"));
  };
  try {
    await write({ schemaVersion: 1, stores: ["stores/a", "stores/broken"] });
    const listening = new Map(),
      report = vi.fn();
    const { reconciler, stop } = await startServedStoreApis(directory, {
      admit: async (_dir, relatives) => relatives,
      createRuntime: async (storeDirectory, { port }) => {
        if (storeDirectory.endsWith("broken")) throw Error("PILOT_STORE_BROKEN");
        return { storeDirectory, port };
      },
      startStore: async (runtime) => {
        listening.set(runtime.port, path.basename(runtime.storeDirectory));
        return async () => listening.delete(runtime.port);
      },
      report,
      watch: quiet,
    });
    stop();
    expect([...listening]).toEqual([[4301, "a"]]);
    // The broken Store is logged with its code and directory only; the others serve.
    expect(report).toHaveBeenCalledWith("PILOT_API_STORE_UNAVAILABLE", expect.any(Error), {
      store: "stores/broken",
    });
    // A Store opened while running listens on its own port; nothing else restarts.
    await write({ schemaVersion: 1, stores: ["stores/a", "stores/broken", "stores/new"] });
    await reconciler.reconcile();
    expect([...listening]).toEqual([
      [4301, "a"],
      [4303, "new"],
    ]);
    // Retired: its API stops; the Store after it keeps its port.
    await write({
      schemaVersion: 1,
      stores: ["stores/a", "stores/broken", "stores/new"],
      retired: ["stores/a"],
    });
    await reconciler.reconcile();
    expect([...listening]).toEqual([[4303, "new"]]);
    // A bad file: every running API keeps serving.
    await writeFile(path.join(directory, "stores.json"), "{");
    await reconciler.reconcile();
    expect([...listening]).toEqual([[4303, "new"]]);
    expect(reconciler.refusal()).toBe("file-invalid");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

it("batch 79: a Store API started in the process stops on its own and leaves the process's signals", async () => {
  const signals = new EventEmitter();
  const runtime = {
    listen: vi.fn(async () => undefined),
    shutdown: vi.fn(async () => undefined),
  };
  const stop = await startStoreApiRuntime(runtime, { on: signals });
  expect(signals.listenerCount("SIGTERM")).toBe(1);
  await stop();
  expect(runtime.shutdown).toHaveBeenCalledWith("SIGTERM");
  expect(signals.listenerCount("SIGTERM")).toBe(0);
  expect(signals.listenerCount("SIGINT")).toBe(0);
  // One that cannot listen is shut down (its resources closed) and reported by the caller.
  const failing = {
    listen: vi.fn(async () => {
      throw Error("EADDRINUSE");
    }),
    shutdown: vi.fn(async () => undefined),
  };
  await expect(startStoreApiRuntime(failing, { on: signals })).rejects.toThrow("EADDRINUSE");
  expect(failing.shutdown).toHaveBeenCalledOnce();
  expect(signals.listenerCount("SIGTERM")).toBe(0);
});
