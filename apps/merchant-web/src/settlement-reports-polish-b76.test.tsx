import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setLanguageForTest } from "./i18n/i18n.js";
import { SettlementReport } from "./SettlementPage.js";
import {
  loadCashRefundRoundingMinor,
  netCashRoundingMinor,
  parseSettlementView,
} from "./settlement-client.js";
import { settlementViewFixture } from "./settlement.fixtures.js";
import { storeReportsViewFixture } from "./store-reports.fixtures.js";
import { parseTonightSummary } from "./store-reports-client.js";
import { pinFixtureYear } from "./store-year.fixture.js";
import { TonightSummaryView } from "./TonightSummary.js";
import { tonightSummaryFixture } from "./tonight-summary.fixtures.js";

/**
 * Batch 76 polish (TEST-only data, TM2 Nov 30 as v15 read it in batches 69 and 70).
 *
 * Settlement's "Cash rounding" under Net cash and Reports' Today's summary counted only the
 * rounding the payments took (+$0.01 for $21.19 taken as $21.20), not the rounding the cash
 * refunds gave back ($7.06 given back as $7.05): Net cash holds +$0.02. Settlement's "All payment
 * methods · Net taken" said "online, card machine and cash together" while the card machine net
 * above it took off −$6.50 of paper slips Net taken leaves out ($103.12 + $84.78 + $29.40 =
 * $217.30 against $223.80).
 */
beforeEach(() => pinFixtureYear());
afterEach(() => {
  vi.useRealTimers();
  setLanguageForTest("en");
});

const cad = (count: number, amountMinor: string) => ({ count, amountMinor, currencyCode: "CAD" });
const nov30 = {
  ...settlementViewFixture(),
  captured: cad(4, "8478"),
  refunded: cad(0, "0"),
  cardMachine: {
    taken: cad(5, "10962"),
    tipMinor: "0",
    recordedAfterOutageCount: 2,
    refunded: cad(0, "0"),
    paperSlipDifference: cad(2, "-650"),
  },
  cash: {
    received: cad(4, "5425"),
    tipMinor: "0",
    roundingMinor: "1",
    refunded: cad(3, "2485"),
    netMinor: "2940",
    recordedAfterOutageCount: 0,
  },
  reportsLeftOut: [],
};
const render = (refundRoundingMinor: string | null, view: unknown = nov30) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <SettlementReport
        view={parseSettlementView(view)}
        cashRefundRoundingMinor={refundRoundingMinor}
      />
    </MemoryRouter>,
  );
/** A section's words, tags out. */
const section = (html: string, className: string) => {
  const tag = html.indexOf(`class="store-card ${className}"`);
  const start = html.indexOf(">", tag) + 1;
  return html
    .slice(start, html.indexOf("</section>", start))
    .replace(/<[^>]+>/gu, " ")
    .replace(/&#x27;/gu, "'")
    .replace(/\s+/gu, " ")
    .trim();
};

describe("b76: the cash rounding inside Net cash", () => {
  it("is the payments' rounding less what the cash refunds handed back", () => {
    const cash = parseSettlementView(nov30).cash;
    if (!cash) throw new Error("cash");
    // +$0.01 taken, $0.01 less given back (Reports: −$0.01): +$0.02 in Net cash.
    expect(netCashRoundingMinor(cash, "-1", [])).toBe("2");
    // Unknown refunds' rounding: no figure that leaves it out.
    expect(netCashRoundingMinor(cash, null, [])).toBeNull();
    // No cash refund that day: the payments' rounding, nothing more to read.
    expect(netCashRoundingMinor({ ...cash, refunded: cad(0, "0") } as never, null, null)).toBe("1");
  });

  it("Settlement says $0.02 under Net cash, or the payments' alone said as such", () => {
    expect(section(render("-1"), "settlement__cash")).toContain(
      "Net cash $29.40 Cash rounding $0.02",
    );
    // Reports could not be read: what the figure is, never a net it is not.
    const unknown = section(render(null), "settlement__cash");
    expect(unknown).toContain("Net cash $29.40 Cash rounding on payments $0.01");
    expect(unknown).not.toContain("Cash rounding $0.01");
    setLanguageForTest("zh-Hans");
    expect(section(render("-1"), "settlement__cash")).toContain("现金取整 $0.02");
    expect(section(render(null), "settlement__cash")).toContain("付款的现金取整 $0.01");
  });

  it("reads the refunds' rounding from Reports' day, and none when Reports can't be read", async () => {
    const report = storeReportsViewFixture() as {
      byChannel: { channel: string; refunds: { cashRoundingMinor: string } }[];
    };
    // A day with cash (the fixture's channels are online and card machine).
    const first = report.byChannel[0] as (typeof report.byChannel)[number];
    report.byChannel.push({
      ...first,
      channel: "Cash",
      refunds: { ...first.refunds, cashRoundingMinor: "-1" },
    });
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(report), {
        status: 200,
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
      }),
    );
    const signal = new AbortController().signal;
    await expect(loadCashRefundRoundingMinor(fetcher, "2026-11-30", signal)).resolves.toBe("-1");
    expect(String(fetcher.mock.calls[0]?.[0])).toBe(
      "/merchant/reports?from=2026-11-30&to=2026-11-30",
    );
    fetcher.mockResolvedValueOnce(new Response("{}", { status: 403 }));
    await expect(loadCashRefundRoundingMinor(fetcher, "2026-11-30", signal)).resolves.toBeNull();
  });

  it("Today's summary says the refunds' rounding and the rounding inside Net cash", () => {
    const value = tonightSummaryFixture() as {
      report: {
        byChannel: {
          channel: string;
          cashRoundingMinor: string;
          refunds: { cashRoundingMinor: string };
        }[];
      };
    };
    for (const entry of value.report.byChannel)
      if (entry.channel === "Cash") {
        entry.cashRoundingMinor = "1";
        entry.refunds.cashRoundingMinor = "-1";
      }
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <TonightSummaryView summary={parseTonightSummary(value)} />
      </MemoryRouter>,
    );
    const check = html
      .slice(html.indexOf('id="tonight-check"'), html.indexOf('id="tonight-open"'))
      .replace(/<[^>]+>/gu, " ")
      .replace(/\s+/gu, " ");
    expect(check).toContain("Cash received of which cash rounding +$0.01");
    expect(check).toContain("Cash refunds 1 refund · of which cash rounding −$0.01");
    expect(check).toMatch(/Net cash of which cash rounding \+\$0\.02 /u);
  });
});

describe("b76: All payment methods says the paper slips are left out of Net taken", () => {
  it("names the −$6.50 the card machine net takes off and Net taken does not", () => {
    const words = section(render("-1"), "settlement__all-methods");
    expect(words).toBe(
      "All payment methods Net taken $223.80 Online, card machine and cash together, minus refunds: the Net taken in Reports. Not counting −$6.50 of paper slips that took another amount than their orders, which is in Card machine net and Net cash.",
    );
    setLanguageForTest("zh-Hans");
    expect(section(render("-1"), "settlement__all-methods")).toContain(
      "不含收款和订单不一样的纸单差额 −$6.50，这笔钱算在刷卡机净实收和现金净实收里。",
    );
  });
  it("says nothing more on a day without paper slips that differ", () => {
    const view = {
      ...nov30,
      cardMachine: { ...nov30.cardMachine, paperSlipDifference: cad(0, "0") },
    };
    expect(section(render("-1", view), "settlement__all-methods")).not.toContain("paper slips");
  });
});
