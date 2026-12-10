import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setLanguageForTest } from "./i18n/i18n.js";
import { SettlementReport } from "./SettlementPage.js";
import { parseSettlementView } from "./settlement-client.js";
import { settlementViewFixture } from "./settlement.fixtures.js";
import { pinFixtureYear } from "./store-year.fixture.js";

/**
 * Batch 80 (v15 b78 live, DEMO Store 2 Dec 9, TEST-only figures): the note on what Reports lists
 * apart for Cash sat under the Online totals, above the Card machine heading, so staff checking
 * the drawer in the Cash block did not see why Cash refunds differ from Reports. Each payment
 * method's note now sits in that method's own block.
 */
beforeEach(() => pinFixtureYear());
afterEach(() => setLanguageForTest("en"));

const cad = (count: number, amountMinor: string) => ({ count, amountMinor, currencyCode: "CAD" });
const day = {
  ...settlementViewFixture(),
  cardMachine: {
    taken: cad(4, "6019"),
    tipMinor: "0",
    recordedAfterOutageCount: 0,
    refunded: cad(1, "1200"),
  },
  cash: {
    received: cad(2, "1550"),
    tipMinor: "0",
    roundingMinor: "0",
    refunded: cad(2, "1550"),
    netMinor: "0",
    recordedAfterOutageCount: 0,
  },
  reportsLeftOut: [
    { channel: "Online", orderCount: 3, amountMinor: "4239", currencyCode: "CAD" },
    { channel: "CardMachine", orderCount: 1, amountMinor: "1200", currencyCode: "CAD" },
    {
      channel: "Cash",
      orderCount: 1,
      amountMinor: "775",
      cashRoundingMinor: "0",
      currencyCode: "CAD",
    },
  ],
};
const html = () =>
  renderToStaticMarkup(
    <MemoryRouter>
      <SettlementReport view={parseSettlementView(day)} cashRefundRoundingMinor="0" />
    </MemoryRouter>,
  );
const block = (markup: string, className: string) => {
  const start = markup.indexOf(`class="store-card ${className}"`);
  expect(start).toBeGreaterThan(-1);
  return markup.slice(start, markup.indexOf("</section>", start));
};
const text = (markup: string) =>
  markup
    .replace(/<[^>]+>/gu, " ")
    .replace(/&#x27;/gu, "'")
    .replace(/\s+/gu, " ");

describe("b80: each Reports note sits in its own payment method's block", () => {
  it("puts the Cash note under Cash and the Card machine note under Card machine", () => {
    const markup = html();
    const cash = text(block(markup, "settlement__cash"));
    expect(cash).toContain(
      "Reports lists 1 order ($7.75) taken and given back the same day on a separate line, so its Cash taken and refunded each read $7.75 less than here. Net taken is the same.",
    );
    expect(cash).not.toContain("$42.39");
    const card = text(block(markup, "settlement__card-machine"));
    expect(card).toContain("so its Card machine taken and refunded each read $12.00 less");
    expect(card).not.toContain("$7.75");
    // The Online note stays right after the Online totals, before the Card machine block.
    const online = markup.indexOf('data-channel="Online"');
    expect(online).toBeGreaterThan(-1);
    expect(online).toBeLessThan(markup.indexOf('class="store-card settlement__card-machine"'));
    expect(markup.split('class="bop-muted settlement__reports-gap"')).toHaveLength(4);
    // Figures unchanged.
    expect(cash).toContain("Cash received $15.50");
    expect(cash).toContain("Cash refunds $15.50");
  });

  it("says the same in Chinese, in the Cash block", () => {
    setLanguageForTest("zh-Hans");
    expect(text(block(html(), "settlement__cash"))).toContain(
      "报表把当天收款又全部退回的 1 笔订单（$7.75）单独列为一行，所以报表的现金实收和退款都比这里少 $7.75。净实收相同。",
    );
  });

  it("keeps a method's note when its totals could not be read", () => {
    const markup = renderToStaticMarkup(
      <MemoryRouter>
        <SettlementReport view={parseSettlementView({ ...day, cash: null })} />
      </MemoryRouter>,
    );
    const status = markup.indexOf("Cash payments could not be read.");
    const note = markup.indexOf('data-channel="Cash"');
    expect(status).toBeGreaterThan(-1);
    expect(note).toBeGreaterThan(status);
  });
});
