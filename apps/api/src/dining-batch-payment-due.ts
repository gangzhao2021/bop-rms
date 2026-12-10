/**
 * WP-2423: what staff and the customer are told about an unpaid dine-in round before and after the
 * System cancels it. Composes Ordering's payment deadlines and unpaid cancellations with Payment's
 * latest terminal outcome per batch; no business rule is decided here beyond that composition.
 */
export type BatchPaymentOutcome = "Succeeded" | "Failed";

/** A dine-in round still waiting for its payment, as staff see it on the order screen. */
export type MerchantBatchPaymentDue = null | {
  readonly status: "Failed" | "Awaiting";
  /**
   * When the round is cancelled automatically unless paid: its payment window's end. WP-2423
   * abandoned payment: this now includes a round whose online payment was started but never
   * finished (Payment cancels that attempt with the Provider at the deadline). Null only while the
   * payment-start evidence is unknown and nothing failed.
   */
  readonly cancelsAt: string | null;
  /**
   * Batch 77 (b76 live): a failed round whose phone payment staff stopped to take it at the table
   * (Payment's attempt cancelled before the guest paid; the round stays open for a staff payment).
   * Present only then, so every screen and device says "Taking payment at the table", never
   * "Payment failed", whatever page staff stopped it from.
   */
  readonly phonePaymentStopped?: true;
};

export function resolveMerchantBatchPaymentDue(input: {
  readonly orderType: "DineIn" | "Pickup";
  /** The Order can still take or serve rounds (not cancelled, rejected or fulfilled). */
  readonly open: boolean;
  readonly batch: { readonly orderBatchReference: string; readonly acceptanceStatus: string };
  /** Batches whose payment Ordering recorded. */
  readonly paidBatches: ReadonlySet<string>;
  /** Dining-owned batches and when their payment window ends. */
  readonly deadlines: ReadonlyMap<string, string>;
  readonly outcomes: ReadonlyMap<string, BatchPaymentOutcome>;
  /**
   * WP-2423 item 5: batches for which a payment was started (an online payment, or one recorded on
   * the card machine). Absent: unknown, so only a failed payment has a cancellation time.
   */
  readonly paymentStarted?: ReadonlySet<string>;
  /**
   * WP-2423 item 8 ⑤ decisions 5–7: guest rounds waiting for staff at a table that pays at the
   * end. No payment is due for them and they are never cancelled by time: staff decide them.
   */
  readonly waitingForStaff?: ReadonlySet<string>;
  /** Batch 77: batches whose latest attempt was cancelled before the guest paid. */
  readonly cancelledAttempts?: ReadonlySet<string>;
}): MerchantBatchPaymentDue {
  const reference = input.batch.orderBatchReference;
  const deadline = input.deadlines.get(reference);
  if (
    input.waitingForStaff?.has(reference) === true ||
    input.orderType !== "DineIn" ||
    !input.open ||
    input.batch.acceptanceStatus !== "NotAccepted" ||
    input.paidBatches.has(reference) ||
    deadline === undefined
  )
    return null;
  const outcome = input.outcomes.get(reference);
  // Paid at the Provider, not yet recorded by Ordering: nothing is due.
  if (outcome === "Succeeded") return null;
  return outcome === "Failed"
    ? Object.freeze({
        status: "Failed" as const,
        cancelsAt: deadline,
        ...(input.cancelledAttempts?.has(reference) === true
          ? { phonePaymentStopped: true as const }
          : {}),
      })
    : Object.freeze({
        status: "Awaiting" as const,
        cancelsAt: input.paymentStarted !== undefined ? deadline : null,
      });
}

export interface CustomerBatchPayment {
  readonly orderBatchReference: string;
  readonly status: BatchPaymentOutcome | "Awaiting";
  /**
   * When the round is cancelled automatically; only for a failed, or (WP-2423 item 5) never-started,
   * not yet cancelled round.
   */
  readonly cancelsAt: string | null;
}

/** Every Dining-owned round of a dine-in Order with its payment state, in the Order's batch order. */
export function resolveCustomerBatchPayments(input: {
  readonly batchReferences: readonly string[];
  readonly deadlines: ReadonlyMap<string, string>;
  readonly outcomes: ReadonlyMap<string, BatchPaymentOutcome>;
  readonly cancelled: ReadonlySet<string>;
  /** WP-2423 item 5: batches whose payment was started (see the merchant resolver). */
  readonly paymentStarted?: ReadonlySet<string>;
}): readonly CustomerBatchPayment[] {
  return Object.freeze(
    input.batchReferences.flatMap((orderBatchReference) => {
      const deadline = input.deadlines.get(orderBatchReference);
      if (deadline === undefined) return [];
      const status = input.outcomes.get(orderBatchReference) ?? "Awaiting";
      return [
        Object.freeze({
          orderBatchReference,
          status,
          cancelsAt:
            !input.cancelled.has(orderBatchReference) &&
            (status === "Failed" || (status === "Awaiting" && input.paymentStarted !== undefined))
              ? deadline
              : null,
        }),
      ];
    }),
  );
}
