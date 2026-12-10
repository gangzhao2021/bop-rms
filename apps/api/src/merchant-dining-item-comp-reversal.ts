import type { ConsumerTransaction } from "@bop/eventing";
import { readClosedRecord } from "@bop/identity";
import {
  createPostgresOrderPriceReductionStore,
  listOrderBillOrders,
  listOrderMergedInto,
  orderPriceReductionPermission,
  OrderPriceReductionError,
  parseOrderingInstant,
  parseOrderingReference,
  type OrderPriceReductionReversalRecord,
} from "@rms/ordering";
import { createPostgresDiningTableSettlementStore } from "@rms/payment";
import { createMerchantStoreScope } from "./merchant-store-scope.js";
import { withMerchantTransactionAuthorization } from "./merchant-transaction-authorization.js";
import type { MerchantBffService } from "./merchant-bff.js";
import type { PersistentMerchantBffOptions } from "./persistent-merchant-bff.js";
import { keepingCause, onlyRefusal } from "./merchant-failure.js";
import { fenceTableBill } from "./dining-waiting-rounds.js";
import {
  refreshBillTaxRounding,
  splitAgainAfterBillChange,
} from "./merchant-dining-table-checkout.js";

/**
 * WP-2423 batch 70 (DEC-COMP-REVERSAL, runbook gap G15): a manager undoes a comp or discount made
 * by mistake, at a table that pays at the end, before it pays. One transaction: the bill's fences
 * → the table has neither paid, been written off, nor has a guest paying on their phone (Payment)
 * → Ordering's append-only reversal of each comp, with its audit (the comp stays on the record) →
 * the bill's tax rounding and any split are worked out again. The money each comp took off comes
 * back to the bill exactly; the browser sends only which comps and why. A paid table is refunded
 * instead. Same permission as the comp (ordering.order.comp), PIN-confirmed.
 */
export type ItemCompReversalErrorCode =
  | "ITEM_COMP_REVERSAL_INPUT_INVALID"
  | "ITEM_COMP_REVERSAL_PERMISSION_DENIED"
  | "ITEM_COMP_REVERSAL_NOT_FOUND"
  | "ITEM_COMP_REVERSAL_ALREADY_PAID"
  | "ITEM_COMP_REVERSAL_GUEST_PAYING"
  | "ITEM_COMP_REVERSAL_POINTS"
  | "ITEM_COMP_REVERSAL_ALREADY_REVERSED"
  | "ITEM_COMP_REVERSAL_CLOSED"
  | "ITEM_COMP_REVERSAL_CONFLICT"
  | "ITEM_COMP_REVERSAL_UNAVAILABLE";
export class ItemCompReversalError extends Error {
  constructor(readonly code: ItemCompReversalErrorCode) {
    super(code);
    this.name = "ItemCompReversalError";
  }
}
const fail = (code: ItemCompReversalErrorCode): never => {
  throw new ItemCompReversalError(code);
};
const databaseCode = (error: unknown) => {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" ? code : null;
};

/** The two reasons a manager chooses (DISH_REMOVED is recorded by taking the dish off the bill). */
export const itemCompReversalReasonCodes = ["ENTERED_IN_ERROR", "WRONG_DISH_CHOSEN"] as const;

/** The browser's intent: the Order, the comps to undo (1 to 50), a reason and the operation. */
export function parseItemCompReversalCommand(value: unknown) {
  try {
    const raw = readClosedRecord(value, [
      "orderReference",
      "reductionReferences",
      "reasonCode",
      "operationReference",
    ]);
    if (
      !Array.isArray(raw.reductionReferences) ||
      raw.reductionReferences.length < 1 ||
      raw.reductionReferences.length > 50 ||
      typeof raw.reasonCode !== "string" ||
      !(itemCompReversalReasonCodes as readonly string[]).includes(raw.reasonCode)
    )
      throw new Error();
    const reductions = (raw.reductionReferences as unknown[]).map((value) =>
      String(parseOrderingReference(value)),
    );
    if (new Set(reductions).size !== reductions.length) throw new Error();
    return Object.freeze({
      orderReference: String(parseOrderingReference(raw.orderReference)),
      reductionReferences: Object.freeze(reductions.sort()),
      reasonCode: raw.reasonCode as (typeof itemCompReversalReasonCodes)[number],
      operationReference: String(parseOrderingReference(raw.operationReference)),
    });
  } catch {
    return fail("ITEM_COMP_REVERSAL_INPUT_INVALID");
  }
}

const publicReversals = (records: readonly OrderPriceReductionReversalRecord[]) =>
  Object.freeze(
    records.map((record) =>
      Object.freeze({
        reductionReference: record.reductionReference,
        orderItemReference: record.orderItemReference,
        restoredMinor: record.totalMinor.toString(),
        reasonCode: record.reasonCode,
        reversedAt: record.reversedAt,
      }),
    ),
  );

interface ItemCompReversalOptions {
  persistence: PersistentMerchantBffOptions;
  authentication: Pick<MerchantBffService, "authorize">;
  installContext(
    transaction: ConsumerTransaction,
    scope: { tenantReference: string; brandReference: string; storeReference: string },
  ): Promise<void>;
  nextReference(): string;
}

export function createMerchantDiningItemCompReversal(options: ItemCompReversalOptions) {
  const resolveScope = createMerchantStoreScope(options.persistence);
  return async (input: {
    sessionCookie: unknown;
    csrf: unknown;
    command: unknown;
  }): Promise<{
    readonly status: "Reversed" | "AlreadyReversed";
    readonly reversals: ReturnType<typeof publicReversals>;
  }> => {
    const session = await options.authentication.authorize(input);
    const intent = parseItemCompReversalCommand(input.command);
    try {
      return await options.persistence.transactions.run((transaction) =>
        withMerchantTransactionAuthorization(
          {
            transaction,
            resolve: async () => {
              const current = await resolveScope(
                transaction,
                input.sessionCookie,
                orderPriceReductionPermission,
                session.sessionReference,
              ).catch(onlyRefusal(() => fail("ITEM_COMP_REVERSAL_PERMISSION_DENIED")));
              if ((await current.allowed()) !== true)
                return fail("ITEM_COMP_REVERSAL_PERMISSION_DENIED");
              return current;
            },
            recheck: async (current) => (await current.allowed()) === true,
            denied: () => fail("ITEM_COMP_REVERSAL_PERMISSION_DENIED"),
          },
          async (authority) => {
            const tx = transaction as unknown as ConsumerTransaction;
            const scope = authority.scope;
            const guard = () => authority.guard();
            const selected = {
              tenantReference: String(scope.selected.tenantReference),
              brandReference: String(scope.context.brand.brandReference),
              storeReference: String(scope.store.storeReference),
            };
            const actorReference = String(scope.actorReference);
            await options.installContext(tx, selected);
            const ordering = createPostgresOrderPriceReductionStore({
              brandReference: selected.brandReference,
              storeReference: selected.storeReference,
              authorize: async (t, value) =>
                t === tx && value.orderReference === intent.orderReference && (await guard()),
            });
            const prior = await ordering.loadReversalsByOperation(tx, intent.operationReference);
            if (prior.length > 0) {
              // The same request again (a lost answer): its result, never a second reversal.
              if (
                prior[0]?.orderReference !== intent.orderReference ||
                prior.map((record) => record.reductionReference).join(",") !==
                  intent.reductionReferences.join(",") ||
                prior[0]?.reasonCode !== intent.reasonCode ||
                prior[0]?.actorReference !== actorReference
              )
                return fail("ITEM_COMP_REVERSAL_CONFLICT");
              return Object.freeze({
                status: "AlreadyReversed" as const,
                reversals: publicReversals(prior),
              });
            }
            // The whole bill's fences first (the order the payment commands take), held to commit:
            // a payment, write-off or phone payment either committed before (seen below) or waits.
            const owner = {
              brandReference: selected.brandReference,
              storeReference: selected.storeReference,
            };
            const holder =
              (await listOrderMergedInto(tx, owner, [intent.orderReference])).get(
                intent.orderReference,
              ) ?? intent.orderReference;
            await fenceTableBill(tx, owner, await listOrderBillOrders(tx, owner, holder));
            const payments = createPostgresDiningTableSettlementStore({
              scope: selected,
              authorize: async (_t, value) =>
                value.orderReference === intent.orderReference && (await guard()) === true,
            });
            if (
              (await payments.listByOrders(tx, [intent.orderReference])).length > 0 ||
              (await payments.listWriteOffsByOrders(tx, [intent.orderReference])).length > 0
            )
              return fail("ITEM_COMP_REVERSAL_ALREADY_PAID");
            if (
              (await payments.listOnlinePaymentsByOrders(tx, [intent.orderReference])).some(
                (attempt) => attempt.outcome === null,
              )
            )
              return fail("ITEM_COMP_REVERSAL_GUEST_PAYING");
            if (!(await guard())) return fail("ITEM_COMP_REVERSAL_PERMISSION_DENIED");
            const reversedAt = String(parseOrderingInstant(options.persistence.now()));
            const result = await ordering.reverse(tx, {
              orderReference: intent.orderReference,
              reductionReferences: intent.reductionReferences,
              operationReference: intent.operationReference,
              actorReference,
              reasonCode: intent.reasonCode,
              reversedAt,
              nextReference: options.nextReference,
            });
            if (result.status === "NotEligible")
              return fail(
                result.reason === "NotFound"
                  ? "ITEM_COMP_REVERSAL_NOT_FOUND"
                  : result.reason === "Points"
                    ? "ITEM_COMP_REVERSAL_POINTS"
                    : result.reason === "AlreadyReversed"
                      ? "ITEM_COMP_REVERSAL_ALREADY_REVERSED"
                      : "ITEM_COMP_REVERSAL_CLOSED",
              );
            // DEC-TAX-WHOLE-RECEIPT: the bill changed, so a tax rounding recorded for it is
            // recorded again for the bill as it now stands; a split bill is split again.
            await refreshBillTaxRounding(tx, selected, {
              orderReference: intent.orderReference,
              observedAt: reversedAt,
              authorize: async () => (await guard()) === true,
              nextReference: options.nextReference,
            });
            await splitAgainAfterBillChange(tx, selected, {
              orderReference: intent.orderReference,
              observedAt: reversedAt,
              authorize: async () => (await guard()) === true,
              nextReference: options.nextReference,
              actorReference,
              correlationReference: intent.operationReference,
            });
            return Object.freeze({
              status: "Reversed" as const,
              reversals: publicReversals(result.reversals),
            });
          },
        ),
      );
    } catch (error) {
      if (error instanceof ItemCompReversalError) throw error;
      if (error instanceof OrderPriceReductionError)
        return fail(
          error.code === "ORDER_PRICE_REDUCTION_UNAVAILABLE"
            ? "ITEM_COMP_REVERSAL_UNAVAILABLE"
            : "ITEM_COMP_REVERSAL_CONFLICT",
        );
      const code = databaseCode(error);
      if (code === "40P01" || code === "40001" || code === "55P03")
        return fail("ITEM_COMP_REVERSAL_CONFLICT");
      return keepingCause(() => fail("ITEM_COMP_REVERSAL_UNAVAILABLE"))(error);
    }
  };
}
