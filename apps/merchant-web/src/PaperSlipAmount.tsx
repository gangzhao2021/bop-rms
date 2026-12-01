import { t } from "./i18n/i18n.js";
import { slipAmountMinor } from "./counter-payment.js";
import type { PaperSlipDifferenceReason } from "./staff-order-entry.js";

/**
 * WP-2423 batch 70 (DEC-PAPER-SLIP-AMOUNT, runbook gap G4): the total a paper slip actually took
 * (from the card machine slip, or the cash taken) and, when it differs from the order entered from
 * it, why. The order's dishes never change: the server records the payment at the order's amount and
 * the difference beside it, in the recorder's name, so the card machine batch and the drawer match.
 * Up to $5.00 either way the staff member records it; more is a manager's.
 */
export function PaperSlipAmount({
  idPrefix,
  amount,
  reason,
  onAmount,
  onReason,
  inCash,
  disabled = false,
  subject = "order",
  refusal,
}: {
  readonly idPrefix: string;
  readonly amount: string;
  readonly reason: PaperSlipDifferenceReason | null;
  readonly onAmount: (value: string) => void;
  readonly onReason: (value: PaperSlipDifferenceReason) => void;
  readonly inCash: boolean;
  readonly disabled?: boolean;
  /** WP-2423 batch 72: a pay-at-end table's paper payment is against its bill, not one order. */
  readonly subject?: "order" | "bill";
  /**
   * Batch 76 (b72 live): the server's refusal of this amount, said right under the field (not at
   * the end of the panel, off screen at 390); the field reads as needing a change and names it.
   */
  readonly refusal?: { readonly id: string; readonly text: string } | null | undefined;
}) {
  const entered = amount.trim() !== "";
  return (
    <>
      <label>
        {inCash ? t("Cash taken, from the slip ($)") : t("Amount on the card machine slip ($)")}
        <input
          inputMode="decimal"
          autoComplete="off"
          value={amount}
          disabled={disabled}
          aria-invalid={(entered && slipAmountMinor(amount) === null) || refusal != null}
          aria-describedby={
            (refusal == null ? "" : refusal.id + " ") + idPrefix + "-slip-amount-hint"
          }
          onChange={(event) => onAmount(event.currentTarget.value)}
        />
      </label>
      {refusal == null ? null : (
        <p id={refusal.id} role="alert">
          {refusal.text}
        </p>
      )}
      <p id={idPrefix + "-slip-amount-hint"} className="field-hint">
        {subject === "bill"
          ? t(
              "Copy the total from the slip. If it differs from the bill, the difference is recorded in your name so the day's totals match; more than $5.00 is recorded by a manager. Don't change the dishes.",
            )
          : t(
              "Copy the total from the slip. If it differs from the order, the difference is recorded in your name so the day's totals match; more than $5.00 is recorded by a manager. Don't change the dishes.",
            )}
      </p>
      {entered ? (
        <fieldset className="counter-order__slip-reason" disabled={disabled}>
          <legend>
            {subject === "bill"
              ? t("If the slip differs from the bill, why")
              : t("If the slip differs from the order, why")}
          </legend>
          <label>
            <input
              type="radio"
              name={idPrefix + "-slip-reason"}
              checked={reason === "PriceChanged"}
              onChange={() => onReason("PriceChanged")}
            />
            {t("A price changed since the slip was written")}
          </label>
          <label>
            <input
              type="radio"
              name={idPrefix + "-slip-reason"}
              checked={reason === "ChargedWrongAmount"}
              onChange={() => onReason("ChargedWrongAmount")}
            />
            {inCash ? t("Took the wrong amount") : t("Charged the wrong amount")}
          </label>
        </fieldset>
      ) : null}
    </>
  );
}

/** The slip fields a paper payment sends: none when staff left the amount empty. */
export function paperSlipFields(
  amount: string,
  reason: PaperSlipDifferenceReason | null,
):
  | {
      readonly slipAmountMinor: string;
      readonly slipDifferenceReason: PaperSlipDifferenceReason | null;
    }
  | Record<string, never> {
  const minor = amount.trim() === "" ? null : slipAmountMinor(amount);
  return minor === null ? {} : { slipAmountMinor: minor, slipDifferenceReason: reason };
}
