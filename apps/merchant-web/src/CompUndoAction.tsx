import { useRef, useState } from "react";
import { t } from "./i18n/i18n.js";
import { FullSignInPrompt } from "./FullSignInPrompt.js";
import { FULL_SIGN_IN_REQUIRED_TEXT, isFullSignInRequired } from "./full-sign-in.js";
import { orderMoney } from "./order-money.js";
import { serviceOperationReference } from "./service-control-client.js";
import { storeTime } from "./StoreTime.js";

/**
 * Batch 70 (DEC-COMP-REVERSAL, runbook G15): a manager undoes a comp or discount made by mistake,
 * before the table pays. The comp stays on the record with its reversal (who, why, when); the
 * money it took off goes back on the bill. PIN-confirmed like the comp itself.
 */
export type CompUndoReason = "ENTERED_IN_ERROR" | "WRONG_DISH_CHOSEN";
export const compUndoReasons: readonly CompUndoReason[] = ["ENTERED_IN_ERROR", "WRONG_DISH_CHOSEN"];
/** Read at render time, so a language switch is followed. */
export function compUndoReasonLabel(code: string): string | undefined {
  switch (code) {
    case "ENTERED_IN_ERROR":
      return t("Comped by mistake");
    case "WRONG_DISH_CHOSEN":
      return t("Comped the wrong dish");
    // Recorded when a comped dish the guests refused came off the bill with its comp.
    case "DISH_REMOVED":
      return t("Dish taken off the bill");
    default:
      return undefined;
  }
}

type Failure =
  | "FullSignInRequired"
  | "Denied"
  | "AlreadyPaid"
  | "GuestPaying"
  | "AlreadyUndone"
  | "Changed"
  | "Unknown";

export function compUndoFailureText(failure: Failure) {
  switch (failure) {
    case "FullSignInRequired":
      return FULL_SIGN_IN_REQUIRED_TEXT;
    case "Denied":
      return t("Only a manager can undo a comp or discount.");
    case "AlreadyPaid":
      return t("This table has paid. Its comps stay as they are.");
    case "GuestPaying":
      return t("A guest is paying the table on their phone. Wait for it, or stop it first.");
    case "AlreadyUndone":
      return t("This comp was already undone. Refresh the order.");
    case "Changed":
      return t("This order changed since it was shown. Refresh it, then try again.");
    case "Unknown":
      return t(
        "We couldn't confirm the result. Press the button again: it is never recorded twice.",
      );
  }
}

export const compUndoFailureOf = (status: number, payload: unknown): Failure => {
  if (isFullSignInRequired(status, payload)) return "FullSignInRequired";
  if (status === 401 || status === 403) return "Denied";
  const error = (payload as { error?: unknown } | null)?.error;
  if (status === 409)
    return error === "already_paid"
      ? "AlreadyPaid"
      : error === "guest_paying"
        ? "GuestPaying"
        : error === "already_reversed"
          ? "AlreadyUndone"
          : "Changed";
  return "Unknown";
};

/**
 * A comp undone, as staff read it after the fact: "Undone · Comped by mistake · by Li, 21:20".
 */
export function compUndoneText(
  undone: {
    readonly reversalReasonCode: string;
    readonly reversedAt: string;
    readonly byLabel: string | null;
  },
  timeZone: string | undefined,
): string {
  const parts = [t("Undone")];
  const reason = compUndoReasonLabel(undone.reversalReasonCode);
  if (reason !== undefined) parts.push(reason);
  parts.push(
    undone.byLabel === null
      ? storeTime(undone.reversedAt, timeZone)
      : t("by {person}, {time}", {
          person: undone.byLabel === "You" ? t("You") : undone.byLabel,
          time: storeTime(undone.reversedAt, timeZone),
        }),
  );
  return parts.join(" · ");
}

export function CompUndoAction({
  orderReference,
  reductionReference,
  dish,
  amountMinor,
  discount,
  csrf,
  fetcher = fetch,
  onSettled,
}: {
  readonly orderReference: string;
  readonly reductionReference: string;
  /** The dish as the comp line names it. */
  readonly dish: string;
  /** What the comp took off, tax included: it goes back on the bill. */
  readonly amountMinor: string;
  /** A percentage or amount off rather than a comp. */
  readonly discount: boolean;
  readonly csrf: string;
  readonly fetcher?: typeof fetch | undefined;
  readonly onSettled: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<CompUndoReason | "">("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const attempt = useRef<{ key: string; reference: string } | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const name = "comp-undo-reason-" + reductionReference;
  const money = orderMoney({ amountMinor, currencyCode: "CAD" });
  const send = async () => {
    if (reason === "" || busy) return;
    const body = { orderReference, reductionReferences: [reductionReference], reasonCode: reason };
    const key = JSON.stringify(body);
    if (attempt.current?.key !== key)
      attempt.current = { key, reference: serviceOperationReference() };
    setBusy(true);
    setFailure(null);
    try {
      const response = await fetcher("/merchant/orders/comp-items/reverse", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        redirect: "error",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-BOP-CSRF": csrf,
        },
        body: JSON.stringify({ ...body, operationReference: attempt.current.reference }),
      });
      const payload = (await response.json().catch(() => null)) as unknown;
      if (response.ok) {
        attempt.current = null;
        setOpen(false);
        setReason("");
        onSettled();
        return;
      }
      const next = compUndoFailureOf(response.status, payload);
      // A lost answer keeps the same request, so pressing again never records twice.
      if (next !== "FullSignInRequired" && next !== "Unknown") attempt.current = null;
      setFailure(next);
      if (next !== "FullSignInRequired" && next !== "Unknown" && next !== "Denied") onSettled();
    } catch {
      setFailure("Unknown");
    } finally {
      setBusy(false);
    }
  };
  if (!open)
    return (
      <button
        ref={opener}
        type="button"
        className="comp-undo__open"
        onClick={() => {
          setFailure(null);
          setOpen(true);
        }}
      >
        {discount ? t("Undo discount") : t("Undo comp")}
      </button>
    );
  return (
    <div
      role="group"
      aria-label={discount ? t("Undo discount") : t("Undo comp")}
      className="table-checkout__confirm comp-undo"
    >
      <p>
        {t("{dish}: {amount} goes back on the bill. The comp stays on the record, marked undone.", {
          dish,
          amount: money,
        })}
      </p>
      <fieldset className="table-checkout__method" disabled={busy}>
        <legend>{t("Reason")}</legend>
        {compUndoReasons.map((code) => (
          <label key={code}>
            <input
              type="radio"
              name={name}
              checked={reason === code}
              onChange={() => setReason(code)}
            />
            {compUndoReasonLabel(code)}
          </label>
        ))}
      </fieldset>
      {failure !== null ? <p role="alert">{compUndoFailureText(failure)}</p> : null}
      {failure === "FullSignInRequired" ? <FullSignInPrompt csrf={csrf} fetcher={fetcher} /> : null}
      <div className="table-checkout__confirm-actions">
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setOpen(false);
            setReason("");
            setFailure(null);
          }}
        >
          {t("Cancel")}
        </button>
        <button
          type="button"
          className="table-checkout__primary"
          disabled={reason === "" || busy}
          onClick={() => void send()}
        >
          {busy ? t("Recording…") : t("Undo · bill goes up {amount}", { amount: money })}
        </button>
      </div>
    </div>
  );
}
