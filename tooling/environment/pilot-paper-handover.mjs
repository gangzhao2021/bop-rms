import { appendAuditRecordInTransaction } from "../../packages/bop/audit/src/index.ts";
import { pickupHandoffAuditDetails } from "../../packages/rms/fulfillment/src/index.ts";
import {
  createPaperHandoverFollowThrough,
  createPaperPickupHandOver,
  createPaperRoundServe,
} from "../../apps/api/dist/paper-handover-follow-through.js";
import {
  createOutboxWorkload,
  supervisedCycleFailures,
} from "../../apps/worker/dist/outbox-workload.js";
import { createKitchenSource, issuedSourceRefused } from "./pilot-kitchen-command.mjs";
import { isPilotRuntime } from "./pilot-environment.mjs";
import { reportUnexpected } from "./pilot-unexpected.mjs";

/**
 * WP-2423 batch 70 review (DEC-PAPER-SLIP-AMOUNT, runbook gap G5): the System finishes paper orders
 * staff entered after an outage and said were already made and handed over (or served) then:
 * Kitchen finishes the round's dishes, then Fulfillment hands a counter order over (once ready) or
 * Dining serves the table round's dishes, each in the name of the staff member who said so.
 * `loadWorkstation` gives the Store's pickup workstation (the merchant runtime's), where the
 * handover is recorded.
 */
export function createPilotPaperHandover(
  resources,
  { createProof, loadWorkstation },
  {
    createPaperHandoverFollowThrough: compose = createPaperHandoverFollowThrough,
    createPaperPickupHandOver: handOver = createPaperPickupHandOver,
    createPaperRoundServe: serve = createPaperRoundServe,
  } = {},
) {
  const scope = {
    ...resources.scope,
    tenantReference: resources.publicProfile.binding.tenantReference,
  };
  const owners = {
    brandReference: resources.scope.brandReference,
    storeReference: resources.scope.storeReference,
  };
  const allowed = async () =>
    isPilotRuntime() && resources.now() < resources.publicProfile.binding.validUntil;
  const { lifecycle, ticketSourceHolds } = createKitchenSource(resources);
  const proof = createProof(resources, null);
  const sha256 = proof.storeOptions.sha256;
  let workstation = null;
  const installContext = async (_tx, input) => {
    if (
      !(await allowed()) ||
      input.brandReference !== owners.brandReference ||
      input.storeReference !== owners.storeReference
    )
      throw new Error("INTERNAL_PAPER_HANDOVER_SCOPE_DENIED");
  };
  const pickup = (station) =>
    handOver({
      scope: owners,
      now: resources.now,
      nextReference: resources.credentials.reference,
      authorize: allowed,
      workstation: station,
      installContext,
      store: {
        sha256,
        validateCurrentSource: proof.storeOptions.validateCurrentSource,
        deriveCompletionReference: (kind, identity) => {
          const d = sha256(kind + ":" + identity).slice(7);
          return (
            "0190fa39-" +
            d.slice(0, 4) +
            "-7" +
            d.slice(4, 7) +
            "-8" +
            d.slice(7, 10) +
            "-" +
            d.slice(10, 22)
          );
        },
        appendAudit: async (transaction, audit) =>
          appendAuditRecordInTransaction(transaction, {
            auditId: audit.auditReference,
            brandId: owners.brandReference,
            storeId: owners.storeReference,
            actor: { type: "User", reference: audit.actorReference },
            actionCode: audit.actionCode,
            targetType: "Fulfillment",
            targetId: audit.fulfillmentReference,
            ...pickupHandoffAuditDetails(audit),
            correlationId: audit.correlationReference,
            occurredAt: audit.occurredAt,
            sourceChannel: "SYSTEM",
            dataClassification: "Confidential",
            retentionPolicyCode: "FULFILLMENT_BUSINESS_RECORD",
            retentionPolicyVersion: 1,
          }),
      },
    });
  const follow = compose({
    scope,
    transactions: resources.transactions,
    now: resources.now,
    authorize: allowed,
    kitchen: {
      ...lifecycle,
      validateTicketSource: async (transaction, ticketReference) => {
        try {
          return (await ticketSourceHolds(transaction, ticketReference)) !== null;
        } catch (error) {
          if (issuedSourceRefused(error)) return false;
          throw error;
        }
      },
    },
    handOver: async (transaction, handover) => {
      workstation ??= await loadWorkstation();
      return pickup(workstation)(transaction, handover);
    },
    serve: serve({
      scope,
      now: resources.now,
      reference: resources.credentials.reference,
      authorize: allowed,
      audit: {
        reasonCode: "DINING_ITEM_SERVED",
        retentionPolicyCode: "AUDIT_DEFAULT",
        retentionPolicyVersion: 1,
      },
    }),
  });
  return follow;
}

/**
 * Every 15 seconds, every paper order marked handed over in the last day and not yet finished is
 * followed as far as its owners allow now (read 50 marks a page, one transaction per step). A failure is logged and the next order is
 * followed; the cycle then fails with the first, so the workload's health says paper orders are
 * not being finished. Staff can always finish one by hand (Kitchen, Pickup, Tables) as before.
 */
export function createInternalPaperHandoverWorkload(resources, onSnapshot, dependencies) {
  const follow = createPilotPaperHandover(resources, dependencies);
  return createOutboxWorkload({
    dispatcher: {
      runOnce: () =>
        follow.runOnce({
          limit: 50,
          onFailure: (error) => reportUnexpected("PAPER_HANDOVER_FOLLOW_FAILED", error),
        }),
      stop: async () => "drained",
    },
    pollIntervalMs: 15000,
    drainDeadlineMs: 25000,
    supervision: supervisedCycleFailures,
    ...(onSnapshot ? { onSnapshot } : {}),
  });
}
