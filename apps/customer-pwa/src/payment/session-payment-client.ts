import {
  captureCustomerCsrfContext,
  getCustomerCsrfCredential,
} from "../session/customer-transaction-context.js";
import {
  requestCheckoutMutation,
  type CheckoutMutationOptions,
} from "../checkout/checkout-client.js";
import { paymentDeadlineFrom, type PaymentDeadline } from "./payment-deadline.js";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
export interface SessionPaymentView {
  readonly checkoutSessionReference: string;
  readonly paymentIntentReference: string;
  readonly orderReference: string;
  readonly creationStatus: "Created" | "AlreadyCreated" | "Processing";
  readonly total: Readonly<{ amountMinor: string; currency: "CAD" }>;
  /**
   * WP-2423 M19: until when this payment can be finished, on the server's clock. Absent from an
   * older server, which sends no deadline.
   */
  readonly deadline?: PaymentDeadline;
}
/** WP-2423 item 2: how long a busy Store is waited for, and until when the guest still wants it. */
export interface SessionPaymentRequestOptions extends CheckoutMutationOptions {
  readonly isWanted?: () => boolean;
}
export class SessionPaymentClientError extends Error {
  constructor(
    readonly code:
      | "invalid"
      | "denied"
      | "conflict"
      | "not_ready"
      | "store_closed"
      /** WP-2423 Q20: why another card cannot be tried for this payment. */
      | "retry_limit"
      | "retry_pending"
      | "already_paid"
      | "window_ended"
      /** WP-2423: items ran out after checkout; no order was placed and nothing was charged. */
      | "items_short"
      /** DEC-DINE-IN-PAY-LATER: the table pays at the end (rounds are sent, not paid). */
      | "pay_later_table"
      /** DEC-DINE-IN-PAY-LATER: the table pays each round as it is sent. */
      | "pay_first_table"
      /** WP-2423 item 8 ⑦: the Store turned tips off; nothing was charged. */
      | "tips_off"
      /** WP-2423: the restaurant updated its menu after this checkout began; nothing was placed. */
      | "requote_required"
      /** WP-2423 M03: these dishes are already in an order; nothing new was placed or charged. */
      | "already_ordered"
      /** WP-2423: staff moved the table while this round was being sent; nothing was charged. */
      | "table_moved"
      /** v15 batch-5: the guest paying for this round stopped it; nothing was charged. */
      | "round_returned"
      /** v15 b15: the restaurant (or its time to pay) cancelled this round; nothing was charged. */
      | "round_cancelled"
      /**
       * Batch 70 (DEC-UNPAID-ROUND-STAFF-PAYMENT): staff already took payment for this round at the
       * table (card machine or cash); nothing was charged on the phone.
       */
      | "paid_at_store"
      | "unknown",
    /** already_ordered: the guest's own order that holds these dishes, when the server named it. */
    readonly placedOrder: {
      readonly orderReference: string;
      readonly orderNumber: string;
    } | null = null,
  ) {
    super("Payment unavailable.");
    this.name = "SessionPaymentClientError";
  }
}
/** WP-2423 Q4: the server's error code, when it sent one. */
function errorCode(payload: unknown): string | null {
  const error =
    payload !== null && typeof payload === "object"
      ? (payload as { error?: { code?: unknown } }).error
      : undefined;
  return typeof error?.code === "string" ? error.code : null;
}
/** WP-2423 M03: the guest's own order a refusal names, or null when it names none. */
export function placedOrderOf(
  payload: unknown,
): { readonly orderReference: string; readonly orderNumber: string } | null {
  const order =
    payload !== null && typeof payload === "object"
      ? (payload as { error?: { order?: { orderReference?: unknown; orderNumber?: unknown } } })
          .error?.order
      : undefined;
  if (
    typeof order?.orderReference !== "string" ||
    !uuid.test(order.orderReference) ||
    typeof order.orderNumber !== "string" ||
    !/^[1-9][0-9]{0,18}$/u.test(order.orderNumber)
  )
    return null;
  return Object.freeze({ orderReference: order.orderReference, orderNumber: order.orderNumber });
}
function exact(value: unknown, fields: readonly string[]) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error();
  const raw = value as Record<string, unknown>;
  if (
    Object.keys(raw).length !== fields.length ||
    Object.keys(raw).some((key) => !fields.includes(key))
  )
    throw new Error();
  return raw;
}
function amount(value: unknown): string {
  if (
    typeof value !== "string" ||
    !/^(0|[1-9][0-9]{0,18})$/u.test(value) ||
    BigInt(value) > 9223372036854775807n
  )
    throw new SessionPaymentClientError("invalid");
  return value;
}
export function createSessionPaymentClient() {
  const explicit = {
    payment_store_closed: "store_closed",
    payment_retry_limit: "retry_limit",
    payment_retry_pending: "retry_pending",
    payment_already_paid: "already_paid",
    payment_window_ended: "window_ended",
    payment_items_short: "items_short",
    payment_pay_later_table: "pay_later_table",
    payment_pay_first_table: "pay_first_table",
    payment_tips_turned_off: "tips_off",
    payment_requote_required: "requote_required",
    payment_already_ordered: "already_ordered",
    payment_table_moved: "table_moved",
    payment_round_returned: "round_returned",
    payment_round_cancelled: "round_cancelled",
    payment_paid_at_store: "paid_at_store",
  } as const;
  async function post(
    session: string,
    suffix: string,
    body: object,
    key?: string,
    { isWanted = () => true, ...options }: SessionPaymentRequestOptions = {},
  ) {
    if (!uuid.test(session)) throw new SessionPaymentClientError("invalid");
    const current = captureCustomerCsrfContext(),
      csrf = getCustomerCsrfCredential();
    if (csrf === null) throw new SessionPaymentClientError("denied");
    if (!/^[A-Za-z0-9_-]{43}$/u.test(csrf)) throw new SessionPaymentClientError("invalid");
    try {
      const result = await requestCheckoutMutation(
        "/api/v1/checkout-sessions/" + session + "/" + suffix,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-csrf-token": csrf,
            ...(suffix === "simulation-confirm"
              ? { "x-bop-simulation-confirmation": "SIMULATE_CAPTURE" }
              : suffix === "simulation-fail"
                ? { "x-bop-simulation-confirmation": "SIMULATE_FAILURE" }
                : {}),
            ...(key === undefined ? {} : { "idempotency-key": key }),
          },
          body: JSON.stringify(body),
        },
        () => current() && isWanted(),
        options,
      );
      if (!current()) throw new SessionPaymentClientError("unknown");
      const named = errorCode(result.payload);
      if (result.response.status === 409 && named === "payment_already_ordered")
        throw new SessionPaymentClientError("already_ordered", placedOrderOf(result.payload));
      if (![200, 201, 202].includes(result.response.status))
        throw new SessionPaymentClientError(
          result.response.status === 400
            ? "invalid"
            : result.response.status === 404
              ? "denied"
              : (result.response.status === 409 || result.response.status === 422) &&
                  named !== null &&
                  Object.hasOwn(explicit, named)
                ? explicit[named as keyof typeof explicit]
                : result.response.status === 409
                  ? "conflict"
                  : result.response.status === 422
                    ? "not_ready"
                    : "unknown",
        );
      return result;
    } catch (error) {
      if (error instanceof SessionPaymentClientError) throw error;
      throw new SessionPaymentClientError("unknown");
    }
  }
  async function create(
    session: string,
    selectionReference: string,
    tipAmountMinor: string,
    suffix = "payment-intents",
    options?: SessionPaymentRequestOptions,
  ): Promise<SessionPaymentView> {
    if (!uuid.test(selectionReference)) throw new SessionPaymentClientError("invalid");
    const tip = amount(tipAmountMinor);
    return view(
      session,
      await post(
        session,
        suffix,
        { tip: { amountMinor: tip, currency: "CAD" } },
        selectionReference,
        options,
      ),
    );
  }
  function view(
    session: string,
    { response, payload }: Awaited<ReturnType<typeof post>>,
  ): SessionPaymentView {
    try {
      const receivedAt = Date.now();
      // WP-2423 M19: the deadline and the server's time come together, or (older server) neither.
      const timed =
        payload !== null && typeof payload === "object" && Object.hasOwn(payload, "serverNow");
      const root = exact(payload, ["schemaVersion", "payment", ...(timed ? ["serverNow"] : [])]);
      const raw = exact(root.payment, [
        "checkoutSessionReference",
        "paymentIntentReference",
        "orderReference",
        "creationStatus",
        "total",
        ...(timed ? ["payBy"] : []),
      ]);
      const deadline = timed
        ? paymentDeadlineFrom(
            typeof raw.payBy === "string" ? raw.payBy : "",
            typeof root.serverNow === "string" ? root.serverNow : undefined,
            receivedAt,
          )
        : null;
      if (timed && (deadline === null || !Number.isFinite(Date.parse(String(root.serverNow)))))
        throw new Error();
      const total = exact(raw.total, ["amountMinor", "currency"]);
      const expected =
        response.status === 201
          ? "Created"
          : response.status === 202
            ? "Processing"
            : "AlreadyCreated";
      if (
        root.schemaVersion !== 1 ||
        raw.checkoutSessionReference !== session ||
        raw.creationStatus !== expected ||
        typeof raw.paymentIntentReference !== "string" ||
        !uuid.test(raw.paymentIntentReference) ||
        typeof raw.orderReference !== "string" ||
        !uuid.test(raw.orderReference) ||
        total.currency !== "CAD"
      )
        throw new Error();
      return Object.freeze({
        checkoutSessionReference: session,
        paymentIntentReference: raw.paymentIntentReference,
        orderReference: raw.orderReference,
        creationStatus: expected,
        total: Object.freeze({
          amountMinor: amount(total.amountMinor),
          currency: "CAD" as const,
        }),
        ...(deadline === null ? {} : { deadline }),
      });
    } catch {
      throw new SessionPaymentClientError("unknown");
    }
  }
  return Object.freeze({
    create: (
      session: string,
      selection: string,
      tip: string,
      options?: SessionPaymentRequestOptions,
    ) => create(session, selection, tip, "payment-intents", options),
    /**
     * DEC-DINE-IN-PAY-LATER: at a table that pays at the end, send this checkout's round to the
     * kitchen (no payment, no tip). Sending again with the same key returns the same round.
     */
    async sendToKitchen(
      session: string,
      selection: string,
      options?: SessionPaymentRequestOptions,
    ): Promise<{
      /** Held (WP-2423 item 8 ⑤): it waits for staff before the kitchen; the table page says why. */
      readonly status: "Sent" | "AlreadySent" | "Held";
      readonly total: Readonly<{ amountMinor: string; currency: "CAD" }>;
    }> {
      if (!uuid.test(selection)) throw new SessionPaymentClientError("invalid");
      const { response, payload } = await post(
        session,
        "payment-intents",
        { sendToKitchen: true },
        selection,
        options,
      );
      try {
        const root = exact(payload, ["schemaVersion", "round"]);
        const held = response.status === 202;
        const raw = exact(root.round, [
          "checkoutSessionReference",
          "orderReference",
          "status",
          "total",
          ...(held ? ["waitingReason"] : []),
        ]);
        const total = exact(raw.total, ["amountMinor", "currency"]);
        const expected = held ? "Held" : response.status === 201 ? "Sent" : "AlreadySent";
        if (held && !["FirstOrder", "PhoneRapid", "TableRapid"].includes(String(raw.waitingReason)))
          throw new Error();
        if (
          root.schemaVersion !== 1 ||
          raw.checkoutSessionReference !== session ||
          raw.status !== expected ||
          typeof raw.orderReference !== "string" ||
          !uuid.test(raw.orderReference) ||
          total.currency !== "CAD"
        )
          throw new Error();
        return Object.freeze({
          status: expected,
          total: Object.freeze({
            amountMinor: amount(total.amountMinor),
            currency: "CAD" as const,
          }),
        });
      } catch {
        throw new SessionPaymentClientError("unknown");
      }
    },
    /** Explicit local simulation only; navigate to the authoritative result reader afterward. */
    simulate: (session: string, selection: string, tip: string) =>
      create(session, selection, tip, "simulation-confirm"),
    /** Internal testing only: the simulated card is declined. */
    simulateDecline: (session: string, selection: string, tip: string) =>
      create(session, selection, tip, "simulation-fail"),
    /**
     * WP-2423 Q20: another card for this checkout's existing payment after a decline. The server
     * keeps the amount, tip and payment window; repeating it returns the same open attempt.
     */
    async retry(session: string): Promise<SessionPaymentView> {
      return view(session, await post(session, "payment-intents", { retry: true }));
    },
    /**
     * WP-2423 abandoned payment: come back to this checkout's open payment (after a reload or
     * from the table page). The server returns the same attempt; nothing new is charged or opened.
     */
    async resume(session: string): Promise<SessionPaymentView> {
      return view(session, await post(session, "payment-intents", { resume: true }));
    },
    /** Internal testing only: finish the open simulated payment, approved or declined. */
    async simulateResume(session: string, outcome: "approve" | "decline") {
      return view(
        session,
        await post(session, outcome === "approve" ? "simulation-confirm" : "simulation-fail", {
          resume: true,
        }),
      );
    },
    /** Internal testing only: another simulated card, approved or declined. */
    async simulateRetry(session: string, outcome: "approve" | "decline") {
      return view(
        session,
        await post(session, outcome === "approve" ? "simulation-confirm" : "simulation-fail", {
          retry: true,
        }),
      );
    },
    /** The caller passes this ephemeral value directly to the secure Provider component. */
    async handoff(session: string): Promise<string> {
      return (await handoff(session)).clientSecret;
    },
    /**
     * WP-2423 M19: the card hand-off, with the moment the server stops accepting this payment
     * (an earlier stock cutoff included) when the server says it.
     */
    handoffWithDeadline: handoff,
  });
  async function handoff(
    session: string,
  ): Promise<{ readonly clientSecret: string; readonly deadline: PaymentDeadline | null }> {
    const { response, payload } = await post(session, "payment-handoff", {});
    try {
      const receivedAt = Date.now();
      const timed =
        payload !== null && typeof payload === "object" && Object.hasOwn(payload, "payBy");
      const raw = exact(payload, [
        "schemaVersion",
        "clientSecret",
        ...(timed ? ["payBy", "serverNow"] : []),
      ]);
      const deadline = timed
        ? paymentDeadlineFrom(
            typeof raw.payBy === "string" ? raw.payBy : "",
            typeof raw.serverNow === "string" ? raw.serverNow : undefined,
            receivedAt,
          )
        : null;
      if (
        response.status !== 200 ||
        response.headers.get("cache-control") !== "no-store" ||
        raw.schemaVersion !== 1 ||
        typeof raw.clientSecret !== "string" ||
        raw.clientSecret.length > 512 ||
        !/^pi_[A-Za-z0-9]+_secret_[A-Za-z0-9]+$/u.test(raw.clientSecret) ||
        (timed && (deadline === null || !Number.isFinite(Date.parse(String(raw.serverNow)))))
      )
        throw new Error();
      return Object.freeze({ clientSecret: raw.clientSecret, deadline });
    } catch {
      throw new SessionPaymentClientError("unknown");
    }
  }
}
