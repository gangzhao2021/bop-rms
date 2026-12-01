import {
  captureCustomerCsrfContext,
  getCheckoutSessionReference,
} from "../session/customer-transaction-context.js";
import { SessionPaymentClientError } from "./session-payment-client.js";
import type { SessionPaymentResult } from "./session-payment-result-client.js";
export type SessionPaymentResultState =
  | { readonly status: "loading" | "missing" | "denied" | "offline" | "unknown" }
  | { readonly status: "ready"; readonly result: SessionPaymentResult };
export function createSessionPaymentResultController(client: {
  read(session: string): Promise<SessionPaymentResult>;
  reconcile?(session: string): Promise<SessionPaymentResult>;
}) {
  const session = getCheckoutSessionReference(),
    current = captureCustomerCsrfContext();
  let state: SessionPaymentResultState = { status: "loading" };
  let online = typeof navigator === "undefined" || navigator.onLine !== false;
  let revision = 0,
    flight: Promise<void> | null = null,
    // Batch 72 final check: whether the read in flight is a quiet poll (see `recheck`), which a
    // guest's own check must not join, or its answer could be dropped.
    quietFlight = false;
  const listeners = new Set<() => void>();
  const valid = () => session !== null && current() && getCheckoutSessionReference() === session;
  const publish = (next: SessionPaymentResultState) => {
    state = Object.freeze(next);
    listeners.forEach((listener) => listener());
  };
  /**
   * `recover`: re-check with the server's reconciliation, keeping the result on screen. `keep`
   * (batch 72): a plain read that keeps the result on screen, for a table round staff may still
   * take at the table while the guest's page is open. `accept` (batch 72 final check): a quiet
   * poll that only replaces the result on screen with one it accepts, and on a failed read keeps
   * the last result (never "Status not confirmed"), so a guest's open card form stays as it is.
   */
  const check = (
    recover = false,
    keep = recover,
    accept?: (result: SessionPaymentResult) => boolean,
  ): Promise<void> => {
    if (session === null) {
      publish({ status: "missing" });
      return Promise.resolve();
    }
    if (!valid()) {
      publish({ status: "denied" });
      return Promise.resolve();
    }
    if (!online) {
      publish({ status: "offline" });
      return Promise.resolve();
    }
    if (flight !== null) {
      // A guest's own check (after a card was submitted) never joins a quiet poll: it reads again
      // once the poll ends, so its answer is shown.
      if (quietFlight && accept === undefined)
        return flight.then(() => check(recover, keep, accept));
      return flight;
    }
    const quiet = accept !== undefined && state.status === "ready";
    if (accept !== undefined && !quiet) return Promise.resolve();
    const attempt = revision;
    // v15 2026-11-01: a re-check keeps the result on screen while it runs. Showing "loading"
    // in between unmounted the guest's open payment form (Finish paying) on every automatic
    // check, so a guest who came back could never finish paying.
    if (!(keep && state.status === "ready")) publish({ status: "loading" });
    flight = Promise.resolve().then(async () => {
      try {
        const result = await (recover && client.reconcile
          ? client.reconcile(session)
          : client.read(session));
        if (!valid()) {
          publish({ status: "denied" });
          return;
        }
        if (attempt !== revision || !online) return;
        if (result.checkoutSessionReference !== session) {
          publish({ status: "denied" });
          return;
        }
        if (quiet && accept !== undefined && !accept(result)) return;
        publish({ status: "ready", result });
      } catch (error) {
        if (!valid()) {
          publish({ status: "denied" });
          return;
        }
        if (attempt !== revision || !online) return;
        if (
          quiet &&
          state.status === "ready" &&
          !(error instanceof SessionPaymentClientError && error.code === "denied")
        )
          return;
        publish({
          status:
            error instanceof SessionPaymentClientError && error.code === "denied"
              ? "denied"
              : "unknown",
        });
      } finally {
        flight = null;
        quietFlight = false;
      }
    });
    quietFlight = quiet;
    return flight;
  };
  return Object.freeze({
    getState() {
      if (session !== null && !valid() && state.status !== "denied")
        state = Object.freeze({ status: "denied" });
      return state;
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    load: () => check(),
    refresh: () => check(true),
    /**
     * Batch 72 final check: the table-round poll. Only a result `accept` takes replaces the one on
     * screen (a read that turns Pending because the guest opened another card is not shown); a
     * failed read keeps the last result. Does nothing unless a result is on screen.
     */
    recheck: (accept: (result: SessionPaymentResult) => boolean) => check(false, true, accept),
    setOnline(value: boolean) {
      if (online === value) return;
      online = value;
      revision++;
      publish({
        status: !valid()
          ? session === null
            ? "missing"
            : "denied"
          : value
            ? "unknown"
            : "offline",
      });
    },
  });
}
