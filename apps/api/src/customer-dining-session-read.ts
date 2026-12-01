import type { ConsumerTransaction } from "@bop/eventing";
import { loadDiningTeaChargeSetting } from "@rms/dining";
import { listOrderSkuLines } from "@rms/ordering";
import { listDeclaredChargeSkus } from "@rms/recipe";
import {
  GuestSessionError,
  GuestSessionService,
  createPostgresGuestSessionEntryStore,
  parseCanonicalInstant,
  parseGuestRawCredential,
  readClosedRecord,
  type GuestSession,
} from "@bop/identity";
import { createHash } from "node:crypto";
import {
  createPostgresDiningPaymentTimingStore,
  listDiningGuestStartedSessions,
  listDiningSessionTableLabels,
  listDiningSessionMergedInto,
  loadDiningParticipantMove,
} from "@rms/dining";
import { listOpenKitchenReworkItems } from "@rms/kitchen";
import {
  createOrderStatusQueryService,
  createPostgresDiningSessionOrderLookup,
  createPostgresOrderStatusProjectionStore,
  createPostgresStaffItemCancellationReader,
  createPostgresStaffOrderCancellationReader,
  listDiningOrderBatchAuthorship,
  listOrderItemPrices,
  listOrderBillOrders,
  listOrderDiningSessions,
  listStoreDiningBatchPaymentDeadlines,
  listStorePaidOrderBatches,
  listStoreUnpaidBatchCancellations,
  OrderStatusProjectionError,
  type CartQueryTransactionRunner,
  type OrderItemProgressPhase,
  createPostgresStaffDiningRoundEntryStore,
  createPostgresOrderPayLaterConfirmationStore,
  createPostgresOrderRoundStaffHoldStore,
  type OrderRoundHoldReason,
  createPostgresPayLaterItemCancellationStore,
} from "@rms/ordering";
import {
  cardMachinePaymentTakenMinor,
  createPostgresDiningTableSettlementStore,
  diningTableSplitPaidInFull,
  createPostgresCardMachinePaymentStore,
  createPostgresOrdinaryRefundPositionSource,
  createPostgresPaymentCompensationRefundPositionSource,
  createPostgresPaymentStatusStore,
  listStoreOrderBatchPaymentOutcomes,
  listStoreOrderBatchesWithOnlinePayment,
} from "@rms/payment";
import { retryTransactionConflict } from "./transaction-conflict-retry.js";
import { withFailureCause } from "./customer-failure-diagnostic.js";
import { isExpectedContention } from "./merchant-failure.js";
import type { createCustomerOrderStatusRead } from "./customer-order-status-read.js";
import { createDiningOrderDeliveryProgress } from "./dining-order-delivery-progress.js";
import { readItemCancellationRefundStatus } from "./merchant-order-item-staff-cancellation.js";
import { readDiningTableBill } from "./merchant-dining-table-checkout.js";
import {
  readCardMachineCancellationRefund,
  readStaffCancellationRefundPosition,
} from "./merchant-order-staff-cancellation.js";

/**
 * WP-2423 Q8 (Section 88 CUST-DINE-IN-SESSION): the table's shared, read-only view for a guest who
 * is a current participant of a dine-in session — each round ordered at this table, who ordered it
 * only as "you" or "another guest", where it is (kitchen, served, cancelled) and whether it was
 * paid, plus what the table has paid, had refunded and still owes. Composed from the owners' public
 * reads (Ordering status and authorship, Dining service and table label, Kitchen through delivery
 * progress, Payment outcomes and refunds); no business rule is decided here beyond presenting them.
 */

export interface CustomerMoney {
  readonly amountMinor: bigint;
  readonly currencyCode: string;
}
export type DiningStoreCancellationReason =
  "CustomerRequest" | "SoldOut" | "StoreError" | "DuplicateOrder" | "GuestLeft";
export type DiningItemPhase = OrderItemProgressPhase;

/** The published menu item and options of a dish the table ordered (public menu references). */
export interface CustomerDiningOrderAgain {
  readonly sellableReference: string;
  readonly optionSelections: readonly {
    readonly optionReference: string;
    readonly quantity: number;
  }[];
}

/** Owner facts for one dining session, as read in one transaction. References stay server-side. */
export interface CustomerDiningSessionFacts {
  readonly diningSessionReference: string;
  readonly tableLabel: string | null;
  readonly checkedAt: string;
  /** DEC-DINE-IN-PAY-LATER: how this table pays, as it was opened (absent: pay first). */
  readonly paymentTiming?: "PayFirst" | "PayLater";
  /** DEC-DINING-GUEST-TABLE-START: a guest started this table; nobody brings the dishes over. */
  readonly startedByGuest?: true;
  /**
   * WP-2423 table-move-payment: staff moved the party after this phone joined; the label of the
   * table of the latest move (the phone follows the party). A label only.
   */
  readonly movedFromTableLabel?: string;
  readonly order: null | {
    readonly orderNumber: string;
    readonly batches: readonly {
      readonly orderBatchReference: string;
      readonly submittedAt: string;
      readonly items: readonly {
        readonly orderItemReference: string;
        readonly displayName: string;
        readonly quantity: number;
        readonly lineTotal: CustomerMoney;
      }[];
    }[];
    /** Per round: submitted by the asking guest. */
    readonly authorship: ReadonlyMap<string, boolean>;
    /** WP-2423 Q7 slice 2: rounds staff entered for the table (DEC-STAFF-DINE-IN-ROUND). */
    readonly staffRounds?: ReadonlySet<string>;
    /** Per item: Ordering/Kitchen phase and Dining's served quantity. */
    readonly delivery: ReadonlyMap<
      string,
      { readonly phase: DiningItemPhase; readonly deliveredQuantity: number }
    >;
    readonly paymentOutcomes: ReadonlyMap<string, "Succeeded" | "Failed">;
    /**
     * WP-2423 M04: paid rounds the Store accepted that Ordering has not yet released to the kitchen
     * (Ordering's payment wait, accepted, no outcome). They read "Received by the store" until the
     * kitchen has them, never "Sent to the kitchen". A round with no payment wait (a table paying at
     * the end) is never in it, so its accepted dishes read as sent, as before.
     */
    readonly kitchenPending?: ReadonlySet<string>;
    readonly paymentDeadlines: ReadonlyMap<string, string>;
    /**
     * WP-2423 item 5: rounds whose payment was started (online or on the card machine). A round
     * awaiting payment with none is cancelled automatically at its deadline, and guests are told.
     */
    readonly paymentStarted?: ReadonlySet<string>;
    /**
     * DEC-DINE-IN-PAY-LATER: rounds sent to the kitchen unpaid at a table that pays once at the
     * end; they are owed (due) until the table is settled and are never cancelled for it.
     */
    readonly payLaterRounds?: ReadonlySet<string>;
    /** DEC-DINE-IN-PAY-LATER: rounds the table paid at the end, with its one payment. */
    readonly settledRounds?: ReadonlySet<string>;
    /** WP-2423 item 8 ⑤: rounds waiting for staff before the kitchen, and why. */
    readonly heldRounds?: ReadonlyMap<string, OrderRoundHoldReason>;
    /**
     * DEC-DINE-IN-PAY-LATER: the tip and cash rounding of the table's one payment (if paid).
     * Batch 58 (v15 b57 live): `refundedMinor`, what staff gave back of the table's payments
     * (cash given back, card-machine refunds and refunds to a guest's card on their way or
     * confirmed; a refused one moved nothing), Payment's own records of the table.
     */
    readonly tableSettlement?: {
      readonly tipMinor: bigint;
      readonly roundingMinor: bigint;
      readonly refundedMinor?: bigint;
    } | null;
    /**
     * Batch 74 (v15 b73 live, DEMO Store 2 order 10): what rounding the cash to the nickel moved
     * each round staff took in cash at the table by (a round's own payment, never the table's one
     * payment at the end), by round. Paid counts what the drawer took, so a round still on order
     * says its rounding and the table's figures add up.
     */
    readonly roundCashRounding?: ReadonlyMap<string, bigint>;
    /**
     * Batch 75 (v15 b74 live, B74G A): the rounds staff took at the table on the card machine or
     * in cash (a round's own payment, never the table's one payment at the end), by round. A round
     * staff cancel goes back the same way: on the machine, or from the drawer.
     */
    readonly roundTenders?: ReadonlyMap<string, CustomerRoundTender>;
    /**
     * v15 2026-11-02: a table paying at the end, from the table's bill (what the pay panel and staff
     * read), so the summary can never owe a different amount from them: still owed, what points and
     * what staff (comps, discounts) took off, tax included, and the bill's tax rounding.
     */
    readonly tableBill?: {
      readonly owedMinor: bigint;
      readonly pointsUsedMinor: bigint;
      readonly takenOffMinor: bigint;
      readonly taxRoundingMinor: bigint;
      /** Staff recorded the guests left without paying: nothing is waiting to be paid here. */
      readonly closedByStaff?: boolean;
      /** b13: the split's parts were made before the bill changed (a comp): staff split again. */
      readonly splitStale?: boolean;
      /**
       * b13 (DEC-TAX-WHOLE-RECEIPT): the whole bill as checkout and the paid bill print it — its
       * dishes before tax, what staff and points took off (before tax), the subtotal after them,
       * the tax worked out once on it, and the total — and each round's share, by round.
       */
      readonly bill?: CustomerTableBillLines;
      readonly rounds?: ReadonlyMap<string, CustomerTableBillLines>;
      /**
       * b22 (DEC-TAX-WHOLE-RECEIPT): each round's share of the bill's tax rounding, every round of
       * the bill (also one whose lines don't add up as printed), so its round total is still what
       * the bill charges for it.
       */
      readonly roundTaxRounding?: ReadonlyMap<string, bigint>;
      /** b39 review: a merged table's rounds, by round, with the table they were ordered at. */
      readonly fromTables?: ReadonlyMap<string, string>;
      /**
       * Batch 51 (v15 b50 live): rounds the bill counts as paid in full while the rest of the table
       * is still to pay — every dish of it paid by guests paying by dish, or every part holding it
       * paid. The bill's own per-round fact; a round only partly paid is never in it.
       */
      readonly paidRounds?: ReadonlySet<string>;
    };
    /**
     * WP-2423 item 8 ④ (v15 2026-10-28 a): a split bill being paid part by part — how many parts
     * there are and are paid.
     */
    readonly splitParts?: CustomerSplitParts | null;
    /**
     * Batch 60 (v15 b58/b59 known limit): rounds whose own payment (guests paying by dish, or the
     * one payment for the whole table) staff then gave back, in part or in full, by round.
     */
    readonly roundPaymentRefunds?: ReadonlyMap<string, CustomerRoundPaymentRefund>;
    /**
     * Batch 61 (v15 b60 live, CRT60 D): guests paying by dish, the rounds some guest's payment paid
     * a dish of (each settlement's lines name the rounds it paid). A round in it that is not paid
     * in full was paid in part.
     */
    readonly dishPaidRounds?: ReadonlySet<string>;
    readonly unpaidCancellations: ReadonlySet<string>;
    /**
     * v15 batch-5: of those, the rounds the guest paying for them stopped before paying ("Don't
     * pay. Put the dishes back"); their dishes went back to the table's cart.
     */
    readonly guestStoppedRounds?: ReadonlySet<string>;
    /** WP-2423 item 8 ⑦ 4b-3: the order items that are the table's per-head tea (still charged). */
    readonly teaItems?: ReadonlySet<string>;
    /** v15 2026-10-29: every order item that is the per-head tea, taken off or not. */
    readonly teaLines?: ReadonlySet<string>;
    /**
     * WP-2423 item 8b: the order items that are a charge, not a dish a guest can order: the Store's
     * per-head item, or anything staff declared "a charge, no stock ingredients". Never offered
     * again; a round of only these says so.
     */
    readonly chargeLines?: ReadonlySet<string>;
    readonly staffCancellations: ReadonlyMap<
      string,
      {
        readonly reason: DiningStoreCancellationReason;
        readonly refundedMinor: bigint;
        readonly pendingMinor: bigint;
      }
    >;
    readonly itemCancellations: readonly {
      readonly orderItemReferences: readonly string[];
      readonly refunded: boolean;
      readonly refundAmount: CustomerMoney;
      /**
       * DEC-DINE-IN-PAY-LATER: taken off a pay-later bill before the table paid — never charged,
       * so not part of what the table ordered.
       */
      readonly notCharged?: true;
      /** b39: staff took it off because it sold out (said to the guest as that). */
      readonly soldOut?: true;
    }[];
    /** WP-2423 Q26: Order items the kitchen is remaking (Kitchen's public Query). */
    readonly remakes?: ReadonlySet<string>;
    /**
     * WP-2423 item 8 ③ (Owner decision 13): per Order item, the menu item and chosen options a
     * guest adds to their own cart with "Order again" (never the note or who added it).
     */
    readonly orderAgain?: ReadonlyMap<string, CustomerDiningOrderAgain>;
    /**
     * WP-2423 D5: each item's frozen price before tax and its tax (Ordering's own order items),
     * for every shown item or absent, so the table prints item prices, subtotal, tax and total
     * like the receipt. The amounts guests pay are unchanged.
     */
    readonly itemPrices?: ReadonlyMap<
      string,
      { readonly subtotal: CustomerMoney; readonly tax: CustomerMoney }
    >;
    readonly payments: readonly {
      readonly status: "Succeeded" | "Failed";
      readonly amount: CustomerMoney | null;
    }[];
    /**
     * Payment's refund positions over every captured payment of the Order: ordinary refunds (staff
     * refunds and item cancellations) plus compensation refunds (store-cancelled rounds).
     */
    readonly refunds: { readonly confirmedMinor: bigint; readonly pendingMinor: bigint };
  };
}

export type DiningRoundStatus =
  | "AwaitingPayment"
  | "PaymentFailed"
  | "NotPaidCancelled"
  | "StoreCancelled"
  | "Received"
  | "Queued"
  | "Preparing"
  | "Ready"
  | "Serving"
  | "Served"
  /** WP-2423 item 8 ⑤: waits for staff before it goes to the kitchen (not owed yet). */
  | "WaitingForStaff";
/** Batch 75: how staff took a round at the table (absent: paid on a phone, or not yet paid). */
export type CustomerRoundTender = "CardMachine" | "Cash";
export type DiningRoundPayment =
  | "Paid"
  | "Awaiting"
  | "Failed"
  | "NotCharged"
  | "Refunded"
  | "RefundPending"
  /** DEC-DINE-IN-PAY-LATER: in the kitchen, paid with the table's bill at the end. */
  | "OnTableBill";

export interface CustomerDiningSessionView {
  readonly tableLabel: string | null;
  readonly orderNumber: string | null;
  readonly checkedAt: string;
  /** DEC-DINE-IN-PAY-LATER: PayLater — rounds go to the kitchen when sent; the table pays at the end. */
  readonly paymentTiming: "PayFirst" | "PayLater";
  /** DEC-DINING-GUEST-TABLE-START: sent only for a table a guest started. */
  readonly startedByGuest?: true;
  /** WP-2423 table-move-payment: sent only when staff moved the party after this phone joined. */
  readonly movedFromTableLabel?: string;
  readonly rounds: readonly {
    readonly roundNumber: number;
    /** WP-2423 Q7 slice 2: "Staff" for a round staff entered for the table. */
    readonly orderedBy: "You" | "AnotherGuest" | "Staff";
    readonly submittedAt: string;
    readonly status: DiningRoundStatus;
    readonly payment: DiningRoundPayment;
    /**
     * When a round whose payment failed, or (WP-2423 item 5) one with no payment started, is
     * cancelled automatically.
     */
    readonly cancelsAt: string | null;
    readonly storeCancellationReason: DiningStoreCancellationReason | null;
    /** WP-2423 item 8 ⑤: why the round waits for staff (with status WaitingForStaff). */
    readonly waitingReason?: OrderRoundHoldReason | null;
    /**
     * v15 batch-5: present (true) for a round cancelled unpaid because the guest paying for it
     * stopped before paying; its dishes went back to the table's cart.
     */
    readonly stoppedBeforePaying?: true;
    /** v15 2026-10-29: present (true) when the round is only the per-head tea staff added. */
    readonly tea?: true;
    /** b39 review: the table a merged-in round was ordered at (absent: this table's own). */
    readonly fromTable?: string;
    /** WP-2423 item 8b: present (true) when every item of the round is a charge, not a dish. */
    readonly charge?: true;
    /**
     * M41: present (true) for a paid round the store has not accepted yet; the page tells the
     * guest to let staff know when it waits (no automatic refund, Owner default 12).
     */
    readonly awaitingStore?: true;
    readonly items: readonly {
      readonly displayName: string;
      readonly quantity: number;
      readonly servedQuantity: number;
      readonly cancelled: boolean;
      readonly lineTotal: CustomerMoney;
      /** WP-2423 D5: the item's price before tax (present when every item's price is known). */
      readonly priceBeforeTax?: CustomerMoney;
      /** WP-2423 Q26: present (true) only while the kitchen is making this item again. */
      readonly beingRemade?: true;
      /**
       * b25 final: present (true) only for a dish staff took off the table's bill before it was
       * charged (with `cancelled`); the guest is told it is not charged. Absent for a dish of an
       * unpaid pay-first round and for one the kitchen refused that stays on the bill.
       */
      readonly takenOff?: true;
      /** b39: present (true) only for a dish taken off because it sold out (with `takenOff`). */
      readonly soldOut?: true;
      /**
       * M91: where this dish is — waiting for the kitchen, being made, ready or served (all of it).
       * Absent for a cancelled dish and for a charge (tea, corkage), which the kitchen never makes.
       */
      readonly progress?: "Waiting" | "Making" | "Ready" | "Served";
      /** WP-2423 item 8 ③ (decision 13): what "Order again" adds, when it can be read. */
      readonly orderAgain?: CustomerDiningOrderAgain;
    }[];
    /** WP-2423 D5: the round's items before tax and their tax (with priceBeforeTax). */
    readonly subtotal?: CustomerMoney;
    readonly tax?: CustomerMoney;
    readonly itemsTotal: CustomerMoney;
    /** b13: a round on a table's bill, as the bill prints it (after comps, tax worked once). */
    readonly bill?: CustomerBillView;
    /**
     * v15 b20: what went back for dishes of this round staff cancelled with a refund, after it was
     * paid: confirmed (`refunded`) and still on its way (`refundPending`), each present only when
     * not zero. Absent for a round the store cancelled whole (its payment says it).
     */
    readonly refunded?: CustomerMoney;
    readonly refundPending?: CustomerMoney;
    /**
     * Batch 60 (v15 b58/b59 known limit): a Paid round whose own payment staff then gave back:
     * all of it ("Full") or some of it ("Partly"). A table fact for every phone, never whose
     * payment or how much; `yourPaidAfterRefunds` only to the phone whose payment it was, when
     * that payment's refunds can be told for this round.
     */
    readonly paymentRefund?: {
      readonly state: "Partly" | "Full";
      readonly yourPaidAfterRefunds?: CustomerMoney;
    };
    /**
     * Batch 61 (v15 b60 live, CRT60 D): on a bill staff closed when the guests left, a round still
     * on it that guests paying by dish paid some of: its unpaid part is what is not charged. Absent:
     * nobody paid any of it (it is not charged at all).
     */
    readonly partlyPaid?: true;
    /**
     * Batch 75 (v15 b74 live, B74G A): staff took this round at the table on the card machine or
     * in cash. A cancelled one is refunded on the machine or given back in cash, never to "the
     * card that paid" online. Absent: paid on a phone (or not paid).
     */
    readonly paidWith?: CustomerRoundTender;
    /**
     * Batch 75: a round taken in cash, what rounding to the nickel moved it by (never zero), so
     * the round says what the drawer took and gave back ($7.77 − $0.02 = $7.75).
     */
    readonly cashRounding?: CustomerMoney;
  }[];
  /** Null until the table has ordered. Due is the item total of rounds still waiting for payment. */
  readonly summary: null | {
    readonly paid: CustomerMoney;
    /**
     * Batch 58 (v15 b57 live): once staff gave back any of the table's payments (cash, card
     * machine or a guest's card), what the table has paid after those refunds; absent before.
     * A table fact: never who was refunded or how much each one got back.
     */
    readonly paidAfterRefunds?: CustomerMoney;
    readonly refunded: CustomerMoney;
    readonly refundPending: CustomerMoney;
    /**
     * Batch 75 (v15 b74 live, B74G A): of `refundPending`, what staff still give back in cash and
     * still refund on the card machine for rounds they cancelled (each absent while nothing). The
     * rest is on its way to a card online.
     */
    readonly cashToGiveBack?: CustomerMoney;
    readonly cardMachineToRefund?: CustomerMoney;
    /**
     * Batch 76 (polish 75): of `refunded`, the cash staff gave back from the drawer for rounds
     * they took in cash at the table (absent while nothing), so the table says "Cash given back"
     * for it, never "Refunded".
     */
    readonly cashGivenBack?: CustomerMoney;
    readonly due: CustomerMoney;
    readonly closedByStaff?: true;
    /** WP-2423 item 8 ④: the table pays in parts (count, how many are paid). */
    readonly splitParts?: CustomerSplitParts;
    /** WP-2423 取舍 18: why what was paid is less than what was ordered. */
    readonly pointsUsed?: CustomerMoney;
    /**
     * v15 2026-11-02: what staff took off (comps, discounts), tax included — what the bill went
     * down by (b23: with the bill's tax cent each comp carries). Not `bill.takenOff`, the printed
     * receipt's line before tax.
     */
    readonly takenOff?: CustomerMoney;
    /** v15 2026-11-02: the bill's tax rounding (DEC-TAX-WHOLE-RECEIPT), which can be negative. */
    readonly taxRounding?: CustomerMoney;
    /**
     * b13 (DEC-TAX-WHOLE-RECEIPT): a table paying at the end, its whole bill as staff checkout and
     * the paid bill print it: one Tax line, worked out on the bill after what was taken off.
     */
    readonly bill?: CustomerBillView;
    /**
     * WP-2423 item 8 ⑦ 4b-3: the per-head tea on the bill: what one guest's tea costs, and how many;
     * item 8b: the Store's own name for it.
     */
    readonly teaCharge?: {
      readonly perGuest: CustomerMoney;
      readonly guests: number;
      readonly name: string;
    };
    /** DEC-DINE-IN-PAY-LATER: the tip and cash rounding of the table's one payment, once paid. */
    readonly tableTip?: CustomerMoney;
    readonly cashRounding?: CustomerMoney;
    /**
     * WP-2423 D5: what the table ordered (rounds never cancelled for non-payment): items before
     * tax, tax and the total including tax. Present when every item's price is known.
     */
    readonly ordered?: {
      readonly subtotal: CustomerMoney;
      readonly tax: CustomerMoney;
      readonly total: CustomerMoney;
    };
  };
}

const unavailable = (): never => {
  throw new OrderStatusProjectionError("ORDER_STATUS_DEPENDENCY_UNAVAILABLE");
};
/**
 * v15 2026-10-27: a guest of the table whose first round was just sent — the Order exists but its
 * status view is still being built (an event consumer does it, within seconds). Not "not joined":
 * the page waits a moment and reads again.
 */
/**
 * WP-2423 item 8 ⑧ (Owner decision 3): staff moved the guest's party to another table after this
 * phone joined. The phone joined the old table, so it no longer acts for the party; the guest is
 * told where the party sits now and scans that table's code to keep ordering together.
 */
export class DiningTableMovedError extends Error {
  /** `merged` (WP-2423 item 8 ⑨): staff merged the party into the party at that table. */
  constructor(
    readonly tableLabel: string,
    readonly merged = false,
  ) {
    super("the party moved to another table");
    this.name = "DiningTableMovedError";
  }
}
/**
 * Batch 41 (v15 b40 live): why the table's order is still being prepared, as a safe code for the
 * one information line. On v15 a round is written when its payment starts and Ordering's status
 * view takes it 0.3-1.1 s later (its event consumer); a read in that gap lands here.
 * - ORDER_STATUS_VIEW_NOT_BUILT: the table's first round; its order has no status view yet.
 * - ROUND_NOT_IN_STATUS_VIEW: a later round the status view has not taken yet.
 */
export type DiningOrderProcessingCause = "ORDER_STATUS_VIEW_NOT_BUILT" | "ROUND_NOT_IN_STATUS_VIEW";
export class DiningOrderStillProcessingError extends Error {
  readonly code = "DINING_ORDER_STILL_PROCESSING";
  constructor(
    readonly processingCause: DiningOrderProcessingCause = "ORDER_STATUS_VIEW_NOT_BUILT",
  ) {
    super("the table's order is still being prepared", { cause: new Error(processingCause) });
    this.name = "DiningOrderStillProcessingError";
  }
}
/**
 * v15 b17: the table changed while this read was under way (the kitchen moving a round on, its
 * status view catching up with a newer Order version within its catch-up time, or a write conflict
 * that outlasted its reruns), so its parts did not agree. Never an outage or a lasting contradiction. Nothing is wrong with the table: the page keeps what it shows and reads again shortly.
 * `cause` keeps what disagreed, as a safe code, for the one warning line.
 */
export class DiningSessionReadBusyError extends Error {
  readonly code = "DINING_SESSION_READ_BUSY";
  constructor(cause: unknown) {
    super("the table changed while it was read", { cause });
    this.name = "DiningSessionReadBusyError";
  }
}
/** The kitchen moved a round on after this read began (dining-order-preparation-progress). */
const progressChangedWhileReading = (error: unknown) =>
  error instanceof Error && error.message === "ORDER_PROGRESS_CHANGED_WHILE_READING";
/**
 * v15 b17 review: how long Ordering's status view may stay behind one Order version before that is
 * a fault, not a change being caught up. Its event consumer catches up within seconds; a staff
 * round written in a burst took 13 s. Past this the read answers unavailable (logged level 50).
 */
const PROJECTION_CATCH_UP_MS = 30_000;
/**
 * When each Order version was first seen with its status view behind it, per read service (kept
 * small: the oldest is dropped). Only says whether a lag is new or has outlasted its catch-up.
 */
export function createProjectionLagWindow(limitMs = PROJECTION_CATCH_UP_MS, capacity = 256) {
  const firstSeen = new Map<string, number>();
  return Object.freeze({
    /** True while this Order version's view has been behind for less than the catch-up time. */
    catchingUp(orderReference: string, orderVersion: number, at: string): boolean {
      const key = `${orderReference}:${orderVersion}`,
        now = Date.parse(at);
      const since = firstSeen.get(key);
      if (since === undefined) {
        if (firstSeen.size >= capacity) firstSeen.delete(firstSeen.keys().next().value as string);
        firstSeen.set(key, now);
        return true;
      }
      return now - since < limitMs;
    },
  });
}
type ProjectionLagWindow = ReturnType<typeof createProjectionLagWindow>;
const denied = (): never => {
  throw new OrderStatusProjectionError("ORDER_STATUS_PERMISSION_DENIED");
};

/** WP-2423 table-move-payment: the move line, only for a phone that joined before the move. */
const movedFrom = (facts: CustomerDiningSessionFacts) =>
  facts.movedFromTableLabel !== undefined &&
  facts.movedFromTableLabel !== null &&
  facts.movedFromTableLabel !== facts.tableLabel
    ? { movedFromTableLabel: facts.movedFromTableLabel }
    : {};

/** Pure composition of the owner facts into the customer-safe table view. */
/**
 * WP-2423 item 8 ④ / 同桌结账: a bill being paid part by part, as the table page says it. Staff's
 * split (Even, ByRounds, ByItems) has a fixed number of parts; guests paying by dish (ByGuests)
 * add a part with each payment, so there is no count to say until the bill is paid (`count`
 * null). `paid`: the payments recorded so far. Null with no split. Batch 53 (v15 b52 live): kept
 * once the bill is paid in full, so the page can say it was paid in parts (or by dish) and never
 * "paid once at the end".
 */
/** b13: a bill or round for the guest, as printed (taken off and points before tax). */
export interface CustomerBillView {
  readonly items: CustomerMoney;
  readonly takenOff: CustomerMoney;
  readonly pointsUsed: CustomerMoney;
  readonly subtotal: CustomerMoney;
  readonly tax: CustomerMoney;
  readonly total: CustomerMoney;
}
/** b13: a bill (or one round of it) as printed: before tax, taken off, after, tax, total. */
export interface CustomerTableBillLines {
  readonly itemsMinor: bigint;
  readonly takenOffMinor: bigint;
  readonly pointsMinor: bigint;
  readonly subtotalMinor: bigint;
  readonly taxMinor: bigint;
  readonly totalMinor: bigint;
}
export interface CustomerSplitParts {
  readonly count: number | null;
  readonly paid: number;
  /**
   * Batch 59 (v15 b58 live, L58R B): of the parts paid, how many staff then gave back in full
   * (their payment's refunds reach what it took). A table fact for every phone, never whose part
   * or how much anyone got back; absent when none was.
   */
  readonly refunded?: number;
}
export function customerSplitParts(
  plan: { readonly mode: string; readonly parts: readonly unknown[] } | undefined,
  settlements: readonly {
    readonly part: unknown;
    readonly settlementReference?: string;
    readonly totalMinor?: bigint;
  }[],
  /** Batch 59: what went back of each settlement (by settlementReference); absent: nothing. */
  refundedBySettlement: ReadonlyMap<string, bigint> = new Map(),
): CustomerSplitParts | null {
  if (plan === undefined || plan.mode === "Whole") return null;
  const parts = settlements.filter((settlement) => settlement.part !== null);
  const refunded = parts.filter(
    (settlement) =>
      settlement.settlementReference !== undefined &&
      settlement.totalMinor !== undefined &&
      settlement.totalMinor > 0n &&
      (refundedBySettlement.get(settlement.settlementReference) ?? 0n) >= settlement.totalMinor,
  ).length;
  return {
    count: plan.mode === "ByGuests" ? null : plan.parts.length,
    paid: parts.length,
    ...(refunded === 0 ? {} : { refunded }),
  };
}

/**
 * Batch 61 (v15 b60 live, CRT60 D): guests paying by dish (no fixed number of parts), the rounds
 * any guest's payment paid a dish of — each settlement's lines name the rounds it paid, one line
 * per round. Staff's equal parts (and the whole table's one payment) pay no round here: empty.
 */
export function customerDishPaidRounds(
  splitParts: CustomerSplitParts | null,
  settlements: readonly {
    readonly part: unknown;
    readonly lines?: readonly { readonly orderBatchReference: string }[];
  }[],
): ReadonlySet<string> {
  return new Set(
    splitParts === null || splitParts.count !== null
      ? []
      : settlements
          .filter((settlement) => settlement.part !== null)
          .flatMap((settlement) =>
            (settlement.lines ?? []).map((line) => line.orderBatchReference),
          ),
  );
}

/**
 * Batch 60 (v15 b58/b59 known limit): what staff gave back of the payment that paid a round. By
 * dish (同桌结账) each guest's payment records the rounds it paid (one line per round, the tip and
 * rounding on the last), and one payment for the whole table records every round; staff's equal
 * parts (and parts by round or by item) pay the bill, no round in particular, and say nothing here.
 */
export interface CustomerRoundPaymentRefund {
  /**
   * Full: every payment that paid this round went back in full; Partly: some of this round's money
   * provably went back (a payment for it went back in full, or one that paid only this round went
   * back in part). A payment for several rounds, only partly given back, marks no round.
   */
  readonly state: "Partly" | "Full";
  /**
   * Partly only, and only for the phone whose own payment for this round was (in part) given back:
   * what that payment came to for this round after refunds. Absent when its own payment went
   * untouched or its refund can't be tied to this round.
   */
  readonly yourPaidAfterRefundsMinor?: bigint;
}
export function customerRoundPaymentRefunds(
  plan:
    | {
        readonly mode: string;
        readonly splitPlanReference?: string;
        readonly guestParts?: readonly {
          readonly partNumber: number;
          readonly guestSessionReference: string | null;
          readonly withdrawn: unknown;
        }[];
      }
    | undefined,
  settlements: readonly {
    readonly part: { readonly splitPlanReference: string; readonly partNumber: number } | null;
    readonly settlementReference?: string;
    readonly totalMinor?: bigint;
    readonly lines?: readonly {
      readonly orderBatchReference: string;
      readonly roundMinor: bigint;
      readonly tipMinor: bigint;
      readonly roundingMinor: bigint;
    }[];
  }[],
  refundedBySettlement: ReadonlyMap<string, bigint>,
  /** The asking phone's guest Session (null: none is told its own amount). */
  guestSessionReference: string | null = null,
): ReadonlyMap<string, CustomerRoundPaymentRefund> {
  const answer = new Map<string, CustomerRoundPaymentRefund>();
  if (plan !== undefined && plan.mode !== "Whole" && plan.mode !== "ByGuests") return answer;
  const paying = settlements.filter(
    (settlement) =>
      settlement.settlementReference !== undefined &&
      settlement.totalMinor !== undefined &&
      settlement.totalMinor > 0n &&
      (settlement.lines?.length ?? 0) > 0,
  );
  const back = (settlement: (typeof paying)[number]) =>
    refundedBySettlement.get(settlement.settlementReference as string) ?? 0n;
  const mine = (settlement: (typeof paying)[number]) =>
    guestSessionReference !== null &&
    settlement.part !== null &&
    plan?.splitPlanReference === settlement.part.splitPlanReference &&
    (plan.guestParts ?? []).some(
      (part) =>
        part.partNumber === settlement.part?.partNumber &&
        part.withdrawn === null &&
        part.guestSessionReference === guestSessionReference,
    );
  const share = (settlement: (typeof paying)[number], round: string) =>
    (settlement.lines ?? [])
      .filter((line) => line.orderBatchReference === round)
      .reduce((sum, line) => sum + line.roundMinor + line.tipMinor + line.roundingMinor, 0n);
  const rounds = new Set(
    paying.flatMap((settlement) =>
      (settlement.lines ?? []).map((line) => line.orderBatchReference),
    ),
  );
  // What went back of one payment for this round, when it can be told for this round: none, all
  // of the round's share (the payment went back in full), or the refund itself when the payment
  // paid only this round. A payment for several rounds, only partly given back, can't be tied to
  // any one of them (null): its refund stays on the Table total note and the payer's receipt.
  const tied = (settlement: (typeof paying)[number], round: string): bigint | null => {
    const given = back(settlement);
    if (given === 0n) return 0n;
    const total = settlement.totalMinor as bigint;
    if (given >= total) return share(settlement, round);
    const onlyThisRound = (settlement.lines ?? []).every(
      (line) => line.orderBatchReference === round,
    );
    return onlyThisRound && share(settlement, round) === total ? given : null;
  };
  for (const round of rounds) {
    const covering = paying.filter((settlement) =>
      (settlement.lines ?? []).some((line) => line.orderBatchReference === round),
    );
    if (!covering.some((settlement) => back(settlement) > 0n)) continue;
    const full = covering.every(
      (settlement) => back(settlement) >= (settlement.totalMinor as bigint),
    );
    if (full) {
      answer.set(round, Object.freeze({ state: "Full" as const }));
      continue;
    }
    // Partly only when some of this round's money provably went back.
    if (!covering.some((settlement) => (tied(settlement, round) ?? 0n) > 0n)) continue;
    // This phone's own payments for this round: its amount after refunds only when some of them
    // went back for this round and every one's refund can be told for it. A phone whose own
    // payment went untouched reads plain "Partly refunded", never "you paid ... after refunds".
    let paid = 0n;
    let refunded = 0n;
    let told = true;
    for (const settlement of covering.filter(mine)) {
      paid += share(settlement, round);
      const given = tied(settlement, round);
      if (given === null) told = false;
      else refunded += given;
    }
    answer.set(
      round,
      Object.freeze({
        state: "Partly" as const,
        ...(told && refunded > 0n && paid >= refunded
          ? { yourPaidAfterRefundsMinor: paid - refunded }
          : {}),
      }),
    );
  }
  return answer;
}

/**
 * A table paying at the end: its payments so far and, for a split bill, what the guest's page
 * says of it. WP-2423 item 8 ④: a split bill's rounds are paid once every part is (each part is
 * a payment with its own tip and cash rounding); 同桌结账: guests paying by dish have paid once
 * their parts cover the bill, and carry no part count (one part per payment so far).
 */
export async function readCustomerTablePayments(
  transaction: Parameters<
    ReturnType<typeof createPostgresDiningTableSettlementStore>["listByOrders"]
  >[0],
  store: Pick<
    ReturnType<typeof createPostgresDiningTableSettlementStore>,
    | "listByOrders"
    | "listSplitPlans"
    | "listCashRefundsByOrders"
    | "listCardRefundsByOrders"
    | "listOnlineRefundsByOrders"
  >,
  orderReference: Parameters<
    ReturnType<typeof createPostgresDiningTableSettlementStore>["listByOrders"]
  >[1][number],
  /** Batch 60: the asking phone's guest Session, for its own payment's refunds by round. */
  guestSessionReference: string | null = null,
) {
  const tableSettlements = await store.listByOrders(transaction, [orderReference]);
  const [splitPlan] = await store.listSplitPlans(transaction, [orderReference]);
  const splitPaid =
    splitPlan !== undefined && diningTableSplitPaidInFull(splitPlan, tableSettlements);
  // Batch 58 (v15 b57 live): what staff gave back of these payments, as staff's table reads count
  // it (tableRefundedMinor): cash given back, card-machine refunds, and refunds to a guest's card
  // once approved (on its way or confirmed; one the Provider refused gave nothing back).
  // Batch 59 (v15 b58 live): and of which payment, so a part given back in full is not said paid.
  let refundedMinor = 0n;
  const refundedBySettlement = new Map<string, bigint>();
  if (tableSettlements.length > 0) {
    const orders = [orderReference];
    for (const refund of [
      ...(await store.listCashRefundsByOrders(transaction, orders)),
      ...(await store.listCardRefundsByOrders(transaction, orders)),
      ...(await store.listOnlineRefundsByOrders(transaction, orders)).filter(
        (refund) => refund.outcome?.status !== "Failed",
      ),
    ]) {
      refundedMinor += refund.amountMinor;
      refundedBySettlement.set(
        refund.settlementReference,
        (refundedBySettlement.get(refund.settlementReference) ?? 0n) + refund.amountMinor,
      );
    }
  }
  const splitParts = customerSplitParts(splitPlan, tableSettlements, refundedBySettlement);
  return {
    tableSettlements,
    splitPaid,
    splitParts,
    // Batch 61: by dish, the rounds a guest's payment paid some of.
    dishPaidRounds: customerDishPaidRounds(splitParts, tableSettlements),
    refundedMinor,
    roundPaymentRefunds: customerRoundPaymentRefunds(
      splitPlan,
      tableSettlements,
      refundedBySettlement,
      guestSessionReference,
    ),
  };
}

export function composeCustomerDiningSession(
  facts: CustomerDiningSessionFacts,
): CustomerDiningSessionView {
  const order = facts.order;
  if (order === null)
    return Object.freeze({
      tableLabel: facts.tableLabel,
      orderNumber: null,
      checkedAt: facts.checkedAt,
      paymentTiming: facts.paymentTiming ?? "PayFirst",
      ...(facts.startedByGuest === true ? { startedByGuest: true as const } : {}),
      ...movedFrom(facts),
      rounds: Object.freeze([]),
      summary: null,
    });
  const currency = order.batches[0]?.items[0]?.lineTotal.currencyCode;
  if (currency === undefined) return unavailable();
  const money = (amountMinor: bigint): CustomerMoney =>
    Object.freeze({ amountMinor, currencyCode: currency });
  const billView = (lines: CustomerTableBillLines): CustomerBillView =>
    Object.freeze({
      items: money(lines.itemsMinor),
      takenOff: money(lines.takenOffMinor),
      pointsUsed: money(lines.pointsMinor),
      subtotal: money(lines.subtotalMinor),
      tax: money(lines.taxMinor),
      total: money(lines.totalMinor),
    });
  // b26: a refund on its way on the order (for a round the kitchen refused, read in kitchenStatus).
  const orderRefundPending = order.refunds.pendingMinor > 0n;
  const itemCancellation = (orderItemReference: string) =>
    order.itemCancellations.find((entry) => entry.orderItemReferences.includes(orderItemReference));
  let due = 0n;
  // WP-2423 D5: item prices before tax only when every item has one (never a mix).
  const prices =
    order.itemPrices !== undefined &&
    order.batches.every((batch) =>
      batch.items.every((item) => {
        const price = order.itemPrices?.get(item.orderItemReference);
        return (
          price !== undefined &&
          price.subtotal.currencyCode === currency &&
          price.tax.currencyCode === currency &&
          price.subtotal.amountMinor >= 0n &&
          price.tax.amountMinor >= 0n
        );
      }),
    )
      ? order.itemPrices
      : undefined;
  const ordered = { subtotal: 0n, tax: 0n, total: 0n };
  // Batch 74: the cash rounding of the rounds still on order (a cancelled one went back whole).
  let roundsCashRounding = 0n;
  // Batch 75: what staff still give back from the drawer or refund on the machine.
  const atTablePending = { Cash: 0n, CardMachine: 0n };
  // Batch 76 (polish 75): and what staff already gave back from the drawer.
  let cashGivenBack = 0n;
  const rounds = order.batches.map((batch, index) => {
    const reference = batch.orderBatchReference;
    const mine = order.authorship.get(reference);
    if (mine === undefined || batch.items.length === 0) return unavailable();
    const unpaidCancelled = order.unpaidCancellations.has(reference);
    const staff = order.staffCancellations.get(reference);
    const tender = order.roundTenders?.get(reference);
    if (staff !== undefined && tender !== undefined) atTablePending[tender] += staff.pendingMinor;
    if (staff !== undefined && tender === "Cash") cashGivenBack += staff.refundedMinor;
    const tenderRounding = tender === "Cash" ? (order.roundCashRounding?.get(reference) ?? 0n) : 0n;
    const roundRefunded = staff !== undefined && staff.refundedMinor + staff.pendingMinor > 0n;
    // A round staff cancelled on a table paying at the end, before it paid, was never charged.
    const roundNotCharged =
      staff !== undefined &&
      !roundRefunded &&
      order.payLaterRounds?.has(reference) === true &&
      order.settledRounds?.has(reference) !== true;
    const items = batch.items.map((item) => {
      if (item.lineTotal.currencyCode !== currency) return unavailable();
      const delivery = order.delivery.get(item.orderItemReference);
      if (delivery === undefined) return unavailable();
      const cancelled =
        unpaidCancelled ||
        staff !== undefined ||
        delivery.phase === "Cancelled" ||
        delivery.phase === "Rejected" ||
        itemCancellation(item.orderItemReference) !== undefined;
      const beingRemade = !cancelled && order.remakes?.has(item.orderItemReference) === true;
      const charge =
        order.chargeLines?.has(item.orderItemReference) === true ||
        order.teaLines?.has(item.orderItemReference) === true;
      const progress =
        cancelled || charge
          ? undefined
          : delivery.deliveredQuantity >= item.quantity && !beingRemade
            ? ("Served" as const)
            : delivery.phase === "Ready" && !beingRemade
              ? ("Ready" as const)
              : delivery.phase === "InProgress" ||
                  delivery.phase === "Ready" ||
                  delivery.phase === "Fulfilled" ||
                  beingRemade
                ? ("Making" as const)
                : ("Waiting" as const);
      return Object.freeze({
        displayName: item.displayName,
        quantity: item.quantity,
        servedQuantity: cancelled ? 0 : delivery.deliveredQuantity,
        progress,
        cancelled,
        lineTotal: money(item.lineTotal.amountMinor),
        price: prices?.get(item.orderItemReference),
        phase: delivery.phase,
        beingRemade,
        // WP-2423 item 8b: a line is offered again only if it is a dish a guest can order.
        orderAgain:
          order.chargeLines?.has(item.orderItemReference) === true
            ? undefined
            : order.orderAgain?.get(item.orderItemReference),
        notCharged: itemCancellation(item.orderItemReference)?.notCharged === true,
        // b25 final: staff took this dish off the table's bill before it was charged (a take-off
        // record, or the whole round cancelled before the table paid at the end). Only these say
        // "not charged" to the guest: an unpaid pay-first round was never charged but nothing was
        // taken off a bill, and a dish the kitchen refused with no record stays on the bill.
        takenOff: itemCancellation(item.orderItemReference)?.notCharged === true || roundNotCharged,
        soldOut:
          itemCancellation(item.orderItemReference)?.notCharged === true &&
          itemCancellation(item.orderItemReference)?.soldOut === true,
        // v15 b19: staff cancelled this dish with a refund recorded (confirmed or pending).
        refundRecorded:
          (itemCancellation(item.orderItemReference)?.refundAmount.amountMinor ?? 0n) > 0n,
      });
    });
    const itemsTotal = items.reduce((sum, item) => sum + item.lineTotal.amountMinor, 0n);
    // v15 b20: the refunds recorded for this round's dishes (one record per round), each once.
    const roundRefunds = { confirmed: 0n, pending: 0n };
    if (staff === undefined)
      for (const entry of new Set(
        batch.items.map((item) => itemCancellation(item.orderItemReference)),
      )) {
        if (entry === undefined || entry.notCharged === true) continue;
        if (entry.refundAmount.amountMinor <= 0n) continue;
        if (entry.refundAmount.currencyCode !== currency) return unavailable();
        if (entry.refunded) roundRefunds.confirmed += entry.refundAmount.amountMinor;
        else roundRefunds.pending += entry.refundAmount.amountMinor;
      }
    if (roundRefunds.confirmed + roundRefunds.pending > itemsTotal) return unavailable();
    // Batch 76: a cash round's dishes go back from the drawer too.
    if (tender === "Cash") cashGivenBack += roundRefunds.confirmed;
    const subtotal = items.reduce(
      (sum, item) => sum + (item.price?.subtotal.amountMinor ?? 0n),
      0n,
    );
    const tax = items.reduce((sum, item) => sum + (item.price?.tax.amountMinor ?? 0n), 0n);
    const waiting = order.heldRounds?.get(reference) ?? null;
    // v15 b19: what the table has on order. A dish taken off before it was charged is not on it,
    // nor is a round or dish the store refunded (the refund is its own line, confirmed or
    // pending). A dish cancelled or refused by the kitchen with no refund recorded was charged and
    // stays on it, so paid − refunded − refund pending + still to pay is always Total ordered.
    // b22 (DEC-TAX-WHOLE-RECEIPT): a round on the table's bill whose lines can't be printed as the
    // bill's (an order-time discount or fee) still totals what the bill charges for it: its share
    // of the bill's tax rounding is in its tax and total, so every round card adds up to the bill.
    const onBill =
      order.payLaterRounds?.has(reference) === true &&
      !unpaidCancelled &&
      staff === undefined &&
      waiting === null;
    const roundShare =
      onBill && order.tableBill?.rounds?.get(reference) === undefined
        ? (order.tableBill?.roundTaxRounding?.get(reference) ?? 0n)
        : 0n;
    if (!unpaidCancelled && waiting === null && !roundRefunded && !roundNotCharged) {
      const charged = items.filter((item) => !item.notCharged && !item.refundRecorded);
      ordered.subtotal += charged.reduce(
        (sum, item) => sum + (item.price?.subtotal.amountMinor ?? 0n),
        0n,
      );
      ordered.tax += charged.reduce((sum, item) => sum + (item.price?.tax.amountMinor ?? 0n), 0n);
      ordered.total += charged.reduce((sum, item) => sum + item.lineTotal.amountMinor, 0n);
      roundsCashRounding += order.roundCashRounding?.get(reference) ?? 0n;
    }
    const outcome = order.paymentOutcomes.get(reference);
    const kitchenPending = order.kitchenPending?.has(reference) === true;
    const deadline = order.paymentDeadlines.get(reference) ?? null;
    let status: DiningRoundStatus;
    let payment: DiningRoundPayment;
    let cancelsAt: string | null = null;
    let reason: DiningStoreCancellationReason | null = null;
    // b26: a round on the table's bill the bill charges nothing for, with nothing left to pay.
    let nothingToPay = false;
    if (unpaidCancelled) {
      status = "NotPaidCancelled";
      payment = "NotCharged";
    } else if (staff !== undefined) {
      status = "StoreCancelled";
      reason = staff.reason;
      // v15 2026-10-29: an unpaid round of a table paying at the end has nothing to refund.
      payment =
        order.payLaterRounds?.has(reference) === true &&
        order.settledRounds?.has(reference) !== true &&
        staff.refundedMinor === 0n &&
        staff.pendingMinor === 0n
          ? "NotCharged"
          : staff.refundedMinor > 0n && staff.pendingMinor === 0n
            ? "Refunded"
            : "RefundPending";
    } else if (outcome === "Failed") {
      status = "PaymentFailed";
      payment = "Failed";
      cancelsAt = deadline;
      due += itemsTotal;
    } else if (outcome === undefined && waiting !== null) {
      // Not in the kitchen and not owed until staff confirm it; never cancelled by time.
      status = "WaitingForStaff";
      payment = "NotCharged";
    } else if (
      outcome === undefined &&
      order.payLaterRounds?.has(reference) === true &&
      (order.settledRounds?.has(reference) === true ||
        order.tableBill?.paidRounds?.has(reference) === true)
    ) {
      payment = "Paid";
      status = kitchenStatus();
    } else if (outcome === undefined && order.payLaterRounds?.has(reference) === true) {
      // In the kitchen and on the table's bill until it pays at the end; never cancelled for
      // payment. What it owes is the bill's, below.
      if (order.tableBill === undefined) return unavailable();
      // b26 (live25): a round the bill charges nothing for (comped, or what is left of it taken
      // off) once the table paid, or when the whole bill comes to nothing, has nothing to pay:
      // never "On the table's bill" as if it waited. Points that paid it read Paid.
      const share = order.tableBill.rounds?.get(reference);
      nothingToPay =
        share !== undefined &&
        share.totalMinor === 0n &&
        ((order.settledRounds?.size ?? 0) > 0 || order.tableBill.owedMinor === 0n);
      payment = !nothingToPay
        ? "OnTableBill"
        : (share?.pointsMinor ?? 0n) > 0n
          ? "Paid"
          : "NotCharged";
      status = kitchenStatus();
    } else if (outcome === undefined) {
      status = "AwaitingPayment";
      payment = "Awaiting";
      if (order.paymentStarted !== undefined && !order.paymentStarted.has(reference))
        cancelsAt = deadline;
      due += itemsTotal;
    } else {
      payment = "Paid";
      status = kitchenStatus();
    }
    function kitchenStatus(): DiningRoundStatus {
      let status: DiningRoundStatus;
      const active = items.filter((item) => !item.cancelled);
      if (active.length === 0) {
        status = "StoreCancelled";
        const lines = batch.items.map((item) => itemCancellation(item.orderItemReference));
        // Nothing of an unpaid round was charged, so nothing is refunded.
        // v15 b20: nor is a round whose dishes were all taken off its bill before the table paid
        // at the end (the table paying the rest later refunds nothing for it).
        // b26 (live25): a refund is said only when one exists — refunded for every dish, or one
        // recorded for a dish (or for the order) still on its way. A paid round the kitchen
        // refused with none stays Paid, and the guest is told no refund was made.
        if (payment === "Paid" && !lines.every((entry) => entry?.notCharged === true))
          payment = lines.every((entry) => entry?.refunded === true || entry?.notCharged === true)
            ? "Refunded"
            : lines.some(
                  (entry) =>
                    entry !== undefined &&
                    entry.notCharged !== true &&
                    !entry.refunded &&
                    entry.refundAmount.amountMinor > 0n,
                ) || orderRefundPending
              ? "RefundPending"
              : "Paid";
        // b25 final: a round on the table's bill the kitchen refused with a dish no one took off
        // the bill is still charged with it, so it stays on the bill and is never "not charged".
        else if (payment === "OnTableBill" && !lines.every((entry) => entry?.notCharged === true))
          payment = "OnTableBill";
        else payment = "NotCharged";
      } else if (active.every((item) => item.phase === "Fulfilled")) status = "Served";
      else if (active.some((item) => item.servedQuantity > 0)) status = "Serving";
      else if (active.every((item) => item.phase === "Ready")) status = "Ready";
      else if (active.some((item) => item.phase === "InProgress" || item.phase === "Ready"))
        status = "Preparing";
      else if (active.some((item) => item.phase === "Accepted"))
        status = kitchenPending ? "Received" : "Queued";
      else status = "Received";
      // WP-2423 Q26: a dish being made again is neither served nor ready yet.
      if (active.some((item) => item.beingRemade))
        status = status === "Served" ? "Serving" : status === "Ready" ? "Preparing" : status;
      return status;
    }
    return Object.freeze({
      roundNumber: index + 1,
      orderedBy: order.staffRounds?.has(reference)
        ? ("Staff" as const)
        : mine
          ? ("You" as const)
          : ("AnotherGuest" as const),
      submittedAt: batch.submittedAt,
      status,
      payment,
      cancelsAt,
      storeCancellationReason: reason,
      waitingReason: waiting,
      ...(unpaidCancelled && order.guestStoppedRounds?.has(reference) === true
        ? { stoppedBeforePaying: true as const }
        : {}),
      ...(batch.items.every((item) => order.teaLines?.has(item.orderItemReference) === true)
        ? { tea: true as const }
        : {}),
      ...(order.tableBill?.fromTables?.get(reference) === undefined
        ? {}
        : { fromTable: order.tableBill.fromTables.get(reference) as string }),
      ...(batch.items.every((item) => order.chargeLines?.has(item.orderItemReference) === true)
        ? { charge: true as const }
        : {}),
      ...(payment === "Paid" &&
      status === "Received" &&
      items.every((item) => item.cancelled || item.phase === "Submitted")
        ? { awaitingStore: true as const }
        : {}),
      items: Object.freeze(
        items.map((item) =>
          Object.freeze({
            displayName: item.displayName,
            quantity: item.quantity,
            servedQuantity: item.servedQuantity,
            cancelled: item.cancelled,
            lineTotal: item.lineTotal,
            ...(item.price === undefined
              ? {}
              : { priceBeforeTax: money(item.price.subtotal.amountMinor) }),
            ...(item.beingRemade ? { beingRemade: true as const } : {}),
            ...(item.takenOff ? { takenOff: true as const } : {}),
            ...(item.takenOff && item.soldOut ? { soldOut: true as const } : {}),
            ...(item.progress === undefined ? {} : { progress: item.progress }),
            ...(item.orderAgain === undefined ? {} : { orderAgain: item.orderAgain }),
          }),
        ),
      ),
      ...(prices === undefined ? {} : { subtotal: money(subtotal), tax: money(tax + roundShare) }),
      itemsTotal: money(itemsTotal + roundShare),
      // b13: a round on the table's bill says what the bill says of it (comps taken off, the tax
      // worked out once), so the round cards add up to the Table total and the paid bill.
      ...((payment === "OnTableBill" ||
        order.settledRounds?.has(reference) === true ||
        order.tableBill?.paidRounds?.has(reference) === true ||
        nothingToPay) &&
      order.tableBill?.rounds?.get(reference) !== undefined
        ? { bill: billView(order.tableBill.rounds.get(reference) as CustomerTableBillLines) }
        : {}),
      ...(roundRefunds.confirmed > 0n ? { refunded: money(roundRefunds.confirmed) } : {}),
      ...(roundRefunds.pending > 0n ? { refundPending: money(roundRefunds.pending) } : {}),
      // Batch 60: a Paid round whose own payment staff then gave back (in part or in full).
      ...((refund) =>
        refund === undefined || payment !== "Paid"
          ? {}
          : {
              paymentRefund: Object.freeze({
                state: refund.state,
                ...(refund.yourPaidAfterRefundsMinor === undefined
                  ? {}
                  : { yourPaidAfterRefunds: money(refund.yourPaidAfterRefundsMinor) }),
              }),
            })(order.roundPaymentRefunds?.get(reference)),
      // Batch 61: a round staff closed the rest of after guests paid some of its dishes.
      ...(payment === "OnTableBill" &&
      order.tableBill?.closedByStaff === true &&
      order.dishPaidRounds?.has(reference) === true
        ? { partlyPaid: true as const }
        : {}),
      // Batch 75: how staff took it at the table, and the cash rounding of a cash round.
      ...(tender === undefined ? {} : { paidWith: tender }),
      ...(tenderRounding === 0n ? {} : { cashRounding: money(tenderRounding) }),
    });
  });
  // b22 (DEC-TAX-WHOLE-RECEIPT): a table paying at the end ordered what its one receipt says — the
  // dishes as ordered with the bill's tax worked out once (the dishes' own taxes add up to a cent
  // more or less). b23: a comped dish stays in it at what it was ordered; `takenOff` (and points)
  // is what came off the bill, tax and the bill's cent included, so paid − refunded − refund
  // pending + still to pay + takenOff + pointsUsed is Total ordered to the cent. The bill's own
  // `takenOff` line is before tax (the printed receipt's dishes − taken off = Subtotal).
  const billRounding = order.tableBill?.taxRoundingMinor ?? 0n;
  ordered.tax += billRounding;
  ordered.total += billRounding;
  let paid = 0n;
  for (const entry of order.payments) {
    if (entry.status !== "Succeeded" || entry.amount === null) continue;
    if (entry.amount.currencyCode !== currency) return unavailable();
    paid += entry.amount.amountMinor;
  }
  for (const entry of order.itemCancellations)
    if (entry.refundAmount.currencyCode !== currency) return unavailable();
  const refunded = order.refunds.confirmedMinor,
    refundPending = order.refunds.pendingMinor;
  if (refunded < 0n || refundPending < 0n || refunded + refundPending > paid) return unavailable();
  // Batch 58 (v15 b57 live): money staff gave back of the table's payments. "Paid" said the gross
  // amount after all of it went back to the card; the table now says what it paid after refunds.
  const tableRefunded = order.tableSettlement?.refundedMinor ?? 0n;
  if (tableRefunded < 0n || refunded + refundPending + tableRefunded > paid) return unavailable();
  if (atTablePending.Cash + atTablePending.CardMachine > refundPending) return unavailable();
  if (cashGivenBack > refunded) return unavailable();
  return Object.freeze({
    tableLabel: facts.tableLabel,
    orderNumber: order.orderNumber,
    checkedAt: facts.checkedAt,
    paymentTiming: facts.paymentTiming ?? "PayFirst",
    ...(facts.startedByGuest === true ? { startedByGuest: true as const } : {}),
    ...movedFrom(facts),
    rounds: Object.freeze(rounds),
    summary: Object.freeze({
      // DEC-DINE-IN-PAY-LATER: what the table's one payment added to its dishes, so the guest's
      // total and what was paid agree line by line.
      ...(order.tableSettlement == null ? {} : { tableTip: money(order.tableSettlement.tipMinor) }),
      // Batch 74 (v15 b73 live): with the rounding of rounds staff took in cash at the table, so
      // Total ordered and cash rounding are what was paid (never "Paid so far" a few cents over).
      ...(order.tableSettlement == null && roundsCashRounding === 0n
        ? {}
        : {
            cashRounding: money((order.tableSettlement?.roundingMinor ?? 0n) + roundsCashRounding),
          }),
      ...((order.tableBill?.pointsUsedMinor ?? 0n) > 0n
        ? { pointsUsed: money(order.tableBill?.pointsUsedMinor as bigint) }
        : {}),
      ...((order.tableBill?.takenOffMinor ?? 0n) > 0n
        ? { takenOff: money(order.tableBill?.takenOffMinor as bigint) }
        : {}),
      // b22: the bill's tax rounding is in Total ordered's tax (one tax figure), never a line of
      // its own (older pages still read one from an older server).
      ...(order.tableBill?.bill === undefined ? {} : { bill: billView(order.tableBill.bill) }),
      paid: money(paid),
      ...(tableRefunded === 0n ? {} : { paidAfterRefunds: money(paid - tableRefunded) }),
      refunded: money(refunded),
      refundPending: money(refundPending),
      ...(atTablePending.Cash === 0n ? {} : { cashToGiveBack: money(atTablePending.Cash) }),
      ...(atTablePending.CardMachine === 0n
        ? {}
        : { cardMachineToRefund: money(atTablePending.CardMachine) }),
      ...(cashGivenBack === 0n ? {} : { cashGivenBack: money(cashGivenBack) }),
      due: money(due + (order.tableBill?.owedMinor ?? 0n)),
      ...(order.tableBill?.closedByStaff === true ? { closedByStaff: true } : {}),
      // v15 b12: a split with nothing paid on a bill that now owes nothing (every dish comped)
      // is no split to speak of: the page says "nothing to pay", never "paying in 2 parts".
      // b13: nor is a split the bill outgrew (staff split it again): its old parts are not said.
      ...(order.splitParts == null ||
      (order.splitParts.paid === 0 && due + (order.tableBill?.owedMinor ?? 0n) === 0n) ||
      (order.splitParts.paid === 0 && order.tableBill?.splitStale === true)
        ? {}
        : {
            splitParts: {
              count: order.splitParts.count,
              paid: order.splitParts.paid,
              // Batch 59: parts given back in full, only while some part is counted paid.
              ...((order.splitParts.refunded ?? 0) > 0 &&
              (order.splitParts.refunded ?? 0) <= order.splitParts.paid
                ? { refunded: order.splitParts.refunded }
                : {}),
            },
          }),
      ...(() => {
        // v15 2026-10-29: the tea still on the bill (never the lines taken off), priced before tax
        // as the menu and the bill's item prices are; no price before tax, no note.
        const tea = order.batches
          .filter(
            (batch) =>
              !order.unpaidCancellations.has(batch.orderBatchReference) &&
              order.staffCancellations.get(batch.orderBatchReference) === undefined,
          )
          .flatMap((batch) => batch.items)
          .filter((item) => {
            const phase = order.delivery.get(item.orderItemReference)?.phase;
            return (
              order.teaItems?.has(item.orderItemReference) === true &&
              item.quantity > 0 &&
              phase !== "Cancelled" &&
              phase !== "Rejected" &&
              itemCancellation(item.orderItemReference) === undefined
            );
          });
        const guests = tea.reduce((sum, item) => sum + item.quantity, 0);
        const priced = tea.find((item) => prices?.get(item.orderItemReference) !== undefined);
        const before = priced === undefined ? undefined : prices?.get(priced.orderItemReference);
        if (priced === undefined || before === undefined || guests === 0) return {};
        return {
          teaCharge: Object.freeze({
            perGuest: money(before.subtotal.amountMinor / BigInt(priced.quantity)),
            guests,
            name: priced.displayName,
          }),
        };
      })(),
      ...(prices === undefined
        ? {}
        : {
            ordered: Object.freeze({
              subtotal: money(ordered.subtotal),
              tax: money(ordered.tax),
              total: money(ordered.total),
            }),
          }),
    }),
  });
}

type Options = Parameters<typeof createCustomerOrderStatusRead>[0];

/** A current participant of a dine-in session in this Store, or refused. */
export function assertDiningParticipant(
  guest: GuestSession,
  scope: { readonly brandReference: string; readonly storeReference: string },
) {
  if (
    String(guest.brandReference) !== scope.brandReference ||
    String(guest.storeReference) !== scope.storeReference ||
    guest.channel !== "DineIn" ||
    guest.diningState !== "DiningBound" ||
    guest.diningSessionReference === null ||
    guest.diningParticipantReference === null
  )
    return denied();
  return Object.freeze({
    guestSessionReference: String(guest.sessionReference),
    diningSessionReference: String(guest.diningSessionReference),
    participantReference: String(guest.diningParticipantReference),
  });
}

export interface CustomerDiningSessionDependencies {
  /** Current Guest authorization inside the read transaction. */
  identity(
    transaction: ConsumerTransaction,
    now: () => string,
  ): { authorize(input: { observedAt: string }): Promise<GuestSession> };
  /**
   * WP-2423 item 8 ⑧: when this guest's table check failed, the table the party moved to — read
   * only for an authentic, current guest Session of a party staff moved after it joined.
   */
  moved?(
    transaction: ConsumerTransaction,
    now: () => string,
  ): Promise<{ readonly tableLabel: string; readonly merged?: boolean } | null>;
  /** Owner facts for the participant's own dining session only. */
  facts(
    transaction: ConsumerTransaction,
    context: {
      readonly guest: GuestSession;
      readonly guestSessionReference: string;
      readonly diningSessionReference: string;
      readonly stillAuthorized: () => Promise<boolean>;
      readonly now: () => string;
      /** Owner 2026-10-23: the guest's chosen language for item names (absent: the session's). */
      readonly displayLocale?: string;
    },
  ): Promise<CustomerDiningSessionFacts>;
}

function postgresDependencies(
  options: Options,
  credentials: { sessionCredential: string; csrfCredential: string },
  lag: ProjectionLagWindow,
): CustomerDiningSessionDependencies {
  const scope = options.scope;
  return {
    identity(transaction, now) {
      const runner: CartQueryTransactionRunner = { run: async (work) => work(transaction) };
      const service = new GuestSessionService({
        store: createPostgresGuestSessionEntryStore(runner, scope),
        credentials: options.credentials,
        binding: options.binding(transaction),
        now,
        admission: { consume: async () => null },
      });
      return { authorize: (input) => service.authorize({ ...credentials, ...input }) };
    },
    async moved(transaction, now) {
      const runner: CartQueryTransactionRunner = { run: async (work) => work(transaction) };
      // The guest Session alone (credentials, expiry, revocation); not the table it joined at.
      const guest = await new GuestSessionService({
        store: createPostgresGuestSessionEntryStore(runner, scope),
        credentials: options.credentials,
        binding: { validate: async () => "Current" as const },
        now,
        admission: { consume: async () => null },
      })
        .authorize({ ...credentials, observedAt: now() })
        .catch(() => null);
      if (
        guest === null ||
        String(guest.brandReference) !== scope.brandReference ||
        String(guest.storeReference) !== scope.storeReference ||
        guest.channel !== "DineIn" ||
        guest.diningState !== "DiningBound" ||
        guest.diningSessionReference === null ||
        guest.diningParticipantReference === null
      )
        return null;
      // WP-2423 item 8 ⑨: the party was merged into another table's (it eats there now).
      const merged = (
        await listDiningSessionMergedInto(transaction as never, scope, [
          String(guest.diningSessionReference),
        ])
      ).get(String(guest.diningSessionReference));
      if (merged !== undefined)
        return merged.phase === "Active" || merged.phase === "Closing"
          ? { tableLabel: merged.tableLabel, merged: true }
          : null;
      const moved = await loadDiningParticipantMove(transaction as never, scope, {
        diningSessionReference: String(guest.diningSessionReference),
        participantReference: String(guest.diningParticipantReference),
      });
      return moved === null ? null : { tableLabel: moved.tableLabel };
    },
    async facts(transaction, context) {
      const {
        diningSessionReference,
        guestSessionReference,
        guest,
        stillAuthorized,
        now,
        displayLocale,
      } = context;
      const tableLabel =
        (await listDiningSessionTableLabels(transaction, scope, [diningSessionReference])).get(
          diningSessionReference,
        ) ?? null;
      // DEC-DINE-IN-PAY-LATER: the table's payment timing, captured when it was opened.
      const paymentTiming =
        options.diningScope === undefined
          ? undefined
          : ((
              await createPostgresDiningPaymentTimingStore({
                scope: options.diningScope,
                hashIntent: (value) => createHash("sha256").update(value).digest("hex"),
                equals: (a, b) => a === b,
              }).loadSessionTimings(transaction, [diningSessionReference])
            ).get(diningSessionReference) ?? "PayFirst");
      const guestStarted =
        options.diningScope !== undefined &&
        (await listDiningGuestStartedSessions(transaction, options.diningScope, [
          diningSessionReference,
        ]).then((found) => found.has(diningSessionReference)));
      // WP-2423 table-move-payment: staff moved the party after this phone joined (it follows).
      const moved =
        guest.diningParticipantReference === null
          ? null
          : await loadDiningParticipantMove(transaction as never, scope, {
              diningSessionReference,
              participantReference: String(guest.diningParticipantReference),
            });
      const timing = {
        ...(paymentTiming === undefined ? {} : { paymentTiming }),
        ...(guestStarted ? { startedByGuest: true as const } : {}),
        ...(moved === null ? {} : { movedFromTableLabel: moved.fromTableLabel }),
      };
      const orderReference = await createPostgresDiningSessionOrderLookup({
        ...scope,
        authorize: async (_tx, query) =>
          String(query.diningSessionReference) === diningSessionReference &&
          String(query.guestSessionReference) === guestSessionReference &&
          (await stillAuthorized()),
      }).load(transaction, { diningSessionReference, guestSessionReference, observedAt: now() });
      if (orderReference === null)
        return { diningSessionReference, tableLabel, checkedAt: now(), ...timing, order: null };
      // WP-2423 item 8 ⑨ (DEC-DINING-TABLE-MERGE): the facts of one Order on this table's bill —
      // the table's own (`own`) or a table's merged into it (its own session; never this guest's).
      const orderFacts = async (orderReference: string, orderSession: string, own: boolean) => {
        if (options.diningScope === undefined || options.paymentScope === undefined)
          return unavailable();
        if (
          options.paymentScope.brandReference !== scope.brandReference ||
          options.paymentScope.storeReference !== scope.storeReference
        )
          return unavailable();
        const projections = createPostgresOrderStatusProjectionStore({
          ...scope,
          authorize: async (_tx, target) =>
            target.access === "Load" &&
            target.orderReference === orderReference &&
            target.brandReference === scope.brandReference &&
            target.storeReference === scope.storeReference &&
            (await stillAuthorized()),
          validateCurrentSource: async () => false,
        });
        // The Order version the status view was built from (compared with the delivery read below).
        let viewVersion: number | undefined;
        const status = await createOrderStatusQueryService({
          authorization: {
            authorizeCustomer: async () => null,
            // The Order was resolved from this participant's own dining session above.
            authorizeDiningParticipant: async (input) =>
              input.orderReference === orderReference && (await stillAuthorized())
                ? { guestSession: guest }
                : null,
            authorizeMerchant: async () => null,
          },
          projections: {
            load: (reference) =>
              projections.load({ transaction, orderReference: reference }).then((found) => {
                viewVersion = found?.snapshot.sourceVersion;
                return found;
              }),
            list: async () => denied(),
          },
        })
          .getDiningParticipant({ orderReference, observedAt: now() })
          .catch((error: unknown) => {
            if (
              error instanceof OrderStatusProjectionError &&
              error.code === "ORDER_STATUS_NOT_FOUND"
            )
              throw new DiningOrderStillProcessingError("ORDER_STATUS_VIEW_NOT_BUILT");
            throw error;
          });
        const delivery = await createDiningOrderDeliveryProgress({
          ...scope,
          diningScope: options.diningScope,
          authorize: async () => stillAuthorized(),
          authorizeKitchen: async () => stillAuthorized(),
          authorizeDining: async () => stillAuthorized(),
          // WP-2423 (guest-cart-503): a table whose only rounds lapsed unpaid still shows them
          // (cancelled, nothing charged). Display only: checkout and payment use the parent rule.
          includeCancelled: true,
        }).load({
          transaction,
          ...scope,
          orderReference,
          diningSessionReference: orderSession,
          guestSessionReference,
          observedAt: now(),
        });
        const members = status.order.batches.flatMap((batch) =>
          batch.items.map((item) => ({
            orderBatchReference: String(batch.orderBatchReference),
            orderItemReference: String(item.orderItemReference),
            quantity: item.quantity,
          })),
        );
        // v15 2026-10-28 a: a round Ordering already has (just sent, or held for staff) is added to
        // the status view by its event consumer within seconds. Until then the view lacks whole
        // rounds the delivery read has: the table's order is still being prepared (the page reads
        // again), not unavailable. Anything else that disagrees is handled below.
        const projected = new Set(members.map((member) => member.orderBatchReference));
        if (
          delivery &&
          delivery.items.some((item) => !projected.has(item.orderBatchReference)) &&
          delivery.items.filter((item) => projected.has(item.orderBatchReference)).length ===
            members.length &&
          members.every((member) =>
            delivery.items.some(
              (item) =>
                item.orderItemReference === member.orderItemReference &&
                item.orderBatchReference === member.orderBatchReference &&
                item.orderedQuantity === member.quantity,
            ),
          )
        )
          throw new DiningOrderStillProcessingError("ROUND_NOT_IN_STATUS_VIEW");
        if (
          !delivery ||
          delivery.items.length !== members.length ||
          delivery.items.some(
            (item) =>
              !members.some(
                (member) =>
                  member.orderItemReference === item.orderItemReference &&
                  member.orderBatchReference === item.orderBatchReference &&
                  member.quantity === item.orderedQuantity,
              ),
          )
        ) {
          // v15 b17: the status view and the table's dishes disagree, but not by whole rounds. That
          // is a change being caught up only when the view was built from an older Order version
          // than the one just read, and only for its catch-up time: busy, read again shortly.
          // Anything else (no delivery read, the view as new as the Order, or a lag that outlasted
          // its catch-up) is a real contradiction and stays unavailable.
          if (
            delivery &&
            viewVersion !== undefined &&
            viewVersion < delivery.orderVersion &&
            lag.catchingUp(orderReference, delivery.orderVersion, now())
          )
            throw new DiningSessionReadBusyError(new Error("ORDER_STATUS_VIEW_CATCHING_UP"));
          return unavailable();
        }
        const authorship = own
          ? await listDiningOrderBatchAuthorship(transaction, scope, {
              orderReference,
              diningSessionReference: orderSession,
              guestSessionReference,
            })
          : // A merged table's rounds were never this phone's.
            new Map<string, boolean>(
              status.order.batches.map((batch) => [String(batch.orderBatchReference), false]),
            );
        if (!(await stillAuthorized())) return denied();
        const payments = await createPostgresPaymentStatusStore({
          scope: options.paymentScope,
          authorizeOrder: async (_tx, target) =>
            target.orderReference === orderReference && (await stillAuthorized()),
          authorize: async () => stillAuthorized(),
        }).listByOrder({ transaction, orderReference });
        const paymentOutcomes = new Map<string, "Succeeded" | "Failed">();
        for (const entry of await listStoreOrderBatchPaymentOutcomes(transaction, scope, [
          orderReference,
        ]))
          paymentOutcomes.set(entry.orderBatchReference, entry.status);
        // WP-2423 M04: accepted paid rounds still on their way to the kitchen (Ordering's index).
        const kitchenPending = new Set(
          (
            await listStorePaidOrderBatches(transaction, scope, [orderReference])
          ).acceptedNotReleased.keys(),
        );
        const paymentDeadlines = new Map<string, string>();
        for (const entry of await listStoreDiningBatchPaymentDeadlines(transaction, scope, [
          orderReference,
        ]))
          paymentDeadlines.set(entry.orderBatchReference, entry.paymentDeadline);
        const unpaidCancellations = new Set<string>();
        const guestStoppedRounds = new Set<string>();
        for (const entry of await listStoreUnpaidBatchCancellations(transaction, scope, [
          orderReference,
        ])) {
          unpaidCancellations.add(entry.orderBatchReference);
          if (entry.reasonCode === "GUEST_CANCELLED_UNPAID")
            guestStoppedRounds.add(entry.orderBatchReference);
        }
        // WP-2423 Q7 slice 2: rounds staff entered for the table, paid on the Store's card machine.
        const staffRounds = new Set(
          (
            await createPostgresStaffDiningRoundEntryStore({
              ...scope,
              authorize: async () => stillAuthorized(),
            }).listByOrders(transaction, [orderReference])
          ).keys(),
        );
        const cardMachinePayments = await createPostgresCardMachinePaymentStore({
          scope,
          authorize: async (_tx, target) =>
            target.orderReference === orderReference && (await stillAuthorized()),
        }).listByOrder(transaction, orderReference);
        for (const entry of cardMachinePayments)
          paymentOutcomes.set(entry.payment.orderBatchReference, "Succeeded");
        const paymentStarted = new Set(
          await listStoreOrderBatchesWithOnlinePayment(transaction, scope, [orderReference]),
        );
        for (const entry of cardMachinePayments)
          paymentStarted.add(entry.payment.orderBatchReference);
        if (!(await stillAuthorized())) return denied();
        const staffCancellations = new Map<
          string,
          { reason: DiningStoreCancellationReason; refundedMinor: bigint; pendingMinor: bigint }
        >();
        // Batch 74 (v15 b73 live, DEMO Store 2 order 10): a cancelled round staff took on the
        // card machine or in cash goes back on the machine or from the drawer — refunded once
        // staff record it, to give back until then (Payment's card-machine records, as Orders
        // and the Tables close plan read them). Its online position is always nothing, so it
        // read as on order and "refund on its way" for good.
        let tableRoundRefundPendingMinor = 0n;
        for (const record of await createPostgresStaffOrderCancellationReader(scope).listByOrders(
          transaction,
          [orderReference],
        )) {
          const atTable = await readCardMachineCancellationRefund(
            transaction,
            scope,
            record,
            stillAuthorized,
          );
          const position =
            atTable === null
              ? await readStaffCancellationRefundPosition(
                  transaction,
                  scope,
                  record,
                  stillAuthorized,
                )
              : atTable.status === "Refunded"
                ? { confirmedMinor: BigInt(atTable.amountMinor), pendingMinor: 0n }
                : { confirmedMinor: 0n, pendingMinor: BigInt(atTable.amountMinor) };
          if (atTable !== null) tableRoundRefundPendingMinor += position.pendingMinor;
          staffCancellations.set(String(record.orderBatchReference), {
            reason: customerCancellationReasons[record.reasonCode],
            refundedMinor: position.confirmedMinor,
            pendingMinor: position.pendingMinor,
          });
        }
        const itemCancellations = [];
        for (const record of await createPostgresStaffItemCancellationReader(scope).listByOrders(
          transaction,
          [orderReference],
        ))
          itemCancellations.push({
            orderItemReferences: record.orderItemReferences.map(String),
            refunded:
              options.itemRefundScope !== undefined &&
              (await readItemCancellationRefundStatus(
                transaction,
                { ...scope, ...options.itemRefundScope },
                record,
                stillAuthorized,
              )) === "Refunded",
            refundAmount: {
              amountMinor: record.refundAmountMinor,
              currencyCode: record.currencyCode,
            },
          });
        // DEC-DINE-IN-PAY-LATER: dishes taken off the bill before the table paid (nothing charged).
        if (paymentTiming === "PayLater")
          for (const record of await createPostgresPayLaterItemCancellationStore({
            ...scope,
            authorize: async (_tx, value) =>
              value.orderReference === orderReference && (await stillAuthorized()),
          }).listByOrders(transaction, [orderReference]))
            itemCancellations.push({
              orderItemReferences: [...record.orderItemReferences],
              refunded: false,
              refundAmount: { amountMinor: 0n, currencyCode: "CAD" },
              notCharged: true as const,
              ...(record.reasonCode === "SOLD_OUT" ? { soldOut: true as const } : {}),
            });
        // WP-2423 Q26: items the kitchen is remaking for this table's order.
        const remakes = new Set(
          (await listOpenKitchenReworkItems(transaction, scope, [orderReference])).map(
            (entry) => entry.orderItemReference,
          ),
        );
        // WP-2423 D5: each item's frozen price before tax (Ordering's own order items), only for the
        // items this view shows and only when each one's total is the total shown. If they can't be
        // read, the table keeps the totals it has.
        let itemPrices:
          | Map<
              string,
              {
                subtotal: { amountMinor: bigint; currencyCode: string };
                tax: { amountMinor: bigint; currencyCode: string };
              }
            >
          | undefined;
        // Owner 2026-10-23: item names in the guest's chosen language, by Order item.
        let chosenNames: Map<string, string> | undefined;
        // WP-2423 item 8 ③ (decision 13): what "Order again" adds, by Order item.
        let orderAgain: Map<string, CustomerDiningOrderAgain> | undefined;
        // WP-2423 item 8b: which menu item each Order item is, to tell a charge from a dish.
        let orderedSellables: Map<string, string> | undefined;
        if (await stillAuthorized()) {
          const shown = new Map(
            status.order.batches.flatMap((batch) =>
              batch.items.map((item) => [String(item.orderItemReference), item] as const),
            ),
          );
          try {
            await transaction.query("SAVEPOINT customer_dining_item_prices", []);
            const found = await listOrderItemPrices(
              transaction,
              scope,
              orderReference,
              displayLocale === undefined ? undefined : [displayLocale, String(guest.locale)],
            );
            await transaction.query("RELEASE SAVEPOINT customer_dining_item_prices", []);
            orderAgain = new Map(
              found.map((price) => [
                price.orderItemReference,
                Object.freeze({
                  sellableReference: price.sellableReference,
                  optionSelections: price.optionSelections,
                }),
              ]),
            );
            orderedSellables = new Map(
              found.map((price) => [price.orderItemReference, price.sellableReference]),
            );
            if (displayLocale !== undefined)
              chosenNames = new Map(
                found.map((price) => [price.orderItemReference, price.displayName] as const),
              );
            const matched = found.filter((price) => shown.has(price.orderItemReference));
            if (
              matched.length === shown.size &&
              matched.every(
                (price) =>
                  shown.get(price.orderItemReference)?.lineTotal.amountMinor ===
                    price.total.amountMinor &&
                  shown.get(price.orderItemReference)?.lineTotal.currencyCode ===
                    price.total.currencyCode,
              )
            )
              itemPrices = new Map(
                matched.map((price) => [
                  price.orderItemReference,
                  { subtotal: price.subtotal, tax: price.tax },
                ]),
              );
          } catch {
            await transaction.query("ROLLBACK TO SAVEPOINT customer_dining_item_prices", []);
            await transaction.query("RELEASE SAVEPOINT customer_dining_item_prices", []);
          }
        }
        // Refund positions per captured payment, as the receipt reads them (Payment owner sources).
        const refunds = { confirmedMinor: 0n, pendingMinor: tableRoundRefundPendingMinor };
        // A card-machine payment is refunded on the machine and recorded (only confirmed refunds;
        // batch 74: a cancelled round's still to give back is pending, above).
        for (const entry of cardMachinePayments)
          for (const refund of entry.refunds) refunds.confirmedMinor += refund.amountMinor;
        for (const projection of payments) {
          if (projection.snapshot.terminalStatus !== "Succeeded") continue;
          const payment = {
            orderReference,
            paymentTransactionReference: String(projection.snapshot.paymentTransactionReference),
            paymentAttemptReference: String(projection.snapshot.paymentAttemptReference),
          };
          const compensation = await createPostgresPaymentCompensationRefundPositionSource({
            scope,
            authorize: async (tx, input) =>
              tx === transaction &&
              input.orderReference === orderReference &&
              (await stillAuthorized()),
          })(transaction, payment);
          refunds.confirmedMinor += compensation.confirmedMinor;
          refunds.pendingMinor += compensation.pendingMinor;
          if (options.itemRefundScope === undefined) continue;
          const ordinary = await createPostgresOrdinaryRefundPositionSource({
            scope: { ...scope, tenantReference: options.itemRefundScope.tenantReference },
            providerAccountReference: options.itemRefundScope.providerAccountReference,
            environment: options.itemRefundScope.environment,
            authorize: async (tx, input) =>
              tx === transaction &&
              input.orderReference === orderReference &&
              (await stillAuthorized()),
          })(transaction, {
            ...payment,
            paymentIntentReference: String(projection.snapshot.paymentIntentReference),
            observedAt: now(),
          });
          refunds.confirmedMinor += ordinary.confirmedMinor;
          refunds.pendingMinor += ordinary.pendingMinor;
        }
        // WP-2423 item 8 ⑤: rounds waiting for staff (only at a table that pays at the end).
        const heldRounds = new Map(
          paymentTiming !== "PayLater"
            ? []
            : (
                await createPostgresOrderRoundStaffHoldStore({
                  brandReference: scope.brandReference,
                  storeReference: scope.storeReference,
                  authorize: async () => stillAuthorized(),
                }).listWaiting({ transaction, orderReferences: [orderReference] })
              ).map((hold) => [String(hold.orderBatchReference), hold.reason] as const),
        );
        const payLaterRounds = new Set(
          paymentTiming !== "PayLater"
            ? []
            : (
                await createPostgresOrderPayLaterConfirmationStore({
                  brandReference: scope.brandReference,
                  storeReference: scope.storeReference,
                  quoteVersion: 2,
                  sha256: (value) => "sha256:" + createHash("sha256").update(value).digest("hex"),
                  authorize: async () => stillAuthorized(),
                }).listByOrders({ transaction, orderReferences: [orderReference] })
              ).map((entry) => String(entry.orderBatchReference)),
        );
        // DEC-DINE-IN-PAY-LATER: the table's one payment at the end (card machine or cash), what
        // the guests paid in total (tip and cash rounding included).
        const tableStore =
          paymentTiming !== "PayLater" || options.diningScope === undefined
            ? null
            : createPostgresDiningTableSettlementStore({
                scope: options.diningScope,
                authorize: async (_tx, value) =>
                  value.orderReference === orderReference && (await stillAuthorized()),
              });
        const {
          tableSettlements,
          splitPaid,
          splitParts,
          dishPaidRounds,
          refundedMinor,
          roundPaymentRefunds,
        } =
          tableStore === null
            ? {
                tableSettlements: [],
                splitPaid: false,
                splitParts: null,
                dishPaidRounds: new Set<string>(),
                refundedMinor: 0n,
                roundPaymentRefunds: new Map<string, CustomerRoundPaymentRefund>(),
              }
            : await readCustomerTablePayments(
                transaction,
                tableStore,
                orderReference,
                guestSessionReference,
              );
        // WP-2423 item 8b: which lines are a charge. A convenience: it has its own savepoint, so a
        // failure here never takes the table page down at any table. Whatever was read before the
        // failure still counts (the cart still refuses the per-head item from a guest).
        let teaSellable: string | null = null;
        let declaredCharges: ReadonlySet<string> = new Set();
        try {
          await transaction.query("SAVEPOINT customer_dining_charges", []);
          teaSellable = (
            await loadDiningTeaChargeSetting(
              transaction as unknown as Parameters<typeof loadDiningTeaChargeSetting>[0],
              options.diningScope as Parameters<typeof loadDiningTeaChargeSetting>[1],
            )
          ).teaSellableReference;
          declaredCharges = await listDeclaredChargeSkus(
            transaction as unknown as Parameters<typeof listDeclaredChargeSkus>[0],
            scope,
            [...new Set(orderedSellables?.values() ?? [])],
          );
          await transaction.query("RELEASE SAVEPOINT customer_dining_charges", []);
        } catch {
          await transaction.query("ROLLBACK TO SAVEPOINT customer_dining_charges", []);
          await transaction.query("RELEASE SAVEPOINT customer_dining_charges", []);
        }
        // WP-2423 item 8 ⑦ 4b-3: the table's per-head tea (a table that pays at the end).
        const teaSkuLines =
          paymentTiming === "PayLater" && teaSellable !== null
            ? (
                await listOrderSkuLines(transaction as never, options.diningScope as never, {
                  orderReference: String(orderReference),
                  sellableReference: teaSellable,
                })
              ).lines
            : [];
        const teaItems = new Set(
          teaSkuLines.filter((line) => !line.takenOff).map((line) => line.orderItemReference),
        );
        const teaLines = new Set(teaSkuLines.map((line) => line.orderItemReference));
        const chargeLines = new Set([
          ...teaLines,
          ...[...(orderedSellables ?? [])]
            .filter(([, sellable]) => sellable === teaSellable || declaredCharges.has(sellable))
            .map(([orderItem]) => orderItem),
        ]);
        const settledRounds = new Set(
          tableSettlements
            .filter((settlement) => settlement.part === null || splitPaid)
            .flatMap((settlement) => settlement.lines.map((line) => line.orderBatchReference)),
        );
        return {
          orderNumber: status.order.orderNumber,
          batches: status.order.batches.map((batch) => ({
            orderBatchReference: String(batch.orderBatchReference),
            submittedAt: String(batch.submittedAt),
            items: batch.items.map((item) => ({
              orderItemReference: String(item.orderItemReference),
              displayName: chosenNames?.get(String(item.orderItemReference)) ?? item.displayName,
              quantity: item.quantity,
              lineTotal: item.lineTotal,
            })),
          })),
          authorship,
          delivery: new Map(
            delivery.items.map((item) => [
              item.orderItemReference,
              { phase: item.phase, deliveredQuantity: item.deliveredQuantity },
            ]),
          ),
          paymentOutcomes,
          ...(kitchenPending.size === 0 ? {} : { kitchenPending }),
          paymentDeadlines,
          paymentStarted,
          payLaterRounds,
          settledRounds,
          heldRounds,
          ...(teaItems.size === 0 ? {} : { teaItems }),
          ...(teaLines.size === 0 ? {} : { teaLines }),
          ...(chargeLines.size === 0 ? {} : { chargeLines }),
          splitParts,
          ...(roundPaymentRefunds.size === 0 ? {} : { roundPaymentRefunds }),
          // Batch 61: by dish, the rounds a guest's payment paid some of.
          ...(dishPaidRounds.size === 0 ? {} : { dishPaidRounds }),
          tableSettlement:
            tableSettlements.length === 0
              ? null
              : {
                  tipMinor: tableSettlements.reduce((sum, entry) => sum + entry.tipMinor, 0n),
                  roundingMinor: tableSettlements.reduce(
                    (sum, entry) => sum + entry.roundingMinor,
                    0n,
                  ),
                  ...(refundedMinor === 0n ? {} : { refundedMinor }),
                },
          ...(() => {
            const roundCashRounding = new Map(
              cardMachinePayments
                .filter((entry) => (entry.payment.cash?.roundingMinor ?? 0n) !== 0n)
                .map((entry) => [
                  String(entry.payment.orderBatchReference),
                  entry.payment.cash?.roundingMinor ?? 0n,
                ]),
            );
            return roundCashRounding.size === 0 ? {} : { roundCashRounding };
          })(),
          // Batch 75 (v15 b74 live): how staff took each round at the table.
          ...(cardMachinePayments.length === 0
            ? {}
            : {
                roundTenders: new Map(
                  cardMachinePayments.map((entry) => [
                    String(entry.payment.orderBatchReference),
                    entry.payment.cash === undefined ? ("CardMachine" as const) : ("Cash" as const),
                  ]),
                ),
              }),
          unpaidCancellations,
          guestStoppedRounds,
          staffCancellations,
          itemCancellations,
          remakes,
          ...(orderAgain === undefined ? {} : { orderAgain }),
          ...(itemPrices === undefined ? {} : { itemPrices }),
          payments: [
            ...payments.map((projection) => ({
              status: projection.snapshot.terminalStatus,
              amount: projection.snapshot.amount,
            })),
            ...tableSettlements.map((settlement) => ({
              status: "Succeeded" as const,
              amount: { amountMinor: settlement.totalMinor, currencyCode: "CAD" },
            })),
            // Batch 74 (v15 b73 live: "Paid so far $22.04", $22.02 taken): what the card machine
            // or the drawer took, cash rounding included (roundCashRounding says it).
            ...cardMachinePayments.map((entry) => ({
              status: "Succeeded" as const,
              amount: {
                amountMinor: cardMachinePaymentTakenMinor(entry.payment),
                currencyCode: "CAD",
              },
            })),
          ],
          staffRounds,
          refunds,
        };
      };
      const ownOrder = await orderFacts(orderReference, diningSessionReference, true);
      const billOrders = await listOrderBillOrders(transaction, scope, orderReference);
      const mergedOrders = [];
      for (const member of billOrders.slice(1)) {
        const memberSession = (await listOrderDiningSessions(transaction, scope, [member])).get(
          member,
        );
        if (memberSession === undefined) return unavailable();
        mergedOrders.push(await orderFacts(member, memberSession, false));
      }
      const order = mergeBillOrderFacts(ownOrder, mergedOrders);
      const tableBill = async () =>
        options.diningScope === undefined
          ? unavailable()
          : readCustomerTableBillFacts(transaction, options.diningScope, {
              diningSessionReference,
              observedAt: now(),
              authorize: stillAuthorized,
            });
      return {
        diningSessionReference,
        tableLabel,
        checkedAt: now(),
        ...timing,
        order:
          (order.payLaterRounds?.size ?? 0) > 0
            ? { ...order, tableBill: await tableBill() }
            : order,
      };
    },
  };
}

/** v15 2026-11-02: what the guest's table page says of a table paying at the end: its bill's. */
export async function readCustomerTableBillFacts(
  transaction: ConsumerTransaction,
  scope: Parameters<typeof readDiningTableBill>[1],
  input: Parameters<typeof readDiningTableBill>[2],
): Promise<NonNullable<NonNullable<CustomerDiningSessionFacts["order"]>["tableBill"]>> {
  return customerTableBillFacts(await readDiningTableBill(transaction, scope, input));
}

/**
 * b23 review: the guest's table bill facts from the bill read. What came off the bill
 * (takenOffMinor, summary.takenOff) is each reduction's amountMinor — its totalMinor, tax and its
 * share of the bill cent included — so paid + due + taken off is Total ordered to the cent. The
 * printed lines (bill.takenOffMinor) say the before-tax netMinor instead.
 */
export function customerTableBillFacts(
  bill: Awaited<ReturnType<typeof readDiningTableBill>>,
): NonNullable<NonNullable<CustomerDiningSessionFacts["order"]>["tableBill"]> {
  const reductions = bill.rounds.flatMap((round) =>
    round.items.flatMap((item) => (item.reduction === null ? [] : [item.reduction])),
  );
  const sum = (points: boolean) =>
    reductions
      .filter((reduction) => (reduction.points === true) === points)
      .reduce((total, reduction) => total + BigInt(reduction.amountMinor), 0n);
  const printed = customerTableBillLines(bill.rounds);
  return {
    owedMinor: bill.writeOff !== null ? 0n : BigInt(bill.owed.totalMinor),
    ...(bill.writeOff !== null ? { closedByStaff: true } : {}),
    pointsUsedMinor: sum(true),
    takenOffMinor: sum(false),
    taxRoundingMinor: BigInt(bill.taxRoundingMinor),
    ...(bill.split?.stale === true ? { splitStale: true } : {}),
    ...(printed.bill === undefined ? {} : { bill: printed.bill }),
    rounds: printed.rounds,
    roundTaxRounding: new Map(
      bill.rounds.map((round) => [round.orderBatchReference, BigInt(round.taxRoundingMinor)]),
    ),
    // Batch 51: a round paid in full by its parts reads Paid, never "On the table's bill".
    ...(bill.rounds.some((round) => round.paid)
      ? {
          paidRounds: new Set(
            bill.rounds.filter((round) => round.paid).map((round) => round.orderBatchReference),
          ),
        }
      : {}),
    ...(bill.rounds.some((round) => round.fromTableLabel !== null)
      ? {
          fromTables: new Map(
            bill.rounds.flatMap((round) =>
              round.fromTableLabel === null
                ? []
                : [[round.orderBatchReference, round.fromTableLabel] as const],
            ),
          ),
        }
      : {}),
  };
}

type TableBillRounds = Awaited<ReturnType<typeof readDiningTableBill>>["rounds"];
/**
 * b13: the guest's bill lines from the table bill's rounds — each round's, and the whole bill's
 * only when every round's add up.
 */
export function customerTableBillLines(billRounds: TableBillRounds): {
  readonly bill?: CustomerTableBillLines;
  readonly rounds: ReadonlyMap<string, CustomerTableBillLines>;
} {
  // b13: each round as the bill prints it (its share of the tax rounding in its tax).
  const lines = (round: TableBillRounds[number]): CustomerTableBillLines => {
    const off = (points: boolean) =>
      round.items.reduce(
        (total, item) =>
          item.reduction !== null && (item.reduction.points === true) === points
            ? total + BigInt(item.reduction.netMinor)
            : total,
        0n,
      );
    return {
      itemsMinor: round.items.reduce((total, item) => total + BigInt(item.subtotalMinor), 0n),
      takenOffMinor: off(false),
      pointsMinor: off(true),
      subtotalMinor: BigInt(round.subtotalMinor),
      taxMinor: BigInt(round.taxMinor),
      totalMinor: BigInt(round.totalMinor),
    };
  };
  // b13 review: lines say a bill only when they add up as printed (dishes − taken off − points =
  // subtotal; subtotal + tax = total). A round with an order-time discount or fee does not (its
  // total holds what these lines have no line for): it and the whole bill then keep the earlier
  // reading (round totals as ordered and the tax rounding line), never a page that can't be read.
  const addsUp = (entry: CustomerTableBillLines) =>
    entry.itemsMinor - entry.takenOffMinor - entry.pointsMinor === entry.subtotalMinor &&
    entry.subtotalMinor + entry.taxMinor === entry.totalMinor &&
    [entry.itemsMinor, entry.takenOffMinor, entry.pointsMinor, entry.subtotalMinor].every(
      (amount) => amount >= 0n,
    ) &&
    entry.taxMinor >= 0n;
  const allRounds = billRounds.map((round) => [round.orderBatchReference, lines(round)] as const);
  const rounds = new Map(allRounds.filter(([, entry]) => addsUp(entry)));
  const whole = allRounds
    .map(([, entry]) => entry)
    .reduce(
      (total, round) => ({
        itemsMinor: total.itemsMinor + round.itemsMinor,
        takenOffMinor: total.takenOffMinor + round.takenOffMinor,
        pointsMinor: total.pointsMinor + round.pointsMinor,
        subtotalMinor: total.subtotalMinor + round.subtotalMinor,
        taxMinor: total.taxMinor + round.taxMinor,
        totalMinor: total.totalMinor + round.totalMinor,
      }),
      {
        itemsMinor: 0n,
        takenOffMinor: 0n,
        pointsMinor: 0n,
        subtotalMinor: 0n,
        taxMinor: 0n,
        totalMinor: 0n,
      },
    );
  return {
    ...(rounds.size === allRounds.length && addsUp(whole) ? { bill: whole } : {}),
    rounds,
  };
}

type CustomerBillOrderFacts = NonNullable<CustomerDiningSessionFacts["order"]>;
/**
 * WP-2423 item 8 ⑨ (DEC-DINING-TABLE-MERGE): the table's bill as one Order's facts — its own and
 * those of the tables merged into it (their rounds in the order they were sent, never "you"). The
 * table's payments (settlements, split, tip) are on its own Order and already cover every round.
 */
export function mergeBillOrderFacts(
  own: CustomerBillOrderFacts,
  merged: readonly CustomerBillOrderFacts[],
): CustomerBillOrderFacts {
  if (merged.length === 0) return own;
  const all = [own, ...merged];
  const maps = <K, V>(pick: (facts: CustomerBillOrderFacts) => ReadonlyMap<K, V> | undefined) =>
    new Map(all.flatMap((facts) => [...(pick(facts) ?? new Map<K, V>())]));
  const sets = <V>(pick: (facts: CustomerBillOrderFacts) => ReadonlySet<V> | undefined) =>
    new Set(all.flatMap((facts) => [...(pick(facts) ?? new Set<V>())]));
  const teaItems = sets((facts) => facts.teaItems),
    teaLines = sets((facts) => facts.teaLines),
    chargeLines = sets((facts) => facts.chargeLines),
    orderAgain = maps((facts) => facts.orderAgain),
    itemPrices = maps((facts) => facts.itemPrices),
    roundPaymentRefunds = maps((facts) => facts.roundPaymentRefunds),
    roundCashRounding = maps((facts) => facts.roundCashRounding),
    roundTenders = maps((facts) => facts.roundTenders);
  return {
    ...own,
    batches: all
      .flatMap((facts) => facts.batches)
      .sort((a, b) => (a.submittedAt < b.submittedAt ? -1 : a.submittedAt > b.submittedAt ? 1 : 0)),
    authorship: maps((facts) => facts.authorship),
    staffRounds: sets((facts) => facts.staffRounds),
    delivery: maps((facts) => facts.delivery),
    paymentOutcomes: maps((facts) => facts.paymentOutcomes),
    paymentDeadlines: maps((facts) => facts.paymentDeadlines),
    paymentStarted: sets((facts) => facts.paymentStarted),
    payLaterRounds: sets((facts) => facts.payLaterRounds),
    heldRounds: maps((facts) => facts.heldRounds),
    ...(teaItems.size === 0 ? {} : { teaItems }),
    ...(teaLines.size === 0 ? {} : { teaLines }),
    ...(chargeLines.size === 0 ? {} : { chargeLines }),
    unpaidCancellations: sets((facts) => facts.unpaidCancellations),
    guestStoppedRounds: sets((facts) => facts.guestStoppedRounds ?? new Set<string>()),
    staffCancellations: maps((facts) => facts.staffCancellations),
    itemCancellations: all.flatMap((facts) => facts.itemCancellations),
    remakes: sets((facts) => facts.remakes),
    ...(orderAgain.size === 0 ? {} : { orderAgain }),
    ...(own.itemPrices === undefined ? {} : { itemPrices }),
    ...(roundPaymentRefunds.size === 0 ? {} : { roundPaymentRefunds }),
    ...(roundCashRounding.size === 0 ? {} : { roundCashRounding }),
    ...(roundTenders.size === 0 ? {} : { roundTenders }),
    payments: all.flatMap((facts) => facts.payments),
    refunds: {
      confirmedMinor: all.reduce((sum, facts) => sum + facts.refunds.confirmedMinor, 0n),
      pendingMinor: all.reduce((sum, facts) => sum + facts.refunds.pendingMinor, 0n),
    },
  };
}

/** WP-2423 Q6: customer-safe reason categories; staff identity and internal codes stay private. */
const customerCancellationReasons = Object.freeze({
  CUSTOMER_REQUEST: "CustomerRequest",
  SOLD_OUT: "SoldOut",
  STORE_ERROR: "StoreError",
  DUPLICATE_ORDER: "DuplicateOrder",
  // DEC-TABLE-CLOSE-GUESTS-LEFT: the table was closed after the party left.
  GUEST_LEFT: "GuestLeft",
} as const);

/** M126 I.3: the Guest Session store failed (identity marks it); the session itself may be fine. */
function isGuestSessionOutage(error: unknown): boolean {
  return (
    error instanceof GuestSessionError &&
    (error as { dependencyFailure?: unknown }).dependencyFailure === true
  );
}

/**
 * Current Guest credentials are resolved inside the same transaction as every owner read, and are
 * re-checked between reads. The guest never names a table, session or Order: the view is always
 * the guest's own current dining session.
 */
export function createCustomerDiningSessionRead(
  options: Options,
  dependencies?: (credentials: {
    sessionCredential: string;
    csrfCredential: string;
  }) => CustomerDiningSessionDependencies,
) {
  const lag = createProjectionLagWindow();
  return Object.freeze({
    /** `displayLocale` (Owner 2026-10-23): the guest's chosen language for item names. */
    async read(value: unknown, displayLocale?: string): Promise<CustomerDiningSessionView> {
      let credentials: { sessionCredential: string; csrfCredential: string };
      try {
        const raw = readClosedRecord(value, ["sessionCredential", "csrfCredential"]);
        credentials = {
          sessionCredential: parseGuestRawCredential(raw.sessionCredential),
          csrfCredential: parseGuestRawCredential(raw.csrfCredential),
        };
      } catch {
        throw new OrderStatusProjectionError("ORDER_STATUS_INPUT_INVALID");
      }
      const deps = (dependencies ?? ((c) => postgresDependencies(options, c, lag)))(credentials);
      // v15 2026-10-16: this read authorizes before it knows the order, so it cannot take the
      // Order fence first (since M68 the authorization's table read takes no row lock); a lock
      // wait or deadlock with a payment outcome or acceptance is rerun instead of answering 503.
      const transactions = {
        run: <T>(work: (transaction: ConsumerTransaction) => Promise<T>) =>
          retryTransactionConflict(() => options.transactions.run(work)),
      };
      try {
        return await transactions.run(async (transaction) => {
          let previous: string | undefined;
          const now = () => {
            const at = String(parseCanonicalInstant(options.now()));
            if (previous !== undefined && at < previous) return denied();
            previous = at;
            return at;
          };
          const identity = deps.identity(transaction, now);
          const authorize = async () => {
            const guest = await identity.authorize({ observedAt: now() });
            return { guest, participant: assertDiningParticipant(guest, options.scope) };
          };
          const first = await authorize();
          const fingerprint = JSON.stringify(first.guest);
          const stillAuthorized = async () => {
            try {
              return JSON.stringify((await authorize()).guest) === fingerprint;
            } catch (error) {
              // M126 I.3: a Guest Session store that couldn't answer says nothing about the guest;
              // it is an outage to retry, never "you haven't joined this table".
              if (isGuestSessionOutage(error)) throw error;
              return false;
            }
          };
          const facts = await deps.facts(transaction, {
            ...first.participant,
            guest: first.guest,
            stillAuthorized,
            now,
            ...(displayLocale === undefined ? {} : { displayLocale }),
          });
          if (facts.diningSessionReference !== first.participant.diningSessionReference)
            return denied();
          const view = composeCustomerDiningSession(facts);
          if (!(await stillAuthorized())) return denied();
          return view;
        });
      } catch (error) {
        // WP-2423 item 8 ⑧: a phone of a party staff moved says where the party sits now.
        if (
          deps.moved !== undefined &&
          (error instanceof GuestSessionError ||
            (error instanceof OrderStatusProjectionError &&
              error.code === "ORDER_STATUS_PERMISSION_DENIED"))
        ) {
          const moved = await transactions
            .run((transaction) =>
              (deps.moved as NonNullable<typeof deps.moved>)(transaction, () =>
                String(parseCanonicalInstant(options.now())),
              ),
            )
            .catch(() => null);
          if (moved !== null)
            throw new DiningTableMovedError(moved.tableLabel, moved.merged === true);
        }
        if (error instanceof OrderStatusProjectionError) throw error;
        if (error instanceof DiningOrderStillProcessingError) throw error;
        if (error instanceof DiningSessionReadBusyError) throw error;
        // v15 b17: a change made while this was read (the kitchen moved a round on, or a write
        // conflict that outlasted its reruns): the table is fine, the page reads again shortly.
        // No connection in time, a lost connection or a statement timeout is an outage: it stays
        // unavailable below and is logged as a failure (merchant-failure's isExpectedContention).
        if (progressChangedWhileReading(error) || isExpectedContention(error))
          throw new DiningSessionReadBusyError(error);
        if (error instanceof GuestSessionError && !isGuestSessionOutage(error))
          throw new OrderStatusProjectionError("ORDER_STATUS_PERMISSION_DENIED");
        throw withFailureCause(
          new OrderStatusProjectionError("ORDER_STATUS_DEPENDENCY_UNAVAILABLE"),
          error,
        );
      }
    },
  });
}
