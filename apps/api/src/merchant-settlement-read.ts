import type { ConsumerTransaction } from "@bop/eventing";
import type { PaymentReconciliationDay } from "@rms/payment";

export interface MerchantSettlementScope {
  readonly tenantReference: string;
  readonly brandReference: string;
  readonly storeReference: string;
  readonly sessionReference: string;
}
/** One Store business day as a UTC window; "Open" means the day has not ended yet. */
export interface MerchantSettlementWindow {
  readonly businessDate: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly timeZone: string;
  readonly status: "Closed" | "Open";
}
export interface MerchantSettlementAmount {
  readonly count: number;
  readonly amountMinor: string;
  readonly currencyCode: "CAD";
}
/** WP-2423 v25: managers record these on their own, so the Owner reads who recorded how much. */
export interface MerchantSettlementWriteOffs extends MerchantSettlementAmount {
  readonly recordedBy: readonly {
    /** Null when the person is no longer in the Store's directory. */
    readonly name: string | null;
    readonly count: number;
    readonly amountMinor: string;
  }[];
}
/**
 * WP-2423 item 8 ① segment 2: the day-end line of comps and discounts managers decided — every
 * record's amount (with the tax it took off), counted by portion as Reports' compCount counts them
 * (b64, v15 b62 live): two bowls of one line comped at once are 2, and a line comped 1 of 2 bowls,
 * then the other, is 2 as well; never more than the line has. A member's points are not a
 * manager's comp.
 */
export function managerCompsTakenOff(
  decided: readonly {
    readonly orderItemReference: string;
    readonly totalMinor: bigint;
    readonly reasonCode: string;
    /** The portions this decision comped (null: the whole line). */
    readonly compedQuantity: number | null;
    readonly lineQuantity: number;
  }[],
): MerchantSettlementAmount {
  const comps = decided.filter((record) => record.reasonCode !== "POINTS_REDEMPTION");
  const portions = new Map<string, { comped: number; line: number }>();
  for (const record of comps) {
    const line = portions.get(record.orderItemReference) ?? { comped: 0, line: 0 };
    line.comped += record.compedQuantity ?? record.lineQuantity;
    line.line = Math.max(line.line, record.lineQuantity);
    portions.set(record.orderItemReference, line);
  }
  return {
    count: [...portions.values()].reduce((sum, line) => sum + Math.min(line.comped, line.line), 0),
    amountMinor: comps.reduce((sum, record) => sum + record.totalMinor, 0n).toString(),
    currencyCode: "CAD",
  };
}
/** The day's reconciliation facts without the window the view already carries. */
export type MerchantSettlementReconciliation = Pick<
  PaymentReconciliationDay,
  "settlement" | "operational" | "differences" | "differenceCount"
>;
/**
 * WP-2423 Q7 (DEC-COUNTER-PAYMENT-RECORD decision 3): payments and refunds on the Store's own card
 * machine in the day, apart from online (Provider) takings, to match the machine's batch total.
 */
export interface MerchantSettlementCardMachine {
  readonly taken: MerchantSettlementAmount;
  /** The tips within the takings. */
  readonly tipMinor: string;
  /** Payments entered afterwards from paper orders taken during an outage. */
  readonly recordedAfterOutageCount: number;
  readonly refunded: MerchantSettlementAmount;
  /**
   * WP-2423 M163: charged back on the machine after a refund made by mistake; the machine's batch
   * total is taken less refunded plus this.
   */
  readonly takenBack: MerchantSettlementAmount;
  /**
   * WP-2423 batch 70 (DEC-PAPER-SLIP-AMOUNT): paper orders whose slip took another amount than the
   * order (signed, slip less order); the machine's batch total is taken less refunded plus taken
   * back plus this.
   */
  readonly paperSlipDifference: MerchantSettlementAmount;
}
/**
 * DEC-DINE-IN-PAY-LATER (cash): what the Store took in cash for tables in the day (rounding to 5
 * cents included), cash given back, the net it should have from us, and the rounding. The till
 * also holds cash from the Store's own register, so this is what our side expects, not a count.
 */
export interface MerchantSettlementCash {
  readonly received: MerchantSettlementAmount;
  readonly tipMinor: string;
  readonly roundingMinor: string;
  readonly refunded: MerchantSettlementAmount;
  /** WP-2423 M163: cash taken back after a refund made by mistake (in the drawer). */
  readonly takenBack: MerchantSettlementAmount;
  /** WP-2423 batch 70: paper cash slips that took another amount than the order (signed). */
  readonly paperSlipDifference: MerchantSettlementAmount;
  /**
   * Received less refunded plus taken back plus paper slip differences: what the drawer should
   * hold from tables and the counter.
   */
  readonly netMinor: string;
  /** Cash payments entered afterwards from paper during an outage. */
  readonly recordedAfterOutageCount: number;
}
export interface MerchantSettlementView {
  readonly screenId: "PAY-RECONCILIATION";
  readonly storeLabel: string;
  readonly businessDate: string;
  readonly window: Omit<MerchantSettlementWindow, "businessDate">;
  /** Null when the owner source could not answer; the page says so instead of showing zero. */
  readonly captured: MerchantSettlementAmount | null;
  readonly refunded: MerchantSettlementAmount | null;
  /** WP-2423 Q19: refunds an Owner approved for themself (sole operator) in the day, for review.
   * Null when the source could not answer or is not composed. */
  readonly selfApprovedRefunds: MerchantSettlementAmount | null;
  /** WP-2423 Q19: when a closed day is shown, the current (open) business day's self-approved
   * refunds so far, so the owner sees them without picking today. Null when not read. */
  readonly currentDaySelfApprovedRefunds:
    (MerchantSettlementAmount & { readonly businessDate: string }) | null;
  readonly reconciliation: MerchantSettlementReconciliation | null;
  /** Null when the source could not answer or is not composed. */
  readonly cardMachine: MerchantSettlementCardMachine | null;
  /** DEC-DINE-IN-PAY-LATER: tables paid in cash; null when not read. */
  readonly cash: MerchantSettlementCash | null;
  /**
   * DEC-DINE-IN-PAY-LATER (decision 4): tables a manager wrote off when the guests left without
   * paying — never collected, kept in the day's summary. Null when not read.
   */
  readonly unpaidWriteOffs: MerchantSettlementWriteOffs | null;
  /**
   * WP-2423 item 8 ① segment 2: comps and discounts managers decided in the day (by dish), off
   * the tables' bills before they paid — not money taken or given back, listed on their own line.
   * Null when not read.
   */
  readonly comps: MerchantSettlementAmount | null;
  /**
   * WP-2423 M163 (DEC-OWNER-DEFAULTS-2026-11-06 item 5): money taken back in the day after refunds
   * made by mistake, with who recorded how much and by how it came back. The refunds above stay
   * as they were; each method's part is counted in the cash and card-machine nets. Null when not
   * read.
   */
  readonly moneyTakenBack:
    | (MerchantSettlementWriteOffs & {
        readonly byMethod: {
          readonly cash: MerchantSettlementAmount;
          readonly cardMachine: MerchantSettlementAmount;
        };
      })
    | null;
  /**
   * WP-2423: charges the payment provider took in the day that match no Order, and refunds of such
   * charges in the day. The settlement statement counts both on the store's side; the Captured and
   * Refunded totals above (the store's own orders) do not. Null when not read.
   */
  readonly unmatchedProviderCharges: MerchantSettlementUnmatchedCharges | null;
  /**
   * Batch 66 (v15 b65 live, TM2 Nov 25): orders taken and given back the same day, by payment
   * method, that this day's taken and refunded count and Reports lists apart (the same rule as
   * Reports). Empty when Reports leaves nothing out; null when not read.
   */
  readonly reportsLeftOut: readonly MerchantSettlementReportsLeftOut[] | null;
  /**
   * WP-2423 (settlement-coverage): a closed day whose day-end check with the payment provider has
   * no run yet, decided here on server time. Null on an open day, a day already checked, or when
   * the reconciliation records could not be read.
   */
  readonly dayEndCheck: MerchantSettlementDayEndCheck | null;
  readonly projectedAt: string;
}
/**
 * WP-2423 (settlement-coverage): the same 6 h grace the operations monitor waits before it raises
 * settlement.not_run (tooling SETTLEMENT_MISSING_GRACE_MS; a test keeps them equal).
 */
export const merchantSettlementNotRunAfterMs = 6 * 60 * 60_000;
export interface MerchantSettlementDayEndCheck {
  /**
   * Waiting: the day closed less than 6 h ago (the run normally lands within minutes). NotRun: a
   * covered day whose check is overdue. NotCovered: the day closed before this Store's day-end
   * checks started (a real Pilot Store's issued record), so it is never compared.
   */
  readonly state: "Waiting" | "NotRun" | "NotCovered";
  readonly closedForMs: number;
  /**
   * NotRun only: the monitor has raised the alert for it and BOP's support channels are set up to
   * receive it. Never claimed from the clock alone.
   */
  readonly supportAlerted: boolean;
}
export interface MerchantSettlementReportsLeftOut {
  readonly channel: "Online" | "CardMachine" | "Cash";
  readonly orderCount: number;
  readonly amountMinor: string;
  /**
   * Batch 77: the cash rounding inside amountMinor, signed ("0" off cash). Their give-back handed
   * it back, so it is not in Net cash.
   */
  readonly cashRoundingMinor: string;
  readonly currencyCode: "CAD";
}
export interface MerchantSettlementUnmatchedCharges {
  readonly captured: MerchantSettlementAmount;
  readonly refunded: MerchantSettlementAmount;
}
const businessDatePattern = /^\d{4}-\d{2}-\d{2}$/u;
/**
 * WP-2423 (catalog v17, Owner "单独加权限（推荐）"): the day-end settlement read's own permission,
 * apart from handling payment and order exceptions.
 */
export const merchantSettlementReadPermission = "payment.settlement.read" as const;
/** WP-2423: the asked business day is before the Store's settlement records begin. */
export const merchantSettlementNotCovered = "MERCHANT_SETTLEMENT_NOT_COVERED" as const;
export class MerchantSettlementNotCoveredError extends Error {
  readonly code = merchantSettlementNotCovered;
  constructor(readonly firstBusinessDate: string) {
    super(merchantSettlementNotCovered);
    this.name = "MerchantSettlementNotCoveredError";
  }
}
const sameScope = (a: MerchantSettlementScope, b: MerchantSettlementScope) =>
  a.tenantReference === b.tenantReference &&
  a.brandReference === b.brandReference &&
  a.storeReference === b.storeReference &&
  a.sessionReference === b.sessionReference;

/**
 * WP-2423 P1 (PAY-RECONCILIATION): the day-end view for one Store business day — what was captured
 * and refunded in the day, and whether the daily settlement reconciliation matched the Provider.
 * Each owner source answers in the caller's transaction; scope is re-resolved before the reply.
 */
export function createMerchantSettlementRead(options: {
  readonly transactions: { run<T>(work: (tx: ConsumerTransaction) => Promise<T>): Promise<T> };
  authorize(
    tx: ConsumerTransaction,
    input: {
      readonly sessionCookie: unknown;
      readonly permission: typeof merchantSettlementReadPermission;
    },
  ): Promise<MerchantSettlementScope | null>;
  storeLabel(tx: ConsumerTransaction, scope: MerchantSettlementScope): Promise<string>;
  window(
    tx: ConsumerTransaction,
    scope: MerchantSettlementScope,
    businessDate: string | null,
  ): Promise<MerchantSettlementWindow>;
  captured(
    tx: ConsumerTransaction,
    scope: MerchantSettlementScope,
    window: MerchantSettlementWindow,
  ): Promise<MerchantSettlementAmount | null>;
  refunded(
    tx: ConsumerTransaction,
    scope: MerchantSettlementScope,
    window: MerchantSettlementWindow,
  ): Promise<MerchantSettlementAmount | null>;
  reconciliation(
    tx: ConsumerTransaction,
    scope: MerchantSettlementScope,
    window: MerchantSettlementWindow,
  ): Promise<MerchantSettlementReconciliation | null>;
  selfApprovedRefunds?(
    tx: ConsumerTransaction,
    scope: MerchantSettlementScope,
    window: MerchantSettlementWindow,
  ): Promise<MerchantSettlementAmount | null>;
  currentDaySelfApprovedRefunds?(
    tx: ConsumerTransaction,
    scope: MerchantSettlementScope,
  ): Promise<(MerchantSettlementAmount & { readonly businessDate: string }) | null>;
  cardMachine?(
    tx: ConsumerTransaction,
    scope: MerchantSettlementScope,
    window: MerchantSettlementWindow,
  ): Promise<MerchantSettlementCardMachine | null>;
  cash?(
    tx: ConsumerTransaction,
    scope: MerchantSettlementScope,
    window: MerchantSettlementWindow,
  ): Promise<MerchantSettlementCash | null>;
  unpaidWriteOffs?(
    tx: ConsumerTransaction,
    scope: MerchantSettlementScope,
    window: MerchantSettlementWindow,
  ): Promise<MerchantSettlementWriteOffs | null>;
  comps?(
    tx: ConsumerTransaction,
    scope: MerchantSettlementScope,
    window: MerchantSettlementWindow,
  ): Promise<MerchantSettlementAmount | null>;
  moneyTakenBack?(
    tx: ConsumerTransaction,
    scope: MerchantSettlementScope,
    window: MerchantSettlementWindow,
  ): Promise<MerchantSettlementView["moneyTakenBack"]>;
  unmatchedProviderCharges?(
    tx: ConsumerTransaction,
    scope: MerchantSettlementScope,
    window: MerchantSettlementWindow,
  ): Promise<MerchantSettlementUnmatchedCharges | null>;
  reportsLeftOut?(
    tx: ConsumerTransaction,
    scope: MerchantSettlementScope,
    window: MerchantSettlementWindow,
  ): Promise<readonly MerchantSettlementReportsLeftOut[] | null>;
  /**
   * WP-2423: the first business day the Store's settlement records cover (when it started using
   * the system); null when not known. An earlier day has no records to show, which is an answer,
   * not a refusal.
   */
  firstBusinessDate?(
    tx: ConsumerTransaction,
    scope: MerchantSettlementScope,
  ): Promise<string | null>;
  /**
   * WP-2423 (settlement-coverage): whether BOP's support channels carry the "day-end check has not
   * run" alert for this Store now. Not composed (or failing): the page never says BOP was told.
   */
  dayEndCheckAlerted?(): Promise<boolean>;
  /**
   * WP-2423 (settlement-coverage): the instant this Store's day-end checks start from (a real
   * Pilot Store's issued record); null when they cover every day from the Store's first business
   * day. Failing: no day-end check line is shown, neither "not run" nor "not covered".
   */
  dayEndCheckCoveredFrom?(scope: MerchantSettlementScope): Promise<string | null>;
  now(): string;
}) {
  return async (input: {
    readonly sessionCookie: unknown;
    readonly businessDate: string | null;
  }): Promise<MerchantSettlementView> =>
    options.transactions.run(async (tx) => {
      const unavailable = (): never => {
        throw Error("MERCHANT_SETTLEMENT_UNAVAILABLE");
      };
      if (input.businessDate !== null && !businessDatePattern.test(input.businessDate))
        return unavailable();
      const permission = merchantSettlementReadPermission;
      const scope = await options.authorize(tx, { sessionCookie: input.sessionCookie, permission });
      if (!scope) throw new Error("MERCHANT_SETTLEMENT_DENIED");
      const storeLabel = await options.storeLabel(tx, scope);
      if (typeof storeLabel !== "string" || !/^[^\p{Cc}\p{Cf}]{1,100}$/u.test(storeLabel))
        return unavailable();
      const notCovered = async (first: string): Promise<never> => {
        const again = await options.authorize(tx, {
          sessionCookie: input.sessionCookie,
          permission,
        });
        if (!again || !sameScope(again, scope)) return unavailable();
        throw new MerchantSettlementNotCoveredError(first);
      };
      if (input.businessDate !== null && options.firstBusinessDate !== undefined) {
        const first = await options.firstBusinessDate(tx, scope);
        if (first !== null && !businessDatePattern.test(first)) return unavailable();
        if (first !== null && input.businessDate < first) return notCovered(first);
      }
      let window: MerchantSettlementWindow;
      try {
        window = await options.window(tx, scope, input.businessDate);
      } catch (error) {
        // WP-2423 M160: the business-day owner's "before the Store's records begin" is the same
        // answer (for instance the last closed day of a Store that opened today).
        const before = error as { code?: unknown; firstBusinessDate?: unknown } | null;
        if (
          before?.code === "MERCHANT_BUSINESS_DAY_BEFORE_RECORDS" &&
          typeof before.firstBusinessDate === "string" &&
          businessDatePattern.test(before.firstBusinessDate)
        )
          return notCovered(before.firstBusinessDate);
        throw error;
      }
      if (
        !businessDatePattern.test(window.businessDate) ||
        (input.businessDate !== null && window.businessDate !== input.businessDate) ||
        window.startsAt >= window.endsAt ||
        (window.status !== "Closed" && window.status !== "Open")
      )
        return unavailable();
      // One transaction, one read at a time: the owner sources check their authorization as they
      // go and their re-entrancy guards refuse interleaved authorization on a shared connection.
      const captured = await options.captured(tx, scope, window);
      const refunded = await options.refunded(tx, scope, window);
      const reconciliation = await options.reconciliation(tx, scope, window);
      const selfApprovedRefunds =
        options.selfApprovedRefunds === undefined
          ? null
          : await options.selfApprovedRefunds(tx, scope, window);
      const currentDaySelfApprovedRefunds =
        window.status === "Closed" && options.currentDaySelfApprovedRefunds !== undefined
          ? await options.currentDaySelfApprovedRefunds(tx, scope)
          : null;
      const cardMachine =
        options.cardMachine === undefined ? null : await options.cardMachine(tx, scope, window);
      const cash = options.cash === undefined ? null : await options.cash(tx, scope, window);
      const unpaidWriteOffs =
        options.unpaidWriteOffs === undefined
          ? null
          : await options.unpaidWriteOffs(tx, scope, window);
      const comps = options.comps === undefined ? null : await options.comps(tx, scope, window);
      const moneyTakenBack =
        options.moneyTakenBack === undefined
          ? null
          : await options.moneyTakenBack(tx, scope, window);
      const unmatchedProviderCharges =
        options.unmatchedProviderCharges === undefined
          ? null
          : await options.unmatchedProviderCharges(tx, scope, window);
      // Only an order given back in full the day it was taken is left out of Reports: a day with
      // no refund at all has none, and is not read again for them.
      const refundCount =
        refunded === null || cardMachine === null || cash === null
          ? null
          : refunded.count + cardMachine.refunded.count + cash.refunded.count;
      const reportsLeftOut =
        options.reportsLeftOut === undefined
          ? null
          : refundCount === 0
            ? []
            : await options.reportsLeftOut(tx, scope, window);
      const projectedAt = options.now();
      let dayEndCheck: MerchantSettlementDayEndCheck | null = null;
      if (window.status === "Closed" && reconciliation !== null && !reconciliation.settlement) {
        const closedForMs = Math.max(0, Date.parse(projectedAt) - Date.parse(window.endsAt));
        if (!Number.isSafeInteger(closedForMs)) return unavailable();
        const coveredFrom =
          options.dayEndCheckCoveredFrom === undefined
            ? { at: null }
            : await options.dayEndCheckCoveredFrom(scope).then(
                (value) =>
                  value === null ||
                  (typeof value === "string" && Number.isFinite(Date.parse(value)))
                    ? { at: value }
                    : null,
                () => null,
              );
        if (coveredFrom !== null) {
          const covered =
            coveredFrom.at === null || Date.parse(window.startsAt) >= Date.parse(coveredFrom.at);
          const state = !covered
            ? "NotCovered"
            : closedForMs > merchantSettlementNotRunAfterMs
              ? "NotRun"
              : "Waiting";
          let supportAlerted = false;
          if (state === "NotRun" && options.dayEndCheckAlerted !== undefined)
            supportAlerted = await options.dayEndCheckAlerted().then(
              (alerted) => alerted === true,
              () => false,
            );
          dayEndCheck = Object.freeze({ state, closedForMs, supportAlerted });
        }
      }
      const again = await options.authorize(tx, { sessionCookie: input.sessionCookie, permission });
      if (!again || !sameScope(again, scope)) return unavailable();
      return Object.freeze({
        screenId: "PAY-RECONCILIATION",
        storeLabel,
        businessDate: window.businessDate,
        window: Object.freeze({
          startsAt: window.startsAt,
          endsAt: window.endsAt,
          timeZone: window.timeZone,
          status: window.status,
        }),
        captured,
        refunded,
        selfApprovedRefunds,
        currentDaySelfApprovedRefunds,
        reconciliation:
          reconciliation === null
            ? null
            : Object.freeze({
                settlement: reconciliation.settlement,
                operational: reconciliation.operational,
                differences: reconciliation.differences,
                differenceCount: reconciliation.differenceCount,
              }),
        cardMachine,
        cash,
        unpaidWriteOffs,
        comps,
        moneyTakenBack,
        unmatchedProviderCharges,
        reportsLeftOut:
          reportsLeftOut === null
            ? null
            : Object.freeze(reportsLeftOut.map((entry) => Object.freeze({ ...entry }))),
        dayEndCheck,
        projectedAt,
      });
    });
}
