import type { ConsumerTransaction } from "@bop/eventing";
import {
  PickupHandoffError,
  parsePickupInPersonVerificationRecord,
} from "../../contracts/pickup-handoff.js";
import { decodePickupHandoffRecord } from "../../application/pickup-handoff-record.js";
function unavailable(): never {
  throw new PickupHandoffError("PICKUP_HANDOFF_INPUT_INVALID");
}
function at(value: unknown) {
  return value instanceof Date ? value.toISOString() : value;
}
/** Internal owner reader; current callers hold aggregate lock and authorization. */
export async function readPickupHandoffHistory(
  tx: ConsumerTransaction,
  brand: string,
  store: string,
  fulfillment: string,
) {
  const args = [brand, store, fulfillment];
  const operations = (
    await tx.query(
      "SELECT *,handoff_record_json::text AS record_json FROM rms_fulfillment.pickup_handoff_operation WHERE brand_id=$1 AND store_id=$2 AND fulfillment_id=$3 ORDER BY aggregate_version_after",
      args,
    )
  ).rows;
  const records = (
    await tx.query(
      "SELECT * FROM rms_fulfillment.pickup_handoff_record WHERE brand_id=$1 AND store_id=$2 AND fulfillment_id=$3",
      args,
    )
  ).rows;
  const items = (
    await tx.query(
      "SELECT * FROM rms_fulfillment.pickup_handoff_item WHERE brand_id=$1 AND store_id=$2 AND fulfillment_id=$3",
      args,
    )
  ).rows;
  if (operations.length !== records.length) return unavailable();
  let itemCount = 0;
  const effects = operations.map((o) => {
    const effect = decodePickupHandoffRecord(o.record_json),
      r = effect.record;
    const row = records.find((record) => record.pickup_handoff_id === r.handoffReference);
    if (
      !row ||
      r.brandReference !== brand ||
      r.storeReference !== store ||
      r.fulfillmentReference !== fulfillment ||
      effect.operation.operationReference !== o.pickup_handoff_operation_id ||
      effect.operation.idempotencyReference !== o.idempotency_id ||
      effect.operation.correlationReference !== o.correlation_id ||
      effect.operation.aggregateVersionBefore.toString() !== o.aggregate_version_before ||
      effect.operation.aggregateVersionAfter.toString() !== o.aggregate_version_after ||
      effect.operation.phaseBefore !== o.phase_before ||
      effect.operation.phaseAfter !== o.phase_after ||
      r.handoffReference !== o.pickup_handoff_id ||
      r.actorReference !== o.actor_id ||
      r.handedOverAt !== at(o.occurred_at) ||
      r.handedOverAt !== at(row.handed_over_at) ||
      r.pickupLocationReference !== row.pickup_location_id ||
      r.verificationReference !==
        (r.verificationMethod === "InPerson"
          ? row.pickup_in_person_verification_id
          : row.pickup_proof_verification_id) ||
      r.verificationMethod !== row.verification_method ||
      r.recipientType !== row.recipient_type ||
      r.recipientDisplayMask !== row.recipient_display_mask ||
      r.actorReference !== row.actor_id ||
      r.deviceReference !== row.device_id ||
      r.validationStatus !== row.validation_status
    )
      return unavailable();
    const lines = items.filter((line) => line.pickup_handoff_id === r.handoffReference);
    if (lines.length !== effect.items.length) return unavailable();
    for (const line of effect.items) {
      const stored = lines.find((i) => i.fulfillment_item_id === line.fulfillmentItemReference);
      if (
        !stored ||
        stored.handed_over_quantity !== line.quantity ||
        stored.cumulative_handed_over_quantity !== line.cumulativeHandedOverQuantity
      )
        return unavailable();
    }
    itemCount += lines.length;
    return effect;
  });
  if (itemCount !== items.length) return unavailable();
  return effects;
}

/** WP-2423: in-person verifications of a fulfillment (staff verified a customer without a proof). */
export async function readPickupInPersonVerifications(
  tx: ConsumerTransaction,
  brand: string,
  store: string,
  fulfillment: string,
) {
  const rows = (
    await tx.query(
      "SELECT * FROM rms_fulfillment.pickup_in_person_verification WHERE brand_id=$1 AND store_id=$2 AND fulfillment_id=$3 ORDER BY verified_at",
      [brand, store, fulfillment],
    )
  ).rows;
  return rows.map((row) => {
    if (row.brand_id !== brand || row.store_id !== store || row.fulfillment_id !== fulfillment)
      return unavailable();
    return parsePickupInPersonVerificationRecord({
      verificationReference: row.pickup_in_person_verification_id,
      correlationReference: row.correlation_id,
      fulfillmentReference: row.fulfillment_id,
      brandReference: row.brand_id,
      storeReference: row.store_id,
      verificationMethod: "InPerson",
      identityCheck: row.identity_check,
      reason: row.reason,
      // WP-2423: present only when the customer could not show a still-valid code (older rows and
      // other reasons have none).
      ...(row.code_not_shown_cause === null || row.code_not_shown_cause === undefined
        ? {}
        : { codeNotShownCause: row.code_not_shown_cause }),
      verifiedByActorReference: row.verified_by_actor_id,
      verifiedAt: at(row.verified_at),
    });
  });
}

/**
 * Batch 77 (b76 live, Test Merchant 2: Orders, Home and Pickup answered 503 every time): the first
 * Orders page lists every table still seated from an earlier day beside 50 other earlier-day Orders
 * and the newest 50, so a per-order read can be given more than 100 references. Such a list is read
 * in pages of at most 100 through the same indexed statement, never refused whole. The caller
 * bounds the list (the page it lists).
 */
export const orderReferencePageSize = 100;
export async function readInReferencePages<T>(
  references: readonly string[],
  read: (page: readonly string[]) => Promise<Iterable<T>>,
): Promise<T[]> {
  const out: T[] = [];
  for (let start = 0; start < references.length; start += orderReferencePageSize)
    for (const entry of await read(references.slice(start, start + orderReferencePageSize)))
      out.push(entry);
  return out;
}

/**
 * WP-2423: which of the given Orders of the Store were closed as not collected at pickup (for the
 * operations order queue). Caller authorizes and owns the transaction.
 */
export async function listStoreUncollectedPickupOrders(
  tx: ConsumerTransaction,
  scope: { readonly brandReference: string; readonly storeReference: string },
  orderReferences: readonly string[],
): Promise<ReadonlySet<string>> {
  if (orderReferences.length === 0) return new Set();
  if (orderReferences.length > orderReferencePageSize)
    return new Set(
      await readInReferencePages(orderReferences, async (page) =>
        listStoreUncollectedPickupOrders(tx, scope, page),
      ),
    );
  await tx.query("SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)", [
    scope.brandReference,
    scope.storeReference,
  ]);
  const rows = (
    await tx.query(
      "SELECT f.order_id::text order_id FROM rms_fulfillment.pickup_not_collected_record n " +
        "JOIN rms_fulfillment.fulfillment f ON f.brand_id=n.brand_id AND f.store_id=n.store_id AND f.fulfillment_id=n.fulfillment_id " +
        "WHERE n.brand_id=$1 AND n.store_id=$2 AND f.order_id=ANY($3::uuid[])",
      [scope.brandReference, scope.storeReference, orderReferences],
    )
  ).rows;
  return new Set(rows.map((row) => String(row.order_id)));
}

/**
 * WP-2423: when the Store closed this pickup Order as not collected, for the customer's order status
 * (null when it was not), and why (store-service-controls v15 M46: at closing, or after the hold).
 * Caller authorizes the customer's access and owns the transaction.
 */
export async function loadPickupNotCollected(
  tx: ConsumerTransaction,
  scope: { readonly brandReference: string; readonly storeReference: string },
  orderReference: string,
): Promise<{
  readonly closedAt: string;
  readonly reason: "NotCollected" | "StoreClosing";
} | null> {
  await tx.query("SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)", [
    scope.brandReference,
    scope.storeReference,
  ]);
  const rows = (
    await tx.query(
      "SELECT n.closed_at,n.reason FROM rms_fulfillment.pickup_not_collected_record n " +
        "JOIN rms_fulfillment.fulfillment f ON f.brand_id=n.brand_id AND f.store_id=n.store_id AND f.fulfillment_id=n.fulfillment_id " +
        "WHERE n.brand_id=$1 AND n.store_id=$2 AND f.order_id=$3 LIMIT 2",
      [scope.brandReference, scope.storeReference, orderReference],
    )
  ).rows;
  if (rows.length > 1) return unavailable();
  const row = rows[0];
  if (!row) return null;
  const closedAt =
    row.closed_at instanceof Date
      ? row.closed_at.toISOString()
      : new Date(String(row.closed_at)).toISOString();
  if (row.reason !== "NotCollected" && row.reason !== "StoreClosing") return unavailable();
  return Object.freeze({ closedAt, reason: row.reason });
}

/**
 * WP-2423 M61: who handed one pickup Order over, and when (each recorded handoff, earliest first),
 * for the order's record. Fulfillment's own append-only records; the caller authorizes and owns
 * the transaction. No recipient details are returned.
 */
export async function listOrderPickupHandoffActors(
  tx: ConsumerTransaction,
  scope: { readonly brandReference: string; readonly storeReference: string },
  orderReference: string,
): Promise<readonly { readonly actorReference: string; readonly handedOverAt: string }[]> {
  await tx.query("SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)", [
    scope.brandReference,
    scope.storeReference,
  ]);
  const rows = (
    await tx.query(
      "SELECT h.actor_id::text actor_id,h.handed_over_at FROM rms_fulfillment.pickup_handoff_record h " +
        "JOIN rms_fulfillment.fulfillment f ON f.brand_id=h.brand_id AND f.store_id=h.store_id AND f.fulfillment_id=h.fulfillment_id " +
        "WHERE h.brand_id=$1 AND h.store_id=$2 AND f.order_id=$3 ORDER BY h.handed_over_at,h.pickup_handoff_id LIMIT 101",
      [scope.brandReference, scope.storeReference, orderReference],
    )
  ).rows;
  if (rows.length > 100) return unavailable();
  return Object.freeze(
    rows.map((row) =>
      Object.freeze({
        actorReference: String(row.actor_id),
        handedOverAt: String(at(row.handed_over_at)),
      }),
    ),
  );
}
