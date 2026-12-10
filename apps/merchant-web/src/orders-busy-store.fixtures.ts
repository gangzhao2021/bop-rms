/**
 * Batch 78 (b77 live, Test Merchant 2): a synthetic first Orders page in the shape and size of a
 * busy Store's real reply — tables still seated from earlier days, open earlier-day pickups (some
 * paid online), and today's newest Orders (tables paid by card machine, cash or online, pickups
 * paid online or at the counter), with several rounds on a long table. Generated values only (no
 * real Store, order, guest or amount); shapes follow the API's Orders list reply.
 */
const id = (prefix: string, n: number) =>
  prefix + "-0000-7000-8000-" + n.toString(16).padStart(12, "0");

export interface BusyStorePageOptions {
  /** Tables seated on an earlier day and still seated (the server lists up to 50). */
  readonly seated: number;
  /** Other earlier-day Orders listed with the first page (open pickups; the server lists up to 50). */
  readonly earlierOthers: number;
  /** Today's Orders on the page (50 with a next page). */
  readonly today: number;
  /** Earlier days' unfinished Orders the page left off (absent when 0). */
  readonly notListed?: number;
  /** Today's business date (YYYY-MM-DD). */
  readonly today_date: string;
  /** The day the seated tables and open pickups were opened (YYYY-MM-DD). */
  readonly earlier_date: string;
  /** Now, as an instant (rows are submitted before it). */
  readonly now: string;
}

const dishes = [
  ["Synthetic braised noodle soup", "Large"],
  ["Synthetic pan-fried dumplings (8)", null],
  ["Synthetic stir-fried greens", "Less oil"],
  ["Synthetic house milk tea", "Half sugar, less ice"],
  ["Synthetic crispy pork belly rice", null],
  ["Synthetic mapo tofu", "Mild"],
] as const;
const summary = (n: number, orderType: "DineIn" | "Pickup") => ({
  items: [0, 1, 2].map((k) => {
    const [name, option] = dishes[(n + k) % dishes.length] ?? dishes[0];
    return { name, option, quantity: 1 + ((n + k) % 3) };
  }),
  lineCount: 3 + (n % 5),
  pickupName: orderType === "Pickup" ? "Guest " + String.fromCharCode(65 + (n % 26)) : null,
  tableLabel: orderType === "DineIn" ? "T" + (1 + (n % 30)) : null,
});
const at = (now: string, minutesAgo: number) =>
  new Date(Date.parse(now) - minutesAgo * 60_000).toISOString();

/** A round's dish lines (4 per round). */
const lines = (round: string) =>
  [1, 2, 3, 4].map((k) => round.slice(0, 9) + "000" + k + round.slice(13));
function round(
  reference: string,
  sequence: number,
  submittedAt: string,
  orderType: "DineIn" | "Pickup",
) {
  return {
    orderBatchReference: reference,
    sequence,
    submittedAt,
    acceptanceStatus: "Accepted",
    canRequestAcceptance: false,
    canCancel: false,
    staffCancellation: null,
    canCancelItems: false,
    ...(orderType === "DineIn"
      ? {
          canCancelUnpaid: false,
          paymentDue: null,
          // The round's dishes staff may still comp or take off (as a real table round lists them).
          compableItems: lines(reference),
          compedItems: [],
          unpaidRemovableItems: lines(reference),
          unpaidRemovedItems: [],
        }
      : {}),
  };
}

function order(input: {
  readonly reference: string;
  readonly batchPrefix: string;
  readonly n: number;
  readonly orderType: "DineIn" | "Pickup";
  readonly phase: "Accepted" | "Fulfilled";
  readonly businessDate: string;
  readonly submittedAt: string;
  readonly observedAt: string;
  readonly rounds: number;
  readonly earlierOpenPickup: boolean;
  readonly paidOnlineMinor: string | null;
  readonly tableBill: unknown;
}) {
  const rounds = Array.from({ length: input.rounds }, (_, k) =>
    round(id(input.batchPrefix, input.n * 16 + k), k + 1, input.submittedAt, input.orderType),
  );
  return {
    orderReference: input.reference,
    orderNumber: String(1 + (input.n % 999)),
    orderType: input.orderType,
    sourceChannel: input.orderType === "DineIn" ? "Qr" : input.n % 3 === 0 ? "Pos" : "Web",
    businessDate: input.businessDate,
    listedBusinessDate: input.businessDate,
    submittedAt: input.submittedAt,
    observedAt: input.observedAt,
    initialBatchReference: rounds[0]?.orderBatchReference,
    heldStock: null,
    earlierOpenPickup: input.earlierOpenPickup,
    readyToServeItemCount: 0,
    remakingItemCount: 0,
    kitchenPhase: null,
    canRecordCardMachinePayment: true,
    canViewPayments: true,
    summary: summary(input.n, input.orderType),
    ...(input.paidOnlineMinor === null
      ? {}
      : { paidOnline: { amountMinor: input.paidOnlineMinor, currencyCode: "CAD" } }),
    ...(input.orderType === "DineIn" ? { tableBill: input.tableBill } : {}),
    batches: rounds,
    canRequestAcceptance: false,
    unfulfillable: null,
    pickupNotCollected: false,
    acceptBy: null,
    awaitingPayment: false,
    currentPhase: input.phase,
    currentVersion: input.phase === "Accepted" ? 2 : 4,
  };
}

/** The first Orders page as the API sends it (earlier-day Orders apart from the page). */
export function busyStoreFirstPage(options: BusyStorePageOptions) {
  const observedAt = options.now;
  const earlierAt = (k: number) =>
    options.earlier_date + "T22:" + String(k % 60).padStart(2, "0") + ":00.000Z";
  // Seated tables (unpaid bill, a long table with up to 7 rounds), then open pickups (1 in 15 paid
  // online). Earlier-day Orders are older than every Order of today's page.
  const seated = Array.from({ length: options.seated }, (_, k) =>
    order({
      reference: id("01a00000", 0x1000 + k),
      batchPrefix: "01a00001",
      n: k,
      orderType: "DineIn",
      phase: "Accepted",
      businessDate: options.earlier_date,
      submittedAt: earlierAt(k),
      observedAt,
      rounds: 1 + (k % 7),
      earlierOpenPickup: false,
      paidOnlineMinor: null,
      tableBill: { totalMinor: String(4_000 + k * 137), paid: null },
    }),
  );
  const pickups = Array.from({ length: options.earlierOthers }, (_, k) =>
    order({
      reference: id("01a00000", 0x2000 + k),
      batchPrefix: "01a00002",
      n: 100 + k,
      orderType: "Pickup",
      phase: "Accepted",
      businessDate: options.earlier_date,
      submittedAt: earlierAt(k),
      observedAt,
      rounds: 1,
      earlierOpenPickup: true,
      paidOnlineMinor: k % 15 === 0 ? String(1_500 + k * 41) : null,
      tableBill: null,
    }),
  );
  // Today's newest first: tables paid by card machine, cash (rounded), online or split, and
  // pickups paid online or at the counter; one table with two rounds in three.
  const methods = ["CardMachine", "Cash", "Online", "Split"] as const;
  const today = Array.from({ length: options.today }, (_, k) => {
    const dineIn = k % 2 === 0;
    const totalMinor = String(2_000 + k * 113);
    const method = methods[k % methods.length] ?? "CardMachine";
    return order({
      reference: id("01b00000", 0x9000 - k),
      batchPrefix: "01b00001",
      n: 500 + k,
      orderType: dineIn ? "DineIn" : "Pickup",
      phase: "Fulfilled",
      businessDate: options.today_date,
      submittedAt: at(options.now, 5 + k * 4),
      observedAt,
      rounds: dineIn && k % 3 === 0 ? 2 : 1,
      earlierOpenPickup: false,
      paidOnlineMinor: !dineIn && k % 4 === 1 ? totalMinor : null,
      tableBill: dineIn
        ? {
            totalMinor,
            paid: {
              amountMinor: totalMinor,
              method,
              ...(method === "Cash" ? { roundingMinor: k % 5 < 3 ? "-2" : "2" } : {}),
              ...(method === "CardMachine" && k % 8 === 0 ? { tipMinor: "300" } : {}),
            },
          }
        : null,
    });
  });
  return {
    earlierDayItems: [...seated, ...pickups],
    items: today,
    nextAfterOrderReference:
      options.today === 50 ? (today[today.length - 1]?.orderReference ?? null) : null,
    todayOrderCount: options.today + 74,
    ...(options.notListed === undefined || options.notListed === 0
      ? {}
      : { earlierDayNotListedCount: options.notListed }),
  };
}
