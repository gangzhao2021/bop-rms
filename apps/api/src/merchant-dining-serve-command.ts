import { createHash } from "node:crypto";
import type { ConsumerTransaction } from "@bop/eventing";
import type { AppendAuditRecordInput } from "@bop/audit";
import { readClosedRecord } from "@bop/identity";
import { createPostgresMerchantOrderIndex, parseOrderingReference } from "@rms/ordering";
import {
  DiningItemServiceChangedError,
  createPostgresDiningItemServiceOperationReader,
  parseDiningItemServiceRecord,
} from "@rms/dining";
import { createMerchantStoreScope } from "./merchant-store-scope.js";
import { withMerchantTransactionAuthorization } from "./merchant-transaction-authorization.js";
import { createDiningOrderPreparationProgress } from "./dining-order-preparation-progress.js";
import { createMerchantDiningTableContext } from "./merchant-dining-table-context.js";
import { createMerchantDiningItemServiceComposition } from "./merchant-dining-item-service-composition.js";
import type { PersistentMerchantBffOptions } from "./persistent-merchant-bff.js";
import type { MerchantBffService } from "./merchant-bff.js";
const fail = (): never => {
  throw new Error("DINING_SERVE_COMMAND_DENIED");
};
/**
 * M147: the dish was served on another screen, or the order or table moved since this screen read
 * it (serving moves the Order's version). Nothing was refused: the route answers 409 and the screen
 * reads again.
 */
export const diningServeChangedCode = "DINING_SERVE_COMMAND_CHANGED";
const stale = (): never => {
  throw new Error(diningServeChangedCode);
};
/**
 * v15 b19: a body that is not a serve command (empty, missing or extra fields, a bad reference or
 * count) is the request's own fault: the route answers 400 input_invalid, never "no permission".
 */
export const diningServeInvalidCode = "DINING_SERVE_COMMAND_INVALID";
const malformed = (): never => {
  throw new Error(diningServeInvalidCode);
};
const version = (value: unknown, min = 1) => {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < min ||
    value >= 2147483647
  )
    return malformed();
  return value;
};
type Preparation = NonNullable<
  Awaited<ReturnType<ReturnType<typeof createDiningOrderPreparationProgress>["load"]>>
>;
const digest = (current: Preparation) =>
  createHash("sha256")
    .update(
      JSON.stringify({
        brandReference: current.brandReference,
        storeReference: current.storeReference,
        orderReference: current.orderReference,
        orderVersion: current.orderVersion,
        items: current.items,
      }),
    )
    .digest("hex");
export function parseServeCommand(value: unknown) {
  try {
    const raw = readClosedRecord(value, [
      "operationReference",
      "orderReference",
      "orderItemReference",
      "quantity",
      "expectedOrderVersion",
      "expectedItemServiceVersion",
      "expectedSessionVersion",
      "expectedTableAssignmentVersion",
    ]);
    const command = {
      operationReference: parseOrderingReference(raw.operationReference),
      orderReference: parseOrderingReference(raw.orderReference),
      orderItemReference: parseOrderingReference(raw.orderItemReference),
      quantity: version(raw.quantity),
      expectedOrderVersion: version(raw.expectedOrderVersion),
      expectedItemServiceVersion: version(raw.expectedItemServiceVersion, 0),
      expectedSessionVersion: version(raw.expectedSessionVersion),
      expectedTableAssignmentVersion: version(raw.expectedTableAssignmentVersion),
    };
    if (command.quantity > 999) return malformed();
    return command;
  } catch {
    return malformed();
  }
}
export function createMerchantDiningServeCommand(options: {
  persistence: PersistentMerchantBffOptions;
  authentication: Pick<MerchantBffService, "authorize">;
  reference(): string;
  audit: Pick<
    AppendAuditRecordInput,
    "reasonCode" | "retentionPolicyCode" | "retentionPolicyVersion"
  >;
}) {
  const resolve = createMerchantStoreScope(options.persistence);
  return async (input: { sessionCookie: unknown; csrf: unknown; command: unknown }) => {
    const authorized = await options.authentication.authorize(input);
    const command = parseServeCommand(input.command);
    // WP-2423: one authorized run. The caller and `dining.item.serve` are resolved in full once at
    // the start and once more before the commit (inside this transaction, so a withdrawn
    // permission or ended Session never commits); the Ordering, Kitchen and Dining owner reads and
    // the serve write in between take the run's no-query guard.
    return options.persistence.transactions.run((transaction) =>
      withMerchantTransactionAuthorization(
        {
          transaction,
          resolve: async () => {
            const resolved = await resolve(
              transaction,
              input.sessionCookie,
              "dining.item.serve",
              authorized.sessionReference,
            );
            if ((await resolved.allowed()) !== true) return fail();
            return resolved;
          },
          recheck: async (resolved) => (await resolved.allowed()) === true,
          denied: fail,
        },
        async (authority) => {
          const resolved = authority.scope,
            guard = () => authority.guard();
          const scope = {
            tenantReference: resolved.selected.tenantReference,
            brandReference: resolved.context.brand.brandReference,
            storeReference: resolved.store.storeReference,
          };
          const businessTransaction: ConsumerTransaction = {
            async query<Row = Record<string, unknown>>(sql: string, values: readonly unknown[]) {
              const result = await transaction.query(sql, values);
              if (!result || typeof result !== "object")
                throw new Error("DINING_ITEM_SERVICE_UNAVAILABLE");
              const rows = Object.getOwnPropertyDescriptor(result, "rows");
              const count = Object.getOwnPropertyDescriptor(result, "rowCount");
              if (
                !rows ||
                !("value" in rows) ||
                !Array.isArray(rows.value) ||
                !count ||
                !("value" in count) ||
                (count.value !== null &&
                  (typeof count.value !== "number" ||
                    !Number.isSafeInteger(count.value) ||
                    count.value < 0))
              )
                throw new Error("DINING_ITEM_SERVICE_UNAVAILABLE");
              return { rows: rows.value as readonly Row[], rowCount: count.value as number | null };
            },
          };
          authority.bind(businessTransaction);
          return serveDiningOrderItem(businessTransaction, {
            scope,
            actorReference: String(resolved.actorReference),
            guard,
            now: options.persistence.now,
            reference: options.reference,
            audit: options.audit,
            command,
          });
        },
      ),
    );
  };
}

/**
 * WP-2423 batch 70 review (runbook gap G5): one serve, in the caller's authorized transaction, as
 * `actorReference`: the staff command below after its authorization, and the follow-through of a
 * paper round already served during an outage (the staff member who said so).
 */
export async function serveDiningOrderItem(
  businessTransaction: ConsumerTransaction,
  input: {
    readonly scope: {
      readonly tenantReference: string;
      readonly brandReference: string;
      readonly storeReference: string;
    };
    readonly actorReference: string;
    guard(): Promise<boolean>;
    now(): string;
    reference(): string;
    readonly audit: Pick<
      AppendAuditRecordInput,
      "reasonCode" | "retentionPolicyCode" | "retentionPolicyVersion"
    >;
    readonly command: ReturnType<typeof parseServeCommand>;
  },
) {
  const scope = input.scope,
    guard = input.guard,
    command = input.command;

  const selected = await createPostgresMerchantOrderIndex({
    ...input.scope,
    authorize: guard,
  }).find({ transaction: businessTransaction, orderReference: command.orderReference });
  if (!selected || selected.orderType !== "DineIn" || selected.diningSessionReference === null)
    return fail();
  const observedAt = input.now();
  const current = await createDiningOrderPreparationProgress({
    ...input.scope,
    authorize: guard,
    authorizeKitchen: guard,
  }).load({
    transaction: businessTransaction,
    ...input.scope,
    orderReference: command.orderReference,
    diningSessionReference: selected.diningSessionReference,
    guestSessionReference: selected.guestSessionReference,
    observedAt,
  });
  const prior = await createPostgresDiningItemServiceOperationReader({
    scope,
    authorize: guard,
  }).load({
    transaction: businessTransaction,
    operationReference: command.operationReference,
  });
  if (prior) {
    if (
      String(prior.actorReference) !== String(input.actorReference) ||
      String(prior.orderReference) !== command.orderReference ||
      String(prior.orderItemReference) !== command.orderItemReference ||
      prior.quantity !== command.quantity ||
      prior.expectedOrderVersion !== command.expectedOrderVersion ||
      prior.expectedItemServiceVersion !== command.expectedItemServiceVersion ||
      prior.sessionVersion !== command.expectedSessionVersion ||
      prior.tableAssignmentVersion !== command.expectedTableAssignmentVersion
    )
      return fail();
    return Object.freeze({
      status: "AlreadyCommitted" as const,
      itemServiceVersion: prior.itemServiceVersion,
    });
  }
  const item = current?.items.find(
    (item) => String(item.orderItemReference) === command.orderItemReference,
  );
  if (!current || !item) return fail();
  if (current.orderVersion !== command.expectedOrderVersion || item.phase !== "Ready")
    return stale();
  const table = await createMerchantDiningTableContext({
    scope,
    authorize: guard,
    // A table checking out is still served (DEC-DINE-IN-PAY-LATER: close after serving).
    allowClosingSession: true,
  }).load(businessTransaction, selected.diningSessionReference, observedAt);
  if (
    table.sessionVersion !== command.expectedSessionVersion ||
    table.tableAssignmentVersion !== command.expectedTableAssignmentVersion
  )
    return stale();
  const record = parseDiningItemServiceRecord({
    ...input.scope,
    serviceReference: input.reference(),
    operationReference: command.operationReference,
    auditReference: input.reference(),
    // WP-2423 item 8 ⑨: a merged table's dish is served at the party it joined.
    diningSessionReference: table.diningSessionReference,
    tableReference: table.tableReference,
    sessionVersion: table.sessionVersion,
    tableAssignmentVersion: table.tableAssignmentVersion,
    orderReference: command.orderReference,
    orderBatchReference: item.orderBatchReference,
    orderItemReference: command.orderItemReference,
    actorReference: input.actorReference,
    expectedOrderVersion: command.expectedOrderVersion,
    expectedItemServiceVersion: command.expectedItemServiceVersion,
    itemServiceVersion: command.expectedItemServiceVersion + 1,
    quantity: command.quantity,
    purposeCode: "ServeDiningOrderItem",
    permissionCode: "dining.item.serve",
    servedAt: observedAt,
    recordedAt: observedAt,
    sourceCheckpoint: command.orderReference,
    sourceDigest: digest(current),
  });
  const result = await createMerchantDiningItemServiceComposition({
    scope,
    now: input.now,
    authorize: guard,
    validateSource: async (_tx, candidate, fresh) =>
      candidate.sourceDigest === digest(fresh) &&
      String(candidate.sourceCheckpoint) === String(fresh.orderReference),
    audit: async (fact) => ({
      ...input.audit,
      auditId: fact.auditReference,
      brandId: fact.brandReference,
      storeId: fact.storeReference,
      actor: { type: "User", reference: input.actorReference },
      actionCode: "DINING_ITEM_SERVED",
      targetType: "OrderItem",
      targetId: fact.orderItemReference,
      correlationId: fact.operationReference,
      occurredAt: fact.recordedAt,
      afterSummary: { quantity: fact.quantity, version: fact.itemServiceVersion },
      sourceChannel: "MERCHANT_WEB",
      dataClassification: "Restricted",
    }),
  })
    .commit({
      transaction: businessTransaction,
      record,
      guestSessionReference: selected.guestSessionReference,
      orderDiningSessionReference: selected.diningSessionReference,
    })
    .catch((error: unknown) => {
      // M147: served (or changed) on another screen; certain, read under the item lock.
      if (error instanceof DiningItemServiceChangedError) return stale();
      throw error;
    });
  return Object.freeze({
    status: result.status,
    itemServiceVersion: result.record.itemServiceVersion,
  });
}
