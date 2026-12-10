import { isPilotPaymentProvider, isStripeProvider } from "./pilot-stripe-provider.mjs";
import { createStripeTerminalRecorder } from "./pilot-stripe-webhook.mjs";
import { createCustomerCheckoutSessionRead } from "../../apps/api/dist/customer-checkout-session-read.js";
import {
  createPostgresPaymentIntentCreationStore,
  createPostgresPaymentTerminalStore,
  createPostgresPaymentTerminalSource,
  createPostgresPaymentProviderObservationStore,
  createPaymentTerminalService,
  parsePaymentInstant,
  parsePaymentIntentCreationRecord,
  readOrderBatchPaidAtStore,
} from "../../packages/rms/payment/src/index.ts";
import { createCustomerSessionPaymentResult } from "../../apps/api/dist/customer-session-payment-result.js";
import { isPilotRuntime, pilotProviderEnvironment } from "./pilot-environment.mjs";
import {
  isDiningRoundReturnedToCart,
  readCheckoutRoundCancellation,
} from "../../packages/rms/ordering/src/index.ts";
/** InternalTest simulated channel only. Does not perform Ordering settlement. */
export function createInternalPaymentTerminal(
  resources,
  checkout,
  intents,
  simulator,
  { providerAccountReference },
) {
  if (!isPilotRuntime() || !isPilotPaymentProvider(simulator)) throw new Error("SIMULATION_ONLY");
  const { scope, transactions, now, credentials } = resources,
    reference = credentials.reference;
  const terminalScope = {
    ...scope,
    providerAccountReference: providerAccountReference,
    environment: pilotProviderEnvironment(),
  };
  const history = createPostgresPaymentIntentCreationStore(transactions, scope, {
    now,
    generateObservationReference: reference,
  });
  // WP-2423 pilot resilience (2026-10-15): the simulator read is a synchronous sqlite read that can
  // busy-wait up to 5 s on another process's lock, freezing the event loop while this transaction
  // (and its advisory lock) sits idle; v15 hit the 5 s idle-in-transaction timeout. A terminal
  // occurrence never changes once written, so the read taken before the transaction is reused.
  const occurrences = new Map();
  const occurrenceKey = (paymentAttemptReference, providerIntentReference) =>
    paymentAttemptReference + ":" + providerIntentReference;
  const occurrenceVerification = {
    verifyOccurrence: async (_tx, observation) => {
      const known = occurrences.get(
        occurrenceKey(observation.paymentAttemptReference, observation.providerIntentReference),
      );
      const original =
        known ??
        (await simulator.readTerminalOccurrence({
          operation: "RetrieveIntent",
          purpose: "RetrievePaymentIntent",
          context: {
            ...scope,
            provider: "Stripe",
            environment: pilotProviderEnvironment(),
            paymentAttemptReference: observation.paymentAttemptReference,
            operationReference: observation.causationReference,
          },
          providerIntentReference: observation.providerIntentReference,
        }));
      if (!known && ["Captured", "Failed"].includes(original.status)) {
        if (occurrences.size >= 1000) occurrences.delete(occurrences.keys().next().value);
        occurrences.set(
          occurrenceKey(observation.paymentAttemptReference, observation.providerIntentReference),
          { status: original.status, occurredAt: original.occurredAt },
        );
      }
      return (
        original.status === observation.status && original.occurredAt === observation.occurredAt
      );
    },
  };
  const terminal = createPostgresPaymentTerminalStore(
    transactions,
    terminalScope,
    occurrenceVerification,
  );
  const observations = createPostgresPaymentProviderObservationStore(transactions, scope, { now });
  const stripeRecorder = isStripeProvider(simulator)
    ? createStripeTerminalRecorder(resources, { provider: simulator, providerAccountReference })
    : null;
  // v15 batch-5: a payment whose round its payer stopped (dishes back in the cart) says so.
  const returned = (orderBatchReference) =>
    transactions.run((tx) => isDiningRoundReturnedToCart(tx, scope, orderBatchReference));
  // v15 b15: a payment whose round staff cancelled before it was paid says so.
  const cancelledBy = (paymentOperationReference) =>
    transactions.run((tx) => readCheckoutRoundCancellation(tx, scope, paymentOperationReference));
  // Batch 72 (DEC-UNPAID-ROUND-STAFF-PAYMENT): staff took this round's payment at the table.
  const paidAtTable = (orderReference, orderBatchReference) =>
    transactions.run((tx) =>
      readOrderBatchPaidAtStore(tx, scope, orderReference, orderBatchReference),
    );
  const resultOptions = {
    access: checkout.accessOptions,
    history,
    terminal,
    returned,
    cancelledBy,
    paidAtTable,
  };
  const reader = createCustomerSessionPaymentResult(resultOptions);
  const service = createPaymentTerminalService({
    source: createPostgresPaymentTerminalSource(
      transactions,
      terminalScope,
      occurrenceVerification,
    ),
    repository: terminal,
    clock: { now },
    references: { generate: reference },
    audit: {
      create: async ({ fact, correlationReference }) => ({
        auditId: reference(),
        brandId: scope.brandReference,
        storeId: scope.storeReference,
        actor: { type: "System" },
        actionCode: "PAYMENT_TERMINAL_RECORDED",
        targetType: "PaymentIntent",
        targetId: fact.paymentIntentReference,
        afterSummary: { outcome: fact.outcome },
        reasonCode: fact.outcome === "Failed" ? "PAYMENT_FAILED" : "PAYMENT_CAPTURED",
        correlationId: correlationReference,
        occurredAt: fact.recordedAt,
        sourceChannel: "PAYMENT_RECONCILIATION",
        dataClassification: "Restricted",
        retentionPolicyCode: "FINANCIAL_COMPLIANCE",
        retentionPolicyVersion: 1,
      }),
    },
  });
  async function recordSnapshot(
    record,
    retrieval,
    captured,
    expected,
    observationReference,
    causationReference,
  ) {
    const occurrence = await simulator.readTerminalOccurrence(retrieval);
    const occurredAt = parsePaymentInstant(occurrence.occurredAt);
    if (["Captured", "Failed"].includes(occurrence.status)) {
      if (occurrences.size >= 1000) occurrences.delete(occurrences.keys().next().value);
      occurrences.set(
        occurrenceKey(retrieval.context.paymentAttemptReference, retrieval.providerIntentReference),
        { status: occurrence.status, occurredAt: occurrence.occurredAt },
      );
    }
    if (
      occurrence.status !== expected ||
      occurredAt > parsePaymentInstant(captured.observedAt) ||
      occurredAt > parsePaymentInstant(now())
    )
      throw new Error("SIMULATION_TERMINAL_TIME_UNAVAILABLE");
    await observations.record({
      observationReference,
      paymentIntentReference: record.intent.paymentIntentReference,
      snapshot: captured,
    });
    return service.record({
      observationReference,
      causationReference,
      webhookReceiptReference: null,
      providerEventReference: null,
      providerAccountReference: terminalScope.providerAccountReference,
      providerIntentReference: captured.providerIntentReference,
      environment: pilotProviderEnvironment(),
      paymentIntentReference: record.intent.paymentIntentReference,
      paymentAttemptReference: record.attempt.paymentAttemptReference,
      ...scope,
      source: "ProviderRetrieval",
      status: expected,
      amount: expected === "Captured" ? captured.capturedAmount : null,
      failureReason: expected === "Failed" ? "Declined" : null,
      retryDisposition: expected === "Failed" ? "NewOperation" : null,
      occurredAt,
      evidenceDigest: captured.evidenceDigest,
    });
  }
  return {
    resultOptions,
    /** v15 batch-5: the guest's own payment result says its payer stopped this round. */
    async stoppedByGuest(input) {
      return (
        (
          await reader.read({
            sessionCredential: input.sessionCredential,
            csrfCredential: input.csrfCredential,
            checkoutSessionReference: input.checkoutSessionReference,
          })
        ).failure === "StoppedByGuest"
      );
    },
    /**
     * v15 b15: the round this payment was for was cancelled before it was paid (staff, or the
     * System when its time ran out), and the payment with it: nothing was or can be charged.
     */
    async roundCancelled(input) {
      const result = await reader.read({
        sessionCredential: input.sessionCredential,
        csrfCredential: input.csrfCredential,
        checkoutSessionReference: input.checkoutSessionReference,
      });
      return (
        result.status === "Failed" &&
        (result.failure === "CancelledByStaff" || result.failure === "NotCompleted")
      );
    },
    async reconcile(input) {
      const before = await reader.read(input);
      if (
        before.status === "Succeeded" ||
        before.status === "Failed" ||
        before.paymentIntentReference === null
      )
        return before;
      const session = await createCustomerCheckoutSessionRead(checkout.accessOptions).read(input);
      const raw = await history.resolveOperation(session.paymentOperationReference);
      if (!raw) throw new Error("SIMULATION_RECOVERY_UNAVAILABLE");
      const record = parsePaymentIntentCreationRecord(raw);
      if (record.intent.paymentIntentReference !== before.paymentIntentReference)
        throw new Error("SIMULATION_RECOVERY_CONFLICT");
      const snapshot = record.providerOutcome;
      if (snapshot?.kind !== "Snapshot") return reader.read(input);
      // DEC-STRIPE-PILOT-WIRING: the guest's "check payment" reads Stripe's current state and
      // records the outcome exactly as a webhook would (same recorder, idempotent).
      if (stripeRecorder !== null) {
        const current = await reader.read(input);
        if (current.paymentIntentReference !== before.paymentIntentReference)
          throw new Error("SIMULATION_RECOVERY_CONFLICT");
        if (current.status === "Succeeded" || current.status === "Failed") return current;
        await stripeRecorder.record({
          paymentOperationReference: session.paymentOperationReference,
          providerIntentReference: snapshot.providerIntentReference,
        });
        return reader.read(input);
      }
      const causationReference = reference(),
        observationReference = reference();
      const retrieval = {
        operation: "RetrieveIntent",
        purpose: "RetrievePaymentIntent",
        context: { ...snapshot.context, operationReference: causationReference },
        providerIntentReference: snapshot.providerIntentReference,
      };
      // Revalidate customer ownership before contacting the read-only Provider operation.
      const current = await reader.read(input);
      if (current.paymentIntentReference !== before.paymentIntentReference)
        throw new Error("SIMULATION_RECOVERY_CONFLICT");
      if (current.status === "Succeeded" || current.status === "Failed") return current;
      const captured = await simulator.adapter.retrieveIntent(retrieval);
      if (!["Captured", "Failed"].includes(captured.status)) return reader.read(input);
      await reader.read(input);
      await recordSnapshot(
        record,
        retrieval,
        captured,
        captured.status,
        observationReference,
        causationReference,
      );
      return reader.read(input);
    },
    /**
     * WP-2423 Q20: `retry` confirms another card after a decline: the Payment owner first opens
     * the next attempt on the same intent (or returns the one already open), then the simulated
     * Provider declines or approves that attempt. Returns the attempt's creation result.
     */
    async confirm(input, confirmation, { retry = false, resume = false } = {}) {
      // The simulated card confirmation exists only with the TEST-ONLY simulator.
      if (simulator.simulation !== true) throw new Error("SIMULATION_ONLY");
      if (!["SIMULATE_CAPTURE", "SIMULATE_FAILURE"].includes(confirmation))
        throw new Error("SIMULATION_CONFIRMATION_REQUIRED");
      const expected = confirmation === "SIMULATE_CAPTURE" ? "Captured" : "Failed";
      const prepared = await intents.resolveRequest(input);
      const created = retry
          ? await prepared.service.retry(input)
          : resume
            ? await prepared.service.resume(input)
            : await prepared.service.create(input),
        record = created.record;
      const prior = await terminal.read(record.intent.paymentIntentReference);
      if (prior !== null) {
        if (prior.outcome !== (expected === "Captured" ? "Succeeded" : "Failed"))
          throw new Error("SIMULATION_OUTCOME_CONFLICT");
        return { status: "AlreadyCommitted", fact: prior, created };
      }
      const snapshot = record.providerOutcome;
      if (snapshot?.kind !== "Snapshot") throw new Error("SIMULATION_INTENT_UNAVAILABLE");
      const causationReference = reference(),
        observationReference = reference();
      const retrieval = {
        operation: "RetrieveIntent",
        purpose: "RetrievePaymentIntent",
        context: { ...snapshot.context, operationReference: causationReference },
        providerIntentReference: snapshot.providerIntentReference,
      };
      let captured = await simulator.adapter.retrieveIntent(retrieval);
      if (["Captured", "Failed"].includes(captured.status) && captured.status !== expected)
        throw new Error("SIMULATION_OUTCOME_CONFLICT");
      if (captured.status !== expected) {
        await transactions.run(async (tx) => {
          const at = parsePaymentInstant(now()),
            decision = await prepared.admission.admit(tx, record, at);
          const end = parsePaymentInstant(now()),
            deadline =
              decision === true
                ? record.intent.preparation.capacityExpiresAt
                : decision === false
                  ? null
                  : decision.validUntil;
          if (
            !decision ||
            deadline === null ||
            end < at ||
            end >= deadline ||
            end >= record.intent.preparation.capacityExpiresAt
          )
            throw new Error("SIMULATION_CONFIRMATION_NOT_READY");
        });
        captured =
          expected === "Captured"
            ? await simulator.simulateCapture(retrieval, confirmation)
            : await simulator.simulateFailure(retrieval, confirmation);
      }
      if (captured.status !== expected) throw new Error("SIMULATION_OUTCOME_CONFLICT");
      const fact = await recordSnapshot(
        record,
        retrieval,
        captured,
        expected,
        observationReference,
        causationReference,
      );
      const result = await reader.read({
        sessionCredential: input.sessionCredential,
        csrfCredential: input.csrfCredential,
        checkoutSessionReference: input.checkoutSessionReference,
      });
      if (result.status !== (expected === "Captured" ? "Succeeded" : "Failed"))
        throw new Error("SIMULATION_RESULT_UNAVAILABLE");
      return { ...fact, created };
    },
  };
}
