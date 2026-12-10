import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { setLanguageForTest } from "./i18n/i18n.js";
import { StoreReports } from "./StoreReportsPage.js";
import { parseStoreReportsView, parseTonightSummary } from "./store-reports-client.js";
import { storeReportsViewFixture } from "./store-reports.fixtures.js";
import { TonightSummaryView } from "./TonightSummary.js";
import { tonightSummaryFixture } from "./tonight-summary.fixtures.js";

/**
 * WP-2423 batch 70 review (DEC-PAPER-SLIP-AMOUNT): a paper slip that took another amount than its
 * order is money the business took. Settlement already counts it; Reports and tonight's summary
 * name it too, so the owner's figures agree with the card machine's batch and the drawer. Net taken
 * stays the orders'.
 */
type Row = Record<string, unknown>;
const withSlips = (
  report: {
    summary: Row;
    byChannel: Row[];
    byOrderType: Row[];
    days: { summary: Row; byChannel: Row[] }[];
  },
  machine: [number, string],
  cash: [number, string],
) => {
  const set = (row: Row, [count, minor]: [number, string]) => {
    row.paperSlipDifferenceCount = count;
    row.paperSlipDifferenceMinor = minor;
  };
  const by = (rows: Row[], channel: string) => rows.find((row) => row.channel === channel) ?? {};
  for (const rows of [report.byChannel, ...report.days.map((day) => day.byChannel)]) {
    set(by(rows, "Online"), [0, "0"]);
    set(by(rows, "CardMachine"), machine);
    set(by(rows, "Cash"), cash);
  }
  const all: [number, string] = [
    machine[0] + cash[0],
    (BigInt(machine[1]) + BigInt(cash[1])).toString(),
  ];
  set(report.summary, all);
  for (const day of report.days) set(day.summary, all);
  for (const row of report.byOrderType) set(row, [0, "0"]);
};

describe("paper slip differences in Reports (WP-2423 batch 70 review)", () => {
  it("Reports read the signed difference and name it beside Net taken, which stays the orders'", () => {
    const value = storeReportsViewFixture() as {
      summary: Row;
      byChannel: Row[];
      byOrderType: Row[];
      days: { summary: Row; byChannel: Row[] }[];
    };
    const plain = parseStoreReportsView(storeReportsViewFixture());
    expect(plain.summary.paperSlipDifferenceCount).toBe(0);
    expect(plain.summary.paperSlipDifferenceMinor).toBe("0");
    withSlips(value, [1, "150"], [1, "-550"]);
    const view = parseStoreReportsView(value);
    expect(view.summary.paperSlipDifferenceMinor).toBe("-400");
    expect(view.summary.netCollectedMinor).toBe(plain.summary.netCollectedMinor);
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StoreReports view={view} onDownload={null} />
      </MemoryRouter>,
    );
    expect(html).toContain("Paper slips that took another amount · 2 orders");
    expect(html).toContain("−$4.00");
    expect(html).toContain("(on the card machine batch and in the drawer, not in Net taken)");
    setLanguageForTest("zh-Hans");
    try {
      expect(
        renderToStaticMarkup(
          <MemoryRouter>
            <StoreReports view={view} onDownload={null} />
          </MemoryRouter>,
        ),
      ).toContain("收款和订单不一样的纸单");
    } finally {
      setLanguageForTest("en");
    }
    // None: no line.
    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <StoreReports view={plain} onDownload={null} />
        </MemoryRouter>,
      ),
    ).not.toContain("Paper slips that took another amount");
    // A malformed amount is refused, never shown.
    const corrupt = storeReportsViewFixture() as typeof value;
    withSlips(corrupt, [1, "150"], [0, "0"]);
    corrupt.summary.paperSlipDifferenceMinor = "1.50";
    expect(() => parseStoreReportsView(corrupt)).toThrow();
  });

  it("tonight's card machine net and net cash add the slip differences, as the batch and drawer hold them", () => {
    const value = tonightSummaryFixture();
    withSlips(value.report as never, [1, "150"], [1, "-550"]);
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <TonightSummaryView summary={parseTonightSummary(value)} />
      </MemoryRouter>,
    );
    for (const text of [
      "Paper slips that took another amount",
      "+$1.50",
      "−$5.50",
      // The batch $219.50 + $1.50; table cash $86.95 − $5.50.
      "$221.00",
      "$81.45",
    ])
      expect(html, text).toContain(text);
    // Net taken stays the orders'.
    expect(html).toContain("$491.05");
  });
});
