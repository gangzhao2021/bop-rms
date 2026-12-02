export { moduleManifest } from "./module.manifest.js";
export {
  buildKdsContinuityState,
  createKdsOperatorHandover,
  createKdsRecoveryReconciliation,
  kdsContinuityErrorCodes,
  kdsContinuityPermission,
  kdsManualRunbookCode,
  KdsContinuityError,
  parseKdsOperatorSessionEvidence,
  parseKdsProjectionEvidence,
  type KdsContinuityErrorCode,
  type KdsContinuityState,
  type KdsOperatorHandoverRecord,
  type KdsOperatorSessionEvidence,
  type KdsProjectionEvidence,
  type KdsRecoveryReconciliationRecord,
} from "./contracts/kds-continuity.js";
export {
  buildKitchenAllergenKdsCue,
  createKitchenAllergenAcknowledgement,
  createKitchenAllergenIncidentLink,
  createKitchenAllergenReviewDigestBinding,
  createKitchenAllergenStartAdmission,
  kitchenAllergenSafetyClassification,
  kitchenAllergenSafetyErrorCodes,
  kitchenAllergenSafetyPermission,
  kitchenAllergenSafetyRetentionMonths,
  KitchenAllergenSafetyError,
  parseKitchenAllergenAcknowledgement,
  parseKitchenAllergenIncidentLink,
  parseKitchenAllergenReview,
  type KitchenAllergenAcknowledgement,
  type KitchenAllergenDigestPort,
  type KitchenAllergenIncidentLink,
  type KitchenAllergenKdsCue,
  type KitchenAllergenReview,
  type KitchenAllergenSafetyErrorCode,
} from "./contracts/kitchen-allergen-safety.js";
export {
  confirmedOrderConsumerName,
  confirmedOrderConsumerVersion,
  confirmedOrderIntakeErrorCodes,
  ConfirmedOrderIntakeError,
  type ConfirmedOrderIntakeErrorCode,
  type ConfirmedOrderIntakeReceipt,
  type ConfirmedOrderIntakeResult,
  type KitchenDigest,
  type KitchenInstant,
  type KitchenReference,
} from "./contracts/confirmed-order-intake.js";
export {
  createConfirmedOrderIntakeReceipt,
  createConfirmedOrderSemanticEventBinding,
  parseConfirmedOrderIntakeReceipt,
  parseConfirmedOrderSourceEvent,
  parseKitchenDigest,
  parseKitchenInstant,
  parseKitchenReference,
} from "./application/confirmed-order-intake.js";
export { createConfirmedOrderConsumerService } from "./application/confirmed-order-consumer-service.js";
export type {
  ConfirmedOrderConsumerPorts,
  ConfirmedOrderIntakeCommit,
  ConfirmedOrderIntakeResolution,
} from "./application/ports/confirmed-order-consumer-ports.js";
export {
  kitchenTicketAuditRetentionPolicyCode,
  kitchenTicketAuditRetentionPolicyVersion,
  kitchenTicketCreationErrorCodes,
  KitchenTicketCreationError,
  type KitchenLocalizedNamesSnapshot,
  type KitchenPlanningSource,
  type KitchenPlanningSourceItem,
  type KitchenPlanningSourceOption,
  type KitchenPreparationSnapshot,
  type KitchenSelectedOptionSnapshot,
  type KitchenStationRoutingSnapshot,
  type KitchenTicket,
  type KitchenTicketCreationAction,
  type KitchenTicketCreationErrorCode,
  type KitchenTicketCreationResult,
  type KitchenTicketStatus,
  type KitchenWorkItem,
  type KitchenWorkItemStatus,
  type KitchenWorkPlan,
  type KitchenWorkPlanItem,
} from "./contracts/kitchen-ticket.js";
export {
  kitchenWorkCreatedEventConsumer,
  kitchenWorkCreatedEventType,
  KitchenWorkCreatedEventError,
  type KitchenWorkCreatedEnvelope,
  type KitchenWorkCreatedPayload,
} from "./contracts/kitchen-work-created-event.js";
export {
  createKitchenWorkPlanDigestBinding,
  parseKitchenCustomerNote,
  parseKitchenPlanningSource,
  parseKitchenPreparationRequest,
  parseKitchenTicket,
  parseKitchenTicketCreationAction,
  parseKitchenTicketCreationResult,
  parseKitchenTicketDigest,
  parseKitchenTicketInstant,
  parseKitchenTicketReference,
  parseKitchenWorkPlan,
  receiptFromKitchenTicket,
} from "./domain/kitchen-ticket.js";
export {
  createKitchenExecutionSnapshotDigestBinding,
  createKitchenTicketCreationService,
} from "./application/kitchen-ticket-creation.js";
export {
  createKitchenWorkCreatedEnvelope,
  parseKitchenWorkCreatedEnvelope,
} from "./application/kitchen-work-created-event.js";
export { createKitchenTicketIntakeAdapter } from "./application/kitchen-ticket-intake-adapter.js";
export { createKitchenNotPreparedIntakeAdapter } from "./application/kitchen-not-prepared-intake.js";
export type {
  KitchenStableReferencePurpose,
  KitchenTicketCommitResult,
  KitchenTicketCreationEffect,
  KitchenTicketCreationPorts,
  KitchenTicketIdentityResolution,
  KitchenTicketSemanticIdentity,
} from "./application/ports/kitchen-ticket-ports.js";
export {
  type KitchenConfigurationStatus,
  type KitchenPreparationEvidenceItem,
  type KitchenPreparationEvidenceOption,
  type KitchenPreparationEvidenceSet,
  type KitchenStationRoutingCandidate,
  type KitchenStationRoutingCandidateSetEvidence,
  type KitchenStationRoutingSelector,
  createKitchenPreparationEvidenceSetDigestBinding,
  createKitchenRoutingRuleDigestBinding,
  createKitchenStationRoutingCandidateSetDigestBinding,
  parseKitchenPreparationEvidenceSet,
  parseKitchenStationRoutingCandidateSetEvidence,
} from "./contracts/station-routing.js";
export {
  createKitchenWorkPlanReferenceBinding,
  createKitchenWorkPlanService,
} from "./application/kitchen-work-plan.js";
export type {
  KitchenWorkPlanPorts,
  ResolveKitchenStationRoutingEvidenceInput,
  ResolveRecipePreparationEvidenceInput,
} from "./application/ports/kitchen-work-plan-ports.js";
export {
  buildKitchenQueueGeneration,
  buildKitchenQueueGetResult,
  buildKitchenQueueListResult,
  buildKitchenQueueRows,
  computeKitchenQueueFilterSortDigest,
  computeKitchenQueueRebuildRequestDigest,
  computeKitchenQueueSnapshotDigest,
  computeKitchenQueueSourceEventBindingDigest,
  computeKitchenQueueSourceEventSemanticDigest,
  createKitchenQueueItemView,
  kitchenQueueConsumerName,
  kitchenQueueConsumerVersion,
  kitchenQueuePermission,
  kitchenQueueProjectionErrorCodes,
  kitchenQueueProjectionName,
  kitchenQueueProjectionVersion,
  KitchenQueueProjectionError,
  parseKitchenQueueCursor,
  parseKitchenQueueFilters,
  parseKitchenQueueGeneration,
  parseKitchenQueueGetQuery,
  parseKitchenQueueListQuery,
  parseKitchenQueueRebuildRequest,
  parseKitchenQueueRow,
  parseKitchenQueueRows,
  parseKitchenQueueSourceEvent,
  parseKitchenQueueSourceFeed,
  parseKitchenQueueSourceTicket,
  reconcileKitchenQueueProjectionBundle,
  type KitchenQueueCursor,
  type KitchenQueueDigestPort,
  type KitchenQueueFilters,
  type KitchenQueueFreshnessStatus,
  type KitchenQueueFutureCapabilities,
  type KitchenQueueGeneration,
  type KitchenQueueGenerationStatus,
  type KitchenQueueGetQuery,
  type KitchenQueueGetResult,
  type KitchenQueueItemView,
  type KitchenQueueListQuery,
  type KitchenQueueListResult,
  type KitchenQueueLocalizedNames,
  type KitchenQueueProjectionBundle,
  type KitchenQueueProjectionErrorCode,
  type KitchenQueueRebuildRequest,
  type KitchenQueueResultMetadata,
  type KitchenQueueRow,
  type KitchenQueueSelectedOption,
  type KitchenQueueSourceEvent,
  type KitchenQueueSourceEventPayload,
  type KitchenQueueSourceFeed,
  type KitchenQueueSourceItem,
  type KitchenQueueSourceTicket,
  type KitchenQueueWorkItemStatus,
} from "./contracts/kitchen-queue-projection.js";
export { createKitchenQueueProjectionService } from "./application/kitchen-queue-projection-service.js";
export type {
  KitchenQueueCheckpointComparison,
  KitchenQueueGetRead,
  KitchenQueueLifecycleCheckpointComparison,
  KitchenQueueListRead,
  KitchenQueueProjectionCommit,
  KitchenQueueProjectionPorts,
  KitchenQueueQueryInput,
  KitchenQueueStoredProjection,
  KitchenQueueStoredRebuild,
} from "./application/ports/kitchen-queue-projection-ports.js";
export {
  canonicalizeKitchenWorkLifecycle,
  createKitchenCapturedExpoBinding,
  createKitchenReadyWorkItemsBinding,
  createKitchenWorkLifecycleIntentBinding,
  kitchenVersionText,
  kitchenWorkLifecycleAuditRetentionPolicyCode,
  kitchenWorkLifecycleAuditRetentionPolicyVersion,
  kitchenWorkLifecycleErrorCodes,
  kitchenWorkLifecyclePermission,
  kitchenWorkLifecycleProjectionName,
  KitchenWorkLifecycleError,
  parseKitchenCapturedExpoDecision,
  parseKitchenExpoPolicyDecision,
  parseKitchenStartAdmissionDecision,
  parseKitchenWorkLifecycleAuthority,
  parseKitchenWorkLifecycleCommand,
  parseKitchenWorkLifecycleCorrelation,
  parseKitchenWorkLifecycleResult,
  parseKitchenWorkLifecycleSource,
  type AcceptKitchenWorkItemCommand,
  type CompleteKitchenWorkItemCommand,
  type KitchenCapturedExpoDecision,
  type KitchenExpoPolicyDecision,
  type KitchenLifecyclePredecessorOperation,
  type KitchenLifecycleSourceWorkItem,
  type KitchenLifecycleWorkItemStatus,
  type KitchenOrderItemReadyResultProof,
  type KitchenReadyWorkItemVersion,
  type KitchenStartAdmissionDecision,
  type KitchenWorkLifecycleAction,
  type KitchenWorkLifecycleAuthority,
  type KitchenWorkLifecycleCommand,
  type KitchenWorkLifecycleCorrelation,
  type KitchenWorkLifecycleErrorCode,
  type KitchenWorkLifecycleOutcome,
  type KitchenWorkLifecyclePurpose,
  type KitchenWorkLifecycleResult,
  type KitchenWorkLifecycleSource,
  type MarkKitchenOrderItemReadyCommand,
  type StartKitchenWorkItemCommand,
} from "./contracts/kitchen-work-lifecycle.js";
export {
  kitchenItemCompletedEventConsumer,
  kitchenItemCompletedEventType,
  kitchenItemProgressRecordedEventConsumer,
  kitchenItemProgressRecordedEventType,
  kitchenWorkAcceptedEventConsumer,
  kitchenWorkAcceptedEventType,
  kitchenWorkStartedEventConsumer,
  kitchenWorkStartedEventType,
  KitchenWorkLifecycleEventError,
  type KitchenItemCompletedEnvelope,
  type KitchenItemCompletedPayload,
  type KitchenItemProgressRecordedEnvelope,
  type KitchenItemProgressRecordedPayload,
  type KitchenWorkAcceptedEnvelope,
  type KitchenWorkAcceptedPayload,
  type KitchenWorkLifecycleEnvelope,
  type KitchenWorkStartedEnvelope,
  type KitchenWorkStartedPayload,
} from "./contracts/kitchen-work-lifecycle-events.js";
export {
  createKitchenWorkLifecycleEventSemanticBinding,
  createKitchenWorkLifecycleEnvelope,
  parseKitchenItemCompletedEnvelope,
  parseKitchenItemProgressRecordedEnvelope,
  parseKitchenWorkAcceptedEnvelope,
  parseKitchenWorkLifecycleEnvelope,
  parseKitchenWorkStartedEnvelope,
} from "./application/kitchen-work-lifecycle-events.js";
export {
  createKitchenWorkLifecycleAuditSemanticBinding,
  createKitchenWorkLifecycleService,
} from "./application/kitchen-work-lifecycle-service.js";
export {
  KitchenBatchCancellationError,
  kitchenBatchCancellationErrorCodes,
  kitchenWorkCancellationActionCode,
  kitchenWorkCancellationReasonCode,
  kitchenWorkCancelledEventConsumer,
  kitchenWorkCancelledEventType,
  type KitchenBatchCancellationErrorCode,
  type KitchenBatchCancellationResult,
  type KitchenOrderItemCancellationState,
  type KitchenWorkCancellationRecord,
  type KitchenWorkCancelledEnvelope,
  type KitchenWorkCancelledItem,
  type KitchenWorkCancelledPayload,
} from "./contracts/kitchen-work-cancellation.js";
export {
  createKitchenWorkCancelledEnvelope,
  parseKitchenWorkCancelledEnvelope,
} from "./application/kitchen-work-cancelled-event.js";
export {
  createPostgresKitchenBatchCancellation,
  listStoreKitchenBatchReceivedAt,
  listStoreKitchenOrderItemStates,
  listKitchenBatchUnfinishedWork,
  listStoreKitchenBatchTouches,
  listStoreKitchenBatchesNotPrepared,
  listStoreKitchenBatchesWithNothingToPrepare,
  listStoreStartedKitchenBatches,
  loadStoreLastKitchenStepAt,
} from "./infrastructure/persistence/kitchen-work-cancellation-store.js";
export {
  kitchenScreenPresenceWriteIntervalMs,
  loadKitchenScreenSeenAt,
  recordKitchenScreenPresence,
} from "./infrastructure/persistence/kitchen-screen-presence-store.js";
export type {
  KitchenOrderItemReadyResult,
  KitchenWorkLifecycleActionCode,
  KitchenWorkLifecycleCommit,
  KitchenWorkLifecycleEffect,
  KitchenWorkLifecycleMutation,
  KitchenWorkLifecycleOperationRecord,
  KitchenWorkLifecyclePorts,
  KitchenWorkLifecycleReasonCode,
  KitchenWorkLifecycleReferencePurpose,
  KitchenWorkLifecycleResolution,
  KitchenWorkLifecycleStableReferencePurpose,
} from "./application/ports/kitchen-work-lifecycle-ports.js";
export {
  kitchenRealtimeMessageType,
  kitchenRealtimeMessageVersion,
  kitchenRealtimeReferencePurpose,
  kitchenRealtimeResourceType,
  type KitchenRealtimeHint,
  type KitchenRealtimeMetric,
  type KitchenRealtimePublishOutcome,
  type KitchenRealtimePublishResult,
} from "./contracts/kitchen-realtime.js";
export {
  createKitchenRealtimeHint,
  createKitchenRealtimePublishResult,
  parseKitchenRealtimeHint,
} from "./domain/kitchen-realtime.js";
export { createKitchenRealtimeService } from "./application/kitchen-realtime-service.js";
export type { KitchenRealtimePorts } from "./application/ports/kitchen-realtime-ports.js";
export {
  kitchenItemReadyEventConsumer,
  kitchenItemReadyEventType,
  kitchenOrderReadyEventConsumer,
  kitchenOrderReadyEventType,
  KitchenReadyEventError,
  type KitchenItemReadyEnvelope,
  type KitchenItemReadyPayload,
  type KitchenOrderReadyEnvelope,
  type KitchenOrderReadyPayload,
  type KitchenReadyEnvelope,
  type KitchenReadyEventBundle,
} from "./contracts/kitchen-ready-events.js";
export {
  createKitchenReadyEventBundle,
  createKitchenReadyEventSemanticBinding,
  parseKitchenItemReadyEnvelope,
  parseKitchenOrderReadyEnvelope,
  parseKitchenReadyEnvelope,
} from "./application/kitchen-ready-events.js";
export * from "./domain/production-batch.js";
export * from "./application/production-batch-service.js";
export * from "./application/ports/production-batch-ports.js";

export { createPostgresKitchenTicketStore } from "./infrastructure/persistence/kitchen-ticket-store.js";

export {
  createPostgresKitchenRoutingConfigurationStore,
  listKitchenStationCapabilities,
  readStoreKitchenLine,
  recordStoreKitchenLine,
  storeKitchenRoutingInEffect,
  type StoreKitchenLine,
} from "./infrastructure/persistence/kitchen-routing-configuration-store.js";
export {
  KitchenRoutingConfigurationError,
  parseKitchenRoutingConfigurationRecord,
  rebindKitchenRoutingEvidence,
  type KitchenRoutingConfigurationRecord,
} from "./domain/station-routing-configuration.js";

export { createPostgresKitchenWorkLifecycleStore } from "./infrastructure/persistence/kitchen-work-lifecycle-store.js";
export {
  chunkKitchenWorkStepLines,
  kitchenBoardFinishedDishes,
  kitchenBoardFinishedTickets,
  kitchenBoardOpenTicketLimit,
  kitchenWorkStepChunkLines,
  kitchenWorkStepKinds,
  kitchenWorkStepMaxLines,
  kitchenWorkStepMaxOptions,
  kitchenWorkStepNotAttempted,
  parseKitchenWorkStepBody,
  type KitchenWorkStepBody,
  type KitchenWorkStepKind,
  type KitchenWorkStepLine,
  type KitchenWorkStepLineResult,
  type KitchenWorkStepOutcome,
  type KitchenWorkStepRefusal,
  type KitchenWorkStepReply,
} from "./contracts/kitchen-work-step.js";
export {
  kitchenWorkStepReplyHead,
  runKitchenWorkStepChunk,
  type KitchenWorkStepPorts,
} from "./application/kitchen-work-step-service.js";

export {
  createKitchenCustomerStatusPointReads,
  createPostgresKitchenCustomerStatusReader,
  listStoreKitchenOrderProgress,
  type KitchenCustomerBatchStatus,
} from "./infrastructure/persistence/kitchen-customer-status-reader.js";

export {
  createPostgresKitchenQueueQueries,
  listKitchenWorkItemPreparationFacts,
  lockPostgresKitchenQueueRead,
} from "./infrastructure/persistence/kitchen-queue-queries.js";

export { createPostgresKitchenQueueProjectionStore } from "./infrastructure/persistence/kitchen-queue-projection-store.js";

export { createKitchenQueueLifecycleProofBundle } from "./application/kitchen-queue-lifecycle-proof.js";

export {
  countUnfinishedKitchenTickets,
  createPostgresKitchenQueueSourceReader,
} from "./infrastructure/persistence/kitchen-queue-source-reader.js";

export { createKitchenQueueRebuildSource } from "./application/kitchen-queue-rebuild-source.js";

export {
  createPostgresKitchenQueueReadModel,
  type KitchenQueueRefreshChange,
} from "./infrastructure/kitchen-queue-read-model.js";
export { createPostgresKdsOperatorShiftStore } from "./infrastructure/persistence/kds-operator-shift-store.js";
// WP-2423 Q26 (Handoff Section 26.6): Rework work items for dishes that are made again.
export {
  KitchenReworkError,
  kitchenReworkCancelledEventConsumer,
  kitchenReworkCancelReasons,
  kitchenReworkCreatedEventConsumer,
  kitchenReworkErrorCodes,
  kitchenReworkMaximumPerOriginal,
  kitchenReworkNoteMaximumLength,
  kitchenReworkNotReadyWindowMs,
  kitchenReworkOpenStatuses,
  kitchenReworkOriginalWindowMs,
  kitchenReworkPermission,
  kitchenReworkReasons,
  kitchenReworkRecentWindowMs,
  kitchenReworkWasteApplies,
  parseKitchenReworkCommand,
  type CreateKitchenReworkCommand,
  type AdvanceKitchenReworkCommand,
  type CancelKitchenReworkCommand,
  type KitchenReworkAction,
  type KitchenReworkCancelledEnvelope,
  type KitchenReworkCancelledPayload,
  type KitchenReworkCancelReason,
  type KitchenReworkCommand,
  type KitchenReworkCreatedEnvelope,
  type KitchenReworkCreatedPayload,
  type KitchenReworkErrorCode,
  type KitchenReworkItem,
  type KitchenReworkReason,
  type KitchenReworkResult,
  type KitchenReworkStatus,
} from "./contracts/kitchen-rework.js";
export {
  createKitchenReworkCreatedEnvelope,
  parseKitchenReworkCreatedEnvelope,
} from "./application/kitchen-rework-created-event.js";
export {
  createKitchenReworkCancelledEnvelope,
  parseKitchenReworkCancelledEnvelope,
} from "./application/kitchen-rework-cancelled-event.js";
export {
  createPostgresKitchenReworkStore,
  listOpenKitchenReworkByOrder,
  listOpenKitchenReworkItems,
  readKitchenReworkCancellation,
} from "./infrastructure/persistence/kitchen-rework-store.js";
// WP-2423 DEC-KITCHEN-STALE-TICKETS: a manager closes a ticket left from an earlier business day.
export {
  KitchenStaleTicketError,
  kitchenStaleTicketClosePermission,
  kitchenStaleTicketCloseReasons,
  kitchenStaleTicketClosedActionCode,
  kitchenStaleTicketErrorCodes,
  kitchenStaleTicketFoodMade,
  kitchenTicketClosedInventoryConsumer,
  kitchenTicketClosedQueueConsumer,
  parseCloseStaleKitchenTicketCommand,
  parseKitchenBusinessDate,
  type CloseStaleKitchenTicketCommand,
  type KitchenStaleTicketCloseReason,
  type KitchenStaleTicketCloseResult,
  type KitchenStaleTicketClosure,
  type KitchenStaleTicketErrorCode,
  type KitchenStaleTicketOpenWorkItem,
  type KitchenTicketClosedEnvelope,
  type KitchenTicketClosedPayload,
  type KitchenTicketClosedWorkItem,
} from "./contracts/kitchen-stale-ticket.js";
export {
  createKitchenTicketClosedEnvelope,
  parseKitchenTicketClosedEnvelope,
} from "./application/kitchen-ticket-closed-event.js";
export {
  createPostgresKitchenStaleTicketStore,
  listClosedKitchenTickets,
} from "./infrastructure/persistence/kitchen-stale-ticket-store.js";
export * from "./infrastructure/persistence/kitchen-combo-part-store.js";
export * from "./infrastructure/persistence/kitchen-not-prepared-store.js";
export * from "./infrastructure/persistence/kitchen-section-store.js";
