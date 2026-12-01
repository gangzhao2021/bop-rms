import { createHash } from "node:crypto";
import type { ConsumerTransaction } from "@bop/eventing";
import {
  chunkKitchenWorkStepLines,
  listKitchenBatchUnfinishedWork,
  runKitchenWorkStepChunk,
  type KitchenWorkStepPorts,
} from "@rms/kitchen";
import {
  completePickupHandoffPermission,
  createPostgresPickupHandoffStore,
  PickupHandoffError,
} from "@rms/fulfillment";
import {
  acquireOrderDispositionFence,
  createPostgresMerchantOrderIndex,
  listPaperOrderHandovers,
  type PaperOrderHandover,
} from "@rms/ordering";
import { comboChoiceProducts } from "./merchant-combo-parts.js";
import { createDiningOrderDeliveryProgress } from "./dining-order-delivery-progress.js";
import { parseServeCommand, serveDiningOrderItem } from "./merchant-dining-serve-command.js";
import { createMerchantDiningTableContext } from "./merchant-dining-table-context.js";
import { catchUpPickupWithdrawals } from "./order-refund-withdrawal-records.js";

/**
 * WP-2423 batch 70 review (DEC-PAPER-SLIP-AMOUNT, runbook gap G5): a paper order entered after an
 * outage that staff said was already made and handed over (or served) during the outage is
 * finished by each owner from Ordering's fact, as the staff member who said so, so it never waits
 * on the kitchen board, at Pickup or on its table:
 *
 * - Kitchen: every unfinished dish of the round is finished (the board's one-tap Finish, recorded
 *   in that staff member's name). Its ready facts then reach Pickup and the table as any finished
 *   dish does, and its ingredients are recorded as used.
 * - Fulfillment (a counter order) and Dining (a table round): once ready, handed over or served by
 *   the steps the composition supplies (each owner's own record, same staff member).
 *
 * Each step runs in its own transaction and follows current state, so a cycle that fails part way
 * is resumed by the next one and nothing is recorded twice. Only marks recorded in the last day are
 * followed; staff finish anything older by hand, as before.
 */
export const paperHandoverFollowWindowMs = 24 * 60 * 60_000;

export type PaperHandoverStepOutcome = "Done" | "Waiting" | "Refused";

export interface PaperHandoverFollowThroughOptions {
  readonly scope: {
    readonly tenantReference: string;
    readonly brandReference: string;
    readonly storeReference: string;
  };
  readonly transactions: {
    run<T>(work: (transaction: ConsumerTransaction) => Promise<T>): Promise<T>;
  };
  now(): string;
  /** Whether this System run may act at all (the pilot binding is still valid). */
  authorize(): Promise<boolean>;
  /** The Kitchen lifecycle ports of the board's one-tap step (no actor: the mark names it). */
  readonly kitchen: Pick<
    KitchenWorkStepPorts,
    "admission" | "expo" | "references" | "digests" | "tenantContext" | "idempotency"
  > & {
    validateTicketSource(
      transaction: ConsumerTransaction,
      ticketReference: string,
    ): Promise<boolean>;
  };
  /** Hands a ready counter order over (Fulfillment's record), as the mark's staff member. */
  handOver?(
    transaction: ConsumerTransaction,
    handover: PaperOrderHandover,
  ): Promise<PaperHandoverStepOutcome>;
  /**
   * Serves one of a table round's ready dishes (Dining's record), as the mark's staff member;
   * "Progress" when it served one and more may follow.
   */
  serve?(
    transaction: ConsumerTransaction,
    handover: PaperOrderHandover,
  ): Promise<PaperHandoverStepOutcome | "Progress">;
}

/** A UUIDv7-shaped reference derived from (purpose, identity): the same input, the same reference. */
export function derivePaperHandoverReference(purpose: string, identity: string): string {
  const digest = createHash("sha256")
    .update("PaperHandover:" + purpose + ":" + identity)
    .digest("hex");
  const variant = ((Number.parseInt(digest.charAt(15), 16) & 0x3) | 0x8).toString(16);
  return [
    "0190fa3a",
    digest.slice(0, 4),
    "7" + digest.slice(4, 7),
    variant + digest.slice(7, 10),
    digest.slice(10, 22),
  ].join("-");
}

export function createPaperHandoverFollowThrough(options: PaperHandoverFollowThroughOptions) {
  const owners = {
    brandReference: options.scope.brandReference,
    storeReference: options.scope.storeReference,
  };
  /** Finishes the round's kitchen work, one ticket chunk per transaction. */
  async function finishKitchen(handover: PaperOrderHandover): Promise<PaperHandoverStepOutcome> {
    for (let attempt = 0; attempt < 30; attempt++) {
      const outcome = await options.transactions.run(async (transaction) => {
        if ((await options.authorize()) !== true) return "Refused" as const;
        const work = await listKitchenBatchUnfinishedWork(
          transaction,
          owners,
          handover.orderBatchReference,
        );
        if (work.length === 0) return "Done" as const;
        if (work.some((item) => item.orderReference !== handover.orderReference))
          return "Refused" as const;
        const ticket = work[0]?.ticketReference ?? "";
        const lines = work
          .filter((item) => item.ticketReference === ticket)
          .map((item) =>
            Object.freeze({
              idempotencyKey: derivePaperHandoverReference(
                "KitchenFinish",
                handover.orderBatchReference + ":" + item.workItemReference,
              ),
              ticketReference: item.ticketReference,
              workItemReference: item.workItemReference,
              orderItemReference: item.orderItemReference,
              optionReferences: null,
            }),
          );
        const chunk = chunkKitchenWorkStepLines(lines)[0] ?? [];
        const result = await runKitchenWorkStepChunk(
          {
            ...options.kitchen,
            ...owners,
            actorReference: handover.actorReference,
            now: options.now,
            guard: async () => (await options.authorize()) === true,
            validateTicketSource: options.kitchen.validateTicketSource,
            comboChoices: (candidate, optionReferences) =>
              comboChoiceProducts(candidate as never, owners, optionReferences),
          },
          {
            transaction,
            step: "Finish",
            correlationReference: derivePaperHandoverReference(
              "KitchenFinishTap",
              handover.orderBatchReference,
            ),
            tapTickets: [...new Set(work.map((item) => item.ticketReference))],
            lines: chunk,
          },
        );
        // A dish the kitchen refuses (cancelled, the order changed, held for an allergen check) is
        // left for staff: nothing more is tried for this round in this cycle.
        return result.lines.every((line) => line.outcome === "Refused")
          ? ("Refused" as const)
          : ("Waiting" as const);
      });
      if (outcome !== "Waiting") return outcome;
    }
    return "Waiting";
  }
  /**
   * Rounds whose follow-through finished (Done), by round, with when their mark was recorded: they
   * are not followed again while their mark is in the window, so finished marks never cost a cycle
   * its work. Held by this process; after a restart one cycle finds them Done again.
   */
  const finished = new Map<string, string>();
  async function follow(handover: PaperOrderHandover): Promise<PaperHandoverStepOutcome> {
    const kitchen = await finishKitchen(handover);
    if (kitchen !== "Done") return kitchen;
    const last = handover.orderType === "Pickup" ? options.handOver : options.serve;
    let outcome: PaperHandoverStepOutcome | "Progress" = "Waiting";
    // One dish (or one handover) per transaction, until nothing is left to do now.
    for (let step = 0; step < 50; step++) {
      outcome =
        last === undefined
          ? "Waiting"
          : await options.transactions.run((transaction) => last(transaction, handover));
      if (outcome !== "Progress") break;
    }
    return outcome === "Progress" ? "Waiting" : outcome;
  }
  return Object.freeze({
    finishKitchen,
    /**
     * One cycle: every mark of the last day, oldest first, read a page (`limit`) at a time, each
     * not yet finished followed as far as its owners' facts allow now. A busy outage's marks past
     * the first page are followed in the same cycle (WP-2423 batch 70 final check: they waited for
     * the older ones to age out). A failure is reported and the next mark is followed; the cycle
     * then fails with the first, so the workload's health says marks are not being followed.
     */
    async runOnce(input: { readonly limit: number; onFailure?(error: unknown): void }) {
      if ((await options.authorize()) !== true) return Object.freeze({ followed: 0, done: 0 });
      const since = new Date(Date.parse(options.now()) - paperHandoverFollowWindowMs).toISOString();
      for (const [round, recordedAt] of finished) if (recordedAt < since) finished.delete(round);
      let first: unknown = null;
      let followed = 0;
      let done = 0;
      let after: { recordedAt: string; orderBatchReference: string } | undefined;
      for (;;) {
        const page: readonly PaperOrderHandover[] = await options.transactions.run((transaction) =>
          listPaperOrderHandovers(transaction, owners, {
            recordedSince: since,
            limit: input.limit,
            ...(after === undefined ? {} : { after }),
          }),
        );
        for (const handover of page) {
          if (finished.has(handover.orderBatchReference)) continue;
          followed++;
          try {
            if ((await follow(handover)) === "Done") {
              done++;
              finished.set(handover.orderBatchReference, handover.recordedAt);
            }
          } catch (error) {
            input.onFailure?.(error);
            first ??= error;
          }
        }
        const last = page.at(-1);
        if (page.length < input.limit || last === undefined) break;
        after = { recordedAt: last.recordedAt, orderBatchReference: last.orderBatchReference };
      }
      if (first !== null) throw first;
      return Object.freeze({ followed, done });
    },
  });
}

type HandoffStoreOptions = Parameters<typeof createPostgresPickupHandoffStore>[0];

/**
 * Fulfillment's last step for a counter order handed over during the outage: once every dish is
 * ready, the pickup is handed over in the name of the staff member who entered it, recorded as
 * HandedOverOnPaper (never a name or number check that was not made), at the Store's pickup
 * workstation. Not ready yet: waits for the next cycle. Closed as not collected, or with a pickup
 * code: left to staff.
 */
export function createPaperPickupHandOver(options: {
  readonly scope: { readonly brandReference: string; readonly storeReference: string };
  now(): string;
  nextReference(): string;
  authorize(): Promise<boolean>;
  readonly workstation: {
    readonly deviceReference: string;
    readonly pickupLocationReference: string;
  };
  readonly store: Pick<
    HandoffStoreOptions,
    "deriveCompletionReference" | "sha256" | "validateCurrentSource" | "appendAudit"
  >;
  installContext(
    transaction: ConsumerTransaction,
    scope: { brandReference: string; storeReference: string },
  ): Promise<void>;
}) {
  return async (
    transaction: ConsumerTransaction,
    handover: PaperOrderHandover,
  ): Promise<PaperHandoverStepOutcome> => {
    if (handover.orderType !== "Pickup" || (await options.authorize()) !== true) return "Refused";
    const owners = {
      brandReference: options.scope.brandReference,
      storeReference: options.scope.storeReference,
    };
    const orderReference = handover.orderReference;
    await options.installContext(transaction, owners);
    await acquireOrderDispositionFence(transaction, { ...owners, orderReference });
    await catchUpPickupWithdrawals(transaction, {
      scope: owners,
      orderReference,
      now: options.now,
      nextReference: options.nextReference,
    });
    const store = createPostgresPickupHandoffStore({
      ...options.store,
      ...owners,
      actorReference: handover.actorReference,
      now: options.now,
      authorize: async (_tx, access) =>
        access.actorReference === handover.actorReference &&
        access.orderReference === orderReference &&
        access.permission === completePickupHandoffPermission &&
        (await options.authorize()) === true,
      admit: async (_tx, command) =>
        command.deviceReference === options.workstation.deviceReference &&
        command.pickupLocationReference === options.workstation.pickupLocationReference,
    });
    let current: Awaited<ReturnType<typeof store.lockByOrder>>;
    try {
      current = await store.lockByOrder({ transaction, orderReference });
    } catch (error) {
      // No pickup yet, or not ready: Fulfillment has not caught up with the kitchen.
      if (error instanceof PickupHandoffError && error.code !== "PICKUP_HANDOFF_PERMISSION_DENIED")
        return "Waiting";
      throw error;
    }
    if (current.notCollected) return "Refused";
    if (current.source.canonicalPhase === "Completed") return "Done";
    // A pickup code was issued: someone else's order to check, not a paper one.
    if (current.capability !== null) return "Refused";
    const items = current.source.items;
    if (items.some((item) => item.readyQuantity < item.orderedQuantity)) return "Waiting";
    const quantities = items
      .map((item) => ({
        fulfillmentItemReference: item.fulfillmentItemReference,
        quantity: item.readyQuantity - item.handedOverQuantity,
      }))
      .filter((line) => line.quantity > 0);
    if (quantities.length === 0) return "Done";
    const idempotencyReference = derivePaperHandoverReference(
      "PickupHandOver",
      handover.orderBatchReference,
    );
    const correlationReference = derivePaperHandoverReference(
      "PickupHandOverCorrelation",
      handover.orderBatchReference,
    );
    const prior = await store.resolveByIdempotency({
      transaction,
      orderReference,
      idempotencyReference,
    });
    const verifiedAt = new Date(Date.parse(options.now())).toISOString();
    const recorded = current.inPerson.find(
      (value) => value.verificationReference === prior?.record.verificationReference,
    );
    const verification = recorded ?? {
      verificationReference: derivePaperHandoverReference(
        "PickupHandOverVerification",
        handover.orderBatchReference,
      ),
      correlationReference,
      fulfillmentReference: current.source.fulfillmentReference,
      ...owners,
      verificationMethod: "InPerson" as const,
      identityCheck: "HandedOverOnPaper" as const,
      reason: "ProofNotIssued" as const,
      verifiedByActorReference: handover.actorReference,
      verifiedAt:
        verifiedAt < String(current.source.lockedAt) ? verifiedAt : current.source.lockedAt,
    };
    const result = await store.complete({
      transaction,
      orderReference,
      command: {
        fulfillmentReference: current.source.fulfillmentReference,
        ...owners,
        expectedAggregateVersion: current.source.aggregateVersion,
        purpose: "CompletePickupHandoff",
        actorReference: handover.actorReference,
        actorPermissions: [completePickupHandoffPermission],
        verification,
        recipientType: "Customer",
        recipientDisplayMask: "Customer",
        pickupLocationReference: options.workstation.pickupLocationReference,
        deviceReference: options.workstation.deviceReference,
        quantities,
        idempotencyReference,
        correlationReference,
        handoffReference: prior?.record.handoffReference ?? options.nextReference(),
        operationReference: prior?.operation.operationReference ?? options.nextReference(),
        auditReference: prior?.audit.auditReference ?? options.nextReference(),
        handedOverAt: prior?.record.handedOverAt ?? verification.verifiedAt,
      },
    });
    return result.effect.nextPhase === "Completed" ? "Done" : "Waiting";
  };
}

/**
 * Dining's last step for a table round served during the outage: each of its ready dishes still to
 * serve is served in the name of the staff member who entered it (Dining's ordinary serve record,
 * one dish per call: serving moves the Order's version). "Waiting" while dishes remain.
 */
export function createPaperRoundServe(options: {
  readonly scope: {
    readonly tenantReference: string;
    readonly brandReference: string;
    readonly storeReference: string;
  };
  now(): string;
  reference(): string;
  authorize(): Promise<boolean>;
  readonly audit: Parameters<typeof serveDiningOrderItem>[1]["audit"];
}) {
  return async (
    transaction: ConsumerTransaction,
    handover: PaperOrderHandover,
  ): Promise<PaperHandoverStepOutcome | "Progress"> => {
    if (handover.orderType !== "DineIn" || (await options.authorize()) !== true) return "Refused";
    const guard = async () => (await options.authorize()) === true;
    const scope = options.scope;
    const selected = await createPostgresMerchantOrderIndex({
      ...scope,
      authorize: guard,
    }).find({ transaction, orderReference: handover.orderReference });
    if (!selected || selected.orderType !== "DineIn" || selected.diningSessionReference === null)
      return "Refused";
    const observedAt = new Date(Date.parse(options.now())).toISOString();
    const current = await createDiningOrderDeliveryProgress({
      brandReference: scope.brandReference,
      storeReference: scope.storeReference,
      diningScope: scope,
      authorize: guard,
      authorizeKitchen: guard,
      authorizeDining: guard,
    }).load({
      transaction,
      ...scope,
      orderReference: handover.orderReference,
      diningSessionReference: selected.diningSessionReference,
      guestSessionReference: selected.guestSessionReference,
      observedAt,
    });
    if (!current) return "Waiting";
    const round = current.items.filter(
      (item) =>
        String(item.orderBatchReference) === handover.orderBatchReference &&
        item.phase !== "Cancelled",
    );
    const next = round.find((item) => item.phase === "Ready" && item.remainingQuantity > 0);
    if (next === undefined)
      return round.every((item) => item.remainingQuantity === 0) ? "Done" : "Waiting";
    const table = await createMerchantDiningTableContext({
      scope,
      authorize: guard,
      allowClosingSession: true,
    }).load(transaction, selected.diningSessionReference, observedAt);
    await serveDiningOrderItem(transaction, {
      scope,
      actorReference: handover.actorReference,
      guard,
      now: options.now,
      reference: options.reference,
      audit: options.audit,
      command: parseServeCommand({
        operationReference: derivePaperHandoverReference(
          "DiningServe",
          handover.orderBatchReference + ":" + String(next.orderItemReference),
        ),
        orderReference: handover.orderReference,
        orderItemReference: String(next.orderItemReference),
        quantity: next.remainingQuantity,
        expectedOrderVersion: current.orderVersion,
        expectedItemServiceVersion: next.itemServiceVersion,
        expectedSessionVersion: table.sessionVersion,
        expectedTableAssignmentVersion: table.tableAssignmentVersion,
      }),
    });
    return "Progress";
  };
}
