import type { AuditTransaction } from "@bop/audit";
import { parsePaymentReference } from "../../application/payment-provider-adapter.js";
import { decodeOrdinaryRefundObservation } from "../../application/ordinary-refund-observation.js";
import { cardMachinePaymentTakenMinor } from "../../application/card-machine-payment.js";
import { createPostgresCardMachinePaymentStore } from "./card-machine-payment-store.js";

const fail = (): never => {
  throw new Error("MERCHANT_RETIREMENT_REFUNDS_UNAVAILABLE");
};
function rows(result: unknown): readonly Record<string, unknown>[] {
  const value = (result as { readonly rows?: unknown } | null)?.rows;
  return Array.isArray(value) ? (value as readonly Record<string, unknown>[]) : fail();
}
const count = (value: unknown): number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : fail();
const terminal = new Set(["succeeded", "failed", "canceled"]);

/** A round staff cancelled at this Store, as Ordering recorded it (the caller reads Ordering). */
export interface RetiringStoreStaffCancellation {
  readonly cancellationReference: string;
  readonly orderReference: string;
  readonly orderBatchReference: string;
  readonly paymentAttemptReference: string;
  readonly refundDisposition: "Refund" | "AlreadyRefunded";
}

/**
 * Batch 81 (DEC-MERCHANT-RETIRE-ACCESS, coordinator decision 2026-12-10): how many refunds of this
 * Store are still in progress, so a merchant does not leave BOP while a guest waits for money or
 * for a decision. Read only, in the caller's transaction and this Store's scope. In progress:
 *
 * - an ordinary refund request not declined and not refunded on the Store's card machine, while
 *   one of its payments (a refund split over two cards has two) has nothing prepared for the
 *   payment provider yet, or was sent without the provider's result (succeeded, failed or
 *   canceled) — the same per-payment rule as the approval queue;
 * - a refund Payment owes because the paid order could not be fulfilled, or staff cancelled a
 *   paid round or pickup (compensation case), until its refund is confirmed;
 * - a round staff cancelled that was paid on the card machine or in cash, until staff record that
 *   refund, or paid online, before Payment opens its compensation case;
 * - a table's online refund without the provider's result;
 * - an approved refund of a charge that matched no order, without the provider's result.
 *
 * A refund the provider reported failed or canceled is not counted here: no money is moving.
 */
export async function countStoreRefundsInProgress(
  tx: { query(sql: string, values: readonly unknown[]): Promise<unknown> },
  scope: { readonly brandReference: string; readonly storeReference: string },
  input: { readonly staffCancellations: readonly RetiringStoreStaffCancellation[] },
): Promise<number> {
  const brand = String(parsePaymentReference(scope.brandReference)),
    store = String(parsePaymentReference(scope.storeReference));
  if (!Array.isArray(input?.staffCancellations)) return fail();
  const context = () =>
    tx.query("SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)", [
      brand,
      store,
    ]);
  await context();
  // Ordinary requests still open: how many payments each covers and how many have an operation.
  const requests = rows(
    await tx.query(
      `SELECT r.request_id::text AS request, jsonb_array_length(r.record_json->'payments') AS legs,
         (SELECT count(*)::int FROM rms_payment.ordinary_refund_operation o
           WHERE o.brand_id=r.brand_id AND o.store_id=r.store_id AND o.request_id=r.request_id) AS prepared
       FROM rms_payment.ordinary_refund_request r
       WHERE r.brand_id=$1 AND r.store_id=$2
         AND NOT EXISTS (SELECT 1 FROM rms_payment.ordinary_refund_decline d
           WHERE d.brand_id=r.brand_id AND d.store_id=r.store_id AND d.request_id=r.request_id)
         AND NOT EXISTS (SELECT 1 FROM rms_payment.card_machine_refund c
           WHERE c.brand_id=r.brand_id AND c.store_id=r.store_id AND c.source_kind='OrdinaryRefund' AND c.source_id=r.request_id)
       ORDER BY r.request_id`,
      [brand, store],
    ),
  );
  // Each prepared payment of those requests with the results its observations hold.
  const operations = rows(
    await tx.query(
      `SELECT o.request_id::text AS request,
         COALESCE((SELECT array_agg(b.record_json::text ORDER BY b.observation_id) FROM rms_payment.ordinary_refund_observation b
           WHERE b.brand_id=o.brand_id AND b.store_id=o.store_id AND b.operation_id=o.operation_id),'{}') AS observations
       FROM rms_payment.ordinary_refund_operation o
       WHERE o.brand_id=$1 AND o.store_id=$2
       ORDER BY o.operation_id`,
      [brand, store],
    ),
  );
  const open = new Set<string>();
  const known = new Set<string>();
  for (const row of requests) {
    if (typeof row.request !== "string") return fail();
    known.add(row.request);
    const legs = count(row.legs);
    if (legs === 0) return fail();
    if (count(row.prepared) < legs) open.add(row.request);
  }
  for (const row of operations) {
    if (typeof row.request !== "string" || !Array.isArray(row.observations)) return fail();
    if (!known.has(row.request)) continue; // declined or refunded on the card machine
    const answered = row.observations.some((record) => {
      const outcome = decodeOrdinaryRefundObservation(record).outcome as {
        readonly kind: string;
        readonly status?: unknown;
      };
      return outcome.kind === "RefundObservation" && terminal.has(String(outcome.status));
    });
    if (!answered) open.add(row.request);
  }
  await context();
  const others = rows(
    await tx.query(
      `SELECT (SELECT count(*)::int FROM rms_payment.dining_table_online_refund t
           WHERE t.brand_id=$1 AND t.store_id=$2 AND NOT EXISTS (SELECT 1 FROM rms_payment.dining_table_online_refund_outcome x
             WHERE x.brand_id=t.brand_id AND x.store_id=t.store_id AND x.online_refund_id=t.online_refund_id)) AS tables,
         (SELECT count(*)::int FROM rms_payment.unmatched_capture_refund_approval a
           WHERE a.brand_id=$1 AND a.store_id=$2 AND NOT EXISTS (SELECT 1 FROM rms_payment.unmatched_capture_refund_outcome x
             WHERE x.brand_id=a.brand_id AND x.store_id=a.store_id AND x.refund_id=a.refund_id)) AS unmatched,
         (SELECT count(*)::int FROM rms_payment.payment_compensation_case_history k
           WHERE k.brand_id=$1 AND k.store_id=$2 AND k.version=1 AND NOT EXISTS (SELECT 1 FROM rms_payment.payment_compensation_refund x
             WHERE x.brand_id=k.brand_id AND x.store_id=k.store_id AND x.case_id=k.case_id)) AS compensations,
         COALESCE((SELECT array_agg(k.payment_attempt_id::text) FROM rms_payment.payment_compensation_case_history k
           WHERE k.brand_id=$1 AND k.store_id=$2 AND k.version=1),'{}') AS cased`,
      [brand, store],
    ),
  )[0];
  if (others === undefined || !Array.isArray(others.cased)) return fail();
  const cased = new Set(others.cased.map(String));
  // Staff cancellations: on the card machine (or in cash) until staff record that refund; online
  // until the compensation case opens (it is counted above from then on).
  let cancellations = 0;
  const machine = createPostgresCardMachinePaymentStore({
    scope: { brandReference: brand, storeReference: store },
    authorize: async (t) => (t as unknown) === tx,
  });
  for (const record of input.staffCancellations) {
    if (record.refundDisposition === "AlreadyRefunded") continue;
    if (record.refundDisposition !== "Refund") return fail();
    const cancellation = String(parsePaymentReference(record.cancellationReference));
    const payment = await machine.loadByBatch(
      tx as unknown as AuditTransaction,
      String(parsePaymentReference(record.orderReference)),
      String(parsePaymentReference(record.orderBatchReference)),
    );
    if (payment === null) {
      if (!cased.has(String(parsePaymentReference(record.paymentAttemptReference))))
        cancellations++;
      continue;
    }
    const refunds = await machine.refunds(
      tx as unknown as AuditTransaction,
      payment.cardMachinePaymentReference,
    );
    const own = refunds.some(
      (refund) =>
        refund.sourceKind === "StaffCancellation" && refund.sourceReference === cancellation,
    );
    const refunded = refunds.reduce((sum, refund) => sum + refund.amountMinor, 0n);
    if (!own && cardMachinePaymentTakenMinor(payment) - refunded > 0n) cancellations++;
  }
  return (
    open.size +
    count(others.tables) +
    count(others.unmatched) +
    count(others.compensations) +
    cancellations
  );
}
