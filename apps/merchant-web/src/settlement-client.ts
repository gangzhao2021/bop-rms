import { createContractParsers } from "./contract-parsers.js";
import { createStoreReportsClient } from "./store-reports-client.js";

/** WP-2423 P1 (PAY-RECONCILIATION): the day-end settlement view and its strict reader. */
export class SettlementClientError extends Error {
  constructor(
    readonly code: "PermissionDenied" | "Busy" | "Unavailable" | "NotCovered",
    /** WP-2423: with NotCovered, the first business day the Store's records cover. */
    readonly firstBusinessDate: string | null = null,
  ) {
    super(code);
    this.name = "SettlementClientError";
  }
}
const fail = (): never => {
  throw new SettlementClientError("Unavailable");
};
const { instant, reference, text, minor, count, exact } = createContractParsers(fail);

export interface SettlementAmount {
  readonly count: number;
  readonly amountMinor: string;
  readonly currencyCode: string;
}
/** WP-2423 v25: managers record these on their own, so the Owner reads who recorded how much. */
export interface SettlementWriteOffs extends SettlementAmount {
  readonly recordedBy: readonly {
    readonly name: string | null;
    readonly count: number;
    readonly amountMinor: string;
  }[];
}
export type SettlementOutcome = "Matched" | "Healed" | "Unresolved" | "Unavailable" | "Difference";
const settlementOutcomes: readonly SettlementOutcome[] = [
  "Matched",
  "Healed",
  "Unresolved",
  "Unavailable",
  "Difference",
];
const unmatchedOutcomes: readonly SettlementOutcome[] = ["Difference", "Unresolved", "Unavailable"];
export interface SettlementRun {
  readonly runReference: string;
  readonly mode: "Operational" | "DailySettlement";
  readonly scheduledAt: string;
  readonly cutoffAt: string;
  readonly completedAt: string;
  readonly counts: Readonly<Record<SettlementOutcome, number>>;
}
export interface SettlementCheck {
  readonly checkReference: string;
  readonly runReference: string;
  readonly checkedAt: string;
  readonly outcome: SettlementOutcome;
  readonly differenceReason: string | null;
  readonly settlementReference: string | null;
  readonly internalStatus: string | null;
  readonly providerStatus: string | null;
  readonly currencyCode: string;
  readonly internalCapturedMinor: string;
  readonly providerCapturedMinor: string | null;
  readonly internalRefundedMinor: string;
  readonly providerRefundedMinor: string | null;
  readonly exceptionReference: string | null;
}
/** The day's reconciliation: its settlement run, the per-payment checks and what did not match. */
export interface SettlementReconciliation {
  readonly settlement: {
    readonly run: SettlementRun;
    readonly checks: readonly SettlementCheck[];
    /** WP-2423: the day's latest later check (its current result), when it was checked again. */
    readonly recheck: {
      readonly run: SettlementRun;
      readonly check: SettlementCheck;
      readonly count: number;
    } | null;
    /**
     * WP-2423: other settlement checks of the same day outside its schedule (history only; the
     * day's result is its scheduled check and that check's re-checks). Oldest first.
     */
    readonly additionalChecks: readonly SettlementCheck[];
  } | null;
  readonly operational: {
    readonly runCount: number;
    readonly latestRun: SettlementRun | null;
    readonly paymentCount: number;
    readonly outcomes: Readonly<Record<SettlementOutcome, number>>;
  };
  readonly differences: readonly SettlementCheck[];
  readonly differenceCount: number;
}
export interface SettlementView {
  readonly storeLabel: string;
  readonly businessDate: string;
  readonly window: {
    readonly startsAt: string;
    readonly endsAt: string;
    readonly timeZone: string;
    readonly status: "Closed" | "Open";
  };
  readonly captured: SettlementAmount | null;
  readonly refunded: SettlementAmount | null;
  /** WP-2423 Q19: refunds the Owner approved for themself (sole operator) in the day. */
  readonly selfApprovedRefunds: SettlementAmount | null;
  /** WP-2423 Q19: the current business day's self-approved refunds so far (beside a closed day). */
  readonly currentDaySelfApprovedRefunds:
    (SettlementAmount & { readonly businessDate: string }) | null;
  readonly reconciliation: SettlementReconciliation | null;
  /** WP-2423 Q7: the Store's own card machine, apart from online payments; null when unreadable,
   * undefined when the server does not report it. */
  readonly cardMachine?: SettlementCardMachine | null;
  /** DEC-DINE-IN-PAY-LATER: tables paid in cash; null when unreadable, undefined from older servers. */
  readonly cash?: SettlementCash | null;
  /**
   * DEC-DINE-IN-PAY-LATER (decision 4): bills written off when the guests left without paying —
   * never collected; null when unreadable, undefined from older servers.
   */
  readonly unpaidWriteOffs?: SettlementWriteOffs | null;
  /**
   * WP-2423 item 8 ① segment 2: comps and discounts managers decided in the day (by dish); null
   * when unreadable, undefined from older servers.
   */
  readonly comps?: SettlementAmount | null;
  /**
   * WP-2423 M163: money taken back in the day after refunds made by mistake, by who, and by how
   * it came back when the server says (each part is in the cash and card-machine nets).
   */
  readonly moneyTakenBack?: SettlementMoneyTakenBack | null;
  /** WP-2423: Provider charges matching no order, and their refunds, in the day; null when not
   * read, undefined when the server does not report them. */
  readonly unmatchedProviderCharges?: {
    readonly captured: SettlementAmount;
    readonly refunded: SettlementAmount;
  } | null;
  /**
   * Batch 66 (v15 b65 live): orders taken and given back the same day, by payment method, that
   * this day counts and Reports lists apart; empty when there are none, null when not read,
   * undefined from older servers.
   */
  readonly reportsLeftOut?: readonly SettlementReportsLeftOut[] | null;
  /**
   * WP-2423 (settlement-coverage): a closed day not yet compared with the payment provider, decided
   * by the server (its clock, its 6 h grace, and whether BOP's channels were sent the alert). Null
   * when it does not apply; undefined from older servers.
   */
  readonly dayEndCheck?: SettlementDayEndCheck | null;
  readonly projectedAt: string;
}
export interface SettlementDayEndCheck {
  /** NotCovered: the day closed before this Store's day-end checks started; never compared. */
  readonly state: "Waiting" | "NotRun" | "NotCovered";
  readonly closedForMs: number;
  readonly supportAlerted: boolean;
}
export interface SettlementMoneyTakenBack extends SettlementWriteOffs {
  /** Undefined from a server that does not split it. */
  readonly byMethod?: { readonly cash: SettlementAmount; readonly cardMachine: SettlementAmount };
}
export interface SettlementCash {
  readonly received: SettlementAmount;
  readonly tipMinor: string;
  /** Cash rounding to 5 cents (may be negative). */
  readonly roundingMinor: string;
  readonly refunded: SettlementAmount;
  /** WP-2423 M163: cash taken back after a refund made by mistake; undefined from older servers. */
  readonly takenBack?: SettlementAmount;
  /**
   * WP-2423 batch 70 (DEC-PAPER-SLIP-AMOUNT): paper cash slips that took another amount than their
   * order; the amount is signed (slip less order). Undefined from older servers.
   */
  readonly paperSlipDifference?: SettlementAmount;
  /** Received less refunded (plus taken back and paper slip differences, when reported). */
  readonly netMinor: string;
  readonly recordedAfterOutageCount: number;
}
const signedMinor = (value: unknown) =>
  typeof value === "string" && /^-?(?:0|[1-9][0-9]{0,18})$/u.test(value) ? value : fail();
export interface SettlementCardMachine {
  readonly taken: SettlementAmount;
  readonly tipMinor: string;
  readonly recordedAfterOutageCount: number;
  readonly refunded: SettlementAmount;
  /** WP-2423 M163: charged back on the machine after a refund made by mistake (older: absent). */
  readonly takenBack?: SettlementAmount;
  /** WP-2423 batch 70: paper slips that took another amount (signed, slip less order). */
  readonly paperSlipDifference?: SettlementAmount;
}

const amount = (value: unknown): SettlementAmount | null => {
  if (value === null) return null;
  const raw = exact(value, ["count", "amountMinor", "currencyCode"]);
  if (raw.currencyCode !== "CAD") return fail();
  return Object.freeze({
    count: count(raw.count),
    amountMinor: minor(raw.amountMinor),
    currencyCode: "CAD",
  });
};
const writeOffs = (value: unknown): SettlementWriteOffs | null => {
  if (value === null) return null;
  const raw = exact(value, ["count", "amountMinor", "currencyCode", "recordedBy"]);
  if (raw.currencyCode !== "CAD" || !Array.isArray(raw.recordedBy)) return fail();
  return Object.freeze({
    count: count(raw.count),
    amountMinor: minor(raw.amountMinor),
    currencyCode: "CAD",
    recordedBy: Object.freeze(
      raw.recordedBy.map((entry: unknown) => {
        const person = exact(entry, ["name", "count", "amountMinor"]);
        return Object.freeze({
          name: optionalText(person.name, 200),
          count: count(person.count),
          amountMinor: minor(person.amountMinor),
        });
      }),
    ),
  });
};
/** WP-2423 M163: the day's money taken back, split by how it came back when the server says. */
const moneyTakenBack = (value: unknown): SettlementMoneyTakenBack | null => {
  if (value === null) return null;
  const split = typeof value === "object" && Object.hasOwn(value as object, "byMethod");
  const { byMethod, ...rest } = value as Record<string, unknown>;
  const base = writeOffs(split ? rest : value) ?? fail();
  if (!split) return base;
  const methods = exact(byMethod, ["cash", "cardMachine"]);
  const cash = amount(methods.cash),
    cardMachine = amount(methods.cardMachine);
  if (
    cash === null ||
    cardMachine === null ||
    BigInt(cash.amountMinor) + BigInt(cardMachine.amountMinor) !== BigInt(base.amountMinor) ||
    cash.count + cardMachine.count !== base.count
  )
    return fail();
  return Object.freeze({ ...base, byMethod: Object.freeze({ cash, cardMachine }) });
};
/** An optional section amount (WP-2423 M163 takenBack): absent from older servers. */
const withTakenBack = (c: Record<string, unknown>) => {
  if (!Object.hasOwn(c, "takenBack")) return {};
  const parsed = amount(c.takenBack);
  return parsed === null ? fail() : { takenBack: parsed };
};
/** WP-2423 batch 70: paper slip differences, a signed amount; absent from older servers. */
const withSlipDifference = (c: Record<string, unknown>) => {
  if (!Object.hasOwn(c, "paperSlipDifference")) return {};
  const raw = exact(c.paperSlipDifference, ["count", "amountMinor", "currencyCode"]);
  if (raw.currencyCode !== "CAD") return fail();
  return {
    paperSlipDifference: Object.freeze({
      count: count(raw.count),
      amountMinor: signedMinor(raw.amountMinor),
      currencyCode: "CAD" as const,
    }),
  };
};
const optionalText = (value: unknown, max: number) => (value === null ? null : text(value, max));
const optionalMinor = (value: unknown) => (value === null ? null : minor(value));

export interface SettlementReportsLeftOut {
  readonly channel: "Online" | "CardMachine" | "Cash";
  readonly orderCount: number;
  readonly amountMinor: string;
  /**
   * Batch 77: the cash rounding inside amountMinor, signed; its give-back handed it back. Undefined
   * from older servers.
   */
  readonly cashRoundingMinor?: string;
  readonly currencyCode: "CAD";
}

export function parseSettlementView(value: unknown): SettlementView {
  const raw = exact(value, [
    "screenId",
    "storeLabel",
    "businessDate",
    "window",
    "captured",
    "refunded",
    "selfApprovedRefunds",
    ...(value !== null &&
    typeof value === "object" &&
    Object.hasOwn(value, "currentDaySelfApprovedRefunds")
      ? ["currentDaySelfApprovedRefunds"]
      : []),
    "reconciliation",
    ...(value !== null && typeof value === "object" && Object.hasOwn(value, "cardMachine")
      ? ["cardMachine"]
      : []),
    ...(value !== null && typeof value === "object" && Object.hasOwn(value, "cash")
      ? ["cash"]
      : []),
    ...(value !== null && typeof value === "object" && Object.hasOwn(value, "unpaidWriteOffs")
      ? ["unpaidWriteOffs"]
      : []),
    ...(value !== null && typeof value === "object" && Object.hasOwn(value, "comps")
      ? ["comps"]
      : []),
    ...(value !== null && typeof value === "object" && Object.hasOwn(value, "moneyTakenBack")
      ? ["moneyTakenBack"]
      : []),
    ...(value !== null &&
    typeof value === "object" &&
    Object.hasOwn(value, "unmatchedProviderCharges")
      ? ["unmatchedProviderCharges"]
      : []),
    ...(value !== null && typeof value === "object" && Object.hasOwn(value, "reportsLeftOut")
      ? ["reportsLeftOut"]
      : []),
    ...(value !== null && typeof value === "object" && Object.hasOwn(value, "dayEndCheck")
      ? ["dayEndCheck"]
      : []),
    "projectedAt",
  ]);
  if (raw.screenId !== "PAY-RECONCILIATION") return fail();
  const window = exact(raw.window, ["startsAt", "endsAt", "timeZone", "status"]);
  if (window.status !== "Closed" && window.status !== "Open") return fail();
  const businessDate = text(raw.businessDate, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(businessDate)) return fail();
  const outcome = (value: unknown): SettlementOutcome =>
    typeof value === "string" && (settlementOutcomes as readonly string[]).includes(value)
      ? (value as SettlementOutcome)
      : fail();
  const counts = (value: unknown): Readonly<Record<SettlementOutcome, number>> => {
    const c = exact(value, settlementOutcomes);
    return Object.freeze({
      Matched: count(c.Matched),
      Healed: count(c.Healed),
      Unresolved: count(c.Unresolved),
      Unavailable: count(c.Unavailable),
      Difference: count(c.Difference),
    });
  };
  const run = (item: unknown): SettlementRun => {
    const r = exact(item, [
      "runReference",
      "mode",
      "scheduledAt",
      "cutoffAt",
      "completedAt",
      "counts",
    ]);
    if (r.mode !== "Operational" && r.mode !== "DailySettlement") return fail();
    return Object.freeze({
      runReference: reference(r.runReference),
      mode: r.mode,
      scheduledAt: instant(r.scheduledAt),
      cutoffAt: instant(r.cutoffAt),
      completedAt: instant(r.completedAt),
      counts: counts(r.counts),
    });
  };
  const check = (item: unknown, runReference?: string): SettlementCheck => {
    const d = exact(item, [
      "checkReference",
      "runReference",
      "checkedAt",
      "outcome",
      "differenceReason",
      "settlementReference",
      "internalStatus",
      "providerStatus",
      "currencyCode",
      "internalCapturedMinor",
      "providerCapturedMinor",
      "internalRefundedMinor",
      "providerRefundedMinor",
      "exceptionReference",
    ]);
    if (d.currencyCode !== "CAD" || (runReference !== undefined && d.runReference !== runReference))
      return fail();
    return Object.freeze({
      checkReference: reference(d.checkReference),
      runReference: reference(d.runReference),
      checkedAt: instant(d.checkedAt),
      outcome: outcome(d.outcome),
      differenceReason: optionalText(d.differenceReason, 64),
      settlementReference: optionalText(d.settlementReference, 128),
      internalStatus: optionalText(d.internalStatus, 64),
      providerStatus: optionalText(d.providerStatus, 64),
      currencyCode: "CAD",
      internalCapturedMinor: minor(d.internalCapturedMinor),
      providerCapturedMinor: optionalMinor(d.providerCapturedMinor),
      internalRefundedMinor: minor(d.internalRefundedMinor),
      providerRefundedMinor: optionalMinor(d.providerRefundedMinor),
      exceptionReference: d.exceptionReference === null ? null : reference(d.exceptionReference),
    });
  };
  let reconciliation: SettlementView["reconciliation"] = null;
  if (raw.reconciliation !== null) {
    const r = exact(raw.reconciliation, [
      "settlement",
      "operational",
      "differences",
      "differenceCount",
    ]);
    let settlement: SettlementReconciliation["settlement"] = null;
    if (r.settlement !== null) {
      const s = exact(r.settlement, [
        "run",
        "checks",
        ...(r.settlement !== null &&
        typeof r.settlement === "object" &&
        Object.hasOwn(r.settlement, "recheck")
          ? ["recheck"]
          : []),
        ...(r.settlement !== null &&
        typeof r.settlement === "object" &&
        Object.hasOwn(r.settlement, "additionalChecks")
          ? ["additionalChecks"]
          : []),
      ]);
      const settlementRun = run(s.run);
      if (
        settlementRun.mode !== "DailySettlement" ||
        !Array.isArray(s.checks) ||
        s.checks.length === 0 ||
        s.checks.length > 100
      )
        return fail();
      let recheck: NonNullable<SettlementReconciliation["settlement"]>["recheck"] = null;
      if (s.recheck !== undefined && s.recheck !== null) {
        const c = exact(s.recheck, ["run", "check", "count"]);
        const recheckRun = run(c.run);
        if (
          recheckRun.mode !== "DailySettlement" ||
          recheckRun.runReference === settlementRun.runReference
        )
          return fail();
        const recheckCount = count(c.count);
        if (recheckCount < 1) return fail();
        recheck = Object.freeze({
          run: recheckRun,
          check: check(c.check, recheckRun.runReference),
          count: recheckCount,
        });
      }
      const additional = s.additionalChecks === undefined ? [] : s.additionalChecks;
      if (!Array.isArray(additional) || additional.length > 5) return fail();
      const additionalChecks = additional.map((item) => check(item));
      if (
        additionalChecks.some(
          (item) =>
            item.runReference === settlementRun.runReference ||
            item.runReference === recheck?.run.runReference,
        )
      )
        return fail();
      settlement = Object.freeze({
        run: settlementRun,
        checks: Object.freeze(s.checks.map((item) => check(item, settlementRun.runReference))),
        recheck,
        additionalChecks: Object.freeze(additionalChecks),
      });
    }
    const o = exact(r.operational, ["runCount", "latestRun", "paymentCount", "outcomes"]);
    const operational = Object.freeze({
      runCount: count(o.runCount),
      latestRun: o.latestRun === null ? null : run(o.latestRun),
      paymentCount: count(o.paymentCount),
      outcomes: counts(o.outcomes),
    });
    if (
      (operational.runCount === 0) !== (operational.latestRun === null) ||
      Object.values(operational.outcomes).reduce((sum, value) => sum + value, 0) !==
        operational.paymentCount
    )
      return fail();
    const differenceCount = count(r.differenceCount);
    if (
      !Array.isArray(r.differences) ||
      r.differences.length > 200 ||
      r.differences.length > differenceCount ||
      differenceCount !== unmatchedOutcomes.reduce((sum, key) => sum + operational.outcomes[key], 0)
    )
      return fail();
    const differences = r.differences.map((item) => {
      const d = check(item);
      return unmatchedOutcomes.includes(d.outcome) ? d : fail();
    });
    reconciliation = Object.freeze({
      settlement,
      operational,
      differences: Object.freeze(differences),
      differenceCount,
    });
  }
  return Object.freeze({
    storeLabel: text(raw.storeLabel, 100),
    businessDate,
    window: Object.freeze({
      startsAt: instant(window.startsAt),
      endsAt: instant(window.endsAt),
      timeZone: text(window.timeZone, 64),
      status: window.status,
    }),
    captured: amount(raw.captured),
    refunded: amount(raw.refunded),
    selfApprovedRefunds: amount(raw.selfApprovedRefunds),
    currentDaySelfApprovedRefunds: (() => {
      const today = raw.currentDaySelfApprovedRefunds;
      if (today === null || today === undefined) return null;
      const r = exact(today, ["businessDate", "count", "amountMinor", "currencyCode"]);
      const day = text(r.businessDate, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/u.test(day)) return fail();
      const parsed = amount({
        count: r.count,
        amountMinor: r.amountMinor,
        currencyCode: r.currencyCode,
      });
      return parsed === null ? null : Object.freeze({ ...parsed, businessDate: day });
    })(),
    reconciliation,
    ...(raw.cardMachine === undefined
      ? {}
      : {
          cardMachine: (() => {
            if (raw.cardMachine === null) return null;
            const c = exact(raw.cardMachine, [
              "taken",
              "tipMinor",
              "recordedAfterOutageCount",
              "refunded",
              ...(Object.hasOwn(raw.cardMachine as object, "takenBack") ? ["takenBack"] : []),
              ...(Object.hasOwn(raw.cardMachine as object, "paperSlipDifference")
                ? ["paperSlipDifference"]
                : []),
            ]);
            const taken = amount(c.taken),
              refunded = amount(c.refunded);
            if (taken === null || refunded === null) return fail();
            return Object.freeze({
              taken,
              tipMinor: minor(c.tipMinor),
              recordedAfterOutageCount: count(c.recordedAfterOutageCount),
              refunded,
              ...withTakenBack(c),
              ...withSlipDifference(c),
            });
          })(),
        }),
    ...(raw.cash === undefined
      ? {}
      : {
          cash: (() => {
            if (raw.cash === null) return null;
            const c = exact(raw.cash, [
              "received",
              "tipMinor",
              "roundingMinor",
              "refunded",
              "netMinor",
              "recordedAfterOutageCount",
              ...(Object.hasOwn(raw.cash as object, "takenBack") ? ["takenBack"] : []),
              ...(Object.hasOwn(raw.cash as object, "paperSlipDifference")
                ? ["paperSlipDifference"]
                : []),
            ]);
            const received = amount(c.received),
              refunded = amount(c.refunded);
            if (received === null || refunded === null) return fail();
            return Object.freeze({
              received,
              tipMinor: minor(c.tipMinor),
              roundingMinor: signedMinor(c.roundingMinor),
              refunded,
              netMinor: signedMinor(c.netMinor),
              recordedAfterOutageCount: count(c.recordedAfterOutageCount),
              ...withTakenBack(c),
              ...withSlipDifference(c),
            });
          })(),
        }),
    ...(raw.unpaidWriteOffs === undefined
      ? {}
      : { unpaidWriteOffs: writeOffs(raw.unpaidWriteOffs) }),
    ...(raw.comps === undefined ? {} : { comps: amount(raw.comps) }),
    ...(raw.moneyTakenBack === undefined
      ? {}
      : { moneyTakenBack: moneyTakenBack(raw.moneyTakenBack) }),
    ...(raw.unmatchedProviderCharges === undefined
      ? {}
      : {
          unmatchedProviderCharges: (() => {
            if (raw.unmatchedProviderCharges === null) return null;
            const u = exact(raw.unmatchedProviderCharges, ["captured", "refunded"]);
            const captured = amount(u.captured),
              refunded = amount(u.refunded);
            if (captured === null || refunded === null) return fail();
            return Object.freeze({ captured, refunded });
          })(),
        }),
    ...(raw.reportsLeftOut === undefined
      ? {}
      : {
          reportsLeftOut: (() => {
            if (raw.reportsLeftOut === null) return null;
            if (!Array.isArray(raw.reportsLeftOut) || raw.reportsLeftOut.length > 3) return fail();
            const seen = new Set<string>();
            return Object.freeze(
              raw.reportsLeftOut.map((entry: unknown) => {
                const withRounding =
                  entry !== null &&
                  typeof entry === "object" &&
                  Object.hasOwn(entry, "cashRoundingMinor");
                const e = exact(entry, [
                  "channel",
                  "orderCount",
                  "amountMinor",
                  ...(withRounding ? ["cashRoundingMinor"] : []),
                  "currencyCode",
                ]);
                if (
                  (e.channel !== "Online" && e.channel !== "CardMachine" && e.channel !== "Cash") ||
                  seen.has(e.channel) ||
                  e.currencyCode !== "CAD"
                )
                  return fail();
                seen.add(e.channel);
                const orderCount = count(e.orderCount),
                  amountMinor = minor(e.amountMinor);
                if (orderCount === 0 || amountMinor === "0") return fail();
                const cashRoundingMinor = withRounding ? signedMinor(e.cashRoundingMinor) : null;
                // Only cash is rounded.
                if (cashRoundingMinor !== null && e.channel !== "Cash" && cashRoundingMinor !== "0")
                  return fail();
                return Object.freeze({
                  channel: e.channel,
                  orderCount,
                  amountMinor,
                  ...(cashRoundingMinor === null ? {} : { cashRoundingMinor }),
                  currencyCode: "CAD" as const,
                });
              }),
            );
          })(),
        }),
    ...(raw.dayEndCheck === undefined
      ? {}
      : {
          dayEndCheck: (() => {
            if (raw.dayEndCheck === null) return null;
            const d = exact(raw.dayEndCheck, ["state", "closedForMs", "supportAlerted"]);
            if (
              (d.state !== "Waiting" && d.state !== "NotRun" && d.state !== "NotCovered") ||
              !Number.isSafeInteger(d.closedForMs) ||
              (d.closedForMs as number) < 0 ||
              typeof d.supportAlerted !== "boolean" ||
              (d.state !== "NotRun" && d.supportAlerted)
            )
              return fail();
            return Object.freeze({
              state: d.state,
              closedForMs: d.closedForMs as number,
              supportAlerted: d.supportAlerted,
            });
          })(),
        }),
    projectedAt: instant(raw.projectedAt),
  });
}

export function createSettlementClient(fetcher: typeof fetch = fetch) {
  return Object.freeze({
    async load(businessDate: string | null, signal: AbortSignal): Promise<SettlementView> {
      if (businessDate !== null && !/^\d{4}-\d{2}-\d{2}$/u.test(businessDate)) return fail();
      const controller = new AbortController();
      const abort = () => controller.abort();
      signal.addEventListener("abort", abort, { once: true });
      if (signal.aborted) controller.abort();
      const timer = setTimeout(abort, 15000);
      try {
        const response = await fetcher(
          "/merchant/settlement" +
            (businessDate === null ? "" : "?businessDate=" + encodeURIComponent(businessDate)),
          {
            method: "GET",
            credentials: "same-origin",
            redirect: "error",
            cache: "no-store",
            signal: controller.signal,
            headers: { Accept: "application/json" },
          },
        );
        if (response.status === 401 || response.status === 403)
          throw new SettlementClientError("PermissionDenied");
        // WP-2423: the day is before the Store's records begin (an answer, not a failure).
        if (response.status === 404) {
          const body = (await response.json().catch(() => null)) as {
            error?: unknown;
            firstBusinessDate?: unknown;
          } | null;
          if (
            body?.error === "settlement_not_covered" &&
            typeof body.firstBusinessDate === "string" &&
            /^\d{4}-\d{2}-\d{2}$/u.test(body.firstBusinessDate)
          )
            throw new SettlementClientError("NotCovered", body.firstBusinessDate);
        }
        // The Store's records were busy with live work for a moment; the page tries again.
        if (response.status === 503) {
          const busy = await response
            .json()
            .then((value: unknown) => (value as { error?: unknown } | null)?.error)
            .catch(() => null);
          if (busy === "settlement_busy") throw new SettlementClientError("Busy");
        }
        if (
          !response.ok ||
          response.headers.get("cache-control") !== "no-store" ||
          !response.headers.get("content-type")?.toLowerCase().startsWith("application/json")
        )
          return fail();
        const body = await response.text();
        if (controller.signal.aborted || body.length > 262144) return fail();
        return parseSettlementView(JSON.parse(body) as unknown);
      } catch (error) {
        if (error instanceof SettlementClientError) throw error;
        return fail();
      } finally {
        clearTimeout(timer);
        signal.removeEventListener("abort", abort);
      }
    },
  });
}

/**
 * b76 (v15 b69 live, TM2 Nov 30): the cash rounding inside Net cash. Payments rounded to 5 cents
 * ($21.19 taken as $21.20: +$0.01) and so did the cash refunds ($7.06 given back as $7.05: the
 * drawer gave $0.01 less), so Net cash holds +$0.02 of rounding where the payments alone say
 * +$0.01. A day with no cash refund: the payments' rounding. Null while the refunds' rounding is
 * not known (never a figure that leaves part out).
 */
export function netCashRoundingMinor(
  cash: Pick<SettlementCash, "roundingMinor" | "refunded">,
  /** The rounding the day's cash refunds handed back, signed as Reports says it (null: unknown). */
  refundRoundingMinor: string | null,
  /**
   * Batch 77 (v15 b76 live, DEMO Store 2 Dec 1): what Reports lists apart, taken and given back the
   * same day. Reports counts no refund for them, so their payments' rounding (−$0.02 for $7.77
   * taken as $7.75, all of it given back) went back with them, not into Net cash: −$0.22 said where
   * −$0.04 was in the drawer. Null or undefined: not known (never a figure that leaves part out).
   */
  reportsLeftOut: readonly SettlementReportsLeftOut[] | null | undefined,
): string | null {
  if (cash.refunded.count === 0) return cash.roundingMinor;
  if (refundRoundingMinor === null || reportsLeftOut == null) return null;
  const leftOut = reportsLeftOut.find((entry) => entry.channel === "Cash");
  if (leftOut !== undefined && leftOut.cashRoundingMinor === undefined) return null;
  return (
    BigInt(cash.roundingMinor) -
    BigInt(refundRoundingMinor) -
    BigInt(leftOut?.cashRoundingMinor ?? "0")
  ).toString();
}

/**
 * b76: the rounding the business day's cash refunds handed back, as Reports reads it for the day
 * (the cash refunds there are Settlement's, to the cent). Null when Reports could not be read
 * (an outage, or a role without Reports): the page then says the payments' rounding only.
 */
export async function loadCashRefundRoundingMinor(
  fetcher: typeof fetch,
  businessDate: string,
  signal: AbortSignal,
): Promise<string | null> {
  try {
    const report = await createStoreReportsClient(fetcher).load(businessDate, businessDate, signal);
    return (
      report.byChannel.find((entry) => entry.channel === "Cash")?.refunds.cashRoundingMinor ?? null
    );
  } catch {
    return null;
  }
}

/**
 * WP-2423 (3cd0f8dd L2): an online payment a guest started but did not finish — still waiting for
 * the guest, with nothing charged or refunded at the store or the provider. Not a payment needing
 * attention: it is explained apart and never listed as a $0.00 difference.
 */
export function unfinishedGuestPayment(check: SettlementCheck): boolean {
  return (
    check.outcome === "Unresolved" &&
    (check.internalStatus === "RequiresCustomerAction" ||
      check.internalStatus === "RequiresPaymentMethod") &&
    check.internalCapturedMinor === "0" &&
    (check.providerCapturedMinor === null || check.providerCapturedMinor === "0") &&
    check.internalRefundedMinor === "0" &&
    (check.providerRefundedMinor === null || check.providerRefundedMinor === "0")
  );
}
