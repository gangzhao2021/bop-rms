import { createHash, randomBytes } from "node:crypto";
import type { ConsumerTransaction } from "@bop/eventing";
import { readClosedRecord } from "@bop/identity";
import { listStoreKitchenBatchReceivedAt } from "@rms/kitchen";
import {
  createPostgresDiningOrderItemStateReader,
  createPostgresMerchantOrderIndex,
  createPostgresOrderPayLaterConfirmationStore,
  createPostgresStaffOrderCancellationReader,
  listStoreDiningBatchPaymentDeadlines,
  listOrderMergedInto,
  listStoreOrderBatchPayments,
  parseOrderingInstant,
  parseOrderingReference,
} from "@rms/ordering";
import {
  cardMachinePaymentTakenMinor,
  cardMachineRefundGivenBackMinor,
  createPostgresCardMachinePaymentStore,
  createPostgresDiningTableSettlementStore,
  diningTableSplitPaidInFull,
  listStoreOrderBatchPaymentOutcomes,
  listStoreOrderBatchesWithOnlinePayment,
  readPaymentRemainingRefundable,
} from "@rms/payment";
import {
  createDiningOrderDeliveryProgress,
  readyToServeQuantity,
} from "./dining-order-delivery-progress.js";
import { createDiningSettledCloseEvidence } from "./dining-settled-close-evidence.js";
import { fenceOrderBills, listRoundsWaitingForStaff } from "./dining-waiting-rounds.js";
import { refreshBillTaxRounding } from "./merchant-dining-table-checkout.js";
import { createMerchantStoreScope } from "./merchant-store-scope.js";
import { withMerchantTransactionAuthorization } from "./merchant-transaction-authorization.js";
import {
  readCardMachineCancellationRefund,
  readStaffCancellationRefundStatus,
} from "./merchant-order-staff-cancellation.js";
import type { PersistentMerchantBffOptions } from "./persistent-merchant-bff.js";
import type { MerchantBffService } from "./merchant-bff.js";

/**
 * What a manager closing a table whose guests left must resolve for one round, in staff terms:
 * - NotPaid: never paid; nothing to refund; the System cancels it at `cancelsAt`.
 * - WaitingForStaff: a guest round at a table that pays at the end, waiting for staff OK (never in
 *   the kitchen, nothing paid, never cancelled by time): closing cancels it with the held-round
 *   Cancel (its release and the unpaid cancellation; nothing is refunded).
 * - PaymentInProgress: an online payment was started and has no result yet; wait for it.
 * - PaidNotSent: paid but never accepted (never reached the kitchen): cancel and refund it.
 * - AlreadyRefunded: paid, never accepted, payment already refunded in full: cancel (nothing owed).
 * - NotStarted: accepted, nothing made or served yet: cancel and refund it.
 * - PartlyStarted: some items are being made or served; the items not started can be cancelled
 *   (refunded line by line, online payments only); the rest must be served.
 * - BeingMade: the items left are being made (or were paid on the card machine and cannot be
 *   cancelled one by one): serve them, or have the kitchen finish them.
 * - OnTableBill: a round of a table that pays at the end, not paid yet (v15 2026-10-28): serve
 *   its dishes, or take the ones not started off the bill before payment.
 * - PaidWithTable: a round paid with the table's one payment while dishes are still to come: serve
 *   them; dishes of a paid table are not cancelled here (a manager gives cash back on the table).
 * - RefundOnCardMachine: already cancelled; refund `refund` on the card machine and record it.
 * - GiveBackCash: already cancelled; the round was paid in cash at the table: give `refund` back
 *   from the drawer and record it (batch 73, v15 b72 live: it read "refund on the card machine").
 * - Refunding: already cancelled; the online refund is still being made.
 *
 * Batch 73 (v15 b72 live, DEMO Store 2 order 5): a round staff took at the table goes back the way
 * it came — `refund.method` is "CardMachine" for the card machine and "Cash" for the drawer, and
 * its amount is what the payment took (the cash total after rounding, $7.75 for a $7.77 round)
 * less what already went back, in whole nickels for cash, the figure the refund record then
 * records (cardMachineRefundGivenBackMinor).
 */
export type TableCloseRoundState =
  | "NotPaid"
  | "WaitingForStaff"
  | "PaymentInProgress"
  | "PaidNotSent"
  | "AlreadyRefunded"
  | "NotStarted"
  | "PartlyStarted"
  | "BeingMade"
  | "OnTableBill"
  | "PaidWithTable"
  | "RefundOnCardMachine"
  | "GiveBackCash"
  | "Refunding";

/** How a round's money goes back: online to the guest, on the card machine, or cash from the drawer. */
export type TableCloseRefundMethod = "Online" | "CardMachine" | "Cash";

export interface TableCloseRound {
  readonly orderBatchReference: string;
  readonly sequence: number;
  readonly state: TableCloseRoundState;
  /** Items (quantities) of the round not yet served or cancelled. */
  readonly openItemCount: number;
  /** Of those, items already being made, ready or partly served. */
  readonly startedItemCount: number;
  /** Of the started ones, items the kitchen marked ready and not yet served (ready to serve). */
  readonly readyItemCount: number;
  /** PartlyStarted: the lines that can still be cancelled (kitchen not started). */
  readonly cancellableItemReferences: readonly string[];
  /** What the round's cancellation refunds (whole remaining payment, tip included), or owes. */
  readonly refund: null | {
    readonly method: TableCloseRefundMethod;
    readonly amountMinor: string;
  };
  /**
   * Batch 73: a round staff took at the table, how (card machine or cash); null when it was paid
   * online, with the table, or not at all. A BeingMade round says why its dishes are not cancelled
   * one by one in these words.
   */
  readonly paidAtTable: "CardMachine" | "Cash" | null;
  /** NotPaid: when the System cancels it (never for a round waiting for staff). */
  readonly cancelsAt: string | null;
  /** When this round reached the kitchen; null: it has not. */
  readonly kitchenReceivedAt: string | null;
}

export interface TableClosePlan {
  readonly orderReference: string;
  readonly diningSessionReference: string;
  /** The Order version each cancellation names as expected. */
  readonly orderVersion: number;
  readonly observedAt: string;
  readonly rounds: readonly TableCloseRound[];
  /** Sum of the round refunds the confirmation sends (CancelRound rounds only). */
  readonly totals: {
    readonly onlineMinor: string;
    readonly cardMachineMinor: string;
    /** Batch 73: the cash to give back from the drawer (whole nickels). */
    readonly cashMinor: string;
  };
  /**
   * WP-2423 (B759): what still stops the Order from closing, as reason codes from the same
   * evaluation the close command applies (settlement and closure eligibility). Empty: the Order
   * can be closed now. CLOSE_CHECK_UNAVAILABLE: the evaluation could not be read.
   */
  readonly closeBlockers: readonly string[];
}

/**
 * DEC-TABLE-CLOSE-GUESTS-LEFT (WP-2423, Owner 2026-10-15): the rounds still open at a table whose
 * guests have left, with what closing each one does and refunds, so an Owner or Store Manager
 * resolves them from the close dialog with the existing staff cancellations (reason GUEST_LEFT).
 * Read only; every command re-checks eligibility and amounts itself.
 */
export function createMerchantDiningTableClosePlan(options: {
  persistence: PersistentMerchantBffOptions;
  authentication: Pick<MerchantBffService, "authorize">;
  resolveRefundConfiguration(
    transaction: ConsumerTransaction,
    scope: { tenantReference: string; brandReference: string; storeReference: string },
  ): Promise<{ providerAccountReference: string; environment: "Test" | "Live" }>;
}) {
  const resolveScope = createMerchantStoreScope(options.persistence);
  return async (input: {
    sessionCookie: unknown;
    csrf: unknown;
    query: unknown;
  }): Promise<TableClosePlan | null> => {
    const authorized = await options.authentication.authorize(input);
    const raw = readClosedRecord(input.query, ["orderReference", "diningSessionReference"]);
    const orderReference = String(parseOrderingReference(raw.orderReference));
    const diningSessionReference = String(parseOrderingReference(raw.diningSessionReference));
    const denied = (): never => {
      throw new Error("DINING_TABLE_CLOSE_PLAN_PERMISSION_DENIED");
    };
    const unavailable = (): never => {
      throw new Error("DINING_TABLE_CLOSE_PLAN_UNAVAILABLE");
    };
    return options.persistence.transactions.run((transaction) =>
      withMerchantTransactionAuthorization(
        {
          transaction,
          resolve: async () => {
            const resolved = await resolveScope(
              transaction,
              input.sessionCookie,
              "dining.session.close",
              authorized.sessionReference,
            );
            if ((await resolved.allowed()) !== true) return denied();
            return resolved;
          },
          recheck: async (resolved) => (await resolved.allowed()) === true,
          denied,
        },
        async (authority) => {
          const resolved = authority.scope;
          const tenantReference = String(resolved.selected.tenantReference);
          const scope = {
            tenantReference,
            brandReference: String(resolved.context.brand.brandReference),
            storeReference: String(resolved.store.storeReference),
          };
          const owner = {
            brandReference: scope.brandReference,
            storeReference: scope.storeReference,
          };
          const tx = transaction as unknown as ConsumerTransaction;
          const allowed = () => authority.guard();
          const stillAllowed = async () => (await allowed()) === true;
          // Batch 42 (v15 40P01): the whole bill's fences first, the Order holding it first (the
          // lock order, fenceOrderBills). This plan reads the bill (and may record its tax rounding
          // in the savepoint below): a merged-in Order's plan fencing its own Order first deadlocked
          // with the host's plan, read at the same moment when the merged table is closed.
          await fenceOrderBills(tx, owner, [orderReference]);
          const selected = await createPostgresMerchantOrderIndex({
            ...owner,
            authorize: allowed,
          }).find({ transaction: tx, orderReference });
          if (
            !selected ||
            selected.orderType !== "DineIn" ||
            selected.diningSessionReference === null
          )
            return null;
          // b41 (v15 b40 live): a table merged into this one has its Order on this table's bill;
          // its rounds are closed out from here too, so its plan is read under this table's
          // session (each round is still read and cancelled on its own Order).
          const billHolder =
            (await listOrderMergedInto(tx, owner, [orderReference])).get(orderReference) ??
            orderReference;
          if (selected.diningSessionReference !== diningSessionReference) {
            if (billHolder === orderReference) return null;
            const host = await createPostgresMerchantOrderIndex({
              ...owner,
              authorize: allowed,
            }).find({ transaction: tx, orderReference: billHolder });
            if (!host || host.diningSessionReference !== diningSessionReference) return null;
          }
          const observedAt = String(parseOrderingInstant(options.persistence.now()));
          const query = {
            transaction: tx,
            ...owner,
            orderReference,
            diningSessionReference: String(selected.diningSessionReference),
            guestSessionReference: selected.guestSessionReference,
            observedAt,
          };
          const state = await createPostgresDiningOrderItemStateReader({
            ...owner,
            authorize: allowed,
            includeCancelled: true,
          }).load(query);
          if (!state) return unavailable();
          const progress = await createDiningOrderDeliveryProgress({
            ...owner,
            diningScope: scope,
            authorize: allowed,
            authorizeKitchen: allowed,
            authorizeDining: allowed,
            includeCancelled: true,
          }).load(query);
          if (!progress || progress.orderVersion !== state.orderVersion) return unavailable();
          const payments = new Map(
            (await listStoreOrderBatchPayments(tx, owner, orderReference)).map((entry) => [
              entry.orderBatchReference,
              entry,
            ]),
          );
          const card = createPostgresCardMachinePaymentStore({
            scope: owner,
            authorize: async () => stillAllowed(),
          });
          const cardPayments = new Map(
            ((await card.listByOrders(tx, [orderReference])).get(orderReference) ?? []).map(
              (entry) => [String(entry.payment.orderBatchReference), entry],
            ),
          );
          const paidAtTable = (batch: string): "CardMachine" | "Cash" | null => {
            const paid = cardPayments.get(batch);
            return paid === undefined
              ? null
              : paid.payment.cash === undefined
                ? "CardMachine"
                : "Cash";
          };
          const deadlines = new Map(
            (await listStoreDiningBatchPaymentDeadlines(tx, owner, [orderReference])).map(
              (entry) => [entry.orderBatchReference, entry.paymentDeadline],
            ),
          );
          const onlineStarted = await listStoreOrderBatchesWithOnlinePayment(tx, owner, [
            orderReference,
          ]);
          const outcomes = new Map(
            (await listStoreOrderBatchPaymentOutcomes(tx, owner, [orderReference])).map((entry) => [
              entry.orderBatchReference,
              entry.status,
            ]),
          );
          const staffCancellations = new Map(
            (
              await createPostgresStaffOrderCancellationReader(owner).listByOrders(tx, [
                orderReference,
              ])
            ).map((record) => [String(record.orderBatchReference), record]),
          );
          // v15 2026-10-28: rounds of a table that pays at the end have no payment of their own
          // (the table pays once, or hasn't yet), so they are never refunded round by round here.
          const payLater = new Set(
            (
              await createPostgresOrderPayLaterConfirmationStore({
                ...owner,
                quoteVersion: 2,
                sha256: (value: string) =>
                  "sha256:" + createHash("sha256").update(value).digest("hex"),
                authorize: allowed,
              }).listByOrders({ transaction: tx, orderReferences: [orderReference] })
            ).map((confirmation) => String(confirmation.orderBatchReference)),
          );
          // Once the table has paid, every pay-later round is paid with it (a round comped or
          // emptied to nothing is no payment line, but it is still the paid table's).
          // WP-2423 item 8 ④: a split bill is paid when every part of the current split is.
          // b41: a merged-in Order's rounds are paid with the bill of the table it was merged into.
          const tableStore = createPostgresDiningTableSettlementStore({
            scope,
            authorize: async (_t, value) =>
              value.orderReference === billHolder && (await stillAllowed()),
          });
          const tableSettlements =
            payLater.size > 0 ? await tableStore.listByOrders(tx, [billHolder]) : [];
          const [splitPlan] = tableSettlements.some((settlement) => settlement.part !== null)
            ? await tableStore.listSplitPlans(tx, [billHolder])
            : [];
          const tablePaid =
            tableSettlements.some((settlement) => settlement.part === null) ||
            // WP-2423 同桌结账: guests paying by dish, once their parts cover the bill.
            (splitPlan !== undefined && diningTableSplitPaidInFull(splitPlan, tableSettlements));
          // WP-2423 item 8 ⑤: rounds waiting for staff OK (the same read as Tables and checkout).
          const waitingForStaff = new Set(
            (await listRoundsWaitingForStaff(tx, owner, [orderReference], stillAllowed)).map(
              (hold) => String(hold.orderBatchReference),
            ),
          );
          let configuration: Awaited<ReturnType<typeof options.resolveRefundConfiguration>> | null =
            null;
          /** What a whole-round cancellation refunds now (all that is left, tip included). */
          const remaining = async (
            batch: string,
          ): Promise<{ method: TableCloseRefundMethod; amountMinor: bigint } | null> => {
            const paidOnMachine = cardPayments.get(batch);
            if (paidOnMachine !== undefined) {
              // Batch 73: what the payment took (cash after its rounding) less what went back,
              // as the refund record gives it back (cash in whole nickels).
              const { payment } = paidOnMachine;
              const refunded = paidOnMachine.refunds.reduce(
                (sum, refund) => sum + refund.amountMinor,
                0n,
              );
              const left = cardMachinePaymentTakenMinor(payment) - refunded;
              return {
                method: payment.cash === undefined ? "CardMachine" : "Cash",
                amountMinor:
                  left < 0n ? left : cardMachineRefundGivenBackMinor(payment, left, refunded),
              };
            }
            const online = payments.get(batch);
            if (online === undefined) return null;
            configuration ??= await options.resolveRefundConfiguration(tx, scope);
            const position = await readPaymentRemainingRefundable(tx, {
              scope: { ...scope, ...configuration },
              orderReference,
              paymentTransactionReference: online.paymentTransactionReference,
              paymentIntentReference: online.paymentIntentReference,
              paymentAttemptReference: online.paymentAttemptReference,
              observedAt,
              authorize: async (t) => t === tx && (await stillAllowed()),
            });
            return { method: "Online", amountMinor: position.remainingMinor };
          };
          // DEC-KITCHEN-ONE-TAP: a round with no Start fact may already be in the pan; closing out
          // says how long the kitchen has had it.
          const kitchenReceived = await listStoreKitchenBatchReceivedAt(
            tx,
            owner,
            state.batches.map((batch) => String(batch.orderBatchReference)).slice(0, 100),
          );
          const rounds: TableCloseRound[] = [];
          for (const batch of state.batches) {
            const reference = String(batch.orderBatchReference);
            const items = progress.items.filter(
              (item) => String(item.orderBatchReference) === reference,
            );
            const open = items.filter(
              (item) => item.phase !== "Cancelled" && item.remainingQuantity > 0,
            );
            const openItemCount = open.reduce((sum, item) => sum + item.remainingQuantity, 0);
            const started = open.filter(
              (item) =>
                item.phase === "InProgress" || item.phase === "Ready" || item.deliveredQuantity > 0,
            );
            const startedItemCount = started.reduce((sum, item) => sum + item.remainingQuantity, 0);
            // Kitchen readiness: Ready items wait at the pass (a partly served item stays Ready).
            const readyItemCount = readyToServeQuantity(open);
            const base = {
              orderBatchReference: reference,
              sequence: batch.sequence,
              openItemCount,
              startedItemCount,
              readyItemCount,
              cancellableItemReferences: Object.freeze([] as string[]),
              refund: null,
              paidAtTable: paidAtTable(reference),
              cancelsAt: null,
              kitchenReceivedAt: kitchenReceived.get(reference) ?? null,
            };
            if (batch.cancellation !== null) continue;
            const cancelled = staffCancellations.get(reference);
            if (batch.staffCancellation !== null || cancelled !== undefined) {
              if (cancelled === undefined) return unavailable();
              const onMachine = await readCardMachineCancellationRefund(
                tx,
                owner,
                cancelled,
                stillAllowed,
              );
              if (onMachine !== null) {
                if (onMachine.status === "Pending" && onMachine.amountMinor !== "0")
                  rounds.push(
                    onMachine.inCash
                      ? {
                          ...base,
                          state: "GiveBackCash",
                          refund: { method: "Cash", amountMinor: onMachine.amountMinor },
                        }
                      : {
                          ...base,
                          state: "RefundOnCardMachine",
                          refund: { method: "CardMachine", amountMinor: onMachine.amountMinor },
                        },
                  );
              } else if (
                (await readStaffCancellationRefundStatus(tx, owner, cancelled, stillAllowed)) ===
                "Pending"
              )
                rounds.push({ ...base, state: "Refunding" });
              continue;
            }
            if (open.length === 0) continue;
            if (payLater.has(reference)) {
              rounds.push({
                ...base,
                state: tablePaid ? "PaidWithTable" : "OnTableBill",
              });
              continue;
            }
            if (waitingForStaff.has(reference)) {
              rounds.push({ ...base, state: "WaitingForStaff" });
              continue;
            }
            if (batch.acceptance === null) {
              const left = await remaining(reference);
              if (left === null) {
                const failed = outcomes.get(reference) === "Failed";
                rounds.push({
                  ...base,
                  state: onlineStarted.has(reference) && !failed ? "PaymentInProgress" : "NotPaid",
                  // WP-2423 abandoned payment: a started payment never finished is cancelled
                  // with the Provider at the deadline too, so every unpaid round has one.
                  cancelsAt: deadlines.get(reference) ?? null,
                });
                continue;
              }
              if (left.amountMinor < 0n) return unavailable();
              rounds.push({
                ...base,
                state: left.amountMinor === 0n ? "AlreadyRefunded" : "PaidNotSent",
                refund: { method: left.method, amountMinor: left.amountMinor.toString() },
              });
              continue;
            }
            const served = items.some((item) => item.deliveredQuantity > 0);
            if (started.length === 0 && !served) {
              const left = await remaining(reference);
              if (left === null || left.amountMinor < 0n) return unavailable();
              rounds.push({
                ...base,
                state: "NotStarted",
                refund: { method: left.method, amountMinor: left.amountMinor.toString() },
              });
              continue;
            }
            const notStarted = open.filter(
              (item) => item.phase === "Accepted" && item.deliveredQuantity === 0,
            );
            if (notStarted.length > 0 && !cardPayments.has(reference)) {
              rounds.push({
                ...base,
                state: "PartlyStarted",
                cancellableItemReferences: Object.freeze(
                  notStarted.map((item) => String(item.orderItemReference)),
                ),
              });
              continue;
            }
            rounds.push({ ...base, state: "BeingMade" });
          }
          const sum = (method: TableCloseRefundMethod) =>
            rounds
              .filter(
                (round) =>
                  (round.state === "PaidNotSent" || round.state === "NotStarted") &&
                  round.refund?.method === method,
              )
              .reduce((total, round) => total + BigInt(round.refund?.amountMinor ?? "0"), 0n)
              .toString();
          configuration ??= await options.resolveRefundConfiguration(tx, scope);
          const closeBlockers = await readCloseBlockers(tx, {
            scope,
            configuration,
            authorize: allowed,
            input: query,
          });
          if (!(await stillAllowed())) return denied();
          return Object.freeze({
            orderReference,
            diningSessionReference,
            orderVersion: state.orderVersion,
            observedAt,
            rounds: Object.freeze(rounds.map((round) => Object.freeze(round))),
            totals: Object.freeze({
              onlineMinor: sum("Online"),
              cardMachineMinor: sum("CardMachine"),
              cashMinor: sum("Cash"),
            }),
            closeBlockers,
          });
        },
      ),
    );
  };
}

/** WP-2423 (B759): the close command's own readiness evaluation, read without recording anything. */
async function readCloseBlockers(
  tx: ConsumerTransaction,
  input: {
    scope: { tenantReference: string; brandReference: string; storeReference: string };
    configuration: { providerAccountReference: string; environment: "Test" | "Live" };
    authorize: () => Promise<boolean>;
    input: {
      transaction: ConsumerTransaction;
      brandReference: string;
      storeReference: string;
      orderReference: string;
      diningSessionReference: string;
      guestSessionReference: string;
      observedAt: string;
    };
  },
): Promise<readonly string[]> {
  const { scope, configuration, authorize } = input;
  await tx.query("SAVEPOINT table_close_readiness", []);
  try {
    // v15 b12: the close command first records the bill's tax rounding again for a bill nothing
    // was paid on (b11), so its readiness is read the same way here — inside this savepoint, rolled
    // back below, so the preview records nothing. A rounding recorded before a comp (BR C: −$0.01
    // on a $0.00 bill) no longer reads as "couldn't check" while Close itself would work.
    await refreshBillTaxRounding(tx, scope, {
      orderReference: input.input.orderReference,
      observedAt: input.input.observedAt,
      authorize: async () => (await authorize()) === true,
      nextReference: previewReference,
    });
    const readiness = await createDiningSettledCloseEvidence({
      ...scope,
      diningScope: scope,
      paymentScope: { ...scope, ...configuration },
      authorize,
      authorizeKitchen: authorize,
      authorizeDining: authorize,
      includeCancelled: true,
    }).readiness({ ...input.input, ...scope });
    await tx.query("ROLLBACK TO SAVEPOINT table_close_readiness", []);
    await tx.query("RELEASE SAVEPOINT table_close_readiness", []);
    // DEC-DINE-IN-PAY-LATER (rule 14): a manager wrote the bill off when the guests left — it
    // is not "unpaid" any more; the table closes as usual.
    const writtenOff =
      (
        await createPostgresDiningTableSettlementStore({
          scope,
          authorize: async (_tx, value) =>
            value.orderReference === input.input.orderReference && (await authorize()),
        }).listWriteOffsByOrders(tx, [input.input.orderReference])
      ).length > 0;
    return Object.freeze(
      (readiness?.reasons ?? []).filter(
        (reason) => !(writtenOff && reason === "ORDER_BALANCE_UNPAID"),
      ),
    );
  } catch {
    await tx.query("ROLLBACK TO SAVEPOINT table_close_readiness", []);
    await tx.query("RELEASE SAVEPOINT table_close_readiness", []);
    return Object.freeze(["CLOSE_CHECK_UNAVAILABLE"]);
  }
}

/** A UUIDv7 for a record the close preview writes inside its savepoint and always rolls back. */
function previewReference(): string {
  const bytes = randomBytes(16);
  const now = BigInt(Date.now());
  for (let index = 0; index < 6; index += 1)
    bytes[index] = Number((now >> BigInt(8 * (5 - index))) & 0xffn);
  bytes[6] = 0x70 | ((bytes[6] as number) & 0x0f);
  bytes[8] = 0x80 | ((bytes[8] as number) & 0x3f);
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
