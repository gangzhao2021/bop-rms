import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CurrentOrderLines, roundPaymentWaits } from "./CurrentOrderQueuePage.js";
import { parseCurrentOrderDetail } from "./current-order-queue-client.js";
import { parseDiningProgress } from "./dining-progress-client.js";
import { readyToServe } from "./dining-serve-ready.js";
import { setLanguageForTest } from "./i18n/i18n.js";
import { PhonePaymentStoppedContext } from "./StaffRoundPaymentAction.js";
import {
  comboPartServable,
  comboPartStateText,
  DiningRoundsContext,
  roundServedCount,
  roundStateText,
  servedNow,
  submittedText,
  withConfirmedServes,
  type DiningRoundsProgress,
} from "./DiningRounds.js";

const id = (n: number) => `01909968-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
const money = (amountMinor: string) => ({ amountMinor, currencyCode: "CAD" });
const line = (n: number, round: number, name: string, subtotal: string) => ({
  orderItemReference: id(200 + n),
  orderBatchReference: id(90 + round),
  name,
  options: n === 1 ? [{ name: "Less spicy", quantity: 1 }] : [],
  quantity: 1,
  customerNote: null,
  unitPrice: money(subtotal),
  subtotal: money(subtotal),
  discount: money("0"),
  tax: money("0"),
  fee: money("0"),
  total: money(subtotal),
  canCancel: false,
  cancellation: null,
});
const batch = (round: number, submittedAt: string) => ({
  orderBatchReference: id(90 + round),
  sequence: round,
  submittedAt,
  acceptanceStatus: "Accepted",
  canRequestAcceptance: false,
  canCancel: false,
  staffCancellation: null,
  canCancelItems: false,
});
const detail = parseCurrentOrderDetail(
  {
    screenId: "OPS-ORDER-DETAIL",
    pickupContact: null,
    order: {
      orderReference: id(1),
      orderNumber: "ORD-1002",
      orderType: "DineIn",
      sourceChannel: "Qr",
      submittedAt: "2026-10-26T23:00:00.000Z",
      observedAt: "2026-10-26T23:30:00.000Z",
      initialBatchReference: id(91),
      batches: [batch(1, "2026-10-26T23:00:00.000Z"), batch(2, "2026-10-26T23:20:00.000Z")],
      canRequestAcceptance: false,
      unfulfillable: null,
      pickupNotCollected: false,
      acceptBy: null,
      awaitingPayment: false,
      currentPhase: "InProgress",
      currentVersion: 5,
    },
    lines: {
      items: [
        line(1, 1, "TEST beef noodles", "1800"),
        line(2, 1, "TEST green tea", "400"),
        line(3, 2, "TEST dumplings", "1200"),
        line(4, 2, "TEST spring rolls", "900"),
      ],
      totals: {
        subtotal: money("4300"),
        discount: money("0"),
        tax: money("0"),
        fee: money("0"),
        total: money("4300"),
      },
    },
  },
  id(1),
);
const progressItem = (
  n: number,
  round: number,
  name: string,
  phase: string,
  delivered = 0,
  extra: Record<string, unknown> = {},
) => ({
  orderItemReference: id(200 + n),
  orderBatchReference: id(90 + round),
  displayName: name,
  batchSequence: round,
  itemOrdinal: n,
  phase,
  orderedQuantity: 1,
  deliveredQuantity: delivered,
  remainingQuantity: 1 - delivered,
  itemServiceVersion: 1,
  ...extra,
});
const progress = (items: unknown[], extra: Record<string, unknown> = {}) =>
  parseDiningProgress(
    {
      orderReference: id(1),
      tableLabel: "T1",
      sessionVersion: 2,
      diningSessionReference: id(55),
      sessionPhase: "Active",
      tableAssignmentVersion: 3,
      closureStatus: "Open",
      closureVersion: 0,
      currentOrderVersion: 5,
      orderVersion: 5,
      phase: "InProgress",
      observedAt: "2026-10-26T23:30:00.000Z",
      items,
      ...extra,
    },
    id(1),
  );
const context = (view: ReturnType<typeof progress> | null): DiningRoundsProgress => ({
  view,
  unavailable: null,
  busy: false,
  retrying: new Set(),
  serveItem: () => undefined,
  serveRound: () => undefined,
  serveComboPart: () => undefined,
  chaseItem: () => undefined,
});
const text = (html: string) =>
  html
    .replaceAll("<!-- -->", "")
    .replaceAll("&#x27;", "'")
    .replace(/<[^>]+>/gu, " ")
    .replace(/\s+/gu, " ");
const render = (view: ReturnType<typeof progress> | null) =>
  renderToStaticMarkup(
    <DiningRoundsContext.Provider value={context(view)}>
      <CurrentOrderLines
        lines={detail.lines}
        rounds={{
          batches: detail.order.batches,
          timeZone: "America/Toronto",
          today: "2026-10-26",
        }}
      />
    </DiningRoundsContext.Provider>,
  );

describe("Orders v3: a table's order read round by round (Owner 2026-10-26)", () => {
  const busy = progress([
    progressItem(1, 1, "TEST beef noodles", "Fulfilled", 1),
    progressItem(2, 1, "TEST green tea", "Ready"),
    progressItem(3, 2, "TEST dumplings", "InProgress"),
    progressItem(4, 2, "TEST spring rolls", "Ready"),
  ]);

  it("lists each round's own dishes with when it was sent and its amount", () => {
    const html = render(null);
    const sections = html.split('class="order-round order-round--lines"').slice(1);
    expect(sections).toHaveLength(2);
    expect(text(sections[0] ?? "")).toContain("Round 1 19:00");
    expect(text(sections[0] ?? "")).toContain("TEST beef noodles");
    expect(text(sections[0] ?? "")).toContain("Less spicy");
    expect(text(sections[0] ?? "")).toContain("$22.00");
    expect(text(sections[0] ?? "")).not.toContain("TEST dumplings");
    expect(text(sections[1] ?? "")).toContain("Round 2 19:20");
    expect(text(sections[1] ?? "")).toContain("TEST spring rolls");
    expect(text(sections[1] ?? "")).toContain("$21.00");
    // The order's totals stay once, after the rounds; no switch to open the progress.
    expect(html.match(/order-lines-totals/gu)).toHaveLength(1);
    expect(html).not.toContain("View serving progress");
    expect(html).not.toContain("<h3>Items</h3>");
  });

  it("shows each round's serving count and state, and each dish's state, always", () => {
    const html = text(render(busy));
    expect(html).toContain("Served 1/2");
    expect(html).toContain("Served 0/2");
    expect(html).toContain("Being made · 1 ready to serve");
    expect(html).toContain("Served");
    expect(html).toContain("Ready to serve");
    expect(html).toContain("Being made");
    expect(roundServedCount(busy.items, 1)).toEqual({ served: 1, ordered: 2 });
    expect(roundStateText(busy.items, 1)).toBe("1 ready to serve");
    expect(
      roundStateText(progress([progressItem(1, 1, "TEST beef noodles", "Fulfilled", 1)]).items, 1),
    ).toBe("All served");
  });

  it("serves in one tap, with no confirmation box: 'Served' on a ready dish, 'All served' on a round", () => {
    const html = render(busy);
    // One "Served" per ready dish, named for screen readers.
    expect(html.match(/class="dining-round-item__serve"/gu)).toHaveLength(2);
    expect(html).toContain('aria-label="Mark 1 × TEST green tea served"');
    expect(html).not.toContain('type="checkbox"');
    expect(html).not.toContain("<dialog");
    // A round with one ready dish needs no round button; two ready → "All served".
    expect(html).not.toContain("dining-round__serve-all");
    const allReady = render(
      progress([
        progressItem(1, 1, "TEST beef noodles", "Ready"),
        progressItem(2, 1, "TEST green tea", "Ready"),
        progressItem(3, 2, "TEST dumplings", "Ready"),
        progressItem(4, 2, "TEST spring rolls", "InProgress"),
      ]),
    );
    expect(text(allReady)).toContain("All served");
    expect(allReady.match(/class="dining-round__serve-all"/gu)).toHaveLength(1);
  });

  it("serves a table checking out (DEC-DINE-IN-PAY-LATER), never a closed one", () => {
    const closing = progress(
      [
        progressItem(1, 1, "TEST beef noodles", "Ready"),
        progressItem(2, 1, "TEST green tea", "Ready"),
      ],
      { sessionPhase: "Closing" },
    );
    expect(render(closing)).toContain("dining-round-item__serve");
    expect(render(closing)).toContain("dining-round__serve-all");
    expect(readyToServe(closing)).toHaveLength(2);
    for (const extra of [{ sessionPhase: "Closed" }]) {
      const view = progress(
        [
          progressItem(1, 1, "TEST beef noodles", "Ready"),
          progressItem(2, 1, "TEST green tea", "Ready"),
        ],
        extra,
      );
      const html = render(view);
      expect(html).not.toContain("dining-round-item__serve");
      expect(html).not.toContain("dining-round__serve-all");
      expect(readyToServe(view)).toEqual([]);
    }
  });

  it("never offers a dish the kitchen is remaking (WP-2423 2026-10-18)", () => {
    const view = progress([
      progressItem(1, 1, "TEST beef noodles", "Ready", 0, { remakingQuantity: 1 }),
      progressItem(2, 1, "TEST green tea", "Ready"),
    ]);
    const html = text(render(view));
    expect(html).toContain("Being remade");
    expect(html).toContain("Remaking — don't serve it until the kitchen marks the remake done.");
    expect(readyToServe(view).map((item) => item.displayName)).toEqual(["TEST green tea"]);
    expect(render(view)).not.toContain('aria-label="Mark 1 × TEST beef noodles served"');
  });
});

describe("v15 batch-5: an unpaid round's dishes say what they wait for", () => {
  it("a staff round waits for the card machine, a guest round for the guest, a paid one for staff", () => {
    const [first, second] = detail.order.batches;
    const unpaid = (round: typeof second, staff: boolean) => ({
      ...(round as NonNullable<typeof second>),
      acceptanceStatus: "NotAccepted" as const,
      paymentDue: { status: "Awaiting" as const, cancelsAt: "2026-10-26T23:50:00.000Z" },
      staffRound: staff
        ? { recordedAfterOutage: false, paidOnCardMachine: null, amountDueMinor: null }
        : null,
    });
    const waiting = progress([
      progressItem(1, 1, "TEST beef noodles", "Submitted"),
      progressItem(2, 1, "TEST green tea", "Submitted"),
      progressItem(3, 2, "TEST dumplings", "Submitted"),
      progressItem(4, 2, "TEST spring rolls", "Submitted"),
    ]);
    const html = (batches: readonly unknown[]) =>
      text(
        renderToStaticMarkup(
          <DiningRoundsContext.Provider value={context(waiting)}>
            <CurrentOrderLines
              lines={detail.lines}
              rounds={{
                batches: batches as typeof detail.order.batches,
                timeZone: "America/Toronto",
                today: "2026-10-26",
              }}
            />
          </DiningRoundsContext.Provider>,
        ),
      );
    const staffRound = html([first, unpaid(second, true)]);
    const sections = staffRound.split("Round 2");
    expect(sections[1]).toContain("Waiting for card-machine payment");
    expect(sections[1]).not.toContain("Waiting for staff");
    // Round 1 here is paid and waits for staff to accept it.
    expect(sections[0]).toContain("Waiting for staff");
    expect(html([first, unpaid(second, false)]).split("Round 2")[1]).toContain(
      "Waiting for the guest to pay",
    );
    expect(roundStateText(waiting.items, 2, false, "CardMachine")).toBe(
      "Waiting for card-machine payment",
    );
  });
});

describe("batch 80 (b78 live, DEMO Store 2): a round whose phone payment staff stopped", () => {
  const [first, second] = detail.order.batches;
  const unpaid = (paymentDue: Record<string, unknown> | null) => ({
    ...(second as NonNullable<typeof second>),
    acceptanceStatus: "NotAccepted" as const,
    paymentDue,
    staffRound: null,
  });
  const waiting = progress([
    progressItem(1, 1, "TEST beef noodles", "Accepted"),
    progressItem(2, 1, "TEST green tea", "Accepted"),
    progressItem(3, 2, "TEST dumplings", "Submitted"),
    progressItem(4, 2, "TEST spring rolls", "Submitted"),
  ]);
  const html = (
    paymentDue: Record<string, unknown> | null,
    sets: { failed?: boolean; server?: boolean; here?: boolean } = {},
  ) =>
    text(
      renderToStaticMarkup(
        <PhonePaymentStoppedContext.Provider
          value={{
            stopped: new Set(sets.here === true ? [id(92)] : []),
            onStopped: () => undefined,
          }}
        >
          <DiningRoundsContext.Provider value={context(waiting)}>
            <CurrentOrderLines
              lines={detail.lines}
              failedPaymentBatches={new Set(sets.failed === true ? [id(92)] : [])}
              phoneStoppedBatches={new Set(sets.server === true ? [id(92)] : [])}
              rounds={{
                batches: [first, unpaid(paymentDue)] as unknown as typeof detail.order.batches,
                timeZone: "America/Toronto",
                today: "2026-10-26",
              }}
            />
          </DiningRoundsContext.Provider>
        </PhonePaymentStoppedContext.Provider>,
      ),
    ).split("Round 2")[1] ?? "";
  const count = (haystack: string, needle: string) => haystack.split(needle).length - 1;
  const failed = { status: "Failed", cancelsAt: "2026-10-26T23:50:00.000Z" };
  const stopped = "Taking payment at the table · don't prepare yet";

  it("as the server records it: never 'Waiting for the guest to pay', and each dish says it once", () => {
    const round = html({ ...failed, phonePaymentStopped: true }, { failed: true, server: true });
    expect(round).not.toContain("Waiting for the guest to pay");
    // The round's state line, then one line on each of its two dishes.
    expect(count(round, stopped)).toBe(3);
  });

  it("right after Stop here, before the order is read again", () => {
    // The server's read still says the guest may pay (not failed yet, not marked stopped).
    const round = html(
      { status: "Awaiting", cancelsAt: "2026-10-26T23:50:00.000Z" },
      { here: true },
    );
    expect(round).not.toContain("Waiting for the guest to pay");
    expect(count(round, stopped)).toBe(3);
    // Once the round is paid it is no longer being taken at the table.
    expect(html(null, { here: true })).not.toContain("Taking payment at the table");
  });

  it("a guest round not stopped still waits for the guest; a failed one still says so", () => {
    expect(html({ status: "Awaiting", cancelsAt: "2026-10-26T23:50:00.000Z" })).toContain(
      "Waiting for the guest to pay",
    );
    const failedRound = html(failed, { failed: true });
    expect(failedRound).toContain("Payment failed · don't prepare");
    expect(failedRound).not.toContain("Taking payment at the table");
  });

  it("reads the same in Chinese, with one wording for 'don't prepare yet'", () => {
    setLanguageForTest("zh-Hans");
    try {
      expect(submittedText("AtTable")).toBe("在桌边收款 · 先不要制作");
      const waits = roundPaymentWaits(
        [
          { ...unpaid({ ...failed, phonePaymentStopped: true }) },
          { ...unpaid(failed), sequence: 3, orderBatchReference: id(93) },
          { ...unpaid(failed), sequence: 4, orderBatchReference: id(94) },
        ] as unknown as Parameters<typeof roundPaymentWaits>[0],
        new Set([id(94)]),
      );
      expect([...waits]).toEqual([
        [2, "AtTable"],
        [3, "Guest"],
        [4, "AtTable"],
      ]);
    } finally {
      setLanguageForTest("en");
    }
  });
});

describe("WP-2423 item 8 ⑦: chasing a dish with the kitchen", () => {
  const items = () => [
    progressItem(1, 1, "TEST beef noodles", "InProgress", 0, {
      chase: { count: 2, lastChasedAt: "2026-10-26T23:20:00.000Z" },
    }),
    progressItem(2, 1, "TEST green tea", "Ready"),
    progressItem(3, 1, "TEST dumplings", "Fulfilled", 1),
  ];
  it("offers Chase only on dishes still being made, while the store has chasing on", () => {
    const on = render(progress(items(), { chaseDish: true }));
    expect(on).toContain('aria-label="Chase TEST beef noodles with the kitchen"');
    expect(on).not.toContain('aria-label="Chase TEST green tea with the kitchen"');
    expect(on).not.toContain('aria-label="Chase TEST dumplings with the kitchen"');
    // Not accepted yet: no kitchen work exists, so there is nothing to hurry.
    const waiting = render(
      progress([progressItem(4, 1, "TEST soup", "Submitted")], { chaseDish: true }),
    );
    expect(waiting).not.toContain('aria-label="Chase TEST soup with the kitchen"');
    expect(
      render(progress([progressItem(4, 1, "TEST soup", "Accepted")], { chaseDish: true })),
    ).toContain('aria-label="Chase TEST soup with the kitchen"');
    expect(text(on)).toContain("Chased 2 times");
    const off = render(progress(items()));
    expect(off).not.toContain("with the kitchen");
  });
  it("refuses a malformed chase count", () => {
    expect(() =>
      progress([
        progressItem(1, 1, "TEST beef noodles", "InProgress", 0, {
          chase: { count: 0, lastChasedAt: "2026-10-26T23:20:00.000Z" },
        }),
      ]),
    ).toThrow();
  });
});

describe("WP-2423 item 8 ⑤ decision 4: which phone sent each round", () => {
  it("labels a guest round with its phone (numbered in join order); none when unknown", () => {
    const [first, second] = detail.order.batches;
    const html = renderToStaticMarkup(
      <DiningRoundsContext.Provider value={context(null)}>
        <CurrentOrderLines
          lines={detail.lines}
          rounds={{
            batches: detail.order.batches,
            timeZone: "America/Toronto",
            today: "2026-10-26",
            phones: new Map([
              [first?.orderBatchReference ?? "", 2],
              [second?.orderBatchReference ?? "", null],
            ]),
          }}
        />
      </DiningRoundsContext.Provider>,
    );
    const sections = html.split('class="order-round order-round--lines"').slice(1);
    expect(text(sections[0] ?? "")).toContain("Round 1 · Phone 2");
    expect(text(sections[1] ?? "")).not.toContain("Phone");
  });
});

describe("a combo's dishes read as the combo until the kitchen finishes each", () => {
  const part = (done = false, served = false) => ({ done, served });
  const item = (phase: string, remakingQuantity = 0) => ({ phase, remakingQuantity }) as never;
  it("never says Being made before the kitchen has them", () => {
    expect(comboPartStateText(item("Submitted"), part(), 0)).toBe("Waiting for staff");
    expect(comboPartStateText(item("Accepted"), part(), 0)).toBe("Sent to the kitchen");
    expect(comboPartStateText(item("InProgress"), part(), 0)).toBe("Being made");
  });
  it("a dish done reads ready to serve, and is said to be served when it is", () => {
    expect(comboPartStateText(item("InProgress"), part(true), 0)).toBe("Ready to serve");
    expect(comboPartStateText(item("Ready"), part(), 1)).toBe("Ready to serve");
    expect(comboPartStateText(item("Ready"), part(true, true), 0)).toBe("Served");
    expect(comboPartStateText(item("Fulfilled"), part(), 0)).toBe("Served");
  });
  it("a cancelled or refused combo's dishes say so, whatever they read before", () => {
    expect(comboPartStateText(item("Cancelled"), part(), 0)).toBe("Cancelled");
    expect(comboPartStateText(item("Rejected"), part(true), 0)).toBe("Not accepted");
  });
  it("a dish being remade is never offered to serve", () => {
    expect(comboPartStateText(item("Ready", 1), part(true), 0)).toBe("Being remade");
    expect(comboPartServable(item("Ready", 1), part(true))).toBe(false);
  });
  it("a dish the kitchen does not prepare waits for acceptance, then can be handed over", () => {
    // It reads done from the kitchen's rule; the round being accepted is what makes it true.
    expect(comboPartStateText(item("Submitted"), part(true), 0)).toBe("Waiting for staff");
    expect(comboPartServable(item("Submitted"), part(true))).toBe(false);
    expect(comboPartStateText(item("Accepted"), part(true), 0)).toBe("Ready to serve");
    expect(comboPartServable(item("Accepted"), part(true))).toBe(true);
    expect(comboPartServable(item("Accepted"), part(true, true))).toBe(false);
  });
});

// v15 b12 live: Mark served answered 200 but the round kept "Ready to serve · Served 0/1" for
// 5–10 s under load, which invites a second tap.
describe("b13: a serve the server confirmed shows at once and stays over a lagging reread", () => {
  const ready = progress([progressItem(1, 1, "TEST noodles", "Ready")]);
  it("shows the dish served as soon as the answer is confirmed", () => {
    const now = servedNow(ready, [{ orderItemReference: id(201), quantity: 1 }]);
    expect(now.items[0]).toMatchObject({
      phase: "Fulfilled",
      deliveredQuantity: 1,
      remainingQuantity: 0,
    });
    expect(roundServedCount(now.items, 1)).toEqual({
      served: 1,
      ordered: 1,
    });
    expect(readyToServe(now)).toEqual([]);
    // Nothing else changes; never more than was left.
    expect(servedNow(ready, [{ orderItemReference: id(999), quantity: 1 }])).toBe(ready);
    expect(servedNow(ready, [{ orderItemReference: id(201), quantity: 5 }]).items[0]).toMatchObject(
      { deliveredQuantity: 1, remainingQuantity: 0 },
    );
  });
  it("keeps it over an older reread for a while, then the server's progress stands", () => {
    const confirmed = new Map([[id(201), { delivered: 1, until: 1_000 }]]);
    // The reread has not caught up yet: still shown served.
    expect(withConfirmedServes(ready, confirmed, 500).items[0]?.phase).toBe("Fulfilled");
    expect(confirmed.size).toBe(1);
    // The reread has it: the entry goes.
    const caughtUp = progress([progressItem(1, 1, "TEST noodles", "Fulfilled", 1)]);
    expect(withConfirmedServes(caughtUp, confirmed, 600)).toBe(caughtUp);
    expect(confirmed.size).toBe(0);
    // Too long without the server having it: the server's progress is shown as it is.
    const stale = new Map([[id(201), { delivered: 1, until: 1_000 }]]);
    expect(withConfirmedServes(ready, stale, 1_001)).toBe(ready);
    expect(stale.size).toBe(0);
  });
});
