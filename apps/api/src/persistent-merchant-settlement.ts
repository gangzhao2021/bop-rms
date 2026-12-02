import type { ConsumerTransaction } from "@bop/eventing";
import { MemberDirectoryError, loadStoreMember } from "@bop/membership";
import {
  createPostgresCardMachinePaymentStore,
  createPostgresConfirmedCompensationRefundSource,
  createPostgresDiningTableSettlementStore,
  createPostgresOrdinaryRefundWindowSource,
  createPostgresPaymentCaptureWindowSource,
  createPostgresPaymentReconciliationDaySource,
  createPostgresSoleOperatorRefundSummaryReader,
  createPostgresStoreSalesPaymentLedger,
  createPostgresUnmatchedCaptureRefundStore,
} from "@rms/payment";
import {
  createPostgresStoreSalesOrderSource,
  listStorePriceReductionsDecided,
} from "@rms/ordering";
import { listRefundRecoveriesByBusinessDate } from "@rms/payment";
import { createMerchantBusinessDayWindows } from "./merchant-business-day-window.js";
import { createMerchantStoreScope } from "./merchant-store-scope.js";
import {
  withMerchantTransactionAuthorization,
  type MerchantTransactionAuthority,
} from "./merchant-transaction-authorization.js";
import {
  createMerchantSettlementRead,
  managerCompsTakenOff,
  merchantSettlementReadPermission,
  type MerchantSettlementScope,
  type MerchantSettlementWindow,
} from "./merchant-settlement-read.js";
import type { PersistentMerchantBffOptions } from "./persistent-merchant-bff.js";
import {
  storeSalesCancelledInFullCandidates,
  storeSalesLeftOutByChannel,
} from "./store-sales-report.js";

const unavailable = (): never => {
  throw new Error("MERCHANT_SETTLEMENT_UNAVAILABLE");
};
const denied = (): never => {
  throw new Error("MERCHANT_SETTLEMENT_DENIED");
};
/** A retryable database conflict outlasted the read's own retries; the caller should retry later. */
export const merchantSettlementBusy = "MERCHANT_SETTLEMENT_BUSY" as const;
const conflicted = (error: unknown) =>
  (error as { code?: unknown } | null)?.code === "TENANT_DATABASE_TRANSACTION_CONFLICT";
const matches = (a: MerchantSettlementScope, b: MerchantSettlementScope) =>
  a.tenantReference === b.tenantReference &&
  a.brandReference === b.brandReference &&
  a.storeReference === b.storeReference &&
  a.sessionReference === b.sessionReference;

/**
 * WP-2423 P1: the day-end settlement read over the owner sources. The session's selected Store
 * is resolved in the same transaction as every read, under the settlement read permission
 * (`payment.settlement.read`, catalog v17); Provider facts stay in Payment and only day totals leave.
 */
export function createPersistentMerchantSettlement(options: {
  persistence: PersistentMerchantBffOptions;
  /** The Provider account and environment whose captures and refunds this Store settles. */
  resolveConfiguration(
    tx: ConsumerTransaction,
    scope: MerchantSettlementScope,
  ): Promise<{ readonly providerAccountReference: string; readonly environment: "Test" | "Live" }>;
  /** The settlement run the Store's scheduler derives for a closed day; null when none applies. */
  settlementRunReference(
    scope: MerchantSettlementScope,
    window: MerchantSettlementWindow,
  ): Promise<string | null>;
  /**
   * WP-2423: the references the Store's scheduler derives for that closed day's re-checks, in
   * order; without it a day shows no re-check.
   */
  settlementRecheckRunReferences?(
    scope: MerchantSettlementScope,
    window: MerchantSettlementWindow,
  ): Promise<readonly string[]>;
  /**
   * WP-2423 (settlement-coverage): whether BOP's support channels carry this Store's "day-end
   * check has not run" alert now (the monitor's board); without it the page never says BOP was told.
   */
  dayEndCheckAlerted?(): Promise<boolean>;
  /**
   * WP-2423 (settlement-coverage): where this Store's day-end checks start (a real Pilot Store's
   * issued record), null from its first business day; without it every closed day is covered.
   */
  dayEndCheckCoveredFrom?(scope: MerchantSettlementScope): Promise<string | null>;
  /**
   * Waits before each rerun of a read that lost a lock wait (lock timeout, deadlock or
   * serialization failure). The read writes nothing, so rerunning it is safe.
   */
  retryDelaysMs?: readonly number[];
}) {
  const persistence = options.persistence,
    resolve = createMerchantStoreScope(persistence);
  return async (input: {
    readonly sessionCookie: unknown;
    readonly businessDate: string | null;
  }) => {
    const settlementScope = (value: Awaited<ReturnType<typeof resolve>>): MerchantSettlementScope =>
      Object.freeze({
        tenantReference: value.selected.tenantReference,
        brandReference: String(value.context.brand.brandReference),
        storeReference: String(value.store.storeReference),
        sessionReference: String(value.sessionReference),
      });
    interface Resolved {
      readonly settlement: MerchantSettlementScope;
      readonly store: { readonly displayName: string; readonly timeZone: string };
    }
    /** Each running transaction's authorized run (resolved in full at its start). */
    const runs = new Map<ConsumerTransaction, MerchantTransactionAuthority<Resolved>>();
    const storeOf = (tx: ConsumerTransaction) => (runs.get(tx) ?? unavailable()).scope.store;
    // The caller's Session, Store and permission are resolved in full at the start of the
    // transaction and once more before the reply (withMerchantTransactionAuthorization). In
    // between, the owner reads only confirm they run in that same transaction for that same scope:
    // re-resolving the scope inside every owner read (a Session, membership and permission-policy
    // read of ~30 queries each) cost ~750 queries for an open day and ~1,700 for a closed one.
    const guard = (scope: MerchantSettlementScope) => async (tx: ConsumerTransaction) => {
      const run = runs.get(tx);
      return run !== undefined && (await run.guard(tx)) && matches(run.scope.settlement, scope);
    };
    const authorize = async (tx: ConsumerTransaction): Promise<MerchantSettlementScope> => {
      const run = runs.get(tx);
      if (!run || !(await run.guard(tx))) return unavailable();
      return run.scope.settlement;
    };
    const transactions = {
      run: <T>(work: (tx: ConsumerTransaction) => Promise<T>) =>
        persistence.transactions.run(async (original) => {
          const tx: ConsumerTransaction = {
            async query<Row = Record<string, unknown>>(sql: string, values: readonly unknown[]) {
              const result = await original.query(sql, values);
              if (!result || typeof result !== "object") return unavailable();
              const rows = Object.getOwnPropertyDescriptor(result, "rows"),
                count = Object.getOwnPropertyDescriptor(result, "rowCount");
              if (
                !rows ||
                !("value" in rows) ||
                !Array.isArray(rows.value) ||
                !count ||
                !("value" in count) ||
                (count.value !== null && (!Number.isSafeInteger(count.value) || count.value < 0))
              )
                return unavailable();
              return { rows: rows.value as readonly Row[], rowCount: count.value as number | null };
            },
          };
          return withMerchantTransactionAuthorization(
            {
              transaction: tx,
              resolve: async (): Promise<Resolved> => {
                const value = await resolve(
                  original,
                  input.sessionCookie,
                  merchantSettlementReadPermission,
                );
                if (!(await value.allowed())) return denied();
                return Object.freeze({
                  settlement: settlementScope(value),
                  store: Object.freeze({
                    displayName: value.store.displayName,
                    timeZone: value.store.timeZone,
                  }),
                });
              },
              recheck: async ({ settlement }) => {
                const again = await resolve(
                  original,
                  input.sessionCookie,
                  merchantSettlementReadPermission,
                );
                return (
                  matches(settlementScope(again), settlement) && (await again.allowed()) === true
                );
              },
              denied,
            },
            async (run) => {
              runs.set(tx, run);
              try {
                return await work(tx);
              } finally {
                runs.delete(tx);
              }
            },
          );
        }),
    };
    // WP-2423 Q14: the business-day window definition shared with the sales reports.
    const days = (tx: ConsumerTransaction, scope: MerchantSettlementScope) =>
      createMerchantBusinessDayWindows({
        persistence,
        scope,
        timeZone: storeOf(tx).timeZone,
        authorize: async (t) => guard(scope)(t),
      });
    /** Owner reads answer null when their source cannot; our own scope refusal still propagates. */
    const optional = async <T>(work: () => Promise<T>): Promise<T | null> => {
      try {
        return await work();
      } catch (error) {
        if (
          error instanceof Error &&
          (error.message === "MERCHANT_SETTLEMENT_UNAVAILABLE" ||
            error.message === "MERCHANT_SETTLEMENT_DENIED")
        )
          throw error;
        return null;
      }
    };
    /**
     * DEC-DINE-IN-PAY-LATER: tables paid once at the end in the day, by when the money moved —
     * on the card machine (counted with its takings) and in cash (with refunds and rounding).
     * Read once per transaction and window.
     */
    const tableWindows = new Map<string, Promise<TableWindow>>();
    /**
     * WP-2423 M163: money taken back on the business day, by how it came back (cash into the
     * drawer, or charged on the card machine), so each section's net holds it.
     */
    const takenBack = async (
      tx: ConsumerTransaction,
      scope: MerchantSettlementScope,
      window: MerchantSettlementWindow,
    ) => {
      if (!(await guard(scope)(tx))) return unavailable();
      const recoveries = await listRefundRecoveriesByBusinessDate(
        tx,
        {
          tenantReference: scope.tenantReference,
          brandReference: scope.brandReference,
          storeReference: scope.storeReference,
        },
        window.businessDate,
      );
      if (!(await guard(scope)(tx))) return unavailable();
      const of = (method: "Cash" | "CardMachine") => {
        const listed = recoveries.filter((recovery) => recovery.method === method);
        return {
          count: listed.length,
          amountMinor: listed.reduce((sum, recovery) => sum + recovery.amountMinor, 0n),
        };
      };
      return { recoveries, cash: of("Cash"), cardMachine: of("CardMachine") };
    };
    interface TableWindow {
      readonly card: {
        count: number;
        amountMinor: bigint;
        tipMinor: bigint;
        backEntered: number;
        refundCount: number;
        refundedMinor: bigint;
      };
      readonly cash: {
        count: number;
        amountMinor: bigint;
        tipMinor: bigint;
        roundingMinor: bigint;
        backEntered: number;
        refundCount: number;
        refundedMinor: bigint;
      };
      readonly writeOffs: {
        count: number;
        amountMinor: bigint;
        byActor: Map<string, { count: number; amountMinor: bigint }>;
      };
    }
    const tableWindow = (
      tx: ConsumerTransaction,
      scope: MerchantSettlementScope,
      window: MerchantSettlementWindow,
    ): Promise<TableWindow> => {
      const key = window.startsAt + "|" + window.endsAt;
      const known = tableWindows.get(key);
      if (known) return known;
      const loaded = (async () => {
        const listed = await createPostgresDiningTableSettlementStore({
          scope: {
            tenantReference: scope.tenantReference,
            brandReference: scope.brandReference,
            storeReference: scope.storeReference,
          },
          authorize: async (t) => t === tx && (await guard(scope)(tx)),
        }).listWindow(tx, { from: window.startsAt, to: window.endsAt });
        const card = {
          count: 0,
          amountMinor: 0n,
          tipMinor: 0n,
          backEntered: 0,
          refundCount: 0,
          refundedMinor: 0n,
        };
        const cash = {
          count: 0,
          amountMinor: 0n,
          tipMinor: 0n,
          roundingMinor: 0n,
          backEntered: 0,
          refundCount: 0,
          refundedMinor: 0n,
        };
        for (const settlement of listed.settlements) {
          if (settlement.takenAt < window.startsAt || settlement.takenAt >= window.endsAt) continue;
          // S4: a table paid on a guest's phone is in the online captures (capture window source).
          if (settlement.method === "Online") continue;
          const totals = settlement.method === "Cash" ? cash : card;
          totals.count++;
          totals.amountMinor += settlement.totalMinor;
          totals.tipMinor += settlement.tipMinor;
          if (settlement.recordingReason === "RecordedAfterOutage") totals.backEntered++;
          if (settlement.method === "Cash") cash.roundingMinor += settlement.roundingMinor;
        }
        for (const refund of listed.cardRefunds) {
          card.refundCount++;
          card.refundedMinor += refund.amountMinor;
        }
        for (const refund of listed.cashRefunds) {
          cash.refundCount++;
          cash.refundedMinor += refund.amountMinor;
        }
        const writeOffs = {
          count: 0,
          amountMinor: 0n,
          byActor: new Map<string, { count: number; amountMinor: bigint }>(),
        };
        for (const writeOff of listed.writeOffs) {
          writeOffs.count++;
          writeOffs.amountMinor += writeOff.writtenOffMinor;
          const actor = writeOff.approvedByActorReference;
          const total = writeOffs.byActor.get(actor) ?? { count: 0, amountMinor: 0n };
          total.count++;
          total.amountMinor += writeOff.writtenOffMinor;
          writeOffs.byActor.set(actor, total);
        }
        return Object.freeze({ card, cash, writeOffs });
      })();
      tableWindows.set(key, loaded);
      return loaded;
    };
    const read = createMerchantSettlementRead({
      transactions,
      authorize: async (tx) => authorize(tx),
      storeLabel: async (tx) => storeOf(tx).displayName,
      now: () => persistence.now(),
      ...(options.dayEndCheckAlerted === undefined
        ? {}
        : { dayEndCheckAlerted: options.dayEndCheckAlerted }),
      ...(options.dayEndCheckCoveredFrom === undefined
        ? {}
        : { dayEndCheckCoveredFrom: options.dayEndCheckCoveredFrom }),
      // WP-2423 M160: every Store's own first business day (when its records begin), from the
      // Store's business-day owner under this transaction's authorization — not an installation
      // file that names one Store.
      firstBusinessDate: async (tx, scope) => {
        await authorize(tx);
        return days(tx, scope).firstBusinessDate(tx);
      },
      window: async (tx, scope, businessDate): Promise<MerchantSettlementWindow> =>
        days(tx, scope).window(tx, businessDate),
      captured: (tx, scope, window) =>
        optional(async () => {
          const configuration = await options.resolveConfiguration(tx, scope);
          const result = await createPostgresPaymentCaptureWindowSource({
            scope: {
              brandReference: scope.brandReference,
              storeReference: scope.storeReference,
              providerAccountReference: configuration.providerAccountReference,
              environment: configuration.environment,
            },
            authorize: async (t) => guard(scope)(t),
          })(tx, {
            startsAt: window.startsAt,
            endsAt: window.endsAt,
            observedAt: persistence.now(),
          });
          return {
            count: result.captureCount,
            amountMinor: result.capturedAmountMinor.toString(),
            currencyCode: "CAD" as const,
          };
        }),
      // Refunded in the day = ordinary refunds the Provider created in the window plus
      // compensation refunds it confirmed in it: the same two sources the settlement statement
      // compares, so the day's figure and the statement check agree.
      refunded: (tx, scope, window) =>
        optional(async () => {
          const configuration = await options.resolveConfiguration(tx, scope);
          const observedAt = persistence.now();
          const providerScope = {
            brandReference: scope.brandReference,
            storeReference: scope.storeReference,
            providerAccountReference: configuration.providerAccountReference,
            environment: configuration.environment,
          };
          const ordinary = await createPostgresOrdinaryRefundWindowSource({
            scope: { tenantReference: scope.tenantReference, ...providerScope },
            authorize: async (t) => guard(scope)(t),
          })(tx, { startsAt: window.startsAt, endsAt: window.endsAt, observedAt });
          const compensation = createPostgresConfirmedCompensationRefundSource({
            scope: providerScope,
            authorize: async (t) => guard(scope)(t),
          });
          let count = ordinary.refundCount,
            amountMinor = ordinary.refundedAmountMinor,
            afterRefundReference: string | null = null,
            pages = 0;
          do {
            if (++pages > 100) return unavailable();
            const page = await compensation(tx, { observedAt, afterRefundReference, limit: 100 });
            for (const record of page.records) {
              const fact = record.receipt.fact;
              if (
                fact.providerConfirmedAt >= window.startsAt &&
                fact.providerConfirmedAt < window.endsAt
              ) {
                count += 1;
                amountMinor += fact.amount.amountMinor;
              }
            }
            afterRefundReference = page.nextAfterRefundReference;
          } while (afterRefundReference !== null);
          // WP-2423 DEC-TABLE-ONLINE-REFUND: money back to a table paid on a phone.
          const tableOnline = await createPostgresDiningTableSettlementStore({
            scope: {
              tenantReference: scope.tenantReference,
              brandReference: scope.brandReference,
              storeReference: scope.storeReference,
            },
            authorize: async (t) => t === tx && (await guard(scope)(tx)),
          }).onlineRefundWindow(tx, { from: window.startsAt, to: window.endsAt });
          count += tableOnline.count;
          amountMinor += tableOnline.amountMinor;
          return { count, amountMinor: amountMinor.toString(), currencyCode: "CAD" as const };
        }),
      // WP-2423 Q19: the current business day so far, shown beside a closed day.
      currentDaySelfApprovedRefunds: (tx, scope) =>
        optional(async () => {
          const now = persistence.now();
          const today = await days(tx, scope).today(tx, now);
          const startsAt = today.startsAt;
          if (startsAt >= now) return null;
          const summary = await createPostgresSoleOperatorRefundSummaryReader({
            scope: {
              tenantReference: scope.tenantReference,
              brandReference: scope.brandReference,
              storeReference: scope.storeReference,
            },
            authorize: async (t) => guard(scope)(t),
          })(tx, { startsAt, endsAt: now });
          return {
            businessDate: today.businessDate,
            count: summary.count,
            amountMinor: summary.amountMinor.toString(),
            currencyCode: summary.currencyCode,
          };
        }),
      // WP-2423 Q19: the Owner's self-approved refunds in the day (sole operator), for review.
      selfApprovedRefunds: (tx, scope, window) =>
        optional(async () => {
          const summary = await createPostgresSoleOperatorRefundSummaryReader({
            scope: {
              tenantReference: scope.tenantReference,
              brandReference: scope.brandReference,
              storeReference: scope.storeReference,
            },
            authorize: async (t) => guard(scope)(t),
          })(tx, { startsAt: window.startsAt, endsAt: window.endsAt });
          return {
            count: summary.count,
            amountMinor: summary.amountMinor.toString(),
            currencyCode: summary.currencyCode,
          };
        }),
      // WP-2423 Q7: the Store's own card machine, apart from online takings, by when the money moved.
      cardMachine: (tx, scope, window) =>
        optional(async () => {
          const summary = await createPostgresCardMachinePaymentStore({
            scope: {
              tenantReference: scope.tenantReference,
              brandReference: scope.brandReference,
              storeReference: scope.storeReference,
            },
            authorize: async (t) => t === tx && (await guard(scope)(tx)),
          }).summarize(tx, { from: window.startsAt, to: window.endsAt });
          // DEC-DINE-IN-PAY-LATER: tables paid at the end on the same machine count with it, so
          // the takings match the machine's own day total.
          const table = (await tableWindow(tx, scope, window)).card;
          // WP-2423 M163: charged back on the machine after a refund made by mistake.
          const back = (await takenBack(tx, scope, window)).cardMachine;
          return {
            taken: {
              count: summary.paymentCount + table.count,
              amountMinor: (summary.takenMinor + table.amountMinor).toString(),
              currencyCode: "CAD" as const,
            },
            tipMinor: (summary.tipMinor + table.tipMinor).toString(),
            recordedAfterOutageCount: summary.backEnteredCount + table.backEntered,
            refunded: {
              count: summary.refundCount + table.refundCount,
              amountMinor: (summary.refundedMinor + table.refundedMinor).toString(),
              currencyCode: "CAD" as const,
            },
            takenBack: {
              count: back.count,
              amountMinor: back.amountMinor.toString(),
              currencyCode: "CAD" as const,
            },
            // WP-2423 batch 70 (DEC-PAPER-SLIP-AMOUNT): paper slips that took another amount.
            paperSlipDifference: {
              count: summary.slipDifferenceCount,
              amountMinor: summary.slipDifferenceMinor.toString(),
              currencyCode: "CAD" as const,
            },
          };
        }),
      // DEC-DINE-IN-PAY-LATER (decision 4): bills written off when the guests left unpaid.
      unpaidWriteOffs: (tx, scope, window) =>
        optional(async () => {
          const { writeOffs } = await tableWindow(tx, scope, window);
          const recordedBy = [];
          for (const [actor, total] of writeOffs.byActor) {
            let name: string | null = null;
            try {
              name = (await loadStoreMember(tx, scope, actor)).displayName;
            } catch (error) {
              if (!(error instanceof MemberDirectoryError)) throw error;
            }
            recordedBy.push({
              name,
              count: total.count,
              amountMinor: total.amountMinor.toString(),
            });
          }
          if (!(await guard(scope)(tx))) return null;
          return {
            count: writeOffs.count,
            amountMinor: writeOffs.amountMinor.toString(),
            currencyCode: "CAD" as const,
            recordedBy,
          };
        }),
      // WP-2423 M163: money taken back on the day after refunds made by mistake, by who.
      moneyTakenBack: (tx, scope, window) =>
        optional(async () => {
          const day = await takenBack(tx, scope, window);
          const recoveries = day.recoveries;
          const byActor = new Map<string, { count: number; amountMinor: bigint }>();
          for (const recovery of recoveries) {
            const total = byActor.get(recovery.actorReference) ?? { count: 0, amountMinor: 0n };
            total.count++;
            total.amountMinor += recovery.amountMinor;
            byActor.set(recovery.actorReference, total);
          }
          const recordedBy = [];
          for (const [actor, total] of byActor) {
            let name: string | null = null;
            try {
              name = (await loadStoreMember(tx, scope, actor)).displayName;
            } catch (error) {
              if (!(error instanceof MemberDirectoryError)) throw error;
            }
            recordedBy.push({
              name,
              count: total.count,
              amountMinor: total.amountMinor.toString(),
            });
          }
          if (!(await guard(scope)(tx))) return null;
          return {
            count: recoveries.length,
            amountMinor: recoveries
              .reduce((sum, recovery) => sum + recovery.amountMinor, 0n)
              .toString(),
            currencyCode: "CAD" as const,
            recordedBy,
            // By how it came back: each is counted in its section's net (cash, card machine).
            byMethod: {
              cash: {
                count: day.cash.count,
                amountMinor: day.cash.amountMinor.toString(),
                currencyCode: "CAD" as const,
              },
              cardMachine: {
                count: day.cardMachine.count,
                amountMinor: day.cardMachine.amountMinor.toString(),
                currencyCode: "CAD" as const,
              },
            },
          };
        }),
      // WP-2423 item 8 ① segment 2: comps and discounts managers decided in the day (by dish).
      comps: (tx, scope, window) =>
        optional(async () => {
          if (!(await guard(scope)(tx))) return null;
          // v15 M130: a member's points are not a manager's comp (Reports list them apart too).
          const decided = await listStorePriceReductionsDecided(
            tx,
            { brandReference: scope.brandReference, storeReference: scope.storeReference },
            window,
          );
          if (!(await guard(scope)(tx))) return null;
          // b64: by portion, as Reports count them (two bowls of one line are 2).
          return managerCompsTakenOff(decided);
        }),
      // DEC-DINE-IN-PAY-LATER (cash): tables paid in cash, cash given back, net and rounding.
      // WP-2423 M52: with the counter's cash sales (walk-up and pickup) and cash given back there.
      cash: (tx, scope, window) =>
        optional(async () => {
          const { cash: table } = await tableWindow(tx, scope, window);
          const counter = (
            await createPostgresCardMachinePaymentStore({
              scope: {
                tenantReference: scope.tenantReference,
                brandReference: scope.brandReference,
                storeReference: scope.storeReference,
              },
              authorize: async (t) => t === tx && (await guard(scope)(tx)),
            }).summarize(tx, { from: window.startsAt, to: window.endsAt })
          ).cash;
          const cash = {
            count: table.count + counter.paymentCount,
            amountMinor: table.amountMinor + counter.takenMinor,
            tipMinor: table.tipMinor + counter.tipMinor,
            roundingMinor: table.roundingMinor + counter.roundingMinor,
            refundCount: table.refundCount + counter.refundCount,
            refundedMinor: table.refundedMinor + counter.refundedMinor,
            backEntered: table.backEntered + counter.backEnteredCount,
          };
          // WP-2423 M163: cash taken back after a refund made by mistake is in the drawer.
          const back = (await takenBack(tx, scope, window)).cash;
          return {
            received: {
              count: cash.count,
              amountMinor: cash.amountMinor.toString(),
              currencyCode: "CAD" as const,
            },
            tipMinor: cash.tipMinor.toString(),
            roundingMinor: cash.roundingMinor.toString(),
            refunded: {
              count: cash.refundCount,
              amountMinor: cash.refundedMinor.toString(),
              currencyCode: "CAD" as const,
            },
            takenBack: {
              count: back.count,
              amountMinor: back.amountMinor.toString(),
              currencyCode: "CAD" as const,
            },
            // Batch 70: a paper cash slip that took another amount is in the drawer as taken.
            paperSlipDifference: {
              count: counter.slipDifferenceCount,
              amountMinor: counter.slipDifferenceMinor.toString(),
              currencyCode: "CAD" as const,
            },
            netMinor: (
              cash.amountMinor -
              cash.refundedMinor +
              back.amountMinor +
              counter.slipDifferenceMinor
            ).toString(),
            recordedAfterOutageCount: cash.backEntered,
          };
        }),
      // WP-2423: Provider charges matching no Order, and their refunds, in the day — the lines the
      // settlement statement counts on the store's side beyond the store's own orders.
      unmatchedProviderCharges: (tx, scope, window) =>
        optional(async () => {
          const configuration = await options.resolveConfiguration(tx, scope);
          const store = createPostgresUnmatchedCaptureRefundStore({
            brandReference: scope.brandReference,
            storeReference: scope.storeReference,
            authorize: async (t, access) => access === "Read" && (await guard(scope)(t)),
          });
          const inDay = (at: string) => at >= window.startsAt && at < window.endsAt;
          let captured = 0n,
            capturedCount = 0,
            refunded = 0n,
            refundedCount = 0,
            afterExceptionReference: string | null = null,
            pages = 0;
          do {
            if (++pages > 100) return unavailable();
            const page = await store.list(tx, { afterExceptionReference, limit: 100 });
            for (const state of page.states) {
              if (
                state.environment !== configuration.environment ||
                state.providerAccountReference !== configuration.providerAccountReference
              )
                continue;
              if (inDay(state.capturedAt)) {
                capturedCount += 1;
                captured += BigInt(state.amountMinor);
              }
              // WP-2423 (2026-10-17): the refund counts in the business day of the Provider's
              // refund creation time, as on the Provider statement and in day-end settlement
              // (not when its result was observed). Refunds recorded before that time was kept
              // fall back to their observation time.
              if (
                state.outcome !== null &&
                inDay(state.outcome.providerCreatedAt ?? state.outcome.providerObservedAt)
              ) {
                refundedCount += 1;
                refunded += BigInt(state.amountMinor);
              }
            }
            afterExceptionReference = page.nextAfterExceptionReference;
          } while (afterExceptionReference !== null);
          return {
            captured: {
              count: capturedCount,
              amountMinor: captured.toString(),
              currencyCode: "CAD" as const,
            },
            refunded: {
              count: refundedCount,
              amountMinor: refunded.toString(),
              currencyCode: "CAD" as const,
            },
          };
        }),
      // Batch 66 (v15 b65 live, TM2 Nov 25): what Reports lists apart that this day counts in its
      // taken and refunded, by Reports' own rule, so the page names it only when there is some.
      // The Orders are read only for payments given back in full the day they were taken.
      reportsLeftOut: (tx, scope, window) =>
        optional(async () => {
          const configuration = await options.resolveConfiguration(tx, scope);
          const storeScope = {
            tenantReference: scope.tenantReference,
            brandReference: scope.brandReference,
            storeReference: scope.storeReference,
          };
          const ledger = await createPostgresStoreSalesPaymentLedger({
            scope: { ...storeScope, ...configuration },
            authorize: async (t) => guard(scope)(t),
          })(tx, {
            startsAt: window.startsAt,
            endsAt: window.endsAt,
            observedAt: persistence.now(),
          });
          const sources = {
            days: [window],
            payments: ledger.payments,
            refundedPayments: ledger.refundedPayments,
            refunds: ledger.refunds,
          };
          const candidates = storeSalesCancelledInFullCandidates(sources);
          if (candidates.length === 0) return [];
          if (!(await guard(scope)(tx))) return unavailable();
          const orders = await createPostgresStoreSalesOrderSource({
            brandReference: scope.brandReference,
            storeReference: scope.storeReference,
            locale: "en-CA",
            authorize: async (t) => guard(scope)(t),
          })(tx, candidates);
          return storeSalesLeftOutByChannel({ ...sources, orders }).map((entry) => ({
            channel: entry.channel,
            orderCount: entry.orderCount,
            amountMinor: entry.amountMinor.toString(),
            cashRoundingMinor: entry.cashRoundingMinor.toString(),
            currencyCode: "CAD" as const,
          }));
        }),
      reconciliation: (tx, scope, window) =>
        optional(async () => {
          const settlementRunReference =
            window.status === "Closed" ? await options.settlementRunReference(scope, window) : null;
          const recheckRunReferences =
            settlementRunReference !== null && options.settlementRecheckRunReferences
              ? await options.settlementRecheckRunReferences(scope, window)
              : [];
          const day = await createPostgresPaymentReconciliationDaySource({
            scope: { brandReference: scope.brandReference, storeReference: scope.storeReference },
            authorize: async (t) => guard(scope)(t),
          })(tx, {
            startsAt: window.startsAt,
            endsAt: window.endsAt,
            settlementRunReference,
            recheckRunReferences,
          });
          return {
            settlement: day.settlement,
            operational: day.operational,
            differences: day.differences,
            differenceCount: day.differenceCount,
          };
        }),
    });
    // A Store's records are shared with live ordering and payment work; a read that waited too
    // long for one of them is rerun a few times before staff are told to try again shortly.
    const delays = options.retryDelaysMs ?? [250, 1000, 2500];
    for (let attempt = 0; ; attempt++) {
      try {
        return await read(input);
      } catch (error) {
        if (!conflicted(error)) throw error;
        const delay = delays[attempt];
        if (delay === undefined) {
          const busy = new Error(merchantSettlementBusy);
          Object.assign(busy, { code: merchantSettlementBusy });
          throw busy;
        }
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  };
}
