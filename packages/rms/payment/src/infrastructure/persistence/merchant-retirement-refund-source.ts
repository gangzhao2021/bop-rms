import { parsePaymentReference } from "../../application/payment-provider-adapter.js";
import { decodeOrdinaryRefundObservation } from "../../application/ordinary-refund-observation.js";

const fail = (): never => {
  throw new Error("MERCHANT_RETIREMENT_REFUNDS_UNAVAILABLE");
};
function rows(result: unknown): readonly Record<string, unknown>[] {
  const value = (result as { readonly rows?: unknown } | null)?.rows;
  return Array.isArray(value) ? (value as readonly Record<string, unknown>[]) : fail();
}
const terminal = new Set(["succeeded", "failed", "canceled"]);

/**
 * Batch 81 (DEC-MERCHANT-RETIRE-ACCESS, coordinator decision 2026-12-10): how many refunds of this
 * Store are still in progress, so a merchant does not leave BOP while a guest waits for money or
 * for a decision. Read only, in the caller's transaction and this Store's scope. In progress:
 *
 * - a refund request no one approved or declined, not refunded on the Store's card machine;
 * - an approved request with nothing sent to the payment provider and not refunded on the machine;
 * - a refund sent to the provider whose result (succeeded, failed or canceled) is not yet known;
 * - a table's online refund without the provider's result;
 * - an approved refund of a charge that matched no order, without the provider's result.
 *
 * A refund the provider reported failed or canceled is not counted here: no money is moving.
 */
export async function countStoreRefundsInProgress(
  tx: { query(sql: string, values: readonly unknown[]): Promise<unknown> },
  scope: { readonly brandReference: string; readonly storeReference: string },
): Promise<number> {
  const brand = String(parsePaymentReference(scope.brandReference)),
    store = String(parsePaymentReference(scope.storeReference));
  await tx.query("SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)", [
    brand,
    store,
  ]);
  const waiting = rows(
    await tx.query(
      `SELECT count(*)::int AS n FROM rms_payment.ordinary_refund_request r
       WHERE r.brand_id=$1 AND r.store_id=$2
         AND NOT EXISTS (SELECT 1 FROM rms_payment.ordinary_refund_decline d
           WHERE d.brand_id=r.brand_id AND d.store_id=r.store_id AND d.request_id=r.request_id)
         AND NOT EXISTS (SELECT 1 FROM rms_payment.ordinary_refund_operation o
           WHERE o.brand_id=r.brand_id AND o.store_id=r.store_id AND o.request_id=r.request_id)
         AND NOT EXISTS (SELECT 1 FROM rms_payment.card_machine_refund c
           WHERE c.brand_id=r.brand_id AND c.store_id=r.store_id AND c.source_kind='OrdinaryRefund' AND c.source_id=r.request_id)`,
      [brand, store],
    ),
  )[0]?.n;
  // Every Provider operation of the Store with the result kinds its observations hold.
  const sent = rows(
    await tx.query(
      `SELECT o.operation_id::text AS operation,
         COALESCE((SELECT array_agg(b.record_json::text ORDER BY b.observation_id) FROM rms_payment.ordinary_refund_observation b
           WHERE b.brand_id=o.brand_id AND b.store_id=o.store_id AND b.operation_id=o.operation_id),'{}') AS observations
       FROM rms_payment.ordinary_refund_operation o
       WHERE o.brand_id=$1 AND o.store_id=$2
         AND NOT EXISTS (SELECT 1 FROM rms_payment.ordinary_refund_decline d
           WHERE d.brand_id=o.brand_id AND d.store_id=o.store_id AND d.request_id=o.request_id)
       ORDER BY o.operation_id`,
      [brand, store],
    ),
  );
  let unknown = 0;
  for (const row of sent) {
    if (!Array.isArray(row.observations)) return fail();
    const known = row.observations.some((record) => {
      const outcome = decodeOrdinaryRefundObservation(record).outcome as {
        readonly kind: string;
        readonly status?: unknown;
      };
      return outcome.kind === "RefundObservation" && terminal.has(String(outcome.status));
    });
    if (!known) unknown++;
  }
  const others = rows(
    await tx.query(
      `SELECT (SELECT count(*)::int FROM rms_payment.dining_table_online_refund t
           WHERE t.brand_id=$1 AND t.store_id=$2 AND NOT EXISTS (SELECT 1 FROM rms_payment.dining_table_online_refund_outcome x
             WHERE x.brand_id=t.brand_id AND x.store_id=t.store_id AND x.online_refund_id=t.online_refund_id)) AS tables,
         (SELECT count(*)::int FROM rms_payment.unmatched_capture_refund_approval a
           WHERE a.brand_id=$1 AND a.store_id=$2 AND NOT EXISTS (SELECT 1 FROM rms_payment.unmatched_capture_refund_outcome x
             WHERE x.brand_id=a.brand_id AND x.store_id=a.store_id AND x.refund_id=a.refund_id)) AS unmatched`,
      [brand, store],
    ),
  )[0];
  const counts = [waiting, others?.tables, others?.unmatched];
  if (!counts.every((n) => typeof n === "number" && Number.isSafeInteger(n) && n >= 0))
    return fail();
  return (counts as number[]).reduce((sum, n) => sum + n, unknown);
}
