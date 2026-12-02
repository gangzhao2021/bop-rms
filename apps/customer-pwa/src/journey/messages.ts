import {
  getGuestTableStarter,
  isGuestTableQuestion,
  isUnseatedTableScan,
} from "../session/customer-transaction-context.js";
import { saidTable, t } from "../i18n/i18n.js";
import {
  backToWaitingText,
  tableNotOpenHeading,
  tableNotOpenWaitText,
  tableWaitingToOpen,
} from "../entry/table-wait-away.js";
import type { CartState } from "../cart/cart-state.js";
import type { CartRoundPaymentState } from "../cart/types.js";
import {
  getParticipationEnded,
  getTablePaymentTiming,
} from "../session/customer-transaction-context.js";

/**
 * M126 I.2: why this phone is no longer ordering with its table, in the guest's words (heading,
 * then what to do). Never "your visit expired": the guest's table page says more.
 */
export function participationEndedText(): readonly [string, string] {
  switch (getParticipationEnded()) {
    case "TableClosed":
      return [
        t("This table’s visit has ended"),
        t("Open your table to see its bill and receipt."),
      ] as const;
    case "Changed":
      return [
        t("Your party’s table changed"),
        t("Open your table to see where your party is now."),
      ] as const;
    default:
      return [
        t("This phone is no longer at this table"),
        t("To order with your table again, scan the QR code on the table."),
      ] as const;
  }
}

/** Customer sentences for server codes. Raw codes never reach the page; unknown codes get one safe sentence. */

const cartItemWarnings: Readonly<Record<string, string>> = Object.freeze({
  get TRAINING_DATA_ONLY() {
    return t("Training data only.");
  },
  get SOLD_OUT() {
    return t("This item is sold out right now.");
  },
  // WP-2423 (guest-cart-503): sold out, out of stock, hidden or off the menu: all are "not now".
  get ITEM_UNAVAILABLE() {
    return t("Not available right now. Remove it to order the rest.");
  },
  get ITEM_OPTIONS_CHANGED() {
    return t("The choices for this item have changed. Remove it, then add it again.");
  },
  get OPTION_UNAVAILABLE() {
    return t("One of the choices for this item is no longer available.");
  },
  get PRICE_CHANGED() {
    return t("The price of this item changed since you added it.");
  },
  get QUANTITY_LIMITED() {
    return t("Fewer of this item are available than you chose.");
  },
});

const quoteIssues: Readonly<Record<string, string>> = Object.freeze({
  get TRAINING_DATA_ONLY() {
    return t("Training data only.");
  },
  get PRICE_COVERAGE_MISSING() {
    return t("An item in your order has no current price. Ask staff for help.");
  },
  get PRICE_BOOK_NOT_PUBLISHED() {
    return t("Prices are being updated. Please try again in a moment.");
  },
  get OPTION_PRICE_MISSING() {
    return t("One of your choices has no current price. Ask staff for help.");
  },
  get STOCK_RESERVATION_INSUFFICIENT() {
    return t("An item is no longer available in the quantity you chose.");
  },
  get CATALOG_SELECTION_REJECTED() {
    return t("An item or choice in your order is no longer available.");
  },
  get TAX_CONFIGURATION_NOT_EFFECTIVE() {
    return t("Tax can’t be calculated right now. Ask staff for help.");
  },
  get PROMOTION_STACKING_CONFLICT() {
    return t("Two discounts can’t be combined on this order.");
  },
});

const lineEstimateReasons: Readonly<Record<string, string>> = Object.freeze({
  get QUOTE_REQUIRED() {
    return t("Priced at checkout");
  },
  get PRICE_UNAVAILABLE() {
    return t("Price unavailable");
  },
});

/** WP-2423 (same-table-ordering): "Dumplings ×2, Tea ×1" in the guest's language. */
export function tableCartAddedDishes(
  added: readonly { readonly displayName: string; readonly quantity: number }[],
): string {
  return added
    .map((line) =>
      t("{dish} ×{quantity}", { dish: line.displayName, quantity: String(line.quantity) }),
    )
    .join(t(", "));
}

/**
 * v15 batch-5: another phone's or staff's round, as this phone reads it: whether staff entered it
 * (they take its payment on the card machine; no guest pays it on a phone) and whether a dish
 * this phone added is in it (a phone whose dishes were all taken out is not told "yours").
 */
export interface TableRoundSender {
  readonly enteredByStaff: boolean;
  readonly withThisPhoneDishes: boolean;
}
const someoneAtTheTable: TableRoundSender = { enteredByStaff: false, withThisPhoneDishes: true };
/** WP-2423 M38: a pay-first round whose payment is still open. */
function roundBeingPaid(round: number, byThisPhone: boolean, sender: TableRoundSender): string {
  const values = { round: String(round) };
  if (byThisPhone)
    return t("You’re paying for round {round}. It goes to the kitchen once it’s paid.", values);
  if (sender.enteredByStaff)
    return sender.withThisPhoneDishes
      ? t(
          "Staff are taking payment for round {round} on the card machine. Your dishes are in it.",
          values,
        )
      : t("Staff are taking payment for round {round} on the card machine.", values);
  return sender.withThisPhoneDishes
    ? t("Someone at your table is paying for round {round} now. Your dishes are in it.", values)
    : t("Someone at your table is paying for round {round} now.", values);
}
/**
 * WP-2423 M38/M101: at a table that pays at the end nobody pays for a round now; one neither
 * sent nor cancelled is a send whose answer did not come back yet.
 */
function roundNotPlacedYet(round: number, byThisPhone: boolean, sender: TableRoundSender): string {
  const values = { round: String(round) };
  if (byThisPhone)
    return t(
      "Round {round} isn’t placed yet. If it still isn’t in a minute, ask staff to check it.",
      values,
    );
  if (sender.enteredByStaff)
    return sender.withThisPhoneDishes
      ? t("Staff are placing round {round}. Your dishes are in it.", values)
      : t("Staff are placing round {round}.", values);
  return sender.withThisPhoneDishes
    ? t("Someone at your table is still placing round {round}. Your dishes are in it.", values)
    : t("Someone at your table is still placing round {round}.", values);
}
/** WP-2423 M38: a guest round held for staff (a new phone's first, or many rounds quickly). */
function roundWaitingForStaff(
  round: number,
  byThisPhone: boolean,
  sender: TableRoundSender,
): string {
  const values = { round: String(round) };
  if (byThisPhone)
    return t("Round {round} is waiting for staff to send it to the kitchen.", values);
  return sender.withThisPhoneDishes
    ? t(
        "Round {round} from someone at your table is waiting for staff to send it to the kitchen. Your dishes are in it.",
        values,
      )
    : t(
        "Round {round} from someone at your table is waiting for staff to send it to the kitchen.",
        values,
      );
}
/**
 * WP-2423 M38: a round that will not be made. Its dishes do not come back to the cart by
 * themselves, so the guest is told to add them again. Staff are named only when staff did it
 * (StaffDeclined: cancelled before it was sent, including a round held for them;
 * StaffCancelled: cancelled after it was sent); a round the payment window closed (nobody on
 * staff touched it) is "not paid" at a pay-first table and "not placed" at a pay-later one.
 */
function roundNotOrdered(
  round: number,
  payLater: boolean,
  paymentState: "Cancelled" | "StaffDeclined" | "StaffCancelled" | "PaidNotMade" | "Returned",
  byThisPhone: boolean,
): string {
  // WP-2423 M38: the guest paying for it stopped before paying; the dishes are back in the cart.
  if (paymentState === "Returned")
    return t("Round {round} wasn’t paid, so it wasn’t ordered. Its dishes are back in the cart.", {
      round: String(round),
    });
  // WP-2423: the guest was charged, so never "wasn't paid": the payment is being refunded.
  if (paymentState === "PaidNotMade")
    return byThisPhone
      ? t(
          "Round {round} was paid but couldn’t be made, so your payment is being refunded to your original payment method. Ask staff if you have questions.",
          { round: String(round) },
        )
      : t(
          "Round {round} from someone at your table was paid but couldn’t be made. Their payment is being refunded.",
          { round: String(round) },
        );
  if (paymentState === "StaffDeclined")
    return t(
      "Staff didn’t send round {round} to the kitchen. Add the dishes again to order them, or ask staff.",
      { round: String(round) },
    );
  if (paymentState === "StaffCancelled")
    return t("Staff cancelled round {round}. Ask staff if you still want these dishes.", {
      round: String(round),
    });
  return payLater
    ? t("Round {round} wasn’t placed. Add the dishes again to order them.", {
        round: String(round),
      })
    : t(
        "Round {round} wasn’t paid, so it wasn’t sent to the kitchen. Add the dishes again to order them.",
        { round: String(round) },
      );
}
/** WP-2423 M38: a round neither sent nor paid yet, in the words of the table's payment timing. */
function roundStillOpen(
  round: number,
  byThisPhone: boolean,
  payLater: boolean,
  paymentState: CartRoundPaymentState | null,
  sender: TableRoundSender = someoneAtTheTable,
): string | null {
  if (paymentState === "WaitingForStaff") return roundWaitingForStaff(round, byThisPhone, sender);
  if (paymentState === "AwaitingPayment")
    return payLater
      ? roundNotPlacedYet(round, byThisPhone, sender)
      : roundBeingPaid(round, byThisPhone, sender);
  if (
    paymentState === "Cancelled" ||
    paymentState === "StaffDeclined" ||
    paymentState === "StaffCancelled" ||
    paymentState === "PaidNotMade" ||
    paymentState === "Returned"
  )
    return roundNotOrdered(round, payLater, paymentState, byThisPhone);
  return null;
}

type TableCartDishes = readonly { readonly displayName: string; readonly quantity: number }[];

/**
 * WP-2423 (shared-table-cart-staff-round, M37): what someone at the table changed, in one
 * sentence: added, removed, then smaller quantities ("" when nothing can be named).
 */
export function tableCartChangedDishes(change: {
  readonly added: TableCartDishes;
  readonly removed: TableCartDishes;
  readonly reduced: TableCartDishes;
}): string {
  const parts: string[] = [];
  if (change.added.length > 0)
    parts.push(t("added {dishes}", { dishes: tableCartAddedDishes(change.added) }));
  if (change.removed.length > 0)
    parts.push(t("removed {dishes}", { dishes: tableCartAddedDishes(change.removed) }));
  for (const line of change.reduced)
    parts.push(
      t("{dish} now ×{quantity}", { dish: line.displayName, quantity: String(line.quantity) }),
    );
  return parts.join(t("; "));
}

/** Sentence for a cart line warning, or null when the code carries nothing a customer can act on. */
export function cartItemWarningMessage(code: string): string | null {
  // Both are said by the line's ownership sentence instead.
  if (code === "OTHER_PARTICIPANT_ITEM" || code === "ADDER_LEFT_TABLE") return null;
  return cartItemWarnings[code] ?? t("Please check this item with staff before paying.");
}

/** Sentence for a quote warning or blocking reason. */
export function quoteIssueMessage(code: string, blocking: boolean): string {
  return (
    quoteIssues[code] ??
    (blocking
      ? t("This order can’t be paid yet. Ask staff for help.")
      : t("Please review your order before paying."))
  );
}

/** Short label when a line has no estimate. */
export function lineEstimateLabel(reasonCode: string): string {
  return lineEstimateReasons[reasonCode] ?? t("Priced at checkout");
}

/**
 * WP-2423 (M154): refusals that say exactly what happened; shown as the headline in place of the
 * general "can't be ordered as selected".
 */
export const specificCartIssues: readonly string[] = Object.freeze([
  "CATALOG_OPTION_NOT_OFFERED",
  "CATALOG_ITEM_UNAVAILABLE",
  "CATALOG_ITEM_SOLD_OUT",
  "CATALOG_CHOICES_CHANGED",
]);

/** Reasons the cart service gives for a rejected change, in customer words. */
export function cartIssueMessage(code: string): string | null {
  const known: Readonly<Record<string, string>> = {
    QUANTITY_OUT_OF_RANGE: t("Choose between 1 and 100 of an item."),
    OPTION_REQUIRED: t("A required choice is missing for this item."),
    OPTION_CONFLICT: t("Two of the chosen options can’t be combined."),
    OPTION_UNAVAILABLE: t("One of the chosen options is no longer available."),
    SELLABLE_UNAVAILABLE: t("This item is no longer available."),
    SOLD_OUT: t("This item is sold out right now."),
    // WP-2423 (cart-unsellable-dishes): the menu changed since the page was shown.
    CATALOG_OPTION_NOT_OFFERED: t(
      "One of your choices isn’t available right now. Please choose another.",
    ),
    CATALOG_ITEM_UNAVAILABLE: t("This item isn’t available right now."),
    // WP-2423 (M154): the real reason, said as the headline.
    CATALOG_ITEM_SOLD_OUT: t("This dish just sold out."),
    CATALOG_CHOICES_CHANGED: t("This dish was just updated. Check the choices again."),
    // WP-2423: the store's stock can't make the quantity asked.
    ITEM_SHORT: t("We can’t make that many right now. Choose fewer."),
    NOTE_TOO_LONG: t("Your note is too long."),
  };
  return known[code] ?? null;
}

/*
 * WP-2423 C5 text catalog. Every sentence a guest reads on the cart, checkout and order status
 * pages lives here under a stable key, so a second language is one more catalog of the same shape
 * (the components only read keys). Wording that needs a value is a function of that value. One
 * voice throughout: plain words with contractions ("You’re offline", "We couldn’t") and the
 * typographic apostrophe. Guarded by `inline-text-guard.test.ts`.
 */

/** Words shared by the order summaries and navigation of several pages. */
export const commonText = Object.freeze({
  get subtotal() {
    return t("Subtotal");
  },
  get discount() {
    return t("Discount");
  },
  get tax() {
    return t("Tax");
  },
  get tip() {
    return t("Tip");
  },
  get fees() {
    return t("Fees");
  },
  get total() {
    return t("Total");
  },
  get notePrefix() {
    return t("Note:");
  },
  get browseMenu() {
    return t("Browse menu");
  },
  get returnToMenu() {
    return t("Return to menu");
  },
  get checkingYourCart() {
    return t("Checking your cart…");
  },
  get emptyCartHeading() {
    return t("Your cart is empty");
  },
  get offlineHeading() {
    return t("You’re offline");
  },
  get tryAgain() {
    return t("Try again");
  },
  get orderProcessingHeading() {
    return t("Order still processing");
  },
  get checkoutInProgressHeading() {
    return getTablePaymentTiming() === "PayLater"
      ? t("Someone at your table is placing an order")
      : t("Another guest is checking out");
  },
  /**
   * Owner #26 (DEC-PRICE-HOLD): how long the price of this cart is kept. A menu change inside it
   * does not change what the guest pays; after it the cart is priced again.
   */
  priceKeptFor: (remaining: string) => t("Your price is kept for {remaining}.", { remaining }),
  /** Owner #26 (DEC-PRICE-HOLD), AGENTS.md warn before timeouts: the hold's last minute. */
  get priceKeptLastMinute() {
    return t("Your price is kept for 1 more minute. Continue now, or we’ll check prices again.");
  },
});

// --- cart page (cart/CartPage.tsx) ---

/** The cart page, its lines, summary and recovery states. */
export const cartText = Object.freeze({
  get pageHeading() {
    return t("Your cart");
  },
  /** Batch 63 (CDI-1): dishes still in the cart, unsent, when the table started paying. */
  unsent: Object.freeze({
    get heading() {
      return t("Not sent to the kitchen");
    },
    get ask() {
      return t("Ask staff to add these");
    },
    get asked() {
      return t("Staff have been asked to come to your table");
    },
    get askInPerson() {
      return t("Ask a staff member to add these dishes.");
    },
    /**
     * Batch 66 (v15 b65 live, extra finding): once the table's bill is paid these dishes never
     * reach that bill (Dining takes no round after payment), so the guest is told they were not
     * ordered and not charged, never to have staff add them.
     */
    get notCharged() {
      return t("These dishes weren’t ordered, and you aren’t charged for them.");
    },
    /** What the page's status says (screen readers): never "add more" beside an unsent dish. */
    status: (heading: string, paid = false) =>
      paid
        ? t("{heading}. Some dishes weren’t sent to the kitchen and aren’t charged.", { heading })
        : t("{heading}. Some dishes weren’t sent to the kitchen.", { heading }),
  }),
  /** M116: the cart while only looking at a closed (or paused) Store's menu. */
  storeNotTakingOrders: (storeDisplayName: string) =>
    t("{storeDisplayName} isn’t taking orders right now", { storeDisplayName }),
  get backToMenu() {
    return t("Back to menu");
  },
  get loadingHeading() {
    return t("Loading cart");
  },
  get emptyBody() {
    return t("Add something from the menu to get started.");
  },
  get itemsHeading() {
    return t("Items");
  },
  itemCount: (count: number) => (count === 1 ? t("1 item") : t("{count} items", { count })),
  get actionsLabel() {
    return t("Cart actions");
  },
  get continueShopping() {
    return t("Continue shopping");
  },
  get checkout() {
    return t("Checkout");
  },
  /** WP-2423 item 6: at a table that pays at the end; nobody is paying now. */
  get placeOrder() {
    return t("Place order");
  },
  placeOrderWithTotal: (total: string) => t("Place order · {total}", { total }),
  get placingOrder() {
    return t("Placing your order…");
  },
  /** While the cart doesn't know yet how this table pays. */
  get continueWaiting() {
    return t("Continue");
  },
  get allergiesBeforeOrdering() {
    return t("Allergies? Ask a staff member before you order.");
  },
  alsoPlacesOthers: (count: number) =>
    count === 1
      ? t("This also places 1 item another guest added.")
      : t("This also places {count} items other guests added.", { count }),
  get placedSlowly() {
    return t("Still working on it.");
  },
  get checkYourTable() {
    return t("Check your table");
  },
  get orderUnconfirmed() {
    return t(
      "We couldn’t confirm your order was placed. Try again — it is never placed twice. You can also tell a staff member what you’d like.",
    );
  },
  get orderNotPlaced() {
    return t(
      "We couldn’t place your order, so nothing was sent. Try again, or tell a staff member what you’d like.",
    );
  },
  get lastOrderPlaced() {
    return t("Your last order was placed.");
  },
  get lastOrderPlacedHeld() {
    return t("Your last order was placed. Staff confirm it first.");
  },
  get stillInYourCart() {
    return t("The dishes below are still in your cart and haven’t been ordered.");
  },
  priceChangedTotal: (total: string) =>
    t("The price changed since you added this. It now comes to {total} with tax.", { total }),
  orderComesTo: (total: string) => t("This order comes to {total} with tax.", { total }),
  orderComesToWithFees: (total: string) =>
    t("This order comes to {total} with tax and fees.", { total }),
  /** WP-2423 M74: dishes whose price changed since they were added. */
  get pricesChangedSinceAdded() {
    return t("Prices changed since you added these:");
  },
  get acceptAtCheckout() {
    return t("Checkout asks you to accept the new prices before you pay.");
  },
  /**
   * WP-2423 price-hold-dish-changes (DEC-PRICE-HOLD §3): a dish the restaurant renamed or whose
   * allergens it changed since it was added, or a price that went up, is confirmed before ordering.
   */
  get dishesChangedSinceAdded() {
    return t("Some dishes changed since you added them.");
  },
  get confirmChangesAtCheckout() {
    return t("Checkout asks you to confirm these changes before you pay.");
  },
  get confirmChanges() {
    return t("I have read these changes");
  },
  get confirmChangesToOrder() {
    return t("Tick the box above to place your order.");
  },
  get readChangesBeforeOrdering() {
    return t(
      "A dish changed since you added it. Nothing was ordered. Read the changes above, tick the box, then place your order.",
    );
  },
  get changesNotChecked() {
    return t(
      "We couldn’t check whether a dish changed since you added it, so nothing was ordered or charged. Try again, or ask staff.",
    );
  },
  get someonePlacedIt() {
    return t("Someone at your table just placed this order.");
  },
  get seeYourTable() {
    return t("See your table");
  },
  /** What a screen reader hears when the cart changes state; never the state's internal name. */
  stateAnnouncement: Object.freeze({
    get loading() {
      return t("Loading your cart…");
    },
    get empty() {
      return t("Your cart is empty.");
    },
    get ready() {
      return t("Your cart is up to date.");
    },
    get "command-pending"() {
      return t("Updating your cart…");
    },
    get "offline-readonly"() {
      return t("You’re offline. Your cart can’t be changed until you reconnect.");
    },
    get "replacement-forbidden"() {
      return t("Your cart can’t be changed from this session. See the message on this page.");
    },
    get "session-expired"() {
      return t("Your session ended. Scan the location QR code again to continue.");
    },
    get "not-found"() {
      return t("This cart isn’t available. See the message on this page.");
    },
    get conflict() {
      return t("Your cart changed. Review it before trying again.");
    },
    get validation() {
      return t("Couldn’t update your cart. Review this item and try again.");
    },
    get "rate-limited"() {
      return t("Couldn’t update your cart. Wait a moment, then try again.");
    },
    get "order-processing"() {
      return t("Your order is still processing.");
    },
    get "checkout-in-progress"() {
      return getTablePaymentTiming() === "PayLater"
        ? t("Someone at your table is placing an order.")
        : t("Another guest is checking out.");
    },
    get "table-checking-out"() {
      // Batch 48: Cart says the card's own words instead (paid or not, from the table read).
      return t("Your table is paying the bill. Ask staff if you want to add more.");
    },
    get "participation-ended"() {
      return participationEndedText()[0];
    },
    get "not-seated"() {
      return getGuestTableStarter() !== null
        ? t("Add a dish from the menu to start.")
        : isGuestTableQuestion()
          ? t("First tell us if you’re with the people at this table.")
          : t("You can order once staff seat you.");
    },
    get expired() {
      return t("Your cart expired. See the message on this page.");
    },
    get abandoned() {
      return t("Your cart is closed. See the message on this page.");
    },
    get "command-failed"() {
      return t("Couldn’t confirm your change. Try again.");
    },
    get unavailable() {
      return t("Couldn’t update your cart. Try again.");
    },
  } satisfies Readonly<Record<CartState["status"], string>>),
  line: Object.freeze({
    get addedByAnotherGuest() {
      return t("Added by another guest. Only they can change this item.");
    },
    /** WP-2423 (guest-cart-503): another phone's line that can't be sold now blocks the table. */
    get addedByAnotherGuestRemovable() {
      return t("Added by another guest. Anyone at the table can remove it now.");
    },
    /** WP-2423 (same-table-ordering): the phone that added it can no longer act at the table. */
    get addedByPhoneThatLeft() {
      return t(
        "Added by a phone that has left this table. Anyone at the table can change or remove it.",
      );
    },
    /** WP-2423 (same-table-ordering): another phone sent a round from this cart lately. */
    /** M38: with where that round's payment stands (null: not said), per the table's timing. */
    roundSentByTable: (
      round: number,
      paymentState: CartRoundPaymentState | null = null,
      payLater = false,
      sender: TableRoundSender = someoneAtTheTable,
    ) =>
      roundStillOpen(round, false, payLater, paymentState, sender) ??
      // WP-2423 batch 28: staff sent the table's round with this phone's dishes in it (the guest
      // pressed Place order as staff pressed Send): said plainly, never "nothing was placed".
      (sender.enteredByStaff
        ? sender.withThisPhoneDishes
          ? t("Staff sent your dishes to the kitchen in round {round}.", { round: String(round) })
          : t("Staff sent round {round} to the kitchen.", { round: String(round) })
        : t("Round {round} was sent by someone at your table.", { round: String(round) })),
    /** WP-2423 M38: the guest paying for their round stops and puts its dishes back. */
    get roundWithdraw() {
      return t("Don’t pay. Put the dishes back");
    },
    roundWithdrawOutcome: (
      outcome:
        "Returned" | "Paid" | "PaymentPending" | "NotWithdrawable" | "TableClosed" | "Unknown",
    ) =>
      outcome === "Returned"
        ? t("The dishes are back in the cart. Nothing was charged.")
        : outcome === "Paid"
          ? t("Your payment went through, so this round is paid and goes to the kitchen.")
          : outcome === "PaymentPending"
            ? t("Your payment may still be going through. Wait a minute, then check again.")
            : outcome === "TableClosed"
              ? t("This table is closed, so the dishes can’t go back to the cart. Ask staff.")
              : outcome === "NotWithdrawable"
                ? t("This round can’t be stopped now. Ask staff if you need help.")
                : t("We couldn’t reach the store. Try again; nothing is done twice."),
    /** WP-2423 shared-table-checkout (c): staff took a dish out of the table's cart. */
    staffRemoved: (dish: string) => t("Staff removed {dish} from the cart.", { dish }),
    /** The same, for a dish on no current menu (it has no name to show). */
    get staffRemovedUnnamed() {
      return t("Staff removed a dish from the cart.");
    },
    /**
     * WP-2423 M38: this phone's own round that is still open (being paid, not placed yet, waiting
     * for staff) or will not be made; null once it went to the kitchen (nothing to say then).
     */
    roundSentByThisPhone: (round: number, paymentState: CartRoundPaymentState, payLater: boolean) =>
      roundStillOpen(round, true, payLater, paymentState),
    get removeUnavailableFirst() {
      return t("Remove the dishes that aren’t available right now, then order.");
    },
    get removeUnavailableBeforeCheckout() {
      return t("Remove the dishes that aren’t available right now, then check out.");
    },
    quantityGroupLabel: (item: string) => t("Quantity for {item}", { item }),
    decreaseLabel: (item: string) => t("Decrease {item} quantity", { item }),
    quantityLabel: (item: string) => t("{item} quantity", { item }),
    /** Batch 51: a line only the guest who added it can change shows its quantity, no controls. */
    get quantity() {
      return t("Quantity");
    },
    increaseLabel: (item: string) => t("Increase {item} quantity", { item }),
    get remove() {
      return t("Remove");
    },
    /** v15 batch-5: each line's Remove names its dish for a screen reader. */
    removeLabel: (item: string) => t("Remove {item}", { item }),
  }),
  summary: Object.freeze({
    get heading() {
      return t("Order summary");
    },
    get checkoutUnavailable() {
      return t("This cart can’t be checked out right now.");
    },
    get totalAtCheckout() {
      return t("Your total, including tax, is calculated at checkout.");
    },
    get subtotalBeforeTax() {
      return t("Subtotal before tax");
    },
    get taxAtCheckout() {
      return t("Tax is added at checkout.");
    },
    /** WP-2423 item 6: a table that pays at the end. */
    get taxOnTableBill() {
      return t("Tax is added to your table’s bill.");
    },
    get totalOnTableBill() {
      return t("Prices and tax are on your table’s bill.");
    },
    get pricesExpired() {
      return t("These prices have expired. Checkout will price your order again.");
    },
  }),
  /** Heading and sentence for each recoverable cart failure. */
  failure: Object.freeze({
    get replacementForbidden() {
      return [
        t("Cart replacement not permitted"),
        t(
          "This session isn’t part of the table any more, or only the person who started the table can restart this cart. Scan the table QR code again or ask staff for help.",
        ),
      ] as const;
    },
    get notSeated() {
      const waiting = tableWaitingToOpen();
      // WP-2423 DEC-DINING-GUEST-TABLE-START: this table starts with the guest's first dish.
      return getGuestTableStarter() !== null
        ? ([
            t("Nothing in your cart yet"),
            t("Add a dish from the menu and this table starts for you."),
          ] as const)
        : isGuestTableQuestion()
          ? ([
              t("Nothing in your cart yet"),
              t("First tell us if you’re with the people at this table."),
            ] as const)
          : waiting !== null
            ? // Batch 42 (v15 b41 live): staff open this table; the start page waits for them.
              ([
                tableNotOpenHeading(waiting.storeDisplayName, waiting.tableLabel),
                tableNotOpenWaitText(),
              ] as const)
            : !isUnseatedTableScan()
              ? // M115: an open table this phone hasn't joined (after a reload or a deep link too):
                // the table's page lets it join; nobody needs to seat it.
                ([
                  t("Join this table first"),
                  t("Join this table to order and see what your table has ordered."),
                ] as const)
              : ([
                  t("You can order once staff seat you"),
                  t("You can order once staff seat you. Ask a staff member, then scan again."),
                ] as const);
    },
    get goToStart() {
      return t("Go to the start");
    },
    get backToWaiting() {
      return backToWaitingText();
    },
    get participationEnded() {
      return participationEndedText();
    },
    get yourTable() {
      return t("Your table");
    },
    get joinThisTable() {
      return t("Join this table");
    },
    get tableCheckingOut() {
      // Batch 48: said calmly, as Menu says it; Cart's own page adds where the bill is.
      return [t("Your table is paying the bill"), t("Ask staff if you want to add more.")] as const;
    },
    // M126: said only when the visit really ended (a store that can't answer is "try again").
    get sessionExpired() {
      return [
        t("Your visit on this phone has ended"),
        t("Scan the QR code again to keep ordering."),
      ] as const;
    },
    get notFound() {
      return [
        t("Cart not found"),
        t("This cart isn’t available in your current session."),
      ] as const;
    },
    get conflict() {
      return [
        t("Cart changed"),
        t("The latest cart was loaded. Review your change before submitting again."),
      ] as const;
    },
    get validation() {
      return [t("Review this item"), t("This choice can’t be ordered as selected.")] as const;
    },
    get rateLimitedHeading() {
      return t("Please wait");
    },
    rateLimited: (retryAfterSeconds: number | null) =>
      retryAfterSeconds === null
        ? t("Try again shortly.")
        : t("Try again in {seconds} seconds.", { seconds: retryAfterSeconds }),
    get expiredHeading() {
      return t("Cart expired");
    },
    get expiredDineIn() {
      return t(
        "This cart timed out. Return to the menu and add an item; your table continues with a new cart.",
      );
    },
    get expiredOther() {
      return t("This cart can’t accept more items. Ask staff for help continuing your order.");
    },
    get abandoned() {
      return [t("Cart closed"), t("This cart was abandoned and can’t be changed.")] as const;
    },
    get commandFailed() {
      return [
        t("We couldn’t confirm this change"),
        t("The network or the store’s system was busy. Trying again won’t change it twice."),
      ] as const;
    },
    get unavailable() {
      return [
        t("We couldn’t load your cart"),
        t("Your cart is kept and nothing was changed. Try loading it again."),
      ] as const;
    },
    /** WP-2423 (outage-reads-and-retry): the store's system said it is busy and when to retry. */
    get busyHeading() {
      return t("The store’s system is busy");
    },
    busyRead: (seconds: number) =>
      t("Your cart is kept. It loads again by itself in {seconds} seconds.", { seconds }),
    busyChange: (seconds: number) =>
      t("Nothing was changed. Try again in {seconds} seconds.", { seconds }),
    get notEnoughLeftHeading() {
      return t("Not enough left");
    },
    get retrySameOperation() {
      return t("Try this again");
    },
    get refreshCart() {
      return t("Refresh cart");
    },
  }),
  offline: Object.freeze({
    get reconnectToLoad() {
      return t(
        "Your cart can’t open without a connection. It opens again by itself when you’re back online. Nothing was changed.",
      );
    },
  }),
  featureDisabled: Object.freeze({
    get heading() {
      return t("Ordering is paused");
    },
    get body() {
      return t("Cart ordering isn’t enabled at this location right now.");
    },
  }),
  closed: Object.freeze({
    get expiredHeading() {
      return t("Cart expired");
    },
    get closedHeading() {
      return t("Cart closed");
    },
    get body() {
      return t("This cart can’t accept more items. Your previously paid orders remain unchanged.");
    },
    get anyoneCanRestart() {
      return t(
        "Anyone at your table can start an empty cart to keep ordering. Items that weren’t ordered aren’t copied.",
      );
    },
    get starterCanRestart() {
      return t(
        "The person who started the table can start an empty cart to continue ordering. Previous items won’t be copied.",
      );
    },
    get startEmptyCart() {
      return t("Start an empty cart");
    },
    get askStaff() {
      return t("Ask staff for help continuing your order.");
    },
  }),
  get stale() {
    return t("Your cart may be out of date. Refresh before making a change.");
  },
  get quoteExpired() {
    return t("Prices have expired. Checkout will price your order again.");
  },
});
// --- end cart page ---

// --- checkout page (checkout/CheckoutPage.tsx, checkout/CheckoutDetailsForm.tsx) ---
/** Checkout review page and the details form inside it. */
export const checkoutText = Object.freeze({
  get pageTitle() {
    return t("Checkout");
  },
  get progressLabel() {
    return t("Checkout progress");
  },
  get progressReview() {
    return t("Review");
  },
  get progressPay() {
    return t("Pay");
  },
  get progressDone() {
    return t("Done");
  },
  get loadingHeading() {
    return t("Loading checkout");
  },
  get emptyCartBody() {
    return t("Add something from the menu before checking out.");
  },
  get orderHeading() {
    return t("Your order");
  },
  get editCart() {
    return t("Edit cart");
  },
  get calculatingTotal() {
    return t("Calculating your total…");
  },
  get tip() {
    return t("Tip");
  },
  /** b26: the summary's Tip line before the guest chooses (nothing is chosen for them). */
  get tipNotChosen() {
    return t("Not chosen");
  },
  get pricesExpired() {
    return t(
      "We’ve stopped keeping your price. Tap Refresh prices: any price that changed is shown before you pay. Your details are kept.",
    );
  },
  /**
   * Owner #26 (DEC-PRICE-HOLD) / WP-2423 M125: how long the confirmed price is kept (m:ss). Inside
   * it a menu change does not change what the guest pays.
   */
  priceKeptFor: (left: string) => t("Your price is kept for {left}", { left }),
  /** WP-2423 M74: after the dishes whose price changed. */
  newTotal: (total: string) => t("New total {total}", { total }),
  get acceptNewPrices() {
    return t("I accept the new prices");
  },
  /** WP-2423 M132: a typed tip above the order, and one above 30 % of it. */
  tipTooLarge: (subtotal: string) =>
    t(
      "A tip can’t be more than the order itself ({subtotal}). Ask staff if you’d like to leave more.",
      {
        subtotal,
      },
    ),
  confirmLargeTip: (tip: string, subtotal: string) =>
    t("Tip {tip} on a {subtotal} order?", { tip, subtotal }),
  yesTip: (tip: string) => t("Yes, tip {tip}", { tip }),
  get changeTip() {
    return t("Change tip");
  },
  /** WP-2423 M114: the button while the order is being priced. */
  get gettingYourTotal() {
    return t("Getting your total…");
  },
  get refreshPrices() {
    return t("Refresh prices");
  },
  get priceChanged() {
    return t("Price changed. Confirm the new total before continuing.");
  },
  get confirmChangedPrice() {
    return t("I confirm the changed price");
  },
  get pricesNeedRefreshHeading() {
    return t("Prices need a refresh");
  },
  get previousPricesExpired() {
    return t("Your previous prices expired. Refresh to price your order again.");
  },
  get cartChanged() {
    return t("Your cart changed. Refresh to price the current cart.");
  },
  /**
   * WP-2423 (same-table-ordering): another phone at the table changed the cart meanwhile.
   * `changes`: what changed, as `tableCartChangedDishes` words it ("" when nothing can be named). */
  tableCartChangedBy: (changes: string) =>
    changes === ""
      ? t("Someone at your table changed the cart.")
      : t("Someone at your table changed the cart: {changes}.", { changes }),
  /**
   * v15 batch 7: dishes staff took out, never put down to someone at the table. `dishes`: as
   * `tableCartAddedDishes` words them.
   */
  tableCartStaffRemoved: (dishes: string) => t("Staff removed {dishes} from the cart.", { dishes }),
  /**
   * v15 batch 7 (DEC-DINING-CHECKOUT-SCOPE 15): this phone's choice of dishes to pay ended before
   * it paid; nothing was charged, and it chooses again. `byStaff`: the dishes staff took out, as
   * `tableCartAddedDishes` words them ("" when it was not staff).
   */
  tableChoiceEnded: (byStaff: string) =>
    byStaff === ""
      ? t(
          "The cart changed, so the dishes you chose to pay for are no longer set aside. Nothing was charged. Choose again what you pay for.",
        )
      : t(
          "Staff removed {dishes} from the cart, so the dishes you chose to pay for are no longer set aside. Nothing was charged. Choose again what you pay for.",
          { dishes: byStaff },
        ),
  get chooseAgain() {
    return t("Choose again");
  },
  get checkOutWithNewTotal() {
    return t("Check out with the new total");
  },
  /**
   * WP-2423 (same-table-ordering): these dishes left in a round someone at the table sent.
   * M38: a round still being paid, or closed unpaid, is never called paid and sent.
   */
  tableCartSent: (
    round: number,
    byThisPhone: boolean,
    payLater: boolean,
    paymentState: CartRoundPaymentState | null = null,
    enteredByStaff = false,
  ) =>
    // The round took this cart's dishes, so this phone's dishes are in it.
    roundStillOpen(round, byThisPhone, payLater, paymentState, {
      enteredByStaff,
      withThisPhoneDishes: true,
    }) ??
    (byThisPhone
      ? t("You already sent these dishes (round {round}).", { round: String(round) })
      : payLater
        ? t("These dishes were sent to the kitchen by someone at your table (round {round}).", {
            round: String(round),
          })
        : t("These dishes were paid and sent by someone at your table (round {round}).", {
            round: String(round),
          })),
  get tableCartSentMore() {
    return t("Dishes added since then are still in the cart.");
  },
  get seeYourTable() {
    return t("See your table");
  },
  get goToYourCart() {
    return t("Go to your cart");
  },

  get cartValidation() {
    return t(
      "Something in your cart can’t be ordered as selected. Review your cart, then refresh.",
    );
  },
  get pricingUnavailable() {
    return t(
      "We couldn’t price your order just now. Try again in a moment; if it still doesn’t work, ask staff to take your order.",
    );
  },
  get attentionHeading() {
    return t("Checkout needs attention");
  },
  get offline() {
    return t("You’re offline. Reconnect to continue; nothing will be submitted automatically.");
  },
  get pricingOutcomeUnknown() {
    return t("We couldn’t confirm your prices. Retry to continue without creating a second order.");
  },
  get sessionEnded() {
    return t("Your session ended. Scan the location QR code again to continue.");
  },
  get retryPricing() {
    return t("Retry pricing");
  },
  get tipAmountLabel() {
    return t("Tip amount");
  },
  get noTip() {
    return t("No tip");
  },
  tipPercent: (percent: number) => `${percent}%`,
  get tipOther() {
    return t("Other");
  },
  tipCustomLabel: (symbol: string) => t("Tip ({symbol})", { symbol }),
  get tipInvalid() {
    return t("Enter a valid amount with up to two decimal places.");
  },
  get tipHelp() {
    return t("Enter an amount in dollars. Your tip is fixed when you continue to payment.");
  },
  get paymentLabel() {
    return t("Payment");
  },
  get savingYourDetails() {
    return t("Saving your details…");
  },
  get preparingPayment() {
    return t("Preparing secure payment…");
  },
  get changeYourCart() {
    return t("Change your cart");
  },
  /** WP-2423 store-service-controls (v15 M30): said after why a new order was not taken. */
  get notCharged() {
    return t("This order hasn’t been charged.");
  },
  get storeClosed() {
    return t(
      "The store isn’t taking new orders right now — it’s closed, or the kitchen has stopped taking orders for today — so this order hasn’t been charged. To add something, ask a staff member.",
    );
  },
  /**
   * WP-2423 (checkout-session-outage): the kitchen has taken all the online pickup orders it can
   * make this hour (orders at the counter count too). Said plainly, with what the guest can do.
   */
  get pickupFull() {
    return t(
      "The kitchen has taken all the pickup orders it can make this hour, so this order hasn’t been charged. You can try again later, or order at the counter.",
    );
  },
  /** WP-2423: the restaurant listed a menu change while this guest was checking out. */
  get menuUpdatedPricedAgain() {
    return t(
      "The restaurant just updated its menu, so we priced your order again. Nothing was sent or charged. Check the total, then continue.",
    );
  },
  /**
   * WP-2423 (pickup-capacity-and-retry): the price held for this checkout ran out while the guest
   * waited (for a pickup place, say), so the order was priced again.
   */
  get priceHoldEndedPricedAgain() {
    return t(
      "The price we held for you ran out while you waited, so we priced your order again. Nothing was sent or charged. Check the total, then continue.",
    );
  },
  get checkoutUnconfirmed() {
    return t("We couldn’t start your checkout. This order hasn’t been charged. Try again.");
  },
  get checkoutUnconfirmedAfterCard() {
    return t("We couldn’t confirm checkout. Retry to recover the same checkout.");
  },
  get checkoutRefused() {
    return t(
      "We couldn’t continue this checkout. Review your cart and scan the QR code again if needed.",
    );
  },
  get checkoutCartChanged() {
    return t(
      "Your cart changed while you were checking out, so nothing was placed. Check it, then continue.",
    );
  },
  /** WP-2423 batch 29: said while the page checks what that change was (often a round being sent). */
  get tableRoundMaybeBeingSent() {
    return t(
      "Your table’s cart just changed, maybe because a round is being sent for your table. Wait a moment while this page checks.",
    );
  },
  /** WP-2423 item 6: at a shared table the change is usually another guest's, and nothing went out. */
  get tableCartChanged() {
    return t(
      "Your table’s cart changed, so nothing was placed yet. Check it, then tap Place order.",
    );
  },
  get retryCheckout() {
    return t("Retry checkout");
  },
  get placeOrderAgain() {
    return t("Place order again");
  },
  get roundNotPlacedYet() {
    return t(
      "This round hasn’t been placed yet. Tap Place order again; it won’t be ordered twice.",
    );
  },
  get backToYourTable() {
    return t("Back to your table");
  },
  get backToTheMenu() {
    return t("Back to the menu");
  },
  get continueToPayment() {
    return t("Continue to payment");
  },
  /**
   * v15 2026-11-11 b10: a changed dish or a new price waits for the guest's tick at the top of the
   * page; the button far below says why it can't be pressed yet.
   */
  get tickChangesToPay() {
    return t("Tick the box above to continue to payment.");
  },
  /** WP-2423 item 8 ⑦: no tip is chosen for the guest, "No tip" included. */
  /** Batch 63 (F09): under the disabled "Continue to payment" until a tip is chosen. */
  get chooseTipFirst() {
    return t("Choose a tip first");
  },
  continueToPaymentWithTotal: (total: string) => t("Continue to payment · {total}", { total }),
  /** DEC-DINE-IN-PAY-LATER: a table that pays once at the end. */
  get placeOrder() {
    return t("Place order");
  },
  placeOrderWithTotal: (total: string) => t("Place order · {total}", { total }),
  get sendToKitchenNote() {
    return t("Nothing is charged now. Your table pays once at the end.");
  },
  get placingOrder() {
    return t("Placing your order…");
  },
  get orderUnconfirmed() {
    return t("We couldn’t confirm your order was placed. Try again — it is never placed twice.");
  },
  get tablePaysAsItOrders() {
    return t("This table pays for each round as it orders. Continue to payment instead.");
  },
  get continueNote() {
    return t("You’ll enter your card on the next step. Nothing is charged until you confirm.");
  },
  /** Internal testing with the simulated payment: no card is asked for and nothing is charged. */
  get continueNoteSimulated() {
    return t(
      "Next you’ll confirm a test payment. This is internal testing: no card is needed and no real money is charged.",
    );
  },
  // Details form (checkout/CheckoutDetailsForm.tsx)
  get detailsLabel() {
    return t("Checkout details");
  },
  get detailsLoading() {
    return t("Loading checkout details…");
  },
  get detailsLoadFailed() {
    return t("We couldn’t load your checkout details. Refresh your checkout to try again.");
  },
  get reloadDetails() {
    return t("Reload checkout details");
  },
  get detailsHeadingPickup() {
    return t("Your details");
  },
  get receipt() {
    return t("Receipt");
  },
  get pickupContactLegend() {
    return t("Pickup contact");
  },
  get pickupContactPurpose() {
    return t(
      "The store uses this only to contact you about this order, for example if an item sold out. It’s deleted 30 days after your order, and you can remove it sooner from your order page.",
    );
  },
  get pickupName() {
    return t("Pickup name");
  },
  get contactMethod() {
    return t("Contact method");
  },
  get contactMethodPhone() {
    return t("Phone");
  },
  get contactMethodEmail() {
    return t("Email");
  },
  get mobileNumber() {
    return t("Mobile number");
  },
  get pickupEmail() {
    return t("Pickup email");
  },
  /** M111: said on the field itself, which is marked invalid and gets the focus. */
  get mobileNumberInvalid() {
    return t("Enter a mobile number like 613 555 0123.");
  },
  get emailInvalid() {
    return t("Enter an email like name@example.com.");
  },
  get dineInNoContact() {
    return t("No contact details are required for your dine-in order.");
  },
  get receiptOnOrderPage() {
    return t("Your receipt appears on your order page, where you can print or save it.");
  },
  /** DEC-PILOT-NOTIFICATIONS: shown only when the store can actually send that message. */
  get orderTextsPhone() {
    return t("We’ll also text you when the store has your order and when it’s ready.");
  },
  get orderTextsEmail() {
    return t("We’ll also email you when the store has your order and when it’s ready.");
  },
  get emailReceipt() {
    return t("Email my receipt");
  },
  get receiptEmail() {
    return t("Receipt email");
  },
  get receiptEmailPurpose() {
    return t(
      "We send your receipt to this address once. It’s deleted 30 days after your order, and you can remove it sooner from your order page.",
    );
  },
  get agreePolicies() {
    return t("I’ve read and agree to the policies above");
  },
  get detailsExpired() {
    return t("Checkout information expired. Get a current quote and reload details before saving.");
  },
  get savingDetails() {
    return t("Saving checkout details…");
  },
  get detailsSaved() {
    return t("Checkout details saved.");
  },
  get detailsInvalid() {
    return t(
      "Check your contact and receipt fields. Enter a mobile number such as 416 555 0123, or include the country code for numbers outside North America.",
    );
  },
  get detailsCheckoutChanged() {
    return t("Your checkout changed. Reload details before trying again.");
  },
  get detailsSaveUnconfirmed() {
    return t("We couldn’t confirm your details were saved. Retry saving before changing them.");
  },
  get retrySavingDetails() {
    return t("Retry saving details");
  },
  /** WP-2423 M112: under the field Continue found a problem with. */
  get enterYourName() {
    return t("Enter your name");
  },
  get enterEmail() {
    return t("Enter an email address, like name@example.com");
  },
  get acceptPoliciesToContinue() {
    return t("Tick this to continue");
  },
});
// --- end checkout page ---

// --- order status page (order-status/OrderStatusPage.tsx, order-status/ContactDetailsSection.tsx) ---
/** Order status page and its contact details section. */
export const orderStatusText = Object.freeze({
  get pageEyebrow() {
    return t("Order status");
  },
  get pageHeading() {
    return t("Track your order");
  },
  /** Figma v1: a pickup order's steps, and whether each is done or happening now. */
  timeline: Object.freeze({
    get label() {
      return t("Order progress");
    },
    get steps() {
      return [
        // The order page says "Payment received", never "Paid" (it would read as the amount).
        t("Payment received"),
        t("Accepted by the store"),
        t("Being made"),
        t("Ready for pickup"),
        t("Picked up"),
      ] as const;
    },
    get done() {
      return t("Done");
    },
    /**
     * Batch 63 (F16): the step happening now. "Now" beside "Accepted by the store" read as "it
     * was accepted now" before the store had accepted; a step waiting on the store or the guest
     * says "Waiting", the kitchen making the order says "In progress".
     */
    current(step: number) {
      return step === 2 ? t("In progress") : t("Waiting");
    },
  }),
  /** Why the store cancelled, keyed by the server's reason code. */
  cancelReason: Object.freeze({
    get CustomerRequest() {
      return t("The store cancelled it at your request.");
    },
    get SoldOut() {
      return t("An item you ordered sold out.");
    },
    get StoreError() {
      return t("The store couldn’t prepare it.");
    },
    get DuplicateOrder() {
      return t("It was a duplicate of another order.");
    },
    get GuestLeft() {
      // Batch 76 (polish 70, v15 b74 live): said while the table was still open, and of rounds
      // that were paid and sent to the kitchen.
      return t("Cancelled after your party left.");
    },
  }),
  get staffRefunded() {
    return t("Your payment was refunded in full.");
  },
  get staffRefundPending() {
    return t("Refund pending — your payment is being returned in full.");
  },
  itemCancelled: (refund: string, amount: string) =>
    t("Cancelled · {refund}{amount}", { refund, amount }),
  get itemRefunded() {
    return t("Refunded");
  },
  get itemRefundPending() {
    return t("Refund pending");
  },
  cancelledItemsRefunded: (amount: string) =>
    t(
      "Cancelled items: {amount} refunded to your original payment (tax and their share of any tip included).",
      { amount },
    ),
  cancelledItemsRefundedWithTip: (amount: string, tip: string) =>
    t("Cancelled items: {amount} refunded to your original payment, including {tip} of the tip.", {
      amount,
      tip,
    }),
  cancelledItemsRefundedNoTip: (amount: string) =>
    t("Cancelled items: {amount} refunded to your original payment (tax included).", { amount }),
  cancelledItemsRefundPending: (amount: string) =>
    t(
      "Cancelled items: a refund of {amount} to your original payment is pending (tax and their share of any tip included).",
      { amount },
    ),
  /** The order's progress heading and sentence, per situation. */
  progress: Object.freeze({
    get storeCancelledHeading() {
      return t("Order cancelled by the store");
    },
    get notAcceptedHeading() {
      return t("Order not accepted");
    },
    get notAcceptedRefunded() {
      return t(
        "The store couldn’t accept your order, so your payment was refunded to your original payment method.",
      );
    },
    get notAcceptedRefunding() {
      return t(
        "The store couldn’t accept your order, so your payment is being refunded to your original payment method.",
      );
    },
    get awaitingStoreHeading() {
      return t("Waiting for the store");
    },
    get awaitingStore() {
      return t("The store hasn’t confirmed your order yet. Please wait or contact the store.");
    },
    get cancelledHeading() {
      return t("Order cancelled");
    },
    get unpaidPickupCancelled() {
      return t(
        "Payment wasn’t completed within 30 minutes, so this order was cancelled. If a payment still goes through, it will be refunded automatically.",
      );
    },
    get collectedHeading() {
      return t("Order collected");
    },
    get collected() {
      return t("Your order has been collected. Enjoy!");
    },
    /** WP-2423 M10: every item was refunded and the store will not make it. */
    get refundedNothingToCollectHeading() {
      return t("Refunded, nothing to collect");
    },
    get refundedNothingToCollect() {
      return t(
        "The store refunded everything on this order and won’t make it. The money goes back to your original payment.",
      );
    },
    get notCollectedHeading() {
      return t("Not collected");
    },
    get notCollected() {
      return t(
        "The store closed this pickup after the pickup time ended. Contact the store about your order or a refund.",
      );
    },
    // WP-2423 store-service-controls (v15 M46, Owner item 9): closed by staff at closing time.
    get closedForDayHeading() {
      return t("The store has closed");
    },
    get closedForDay() {
      return t(
        "The store closed for the day before this pickup was collected. Contact the store about your order or a refund.",
      );
    },
    get cancelled() {
      return t("Your order has been cancelled.");
    },
    get rejected() {
      return t("Your order wasn’t accepted.");
    },
    get remakingPickupHeading() {
      return t("Remaking part of your order");
    },
    get remakingPickup() {
      return t(
        "We’re remaking part of your order. We’ll have it ready shortly — please wait before collecting it.",
      );
    },
    get remakingDineInHeading() {
      return t("Remaking an item");
    },
    get remakingDineIn() {
      return t("We’re remaking an item for you. It will be brought to your table shortly.");
    },
    /** DEC-DINING-GUEST-TABLE-START: nobody brings dishes to a table a guest started. */
    remakingByNumber(number: string) {
      return t(
        "We’re remaking an item for you. Collect order {number} at the counter when it’s ready.",
        { number },
      );
    },
    readyByNumber(number: string) {
      return t("Ready · collect order {number} at the counter", { number });
    },
    get servedHeading() {
      return t("Items served");
    },
    get served() {
      return t("All listed items have been served.");
    },
    get completeHeading() {
      return t("Order complete");
    },
    get complete() {
      return t("Your order is complete. Thank you for visiting!");
    },
    /** WP-2423 M18: a pickup placed but not paid yet (it is cancelled at payBy, never charged). */
    get unpaidHeading() {
      return t("Not paid yet");
    },
    unpaid: (time: string) =>
      t("Pay by {time}, or the order is cancelled and you won’t be charged.", { time }),
    get unpaidEndedHeading() {
      return t("Time to pay has ended");
    },
    get unpaidEnded() {
      return t("This order is being cancelled; you haven’t been charged.");
    },
    get unpaidElsewhere() {
      return t("Finish paying on the phone you ordered with, or ask a staff member for help.");
    },
    /** WP-2423 M18 review: the payment result could not be read (network or server down). */
    get paymentUnchecked() {
      return t("Couldn’t check your payment. Try again.");
    },
    get paymentUncheckedRetry() {
      return t("Try again");
    },
    get awaitingPaymentHeading() {
      return t("Waiting for payment");
    },
    get awaitingPaymentSomeServed() {
      return t(
        "Everything paid for has been served. The kitchen starts the next round once it’s paid.",
      );
    },
    get awaitingPayment() {
      return t("The kitchen starts your order once it’s paid.");
    },
    get servingHeading() {
      return t("Serving your order");
    },
    get serving() {
      return t("Some items have been served. Check the remaining items below.");
    },
    get readyPickupHeading() {
      return t("Ready for pickup");
    },
    get readyPickup() {
      return t("Your order is ready. Collect it at the counter.");
    },
    get readyDineInHeading() {
      return t("Your order is ready");
    },
    get readyDineIn() {
      return t("Your food is ready and will be brought to your table shortly.");
    },
    get preparingHeading() {
      return t("Preparing your order");
    },
    get preparing() {
      return t("The kitchen is preparing your order.");
    },
    get acceptedHeading() {
      return t("Order accepted");
    },
    get acceptedPickup() {
      return t("The store has your order and will start preparing it soon.");
    },
    get acceptedDineIn() {
      return t("The kitchen has your order and will start preparing it soon.");
    },
    get submittedHeading() {
      return t("Order submitted");
    },
    get submitted() {
      return t("We have your order. The store will confirm it shortly.");
    },
  }),
  /** The payment row of the order summary. */
  payment: Object.freeze({
    refunded: (amount: string) => t("Refunded {amount}", { amount }),
    refundPending: (amount: string) => t("Refund pending · {amount}", { amount }),
    received: (amount: string) => t("Payment received {amount}", { amount }),
    /** WP-2423 (v15 3cd0f8dd H1): a table that paid some rounds online and some with staff. */
    receivedBoth: (amount: string, online: string, machine: string) =>
      t("Payment received {amount} ({online} online, {machine} on the store’s card machine)", {
        amount,
        online,
        machine,
      }),
    receivedMachine: (amount: string) =>
      t("Payment received {amount} on the store’s card machine", { amount }),
    get notPaid() {
      return t("Not paid");
    },
    /** WP-2423 M18: a pickup not paid yet, with its deadline. */
    notPaidPayBy: (time: string) => t("Not paid yet — pay by {time}", { time }),
    get attemptFailed() {
      return t("Payment attempt failed");
    },
    get pending() {
      return t("Payment pending");
    },
  }),
  /** The kitchen status row of the order summary and each round's kitchen line. */
  kitchen: Object.freeze({
    get cancelled() {
      return t("Cancelled");
    },
    get remaking() {
      return t("Remaking an item");
    },
    get ready() {
      return t("Ready");
    },
    get preparing() {
      return t("Preparing");
    },
    get notStarted() {
      return t("Not started yet");
    },
    get inQueue() {
      return t("In the queue");
    },
    get awaitingPayment() {
      return t("Waiting for payment");
    },
    get done() {
      return t("Done");
    },
  }),
  orderEyebrow: (orderNumber: string) => t("Order {orderNumber}", { orderNumber }),
  get orderTypeLabel() {
    return t("Order type");
  },
  get orderTypeDineIn() {
    return t("Dine in");
  },
  get orderTypePickup() {
    return t("Pickup");
  },
  get kitchenStatusLabel() {
    return t("Kitchen status");
  },
  get paymentLabel() {
    return t("Payment");
  },
  /** WP-2423 (v15 3cd0f8dd M3): confirmed refunds on the order. */
  get refundedLabel() {
    return t("Refunded");
  },
  get itemRefundedTag() {
    return t("Refunded");
  },
  refundReturned: (amount: string) =>
    t("Refund: {amount} returned to your original payment.", { amount }),
  refundReturnedWithTip: (amount: string, tip: string) =>
    t("Refund: {amount} returned to your original payment, including {tip} of the tip.", {
      amount,
      tip,
    }),
  get paymentDelayedHeading() {
    return t("Payment update may be delayed");
  },
  get paymentDelayed() {
    return t("This payment update may be out of date. Refresh to check again.");
  },
  get statusDelayedHeading() {
    return t("Status may be delayed");
  },
  get statusRebuilding() {
    return t("We’re updating your order status. Check again shortly.");
  },
  get statusFailed() {
    return t("We couldn’t update your order status. The details below may be out of date.");
  },
  get statusStale() {
    return t("The details below may be out of date. Refresh to check for an update.");
  },
  get itemsHeading() {
    return t("Your items");
  },
  /** WP-2423 (v15 8c4480dd M1): a dine-in table shares one order across its guests' rounds. */
  get tableItemsHeading() {
    return t("Ordered at your table");
  },
  get tableItemsNote() {
    return t("Every round at your table, from you and the other guests.");
  },
  roundHeading: (round: number) => t("Round {round}", { round }),
  get roundCancelledByStoreUnpaid() {
    return t("This round was cancelled by the store. Nobody was charged for it.");
  },
  get orderCancelledByStoreUnpaid() {
    return t("This order was cancelled by the store. Nobody was charged for it.");
  },
  /**
   * WP-2423 M38: the guest paying for it stopped before paying ("Don't pay. Put the dishes back").
   * The table shares this page, so it says what happened, not who: never a failed payment.
   */
  get roundWithdrawnUnpaid() {
    return t(
      "This round was stopped before anyone paid, and its dishes went back to your table’s cart. Nobody was charged for it.",
    );
  },
  get orderWithdrawnUnpaid() {
    return t(
      "This order was stopped before anyone paid, and its dishes went back to your table’s cart. Nobody was charged for it.",
    );
  },
  get roundCancelledUnpaid() {
    return t(
      "This round was cancelled because its payment didn’t go through. You weren’t charged for it.",
    );
  },
  get orderCancelledUnpaid() {
    return t(
      "This order was cancelled because its payment didn’t go through. You weren’t charged for it.",
    );
  },
  get roundPaymentFailed() {
    return t("Payment for this round didn’t go through. ");
  },
  get orderPaymentFailed() {
    return t("Payment for your order didn’t go through. ");
  },
  cancelsAt: (time: string) =>
    t("It will be cancelled at {time}. Ask a staff member if you need help.", { time }),
  get roundCancelledByStore() {
    return t("This round was cancelled by the store. ");
  },
  get orderCancelledByStore() {
    return t("Cancelled by the store. ");
  },
  get roundAwaitingPayment() {
    return t("Waiting for payment");
  },
  get roundServed() {
    return t("Served");
  },
  get roundPartlyServed() {
    return t("Partly served");
  },
  get itemCancelledLabel() {
    return t("Cancelled");
  },
  get itemNotPaid() {
    return t("Not paid");
  },
  get itemBeingRemade() {
    return t("Being remade");
  },
  /** WP-2423 M10: the store refunded these and will not make or hand them over. */
  get itemRefundedNotProvided() {
    return t("Refunded – not provided");
  },
  itemRefundedNotProvidedOf: (count: number, quantity: number) =>
    t("{count} of {quantity} refunded – not provided", { count, quantity }),
  itemServedOf: (served: number | undefined, quantity: number) =>
    t("Served {value1} of {quantity}", { value1: served ?? "", quantity }),
  get discountsAndFees() {
    return t("Discounts and fees");
  },
  get totalIncludingTax() {
    return t("Total including tax");
  },
  get totalIncludingTaxAndTip() {
    return t("Total including tax and tip");
  },
  get unpaidRoundsExcluded() {
    return t("Rounds that weren’t paid aren’t included.");
  },
  /** The visit on this browser has ended. */
  visitEnded: Object.freeze({
    get heading() {
      return t("Your visit on this phone has ended");
    },
    /** WP-2423 (v15 3cd0f8dd M5): a guest who left still gets their receipt. */
    get receipt() {
      return t(
        "You can still view and save your receipt on this phone for 24 hours after your visit started.",
      );
    },
    get viewReceipt() {
      return t("View your receipt");
    },
    get atTable() {
      return t(
        "Still at your table and want to order more? Scan the table QR code again. If it asks for a join code, a staff member can give it to you.",
      );
    },
    get pickup() {
      return t(
        "For a pickup order: the store still has your order. Give your name or order number at the counter.",
      );
    },
    get start() {
      return t("Go to the start");
    },
  }),
  /** WP-2423 (46940b76 L5): this browser never placed the order (or its receipt time ended). */
  notThisPhone: Object.freeze({
    get heading() {
      return t("This order isn’t available on this phone");
    },
    get body() {
      return t(
        "An order opens only on the phone or browser that placed it. If it’s your order, give your order number to a staff member.",
      );
    },
    get start() {
      return t("Go to the start");
    },
  }),
  /** WP-2423 (46940b76 L5): another guest at the same open table placed the order. */
  tableOrder: Object.freeze({
    get heading() {
      return t("Another guest at your table placed this order");
    },
    get body() {
      return t(
        "You can follow your table’s order, and what has been served, on your table’s page.",
      );
    },
    get seeTable() {
      return t("See your table");
    },
  }),
  get loadingHeading() {
    return t("Loading order status");
  },
  get receivedHeading() {
    return t("Order received");
  },
  received: (orderNumber: string) =>
    t(
      "Order {orderNumber} is in. Its progress will show here in a few seconds — this page updates by itself.",
      { orderNumber },
    ),
  get receivedNoChange() {
    return t("If nothing changes after a minute, give your order number to a staff member.");
  },
  get invalidHeading() {
    return t("Order link is invalid");
  },
  get invalid() {
    return t("Use the exact link provided after checkout.");
  },
  get disabledHeading() {
    return t("Order tracking is disabled");
  },
  get unavailableHeading() {
    return t("Order status isn’t available");
  },
  get unavailable() {
    return t("We couldn’t load your order status. Please try again.");
  },
  get tryLoadingStatus() {
    return t("Try loading status");
  },
  get offlineShowingLast() {
    return t("Showing the last status loaded on this page.");
  },
  get offlineConnect() {
    return t("Connect to the internet to load your order status.");
  },
  get offlineReconnect() {
    return t("Reconnect and refresh to check again.");
  },
  get updatesLabel() {
    return t("Updates");
  },
  get liveUpdatesOn() {
    return t("Live updates are on.");
  },
  get orderComplete() {
    return t("This order is complete.");
  },
  get checksEveryFewSeconds() {
    return t("This page checks for updates every few seconds.");
  },
  get refreshing() {
    return t("Refreshing…");
  },
  get refreshNow() {
    return t("Refresh now");
  },
  get seeTableOrders() {
    return t("See everything your table ordered");
  },
  /** WP-2423 table-move-payment review: staff moved the party after this phone ordered. */
  tableMoved: (from: string, table: string) =>
    t(
      "Staff moved your party from table {from} to table {table}. Keep ordering and paying on this phone.",
      { from: saidTable(from), table: saidTable(table) },
    ),
  get viewReceipt() {
    return t("View receipt and support");
  },
  get backToMenu() {
    return t("Back to menu");
  },
  /** The guest's own contact details section. */
  contact: Object.freeze({
    /** What this page's removal request found, keyed by the server's result code. */
    outcome: Object.freeze({
      get Removed() {
        return t("Your contact details have been removed from this order.");
      },
      get AlreadyRemoved() {
        return t(
          "Your contact details had already been removed from this order. There is nothing more to remove.",
        );
      },
      get NotGiven() {
        return t("There were no contact details on this order.");
      },
    }),
    get visitEnded() {
      return t(
        "Your visit on this phone has ended, so this can’t be changed here. Ask the store to remove your contact details; they are also deleted automatically 30 days after the order.",
      );
    },
    get removalFailed() {
      return t(
        "Your contact details couldn’t be removed right now. Check your connection and try again.",
      );
    },
    get defaultStoreName() {
      return t("The store");
    },
    get heading() {
      return t("Your contact details");
    },
    storeKeeps: (store: string) =>
      t(
        "{store} keeps the phone number or email you gave only to contact you about this order, and deletes it 30 days after your order.",
        { store },
      ),
    /** Batch 65: the sentence the Store's privacy notice link ends, as on the receipt. */
    privacyIntro: (storeDisplayName: string) =>
      t("How {storeDisplayName} handles your contact details:", { storeDisplayName }),
    get remove() {
      return t("Remove my contact details");
    },
    get confirmLabel() {
      return t("Confirm removal");
    },
    get confirm() {
      return t(
        "Remove them now? The store won’t be able to call or email you about this order. You can still collect it by showing your order number.",
      );
    },
    get removing() {
      return t("Removing…");
    },
    get removeNow() {
      return t("Remove now");
    },
    get keep() {
      return t("Keep them");
    },
    get removed() {
      return t("Your contact details have been removed from this order.");
    },
  }),
});
// --- end order status page ---

/** DEC-PILOT-NOTIFICATIONS R1: the page a one-time order link opens (IDR-0031). */
export const orderRecoveryText = Object.freeze({
  get openingHeading() {
    return t("Opening your order");
  },
  get opening() {
    return t("Opening your order on this phone…");
  },
  get expiredHeading() {
    return t("This link can’t open your order");
  },
  get expired() {
    return t("The link has expired or was already used. Each link works once, for 30 minutes.");
  },
  get tooManyTries() {
    return t("There were too many tries with this link. Please wait an hour or ask the store.");
  },
  get staff() {
    return t("The store still has your order. Give your name or order number to a staff member.");
  },
  get start() {
    return t("Go to the start");
  },
  get tryAgainHeading() {
    return t("We couldn’t reach the store");
  },
  get tryAgain() {
    return t("Check your connection, then try again.");
  },
  get tryAgainButton() {
    return t("Try again");
  },
});
