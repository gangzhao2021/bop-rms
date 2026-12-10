import process from "node:process";
import { readServedStoresFile } from "./pilot-served-stores.mjs";

/**
 * WP-2423 batch 79 (store-hot-reload, DEC-STORE-HOT-RELOAD): a running installation follows
 * `stores.json` without a restart, so opening a Store (or a new merchant's first Store) never puts
 * the merchants already serving into an update window.
 *
 * Each process that serves the other Stores (the API entry, the HTTPS entry, the shared Store
 * workers) and the supervisor read the file every few seconds. A change is taken only as a whole
 * file that passes the same validation as at start; anything else (half written, not JSON, a name
 * that is not `stores/<name>`) is refused with one line and the Stores already running keep
 * running exactly as they are. A change that would move a running Store to another place in the
 * list (a removed or reordered entry: its local port would change under it) is refused the same
 * way and waits for the next planned restart; a Store leaves service by being listed in "retired".
 *
 * Then, in that process: a listed Store that is not running is started (`attach`), one that is no
 * longer served (retired, or no longer within the database role's connections) is stopped
 * (`detach`). A Store whose start failed is tried again after `retryMs`, so fixing its directory
 * brings it up without a restart. Lines name the Store directory and a code only.
 */
export const PILOT_STORES_RELOAD_INTERVAL_MS = 5000;
export const PILOT_STORES_RELOAD_RETRY_MS = 60_000;
const defaultReport = (line) => process.stderr.write(line);

/** Why `next` cannot replace `previous` while running (null: it can). */
export function servedStoresReloadRefusal(previous, next) {
  if (previous.stores.some((relative, slot) => next.stores[slot] !== relative))
    return "restart-required";
  return null;
}

export function createServedStoresReconciler({
  directory,
  service,
  read = () => readServedStoresFile(directory),
  admit = async (relatives) => relatives,
  attach,
  detach,
  onAccepted = async () => undefined,
  report = defaultReport,
  retryMs = PILOT_STORES_RELOAD_RETRY_MS,
  now = Date.now,
  // The supervisor follows the list without starting anything itself: no start or stop lines.
  announce = true,
}) {
  if (typeof attach !== "function" || typeof detach !== "function")
    throw Error("PILOT_STORES_RELOAD_INVALID");
  let accepted = null,
    admitted = [],
    refusal = null,
    refusedText = null,
    running = null;
  const attached = new Map(),
    failedAt = new Map();
  const line = (level, event, fields = {}) =>
    report(JSON.stringify({ level, event, ...(service ? { service } : {}), ...fields }) + "\n");
  const refuse = (reason, text) => {
    // One line per refused file (by its content or its read failure), not one per poll.
    if (refusal === reason && refusedText === text) return;
    refusal = reason;
    refusedText = text;
    line(50, "PILOT_STORES_RELOAD_REFUSED", { reason, keeping: [...attached.keys()] });
  };
  /** The file to follow now: the new one if it can be taken, else the one already running. */
  async function take() {
    let file;
    try {
      file = await read();
    } catch (error) {
      refuse(
        error?.message === "PILOT_HTTPS_STORES_INVALID" && error?.cause?.code === undefined
          ? "file-invalid"
          : "file-unreadable",
        String(error?.digest ?? error?.cause?.code ?? error?.message),
      );
      return;
    }
    if (accepted !== null && file.text === accepted.text) {
      refusal = null;
      refusedText = null;
      return;
    }
    const reason = accepted === null ? null : servedStoresReloadRefusal(accepted, file);
    if (reason !== null) return refuse(reason, file.text);
    const changed = accepted !== null || refusal !== null;
    accepted = file;
    admitted = [...(await admit(file.active.map((entry) => entry.relative)))];
    await onAccepted(file);
    refusal = null;
    refusedText = null;
    if (changed)
      line(30, "PILOT_STORES_RELOAD_ACCEPTED", {
        stores: file.active.map((entry) => entry.relative),
        retired: [...file.retired],
      });
  }
  async function run() {
    await take();
    // Refused before anything was taken: nothing runs but what the process started itself.
    if (accepted === null) return;
    const desired = new Map(
      accepted.active
        .filter((entry) => admitted.includes(entry.relative))
        .map((entry) => [entry.relative, entry.slot]),
    );
    for (const [relative, slot] of [...attached])
      if (!desired.has(relative)) {
        attached.delete(relative);
        failedAt.delete(relative);
        try {
          await detach({ relative, slot });
          if (announce) line(30, "PILOT_STORE_STOPPED", { store: relative });
        } catch (error) {
          line(50, "PILOT_STORE_STOP_UNAVAILABLE", {
            store: relative,
            code: String(error?.code ?? error?.message ?? "error").slice(0, 80),
          });
        }
      }
    for (const [relative, slot] of desired) {
      if (attached.has(relative)) continue;
      const failed = failedAt.get(relative);
      if (failed !== undefined && now() - failed < retryMs) continue;
      let started;
      try {
        started = (await attach({ relative, slot })) !== false;
      } catch {
        // `attach` logs its own code (as at start); the Store is tried again after `retryMs`.
        started = false;
      }
      if (started) {
        attached.set(relative, slot);
        failedAt.delete(relative);
        if (announce) line(30, "PILOT_STORE_STARTED", { store: relative });
      } else failedAt.set(relative, now());
    }
  }
  return Object.freeze({
    /** What the process already started itself: the file it started from and its Stores. */
    seed({ file, admitted: admittedAtStart, started = [], failed = [] }) {
      accepted = file;
      admitted = [...admittedAtStart];
      const slots = new Map(file.active.map((entry) => [entry.relative, entry.slot]));
      for (const relative of started) attached.set(relative, slots.get(relative));
      for (const relative of failed) failedAt.set(relative, now());
    },
    /** One pass; a pass already running is joined, never run twice at once. */
    reconcile() {
      running ??= run().finally(() => {
        running = null;
      });
      return running;
    },
    refusal: () => refusal,
    attached: () => Object.freeze([...attached.keys()]),
  });
}

/** Every `intervalMs` until `signal` aborts; a failing pass is logged and the next one runs. */
export function watchServedStores(
  reconciler,
  {
    intervalMs = PILOT_STORES_RELOAD_INTERVAL_MS,
    signal,
    report = defaultReport,
    every = (task, ms) => {
      const timer = globalThis.setInterval(task, ms);
      timer.unref?.();
      return () => globalThis.clearInterval(timer);
    },
  } = {},
) {
  const stop = every(() => {
    if (signal?.aborted) return;
    reconciler
      .reconcile()
      .catch(() =>
        report(JSON.stringify({ level: 50, event: "PILOT_STORES_RELOAD_UNAVAILABLE" }) + "\n"),
      );
  }, intervalMs);
  signal?.addEventListener("abort", stop, { once: true });
  return stop;
}
