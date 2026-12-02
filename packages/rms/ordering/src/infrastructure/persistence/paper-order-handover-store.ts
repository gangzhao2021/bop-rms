import { appendAuditRecordInTransaction, type AuditTransaction } from "@bop/audit";

import { parseOrderingInstant, parseOrderingReference } from "../../domain/cart.js";

/**
 * WP-2423 batch 70 review (DEC-PAPER-SLIP-AMOUNT, runbook gap G5): a round staff entered from a
 * paper order after an outage that was already made and handed over (or served at its table) during
 * the outage. Ordering records the fact; Kitchen, Fulfillment and Dining finish their own work for
 * the round from it, as the staff member who said so. Append-only, one per round.
 */
export interface PaperOrderHandover {
  readonly orderReference: string;
  readonly orderBatchReference: string;
  readonly orderType: "Pickup" | "DineIn";
  /** When it was handed over: the paper slip's time. */
  readonly handedOverAt: string;
  /** Who entered the paper order and said it was handed over. */
  readonly actorReference: string;
  readonly recordedAt: string;
}

export class PaperOrderHandoverError extends Error {
  readonly code:
    | "PAPER_ORDER_HANDOVER_INPUT_INVALID"
    | "PAPER_ORDER_HANDOVER_NOT_PAPER"
    | "PAPER_ORDER_HANDOVER_UNAVAILABLE";
  constructor(code: PaperOrderHandoverError["code"]) {
    super("paper order handover is unavailable");
    this.name = "PaperOrderHandoverError";
    this.code = code;
  }
}
const fail = (
  code: PaperOrderHandoverError["code"] = "PAPER_ORDER_HANDOVER_UNAVAILABLE",
): never => {
  throw new PaperOrderHandoverError(code);
};
interface Scope {
  readonly brandReference: string;
  readonly storeReference: string;
}
interface Query {
  query(sql: string, values: readonly unknown[]): Promise<unknown>;
}

function rows(result: unknown): readonly Record<string, unknown>[] {
  const value = (result as { rows?: unknown } | null)?.rows;
  if (!Array.isArray(value)) return fail();
  return value as Record<string, unknown>[];
}
const instant = (column: string) =>
  `to_char(${column} AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;
const columns = `order_id::text AS order_ref,order_batch_id::text AS batch_ref,order_type,
 ${instant("handed_over_at")} AS handed_over_at,actor_id::text AS actor_ref,${instant("recorded_at")} AS recorded_at`;

function handoverFrom(row: Record<string, unknown>): PaperOrderHandover {
  try {
    if (row.order_type !== "Pickup" && row.order_type !== "DineIn") return fail();
    return Object.freeze({
      orderReference: String(parseOrderingReference(row.order_ref)),
      orderBatchReference: String(parseOrderingReference(row.batch_ref)),
      orderType: row.order_type,
      handedOverAt: String(parseOrderingInstant(row.handed_over_at)),
      actorReference: String(parseOrderingReference(row.actor_ref)),
      recordedAt: String(parseOrderingInstant(row.recorded_at)),
    });
  } catch (error) {
    if (error instanceof PaperOrderHandoverError) throw error;
    return fail();
  }
}
async function context(tx: Query, scope: Scope) {
  const brand = String(parseOrderingReference(scope.brandReference));
  const store = String(parseOrderingReference(scope.storeReference));
  await tx.query("SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)", [
    brand,
    store,
  ]);
  return { brand, store };
}

/** The back-entry window: a paper order is entered within 3 days of being handed over. */
export const paperOrderHandoverWindowMs = 72 * 60 * 60_000;

/**
 * Records that a round entered from paper was handed over during the outage. The round must be one
 * staff entered from paper (the database refuses any other); a second record for the same round
 * returns the first. Runs in the caller's authorized transaction.
 */
export async function recordPaperOrderHandover(
  tx: AuditTransaction,
  scope: Scope,
  input: {
    readonly orderReference: string;
    readonly orderBatchReference: string;
    readonly handedOverAt: string;
    readonly actorReference: string;
    readonly recordedAt: string;
    readonly auditReference: string;
  },
): Promise<{
  readonly status: "Created" | "AlreadyRecorded";
  readonly handover: PaperOrderHandover;
}> {
  let value: {
    orderReference: string;
    orderBatchReference: string;
    handedOverAt: string;
    actorReference: string;
    recordedAt: string;
    auditReference: string;
  };
  try {
    value = {
      orderReference: String(parseOrderingReference(input.orderReference)),
      orderBatchReference: String(parseOrderingReference(input.orderBatchReference)),
      handedOverAt: String(parseOrderingInstant(input.handedOverAt)),
      actorReference: String(parseOrderingReference(input.actorReference)),
      recordedAt: String(parseOrderingInstant(input.recordedAt)),
      auditReference: String(parseOrderingReference(input.auditReference)),
    };
  } catch {
    return fail("PAPER_ORDER_HANDOVER_INPUT_INVALID");
  }
  if (
    value.handedOverAt > value.recordedAt ||
    Date.parse(value.recordedAt) - Date.parse(value.handedOverAt) > paperOrderHandoverWindowMs
  )
    return fail("PAPER_ORDER_HANDOVER_INPUT_INVALID");
  const { brand, store } = await context(tx, scope);
  const prior = rows(
    await tx.query(
      `SELECT ${columns} FROM rms_ordering.paper_order_handover
 WHERE brand_id=$1 AND store_id=$2 AND order_batch_id=$3`,
      [brand, store, value.orderBatchReference],
    ),
  );
  const existing = prior[0];
  if (existing !== undefined) {
    const handover = handoverFrom(existing);
    if (handover.orderReference !== value.orderReference) return fail();
    return Object.freeze({ status: "AlreadyRecorded" as const, handover });
  }
  // The round's entry from paper, and its type, from Ordering's own records.
  const round = rows(
    await tx.query(
      `SELECT h.order_type FROM rms_ordering.order_batch b JOIN rms_ordering.order_header h
 ON h.brand_id=b.brand_id AND h.store_id=b.store_id AND h.order_id=b.order_id
 WHERE b.brand_id=$1 AND b.store_id=$2 AND b.order_batch_id=$3 AND b.order_id=$4 AND (
 EXISTS (SELECT 1 FROM rms_ordering.counter_order_entry e WHERE e.brand_id=b.brand_id
  AND e.store_id=b.store_id AND e.cart_id=b.source_cart_id AND e.recorded_after_outage)
 OR EXISTS (SELECT 1 FROM rms_ordering.staff_dining_round_entry e WHERE e.brand_id=b.brand_id
  AND e.store_id=b.store_id AND e.guest_session_id=b.submitted_by_actor_id AND e.recorded_after_outage))`,
      [brand, store, value.orderBatchReference, value.orderReference],
    ),
  );
  const orderType = round[0]?.order_type;
  if (round.length !== 1 || (orderType !== "Pickup" && orderType !== "DineIn"))
    return fail("PAPER_ORDER_HANDOVER_NOT_PAPER");
  await tx.query(
    `INSERT INTO rms_ordering.paper_order_handover (brand_id,store_id,order_id,order_batch_id,order_type,
 handed_over_at,actor_id,recorded_at,audit_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [
      brand,
      store,
      value.orderReference,
      value.orderBatchReference,
      orderType,
      value.handedOverAt,
      value.actorReference,
      value.recordedAt,
      value.auditReference,
    ],
  );
  await appendAuditRecordInTransaction(tx, {
    auditId: value.auditReference,
    brandId: brand,
    storeId: store,
    actor: { type: "User", reference: value.actorReference },
    actionCode: "ORDERING_PAPER_ORDER_HANDED_OVER",
    targetType: "OrderBatch",
    targetId: value.orderBatchReference,
    afterSummary: { handedOverAt: value.handedOverAt, orderType },
    reasonCode: "HANDED_OVER_DURING_OUTAGE",
    correlationId: value.orderBatchReference,
    occurredAt: value.recordedAt,
    sourceChannel: "MERCHANT_WEB",
    dataClassification: "Restricted",
    retentionPolicyCode: "AUDIT_DEFAULT",
    retentionPolicyVersion: 1,
  });
  const saved = rows(
    await tx.query(
      `SELECT ${columns} FROM rms_ordering.paper_order_handover
 WHERE brand_id=$1 AND store_id=$2 AND order_batch_id=$3`,
      [brand, store, value.orderBatchReference],
    ),
  );
  if (saved.length !== 1 || saved[0] === undefined) return fail();
  return Object.freeze({ status: "Created" as const, handover: handoverFrom(saved[0]) });
}

/**
 * The paper order handovers of a Store: of some Orders, or recorded since an instant (oldest first,
 * at most `limit`, after the `after` mark when given, so a reader pages through every mark of a
 * busy outage). Ordering's public read: Kitchen, Fulfillment and Dining finish their work from it.
 * Runs in the caller's authorized transaction, under its Store scope.
 */
export async function listPaperOrderHandovers(
  tx: Query,
  scope: Scope,
  query:
    | { readonly orderReferences: readonly string[] }
    | {
        readonly recordedSince: string;
        readonly limit: number;
        /** The last mark of the page before (its recordedAt and round): marks after it. */
        readonly after?: { readonly recordedAt: string; readonly orderBatchReference: string };
      },
): Promise<readonly PaperOrderHandover[]> {
  const byOrders = "orderReferences" in query;
  let filter: unknown[];
  try {
    if (byOrders) {
      if (query.orderReferences.length === 0) return Object.freeze([]);
      if (query.orderReferences.length > 500) return fail("PAPER_ORDER_HANDOVER_INPUT_INVALID");
      filter = [query.orderReferences.map((value) => String(parseOrderingReference(value)))];
    } else {
      if (!Number.isSafeInteger(query.limit) || query.limit < 1 || query.limit > 200)
        return fail("PAPER_ORDER_HANDOVER_INPUT_INVALID");
      filter = [
        String(parseOrderingInstant(query.recordedSince)),
        query.limit,
        query.after === undefined ? null : String(parseOrderingInstant(query.after.recordedAt)),
        query.after === undefined
          ? null
          : String(parseOrderingReference(query.after.orderBatchReference)),
      ];
    }
  } catch (error) {
    if (error instanceof PaperOrderHandoverError) throw error;
    return fail("PAPER_ORDER_HANDOVER_INPUT_INVALID");
  }
  const { brand, store } = await context(tx, scope);
  const found = rows(
    await tx.query(
      `SELECT ${columns} FROM rms_ordering.paper_order_handover WHERE brand_id=$1 AND store_id=$2 AND ${
        byOrders
          ? "order_id=ANY($3::uuid[]) ORDER BY recorded_at,order_batch_id LIMIT 1001"
          : "recorded_at>=$3::timestamptz AND ($5::timestamptz IS NULL OR (recorded_at,order_batch_id)>($5::timestamptz,$6::uuid)) ORDER BY recorded_at,order_batch_id LIMIT $4"
      }`,
      [brand, store, ...filter],
    ),
  );
  if (byOrders && found.length > 1000) return fail();
  return Object.freeze(found.map(handoverFrom));
}
