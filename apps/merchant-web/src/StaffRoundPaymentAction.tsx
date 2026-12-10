import { t } from "./i18n/i18n.js";
import { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { validSlipReference } from "./CardMachineRefundAction.js";
import { orderMoney } from "./order-money.js";
import { CashTenderFields, cashTender } from "./CashTenderFields.js";
import { serviceOperationReference } from "./service-control-client.js";
import {
  CounterOrderClientError,
  createCounterOrderClient,
  type RecordedCardPayment,
  type RoundPaymentDue,
  type SlipConfirmation,
} from "./staff-order-entry.js";
import { PaperSlipConfirm } from "./PaperSlipConfirm.js";
import { PaperSlipAmount, paperSlipFields } from "./PaperSlipAmount.js";
import { slipAmountMinor } from "./counter-payment.js";
import type { PaperSlipDifferenceReason } from "./staff-order-entry.js";
import {
  paidAtDayNote,
  paidAtInstant,
  paidAtRefusal,
  paidNoteText,
  paperAlreadyRecordedText,
  paperPaymentProblem,
  payErrorText,
  paymentWindowNotice,
} from "./counter-payment.js";
import { cashTotalMinor } from "./table-checkout-client.js";

const cad = (amountMinor: string) => orderMoney({ amountMinor, currencyCode: "CAD" });

/**
 * Batch 76 (b72 live): the guest rounds whose phone payment staff stopped here to take it at the
 * table. The server reads such a round as a phone payment that ended (as if it failed), so the
 * page around the payment form says what really happened from this: "Taking payment at the table",
 * never "Payment failed" or "ask them to finish paying on their phone". Outside a provider
 * (another screen) nothing is known and the round reads as before.
 */
export const PhonePaymentStoppedContext = createContext<{
  readonly stopped: ReadonlySet<string>;
  readonly onStopped: (orderBatchReference: string) => void;
}>({ stopped: new Set(), onStopped: () => undefined });
/** Batch 76: whether staff stopped this round's phone payment here to take it at the table. */
export function usePhonePaymentStopped(orderBatchReference: string): boolean {
  return useContext(PhonePaymentStoppedContext).stopped.has(orderBatchReference);
}

/**
 * WP-2423 (v15 fabf0261 F3): what staff do first, a whole sentence for an order or a round (the
 * Chinese text never takes the English word for what is charged).
 */
export function chargeFirstText(
  amountMinor: string,
  subject: "round" | "order",
  paper = false,
): string {
  // WP-2423 M96: a paper order entered after an outage was already paid; it is recorded, never
  // charged a second time.
  if (paper)
    return t(
      "Already paid on paper. Enter what the slip or cash record shows, then record it. Don't charge again.",
    );
  return subject === "order"
    ? t(
        "Charge {amount} on the card machine first, then record it here. The kitchen starts this order once it is recorded.",
        { amount: cad(amountMinor) },
      )
    : t(
        "Charge {amount} on the card machine first, then record it here. The kitchen starts this round once it is recorded.",
        { amount: cad(amountMinor) },
      );
}

/**
 * WP-2423 batch 72 (DEC-UNPAID-ROUND-STAFF-PAYMENT, v15 b70 live): the guest has this round's
 * payment open on their phone. Opening the form changed nothing there; staff stop it themselves,
 * only when the guest would rather pay them, before charging anything.
 */
export function phoneOnPhoneText(): string {
  return t(
    "The guest has this round's payment open on their phone. If they'd rather pay you here, stop the phone payment first so the round can't be paid twice. Their phone then can't pay this round.",
  );
}

/**
 * WP-2423 batch 70 (DEC-UNPAID-ROUND-STAFF-PAYMENT, review): the guest's phone payment could not be
 * stopped (the guest is confirming it, or the card provider isn't answering), so staff must not
 * charge yet. What to do now, and the way out if the card service stays down.
 */
export function phoneOpenText(): string {
  return t(
    "The guest's phone payment for this round may still go through, so don't charge the card machine or take cash yet. Ask the guest to check their phone, then check again in a minute. If the card service stays down until the round's time to pay ends, a manager cancels the round after checking with the guest, then you enter it for the table and charge it on the card machine; a phone charge that still arrives is refunded automatically.",
  );
}

/**
 * WP-2423 D5 (DEC-STAFF-DINE-IN-ROUND decision 4): a round staff entered for a table and not yet
 * paid can be recorded as paid on the card machine from Orders too — the order entry screen it was
 * sent from may be closed or on another device. Same server record as on that screen (the amount
 * is checked against the round's total, one record per round); the server then sends the round to
 * the kitchen. A paper round entered after an outage asks for the time it was actually paid.
 *
 * The Orders list (polled by every tablet) does not rebuild each unpaid round's amount; when it is
 * not given, the amount is read for this one order when staff open the form.
 *
 * WP-2423 (v15 751dd768): a counter pickup order sent and not paid yet is charged the same way, from
 * Orders and from the Counter order page after a reload (`subject` "order"), with the time left
 * before it is released shown in the form.
 */
export function StaffRoundPaymentAction({
  csrf,
  fetcher,
  orderReference,
  orderBatchReference,
  amountDueMinor,
  loadAmountDue,
  recordedAfterOutage,
  timeZone,
  onRecorded,
  subject = "round",
  payBy = null,
  label,
  counterStyle = false,
  onOpenChange,
  loadRoundDue,
  stopPhonePayment,
  phonePaymentStopped = false,
}: {
  readonly csrf: string;
  readonly fetcher?: typeof fetch | undefined;
  readonly orderReference: string;
  readonly orderBatchReference: string;
  /** What to charge, or null when it is read on opening (`loadAmountDue`). */
  readonly amountDueMinor: string | null;
  /** Reads what to charge now; null when the round no longer waits for this payment. */
  readonly loadAmountDue?: ((signal: AbortSignal) => Promise<string | null>) | undefined;
  readonly recordedAfterOutage: boolean;
  readonly timeZone?: string | undefined;
  /** The recorded payment, or nothing when the order no longer waits for one. */
  readonly onRecorded: (recorded?: RecordedCardPayment) => void;
  /** What staff are charging for: a table round (default) or a counter order. */
  readonly subject?: "round" | "order";
  /** When it is released or cancelled if not recorded (warned in the form), when known. */
  readonly payBy?: string | null;
  /** The button text before the amount (default "Record card-machine payment"). */
  readonly label?: string;
  /**
   * Batch 63 (F42, CK-03): the counter's "Sent, not paid yet" row uses the same payment panel as
   * the first charge: Take payment and the record button are the accent primary, the form closes
   * with accent text "Close", and the slip note says it is never the card number.
   */
  readonly counterStyle?: boolean;
  /**
   * Batch 64 (v15 b63 live, F42): told when the form opens and closes (and when it leaves), so the
   * counter page puts the menu away while a resumed order is charged, as after a first send.
   */
  readonly onOpenChange?: ((open: boolean) => void) | undefined;
  /**
   * WP-2423 batch 70 (DEC-UNPAID-ROUND-STAFF-PAYMENT): a guest's unpaid round (or a staff round)
   * read with what the server says about it on opening: the amount, the tip the guest chose,
   * whether cash may be taken here and whether the guest started paying on their phone. Used in
   * place of `loadAmountDue`.
   */
  readonly loadRoundDue?: ((signal: AbortSignal) => Promise<RoundPaymentDue | null>) | undefined;
  /**
   * Batch 72 (v15 b70 live): staff's own "Stop the phone payment" for a guest's round whose phone
   * payment is open. Opening the form (`loadRoundDue`) never touches the guest's phone payment.
   */
  readonly stopPhonePayment?:
    ((signal: AbortSignal) => Promise<RoundPaymentDue | null>) | undefined;
  /**
   * Batch 80 (b78 live): the server records that staff stopped this round's phone payment. The
   * round's own guidance then says what happened to it, once.
   */
  readonly phonePaymentStopped?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const phoneStopped = useContext(PhonePaymentStoppedContext);
  const openChange = useRef(onOpenChange);
  openChange.current = onOpenChange;
  useEffect(() => {
    openChange.current?.(open);
  }, [open]);
  useEffect(() => () => openChange.current?.(false), []);
  const [slip, setSlip] = useState("");
  // WP-2423 M52: a counter order (not a table round) may be paid in cash, by the table's rules.
  const [tender, setTender] = useState<"CardMachine" | "Cash">("CardMachine");
  const [received, setReceived] = useState("");
  const [largeChangeConfirmed, setLargeChangeConfirmed] = useState(false);
  // WP-2423 M52: a cash Record that got no answer keeps the cash received as sent until it is
  // answered, so recording again is the same payment (never a new one the server calls paid).
  const [cashUnanswered, setCashUnanswered] = useState(false);
  const [paidAt, setPaidAt] = useState("");
  // WP-2423 batch 70 (DEC-PAPER-SLIP-AMOUNT): what the paper slip took, and why it differs.
  const [slipAmount, setSlipAmount] = useState("");
  const [slipReason, setSlipReason] = useState<PaperSlipDifferenceReason | null>(null);
  const [amount, setAmount] = useState(amountDueMinor);
  const [reading, setReading] = useState<
    "Idle" | "Reading" | "Failed" | "NotDue" | "PhoneOpen" | "Stopping"
  >("Idle");
  // Batch 72: staff asked to stop the guest's phone payment (after that, "Check again" asks again).
  const [stopAsked, setStopAsked] = useState(false);
  // Batch 70: what the server said about the round when the form opened (guest rounds).
  const [roundDue, setRoundDue] = useState<RoundPaymentDue | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  // WP-2423 (v15 fabf0261): the server refused the paid-at itself; staff correct it in its field.
  const [paidAtRefused, setPaidAtRefused] = useState(false);
  const [focusPaidAt, setFocusPaidAt] = useState(0);
  const paidAtInput = useRef<HTMLInputElement>(null);
  const refusalId = useId();
  // One operation per payment as staff entered it (as at table checkout): a retry after no answer
  // with the same details is the same command (never counted twice), and a corrected paid-at or
  // slip is a new one rather than a conflict with the first.
  const operation = useRef<{ key: string; reference: string } | null>(null);
  // b11 review: a paper slip already recorded with another order (named), and what staff
  // confirmed about it for the next record (recorded with their name).
  const [slipHeld, setSlipHeld] = useState<{ readonly orderNumber: string | null } | null>(null);
  const slipConfirmation = useRef<SlipConfirmation | null>(null);
  const read = useRef<AbortController | null>(null);
  useEffect(() => () => read.current?.abort(), []);
  useEffect(() => {
    if (focusPaidAt === 0) return;
    paidAtInput.current?.focus();
    paidAtInput.current?.select?.();
  }, [focusPaidAt]);
  const paperInstant = recordedAfterOutage ? paidAtInstant(paidAt, Date.now(), timeZone) : null;
  const readAmount = (stop = false) => {
    if (loadRoundDue !== undefined) {
      read.current?.abort();
      const controller = new AbortController();
      read.current = controller;
      setReading(stop ? "Stopping" : "Reading");
      if (stop) setStopAsked(true);
      (stop && stopPhonePayment !== undefined ? stopPhonePayment : loadRoundDue)(controller.signal)
        .then((due) => {
          if (controller.signal.aborted) return;
          // Paid on the phone meanwhile: nothing to charge here.
          if (due === null || due.phonePayment === "Paid") {
            setRoundDue(due);
            setReading("NotDue");
          } else if (due.phonePayment === "Open") {
            // The phone payment may still go through: nothing is charged until it is stopped.
            setRoundDue(due);
            setAmount(null);
            setReading("PhoneOpen");
          } else {
            setRoundDue(due);
            setAmount(due.totalMinor);
            setReading("Idle");
            // Batch 76: staff stopped it (now or by an earlier stop): the round is taken here.
            if (stop) phoneStopped.onStopped(orderBatchReference);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) setReading(stop ? "PhoneOpen" : "Failed");
        });
      return;
    }
    if (loadAmountDue === undefined) return;
    read.current?.abort();
    const controller = new AbortController();
    read.current = controller;
    setReading("Reading");
    loadAmountDue(controller.signal)
      .then((due) => {
        if (controller.signal.aborted) return;
        if (due === null) setReading("NotDue");
        else {
          setAmount(due);
          setReading("Idle");
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setReading("Failed");
      });
  };
  if (!open)
    return (
      <div className="card-actions">
        <button
          type="button"
          className={counterStyle ? "counter-order__primary" : undefined}
          onClick={() => {
            setOpen(true);
            if (amount === null) readAmount();
          }}
        >
          {/* Batch 67 (v15 b65 live): the counter row's title names its amount, so its button
              reads "Take payment" on every row, before and after its form was opened. */}
          {amount === null || counterStyle
            ? (label ?? t("Record card-machine payment"))
            : `${label ?? t("Record card-machine payment")} · ${cad(amount)}`}
        </button>
      </div>
    );
  if (amount === null)
    return (
      <div className="staff-round-payment" role="status">
        <p>
          {reading === "NotDue" && roundDue?.phonePayment === "Paid"
            ? t(
                "The guest already paid for this round on their phone. Don't charge it. The order list will update.",
              )
            : reading === "PhoneOpen"
              ? stopAsked || stopPhonePayment === undefined
                ? phoneOpenText()
                : phoneOnPhoneText()
              : reading === "Stopping"
                ? t("Stopping the phone payment…")
                : reading === "NotDue"
                  ? recordedAfterOutage
                    ? // DEC-PAPER-ORDER-PAID-AT-SEND: a paper order is recorded or taken off, never charged.
                      t(
                        "This paper order's payment is no longer waiting to be recorded (already recorded, or it was entered again). The list will update.",
                      )
                    : subject === "order"
                      ? t(
                          "This order is no longer waiting for a card-machine payment (paid or released). The list will update.",
                        )
                      : t(
                          "This round is no longer waiting for a card-machine payment. The order list will update.",
                        )
                  : reading === "Failed" ||
                      (loadAmountDue === undefined && loadRoundDue === undefined)
                    ? t("Couldn't read the amount to charge. Try again.")
                    : t("Reading the amount to charge…")}
        </p>
        <div className="card-actions">
          {reading === "PhoneOpen" && !stopAsked && stopPhonePayment !== undefined ? (
            // Batch 72: the one way staff end the guest's phone payment, chosen by them.
            <button type="button" onClick={() => readAmount(true)}>
              {t("Stop the phone payment")}
            </button>
          ) : reading === "Failed" || reading === "PhoneOpen" ? (
            <button
              type="button"
              className={counterStyle ? "counter-order__accent-text" : undefined}
              // After staff asked to stop it, checking again asks the card provider again.
              onClick={() => readAmount(reading === "PhoneOpen" && stopAsked)}
            >
              {reading === "PhoneOpen" ? t("Check again") : t("Try again")}
            </button>
          ) : null}
          <button
            type="button"
            // Batch 64 (F42): at the counter, the panel's quiet ways out are accent text.
            className={counterStyle ? "counter-order__accent-text" : undefined}
            disabled={reading === "Stopping"}
            onClick={() => {
              read.current?.abort();
              setReading("Idle");
              setOpen(false);
              if (reading === "NotDue") onRecorded();
            }}
          >
            {reading === "NotDue" ? t("Close") : t("Cancel")}
          </button>
        </div>
      </div>
    );
  // Batch 70: a guest's round of a pay-first table may be paid in cash at the table too.
  const cashHere = subject === "order" || roundDue?.cashAllowed === true;
  const inCash = cashHere && tender === "Cash";
  // DEC-PAPER-ORDER-PAID-AT-SEND decision 2: a paper order's cash was taken, and its change given,
  // during the outage. Its cash total is what is recorded (no cash received to type, no change),
  // the same as when it is recorded with the send or on the counter's own step.
  const paperCash = inCash && recordedAfterOutage;
  const cash =
    inCash && !paperCash ? cashTender(BigInt(amount), received, largeChangeConfirmed) : null;
  const paperCashMinor = paperCash ? cashTotalMinor(BigInt(amount)).toString() : null;
  const ready =
    (cash !== null ? cash.ready : paperCash || validSlipReference(slip.trim())) &&
    (!recordedAfterOutage ||
      (paperInstant !== null &&
        (slipAmount.trim() === "" || slipAmountMinor(slipAmount) !== null)));
  const record = async () => {
    if (busy || amount === null || !ready) return;
    const tenderedMinor = paperCashMinor ?? cash?.receivedMinor?.toString() ?? null;
    const slipFields = recordedAfterOutage ? paperSlipFields(slipAmount, slipReason) : {};
    const intent = JSON.stringify([
      orderBatchReference,
      amount,
      inCash ? "" : slip.trim(),
      paperInstant,
      tenderedMinor,
      // Batch 70: another slip amount or reason is another payment.
      ...(Object.keys(slipFields).length === 0 ? [] : [slipFields]),
    ]);
    if (operation.current?.key !== intent)
      operation.current = { key: intent, reference: serviceOperationReference() };
    const confirmed =
      recordedAfterOutage && !inCash && slip.trim() !== "" ? slipConfirmation.current : null;
    setBusy(true);
    setMessage(null);
    setPaidAtRefused(false);
    setSlipHeld(null);
    try {
      const result = await createCounterOrderClient(csrf, fetcher ?? fetch).recordPayment({
        operationReference: operation.current.reference,
        orderReference,
        orderBatchReference,
        expectedTotalMinor: amount,
        slipReference: inCash || slip.trim() === "" ? null : slip.trim(),
        takenAt: recordedAfterOutage ? paperInstant : null,
        ...(tenderedMinor === null ? {} : { tenderedMinor }),
        ...(confirmed === null ? {} : { slipConfirmation: confirmed }),
        ...slipFields,
      });
      slipConfirmation.current = null;
      setMessage(
        result.cash !== null || recordedAfterOutage
          ? paidNoteText({
              tableMode: subject === "round",
              recordedAfterOutage,
              acceptance: result.acceptance,
              cash: result.cash,
            })
          : result.acceptance === "Accepted"
            ? t("Paid and sent to the kitchen.")
            : t("Paid, but not sent to the kitchen yet. Accept it on this order now."),
      );
      setCashUnanswered(false);
      onRecorded(result);
    } catch (error) {
      const failure =
        error instanceof CounterOrderClientError
          ? error
          : new CounterOrderClientError("Unavailable");
      if (failure.code !== "OutcomeUnknown") operation.current = null;
      setCashUnanswered(cash !== null && failure.code === "OutcomeUnknown");
      if (failure.code === "AmountChanged" && failure.totalMinor !== null)
        setAmount(failure.totalMinor);
      if (recordedAfterOutage && failure.code === "AlreadyPaid") {
        // A paper order's payment already recorded (another tablet, or an earlier try): the sale
        // is in the day's takings, so staff are never sent to think about charging.
        setMessage(paperAlreadyRecordedText());
        onRecorded();
        return;
      }
      // A cash Record with no answer says so beside the cash received it keeps.
      setMessage(
        recordedAfterOutage
          ? paperPaymentProblem(failure, inCash, subject === "round")
          : cash !== null && failure.code === "OutcomeUnknown"
            ? null
            : payErrorText(failure, inCash),
      );
      if (failure.code === "SlipAlreadyRecorded")
        setSlipHeld({ orderNumber: failure.placedOrderNumber });
      else slipConfirmation.current = null;
      if (recordedAfterOutage && paidAtRefusal(failure)) {
        setPaidAtRefused(true);
        setFocusPaidAt((value) => value + 1);
      }
    } finally {
      setBusy(false);
    }
  };
  // Batch 64 (v15 b63 live, F42): the counter's resumed order is charged in the same panel as
  // the first charge after sending (v3 41:171): "Take payment", the amount once at 28/600 with
  // its parts in grey, the two steps in order, then how the guest pays and one accent button.
  const counterPanel = counterStyle && subject === "order" && !recordedAfterOutage;
  const dueMinor = cash !== null ? cash.cashDueMinor.toString() : amount;
  return (
    <form
      className={
        counterPanel
          ? "staff-round-payment counter-order__charge counter-order__resumed-charge"
          : "staff-round-payment"
      }
      aria-label={
        recordedAfterOutage
          ? t("Record the paper order's payment")
          : t("Record card-machine payment")
      }
      onSubmit={(event) => {
        event.preventDefault();
        void record();
      }}
    >
      {counterPanel ? (
        <>
          <h3>{t("Take payment")}</h3>
          <p className="counter-order__due">{cad(dueMinor)}</p>
          <p className="counter-order__due-parts">
            {t("Tax included")}
            {cash !== null ? t(" · cash rounded to 5 cents") : ""}
          </p>
          <ol className="counter-order__steps">
            {cash !== null ? (
              <>
                <li>{t("Take {amount} in cash and count it.", { amount: cad(dueMinor) })}</li>
                <li>{t("Enter what the guest handed you, then record it below.")}</li>
              </>
            ) : (
              <>
                <li>
                  {t("Enter {amount} on the card machine; the guest taps or inserts.", {
                    amount: cad(amount),
                  })}
                </li>
                <li>{t("When the machine says approved, record it below.")}</li>
              </>
            )}
          </ol>
        </>
      ) : (
        <p>
          {cash !== null && !recordedAfterOutage
            ? subject === "round"
              ? t(
                  "Take {amount} in cash (rounded to 5 cents), count it, then record it here. The kitchen starts this round once it is recorded.",
                  { amount: cad(cash.cashDueMinor.toString()) },
                )
              : t(
                  "Take {amount} in cash (rounded to 5 cents), count it, then record it here. The kitchen starts this order once it is recorded.",
                  { amount: cad(cash.cashDueMinor.toString()) },
                )
            : chargeFirstText(amount, subject, recordedAfterOutage)}
        </p>
      )}
      {roundDue !== null && !roundDue.enteredByStaff && BigInt(roundDue.tipMinor) > 0n ? (
        <p className="field-hint">
          {t("Includes the {tip} tip the guest chose on their phone.", {
            tip: cad(roundDue.tipMinor),
          })}
        </p>
      ) : null}
      {roundDue?.phonePayment === "Started" &&
      // Batch 80 (b78 live, DEMO Store 2): once the phone payment is stopped, the round's guidance
      // above the form says so ("Don't prepare it yet: … their phone can't pay this round any
      // more"); the form does not say it a second time.
      !phonePaymentStopped &&
      !phoneStopped.stopped.has(orderBatchReference) ? (
        // Batch 72 (v15 b70 live): true whether the phone payment was declined, never reached a
        // card form, or was stopped by staff; never "the guest's card was declined" by itself.
        <p className="order-accept-by" data-tier="warning" role="note">
          {stopAsked
            ? t(
                "The guest's phone payment is stopped and nothing was charged on it. Take the payment here now; their phone can't pay this round any more.",
              )
            : t(
                "The guest's phone payment for this round didn't go through, and nothing was charged on it. Tell them you're taking it here; once it's recorded, their phone can't pay this round.",
              )}
        </p>
      ) : null}
      {/* Batch 63 (CK-03): the counter row already says the time, once. */}
      {payBy !== null && !counterStyle
        ? (() => {
            const notice = paymentWindowNotice({
              payBy,
              now: Date.now(),
              tableMode: subject === "round",
              timeZone,
              paper: recordedAfterOutage,
            });
            return (
              <p
                className="order-accept-by"
                data-tier={notice.tier}
                role={notice.tier === "urgent" ? "alert" : "note"}
              >
                {notice.text}
              </p>
            );
          })()
        : null}
      {cashHere ? (
        <fieldset className="counter-order__tender" disabled={busy || cashUnanswered}>
          <legend>
            {recordedAfterOutage ? t("How it was paid during the outage") : t("How the guest pays")}
          </legend>
          <label>
            <input
              type="radio"
              name={"tender-" + orderBatchReference}
              checked={tender === "CardMachine"}
              onChange={() => setTender("CardMachine")}
            />
            {t("Card machine")}
          </label>
          <label>
            <input
              type="radio"
              name={"tender-" + orderBatchReference}
              checked={tender === "Cash"}
              onChange={() => setTender("Cash")}
            />
            {t("Cash")}
          </label>
        </fieldset>
      ) : null}
      {paperCashMinor !== null ? (
        <p className="field-hint">
          {t("Paid in cash during the outage: {amount}. Its change was given then.", {
            amount: cad(paperCashMinor),
          })}
        </p>
      ) : cash !== null ? (
        <CashTenderFields
          idPrefix={"cash-" + orderBatchReference}
          dueMinor={BigInt(amount)}
          received={received}
          onReceived={(value) => {
            setReceived(value);
            setMessage(null);
          }}
          largeChangeConfirmed={largeChangeConfirmed}
          onLargeChangeConfirmed={setLargeChangeConfirmed}
          unanswered={cashUnanswered}
          disabled={busy}
        />
      ) : (
        <>
          <label>
            {t("Slip reference (optional)")}
            <input
              value={slip}
              maxLength={40}
              autoComplete="off"
              aria-invalid={!validSlipReference(slip.trim())}
              onChange={(event) => {
                setSlip(event.currentTarget.value);
                setSlipHeld(null);
                slipConfirmation.current = null;
              }}
            />
          </label>
          {counterStyle ? (
            <p className="field-hint">
              {t(
                "The approval or reference code on the card machine slip, to match the machine's day total. Never the card number.",
              )}
            </p>
          ) : null}
        </>
      )}
      {recordedAfterOutage ? (
        <>
          <label>
            {t("Paid at (store time)")}
            <input
              ref={paidAtInput}
              type="datetime-local"
              value={paidAt}
              aria-invalid={paperInstant === null || paidAtRefused}
              aria-describedby={paidAtRefused ? refusalId : undefined}
              onChange={(event) => {
                setPaidAt(event.currentTarget.value);
                if (paidAtRefused) {
                  setPaidAtRefused(false);
                  setMessage(null);
                }
              }}
            />
          </label>
          {paidAtRefused && message !== null ? (
            <p id={refusalId} role="alert">
              {message}
            </p>
          ) : null}
          {paidAtDayNote(paperInstant, Date.now(), timeZone) !== null ? (
            <p className="order-accept-by" data-tier="warning" role="note">
              {paidAtDayNote(paperInstant, Date.now(), timeZone)}
            </p>
          ) : null}
          <PaperSlipAmount
            idPrefix={"paper-" + orderBatchReference}
            amount={slipAmount}
            reason={slipReason}
            inCash={inCash}
            disabled={busy}
            onAmount={(value) => {
              setSlipAmount(value);
              setMessage(null);
            }}
            onReason={(value) => {
              setSlipReason(value);
              setMessage(null);
            }}
          />
        </>
      ) : null}
      {message !== null && !paidAtRefused ? <p role="status">{message}</p> : null}
      {slipHeld !== null && recordedAfterOutage && !inCash ? (
        <PaperSlipConfirm
          orderNumber={slipHeld.orderNumber}
          disabled={busy}
          onConfirm={(confirmation) => {
            slipConfirmation.current = confirmation;
            void record();
          }}
        />
      ) : null}
      <div className="card-actions">
        <button
          type="submit"
          className={counterStyle ? "counter-order__primary" : undefined}
          disabled={busy || !ready}
        >
          {busy
            ? t("Recording…")
            : recordedAfterOutage
              ? t("Record paper payment · {amount}", { amount: cad(paperCashMinor ?? amount) })
              : cash !== null
                ? t("Cash received · {amount}", { amount: cad(cash.cashDueMinor.toString()) })
                : t("Paid on card machine · {amount}", { amount: cad(amount) })}
        </button>
        <button
          type="button"
          className={counterStyle ? "counter-order__accent-text" : undefined}
          disabled={busy}
          onClick={() => setOpen(false)}
        >
          {counterStyle ? t("Close") : t("Cancel")}
        </button>
      </div>
      {counterPanel ? (
        <p className="bop-muted">
          {cash !== null
            ? t(
                "Count the cash before you record it. Once recorded, it goes back only by cancelling the order or by a refund a manager records.",
              )
            : t("Card declined? Try another card.")}
        </p>
      ) : null}
    </form>
  );
}
