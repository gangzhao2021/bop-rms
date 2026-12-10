import { t, wordGap } from "../i18n/i18n.js";
import { orderStatusText } from "../journey/messages.js";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Link } from "react-router";
import { formatCartMoney } from "../cart/format-money.js";
import { CustomerPage, PageHeading, type CustomerStoreContext } from "../journey/CustomerPage.js";
import {
  createSessionPaymentResultClient,
  type SessionPaymentResult,
} from "./session-payment-result-client.js";
import { createSessionPaymentResultController } from "./session-payment-result-controller.js";
import { useCheckoutReturn } from "./checkout-return.js";
import { RetryCardPanel } from "./RetryCardPanel.js";
import { ResumePaymentPanel } from "./ResumePaymentPanel.js";
import { RestoreDishesPanel } from "./RestoreDishesPanel.js";
import { paymentConfiguration } from "./payment-configuration.js";
import { createHttpOrderStatusClient } from "../order-status/order-status-client.js";
import type { CustomerOrderStatusClient } from "../order-status/order-status-controller.js";
import {
  createRoundKitchenWatch,
  paidIntroText,
  type RoundKitchenState,
} from "./round-kitchen-state.js";

/** Pending and unknown results are re-checked with a growing delay, up to this many times. */
export const paymentResultPollDelaysMs = [3_000, 5_000, 8_000, 13_000, 21_000, 30_000] as const;
export const paymentResultPollLimit = 12;
/**
 * Batch 72: a table round the phone didn't pay (stopped by staff, or declined) can still be taken
 * by staff at the table while this page is open, so it is re-read on these delays (the last one
 * repeating) until its time to pay ends, at most this many times.
 */
export const tableRoundPollDelaysMs = [5_000, 10_000, 15_000] as const;
export const tableRoundPollLimit = 120;
/**
 * Batch 72 final check: the table-round poll only shows what staff recorded at the table. Any
 * other answer (a round that reads Pending because the guest opened "Pay with another card", or
 * the same decline) leaves the page, and the guest's open card form, as it is.
 */
export const tableRoundPollAccepts = (result: SessionPaymentResult) =>
  result.status === "Failed" &&
  (result.failure === "PaidAtTable" || result.failure === "RefundedAtTable");

/**
 * WP-2423: once the payment is confirmed, whether staff have sent the paid round to the kitchen,
 * re-checked until they have. Null when there is no confirmed payment naming its round.
 */
function usePaidRoundKitchenState(
  client: CustomerOrderStatusClient,
  orderReference: string | null,
  orderBatchReference: string | null,
): RoundKitchenState | null {
  const [watched, setWatched] = useState<{ key: string; state: RoundKitchenState } | null>(null);
  const key =
    orderReference === null || orderBatchReference === null
      ? null
      : orderReference + "/" + orderBatchReference;
  useEffect(() => {
    if (orderReference === null || orderBatchReference === null || key === null) return;
    return createRoundKitchenWatch({
      client,
      orderReference,
      orderBatchReference,
      onChange: (state) => setWatched({ key, state }),
    });
  }, [client, key, orderReference, orderBatchReference]);
  if (key === null) return null;
  return watched?.key === key ? watched.state : "Checking";
}

export function SessionPaymentResultPage({
  store,
  orderStatusClient,
}: {
  readonly store?: CustomerStoreContext | undefined;
  /** The customer order status read used to tell whether the paid round reached the kitchen. */
  readonly orderStatusClient?: CustomerOrderStatusClient;
}) {
  const [controller] = useState(() =>
    createSessionPaymentResultController(createSessionPaymentResultClient()),
  );
  const state = useSyncExternalStore(
    controller.subscribe,
    controller.getState,
    controller.getState,
  );
  useEffect(() => {
    void controller.load();
    const offline = () => controller.setOnline(false),
      online = () => controller.setOnline(true);
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    return () => {
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
    };
  }, [controller]);
  const result = state.status === "ready" ? state.result : null;
  const [statusClient] = useState(() => orderStatusClient ?? createHttpOrderStatusClient());
  const kitchen = usePaidRoundKitchenState(
    statusClient,
    result?.status === "Succeeded" ? result.orderReference : null,
    result?.status === "Succeeded" ? (result.orderBatchReference ?? null) : null,
  );
  const [configuration] = useState(paymentConfiguration);
  const refresh =
    state.status === "unknown" ||
    (result?.status === "Pending" && result.paymentIntentReference !== null) ||
    result?.status === "Unknown";
  const [polls, setPolls] = useState(0);
  useEffect(() => {
    if (!refresh || polls >= paymentResultPollLimit) return;
    const delay = paymentResultPollDelaysMs[Math.min(polls, paymentResultPollDelaysMs.length - 1)];
    const timer = window.setTimeout(() => {
      setPolls((count) => count + 1);
      void controller.refresh();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [controller, polls, refresh]);
  const unknown = state.status === "unknown" || result?.status === "Unknown";
  const unprepared = result?.status === "Pending" && result.paymentIntentReference === null;
  // WP-2423 item 2: this checkout's dishes may already be an unpaid round on the table page.
  const back = useCheckoutReturn(unprepared, store?.serviceMode === "DineIn");
  // WP-2423 abandoned payment: a payment never finished (cancelled when its time ran out).
  const notCompleted = result?.status === "Failed" && result.failure === "NotCompleted";
  // v15 batch-5: the round's payer stopped it before paying; its dishes are back in the cart.
  const stopped = result?.status === "Failed" && result.failure === "StoppedByGuest";
  // v15 b15: the restaurant cancelled the round before it was paid; nothing was charged.
  const cancelled = result?.status === "Failed" && result.failure === "CancelledByStaff";
  // Batch 72 (v15 b70 live): the phone didn't pay this round and staff took it at the table: it is
  // paid and goes to the kitchen; nothing is due here (never "not finished" or "amount to pay").
  const paidAtTable = result?.status === "Failed" && result.failure === "PaidAtTable";
  // Batch 72 review: staff took it at the table and later gave that payment back (the round was
  // cancelled after it was paid): never "going to the kitchen", never "amount to pay".
  const refundedAtTable = result?.status === "Failed" && result.failure === "RefundedAtTable";
  const atTable = paidAtTable || refundedAtTable;
  // Batch 72: a table's phone payment stopped while the round can still be paid (staff stopped it
  // to take payment at the table): never "wasn't finished in time".
  const stoppedForTable =
    notCompleted &&
    store?.serviceMode === "DineIn" &&
    result?.payBy !== null &&
    result?.payBy !== undefined &&
    Date.parse(result.payBy) > Date.now();
  // Batch 72 review: while a round the phone didn't pay (staff stopped it, or the card was declined)
  // can still be paid, staff may take it at the table with this page open; it is re-read until
  // then, so "paid at your table" replaces "ask staff" or "declined" without a reload. A declined
  // payment is re-read whether or not this page still knows the table (after a reload it may not).
  const tableRoundOpen =
    (stoppedForTable || (result?.status === "Failed" && result.failure === "Declined")) &&
    result?.payBy !== null &&
    result?.payBy !== undefined &&
    Date.parse(result.payBy) > Date.now();
  const payBy = result?.payBy ?? null;
  const [tablePolls, setTablePolls] = useState(0);
  useEffect(() => {
    if (!tableRoundOpen || payBy === null || tablePolls >= tableRoundPollLimit) return;
    const left = Date.parse(payBy) - Date.now();
    if (!(left > 0)) return;
    const step =
      tableRoundPollDelaysMs[Math.min(tablePolls, tableRoundPollDelaysMs.length - 1)] ?? 15_000;
    const delay = Math.min(step, left);
    const timer = window.setTimeout(() => {
      setTablePolls((count) => count + 1);
      void controller.recheck(tableRoundPollAccepts);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [controller, payBy, tablePolls, tableRoundOpen]);
  // WP-2423 M03: a pickup order empties its cart when it is placed, so once a payment started
  // there is no checkout to go back to (going back must never pay the same dishes twice).
  const pickup = store?.serviceMode !== "DineIn";
  // The guest who started this payment can finish it here while its time is open.
  const resumable =
    result?.status === "Pending" &&
    result.paymentIntentReference !== null &&
    result.payBy !== null &&
    Date.parse(result.payBy) > Date.now();
  const resumeOffered = resumable && configuration !== null;
  const retryOffered =
    result?.status === "Failed" && !notCompleted && !stopped && !cancelled && !atTable;
  // Batch 80 review: a payment not started yet (unprepared) is still at "Pay" too.
  const payStep = result?.status === "Pending" || retryOffered;
  const heading =
    state.status === "loading"
      ? t("Verifying payment")
      : state.status === "missing" || state.status === "denied"
        ? t("Payment result not found")
        : state.status === "offline"
          ? t("Connection required")
          : unknown
            ? t("Payment result unknown")
            : unprepared
              ? t("Your payment hasn’t started")
              : result?.status === "Pending"
                ? t("Payment not confirmed yet")
                : result?.status === "Succeeded"
                  ? t("Payment confirmed")
                  : paidAtTable
                    ? t("Paid at your table")
                    : refundedAtTable
                      ? t("Payment refunded")
                      : stopped
                        ? t("Payment stopped")
                        : cancelled
                          ? t("Round cancelled")
                          : notCompleted
                            ? t("Payment not finished")
                            : result?.status === "Failed"
                              ? t("Payment declined")
                              : t("Payment result not found");
  const badge = unknown
    ? t("Status not confirmed")
    : paidAtTable
      ? t("Paid")
      : refundedAtTable
        ? t("Refunded")
        : notCompleted || unprepared || stopped || cancelled
          ? t("Not charged")
          : result?.status === "Failed"
            ? t("Declined")
            : result?.status === "Succeeded"
              ? t("Paid")
              : result?.status === "Pending"
                ? t("Pending")
                : state.status === "loading"
                  ? t("Checking")
                  : state.status === "offline"
                    ? t("Offline")
                    : t("Not found");
  const badgeTone = unknown
    ? "warning"
    : paidAtTable
      ? "success"
      : stopped || cancelled || refundedAtTable
        ? "neutral"
        : result?.status === "Failed"
          ? "danger"
          : result?.status === "Succeeded"
            ? "success"
            : result?.status === "Pending"
              ? "pending"
              : "neutral";
  const alert =
    state.status === "missing" ||
    state.status === "denied" ||
    state.status === "offline" ||
    unknown ||
    (result?.status === "Failed" && !stopped && !cancelled && !atTable);
  return (
    <CustomerPage
      step="payment"
      store={store}
      orderReference={
        result?.status === "Succeeded" || atTable
          ? (result?.orderReference ?? undefined)
          : undefined
      }
      className="payment-page payment-result-page"
    >
      {/* Batch 63 (F16): one heading, the result itself. "Check your payment" above a second
          heading "Payment confirmed" asked the guest to check what was already done. */}
      <PageHeading title={heading}>
        <p className="payment-result-page__intro" aria-live="polite">
          {unknown
            ? t("The payment result is still being confirmed.")
            : paidAtTable
              ? t("Staff took payment for this round at your table. It’s going to the kitchen.")
              : refundedAtTable
                ? t("Staff took payment for this round at your table and then refunded it.")
                : stopped
                  ? orderStatusText.roundWithdrawnUnpaid
                  : cancelled
                    ? t(
                        "The restaurant cancelled this round before it was paid. Nothing was charged.",
                      )
                    : stoppedForTable
                      ? t("This phone payment was stopped before it was paid. Nothing was charged.")
                      : notCompleted
                        ? t(
                            "This payment wasn’t finished in time, so it was cancelled. Nothing was charged.",
                          )
                        : result?.status === "Failed"
                          ? t("Your card was declined. Nothing was charged.")
                          : result?.status === "Succeeded"
                            ? paidIntroText(kitchen)
                            : t("Payment details come from your current checkout.")}
        </p>
      </PageHeading>
      <ol className="checkout-progress" aria-label={t("Checkout progress")}>
        <li>{t("Review")}</li>
        {/* Batch 80 (polish 94): while the guest can still pay (a payment not confirmed, or a
            declined card with another to try) "Pay" is the step they are on, not "Done". */}
        <li aria-current={payStep ? "step" : undefined}>{t("Pay")}</li>
        <li aria-current={payStep ? undefined : "step"}>{t("Done")}</li>
      </ol>
      <section className="payment-result-page__card" aria-labelledby="page-heading">
        <span className="payment-result-page__badge" data-tone={badgeTone}>
          {badge}
        </span>
        <div role={alert ? "alert" : "status"} className="payment-result-page__message">
          {state.status === "loading" ? <p>{t("Verifying payment…")}</p> : null}
          {state.status === "missing" ? (
            <p>
              {t(
                "This payment cannot be identified in this window. Contact the store to check your payment before paying again.",
              )}
            </p>
          ) : null}
          {state.status === "denied" ? (
            <p>
              {t(
                "This payment can’t be shown on this phone right now. Contact the store to check its status.",
              )}
            </p>
          ) : null}
          {state.status === "offline" ? (
            <p>{t("Reconnect to check your payment. Nothing will restart automatically.")}</p>
          ) : null}
          {unknown ? (
            <>
              <p>{t("Neither success nor failure is confirmed.")}</p>
              <p>{t("Check the same payment; do not submit another.")}</p>
            </>
          ) : null}
          {unprepared ? (
            <>
              <p>
                {t(
                  "This order hasn’t been charged. Go back to check out again, or ask a staff member.",
                )}
              </p>
              {back === "table-saved" ? (
                <p>
                  {t("Your dishes are saved on your table page and go to the kitchen once paid.")}
                </p>
              ) : null}
            </>
          ) : null}
          {result?.status === "Pending" && !unprepared ? (
            <p>
              {resumable
                ? t(
                    "If you already entered your card, the result shows here shortly. If you left before paying, finish paying below — you won’t be charged twice.",
                  )
                : t("Your payment is still being confirmed. Don’t start another payment.")}
            </p>
          ) : null}
          {/* v15 b16: a table's payment is for a round, so its guest reads "this round"; a
              pickup guest's is for the whole order. */}
          {paidAtTable ? (
            <>
              <p>
                {t(
                  "This round was paid with staff at your table, so there’s nothing to pay here. Your phone wasn’t charged.",
                )}
              </p>
              {result?.orderReference ? (
                <Link
                  className="payment-result-page__order"
                  to={"/orders/" + result.orderReference}
                >
                  {t("View order status")}
                </Link>
              ) : null}
            </>
          ) : null}
          {refundedAtTable ? (
            <>
              <p>{t("Ask staff if you have any questions about this round.")}</p>
              {result?.orderReference ? (
                <Link
                  className="payment-result-page__order"
                  to={"/orders/" + result.orderReference}
                >
                  {t("View order status")}
                </Link>
              ) : null}
            </>
          ) : null}
          {stoppedForTable && !pickup ? (
            <p>
              {t(
                "This round hasn’t gone to the kitchen yet. Ask staff to take payment at your table.",
              )}
            </p>
          ) : null}
          {(cancelled || (notCompleted && !stoppedForTable)) && !pickup ? (
            <p>{t("This round wasn’t sent to the kitchen. Ask staff if you still want it.")}</p>
          ) : null}
          {(cancelled || notCompleted) && pickup ? (
            <p>{t("It wasn’t sent to the kitchen.")}</p>
          ) : null}
          {stopped ? (
            <Link className="cart-primary-link" to="/cart">
              {t("Go to your cart")}
            </Link>
          ) : null}
          {result?.status === "Succeeded" ? (
            <>
              {result.total ? (
                <p>
                  {t("Paid:")}
                  {wordGap()}
                  <strong>{formatCartMoney(result.total)}</strong>
                </p>
              ) : null}
              {result.orderReference ? (
                <Link
                  className="payment-result-page__order"
                  to={"/orders/" + result.orderReference}
                >
                  {t("View order status")}
                </Link>
              ) : null}
            </>
          ) : null}
          {retryOffered ? (
            <p>
              {/* Batch 76 (polish 58, v15 b72 live): staff take payment at a dine-in table.
                  Batch 80 (polish 88): the intro already says the card was declined; this says
                  what to do next, once. */}
              {pickup
                ? t("Try another card or ask staff to pay at the counter.")
                : t("Try another card or ask staff to take payment at your table.")}
            </p>
          ) : null}
        </div>
        {resumable && result ? (
          <ResumePaymentPanel
            checkoutSessionReference={result.checkoutSessionReference}
            total={result.total}
            payBy={result.payBy}
            configuration={configuration}
            online={state.status !== "offline"}
            onSettled={() => void controller.refresh()}
          />
        ) : null}
        {notCompleted && pickup && result?.orderReference ? (
          <RestoreDishesPanel orderReference={result.orderReference} />
        ) : null}
        {retryOffered ? (
          <RetryCardPanel
            checkoutSessionReference={result.checkoutSessionReference}
            total={result.total}
            configuration={configuration}
            online={state.status !== "offline"}
            onSettled={() => void controller.refresh()}
          />
        ) : null}
        {refresh ? (
          <>
            <p className="payment-result-page__polling" role="status">
              {polls < paymentResultPollLimit
                ? t("Checking again automatically…")
                : t("Automatic checks stopped. Check again or contact the store.")}
            </p>
            {/* Batch 80 (polish 94): "Finish paying" above is the page's one solid action. */}
            <button
              type="button"
              className={
                resumeOffered
                  ? "payment-result-page__refresh payment-result-page__refresh--secondary"
                  : "payment-result-page__refresh"
              }
              onClick={() => void controller.refresh()}
            >
              {t("Check payment status")}
            </button>
          </>
        ) : null}
      </section>
      {unprepared && back !== "cart" ? (
        <Link className="payment-result-page__back cart-primary-link" to="/dine-in/session">
          {back === "table-saved" ? t("See your table") : t("Back to your table")}
        </Link>
      ) : pickup && !unprepared && result !== null ? (
        <Link className="payment-result-page__back" to="/menu">
          {t("Back to menu")}
        </Link>
      ) : !pickup && !unprepared && result !== null ? (
        // WP-2423 M113: a table's payment has a result; the way on is the table, not checkout.
        <Link className="payment-result-page__back" to="/dine-in/session">
          {t("See your table")}
        </Link>
      ) : (
        <Link
          className={"payment-result-page__back" + (unprepared ? " cart-primary-link" : "")}
          to="/checkout"
        >
          {t("Back to checkout")}
        </Link>
      )}
    </CustomerPage>
  );
}
