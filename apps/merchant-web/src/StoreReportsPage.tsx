import { wordGap } from "./word-gap.js";
import { countOf, t } from "./i18n/i18n.js";
import { StatePanel } from "@bop-rms/ui";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { formatCad } from "./order-money.js";
import { actionAccessDeniedText, noAccessHeading } from "./access-denied.js";
import { NoAccessNotice } from "./NoAccessNotice.js";
import {
  createStoreReportsClient,
  StoreReportsClientError,
  type StoreReportChannel,
  type StoreReportExportKind,
  type StoreReportOrderType,
  type StoreReportSummary,
  type StoreReportsView,
} from "./store-reports-client.js";
import { businessDateText, useStoreBusinessDay } from "./StoreBusinessDay.js";
import { Freshness, storeTime } from "./StoreTime.js";
import { WorkspacePage } from "./WorkspacePage.js";
import { TonightReport } from "./TonightSummary.js";
import { BrandStoresReport } from "./BrandStoresReport.js";

const money = formatCad;
// Batch 63 F58 (RA-10): the same words as Today's summary and Settlement.
export const channelLabel: Record<StoreReportChannel, string> = {
  Online: t("Online (guest's phone)"),
  CardMachine: t("Card machine"),
  Cash: t("Cash"),
};
export const orderTypeLabel: Record<StoreReportOrderType, string> = {
  DineIn: t("Dine-in"),
  Pickup: t("Pickup"),
  Counter: t("Counter"),
};

/** "2026-10-14" → the date `days` earlier/later, by calendar arithmetic in UTC (no time zone). */
export function shiftDate(date: string, days: number): string {
  return new Date(Date.parse(date + "T00:00:00.000Z") + days * 86_400_000)
    .toISOString()
    .slice(0, 10);
}
/** WP-2423 M160: "First day · from 20:51" on the day the Store started using the system. */
function firstDayText(opensAt: string, timeZone: string): string {
  return t("First day · from {time}", { time: storeTime(opensAt, timeZone) });
}
/**
 * WP-2423 M160: a period wholly before the Store's records is shown again from its first business
 * day for the same number of days, ending no later than today.
 */
export function coveredRangeFrom(
  firstBusinessDate: string,
  asked: { readonly from: string; readonly to: string },
  today: string | null,
): { readonly from: string; readonly to: string } {
  const days = Math.round((Date.parse(asked.to) - Date.parse(asked.from)) / 86_400_000);
  const to = shiftDate(firstBusinessDate, Math.max(0, days));
  return { from: firstBusinessDate, to: today !== null && to > today ? today : to };
}
function rangeLabel(view: StoreReportsView): string {
  return view.from === view.to
    ? t("Business day {from}", { from: businessDateText(view.from) })
    : `${businessDateText(view.from)} – ${businessDateText(view.to)}`;
}

function Table({
  label,
  columns,
  rows,
  empty,
}: {
  readonly label: string;
  readonly columns: readonly string[];
  readonly rows: readonly (readonly ReactNode[])[];
  readonly empty: string;
}) {
  if (rows.length === 0) return <p className="bop-muted">{empty}</p>;
  return (
    <div className="store-reports__scroll">
      <table className="store-reports__table" aria-label={label}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {row.map((cell, column) =>
                column === 0 ? (
                  <th key={column} scope="row" data-label={columns[column]}>
                    {cell}
                  </th>
                ) : (
                  <td key={column} data-label={columns[column]}>
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SummaryLines({ summary }: { readonly summary: StoreReportSummary }) {
  // b59 (live58): a taken-off amount keeps its sign beside it ("−" never alone on a line).
  const minus = (minor: string) => <span className="bop-amount">{"−" + money(minor)}</span>;
  const lines: [string, ReactNode, boolean?][] = [
    [t("Gross sales"), money(summary.grossSalesMinor)],
    [t("Discounts"), minus(summary.discountsMinor)],
  ];
  // WP-2423 item 8 ① segment 2: comps and discounts a manager decided, always on their own line.
  if (summary.compCount > 0)
    lines.push([
      t("Comps and discounts by a manager · {dishes}", {
        dishes: countOf(summary.compCount, "portion"),
      }),
      // v15 M149: before tax, like every sales line; with its tax said beside it.
      <>
        {minus(summary.compsMinor)}
        {summary.compsWithTaxMinor === summary.compsMinor
          ? ""
          : " " + t("({amount} with tax)", { amount: money(summary.compsWithTaxMinor) })}
      </>,
    ]);
  // v15 M130: a member's points are the guest's own balance, not a manager's comp.
  if (summary.pointsCount > 0 || summary.pointsUsedMinor !== "0")
    lines.push([
      t("Points used · {dishes}", { dishes: countOf(summary.pointsCount, "dish") }),
      minus(summary.pointsUsedMinor),
    ]);
  lines.push([t("Net sales"), money(summary.netSalesMinor), true]);
  if (summary.serviceChargesMinor !== "0")
    lines.push([t("Service charges"), money(summary.serviceChargesMinor)]);
  for (const tax of summary.taxes)
    lines.push([t("Tax · {label}", { label: tax.label }), money(tax.amountMinor)]);
  if (summary.taxes.length !== 1) lines.push([t("Tax"), money(summary.taxMinor)]);
  lines.push([t("Tips"), money(summary.tipsMinor)]);
  if (summary.cashRoundingMinor !== "0")
    lines.push([t("Cash rounding"), money(summary.cashRoundingMinor)]);
  if (summary.unmatchedMinor !== "0")
    lines.push([t("Paid but not matched to items"), money(summary.unmatchedMinor)]);
  lines.push([t("Total taken"), money(summary.collectedMinor), true]);
  // DEC-DINE-IN-PAY-LATER (decision 4): never collected, kept on its own line.
  if (summary.unpaidWriteOffCount > 0)
    lines.push([
      t("Guests left without paying (written off) · {tables}", {
        tables: countOf(summary.unpaidWriteOffCount, "table"),
      }),
      money(summary.unpaidWriteOffMinor),
    ]);
  lines.push([
    t("Refunds ({refundCount})", { refundCount: countOf(summary.refundCount, "refund") }),
    minus(summary.refundsMinor),
  ]);
  if (summary.refundsMinor !== "0") {
    lines.push([t("  of which sales"), money(summary.refunds.salesMinor)]);
    lines.push([t("  of which tax"), money(summary.refunds.taxMinor)]);
    lines.push([t("  of which tips"), money(summary.refunds.tipsMinor)]);
    if (summary.refunds.serviceChargesMinor !== "0")
      lines.push([t("  of which service charges"), money(summary.refunds.serviceChargesMinor)]);
    if (summary.refunds.cashRoundingMinor !== "0")
      lines.push([t("  of which cash rounding"), money(summary.refunds.cashRoundingMinor)]);
    if (summary.refunds.notItemizedMinor !== "0")
      lines.push([t("  not split by item"), money(summary.refunds.notItemizedMinor)]);
  }
  lines.push([t("Net taken"), money(summary.netCollectedMinor), true]);
  // WP-2423 batch 70 review (DEC-PAPER-SLIP-AMOUNT): a paper slip that took another amount than its
  // order is money the business took (or did not). Net taken stays the orders'; this line says
  // what to add to compare with the card machine's batch and the drawer, as Settlement does.
  if (summary.paperSlipDifferenceCount > 0)
    lines.push([
      t("Paper slips that took another amount · {orders}", {
        orders: countOf(summary.paperSlipDifferenceCount, "order"),
      }),
      <>
        {(summary.paperSlipDifferenceMinor.startsWith("-") ? "−" : "+") +
          money(summary.paperSlipDifferenceMinor.replace(/^-/u, ""))}{" "}
        {/* b76 (v15 b70 live, 390 en): the note wraps under the amount, never past the screen. */}
        <span className="store-reports__aside">
          {t("(on the card machine batch and in the drawer, not in Net taken)")}
        </span>
      </>,
    ]);
  // v15 M45 (Owner rule 6): the headline is net sales after every refund, partial ones included;
  // a refund by amount gives back its share of each dish's sales and tax.
  if (BigInt(summary.refunds.notItemizedMinor) > 0n)
    lines.push([t("  refunds not split by item are not taken off the next line"), ""]);
  lines.push([t("Net sales after refunds"), money(summary.netSalesAfterRefundsMinor), true]);
  lines.push([t("Tax after refunds"), money(summary.taxAfterRefundsMinor)]);
  // WP-2423 (v15 fabf0261): taken and given back the same day, so neither a sale nor a refund here.
  if (summary.cancelledInFullCount > 0)
    lines.push([
      t("Orders cancelled or rejected and refunded in full · {orders}", {
        orders: countOf(summary.cancelledInFullCount, "order"),
      }),
      money(summary.cancelledInFullMinor),
    ]);
  return (
    <dl className="store-reports__lines">
      {lines.map(([term, value, strong]) => (
        <div
          key={term}
          data-strong={strong ? "true" : undefined}
          data-part={term.startsWith("  ") ? "true" : undefined}
        >
          <dt>{term.trim()}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function ReportSection({
  id,
  title,
  description,
  report,
  onDownload,
  downloading,
  children,
}: {
  readonly id: string;
  readonly title: string;
  readonly description?: ReactNode;
  readonly report: StoreReportExportKind;
  readonly onDownload: ((report: StoreReportExportKind) => void) | null;
  readonly downloading: StoreReportExportKind | null;
  readonly children: ReactNode;
}) {
  return (
    <section className="store-card store-reports__section" aria-labelledby={id}>
      <header>
        <h3 id={id}>{title}</h3>
        {onDownload === null ? null : (
          <button
            type="button"
            onClick={() => onDownload(report)}
            disabled={downloading !== null}
            aria-label={t("Download {value} as CSV", { value: title.toLowerCase() })}
          >
            {downloading === report ? t("Preparing…") : t("Download CSV")}
          </button>
        )}
      </header>
      {description === undefined ? null : <p className="bop-muted">{description}</p>}
      {children}
    </section>
  );
}

/**
 * Batch 65 (v15 b64 live, TM2): Settlement and this table both say "Online (guest's phone)", but
 * Settlement counts every payment the card company took and gave back, while this report lists
 * orders taken and given back the same day (cancelled, rejected or not accepted in time) apart.
 * Said under the table, with the money, so the two figures are never left to look contradictory;
 * Net taken is the same on both.
 */
export function byPaymentLeftOutText(
  rows: readonly (StoreReportSummary & { readonly channel: StoreReportChannel })[],
): string | null {
  const left = rows.filter((row) => row.cancelledInFullCount > 0);
  if (left.length === 0) return null;
  return left
    .map((row) =>
      t(
        "{channel} leaves out {orders} ({amount}) taken and given back the same day. Settlement counts them in its {channel} taken and refunded, so both read {amount} more there; Net taken is the same.",
        {
          // Said in the reader's language now (channelLabel is fixed when the page loads).
          channel:
            row.channel === "Online"
              ? t("Online (guest's phone)")
              : row.channel === "CardMachine"
                ? t("Card machine")
                : t("Cash"),
          orders: countOf(row.cancelledInFullCount, "order"),
          amount: money(row.cancelledInFullMinor),
        },
      ),
    )
    .join(" ");
}
function byPaymentLeftOutNote(
  rows: readonly (StoreReportSummary & { readonly channel: StoreReportChannel })[],
) {
  const text = byPaymentLeftOutText(rows);
  return text === null ? null : (
    <p role="note" className="bop-muted store-reports__left-out">
      {text}
    </p>
  );
}

/**
 * WP-2423 (v15 fabf0261, Tea 11-05): the day-end settlement counts an order taken and given back
 * the same day in its taken and refunded figures; this report lists it apart. Said beside the
 * "matches" sentence, so a gap between the two figures is never left unexplained.
 */
function LeftOutNote({ summary }: { readonly summary: StoreReportSummary }) {
  if (summary.cancelledInFullCount === 0) return null;
  return <span className="store-reports__match-note">{wordGap() + leftOutSentence(summary)}</span>;
}
function leftOutSentence(summary: StoreReportSummary): string {
  return t(
    "Settlement also counts {orders} ({amount}) taken and given back the same day, which this report lists apart, so its taken and refunded each read {amount} more.",
    {
      orders: countOf(summary.cancelledInFullCount, "order"),
      amount: money(summary.cancelledInFullMinor),
    },
  );
}

/**
 * Batch 66 (v15 b65 live, TM2 Nov 25: "Matches the day-end settlement: $1,353.85 collected, $275.12
 * refunded" over "Net taken $1,311.46 taken − $232.73 refunded"): what matches is Net taken, the
 * figure shown below; the settlement's taken and refunded are higher by the orders this report
 * lists apart, named here with their money only when there are any.
 */
export function settlementMatchText(summary: StoreReportSummary): string {
  return summary.cancelledInFullCount === 0
    ? matchedNetText(summary)
    : matchedNetText(summary) + wordGap() + leftOutSentence(summary);
}
function matchedNetText(summary: StoreReportSummary): string {
  return t("Matches the day-end settlement: Net taken {netMinor}, all payment methods together.", {
    netMinor: money(summary.netCollectedMinor),
  });
}

/** The reports for one range; pure so every state renders without a network. */
export function StoreReports({
  view,
  onDownload,
  downloading = null,
}: {
  readonly view: StoreReportsView;
  readonly onDownload?: ((report: StoreReportExportKind) => void) | null;
  readonly downloading?: StoreReportExportKind | null;
}) {
  const download = view.mayExport ? (onDownload ?? null) : null;
  const s = view.summary;
  const r = view.reconciliation;
  return (
    <div className="store-reports">
      <section className="store-card store-reports__range" aria-labelledby="store-reports-range">
        <header>
          <h3 id="store-reports-range">{rangeLabel(view)}</h3>
          {view.includesOpenDay ? (
            <span className="status-chip" data-state="open">
              {t("Today so far")}
            </span>
          ) : null}
        </header>
        {view.days.length === 1 && view.days[0]?.opensAt ? (
          <p className="store-reports__first-day">
            {firstDayText(view.days[0].opensAt, view.timeZone)}
          </p>
        ) : null}
        {view.recordsBeginOn === null ? null : (
          <p role="note" className="store-reports__records-begin">
            {t("Records begin on {date}. Days before that have no sales and are counted as zero.", {
              date: businessDateText(view.recordsBeginOn),
            })}
          </p>
        )}
        <p className="bop-muted">
          {t(
            "{startsAt} to {endsAt} (store time). A sale counts on the business day it was paid and a refund on the day the money went back, the same as the day-end settlement. Orders cancelled before payment are not sales. Net sales after refunds takes off every refund, partial ones included. Comps, discounts and points are shown before tax.",
            {
              startsAt: storeTime(view.startsAt, view.timeZone, true),
              endsAt: storeTime(view.endsAt, view.timeZone, true),
            },
          )}
        </p>
        {r.matchesSettlement && view.includesOpenDay ? (
          // v15 store-day L6: an open business day has no day-end settlement yet.
          <p role="status" className="store-reports__match">
            {view.days.some((day) => day.status === "Closed")
              ? t(
                  "Closed days match the day-end settlement. Today is checked against it when the day closes.",
                )
              : t("Checked against the day-end settlement when the day closes.")}
            <LeftOutNote summary={s} />
          </p>
        ) : r.matchesSettlement ? (
          // Batch 66: what matches, in the line's weight; the money listed apart, as a note.
          <p role="status" className="store-reports__match">
            {matchedNetText(s)}
            <LeftOutNote summary={s} />
          </p>
        ) : (
          <p role="alert" className="command-error">
            {t(
              "These totals differ from the day-end settlement ({reportCollectedMinor} vs {settlementCollectedMinor} collected, {reportRefundedMinor} vs {settlementRefundedMinor} refunded). Refresh; if it stays, use the",
              {
                reportCollectedMinor: money(r.reportCollectedMinor),
                settlementCollectedMinor: money(r.settlementCollectedMinor),
                reportRefundedMinor: money(r.reportRefundedMinor),
                settlementRefundedMinor: money(r.settlementRefundedMinor),
              },
            )}{" "}
            <Link to="/app/operations/payment-reconciliation">{t("Settlement")}</Link>{" "}
            {t("figures and tell the Owner.")}
          </p>
        )}
        {r.pendingOnlineRefundCount > 0 ? (
          <p role="note">
            {r.pendingOnlineRefundCount === 1
              ? t(
                  "1 online refund is still waiting for the card company to confirm and is not counted yet.",
                )
              : t(
                  "{count} online refunds are still waiting for the card company to confirm and are not counted yet.",
                  { count: r.pendingOnlineRefundCount },
                )}
          </p>
        ) : null}
      </section>
      <ul className="overview-counts store-reports__totals" aria-label={t("Totals")}>
        <li>
          <span className="overview-count__label">{t("Net sales")}</span>
          <strong className="overview-count__value">{money(s.netSalesMinor)}</strong>
          <span className="overview-count__detail">
            {countOf(s.orderCount, "order")} · {countOf(s.paymentCount, "payment")}
          </span>
        </li>
        <li>
          <span className="overview-count__label">{t("Tax")}</span>
          <strong className="overview-count__value">{money(s.taxMinor)}</strong>
          <span className="overview-count__detail">{t("Collected on sales")}</span>
        </li>
        <li>
          <span className="overview-count__label">{t("Tips")}</span>
          <strong className="overview-count__value">{money(s.tipsMinor)}</strong>
          <span className="overview-count__detail">{t("Before refunds")}</span>
        </li>
        <li>
          <span className="overview-count__label">{t("Net taken")}</span>
          <strong className="overview-count__value">{money(s.netCollectedMinor)}</strong>
          <span className="overview-count__detail">
            {t("{collectedMinor} taken − {refundsMinor} refunded", {
              collectedMinor: money(s.collectedMinor),
              refundsMinor: money(s.refundsMinor),
            })}
          </span>
        </li>
      </ul>
      <ReportSection
        id="store-reports-summary"
        title={t("Sales summary")}
        report="summary"
        onDownload={download}
        downloading={downloading}
      >
        <SummaryLines summary={s} />
        <h4>{t("By payment")}</h4>
        <Table
          label={t("Sales by payment")}
          // F58: Payments, Tips, Taken, as on Today's summary. Batch 64: the first column is the
          // method there too ("方式"), so it never shares "付款" with the payment count.
          columns={[
            t("Method"),
            t("Payments"),
            t("Tips"),
            t("Taken"),
            t("Refunds"),
            t("Net taken"),
          ]}
          empty={t("No payments in this period.")}
          rows={view.byChannel
            .filter((entry) => entry.paymentCount > 0 || entry.refundCount > 0)
            .map((entry) => [
              channelLabel[entry.channel],
              entry.paymentCount,
              money(entry.tipsMinor),
              money(entry.collectedMinor),
              money(entry.refundsMinor),
              money(entry.netCollectedMinor),
            ])}
        />
        {byPaymentLeftOutNote(view.byChannel)}
        <h4>{t("By order type")}</h4>
        <Table
          label={t("Sales by order type")}
          columns={[
            t("Order type"),
            t("Orders"),
            t("Net sales"),
            t("Tax"),
            t("Tips"),
            t("Refunds"),
            t("Net taken"),
          ]}
          empty={t("No orders in this period.")}
          rows={view.byOrderType
            .filter((entry) => entry.paymentCount > 0 || entry.refundCount > 0)
            .map((entry) => [
              orderTypeLabel[entry.orderType],
              entry.orderCount,
              money(entry.netSalesMinor),
              money(entry.taxMinor),
              money(entry.tipsMinor),
              money(entry.refundsMinor),
              money(entry.netCollectedMinor),
            ])}
        />
        {view.days.length > 1 ? (
          <>
            <h4>{t("By day")}</h4>
            <Table
              label={t("Sales by day")}
              columns={[
                t("Day"),
                t("Payments"),
                t("Net sales"),
                t("Tax"),
                t("Tips"),
                t("Refunds"),
                t("Net taken"),
              ]}
              empty={t("No days.")}
              rows={view.days.map((day) => [
                businessDateText(day.businessDate) +
                  (day.status === "Open" ? t(" (so far)") : "") +
                  (day.opensAt === null ? "" : " · " + firstDayText(day.opensAt, view.timeZone)),
                day.summary.paymentCount,
                money(day.summary.netSalesMinor),
                money(day.summary.taxMinor),
                money(day.summary.tipsMinor),
                money(day.summary.refundsMinor),
                money(day.summary.netCollectedMinor),
              ])}
            />
          </>
        ) : null}
      </ReportSection>
      <ReportSection
        id="store-reports-items"
        title={t("Item sales")}
        description={t(
          "Each menu item and size, before tax. Options chosen with an item are included in its price. Refunds include dishes cancelled after payment.",
        )}
        report="items"
        onDownload={download}
        downloading={downloading}
      >
        <Table
          label={t("Item sales")}
          columns={[
            t("Item"),
            t("Sold"),
            t("Gross sales"),
            t("Discounts"),
            t("Comps"),
            t("Points"),
            t("Net sales"),
            t("Refunded"),
            t("Refunds"),
            t("Net after refunds"),
          ]}
          empty={t("No items sold or refunded in this period.")}
          rows={view.items.map((row) => [
            row.name,
            row.quantitySold,
            money(row.grossSalesMinor),
            money(row.discountsMinor),
            money(row.compsMinor),
            money(row.pointsUsedMinor),
            money(row.netSalesMinor),
            row.refundedQuantity,
            money(row.refundsMinor),
            money(row.netAfterRefundsMinor),
          ])}
        />
      </ReportSection>
      <ReportSection
        id="store-reports-hours"
        title={t("Sales by hour")}
        description={t("By the store-time hour the payment was taken{value}.", {
          value: view.days.length > 1 ? ", all days together" : "",
        })}
        report="hourly"
        onDownload={download}
        downloading={downloading}
      >
        <Table
          label={t("Sales by hour")}
          columns={[t("Hour"), t("Payments"), t("Net sales"), t("Tax"), t("Tips"), t("Taken")]}
          empty={t("No payments in this period.")}
          rows={view.hours.map((row) => [
            row.hour,
            row.paymentCount,
            money(row.netSalesMinor),
            money(row.taxMinor),
            money(row.tipsMinor),
            money(row.collectedMinor),
          ])}
        />
      </ReportSection>
      <ReportSection
        id="store-reports-tips"
        title={t("Tips")}
        description={t(
          "Tips are recorded with each payment. The system does not record which staff member earned them; share them by your own tip-out rules.",
        )}
        report="tips"
        onDownload={download}
        downloading={downloading}
      >
        <Table
          label={t("Tips by day and payment")}
          columns={[t("Day"), t("Payment"), t("Tips"), t("Refunded"), t("Net tips")]}
          empty={t("No tips in this period.")}
          rows={view.tips.flatMap((day) =>
            day.channels
              .filter((entry) => entry.tipsMinor !== "0" || entry.refundedMinor !== "0")
              .map((entry) => [
                businessDateText(day.businessDate),
                channelLabel[entry.channel],
                money(entry.tipsMinor),
                money(entry.refundedMinor),
                money(entry.netMinor),
              ]),
          )}
        />
      </ReportSection>
      {view.mayExport ? null : (
        <p className="bop-muted">
          {t("Your role can't download reports. Ask the owner or a manager.")}
        </p>
      )}
    </div>
  );
}

type State =
  | { readonly kind: "Loading" }
  | { readonly kind: "Ready"; readonly view: StoreReportsView }
  | { readonly kind: "PermissionDenied" | "Busy" | "Unavailable" }
  | {
      readonly kind: "NotCovered";
      readonly firstBusinessDate: string;
      readonly asked: { readonly from: string; readonly to: string };
    };

/** RPT-OPS-DASHBOARD: Store sales reports for the Owner and Store Manager. */
export function StoreReportsPage({
  storeLabel,
  fetcher,
  initialTab = "Tonight",
  stores = [],
  currentStoreReference = "",
  onSwitchStore = () => undefined,
}: {
  /** WP-2423 item 8 ②: the page opens on tonight's closing summary. */
  readonly initialTab?: "Tonight" | "Period" | "Stores";
  readonly storeLabel: string;
  readonly fetcher?: typeof fetch | undefined;
  /**
   * DEC-BRAND-MULTI-STORE-ONE-INSTALLATION segment 7: the Brand's Stores this person works in;
   * with two or more the page also shows each Store's tonight (never with one Store).
   */
  readonly stores?: readonly { readonly storeReference: string; readonly storeLabel: string }[];
  readonly currentStoreReference?: string;
  readonly onSwitchStore?: (storeReference: string) => void;
}) {
  const client = useMemo(() => createStoreReportsClient(fetcher), [fetcher]);
  // WP-2423 Q21: "today" is the Store's current business day.
  const today = useStoreBusinessDay()?.businessDate ?? null;
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  const [draft, setDraft] = useState<{ from: string; to: string }>({ from: "", to: "" });
  const [state, setState] = useState<State>({ kind: "Loading" });
  const [revision, setRevision] = useState(0);
  const [busyRetries, setBusyRetries] = useState(0);
  const [downloading, setDownloading] = useState<StoreReportExportKind | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const active = useRef<AbortController | null>(null);
  // WP-2423 item 8 ② (Figma 47-2): the page opens on tonight's closing summary.
  const [tonightRefused, setTonightRefused] = useState(false);
  const [tonightRead, setTonightRead] = useState<{
    readonly at: string;
    readonly stale: boolean;
  } | null>(null);
  // Batch 65: when the Stores tab's oldest figures were read, for the same one stamp.
  const [storesReadAt, setStoresReadAt] = useState<string | null>(null);
  const [tab, setTab] = useState<"Tonight" | "Period" | "Stores">(
    initialTab === "Stores" && stores.length < 2 ? "Tonight" : initialTab,
  );
  useEffect(() => {
    if (range === null && today !== null) {
      setRange({ from: today, to: today });
      setDraft({ from: today, to: today });
    }
  }, [range, today]);
  const load = useCallback(
    (current: { from: string; to: string }) => {
      active.current?.abort();
      const controller = new AbortController();
      active.current = controller;
      setState((s) => (s.kind === "Ready" ? s : { kind: "Loading" }));
      void client
        .load(current.from, current.to, controller.signal)
        .then((view) => {
          if (!controller.signal.aborted) setState({ kind: "Ready", view });
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          if (
            error instanceof StoreReportsClientError &&
            error.code === "NotCovered" &&
            error.firstBusinessDate !== null
          )
            setState({
              kind: "NotCovered",
              firstBusinessDate: error.firstBusinessDate,
              asked: current,
            });
          else
            setState({
              kind:
                error instanceof StoreReportsClientError && error.code !== "NotCovered"
                  ? error.code
                  : "Unavailable",
            });
        });
    },
    [client],
  );
  useEffect(() => {
    if (range === null || tab !== "Period") return;
    load(range);
    return () => active.current?.abort();
  }, [load, range, revision, tab]);
  useEffect(() => {
    if (state.kind !== "Busy") {
      if (state.kind === "Ready") setBusyRetries(0);
      return;
    }
    if (busyRetries >= 3) return;
    const timer = setTimeout(() => {
      setBusyRetries((value) => value + 1);
      setRevision((value) => value + 1);
    }, 5000);
    return () => clearTimeout(timer);
  }, [state.kind, busyRetries]);
  const show = (from: string, to: string) => {
    setDraft({ from, to });
    setDownloadError(null);
    setRange({ from, to });
  };
  const download = (report: StoreReportExportKind) => {
    if (range === null) return;
    setDownloading(report);
    setDownloadError(null);
    const controller = new AbortController();
    void client
      .download(report, range.from, range.to, controller.signal)
      .then((file) => {
        const url = URL.createObjectURL(file.blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = file.fileName;
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      })
      .catch((error: unknown) => {
        setDownloadError(
          error instanceof StoreReportsClientError && error.code === "PermissionDenied"
            ? actionAccessDeniedText
            : error instanceof StoreReportsClientError && error.code === "Busy"
              ? "The store's records are busy with orders and payments. Try the download again in a minute."
              : "The download failed. Check your connection and try again.",
        );
      })
      .finally(() => setDownloading(null));
  };
  const view = state.kind === "Ready" ? state.view : null;
  const invalid =
    draft.from === "" ||
    draft.to === "" ||
    draft.from > draft.to ||
    (today !== null && draft.to > today) ||
    draft.to > shiftDate(draft.from, 30);
  const refused =
    (tab === "Tonight" && tonightRefused) ||
    (tab === "Period" && state.kind === "PermissionDenied");
  return (
    <WorkspacePage
      title={t("Reports")}
      meta={storeLabel}
      className="store-reports-page"
      status={
        tab === "Period" && view ? (
          <Freshness status="Fresh" at={view.generatedAt} />
        ) : tab === "Tonight" && tonightRead !== null ? (
          <Freshness status={tonightRead.stale ? "Stale" : "Fresh"} at={tonightRead.at} />
        ) : tab === "Stores" && storesReadAt !== null ? (
          <Freshness status="Fresh" at={storesReadAt} />
        ) : null
      }
      actions={
        <button
          type="button"
          onClick={() => setRevision((value) => value + 1)}
          disabled={tab === "Period" && range === null}
        >
          {t("Refresh")}
        </button>
      }
    >
      {/* Batch 40: a person refused the reports gets the refusal alone, no tabs to try. */}
      {refused ? null : (
        <nav className="store-reports__tabs" aria-label={t("Reports")}>
          {(
            [
              ["Tonight", t("Today's summary")],
              ["Period", t("Sales by period")],
              ...(stores.length >= 2 ? ([["Stores", t("Stores")]] as const) : []),
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={tab === value}
              onClick={() => setTab(value)}
            >
              {label}
            </button>
          ))}
        </nav>
      )}
      {tab === "Tonight" ? (
        <TonightReport
          client={client}
          revision={revision}
          onRefused={setTonightRefused}
          onRead={setTonightRead}
        />
      ) : null}
      {tab === "Stores" ? (
        <BrandStoresReport
          client={client}
          stores={stores}
          currentStoreReference={currentStoreReference}
          revision={revision}
          onSwitchStore={onSwitchStore}
          onRead={setStoresReadAt}
        />
      ) : null}
      {tab !== "Period" ? null : (
        <>
          {refused ? null : (
            <form
              className="list-filters store-reports__picker"
              aria-label={t("Report period")}
              onSubmit={(event) => {
                event.preventDefault();
                if (!invalid) show(draft.from, draft.to);
              }}
            >
              <label>
                {t("From")}
                <input
                  type="date"
                  name="from"
                  value={draft.from}
                  max={today ?? undefined}
                  onChange={(event) => setDraft({ ...draft, from: event.currentTarget.value })}
                />
              </label>
              <label>
                {t("To")}
                <input
                  type="date"
                  name="to"
                  value={draft.to}
                  max={today ?? undefined}
                  onChange={(event) => setDraft({ ...draft, to: event.currentTarget.value })}
                />
              </label>
              <button type="submit" disabled={invalid}>
                {t("Show")}
              </button>
              {today === null ? null : (
                <div
                  className="store-reports__presets"
                  role="group"
                  aria-label={t("Quick periods")}
                >
                  <button type="button" onClick={() => show(today, today)}>
                    {t("Today")}
                  </button>
                  <button
                    type="button"
                    onClick={() => show(shiftDate(today, -1), shiftDate(today, -1))}
                  >
                    {t("Yesterday")}
                  </button>
                  <button type="button" onClick={() => show(shiftDate(today, -6), today)}>
                    {t("Last 7 days")}
                  </button>
                </div>
              )}
              {invalid && draft.from !== "" && draft.to !== "" ? (
                <p className="bop-muted store-reports__hint" role="status">
                  {t("Choose up to 31 days, ending no later than today's business day.")}
                </p>
              ) : null}
            </form>
          )}
          {downloadError === null ? null : (
            <p role="alert" className="command-error">
              {downloadError}
            </p>
          )}
          {state.kind === "Loading" ? (
            <StatePanel heading={t("Loading")} tone="neutral" status>
              <p>{t("Reading the store's sales…")}</p>
            </StatePanel>
          ) : state.kind === "PermissionDenied" ? (
            <StatePanel heading={noAccessHeading} tone="error" status>
              <NoAccessNotice />
            </StatePanel>
          ) : state.kind === "Busy" ? (
            <StatePanel heading={t("Busy for a moment")} tone="neutral" status>
              <p>
                {busyRetries >= 3
                  ? t(
                      "The store's records are still busy with orders and payments. Refresh in a minute.",
                    )
                  : t(
                      "The store's records are busy with orders and payments. Trying again in a few seconds…",
                    )}
              </p>
            </StatePanel>
          ) : state.kind === "NotCovered" ? (
            <StatePanel heading={t("No sales in this period")} tone="neutral" status>
              <p>
                {t(
                  "The store started using this system on {date}, so there are no sales before then.",
                  { date: businessDateText(state.firstBusinessDate) },
                )}
              </p>
              <button
                type="button"
                onClick={() => {
                  const next = coveredRangeFrom(state.firstBusinessDate, state.asked, today);
                  show(next.from, next.to);
                }}
              >
                {t("Show from {date}", { date: businessDateText(state.firstBusinessDate) })}
              </button>
            </StatePanel>
          ) : state.kind === "Unavailable" ? (
            <StatePanel heading={t("Reports unavailable")} tone="error" status>
              <p>
                {t(
                  "The reports could not be read just now. Refresh in a minute; if it keeps happening, contact BOP support.",
                )}
              </p>
            </StatePanel>
          ) : view ? (
            <StoreReports view={view} onDownload={download} downloading={downloading} />
          ) : null}
        </>
      )}
    </WorkspacePage>
  );
}
