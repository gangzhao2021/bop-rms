import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setLanguageForTest } from "./i18n/i18n.js";
import { SettlementReport } from "./SettlementPage.js";
import { netCashRoundingMinor, parseSettlementView } from "./settlement-client.js";
import { settlementViewFixture } from "./settlement.fixtures.js";
import { pinFixtureYear } from "./store-year.fixture.js";

/**
 * Batch 77 (v15 b76 live, DEMO Store 2 Dec 1, TEST-only data with the shapes v15 sent).
 *
 * Settlement said "Cash rounding −$0.22" under Net cash $31.50 where the drawer held −$0.04 of
 * rounding: 9 table rounds of $7.77 were taken in cash as $7.75 (−$0.02 each), cancelled when the
 * guests left and given back $7.75 the same day. Their payments' −$0.18 counted in Settlement, but
 * the matching rounding of the give-backs did not, because Settlement took the refunds' rounding
 * from Reports and Reports lists those orders apart with no refunds.
 */
beforeEach(() => pinFixtureYear());
afterEach(() => setLanguageForTest("en"));

const cad = (count: number, amountMinor: string) => ({ count, amountMinor, currencyCode: "CAD" });
const dec1 = {
  ...settlementViewFixture(),
  cash: {
    received: cad(13, "10125"),
    tipMinor: "0",
    roundingMinor: "-22",
    refunded: cad(9, "6975"),
    takenBack: cad(0, "0"),
    paperSlipDifference: cad(0, "0"),
    netMinor: "3150",
    recordedAfterOutageCount: 0,
  },
  reportsLeftOut: [
    {
      channel: "Cash",
      orderCount: 9,
      amountMinor: "6975",
      cashRoundingMinor: "-18",
      currencyCode: "CAD",
    },
  ],
};
const render = (view: unknown, refundRoundingMinor: string | null) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <SettlementReport
        view={parseSettlementView(view)}
        cashRefundRoundingMinor={refundRoundingMinor}
      />
    </MemoryRouter>,
  );
const netCashDetail = (html: string) => {
  const start = html.indexOf('class="store-card settlement__cash"');
  return html
    .slice(start, html.indexOf("</section>", start))
    .replace(/<[^>]+>/gu, " ")
    .replace(/\s+/gu, " ");
};

describe("b77: Settlement's cash rounding with orders cancelled and given back the same day", () => {
  it("takes the rounding those orders handed back off the payments' rounding", () => {
    const view = parseSettlementView(dec1);
    if (!view.cash) throw new Error("cash");
    // Reports: no refunds in its Cash channel, so no refunds' rounding.
    expect(netCashRoundingMinor(view.cash, "0", view.reportsLeftOut)).toBe("-4");
    // A day with an ordinary cash refund too (−$0.02 handed back on it, as Reports says).
    expect(netCashRoundingMinor(view.cash, "-2", view.reportsLeftOut)).toBe("-2");
    // Nothing listed apart: the b76 rule.
    expect(netCashRoundingMinor(view.cash, "-2", [])).toBe("-20");
    // Not known what Reports lists apart: never a figure that may leave it out.
    expect(netCashRoundingMinor(view.cash, "0", null)).toBeNull();
    expect(netCashRoundingMinor(view.cash, "0", undefined)).toBeNull();
    // An older server that does not say the rounding of what it lists apart.
    const older = parseSettlementView({
      ...dec1,
      reportsLeftOut: [
        { channel: "Cash", orderCount: 9, amountMinor: "6975", currencyCode: "CAD" },
      ],
    });
    if (!older.cash) throw new Error("cash");
    expect(netCashRoundingMinor(older.cash, "0", older.reportsLeftOut)).toBeNull();
    // Card machine and online left out: no rounding, and nothing taken off.
    expect(
      netCashRoundingMinor(view.cash, "0", [
        {
          channel: "CardMachine",
          orderCount: 1,
          amountMinor: "396",
          cashRoundingMinor: "0",
          currencyCode: "CAD",
        },
      ]),
    ).toBe("-22");
  });

  it("refuses a rounding the server says off cash", () => {
    expect(() =>
      parseSettlementView({
        ...dec1,
        reportsLeftOut: [
          {
            channel: "CardMachine",
            orderCount: 1,
            amountMinor: "396",
            cashRoundingMinor: "-2",
            currencyCode: "CAD",
          },
        ],
      }),
    ).toThrow();
  });

  it("Settlement says −$0.04 under Net cash $31.50, as Reports does", () => {
    const words = netCashDetail(render(dec1, "0"));
    expect(words).toContain("Net cash $31.50 Cash rounding −$0.04");
    expect(words).not.toContain("−$0.22");
    setLanguageForTest("zh-Hans");
    expect(netCashDetail(render(dec1, "0"))).toContain("现金取整 −$0.04");
  });
});
