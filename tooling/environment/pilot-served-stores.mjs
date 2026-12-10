import { createHash } from "node:crypto";
import { copyFile, mkdir, readdir, readFile, rename } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { planPilotConnections } from "./pilot-connection-budget.mjs";
/**
 * DEC-BRAND-MULTI-STORE-ONE-INSTALLATION: the Stores this installation serves, as Tenant/Brand/Store
 * scopes, the installation's own Store first. DEC-MULTI-MERCHANT-ONE-INSTALLATION: each is of its own
 * Tenant and Brand. `resources.servedStores` lists the other Stores (absent: a single-Store
 * installation, as before). Never derived from a request.
 */
const referencePattern = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
export function servedStoresOf(resources) {
  // Batch 79 (store-hot-reload): a function is read on every call, so a Store opened or retired
  // while the installation runs is offered (or no longer offered) without a restart.
  const others =
    typeof resources.servedStores === "function"
      ? resources.servedStores()
      : (resources.servedStores ?? []);
  if (!Array.isArray(others) || others.length > 99)
    throw new Error("INTERNAL_SERVED_STORES_INVALID");
  const stores = [servedScopeOf(resources), ...others];
  if (
    stores.some((store) =>
      [store?.tenantReference, store?.brandReference, store?.storeReference].some(
        (value) => typeof value !== "string" || !referencePattern.test(value),
      ),
    ) ||
    new Set(stores.map((store) => store.storeReference)).size !== stores.length
  )
    throw new Error("INTERNAL_SERVED_STORES_INVALID");
  return Object.freeze(
    stores.map(({ tenantReference, brandReference, storeReference }) =>
      Object.freeze({ tenantReference, brandReference, storeReference }),
    ),
  );
}
/** This composition's own Store as a Tenant/Brand/Store scope. */
export function servedScopeOf(resources) {
  return {
    tenantReference: resources.publicProfile?.binding?.tenantReference,
    brandReference: resources.scope?.brandReference,
    storeReference: resources.scope?.storeReference,
  };
}
/** The served Store this selection names, or null (a Store this installation does not serve). */
export function servedStoreFor(resources, selected) {
  return (
    servedStoresOf(resources).find(
      (store) =>
        selected?.tenantReference === store.tenantReference &&
        selected?.brandReference === store.brandReference &&
        selected?.storeReference === store.storeReference,
    ) ?? null
  );
}

/**
 * The Store a staff member works in: the one named, or without a name the first served Store where
 * they are associated, so a person of another merchant signs in to their own merchant's Store.
 * WP-2423 item 10: without a name, a Store BOP paused or closed (`isOpen` false) is passed over for
 * the next one they work in, so closing one location never locks its owner out of the others. Only
 * when every Store they work in is closed is the first of them chosen, and its selection says so.
 */
export function createServedStoreTarget({ served, validateAssociation, isOpen, now }) {
  const current = typeof served === "function" ? served : () => served;
  return async (tx, authenticated, reference) => {
    const stores = current();
    const candidates =
      reference === undefined
        ? stores
        : stores.filter((store) => store.storeReference === reference);
    let closed = null;
    for (const store of candidates) {
      const at = now();
      if (!(await validateAssociation(tx, authenticated, store, at))) continue;
      if (reference !== undefined || isOpen === undefined || (await isOpen(tx, store, at)))
        return store;
      closed ??= store;
    }
    if (closed !== null) return closed;
    throw new Error("INTERNAL_MERCHANT_SCOPE_DENIED");
  };
}

/**
 * Whether the Store and its Brand are Active, by their owner's read (@bop/tenant), in the caller's
 * transaction; the caller's own Store scope is put back after. A read that fails throws as itself.
 */
export async function servedStoreIsOpen(tx, store, at) {
  const [prior] = (
    await tx.query(
      "SELECT current_setting('bop.brand_id',true) brand,current_setting('bop.store_id',true) store",
      [],
    )
  ).rows;
  // Loaded here, not at the top: pilot-ops imports this file, and its maintenance command runs under
  // plain node (runbook "Planned updates"), which cannot load the TypeScript source.
  const { createPostgresMerchantOrganizationSource } =
    await import("../../packages/bop/tenant/src/index.ts");
  const organizations = createPostgresMerchantOrganizationSource(tx, {
    brandReference: store.brandReference,
    storeReference: store.storeReference,
    observedAt: at,
  });
  let open;
  try {
    open =
      (await organizations.getBrand(store.brandReference)) !== null &&
      (await organizations.getStore(store.storeReference)) !== null;
  } catch (error) {
    if (error?.message !== "MERCHANT_ORGANIZATION_NOT_ACTIVE_DENIED") throw error;
    open = false;
  }
  await tx.query("SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)", [
    prior?.brand ?? "",
    prior?.store ?? "",
  ]);
  return open;
}

/**
 * `stores.json` in the installation directory: {"schemaVersion":1,"stores":["stores/<name>",…]},
 * each a Store runtime directory below this one. Absent: this installation serves one Store.
 * Batch 79 (store-hot-reload): an optional "retired":["stores/<name>",…] names listed Stores that
 * are no longer served. A retired Store keeps its place in "stores", so every other Store keeps its
 * place (and its local API port) while the installation runs; it is removed from the list only at
 * a planned restart. Its directory, records and history stay as they are.
 */
const storeEntryPattern = /^stores\/[a-z0-9][a-z0-9-]{0,62}$/u;
export function parseServedStoresList(text) {
  let value;
  try {
    value = JSON.parse(text);
  } catch (error) {
    throw Error("PILOT_HTTPS_STORES_INVALID", { cause: error });
  }
  const keys = value === null || typeof value !== "object" ? "" : Object.keys(value).sort().join();
  if (
    (keys !== "schemaVersion,stores" && keys !== "retired,schemaVersion,stores") ||
    value.schemaVersion !== 1 ||
    !Array.isArray(value.stores) ||
    value.stores.length > 99 ||
    new Set(value.stores).size !== value.stores.length ||
    value.stores.some((entry) => typeof entry !== "string" || !storeEntryPattern.test(entry)) ||
    (value.retired !== undefined &&
      (!Array.isArray(value.retired) ||
        new Set(value.retired).size !== value.retired.length ||
        value.retired.some((entry) => !value.stores.includes(entry))))
  )
    throw Error("PILOT_HTTPS_STORES_INVALID");
  const retired = new Set(value.retired ?? []);
  return Object.freeze({
    stores: Object.freeze([...value.stores]),
    retired: Object.freeze([...retired]),
    // Each served Store with its place in "stores" (its local API port is 4301 + slot).
    active: Object.freeze(
      value.stores.flatMap((relative, slot) =>
        retired.has(relative) ? [] : [Object.freeze({ relative, slot })],
      ),
    ),
  });
}
/** The whole `stores.json` as read now (`text` "" when absent), validated as one file. */
export async function readServedStoresFile(directory) {
  let text;
  try {
    text = await readFile(path.join(directory, "stores.json"), "utf8");
  } catch (error) {
    if (error?.code === "ENOENT")
      return Object.freeze({
        text: "",
        stores: Object.freeze([]),
        retired: Object.freeze([]),
        active: Object.freeze([]),
      });
    throw Error("PILOT_HTTPS_STORES_INVALID", { cause: error });
  }
  try {
    return Object.freeze({ text, ...parseServedStoresList(text) });
  } catch (error) {
    // Which file was refused (its digest only), so a refusal is reported once per file.
    error.digest = createHash("sha256").update(text).digest("hex");
    throw error;
  }
}
/** The served (not retired) Stores' directories, in `stores.json` order. */
export async function loadServedStoreDirectories(directory) {
  const { active } = await readServedStoresFile(directory);
  return Object.freeze(active.map((entry) => entry.relative));
}
/** Each served Store's local customer API port, from its place in `stores.json`. */
export const servedStoreApiPort = (slot) => 4301 + slot;

/**
 * WP-2423 (2026-11-02): which Stores can be served within the role's connections, and the rest.
 * The installation's Store always runs; a Store that doesn't fit is named and not started, and the
 * others keep their service (one bad Store never stops the others, 2026-10-31).
 */
export function admitServedStores(relatives, limit) {
  if (limit === null) return Object.freeze({ admitted: relatives, refused: Object.freeze([]) });
  const { admittedStores } = planPilotConnections({ storeCount: 1 + relatives.length, limit });
  const others = Math.max(admittedStores - 1, 0);
  return Object.freeze({
    admitted: Object.freeze(relatives.slice(0, others)),
    refused: Object.freeze(relatives.slice(others)),
  });
}
export const PILOT_CONNECTION_BUDGET_EXCEEDED = "PILOT_CONNECTION_BUDGET_EXCEEDED";
/** One line per refused Store, with what would admit it. Names and numbers only. */
export function reportConnectionBudget(
  refused,
  limit,
  write = (line) => process.stderr.write(line),
) {
  for (const store of refused)
    write(
      JSON.stringify({
        level: 50,
        event: PILOT_CONNECTION_BUDGET_EXCEEDED,
        store,
        roleLimit: limit,
      }) + "\n",
    );
}

/**
 * WP-2423 M73: the installation's one product photo directory, for the installation's Store and
 * every added Store (`stores/<name>`): the photos are public menu images named by the SHA-256 of
 * their bytes, so Stores share them safely, and the one HTTPS entry serves them from here.
 */
export function installationMediaDirectory(directory) {
  const root = /\/stores\/[a-z0-9][a-z0-9-]{0,62}\/?$/u.test(directory)
    ? path.dirname(path.dirname(path.resolve(directory)))
    : path.resolve(directory);
  return path.join(root, "media", "product-images");
}

const photoName = /^([0-9a-f]{64})\.(?:jpg|webp)$/u;
/**
 * WP-2423 M73: photos an added Store stored in its own directory before they were shared are
 * copied to the installation's (each checked against its name's digest first). Nothing is moved or
 * deleted, so running it again copies nothing. Answers counts only.
 */
export async function gatherStorePhotos(directory) {
  const target = installationMediaDirectory(directory);
  const counts = { copied: 0, present: 0, refused: 0 };
  let present;
  try {
    present = new Set(await readdir(target));
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
    present = new Set();
  }
  for (const relative of await loadServedStoreDirectories(directory)) {
    const source = path.join(directory, relative, "media", "product-images");
    let names;
    try {
      names = await readdir(source);
    } catch (error) {
      if (error?.code === "ENOENT") continue;
      throw error;
    }
    for (const name of names) {
      const match = photoName.exec(name);
      if (match === null) continue;
      if (present.has(name)) {
        counts.present += 1;
        continue;
      }
      const bytes = await readFile(path.join(source, name));
      if (createHash("sha256").update(bytes).digest("hex") !== match[1]) {
        counts.refused += 1;
        continue;
      }
      await mkdir(target, { recursive: true });
      const temporary = path.join(target, "." + name + ".gather.tmp");
      await copyFile(path.join(source, name), temporary);
      await rename(temporary, path.join(target, name));
      present.add(name);
      counts.copied += 1;
    }
  }
  return Object.freeze(counts);
}
