import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { DiningSessionScreen, type DiningSessionState } from "./DiningSessionPage.js";
import { parseDiningSessionView, type DiningSessionView } from "./dining-session-client.js";
import { LanguageRoot } from "../i18n/i18n.js";

// Batch 75 (v15 b74 live, B74G A order 12): a pay-first table whose round 1 was paid on a phone
// ($5.37), round 2 taken by staff on the card machine ($8.90) and round 3 in cash ($7.77; the
// drawer took $7.75). The guests left and staff cancelled all three. Before staff recorded the cash
// given back, the cash round told the guest "The payment is being refunded to the card that paid."
// (款项正在退回付款的银行卡。) and its total read $7.77. The reply below is the real API's (the
// guest table composition and HTTP reply, apps/api/test-support/guest-table-after-cancel-http.ts,
// stage "cancelled").
const cancelledReply = {
  schemaVersion: 1,
  session: {
    tableLabel: "B73C A (TEST)",
    orderNumber: "10",
    checkedAt: "2026-12-01T17:20:00.000Z",
    paymentTiming: "PayFirst",
    rounds: [
      {
        roundNumber: 1,
        orderedBy: "You",
        submittedAt: "2026-12-01T15:15:00.000Z",
        status: "StoreCancelled",
        payment: "Refunded",
        cancelsAt: null,
        storeCancellationReason: "GuestLeft",
        items: [
          {
            displayName: "Lemon tea (TEST)",
            quantity: 1,
            servedQuantity: 0,
            cancelled: true,
            lineTotal: {
              amountMinor: "537",
              currencyCode: "CAD",
            },
            priceBeforeTax: {
              amountMinor: "475",
              currencyCode: "CAD",
            },
          },
        ],
        subtotal: {
          amountMinor: "475",
          currencyCode: "CAD",
        },
        tax: {
          amountMinor: "62",
          currencyCode: "CAD",
        },
        itemsTotal: {
          amountMinor: "537",
          currencyCode: "CAD",
        },
      },
      {
        roundNumber: 2,
        orderedBy: "AnotherGuest",
        submittedAt: "2026-12-01T15:15:00.000Z",
        status: "StoreCancelled",
        payment: "RefundPending",
        cancelsAt: null,
        storeCancellationReason: "GuestLeft",
        items: [
          {
            displayName: "Har gow (TEST)",
            quantity: 1,
            servedQuantity: 0,
            cancelled: true,
            lineTotal: {
              amountMinor: "890",
              currencyCode: "CAD",
            },
            priceBeforeTax: {
              amountMinor: "788",
              currencyCode: "CAD",
            },
          },
        ],
        subtotal: {
          amountMinor: "788",
          currencyCode: "CAD",
        },
        tax: {
          amountMinor: "102",
          currencyCode: "CAD",
        },
        itemsTotal: {
          amountMinor: "890",
          currencyCode: "CAD",
        },
        paidWith: "CardMachine",
      },
      {
        roundNumber: 3,
        orderedBy: "AnotherGuest",
        submittedAt: "2026-12-01T15:15:00.000Z",
        status: "StoreCancelled",
        payment: "RefundPending",
        cancelsAt: null,
        storeCancellationReason: "GuestLeft",
        items: [
          {
            displayName: "BBQ pork buns (TEST)",
            quantity: 1,
            servedQuantity: 0,
            cancelled: true,
            lineTotal: {
              amountMinor: "777",
              currencyCode: "CAD",
            },
            priceBeforeTax: {
              amountMinor: "688",
              currencyCode: "CAD",
            },
          },
        ],
        subtotal: {
          amountMinor: "688",
          currencyCode: "CAD",
        },
        tax: {
          amountMinor: "89",
          currencyCode: "CAD",
        },
        itemsTotal: {
          amountMinor: "777",
          currencyCode: "CAD",
        },
        paidWith: "Cash",
        cashRounding: {
          amountMinor: "-2",
          currencyCode: "CAD",
        },
      },
    ],
    summary: {
      paid: {
        amountMinor: "2202",
        currencyCode: "CAD",
      },
      refunded: {
        amountMinor: "537",
        currencyCode: "CAD",
      },
      refundPending: {
        amountMinor: "1665",
        currencyCode: "CAD",
      },
      cashToGiveBack: {
        amountMinor: "775",
        currencyCode: "CAD",
      },
      cardMachineToRefund: {
        amountMinor: "890",
        currencyCode: "CAD",
      },
      due: {
        amountMinor: "0",
        currencyCode: "CAD",
      },
      ordered: {
        subtotal: {
          amountMinor: "0",
          currencyCode: "CAD",
        },
        tax: {
          amountMinor: "0",
          currencyCode: "CAD",
        },
        total: {
          amountMinor: "0",
          currencyCode: "CAD",
        },
      },
    },
  },
};

type Reply = typeof cancelledReply;
type Round = Reply["session"]["rounds"][number];
const cad = (amountMinor: string) => ({ amountMinor, currencyCode: "CAD" });
/** The same table after staff recorded the cash given back, then the card-machine refund. */
function later(cashBack: boolean, cardBack: boolean): Reply {
  const rounds = cancelledReply.session.rounds.map((round: Round, index: number) =>
    index === 2 && cashBack
      ? { ...round, payment: "Refunded" }
      : index === 1 && cardBack
        ? { ...round, payment: "Refunded" }
        : round,
  );
  const pendingCash = cashBack ? 0n : 775n,
    pendingCard = cardBack ? 0n : 890n;
  const rest: Partial<Reply["session"]["summary"]> = { ...cancelledReply.session.summary };
  delete rest.cashToGiveBack;
  delete rest.cardMachineToRefund;
  return {
    ...cancelledReply,
    session: {
      ...cancelledReply.session,
      rounds,
      summary: {
        ...rest,
        refunded: cad(String(2202n - pendingCash - pendingCard)),
        refundPending: cad(String(pendingCash + pendingCard)),
        ...(pendingCash === 0n ? {} : { cashToGiveBack: cad(String(pendingCash)) }),
        ...(pendingCard === 0n ? {} : { cardMachineToRefund: cad(String(pendingCard)) }),
        // Batch 76: the real read's cash given back from the drawer, once staff recorded it.
        ...(cashBack ? { cashGivenBack: cad("775") } : {}),
      },
    } as Reply["session"],
  };
}

const store = { storeName: "DEMO Store 2 (TEST)", serviceMode: "DineIn" as const };
function page(view: DiningSessionView, zh = false) {
  const state: DiningSessionState = { status: "ready", view, refreshing: false };
  const screen = () => (
    <MemoryRouter initialEntries={["/dine-in/session"]}>
      <DiningSessionScreen
        state={state}
        store={store}
        onRefresh={() => undefined}
        invitation={<p>INVITATION PANEL</p>}
        staffCall={<p>STAFF CALL PANEL</p>}
      />
    </MemoryRouter>
  );
  if (!zh) return renderToStaticMarkup(screen());
  const out = renderToStaticMarkup(<LanguageRoot initial="zh-Hans">{screen}</LanguageRoot>);
  renderToStaticMarkup(<LanguageRoot initial="en">{() => null}</LanguageRoot>);
  return out;
}
/** One round card's markup. */
const card = (html: string, n: number) => {
  const start = html.indexOf(`id="dining-round-${n}"`);
  const end = html.indexOf("</article>", start);
  return html.slice(start, end);
};
const text = (html: string) =>
  html
    .replace(/<[^>]+>/gu, " ")
    .replace(/&#x27;/gu, "'")
    .replace(/\s+/gu, " ");

describe("batch 75: a cancelled round says how its money goes back (v15 B74G A)", () => {
  const view = parseDiningSessionView(cancelledReply);

  it("reads how each round was taken, the cash rounding and what staff still give back", () => {
    expect(view.rounds.map((round) => round.paidWith)).toEqual([undefined, "CardMachine", "Cash"]);
    expect(view.rounds[2]?.cashRounding).toEqual(cad("-2"));
    expect(view.summary?.cashToGiveBack).toEqual(cad("775"));
    expect(view.summary?.cardMachineToRefund).toEqual(cad("890"));
  });

  it("refuses a cash rounding on a round not paid in cash, or bigger than a nickel's", () => {
    const bad = (round: Partial<Round>) => {
      const copy = structuredClone(cancelledReply);
      Object.assign(copy.session.rounds[2] as Round, round);
      return () => parseDiningSessionView(copy);
    };
    expect(bad({ paidWith: "CardMachine" })).toThrow();
    expect(bad({ cashRounding: cad("-3") })).toThrow();
    expect(bad({ cashRounding: cad("0") })).toThrow();
    const over = structuredClone(cancelledReply);
    over.session.summary.cashToGiveBack = cad("1666");
    expect(() => parseDiningSessionView(over)).toThrow();
  });

  it("before staff give it back: cash from the drawer, the card machine, never a card online", () => {
    const html = page(view);
    const cash = text(card(html, 3));
    expect(cash).toContain("Cash not given back yet");
    expect(cash).toContain("Staff give the cash back to you at your table or at the counter.");
    expect(cash).not.toContain("refunded to the card that paid");
    expect(cash).not.toContain("Refund on its way");
    // $7.77 − $0.02 = what the drawer took and gives back.
    expect(cash).toMatch(/Round total \$7\.77 Cash rounding −\$0\.02 Paid in cash \$7\.75/u);
    const machine = text(card(html, 2));
    expect(machine).toContain("Not refunded yet");
    expect(machine).toContain(
      "Staff refund this on the store's card machine, to the card that paid.",
    );
    expect(machine).not.toContain("Cash rounding");
    expect(text(card(html, 1))).toContain("The payment was refunded.");
    const total = text(html.slice(html.indexOf('aria-labelledby="dining-summary-heading')));
    expect(total).toContain("To refund on the card machine $8.90");
    expect(total).toContain("Cash to give back $7.75");
    expect(total).not.toContain("Refund on its way");
  });

  it("the same in Chinese", () => {
    const html = page(view, true);
    const cash = text(card(html, 3));
    expect(cash.replaceAll(" ", "")).toContain("付款现金尚未退还");
    expect(cash).toContain("店员会在餐桌或柜台把现金退还给您。");
    expect(cash).not.toContain("款项正在退回付款的银行卡");
    expect(cash).toMatch(/本轮合计 \$7\.77 现金取整 −\$0\.02 现金实付 \$7\.75/u);
    expect(text(card(html, 2))).toContain("店员会用店内刷卡机退回付款的银行卡。");
    expect(html).toContain("待退还现金");
    expect(html).toContain("待刷卡机退款");
  });

  it("once staff gave the cash back, then refunded on the card machine", () => {
    const cashBack = page(parseDiningSessionView(later(true, false)));
    expect(text(card(cashBack, 3))).toContain("Cash given back");
    expect(text(card(cashBack, 3))).toContain("The cash was given back.");
    expect(text(card(cashBack, 3))).toContain("Paid in cash $7.75");
    expect(cashBack).not.toContain("Cash to give back");
    expect(text(cashBack)).toContain("To refund on the card machine $8.90");
    const allBack = page(parseDiningSessionView(later(true, true)));
    expect(text(card(allBack, 2))).toContain(
      "The payment was refunded on the store's card machine.",
    );
    expect(allBack).not.toContain("To refund on the card machine");
    expect(allBack).not.toContain("Refund on its way");
  });
});

// Batch 76 (polish 68, 69, 70, 74, 75; v15 b74/b75 live, B74G A): the same table once staff had
// cancelled every round because the guests left, before they closed it. The page told the guest
// "The table was closed after your party left" while it was open, still offered "Order more from
// the menu", "Invite someone at your table" (and read Need a staff member? on every visit), said
// "Everything at this table is served or closed." of a table where nothing was served, called the
// cash given back "Refunded" and, once everything went back, "Paid so far $22.02" beside
// "Refunded $22.02".
describe("batch 76: a table whose guests left, every round cancelled", () => {
  const summaryText = (html: string) =>
    text(html.slice(html.indexOf('aria-labelledby="dining-summary-heading')));

  it("offers nothing more to order, no invitation and no staff call, and says why plainly", () => {
    for (const reply of [cancelledReply, later(true, false), later(true, true)]) {
      const html = page(parseDiningSessionView(reply));
      expect(html).not.toContain("Order more from the menu");
      expect(html).not.toContain("INVITATION PANEL");
      expect(html).not.toContain("STAFF CALL PANEL");
      for (const n of [1, 2, 3])
        expect(text(card(html, n))).toContain("Cancelled after your party left.");
      expect(html).not.toContain("The table was closed");
      expect(html).not.toContain("before this was made");
      expect(text(html)).toContain("Every order at this table was cancelled.");
      expect(html).not.toContain("served or closed");
    }
  });

  it("the same in Chinese", () => {
    const html = page(parseDiningSessionView(cancelledReply), true);
    expect(html).not.toContain("继续从菜单点单");
    for (const n of [1, 2, 3]) expect(text(card(html, n))).toContain("您这一桌离开后已取消。");
    expect(html).not.toContain("这一桌在您离开后关闭");
    expect(text(html)).toContain("这桌的所有点单都已取消。");
    expect(html).not.toContain("上齐或结束");
  });

  it("a table still ordering keeps them: one round cancelled, another in the kitchen", () => {
    const reply = structuredClone(cancelledReply);
    Object.assign(reply.session.rounds[0] as Round, { status: "Queued", payment: "Paid" });
    reply.session.rounds[0]?.items.forEach((item) => (item.cancelled = false));
    const html = page(parseDiningSessionView(reply));
    expect(html).toContain("Order more from the menu");
    expect(html).toContain("INVITATION PANEL");
    expect(html).toContain("STAFF CALL PANEL");
    expect(text(html)).not.toContain("Every order at this table was cancelled.");
  });

  it("rounds the store could not make are cancelled, but the guests can still order", () => {
    const reply = structuredClone(cancelledReply);
    reply.session.rounds.forEach((round) => (round.storeCancellationReason = "SoldOut"));
    const html = page(parseDiningSessionView(reply));
    expect(html).toContain("Order more from the menu");
    expect(html).toContain("STAFF CALL PANEL");
    expect(text(html)).toContain("Every order at this table was cancelled.");
  });

  it("the cash given back is said as that in the Table total, never as refunded", () => {
    const view = parseDiningSessionView(later(true, false));
    expect(view.summary?.cashGivenBack).toEqual(cad("775"));
    const cashBack = summaryText(page(view));
    expect(cashBack).toContain("Refunded $5.37");
    expect(cashBack).toContain("Cash given back $7.75");
    expect(cashBack).not.toContain("Refunded $13.12");
    expect(cashBack).toContain("To refund on the card machine $8.90");
    const allBack = summaryText(page(parseDiningSessionView(later(true, true))));
    expect(allBack).toContain("Refunded $14.27");
    expect(allBack).toContain("Cash given back $7.75");
    expect(allBack).not.toContain("Refunded $22.02");
    const zh = summaryText(page(parseDiningSessionView(later(true, true)), true));
    expect(zh).toContain("已退款 $14.27");
    expect(zh).toContain("现金已退还 $7.75");
    // More cash given back than went back is refused, never shown.
    const over = later(true, false) as Reply & {
      session: { summary: { cashGivenBack?: unknown } };
    };
    over.session.summary.cashGivenBack = cad("1313");
    expect(() => parseDiningSessionView(over)).toThrow();
  });

  it("once everything went back, what the table paid after refunds is said: $0.00", () => {
    const allBack = summaryText(page(parseDiningSessionView(later(true, true))));
    expect(allBack).toContain("Paid after refunds $0.00");
    expect(allBack).not.toContain("Paid so far");
    const zh = summaryText(page(parseDiningSessionView(later(true, true)), true));
    expect(zh).toContain("退款后已付 $0.00");
    // While some is still to give back, what was paid is said as before.
    const cashBack = summaryText(page(parseDiningSessionView(later(true, false))));
    expect(cashBack).toContain("Paid so far $22.02");
    expect(cashBack).not.toContain("Paid after refunds");
  });
});
