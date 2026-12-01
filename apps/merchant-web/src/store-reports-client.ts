import { createContractParsers } from "./contract-parsers.js";

/** WP-2423 Q14 (RPT-OPS-DASHBOARD): the Store sales reports view and its strict reader. */
export class StoreReportsClientError extends Error {
  constructor(
    readonly code: "PermissionDenied" | "Busy" | "Unavailable" | "NotCovered",
    /** WP-2423 M160: with NotCovered, the Store's first business day (when its records begin). */
    readonly firstBusinessDate: string | null = null,
  ) {
    super(code);
    this.name = "StoreReportsClientError";
  }
}
const fail = (): never => {
  throw new StoreReportsClientError("Unavailable");
};
const { instant, text, minor, count, exact, oneOf, bool } = createContractParsers(fail);
/** Signed minor units (a day's net can be below zero when refunds exceed sales). */
const signed = (value: unknown): string =>
  typeof value === "string" && /^-?(0|[1-9][0-9]*)$/u.test(value) && value !== "-0"
    ? value
    : fail();
const date = (value: unknown): string => {
  const parsed = text(value, 10);
  return /^\d{4}-\d{2}-\d{2}$/u.test(parsed) ? parsed : fail();
};
const list = <T>(value: unknown, max: number, parse: (item: unknown) => T): readonly T[] =>
  Array.isArray(value) && value.length <= max ? Object.freeze(value.map(parse)) : fail();

export type StoreReportChannel = "Online" | "CardMachine" | "Cash";
export type StoreReportOrderType = "DineIn" | "Pickup" | "Counter";
export type StoreReportExportKind = "summary" | "items" | "hourly" | "tips";

export interface StoreReportSummary {
  readonly paymentCount: number;
  readonly orderCount: number;
  readonly grossSalesMinor: string;
  readonly discountsMinor: string;
  /** WP-2423 item 8 ① segment 2: comps and discounts a manager decided, on their own line. */
  readonly compCount: number;
  readonly compsMinor: string;
  /** v15 M149: the comps and discounts with the tax they took off (comps are shown before tax). */
  readonly compsWithTaxMinor: string;
  /** v15 M130: members' points used on dishes, a line of its own (not in comps). */
  readonly pointsCount: number;
  readonly pointsUsedMinor: string;
  readonly netSalesMinor: string;
  readonly serviceChargesMinor: string;
  readonly taxMinor: string;
  readonly taxes: readonly { readonly label: string; readonly amountMinor: string }[];
  readonly tipsMinor: string;
  /** DEC-DINE-IN-PAY-LATER: cash rounding to 5 cents collected (may be negative). */
  readonly cashRoundingMinor: string;
  /** DEC-DINE-IN-PAY-LATER: tables written off when the guests left without paying. */
  readonly unpaidWriteOffCount: number;
  readonly unpaidWriteOffMinor: string;
  readonly unmatchedMinor: string;
  readonly unmatchedPaymentCount: number;
  readonly collectedMinor: string;
  readonly refundCount: number;
  readonly refundsMinor: string;
  readonly refunds: {
    readonly salesMinor: string;
    readonly taxMinor: string;
    readonly tipsMinor: string;
    readonly serviceChargesMinor: string;
    readonly notItemizedMinor: string;
    /** v15 M162: the cash rounding a full cash refund handed back with it (signed). */
    readonly cashRoundingMinor: string;
  };
  readonly netSalesAfterRefundsMinor: string;
  /** v15 M45 (Owner rule 6): tax charged less the tax refunds gave back. */
  readonly taxAfterRefundsMinor: string;
  readonly netCollectedMinor: string;
  /** v15 2026-11-01: orders refunded in full the day they were paid (not in the sums above). */
  readonly cancelledInFullCount: number;
  readonly cancelledInFullMinor: string;
  /**
   * WP-2423 M163: money taken back after refunds made by mistake (not a sale, not less refunds):
   * the drawer (cash) and the card machine's batch hold it on top of the net. 0 from older servers.
   */
  readonly moneyTakenBackCount: number;
  readonly moneyTakenBackMinor: string;
  /**
   * WP-2423 batch 70 review (DEC-PAPER-SLIP-AMOUNT): paper slips that took another amount than
   * their orders (signed): not a sale and not in Net taken (those are the orders'), but in the card
   * machine's batch and the drawer, as Settlement counts it. 0 from older servers.
   */
  readonly paperSlipDifferenceCount: number;
  readonly paperSlipDifferenceMinor: string;
}
export interface StoreReportItemRow {
  readonly name: string;
  readonly quantitySold: number;
  readonly grossSalesMinor: string;
  readonly discountsMinor: string;
  readonly compsMinor: string;
  readonly pointsUsedMinor: string;
  readonly netSalesMinor: string;
  readonly refundedQuantity: number;
  readonly refundsMinor: string;
  readonly netAfterRefundsMinor: string;
}
export interface StoreReportHourRow {
  readonly hour: string;
  readonly paymentCount: number;
  readonly netSalesMinor: string;
  readonly taxMinor: string;
  readonly tipsMinor: string;
  readonly collectedMinor: string;
}
export interface StoreReportsView {
  /** WP-2423 取舍 18: the part of the comps line that was guests' points. */
  readonly pointsUsedMinor: string;
  readonly storeLabel: string;
  readonly timeZone: string;
  readonly currencyCode: "CAD";
  readonly from: string;
  readonly to: string;
  /**
   * WP-2423 M160: the first day asked for, and the Store's first business day when the period was
   * asked from before it (the period then starts on that day; null otherwise).
   */
  readonly requestedFrom: string;
  readonly recordsBeginOn: string | null;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly includesOpenDay: boolean;
  readonly summary: StoreReportSummary;
  readonly byChannel: readonly (StoreReportSummary & { readonly channel: StoreReportChannel })[];
  readonly byOrderType: readonly (StoreReportSummary & {
    readonly orderType: StoreReportOrderType;
  })[];
  readonly items: readonly StoreReportItemRow[];
  readonly hours: readonly StoreReportHourRow[];
  readonly tips: readonly {
    readonly businessDate: string;
    readonly channels: readonly {
      readonly channel: StoreReportChannel;
      readonly tipsMinor: string;
      readonly refundedMinor: string;
      readonly netMinor: string;
    }[];
  }[];
  readonly days: readonly {
    readonly businessDate: string;
    readonly status: "Open" | "Closed";
    /** WP-2423 M160: on the Store's first business day, when it started using the system. */
    readonly opensAt: string | null;
    readonly summary: StoreReportSummary;
  }[];
  readonly reconciliation: {
    readonly matchesSettlement: boolean;
    readonly settlementCollectedMinor: string;
    readonly settlementRefundedMinor: string;
    readonly reportCollectedMinor: string;
    readonly reportRefundedMinor: string;
    readonly pendingOnlineRefundCount: number;
  };
  readonly mayExport: boolean;
  readonly generatedAt: string;
}

const summaryKeys = [
  "paymentCount",
  "orderCount",
  "grossSalesMinor",
  "discountsMinor",
  "compCount",
  "compsMinor",
  "compsWithTaxMinor",
  "pointsCount",
  "pointsUsedMinor",
  "netSalesMinor",
  "serviceChargesMinor",
  "taxMinor",
  "taxes",
  "tipsMinor",
  "cashRoundingMinor",
  "unmatchedMinor",
  "unmatchedPaymentCount",
  "unpaidWriteOffCount",
  "unpaidWriteOffMinor",
  "collectedMinor",
  "refundCount",
  "refundsMinor",
  "refunds",
  "netSalesAfterRefundsMinor",
  "taxAfterRefundsMinor",
  "netCollectedMinor",
  "cancelledInFullCount",
  "cancelledInFullMinor",
] as const;
/** The summary keys, with WP-2423 M163's money taken back when the server reports it. */
const summaryKeysOf = (value: unknown) => [
  ...summaryKeys,
  ...(value !== null && typeof value === "object" && Object.hasOwn(value, "moneyTakenBackMinor")
    ? ["moneyTakenBackCount", "moneyTakenBackMinor"]
    : []),
  // WP-2423 batch 70 review: paper slip differences, when the server reports them.
  ...(value !== null &&
  typeof value === "object" &&
  Object.hasOwn(value, "paperSlipDifferenceMinor")
    ? ["paperSlipDifferenceCount", "paperSlipDifferenceMinor"]
    : []),
];
function summary(value: Record<string, unknown>): StoreReportSummary {
  const refunds = exact(value.refunds, [
    "salesMinor",
    "taxMinor",
    "tipsMinor",
    "serviceChargesMinor",
    "notItemizedMinor",
    "cashRoundingMinor",
  ]);
  return Object.freeze({
    paymentCount: count(value.paymentCount),
    orderCount: count(value.orderCount),
    grossSalesMinor: minor(value.grossSalesMinor),
    discountsMinor: minor(value.discountsMinor),
    compCount: count(value.compCount),
    compsMinor: minor(value.compsMinor),
    compsWithTaxMinor: minor(value.compsWithTaxMinor),
    pointsCount: count(value.pointsCount),
    pointsUsedMinor: minor(value.pointsUsedMinor),
    netSalesMinor: signed(value.netSalesMinor),
    serviceChargesMinor: minor(value.serviceChargesMinor),
    taxMinor: minor(value.taxMinor),
    taxes: list(value.taxes, 20, (item) => {
      const tax = exact(item, ["label", "amountMinor"]);
      return Object.freeze({ label: text(tax.label, 64), amountMinor: minor(tax.amountMinor) });
    }),
    tipsMinor: minor(value.tipsMinor),
    cashRoundingMinor: signed(value.cashRoundingMinor),
    unmatchedMinor: minor(value.unmatchedMinor),
    unmatchedPaymentCount: count(value.unmatchedPaymentCount),
    unpaidWriteOffCount: count(value.unpaidWriteOffCount),
    unpaidWriteOffMinor: minor(value.unpaidWriteOffMinor),
    collectedMinor: minor(value.collectedMinor),
    refundCount: count(value.refundCount),
    refundsMinor: minor(value.refundsMinor),
    refunds: Object.freeze({
      salesMinor: minor(refunds.salesMinor),
      taxMinor: minor(refunds.taxMinor),
      tipsMinor: minor(refunds.tipsMinor),
      serviceChargesMinor: minor(refunds.serviceChargesMinor),
      notItemizedMinor: minor(refunds.notItemizedMinor),
      cashRoundingMinor: signed(refunds.cashRoundingMinor),
    }),
    netSalesAfterRefundsMinor: signed(value.netSalesAfterRefundsMinor),
    taxAfterRefundsMinor: signed(value.taxAfterRefundsMinor),
    netCollectedMinor: signed(value.netCollectedMinor),
    cancelledInFullCount: count(value.cancelledInFullCount),
    cancelledInFullMinor: minor(value.cancelledInFullMinor),
    moneyTakenBackCount:
      value.moneyTakenBackCount === undefined ? 0 : count(value.moneyTakenBackCount),
    moneyTakenBackMinor:
      value.moneyTakenBackMinor === undefined ? "0" : minor(value.moneyTakenBackMinor),
    paperSlipDifferenceCount:
      value.paperSlipDifferenceCount === undefined ? 0 : count(value.paperSlipDifferenceCount),
    paperSlipDifferenceMinor:
      value.paperSlipDifferenceMinor === undefined ? "0" : signed(value.paperSlipDifferenceMinor),
  });
}
const channels: readonly StoreReportChannel[] = ["Online", "CardMachine", "Cash"];
const orderTypes: readonly StoreReportOrderType[] = ["DineIn", "Pickup", "Counter"];
const itemRow = (value: unknown): StoreReportItemRow => {
  const row = exact(value, [
    "name",
    "quantitySold",
    "grossSalesMinor",
    "discountsMinor",
    "compsMinor",
    "pointsUsedMinor",
    "netSalesMinor",
    "refundedQuantity",
    "refundsMinor",
    "netAfterRefundsMinor",
  ]);
  return Object.freeze({
    name: text(row.name, 240),
    quantitySold: count(row.quantitySold),
    grossSalesMinor: minor(row.grossSalesMinor),
    discountsMinor: minor(row.discountsMinor),
    compsMinor: minor(row.compsMinor),
    pointsUsedMinor: minor(row.pointsUsedMinor),
    netSalesMinor: signed(row.netSalesMinor),
    refundedQuantity: count(row.refundedQuantity),
    refundsMinor: minor(row.refundsMinor),
    netAfterRefundsMinor: signed(row.netAfterRefundsMinor),
  });
};
const hourRow = (value: unknown): StoreReportHourRow => {
  const row = exact(value, [
    "hour",
    "paymentCount",
    "netSalesMinor",
    "taxMinor",
    "tipsMinor",
    "collectedMinor",
  ]);
  const hour = text(row.hour, 5);
  if (!/^(?:[01]\d|2[0-3]):00$/u.test(hour)) return fail();
  return Object.freeze({
    hour,
    paymentCount: count(row.paymentCount),
    netSalesMinor: signed(row.netSalesMinor),
    taxMinor: minor(row.taxMinor),
    tipsMinor: minor(row.tipsMinor),
    collectedMinor: minor(row.collectedMinor),
  });
};

const has = (value: unknown, key: string) =>
  typeof value === "object" && value !== null && Object.hasOwn(value, key);
export function parseStoreReportsView(value: unknown): StoreReportsView {
  // WP-2423 M160: where the Store's records begin (read strictly when the server sends it).
  const covered = has(value, "requestedFrom") || has(value, "recordsBeginOn");
  const raw = exact(value, [
    "screenId",
    "queryName",
    "storeLabel",
    "timeZone",
    "currencyCode",
    "from",
    "to",
    "startsAt",
    "endsAt",
    "includesOpenDay",
    "summary",
    "byChannel",
    "byOrderType",
    "items",
    "hours",
    "tips",
    "days",
    "reconciliation",
    "permissions",
    "generatedAt",
    ...(typeof value === "object" && value !== null && Object.hasOwn(value, "pointsUsedMinor")
      ? ["pointsUsedMinor"]
      : []),
    ...(covered ? ["requestedFrom", "recordsBeginOn"] : []),
  ]);
  if (
    raw.screenId !== "RPT-OPS-DASHBOARD" ||
    raw.queryName !== "store_sales_reports_v1" ||
    raw.currencyCode !== "CAD"
  )
    return fail();
  const pointsUsed = raw.pointsUsedMinor === undefined ? "0" : minor(raw.pointsUsedMinor);
  const from = date(raw.from),
    to = date(raw.to);
  if (from > to) return fail();
  const requestedFrom = covered ? date(raw.requestedFrom) : from;
  const recordsBeginOn = covered && raw.recordsBeginOn !== null ? date(raw.recordsBeginOn) : null;
  // Clamped: asked from before the first day, which is where the period now starts.
  if (
    requestedFrom > from ||
    (recordsBeginOn === null ? requestedFrom !== from : recordsBeginOn !== from)
  )
    return fail();
  const reconciliation = exact(raw.reconciliation, [
    "matchesSettlement",
    "settlementCollectedMinor",
    "settlementRefundedMinor",
    "reportCollectedMinor",
    "reportRefundedMinor",
    "pendingOnlineRefundCount",
  ]);
  const permissions = exact(raw.permissions, ["mayExport"]);
  return Object.freeze({
    pointsUsedMinor: pointsUsed,
    storeLabel: text(raw.storeLabel, 100),
    timeZone: text(raw.timeZone, 64),
    currencyCode: "CAD",
    from,
    to,
    requestedFrom,
    recordsBeginOn,
    startsAt: instant(raw.startsAt),
    endsAt: instant(raw.endsAt),
    includesOpenDay: bool(raw.includesOpenDay),
    summary: summary(exact(raw.summary, summaryKeysOf(raw.summary))),
    byChannel: list(raw.byChannel, channels.length, (item) => {
      const entry = exact(item, ["channel", ...summaryKeysOf(item)]);
      return Object.freeze({ channel: oneOf(entry.channel, channels), ...summary(entry) });
    }),
    byOrderType: list(raw.byOrderType, 3, (item) => {
      const entry = exact(item, ["orderType", ...summaryKeysOf(item)]);
      return Object.freeze({ orderType: oneOf(entry.orderType, orderTypes), ...summary(entry) });
    }),
    items: list(raw.items, 5000, itemRow),
    hours: list(raw.hours, 24, hourRow),
    tips: list(raw.tips, 31, (item) => {
      const day = exact(item, ["businessDate", "channels"]);
      return Object.freeze({
        businessDate: date(day.businessDate),
        channels: list(day.channels, channels.length, (entry) => {
          const tip = exact(entry, ["channel", "tipsMinor", "refundedMinor", "netMinor"]);
          return Object.freeze({
            channel: oneOf(tip.channel, channels),
            tipsMinor: minor(tip.tipsMinor),
            refundedMinor: minor(tip.refundedMinor),
            netMinor: signed(tip.netMinor),
          });
        }),
      });
    }),
    days: list(raw.days, 31, (item) => {
      const opens = has(item, "opensAt");
      const day = exact(item, [
        "businessDate",
        "status",
        "startsAt",
        "endsAt",
        ...(opens ? ["opensAt"] : []),
        "summary",
        "byChannel",
        "items",
        "hours",
      ]);
      return Object.freeze({
        businessDate: date(day.businessDate),
        status: oneOf(day.status, ["Open", "Closed"] as const),
        opensAt: opens && day.opensAt !== null ? instant(day.opensAt) : null,
        summary: summary(exact(day.summary, summaryKeysOf(day.summary))),
      });
    }),
    reconciliation: Object.freeze({
      matchesSettlement: bool(reconciliation.matchesSettlement),
      settlementCollectedMinor: minor(reconciliation.settlementCollectedMinor),
      settlementRefundedMinor: minor(reconciliation.settlementRefundedMinor),
      reportCollectedMinor: minor(reconciliation.reportCollectedMinor),
      reportRefundedMinor: minor(reconciliation.reportRefundedMinor),
      pendingOnlineRefundCount: count(reconciliation.pendingOnlineRefundCount),
    }),
    mayExport: bool(permissions.mayExport),
    generatedAt: instant(raw.generatedAt),
  });
}

/**
 * WP-2423 item 8 ② (Figma 47-2): the closing summary — today's report so far (the same figures as
 * the reports page and, once the day closes, the day-end settlement), the tables still open with
 * what each still owes, and tonight's cancellations (listed, not sales).
 */
/**
 * DEC-PAID-ORDER-AUTO-ACCEPT: what the closing manager should see named because no manager was
 * asked: a "Can't make it" refund, an automatic refund, a pickup someone made by hand.
 */
export interface TonightPaidOrderEvent {
  readonly kind: "CantMake" | "AutomaticRefund" | "KeptByHand" | "RoundMadeByHand";
  readonly orderNumber: string;
  /**
   * WP-2423 live minor 13: the business day the Order belongs to (order numbers restart each
   * day); null from an older server without it.
   */
  readonly orderBusinessDate: string | null;
  /** RoundMadeByHand: which table round; null otherwise. */
  readonly roundSequence: number | null;
  /** Null for the System, or a person no longer on the staff list. */
  readonly staffName: string | null;
  readonly reasonCode: string | null;
  readonly at: string;
}
export interface TonightSummary {
  readonly report: StoreReportsView;
  /** Empty at a Store without any (the server leaves the key out). */
  readonly paidOrderEvents: readonly TonightPaidOrderEvent[];
  readonly openTables: readonly {
    readonly tableLabel: string;
    readonly phase: "Active" | "Closing";
    readonly paymentTiming: "PayFirst" | "PayLater";
    readonly owedMinor: string;
    readonly openedMinutes: number;
    /** M40: where the table's money stands (paid only when money was really taken and kept). */
    readonly standing:
      | "Owes"
      | "RoundUnpaid"
      | "Paid"
      | "NothingOrdered"
      | "NothingToCollect"
      /** Batch 62: a manager's comps or discounts took the bill to nothing (nothing cancelled). */
      | "Comped"
      | "WrittenOff";
  }[];
  readonly openTablesOwedMinor: string;
  readonly cancelled: {
    readonly removedBeforePayment: { readonly dishCount: number; readonly amountMinor: string };
    readonly cancelledAfterPayment: { readonly dishCount: number; readonly amountMinor: string };
    readonly cancelledUnpaid: {
      readonly roundCount: number;
      readonly dishCount: number;
      readonly amountMinor: string;
    };
  };
}
export function parseTonightSummary(value: unknown): TonightSummary {
  const withEvents =
    value !== null && typeof value === "object" && Object.hasOwn(value, "paidOrderEvents");
  const raw = exact(value, [
    "report",
    ...(withEvents ? ["paidOrderEvents"] : []),
    "openTables",
    "openTablesOwedMinor",
    "cancelled",
  ]);
  const paidOrderEvents = withEvents
    ? list(raw.paidOrderEvents, 100, (entry) => {
        const round =
          entry !== null && typeof entry === "object" && Object.hasOwn(entry, "roundSequence");
        const withDay =
          entry !== null && typeof entry === "object" && Object.hasOwn(entry, "orderBusinessDate");
        const event = exact(entry, [
          "kind",
          "orderNumber",
          ...(withDay ? ["orderBusinessDate"] : []),
          ...(round ? ["roundSequence"] : []),
          "staffName",
          "reasonCode",
          "at",
        ]);
        const kind = oneOf(event.kind, [
          "CantMake",
          "AutomaticRefund",
          "KeptByHand",
          "RoundMadeByHand",
        ] as const);
        // A table round names its round; nothing else carries one.
        if (
          (kind === "RoundMadeByHand") !== round ||
          (round &&
            (typeof event.roundSequence !== "number" ||
              !Number.isInteger(event.roundSequence) ||
              event.roundSequence < 1))
        )
          return fail();
        return Object.freeze({
          kind,
          orderNumber: text(event.orderNumber, 20),
          orderBusinessDate: withDay ? date(event.orderBusinessDate) : null,
          roundSequence: round ? (event.roundSequence as number) : null,
          staffName: event.staffName === null ? null : text(event.staffName, 200),
          reasonCode: event.reasonCode === null ? null : text(event.reasonCode, 80),
          at: instant(event.at),
        });
      })
    : Object.freeze([]);
  const report = parseStoreReportsView(raw.report);
  if (report.days.length !== 1) return fail();
  const openTables = list(raw.openTables, 500, (entry) => {
    const table = exact(entry, [
      "tableLabel",
      "phase",
      "paymentTiming",
      "owedMinor",
      "openedMinutes",
      "standing",
    ]);
    return Object.freeze({
      tableLabel: text(table.tableLabel, 120),
      phase: oneOf(table.phase, ["Active", "Closing"] as const),
      paymentTiming: oneOf(table.paymentTiming, ["PayFirst", "PayLater"] as const),
      owedMinor: minor(table.owedMinor),
      openedMinutes: count(table.openedMinutes),
      standing: oneOf(table.standing, [
        "Owes",
        "RoundUnpaid",
        "Paid",
        "NothingOrdered",
        "NothingToCollect",
        "Comped",
        "WrittenOff",
      ] as const),
    });
  });
  const owed = minor(raw.openTablesOwedMinor);
  // The total is the tables' own amounts added up, never a separate figure.
  if (openTables.reduce((sum, table) => sum + BigInt(table.owedMinor), 0n) !== BigInt(owed))
    return fail();
  const cancelled = exact(raw.cancelled, [
    "removedBeforePayment",
    "cancelledAfterPayment",
    "cancelledUnpaid",
  ]);
  const dishes = (value: unknown) => {
    const entry = exact(value, ["dishCount", "amountMinor"]);
    return Object.freeze({
      dishCount: count(entry.dishCount),
      amountMinor: minor(entry.amountMinor),
    });
  };
  const unpaid = exact(cancelled.cancelledUnpaid, ["roundCount", "dishCount", "amountMinor"]);
  return Object.freeze({
    report,
    paidOrderEvents,
    openTables,
    openTablesOwedMinor: owed,
    cancelled: Object.freeze({
      removedBeforePayment: dishes(cancelled.removedBeforePayment),
      cancelledAfterPayment: dishes(cancelled.cancelledAfterPayment),
      cancelledUnpaid: Object.freeze({
        roundCount: count(unpaid.roundCount),
        dishCount: count(unpaid.dishCount),
        amountMinor: minor(unpaid.amountMinor),
      }),
    }),
  });
}

const query = (from: string, to: string) =>
  "from=" + encodeURIComponent(from) + "&to=" + encodeURIComponent(to);
const validRange = (from: string, to: string) =>
  /^\d{4}-\d{2}-\d{2}$/u.test(from) && /^\d{4}-\d{2}-\d{2}$/u.test(to) && from <= to;

async function request(
  fetcher: typeof fetch,
  url: string,
  accept: string,
  signal: AbortSignal,
): Promise<Response> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal.addEventListener("abort", abort, { once: true });
  if (signal.aborted) controller.abort();
  // A month of reports reads every payment and refund in it; allow longer than a single day.
  const timer = setTimeout(abort, 30000);
  try {
    const response = await fetcher(url, {
      method: "GET",
      credentials: "same-origin",
      redirect: "error",
      cache: "no-store",
      signal: controller.signal,
      headers: { Accept: accept },
    });
    if (response.status === 401 || response.status === 403)
      throw new StoreReportsClientError("PermissionDenied");
    // WP-2423 M160: the whole period is before the Store started using the system.
    if (response.status === 404) {
      const answer = (await response.json().catch(() => null)) as {
        error?: unknown;
        firstBusinessDate?: unknown;
      } | null;
      if (
        answer?.error === "reports_not_covered" &&
        typeof answer.firstBusinessDate === "string" &&
        /^\d{4}-\d{2}-\d{2}$/u.test(answer.firstBusinessDate) &&
        response.headers.get("cache-control") === "no-store"
      )
        throw new StoreReportsClientError("NotCovered", answer.firstBusinessDate);
    }
    if (response.status === 503) {
      const busy = await response
        .json()
        .then((value: unknown) => (value as { error?: unknown } | null)?.error)
        .catch(() => null);
      if (busy === "reports_busy") throw new StoreReportsClientError("Busy");
    }
    if (!response.ok || response.headers.get("cache-control") !== "no-store") return fail();
    return response;
  } catch (error) {
    if (error instanceof StoreReportsClientError) throw error;
    return fail();
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", abort);
  }
}

export function createStoreReportsClient(fetcher: typeof fetch = fetch) {
  return Object.freeze({
    async load(from: string, to: string, signal: AbortSignal): Promise<StoreReportsView> {
      if (!validRange(from, to)) return fail();
      const response = await request(
        fetcher,
        "/merchant/reports?" + query(from, to),
        "application/json",
        signal,
      );
      try {
        if (!response.headers.get("content-type")?.toLowerCase().startsWith("application/json"))
          return fail();
        const body = await response.text();
        if (body.length > 4_194_304) return fail();
        return parseStoreReportsView(JSON.parse(body) as unknown);
      } catch (error) {
        if (error instanceof StoreReportsClientError) throw error;
        return fail();
      }
    },
    /** WP-2423 item 8 ②: the closing summary for the Store's current business day. */
    async tonight(signal: AbortSignal): Promise<TonightSummary> {
      const response = await request(
        fetcher,
        "/merchant/reports/tonight",
        "application/json",
        signal,
      );
      try {
        if (!response.headers.get("content-type")?.toLowerCase().startsWith("application/json"))
          return fail();
        const body = await response.text();
        if (body.length > 4_194_304) return fail();
        return parseTonightSummary(JSON.parse(body) as unknown);
      } catch (error) {
        if (error instanceof StoreReportsClientError) throw error;
        return fail();
      }
    },
    /**
     * DEC-BRAND-MULTI-STORE-ONE-INSTALLATION segment 7: another Store's closing summary for the
     * Brand page (the server checks the person may read that Store's sales).
     */
    async storeTonight(storeReference: string, signal: AbortSignal): Promise<TonightSummary> {
      if (
        !/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u.test(
          storeReference,
        )
      )
        return fail();
      const response = await request(
        fetcher,
        "/merchant/reports/stores/" + storeReference + "/tonight",
        "application/json",
        signal,
      );
      try {
        if (!response.headers.get("content-type")?.toLowerCase().startsWith("application/json"))
          return fail();
        const body = await response.text();
        if (body.length > 4_194_304) return fail();
        return parseTonightSummary(JSON.parse(body) as unknown);
      } catch (error) {
        if (error instanceof StoreReportsClientError) throw error;
        return fail();
      }
    },
    /** The CSV file for one report: its server-chosen name and bytes. */
    async download(
      report: StoreReportExportKind,
      from: string,
      to: string,
      signal: AbortSignal,
    ): Promise<{ readonly fileName: string; readonly blob: Blob }> {
      if (!validRange(from, to)) return fail();
      const response = await request(
        fetcher,
        "/merchant/reports/export?report=" + encodeURIComponent(report) + "&" + query(from, to),
        "text/csv",
        signal,
      );
      try {
        if (!response.headers.get("content-type")?.toLowerCase().startsWith("text/csv"))
          return fail();
        const name = /filename="([a-z0-9-]{1,80}\.csv)"/u.exec(
          response.headers.get("content-disposition") ?? "",
        )?.[1];
        const blob = await response.blob();
        if (name === undefined || blob.size > 8_388_608) return fail();
        return Object.freeze({ fileName: name, blob });
      } catch (error) {
        if (error instanceof StoreReportsClientError) throw error;
        return fail();
      }
    },
  });
}
export type StoreReportsClient = ReturnType<typeof createStoreReportsClient>;
