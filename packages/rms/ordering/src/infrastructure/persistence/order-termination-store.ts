import { resolveOrderRevisionChain } from "../../domain/order-revision-chain.js";
import {
  ORDER_REVISION_KIND_POLICY,
  isTerminalOrderRevisionKind,
  persistedOrderRevisionKindPolicy,
  type OrderRevisionKind,
} from "../../domain/order-revision-kind.js";
import { orderRevisionOperationBoundSql } from "./order-revision-binding.js";
import { decodeOrderFulfillmentCompletionRecord } from "../../application/order-fulfillment-completion-record.js";
import { parseOrderInitialExecution } from "../../application/order-initial-execution.js";
import { appendAuditRecordInTransaction, validateAuditRecord } from "@bop/audit";
import type { ConsumerTransaction } from "@bop/eventing";
import {
  parseOrderTerminationRecord,
  OrderTerminationError,
  type OrderTerminationRecord,
} from "../../application/order-termination-record.js";
import { parseOrderingReference, parseOrderingInstant } from "../../domain/cart.js";
import { orderReferencePageSize, readInReferencePages } from "./merchant-order-index.js";

const columns = {
  terminationReference: "termination_id",
  operationReference: "operation_id",
  brandReference: "brand_id",
  storeReference: "store_id",
  orderReference: "order_id",
  orderBatchReference: "order_batch_id",
  expectedOrderVersion: "expected_order_version",
  terminatedOrderVersion: "terminated_order_version",
  expectedSourceCheckpoint: "expected_source_checkpoint",
  previousPhase: "previous_phase",
  phase: "phase",
  actorType: "actor_type",
  actorReference: "actor_id",
  purposeCode: "purpose_code",
  permissionCode: "permission_code",
  reasonCode: "reason_code",
  workflowVersionReference: "workflow_version_id",
  transitionReference: "transition_id",
  sourceDigest: "source_digest",
  terminatedAt: "terminated_at",
} as const;
const keys = Object.keys(columns) as (keyof typeof columns)[];
const selection = keys.map((key) => columns[key] + ' AS "' + key + '"').join(",");
/**
 * Batch 37: the initial window's point reads of one Order, named so a list read in a snapshot can
 * answer them for every listed Order at once (order-list-point-reads.ts), with the same text.
 */
export const orderInitialPointStatements = Object.freeze({
  original:
    "SELECT h.aggregate_version,h.canonical_phase,b.submission_id,b.submitted_at FROM rms_ordering.order_header h " +
    "JOIN rms_ordering.order_batch b ON b.brand_id=h.brand_id AND b.store_id=h.store_id AND b.order_id=h.order_id " +
    "WHERE h.brand_id=$1 AND h.store_id=$2 AND h.order_id=$3 AND b.order_batch_id=$4",
  accepted:
    "SELECT acceptance_id,order_batch_id,expected_order_version,accepted_order_version,accepted_at FROM rms_ordering.order_acceptance_record " +
    "WHERE brand_id=$1 AND store_id=$2 AND order_id=$3 LIMIT 2",
  itemCancellations:
    "SELECT cancellation_id::text AS cancellation,order_batch_id::text AS batch,expected_order_version,cancelled_order_version," +
    "expected_source_checkpoint::text AS checkpoint,cancelled_at FROM rms_ordering.order_item_staff_cancellation " +
    "WHERE brand_id=$1 AND store_id=$2 AND order_id=$3 ORDER BY cancelled_order_version LIMIT 101",
  terminal:
    "SELECT " +
    selection +
    " FROM rms_ordering.order_termination_record WHERE brand_id=$1 AND store_id=$2 AND order_id=$3 LIMIT 2",
  completion:
    "SELECT completion_record_json::text AS record FROM rms_ordering.order_fulfillment_completion_record " +
    "WHERE brand_id=$1 AND store_id=$2 AND order_id=$3 LIMIT 2",
  orderType:
    "SELECT order_type FROM rms_ordering.order_header WHERE brand_id=$1 AND store_id=$2 AND order_id=$3",
});
/** Batch 37: the termination record columns (the batch form of `terminal` reads the same). */
export const orderTerminationSelection = selection;
const fail = (conflict = false): never => {
  throw new OrderTerminationError(
    conflict ? "ORDER_TERMINATION_CONFLICT" : "ORDER_TERMINATION_UNAVAILABLE",
  );
};
function bind(row: Record<string, unknown> | undefined) {
  return parseOrderTerminationRecord({
    ...row,
    terminatedAt:
      row?.terminatedAt instanceof Date ? row.terminatedAt.toISOString() : row?.terminatedAt,
  });
}
type Scope = Readonly<{
  brandReference: string;
  storeReference: string;
  orderReference: string;
  orderBatchReference: string;
}>;
async function setScope(
  tx: ConsumerTransaction,
  scope: Pick<Scope, "brandReference" | "storeReference">,
) {
  await tx.query("SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)", [
    scope.brandReference,
    scope.storeReference,
  ]);
}

/**
 * WP-2423 lock order: an Order's disposition fence is the first lock a transaction takes on that
 * Order, before any Identity/Dining row lock (a dine-in guest's identity check reads the table row
 * FOR SHARE; acceptance and payment outcomes lock it FOR UPDATE after this fence). Composition
 * roots that check identity in the same transaction take this fence first. Re-entrant.
 */
export async function acquireOrderDispositionFence(
  tx: ConsumerTransaction,
  scope: Readonly<{ brandReference: string; storeReference: string; orderReference: string }>,
) {
  await fence(tx, {
    brandReference: parseOrderingReference(scope.brandReference),
    storeReference: parseOrderingReference(scope.storeReference),
    orderReference: parseOrderingReference(scope.orderReference),
  });
}

async function fence(tx: ConsumerTransaction, scope: Omit<Scope, "orderBatchReference">) {
  await tx.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
    "OrderingOrderDisposition:" +
      scope.brandReference +
      ":" +
      scope.storeReference +
      ":" +
      scope.orderReference,
  ]);
}
async function current(tx: ConsumerTransaction, scope: Scope) {
  return (await currentChain(tx, scope)).execution;
}
async function currentChain(tx: ConsumerTransaction, scope: Scope) {
  const completed = await tx.query(
    "SELECT completion_id FROM rms_ordering.order_fulfillment_completion_record WHERE brand_id=$1 AND store_id=$2 AND order_id=$3 LIMIT 1",
    [scope.brandReference, scope.storeReference, scope.orderReference],
  );
  // This reader represents only the initial window; never return stale Accepted after delivery.
  if (completed.rows.length !== 0) return fail(true);
  return initialHistoryChain(tx, scope);
}

async function initialHistory(tx: ConsumerTransaction, scope: Scope) {
  return (await initialHistoryChain(tx, scope)).execution;
}

/** One revision of the initial window, in chain order (version and checkpoint it produced). */
export type OrderInitialRevision = Readonly<{
  kind: Extract<
    OrderRevisionKind,
    "Initial" | "Acceptance" | "StaffItemCancellation" | "Termination"
  >;
  version: number;
  checkpoint: string;
}>;

/**
 * Whether work issued from the initial-window revision at `sourceVersion`/`sourceCheckpoint` is
 * still current. "Exact": no later revision. "Issued": every later revision only cancelled item
 * lines inside the Order (policy `cancellation: "StaffItems"`); that cancellation retires the same
 * lines' kitchen and fulfillment work in its own transaction, so the remaining work is unchanged.
 * Any other later revision (termination, whole-Batch cancellation) makes the issued work stale.
 */
export function initialRevisionIsCurrent(
  revisions: readonly OrderInitialRevision[],
  sourceVersion: bigint,
  sourceCheckpoint: string,
  revision: "Exact" | "Issued",
): boolean {
  const index = revisions.findIndex(
    (entry) => BigInt(entry.version) === sourceVersion && entry.checkpoint === sourceCheckpoint,
  );
  if (index < 0) return false;
  const later = revisions.slice(index + 1);
  if (revision === "Exact") return later.length === 0;
  return later.every(
    (entry) => ORDER_REVISION_KIND_POLICY[entry.kind].cancellation === "StaffItems",
  );
}

async function initialHistoryChain(tx: ConsumerTransaction, scope: Scope) {
  const revisions: OrderInitialRevision[] = [];
  const values = [
    scope.brandReference,
    scope.storeReference,
    scope.orderReference,
    scope.orderBatchReference,
  ];
  const original = await tx.query(
    orderInitialPointStatements.original + " FOR SHARE OF h,b",
    values,
  );
  const row = original.rows[0];
  if (
    original.rows.length !== 1 ||
    row?.aggregate_version !== 1 ||
    row.canonical_phase !== "Submitted"
  )
    return fail();
  let state = Object.freeze({
    brandReference: scope.brandReference,
    storeReference: scope.storeReference,
    orderReference: scope.orderReference,
    orderBatchReference: scope.orderBatchReference,
    phase: "Submitted" as "Submitted" | "Accepted" | "Cancelled" | "Rejected",
    version: 1 as number,
    checkpoint: parseOrderingReference(row.submission_id),
    occurredAt: parseOrderingInstant(
      row.submitted_at instanceof Date ? row.submitted_at.toISOString() : row.submitted_at,
    ),
  });
  revisions.push({ kind: "Initial", version: state.version, checkpoint: state.checkpoint });
  const accepted = await tx.query(orderInitialPointStatements.accepted, values.slice(0, 3));
  if (accepted.rows.length > 1) return fail(true);
  if (accepted.rows.length === 1) {
    const a = accepted.rows[0];
    if (
      !a ||
      a.order_batch_id !== scope.orderBatchReference ||
      a.expected_order_version !== state.version ||
      a.accepted_order_version !== state.version + 1
    )
      return fail(true);
    const at = parseOrderingInstant(
      a.accepted_at instanceof Date ? a.accepted_at.toISOString() : a.accepted_at,
    );
    if (at < state.occurredAt) return fail(true);
    state = Object.freeze({
      ...state,
      phase: "Accepted",
      version: a.accepted_order_version,
      checkpoint: parseOrderingReference(a.acceptance_id),
      occurredAt: at,
    });
    revisions.push({ kind: "Acceptance", version: state.version, checkpoint: state.checkpoint });
  }
  // WP-2423 Q6 step 2a: staff item cancellations after acceptance advance the Order version while
  // the Order stays Accepted with its remaining lines.
  const itemCancellations = await tx.query(
    orderInitialPointStatements.itemCancellations,
    values.slice(0, 3),
  );
  if (itemCancellations.rows.length > 100) return fail(true);
  for (const c of itemCancellations.rows) {
    const at = parseOrderingInstant(
      c.cancelled_at instanceof Date ? c.cancelled_at.toISOString() : c.cancelled_at,
    );
    if (
      state.phase !== "Accepted" ||
      c.batch !== scope.orderBatchReference ||
      c.expected_order_version !== state.version ||
      c.cancelled_order_version !== state.version + 1 ||
      c.checkpoint !== state.checkpoint ||
      at < state.occurredAt
    )
      return fail(true);
    state = Object.freeze({
      ...state,
      version: c.cancelled_order_version,
      checkpoint: parseOrderingReference(c.cancellation),
      occurredAt: at,
    });
    revisions.push({
      kind: "StaffItemCancellation",
      version: state.version,
      checkpoint: state.checkpoint,
    });
  }
  const terminal = await tx.query(orderInitialPointStatements.terminal, values.slice(0, 3));
  if (terminal.rows.length > 1) return fail(true);
  if (terminal.rows.length === 1) {
    const t = bind(terminal.rows[0]);
    if (
      t.brandReference !== scope.brandReference ||
      t.storeReference !== scope.storeReference ||
      t.orderReference !== scope.orderReference ||
      t.orderBatchReference !== scope.orderBatchReference ||
      t.expectedOrderVersion !== state.version ||
      t.expectedSourceCheckpoint !== state.checkpoint ||
      t.previousPhase !== state.phase ||
      t.terminatedAt < state.occurredAt
    )
      return fail(true);
    state = Object.freeze({
      ...state,
      phase: t.phase,
      version: t.terminatedOrderVersion,
      checkpoint: t.terminationReference,
      occurredAt: t.terminatedAt,
    });
    revisions.push({ kind: "Termination", version: state.version, checkpoint: state.checkpoint });
  }
  return Object.freeze({
    execution: parseOrderInitialExecution(state),
    revisions: Object.freeze(revisions.map((revision) => Object.freeze(revision))),
  });
}

/** Current initial acceptance/termination only. Kitchen, amendment and financial gates remain separate. */
export function createPostgresOrderInitialExecutionReader(options: {
  brandReference: string;
  storeReference: string;
  authorize(transaction: ConsumerTransaction, scope: Scope): Promise<boolean>;
}) {
  const brand = parseOrderingReference(options.brandReference),
    store = parseOrderingReference(options.storeReference);
  return Object.freeze({
    async loadByBatch(input: {
      transaction: ConsumerTransaction;
      orderReference: string;
      orderBatchReference: string;
    }) {
      const scope = Object.freeze({
        brandReference: brand,
        storeReference: store,
        orderReference: parseOrderingReference(input.orderReference),
        orderBatchReference: parseOrderingReference(input.orderBatchReference),
      });
      await setScope(input.transaction, scope);
      if ((await options.authorize(input.transaction, scope)) !== true) return fail();
      await fence(input.transaction, scope);
      return current(input.transaction, scope);
    },
    /**
     * The current initial window plus the revisions that produced it, so a caller holding an
     * earlier revision (an issued kitchen ticket) can tell which kinds followed it. Same fence,
     * authorization and fail-closed rules as `loadByBatch`.
     */
    async loadChainByBatch(input: {
      transaction: ConsumerTransaction;
      orderReference: string;
      orderBatchReference: string;
    }) {
      const scope = Object.freeze({
        brandReference: brand,
        storeReference: store,
        orderReference: parseOrderingReference(input.orderReference),
        orderBatchReference: parseOrderingReference(input.orderBatchReference),
      });
      await setScope(input.transaction, scope);
      if ((await options.authorize(input.transaction, scope)) !== true) return fail();
      await fence(input.transaction, scope);
      return currentChain(input.transaction, scope);
    },
  });
}

/** Resolve the sole Pickup Batch without relying on a caller-supplied submission reference. */
export function createPostgresPickupOrderCompletionLookup(options: {
  brandReference: string;
  storeReference: string;
  authorize(
    transaction: ConsumerTransaction,
    scope: Omit<Scope, "orderBatchReference">,
  ): Promise<boolean>;
}) {
  const brand = parseOrderingReference(options.brandReference),
    store = parseOrderingReference(options.storeReference);
  return Object.freeze({
    async loadByOrder(input: { transaction: ConsumerTransaction; orderReference: string }) {
      const scope = Object.freeze({
        brandReference: brand,
        storeReference: store,
        orderReference: parseOrderingReference(input.orderReference),
      });
      const tx = input.transaction;
      await setScope(tx, scope);
      if ((await options.authorize(tx, scope)) !== true) return fail();
      await fence(tx, scope);
      const result = await tx.query(
        "SELECT h.order_type,b.order_batch_id,b.submission_id FROM rms_ordering.order_header h " +
          "JOIN rms_ordering.order_batch b ON b.brand_id=h.brand_id AND b.store_id=h.store_id AND b.order_id=h.order_id " +
          "WHERE h.brand_id=$1 AND h.store_id=$2 AND h.order_id=$3 " +
          "ORDER BY b.submitted_at,b.order_batch_id LIMIT 10002 FOR SHARE OF h,b",
        [brand, store, scope.orderReference],
      );
      if (result.rows.length === 0) return null;
      const row = result.rows[0];
      if (result.rows.length !== 1 || row?.order_type !== "Pickup") return fail(true);
      return Object.freeze({
        ...scope,
        orderBatchReference: parseOrderingReference(row.order_batch_id),
        submissionReference: parseOrderingReference(row.submission_id),
      });
    },
  });
}

/** Owner history query; no projection, financial finality or action eligibility is inferred. */
export function createPostgresOrderExecutionReader(options: {
  brandReference: string;
  storeReference: string;
  sha256(value: string): string;
  authorize(transaction: ConsumerTransaction, scope: Scope): Promise<boolean>;
}) {
  const brand = parseOrderingReference(options.brandReference),
    store = parseOrderingReference(options.storeReference);
  return Object.freeze({
    async loadByBatch(input: {
      transaction: ConsumerTransaction;
      orderReference: string;
      orderBatchReference: string;
    }) {
      const tx = input.transaction;
      const scope = Object.freeze({
        brandReference: brand,
        storeReference: store,
        orderReference: parseOrderingReference(input.orderReference),
        orderBatchReference: parseOrderingReference(input.orderBatchReference),
      });
      await setScope(tx, scope);
      if ((await options.authorize(tx, scope)) !== true) return fail();
      await fence(tx, scope);
      const initial = await initialHistory(tx, scope);
      const saved = await tx.query(orderInitialPointStatements.completion, [
        brand,
        store,
        scope.orderReference,
      ]);
      if (saved.rows.length > 1) return fail(true);
      if (saved.rows.length === 0) return Object.freeze({ ...initial, completion: null });
      const completion = decodeOrderFulfillmentCompletionRecord(
        saved.rows[0]?.record,
        options.sha256,
      );
      if (
        completion.brandReference !== brand ||
        completion.storeReference !== store ||
        completion.orderReference !== scope.orderReference ||
        completion.orderBatchReference !== scope.orderBatchReference ||
        completion.phaseBefore !== initial.phase ||
        completion.expectedOrderVersion !== initial.version ||
        completion.expectedSourceCheckpoint !== initial.checkpoint ||
        completion.completedAt < initial.occurredAt
      )
        return fail(true);
      const header = await tx.query(orderInitialPointStatements.orderType + " FOR SHARE", [
        brand,
        store,
        scope.orderReference,
      ]);
      if (header.rows.length !== 1 || header.rows[0]?.order_type !== "Pickup") return fail(true);
      return Object.freeze({
        ...scope,
        phase: completion.phase,
        version: completion.fulfilledOrderVersion,
        checkpoint: completion.completionReference,
        occurredAt: completion.recordedAt,
        completion,
      });
    },
  });
}

/**
 * WP-2423 M40: which Batches of these Orders (at most 100) Ordering terminated — cancelled or
 * rejected in the initial window, with the payment returned by Payment's compensation. Read only;
 * the caller authorizes the Orders and owns the transaction.
 */
export async function listStoreTerminatedOrderBatches(
  tx: ConsumerTransaction,
  scope: Readonly<{ brandReference: string; storeReference: string }>,
  orderReferences: readonly string[],
): Promise<ReadonlySet<string>> {
  if (orderReferences.length === 0) return new Set<string>();
  if (orderReferences.length > orderReferencePageSize)
    return new Set(
      await readInReferencePages(orderReferences, async (page) =>
        listStoreTerminatedOrderBatches(tx, scope, page),
      ),
    );
  const brand = parseOrderingReference(scope.brandReference),
    store = parseOrderingReference(scope.storeReference),
    orders = orderReferences.map((reference) => String(parseOrderingReference(reference)));
  await setScope(tx, { brandReference: brand, storeReference: store });
  const found = await tx.query(
    "SELECT order_id::text AS order_id,order_batch_id::text AS order_batch_id " +
      "FROM rms_ordering.order_termination_record WHERE brand_id=$1 AND store_id=$2 " +
      "AND order_id=ANY($3::uuid[]) LIMIT 101",
    [brand, store, orders],
  );
  if (!Array.isArray(found.rows) || found.rows.length > 100) return fail();
  const batches = new Set<string>();
  for (const row of found.rows as readonly Record<string, unknown>[]) {
    if (
      Object.keys(row).length !== 2 ||
      !orders.includes(String(parseOrderingReference(row.order_id)))
    )
      return fail();
    batches.add(String(parseOrderingReference(row.order_batch_id)));
  }
  return batches;
}

/** Caller holds all current eligibility fences and owns transaction commit/rollback. */
export function createPostgresOrderTerminationStore(options: {
  brandReference: string;
  storeReference: string;
  authorize(transaction: ConsumerTransaction, record: OrderTerminationRecord): Promise<boolean>;
  validateCurrentSource(
    transaction: ConsumerTransaction,
    record: OrderTerminationRecord,
  ): Promise<boolean>;
  audit(record: OrderTerminationRecord): Promise<unknown>;
}) {
  const brand = parseOrderingReference(options.brandReference),
    store = parseOrderingReference(options.storeReference);
  return Object.freeze({
    async commit(input: { transaction: ConsumerTransaction; record: unknown }) {
      const record = parseOrderTerminationRecord(input.record),
        tx = input.transaction;
      if (record.brandReference !== brand || record.storeReference !== store) return fail();
      await setScope(tx, record);
      if ((await options.authorize(tx, record)) !== true) return fail();
      // Order first matches acceptance and Payment, including a caller that already holds this fence.
      await fence(tx, record);
      await tx.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
        "OrderingTerminationOperation:" + brand + ":" + store + ":" + record.operationReference,
      ]);
      const prior = await tx.query(
        "SELECT " +
          selection +
          " FROM rms_ordering.order_termination_record WHERE brand_id=$1 AND store_id=$2 AND operation_id=$3",
        [brand, store, record.operationReference],
      );
      if (prior.rows.length > 1) return fail(true);
      if (prior.rows.length === 1) {
        const original = bind(prior.rows[0]);
        for (const key of keys)
          if (
            key !== "terminationReference" &&
            key !== "terminatedAt" &&
            original[key] !== record[key]
          )
            return fail(true);
        return Object.freeze({ status: "AlreadyCommitted" as const, record: original });
      }
      const state = await current(tx, record);
      if (
        state.version !== record.expectedOrderVersion ||
        state.checkpoint !== record.expectedSourceCheckpoint ||
        state.phase !== record.previousPhase ||
        record.terminatedAt < state.occurredAt
      )
        return fail(true);
      if ((await options.validateCurrentSource(tx, record)) !== true) return fail();
      const audit = validateAuditRecord(await options.audit(record));
      if (
        audit.brandId !== brand ||
        audit.storeId !== store ||
        audit.actor.type !== record.actorType ||
        (audit.actor.type === "User" && audit.actor.reference !== record.actorReference) ||
        audit.actionCode !== "ORDER_TERMINATED" ||
        audit.targetType !== "Order" ||
        audit.targetId !== record.orderReference ||
        audit.correlationId !== record.operationReference ||
        audit.reasonCode !== record.reasonCode ||
        audit.occurredAt !== record.terminatedAt ||
        audit.beforeSummary !== undefined ||
        JSON.stringify(audit.afterSummary) !== JSON.stringify({ phase: record.phase }) ||
        audit.dataClassification !== "Restricted"
      )
        return fail(true);
      if ((await options.authorize(tx, record)) !== true) return fail();
      await tx.query("SAVEPOINT ordering_termination_revision", []);
      try {
        const inserted = await tx.query(
          "INSERT INTO rms_ordering.order_termination_record (" +
            keys.map((key) => columns[key]).join(",") +
            ") VALUES (" +
            keys.map((_, i) => "$" + (i + 1)).join(",") +
            ")",
          keys.map((key) => record[key]),
        );
        if (inserted.rowCount !== 1) return fail(true);
        await appendAuditRecordInTransaction(tx, audit);
        const revision = await tx.query(
          "INSERT INTO rms_ordering.order_revision (revision_id,brand_id,store_id,order_id,kind,version,expected_version,previous_revision_id,initial_submission_id,occurred_at) " +
            "SELECT $4::uuid,$1::uuid,$2::uuid,$3::uuid,'Termination',$5::integer,$6::integer,r.revision_id,NULL,$7::timestamptz FROM rms_ordering.order_revision r " +
            "WHERE r.brand_id=$1::uuid AND r.store_id=$2::uuid AND r.order_id=$3::uuid AND r.version=$6::integer AND r.occurred_at<=$7::timestamptz AND r.revision_id=$8::uuid",
          [
            brand,
            store,
            record.orderReference,
            record.terminationReference,
            record.terminatedOrderVersion,
            record.expectedOrderVersion,
            record.terminatedAt,
            record.expectedSourceCheckpoint,
          ],
        );
        if (revision.rowCount !== 1) return fail(true);
        await tx.query("RELEASE SAVEPOINT ordering_termination_revision", []);
      } catch {
        await tx.query("ROLLBACK TO SAVEPOINT ordering_termination_revision", []);
        await tx.query("RELEASE SAVEPOINT ordering_termination_revision", []);
        return fail(true);
      }
      return Object.freeze({ status: "Created" as const, record });
    },
  });
}

/** Current persisted initial Dining Order eligibility for additional preparation.
 * Uses the same disposition fence as acceptance/termination. Additional history
 * must extend this owner source before the single-submission constraint is relaxed.
 * Caller retains the supplied transaction; Identity/Host and other final-write
 * gates are independently required.
 */
async function multiBatchPreparationVersion(
  tx: ConsumerTransaction,
  scope: Omit<Scope, "orderBatchReference">,
  batchCount: number,
  observedAt: string,
  includeCancelled = false,
) {
  const values = [scope.brandReference, scope.storeReference, scope.orderReference];
  const rows = (
    await tx.query(
      "SELECT r.revision_id,r.version,r.expected_version,r.previous_revision_id,r.initial_submission_id,r.kind,r.occurred_at," +
        "(SELECT c.phase FROM rms_ordering.order_batch_checkout_cancellation c WHERE c.brand_id=r.brand_id AND c.store_id=r.store_id AND c.order_id=r.order_id AND c.cancellation_id=r.revision_id) AS cancellation_phase," +
        // Terminal kinds return null below before the bound check, so only non-terminal kinds bind.
        orderRevisionOperationBoundSql((policy) => !policy.terminal) +
        "FROM rms_ordering.order_revision r WHERE r.brand_id=$1 AND r.store_id=$2 AND r.order_id=$3 ORDER BY r.version LIMIT 10002",
      values,
    )
  ).rows;
  // A terminal revision never grants another checkout. Unsupported states fail closed.
  if (rows.some((row) => isTerminalOrderRevisionKind(row.kind))) return null;
  const root = rows[0];
  if (
    !root ||
    persistedOrderRevisionKindPolicy(root.kind)?.root !== true ||
    root.version !== 1 ||
    root.revision_id !== root.initial_submission_id ||
    root.expected_version !== 0 ||
    root.previous_revision_id !== null ||
    rows.some((row) => row.operation_bound !== true) ||
    rows.filter((row) => persistedOrderRevisionKindPolicy(row.kind)?.addsAdditionalBatch === true)
      .length +
      1 !==
      batchCount
  )
    return fail(true);
  const time = (value: unknown) =>
    parseOrderingInstant(value instanceof Date ? value.toISOString() : value);
  const chain = resolveOrderRevisionChain({
    ...scope,
    initialSubmissionReference: root.initial_submission_id,
    createdAt: time(root.occurred_at),
    revisions: rows.slice(1).map((row) => ({
      ...scope,
      revisionReference: row.revision_id,
      previousRevisionReference: row.previous_revision_id,
      expectedVersion: row.expected_version,
      version: row.version,
      occurredAt: time(row.occurred_at),
      kind: row.kind,
    })),
  });
  if (chain.occurredAt > observedAt) return fail();
  // Cancellation phase belongs to one Batch. Only a fully bound cancellation
  // for every persisted Batch makes the whole Order unavailable here.
  const allCancelled =
    rows.filter(
      (row) =>
        persistedOrderRevisionKindPolicy(row.kind)?.cancellation === "UnpaidBatch" &&
        row.cancellation_phase === "Cancelled",
    ).length === batchCount;
  if (allCancelled && !includeCancelled) return null;
  return {
    version: chain.version,
    checkpoint: chain.checkpoint,
    allCancelled,
    // WP-2423 Q6: a staff-cancelled Batch keeps the dine-in Order open (paid and accepted before);
    // its history is resolved here, never by the initial-window reader.
    staffCancelled: rows.some((row) => {
      const cancellation = persistedOrderRevisionKindPolicy(row.kind)?.cancellation;
      return cancellation === "StaffBatch" || cancellation === "StaffItems";
    }),
    canonicalPhase: rows.some(
      (row) => persistedOrderRevisionKindPolicy(row.kind)?.recordsAcceptance === true,
    )
      ? ("Accepted" as const)
      : ("Submitted" as const),
  };
}

export function createPostgresDiningOrderPreparationSource(options: {
  brandReference: string;
  storeReference: string;
  authorize(
    transaction: ConsumerTransaction,
    scope: Readonly<{
      brandReference: string;
      storeReference: string;
      orderReference: string;
      diningSessionReference: string;
      guestSessionReference: string;
    }>,
  ): Promise<boolean>;
}) {
  const brand = parseOrderingReference(options.brandReference);
  const store = parseOrderingReference(options.storeReference);
  const source = Object.freeze({
    async resolve(
      input: {
        transaction: ConsumerTransaction;
        brandReference: string;
        storeReference: string;
        orderReference: string;
        diningSessionReference: string;
        guestSessionReference: string;
        observedAt: string;
      },
      includeCancelled = false,
    ) {
      const scope = Object.freeze({
        brandReference: parseOrderingReference(input.brandReference),
        storeReference: parseOrderingReference(input.storeReference),
        orderReference: parseOrderingReference(input.orderReference),
        diningSessionReference: parseOrderingReference(input.diningSessionReference),
        guestSessionReference: parseOrderingReference(input.guestSessionReference),
      });
      const observedAt = parseOrderingInstant(input.observedAt);
      if (scope.brandReference !== brand || scope.storeReference !== store) return fail();
      const tx = input.transaction;
      await setScope(tx, scope);
      // Fence before authorization: a dine-in authorization reads Dining rows (lock order above).
      await fence(tx, scope);
      if ((await options.authorize(tx, scope)) !== true) return fail();
      const found = await tx.query(
        "SELECT h.order_type,h.dining_session_id,b.order_batch_id FROM rms_ordering.order_header h " +
          "JOIN rms_ordering.order_batch b ON b.order_id=h.order_id AND b.brand_id=h.brand_id AND b.store_id=h.store_id " +
          "WHERE h.brand_id=$1 AND h.store_id=$2 AND h.order_id=$3 ORDER BY b.submitted_at,b.order_batch_id LIMIT 10002 FOR SHARE OF h,b",
        [brand, store, scope.orderReference],
      );
      if (found.rows.length === 0) return null;
      if (found.rows.length > 10001) return fail(true);
      const row = found.rows[0];
      if (
        !row ||
        row.order_type !== "DineIn" ||
        row.dining_session_id !== scope.diningSessionReference
      )
        return null;
      const orderVersion = await multiBatchPreparationVersion(
        tx,
        {
          brandReference: brand,
          storeReference: store,
          orderReference: scope.orderReference,
        },
        found.rows.length,
        observedAt,
        includeCancelled,
      );
      if (orderVersion === null) {
        if ((await options.authorize(tx, scope)) !== true) return fail();
        return null;
      }
      if (found.rows.length > 1 || orderVersion.allCancelled || orderVersion.staffCancelled) {
        if (
          found.rows.some(
            (batch) =>
              batch.order_type !== "DineIn" ||
              batch.dining_session_id !== scope.diningSessionReference,
          )
        )
          return fail(true);
        if ((await options.authorize(tx, scope)) !== true) return fail();
        return Object.freeze({
          brandReference: brand,
          storeReference: store,
          diningSessionReference: scope.diningSessionReference,
          orderReference: scope.orderReference,
          orderVersion: orderVersion.version,
          orderCheckpoint: orderVersion.checkpoint,
          canonicalPhase: orderVersion.canonicalPhase,
          allCancelled: orderVersion.allCancelled,
        });
      }
      const state = await current(tx, {
        ...scope,
        orderBatchReference: parseOrderingReference(row.order_batch_id),
      });
      const revisions = await tx.query(
        "SELECT revision_id,version,occurred_at FROM rms_ordering.order_revision " +
          "WHERE brand_id=$1 AND store_id=$2 AND order_id=$3 ORDER BY version DESC LIMIT 1",
        [brand, store, scope.orderReference],
      );
      const revision = revisions.rows[0];
      if (
        revisions.rows.length !== 1 ||
        revision?.revision_id !== state.checkpoint ||
        revision.version !== state.version ||
        parseOrderingInstant(
          revision.occurred_at instanceof Date
            ? revision.occurred_at.toISOString()
            : revision.occurred_at,
        ) !== state.occurredAt
      )
        return fail(true);
      if (state.occurredAt > observedAt) return fail();
      if ((await options.authorize(tx, scope)) !== true) return fail();
      if (state.phase !== "Submitted" && state.phase !== "Accepted") return null;
      return Object.freeze({
        brandReference: brand,
        storeReference: store,
        diningSessionReference: scope.diningSessionReference,
        orderReference: scope.orderReference,
        orderVersion: state.version,
        orderCheckpoint: state.checkpoint,
        canonicalPhase: state.phase,
        allCancelled: false,
      });
    },
  });

  // Keep the existing capacity/preparation contract closed and unchanged.
  const resolve = async (input: Parameters<typeof source.resolve>[0]) => {
    const result = await source.resolve(input);
    if (result === null) return null;
    const { canonicalPhase, orderCheckpoint, allCancelled, ...existing } = result;
    void allCancelled;
    void canonicalPhase;
    void orderCheckpoint;
    return Object.freeze(existing);
  };
  /**
   * Parent facts for fresh Additional submission, under the same disposition fence.
   * WP-2423 (guest-cart-503): also an Order whose every round was cancelled unpaid (a pay-first
   * table that let its only round lapse): the guests are still seated at an Active session and
   * may order again; the cancelled rounds stay cancelled and uncharged. A Closed Order (latest
   * order_closure_version) never takes another round. Staff closure takes this same Order fence
   * first and closes the Dining Session in that transaction; the Batch append re-checks the Order
   * version and the guest's Active Session under the fence, so a closed table never gains a round.
   * A pay-first round's payment is requested only after its Batch exists, which then holds the
   * close (balance due).
   */
  /** Closure is Ordering's append-only version chain; its latest version decides (under the fence). */
  const closed = async (transaction: ConsumerTransaction, orderReference: string) => {
    const closure = await transaction.query(
      "SELECT status FROM rms_ordering.order_closure_version WHERE brand_id=$1 AND store_id=$2 AND order_id=$3 ORDER BY closure_version DESC LIMIT 1",
      [brand, store, orderReference],
    );
    return closure.rows.length > 0 && closure.rows[0]?.status !== "Open";
  };
  const resolveAdditionalParent = async (input: Parameters<typeof source.resolve>[0]) => {
    const resolved = await source.resolve(input, true);
    if (resolved === null) return null;
    const { canonicalPhase, orderCheckpoint, allCancelled, ...current } = resolved;
    void canonicalPhase;
    void orderCheckpoint;
    void allCancelled;
    const found = await input.transaction.query(
      "SELECT h.created_at,r.occurred_at AS initial_at," +
        "(SELECT count(*)::int FROM rms_ordering.order_batch b " +
        "WHERE b.brand_id=h.brand_id AND b.store_id=h.store_id AND b.order_id=h.order_id) AS batch_count " +
        "FROM rms_ordering.order_header h JOIN rms_ordering.order_revision r " +
        "ON r.brand_id=h.brand_id AND r.store_id=h.store_id AND r.order_id=h.order_id " +
        "AND r.kind='Initial' AND r.version=1 " +
        "WHERE h.brand_id=$1 AND h.store_id=$2 AND h.order_id=$3 LIMIT 2",
      [brand, store, current.orderReference],
    );
    if (found.rows.length !== 1) return fail(true);
    const row = found.rows[0];
    if (await closed(input.transaction, current.orderReference)) return null;
    const instant = (value: unknown) =>
      parseOrderingInstant(value instanceof Date ? value.toISOString() : value);
    const originalOrderCreatedAt = instant(row?.created_at);
    const count = row?.batch_count;
    if (
      originalOrderCreatedAt !== instant(row?.initial_at) ||
      originalOrderCreatedAt > parseOrderingInstant(input.observedAt) ||
      typeof count !== "number" ||
      !Number.isSafeInteger(count) ||
      count < 1 ||
      count > 10001
    )
      return fail(true);
    if (
      (await options.authorize(input.transaction, {
        brandReference: brand,
        storeReference: store,
        orderReference: current.orderReference,
        diningSessionReference: current.diningSessionReference,
        guestSessionReference: parseOrderingReference(input.guestSessionReference),
      })) !== true
    )
      return fail();
    return Object.freeze({ ...current, originalOrderCreatedAt, nextBatchSequence: count + 1 });
  };
  return Object.freeze({
    resolve,
    /** Current payable phase/version under the caller-retained Order disposition lock. */
    async resolveCurrent(input: Parameters<typeof source.resolve>[0]) {
      const result = await source.resolve(input);
      if (result === null) return null;
      const { allCancelled, ...current } = result;
      void allCancelled;
      return Object.freeze(current);
    },
    /**
     * Staff reads (serving, table closure): the current phase/version like resolveCurrent, also for
     * an Order whose every round was cancelled (WP-2423 item 2). Never grants checkout or a batch.
     */
    async resolveCurrentIncludingCancelled(input: Parameters<typeof source.resolve>[0]) {
      const result = await source.resolve(input, true);
      if (result === null) return null;
      const { allCancelled, ...current } = result;
      void allCancelled;
      return Object.freeze(current);
    },
    /** Terminal display only. Never grants checkout or another batch. */
    async resolveCancelled(input: Parameters<typeof source.resolve>[0]) {
      const result = await source.resolve(input, true);
      return result?.allCancelled
        ? Object.freeze({
            brandReference: result.brandReference,
            storeReference: result.storeReference,
            orderReference: result.orderReference,
            orderVersion: result.orderVersion,
            phase: "Cancelled" as const,
          })
        : null;
    },
    resolveAdditionalParent,
    /**
     * WP-2423 (guest-cart-503): the closed current-Order facts the Additional checkout validates
     * against, by the same rule as resolveAdditionalParent (an all-cancelled Open Order included,
     * a Closed one never).
     */
    async resolveForAdditional(input: Parameters<typeof source.resolve>[0]) {
      const parent = await source.resolve(input, true);
      if (parent === null || (await closed(input.transaction, parent.orderReference))) return null;
      return Object.freeze({
        brandReference: parent.brandReference,
        storeReference: parent.storeReference,
        diningSessionReference: parent.diningSessionReference,
        orderReference: parent.orderReference,
        orderVersion: parent.orderVersion,
      });
    },
  });
}
