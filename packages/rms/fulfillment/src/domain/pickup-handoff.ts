import { parsePickupProofVerificationRecord } from "./pickup-proof.js";
import type {
  PickupProofInstant,
  PickupProofReference,
  PickupProofVerificationRecord,
} from "./pickup-proof.js";

export type PickupHandoffReference = PickupProofReference;
export type PickupHandoffInstant = PickupProofInstant;

export const completePickupHandoffPermission = "fulfillment.pickup.complete" as const;

export interface PickupHandoffSourceItem {
  readonly fulfillmentItemReference: PickupHandoffReference;
  readonly orderedQuantity: number;
  readonly readyQuantity: number;
  readonly handedOverQuantity: number;
  readonly state: "Ready" | "HandedOver";
}

export interface PickupHandoffSource {
  readonly fulfillmentReference: PickupHandoffReference;
  readonly brandReference: PickupHandoffReference;
  readonly storeReference: PickupHandoffReference;
  readonly fulfillmentType: "Pickup";
  readonly canonicalPhase: "Ready" | "InProgress" | "Completed";
  readonly aggregateVersion: bigint;
  /** Null while no pickup proof was ever issued (only an in-person verification can hand over). */
  readonly currentProofGeneration: number | null;
  readonly lockedAt: PickupHandoffInstant;
  readonly items: readonly PickupHandoffSourceItem[];
}

/**
 * WP-2423: why a customer whose pickup code is still valid could not show it, chosen by staff from
 * a fixed list (never free text, so no personal detail is recorded): their phone is dead, lost or
 * left behind; the pickup message never arrived; or the order page was closed or lost.
 */
export const pickupCodeNotShownCauses = [
  "PhoneUnavailable",
  "CodeNotReceived",
  "OrderPageLost",
] as const;
export type PickupCodeNotShownCause = (typeof pickupCodeNotShownCauses)[number];

/**
 * WP-2423: staff verified the customer in person because the pickup proof had expired or was never
 * issued: the order number together with the name on the order or the last four digits of its phone.
 */
export interface PickupInPersonVerificationRecord {
  readonly verificationReference: PickupHandoffReference;
  readonly correlationReference: PickupHandoffReference;
  readonly fulfillmentReference: PickupHandoffReference;
  readonly brandReference: PickupHandoffReference;
  readonly storeReference: PickupHandoffReference;
  readonly verificationMethod: "InPerson";
  /**
   * OrderNumberCalled (WP-2423 M21): a counter order with no pickup code; staff called its number
   * and handed it to the customer who answered. Only while no proof was ever issued.
   */
  /**
   * HandedOverOnPaper (WP-2423 batch 70 review, runbook gap G5): a counter order taken on paper
   * during an outage and handed over then; the staff member who entered it said so. Only while no
   * proof was ever issued.
   */
  readonly identityCheck:
    "OrderNumberAndName" | "OrderNumberAndPhoneLast4" | "OrderNumberCalled" | "HandedOverOnPaper";
  /**
   * CodeLocked (WP-2423): five wrong pickup codes locked code checks for a still-valid proof.
   * CodeNotShown (WP-2423): the proof is still valid and unlocked but the customer cannot show it;
   * staff chose this deliberately and named the cause.
   */
  readonly reason: "ProofExpired" | "ProofNotIssued" | "CodeLocked" | "CodeNotShown";
  /** Present exactly when the reason is CodeNotShown. */
  readonly codeNotShownCause?: PickupCodeNotShownCause;
  readonly verifiedByActorReference: PickupHandoffReference;
  readonly verifiedAt: PickupHandoffInstant;
}
export type PickupHandoffVerification =
  PickupProofVerificationRecord | PickupInPersonVerificationRecord;

export interface CompletePickupHandoffCommand {
  readonly fulfillmentReference: PickupHandoffReference;
  readonly brandReference: PickupHandoffReference;
  readonly storeReference: PickupHandoffReference;
  readonly expectedAggregateVersion: bigint;
  readonly purpose: "CompletePickupHandoff";
  readonly actorReference: PickupHandoffReference;
  readonly actorPermissions: readonly string[];
  readonly verification: PickupHandoffVerification;
  readonly recipientType: "Customer" | "Delegate";
  readonly recipientDisplayMask: string;
  readonly pickupLocationReference: PickupHandoffReference;
  readonly deviceReference: PickupHandoffReference;
  readonly quantities: readonly {
    readonly fulfillmentItemReference: PickupHandoffReference;
    readonly quantity: number;
  }[];
  readonly handoffReference: PickupHandoffReference;
  readonly operationReference: PickupHandoffReference;
  readonly auditReference: PickupHandoffReference;
  readonly idempotencyReference: PickupHandoffReference;
  readonly correlationReference: PickupHandoffReference;
  readonly handedOverAt: PickupHandoffInstant;
}

export interface PickupHandoffEffect {
  readonly record: {
    readonly handoffReference: PickupHandoffReference;
    readonly fulfillmentReference: PickupHandoffReference;
    readonly brandReference: PickupHandoffReference;
    readonly storeReference: PickupHandoffReference;
    readonly pickupLocationReference: PickupHandoffReference;
    readonly verificationReference: PickupHandoffReference;
    readonly verificationMethod: "Opaque" | "HumanCode" | "InPerson";
    readonly recipientType: "Customer" | "Delegate";
    readonly recipientDisplayMask: string;
    readonly actorReference: PickupHandoffReference;
    readonly deviceReference: PickupHandoffReference;
    readonly handedOverAt: PickupHandoffInstant;
    readonly validationStatus: "Validated";
  };
  readonly items: readonly {
    readonly fulfillmentItemReference: PickupHandoffReference;
    readonly quantity: number;
    readonly cumulativeHandedOverQuantity: number;
  }[];
  readonly operation: {
    readonly operationReference: PickupHandoffReference;
    readonly idempotencyReference: PickupHandoffReference;
    readonly correlationReference: PickupHandoffReference;
    readonly aggregateVersionBefore: bigint;
    readonly aggregateVersionAfter: bigint;
    readonly phaseBefore: "Ready" | "InProgress";
    readonly phaseAfter: "InProgress" | "Completed";
    readonly occurredAt: PickupHandoffInstant;
  };
  readonly audit: {
    readonly auditReference: PickupHandoffReference;
    readonly actorReference: PickupHandoffReference;
    readonly actionCode: "PICKUP_HANDOFF_COMPLETED";
    readonly permission: "fulfillment.pickup.complete";
    readonly purpose: "CompletePickupHandoff";
    readonly correlationReference: PickupHandoffReference;
    readonly dataClassification: "Confidential";
    readonly occurredAt: PickupHandoffInstant;
  };
  readonly nextPhase: "InProgress" | "Completed";
  readonly nextAggregateVersion: bigint;
}

/**
 * WP-2423: the platform audit reason and summary of a recorded handoff. A handover without the code
 * while the code was still valid is named apart, with the cause staff chose; the in-person
 * verification row also keeps the staff member, reason and cause.
 */
export function pickupHandoffAuditDetails(input: {
  readonly inPersonReason?: PickupInPersonVerificationRecord["reason"] | null;
  readonly codeNotShownCause?: PickupCodeNotShownCause | null;
}):
  | {
      readonly reasonCode: "PICKUP_HANDOFF_CODE_NOT_SHOWN";
      readonly afterSummary: {
        readonly action: "CompletePickupHandoff";
        readonly codeNotShownCause: PickupCodeNotShownCause;
      };
    }
  | {
      readonly reasonCode: "PICKUP_HANDOFF";
      readonly afterSummary: { readonly action: "CompletePickupHandoff" };
    } {
  if (
    input.inPersonReason === "CodeNotShown" &&
    input.codeNotShownCause !== null &&
    input.codeNotShownCause !== undefined &&
    pickupCodeNotShownCauses.includes(input.codeNotShownCause)
  )
    return {
      reasonCode: "PICKUP_HANDOFF_CODE_NOT_SHOWN",
      afterSummary: {
        action: "CompletePickupHandoff",
        codeNotShownCause: input.codeNotShownCause,
      },
    };
  return { reasonCode: "PICKUP_HANDOFF", afterSummary: { action: "CompletePickupHandoff" } };
}

export const pickupHandoffErrorCodes = [
  "PICKUP_HANDOFF_INPUT_INVALID",
  "PICKUP_HANDOFF_PERMISSION_DENIED",
  "PICKUP_HANDOFF_NOT_READY",
  "PICKUP_HANDOFF_VERIFICATION_FAILED",
  "PICKUP_HANDOFF_ALREADY_COMPLETED",
  "PICKUP_HANDOFF_VERSION_CONFLICT",
  // WP-2423 store-service-controls (v15 M46): closing for the night before the day's service ended.
  "PICKUP_HANDOFF_NOT_CLOSING_YET",
] as const;

export class PickupHandoffError extends Error {
  constructor(readonly code: (typeof pickupHandoffErrorCodes)[number]) {
    super("pickup handoff is unavailable");
    this.name = "PickupHandoffError";
  }
}

const referencePattern = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const instantPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u;
const maskPattern = /^[\p{L}\p{N}* ._'()-]{1,64}$/u;
const maximumBigint = 9_223_372_036_854_775_807n;

function fail(code: PickupHandoffError["code"]): never {
  throw new PickupHandoffError(code);
}

function reference(value: unknown): PickupHandoffReference {
  if (typeof value !== "string" || !referencePattern.test(value))
    return fail("PICKUP_HANDOFF_INPUT_INVALID");
  return value as PickupHandoffReference;
}

function instant(value: unknown): PickupHandoffInstant {
  if (
    typeof value !== "string" ||
    !instantPattern.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString() !== value
  )
    return fail("PICKUP_HANDOFF_INPUT_INVALID");
  return value as PickupHandoffInstant;
}

function version(value: unknown): bigint {
  if (typeof value !== "bigint" || value < 1n || value > maximumBigint)
    return fail("PICKUP_HANDOFF_INPUT_INVALID");
  return value;
}

function quantity(value: unknown, allowZero = false): number {
  if (
    !Number.isSafeInteger(value) ||
    (value as number) < (allowZero ? 0 : 1) ||
    (value as number) > 999
  )
    return fail("PICKUP_HANDOFF_INPUT_INVALID");
  return value as number;
}

export function parsePickupHandoffSource(value: PickupHandoffSource): PickupHandoffSource {
  if (
    !value ||
    typeof value !== "object" ||
    value.fulfillmentType !== "Pickup" ||
    !["Ready", "InProgress", "Completed"].includes(value.canonicalPhase)
  )
    return fail("PICKUP_HANDOFF_INPUT_INVALID");
  const aggregateVersion = version(value.aggregateVersion);
  if (
    value.currentProofGeneration !== null &&
    (!Number.isSafeInteger(value.currentProofGeneration) || value.currentProofGeneration < 1)
  )
    return fail("PICKUP_HANDOFF_INPUT_INVALID");
  if (!Array.isArray(value.items) || value.items.length < 1 || value.items.length > 100)
    return fail("PICKUP_HANDOFF_INPUT_INVALID");
  const items = value.items.map((entry) => {
    const orderedQuantity = quantity(entry.orderedQuantity);
    const readyQuantity = quantity(entry.readyQuantity);
    const handedOverQuantity = quantity(entry.handedOverQuantity, true);
    if (
      readyQuantity !== orderedQuantity ||
      handedOverQuantity > readyQuantity ||
      (entry.state !== "Ready" && entry.state !== "HandedOver") ||
      (entry.state === "Ready" && handedOverQuantity === readyQuantity) ||
      (entry.state === "HandedOver" && handedOverQuantity !== readyQuantity)
    )
      return fail("PICKUP_HANDOFF_INPUT_INVALID");
    return Object.freeze({
      fulfillmentItemReference: reference(entry.fulfillmentItemReference),
      orderedQuantity,
      readyQuantity,
      handedOverQuantity,
      state: entry.state,
    });
  });
  if (new Set(items.map((entry) => entry.fulfillmentItemReference)).size !== items.length)
    return fail("PICKUP_HANDOFF_INPUT_INVALID");
  return Object.freeze({
    fulfillmentReference: reference(value.fulfillmentReference),
    brandReference: reference(value.brandReference),
    storeReference: reference(value.storeReference),
    fulfillmentType: "Pickup",
    canonicalPhase: value.canonicalPhase,
    aggregateVersion,
    currentProofGeneration: value.currentProofGeneration,
    lockedAt: instant(value.lockedAt),
    items: Object.freeze(items),
  });
}

export function planCompletePickupHandoff(
  sourceInput: PickupHandoffSource,
  command: CompletePickupHandoffCommand,
): PickupHandoffEffect {
  const source = parsePickupHandoffSource(sourceInput);
  command = parseCompletePickupHandoffCommand(command);
  if (source.canonicalPhase === "Completed") return fail("PICKUP_HANDOFF_ALREADY_COMPLETED");
  if (source.canonicalPhase !== "Ready" && source.canonicalPhase !== "InProgress")
    return fail("PICKUP_HANDOFF_NOT_READY");
  if (
    command.purpose !== "CompletePickupHandoff" ||
    !Array.isArray(command.actorPermissions) ||
    !command.actorPermissions.includes(completePickupHandoffPermission)
  )
    return fail("PICKUP_HANDOFF_PERMISSION_DENIED");
  if (
    command.fulfillmentReference !== source.fulfillmentReference ||
    command.brandReference !== source.brandReference ||
    command.storeReference !== source.storeReference
  )
    return fail("PICKUP_HANDOFF_INPUT_INVALID");
  if (version(command.expectedAggregateVersion) !== source.aggregateVersion)
    return fail("PICKUP_HANDOFF_VERSION_CONFLICT");
  const verification = command.verification;
  if (
    verification.fulfillmentReference !== source.fulfillmentReference ||
    verification.brandReference !== source.brandReference ||
    verification.storeReference !== source.storeReference ||
    verification.verifiedAt > command.handedOverAt ||
    (verification.verificationMethod === "InPerson"
      ? // The staff member handing over is the one who verified; the reason matches the proof state.
        verification.verifiedByActorReference !== command.actorReference ||
        (verification.reason === "ProofNotIssued") !== (source.currentProofGeneration === null)
      : verification.validationStatus !== "Validated" ||
        verification.generation !== source.currentProofGeneration ||
        (verification.verificationMethod !== "Opaque" &&
          verification.verificationMethod !== "HumanCode") ||
        verification.grantsCompletionAuthority !== false)
  )
    return fail("PICKUP_HANDOFF_VERIFICATION_FAILED");
  if (!maskPattern.test(command.recipientDisplayMask)) return fail("PICKUP_HANDOFF_INPUT_INVALID");
  if (command.recipientType !== "Customer" && command.recipientType !== "Delegate")
    return fail("PICKUP_HANDOFF_INPUT_INVALID");
  if (!Array.isArray(command.quantities) || command.quantities.length < 1)
    return fail("PICKUP_HANDOFF_INPUT_INVALID");
  const requested = new Map<PickupHandoffReference, number>();
  for (const entry of command.quantities) {
    const itemReference = reference(entry.fulfillmentItemReference);
    if (requested.has(itemReference)) return fail("PICKUP_HANDOFF_INPUT_INVALID");
    requested.set(itemReference, quantity(entry.quantity));
  }
  const lines = [...requested].map(([itemReference, handedQuantity]) => {
    const item = source.items.find(
      (candidate) => candidate.fulfillmentItemReference === itemReference,
    );
    if (
      !item ||
      item.state !== "Ready" ||
      handedQuantity > item.readyQuantity - item.handedOverQuantity
    )
      return fail("PICKUP_HANDOFF_NOT_READY");
    return Object.freeze({
      fulfillmentItemReference: itemReference,
      quantity: handedQuantity,
      cumulativeHandedOverQuantity: item.handedOverQuantity + handedQuantity,
    });
  });
  const cumulative = new Map(
    lines.map((line) => [line.fulfillmentItemReference, line.cumulativeHandedOverQuantity]),
  );
  const completed = source.items.every(
    (item) =>
      (cumulative.get(item.fulfillmentItemReference) ?? item.handedOverQuantity) ===
      item.readyQuantity,
  );
  const handedOverAt = instant(command.handedOverAt);
  const nextAggregateVersion = source.aggregateVersion + 1n;
  if (nextAggregateVersion > maximumBigint) return fail("PICKUP_HANDOFF_VERSION_CONFLICT");
  const actorReference = reference(command.actorReference);
  const pickupLocationReference = reference(command.pickupLocationReference);
  const deviceReference = reference(command.deviceReference);
  const handoffReference = reference(command.handoffReference);
  const operationReference = reference(command.operationReference);
  const auditReference = reference(command.auditReference);
  const idempotencyReference = reference(command.idempotencyReference);
  const correlationReference = reference(command.correlationReference);
  const commonReferences = [
    actorReference,
    pickupLocationReference,
    deviceReference,
    handoffReference,
    operationReference,
    auditReference,
    idempotencyReference,
    correlationReference,
  ];
  if (new Set(commonReferences).size !== commonReferences.length)
    return fail("PICKUP_HANDOFF_INPUT_INVALID");
  const nextPhase = completed ? ("Completed" as const) : ("InProgress" as const);
  return Object.freeze({
    record: Object.freeze({
      handoffReference,
      fulfillmentReference: source.fulfillmentReference,
      brandReference: source.brandReference,
      storeReference: source.storeReference,
      pickupLocationReference,
      verificationReference: reference(verification.verificationReference),
      verificationMethod: verification.verificationMethod,
      recipientType: command.recipientType,
      recipientDisplayMask: command.recipientDisplayMask,
      actorReference,
      deviceReference,
      handedOverAt,
      validationStatus: "Validated" as const,
    }),
    items: Object.freeze(lines),
    operation: Object.freeze({
      operationReference,
      idempotencyReference,
      correlationReference,
      aggregateVersionBefore: source.aggregateVersion,
      aggregateVersionAfter: nextAggregateVersion,
      phaseBefore: source.canonicalPhase,
      phaseAfter: nextPhase,
      occurredAt: handedOverAt,
    }),
    audit: Object.freeze({
      auditReference,
      actorReference,
      actionCode: "PICKUP_HANDOFF_COMPLETED" as const,
      permission: completePickupHandoffPermission,
      purpose: "CompletePickupHandoff" as const,
      correlationReference,
      dataClassification: "Confidential" as const,
      occurredAt: handedOverAt,
    }),
    nextPhase,
    nextAggregateVersion,
  });
}

function exactRecord(value: unknown, fields: readonly string[]): Readonly<Record<string, unknown>> {
  try {
    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      Object.getPrototypeOf(value) !== Object.prototype
    )
      return fail("PICKUP_HANDOFF_INPUT_INVALID");
    const descriptors = Object.getOwnPropertyDescriptors(value);
    const keys = Reflect.ownKeys(descriptors);
    if (
      keys.length !== fields.length ||
      keys.some((key) => typeof key !== "string" || !fields.includes(key))
    )
      return fail("PICKUP_HANDOFF_INPUT_INVALID");
    return Object.freeze(
      Object.fromEntries(
        fields.map((field) => {
          const descriptor = descriptors[field];
          if (!descriptor || !("value" in descriptor) || !descriptor.enumerable)
            return fail("PICKUP_HANDOFF_INPUT_INVALID");
          return [field, descriptor.value];
        }),
      ),
    );
  } catch {
    return fail("PICKUP_HANDOFF_INPUT_INVALID");
  }
}
function exactList(value: unknown, minimum: number, maximum: number): readonly unknown[] {
  if (
    !Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Array.prototype ||
    value.length < minimum ||
    value.length > maximum
  )
    return fail("PICKUP_HANDOFF_INPUT_INVALID");
  const descriptors = Object.getOwnPropertyDescriptors(value);
  if (Reflect.ownKeys(descriptors).length !== value.length + 1)
    return fail("PICKUP_HANDOFF_INPUT_INVALID");
  return Object.freeze(
    Array.from({ length: value.length }, (_, index) => {
      const descriptor = descriptors[String(index)];
      if (!descriptor || !("value" in descriptor) || !descriptor.enumerable)
        return fail("PICKUP_HANDOFF_INPUT_INVALID");
      return descriptor.value;
    }),
  );
}
function mask(value: unknown): string {
  if (typeof value !== "string" || !maskPattern.test(value))
    return fail("PICKUP_HANDOFF_INPUT_INVALID");
  return value;
}
export function parsePickupInPersonVerificationRecord(
  value: unknown,
): PickupInPersonVerificationRecord {
  const withCause =
    value !== null &&
    typeof value === "object" &&
    Object.prototype.hasOwnProperty.call(value, "codeNotShownCause");
  const raw = exactRecord(value, [
    "verificationReference",
    "correlationReference",
    "fulfillmentReference",
    "brandReference",
    "storeReference",
    "verificationMethod",
    "identityCheck",
    "reason",
    ...(withCause ? ["codeNotShownCause"] : []),
    "verifiedByActorReference",
    "verifiedAt",
  ]);
  if (
    raw.verificationMethod !== "InPerson" ||
    (raw.identityCheck !== "OrderNumberAndName" &&
      raw.identityCheck !== "OrderNumberAndPhoneLast4" &&
      raw.identityCheck !== "OrderNumberCalled" &&
      raw.identityCheck !== "HandedOverOnPaper") ||
    // A called number (or a paper handover) is a check only for an order that never had a code.
    ((raw.identityCheck === "OrderNumberCalled" || raw.identityCheck === "HandedOverOnPaper") &&
      raw.reason !== "ProofNotIssued") ||
    (raw.reason !== "ProofExpired" &&
      raw.reason !== "ProofNotIssued" &&
      raw.reason !== "CodeLocked" &&
      raw.reason !== "CodeNotShown") ||
    // The cause is named exactly when the code was not shown, and only from the fixed list.
    (raw.reason === "CodeNotShown") !== withCause ||
    (withCause && !(pickupCodeNotShownCauses as readonly unknown[]).includes(raw.codeNotShownCause))
  )
    return fail("PICKUP_HANDOFF_INPUT_INVALID");
  const verificationReference = reference(raw.verificationReference);
  const correlationReference = reference(raw.correlationReference);
  if (verificationReference === correlationReference) return fail("PICKUP_HANDOFF_INPUT_INVALID");
  return Object.freeze({
    verificationReference,
    correlationReference,
    fulfillmentReference: reference(raw.fulfillmentReference),
    brandReference: reference(raw.brandReference),
    storeReference: reference(raw.storeReference),
    verificationMethod: "InPerson",
    identityCheck: raw.identityCheck,
    reason: raw.reason,
    ...(withCause ? { codeNotShownCause: raw.codeNotShownCause as PickupCodeNotShownCause } : {}),
    verifiedByActorReference: reference(raw.verifiedByActorReference),
    verifiedAt: instant(raw.verifiedAt),
  });
}

export function parseCompletePickupHandoffCommand(value: unknown): CompletePickupHandoffCommand {
  const raw = exactRecord(value, [
    "fulfillmentReference",
    "brandReference",
    "storeReference",
    "expectedAggregateVersion",
    "purpose",
    "actorReference",
    "actorPermissions",
    "verification",
    "recipientType",
    "recipientDisplayMask",
    "pickupLocationReference",
    "deviceReference",
    "quantities",
    "handoffReference",
    "operationReference",
    "auditReference",
    "idempotencyReference",
    "correlationReference",
    "handedOverAt",
  ]);
  if (raw.purpose !== "CompletePickupHandoff") return fail("PICKUP_HANDOFF_PERMISSION_DENIED");
  if (raw.recipientType !== "Customer" && raw.recipientType !== "Delegate")
    return fail("PICKUP_HANDOFF_INPUT_INVALID");
  const actorPermissions = exactList(raw.actorPermissions, 0, 128).map((entry) => {
    if (typeof entry !== "string" || !/^[a-z][a-z0-9_.:-]{1,127}$/.test(entry))
      return fail("PICKUP_HANDOFF_INPUT_INVALID");
    return entry;
  });
  let verification: PickupHandoffVerification;
  try {
    verification =
      raw.verification !== null &&
      typeof raw.verification === "object" &&
      (raw.verification as { verificationMethod?: unknown }).verificationMethod === "InPerson"
        ? parsePickupInPersonVerificationRecord(raw.verification)
        : parsePickupProofVerificationRecord(raw.verification);
  } catch {
    return fail("PICKUP_HANDOFF_VERIFICATION_FAILED");
  }
  const quantities = exactList(raw.quantities, 1, 100).map((entry) => {
    const line = exactRecord(entry, ["fulfillmentItemReference", "quantity"]);
    return Object.freeze({
      fulfillmentItemReference: reference(line.fulfillmentItemReference),
      quantity: quantity(line.quantity),
    });
  });
  if (new Set(quantities.map((line) => line.fulfillmentItemReference)).size !== quantities.length)
    return fail("PICKUP_HANDOFF_INPUT_INVALID");
  return Object.freeze({
    fulfillmentReference: reference(raw.fulfillmentReference),
    brandReference: reference(raw.brandReference),
    storeReference: reference(raw.storeReference),
    expectedAggregateVersion: version(raw.expectedAggregateVersion),
    purpose: "CompletePickupHandoff",
    actorReference: reference(raw.actorReference),
    actorPermissions: Object.freeze(actorPermissions),
    verification,
    recipientType: raw.recipientType,
    recipientDisplayMask: mask(raw.recipientDisplayMask),
    pickupLocationReference: reference(raw.pickupLocationReference),
    deviceReference: reference(raw.deviceReference),
    quantities: Object.freeze(quantities),
    handoffReference: reference(raw.handoffReference),
    operationReference: reference(raw.operationReference),
    auditReference: reference(raw.auditReference),
    idempotencyReference: reference(raw.idempotencyReference),
    correlationReference: reference(raw.correlationReference),
    handedOverAt: instant(raw.handedOverAt),
  });
}

/** Strict immutable history; the locked current source still decides whether a new handoff is valid. */
export function parsePickupHandoffEffect(value: unknown): PickupHandoffEffect {
  const raw = exactRecord(value, [
    "record",
    "items",
    "operation",
    "audit",
    "nextPhase",
    "nextAggregateVersion",
  ]);
  const r = exactRecord(raw.record, [
    "handoffReference",
    "fulfillmentReference",
    "brandReference",
    "storeReference",
    "pickupLocationReference",
    "verificationReference",
    "verificationMethod",
    "recipientType",
    "recipientDisplayMask",
    "actorReference",
    "deviceReference",
    "handedOverAt",
    "validationStatus",
  ]);
  if (
    (r.verificationMethod !== "Opaque" &&
      r.verificationMethod !== "HumanCode" &&
      r.verificationMethod !== "InPerson") ||
    (r.recipientType !== "Customer" && r.recipientType !== "Delegate") ||
    r.validationStatus !== "Validated"
  )
    return fail("PICKUP_HANDOFF_INPUT_INVALID");
  const record = Object.freeze({
    handoffReference: reference(r.handoffReference),
    fulfillmentReference: reference(r.fulfillmentReference),
    brandReference: reference(r.brandReference),
    storeReference: reference(r.storeReference),
    pickupLocationReference: reference(r.pickupLocationReference),
    verificationReference: reference(r.verificationReference),
    verificationMethod: r.verificationMethod,
    recipientType: r.recipientType,
    recipientDisplayMask: mask(r.recipientDisplayMask),
    actorReference: reference(r.actorReference),
    deviceReference: reference(r.deviceReference),
    handedOverAt: instant(r.handedOverAt),
    validationStatus: "Validated" as const,
  });
  const items = exactList(raw.items, 1, 100).map((entry) => {
    const line = exactRecord(entry, [
      "fulfillmentItemReference",
      "quantity",
      "cumulativeHandedOverQuantity",
    ]);
    const handed = quantity(line.quantity),
      cumulative = quantity(line.cumulativeHandedOverQuantity);
    if (cumulative < handed) return fail("PICKUP_HANDOFF_INPUT_INVALID");
    return Object.freeze({
      fulfillmentItemReference: reference(line.fulfillmentItemReference),
      quantity: handed,
      cumulativeHandedOverQuantity: cumulative,
    });
  });
  if (new Set(items.map((line) => line.fulfillmentItemReference)).size !== items.length)
    return fail("PICKUP_HANDOFF_INPUT_INVALID");
  const o = exactRecord(raw.operation, [
    "operationReference",
    "idempotencyReference",
    "correlationReference",
    "aggregateVersionBefore",
    "aggregateVersionAfter",
    "phaseBefore",
    "phaseAfter",
    "occurredAt",
  ]);
  const before = version(o.aggregateVersionBefore),
    after = version(o.aggregateVersionAfter);
  if (
    after !== before + 1n ||
    (o.phaseBefore !== "Ready" && o.phaseBefore !== "InProgress") ||
    (o.phaseAfter !== "InProgress" && o.phaseAfter !== "Completed") ||
    o.occurredAt !== record.handedOverAt ||
    raw.nextPhase !== o.phaseAfter ||
    raw.nextAggregateVersion !== after
  )
    return fail("PICKUP_HANDOFF_INPUT_INVALID");
  const operation = Object.freeze({
    operationReference: reference(o.operationReference),
    idempotencyReference: reference(o.idempotencyReference),
    correlationReference: reference(o.correlationReference),
    aggregateVersionBefore: before,
    aggregateVersionAfter: after,
    phaseBefore: o.phaseBefore,
    phaseAfter: o.phaseAfter,
    occurredAt: record.handedOverAt,
  });
  const a = exactRecord(raw.audit, [
    "auditReference",
    "actorReference",
    "actionCode",
    "permission",
    "purpose",
    "correlationReference",
    "dataClassification",
    "occurredAt",
  ]);
  const auditReference = reference(a.auditReference);
  if (
    a.actorReference !== record.actorReference ||
    a.actionCode !== "PICKUP_HANDOFF_COMPLETED" ||
    a.permission !== completePickupHandoffPermission ||
    a.purpose !== "CompletePickupHandoff" ||
    a.correlationReference !== operation.correlationReference ||
    a.dataClassification !== "Confidential" ||
    a.occurredAt !== record.handedOverAt ||
    new Set([
      record.actorReference,
      record.pickupLocationReference,
      record.deviceReference,
      record.handoffReference,
      operation.operationReference,
      auditReference,
      operation.idempotencyReference,
      operation.correlationReference,
    ]).size !== 8
  )
    return fail("PICKUP_HANDOFF_INPUT_INVALID");
  return Object.freeze({
    record,
    items: Object.freeze(items),
    operation,
    audit: Object.freeze({
      auditReference,
      actorReference: record.actorReference,
      actionCode: "PICKUP_HANDOFF_COMPLETED",
      permission: completePickupHandoffPermission,
      purpose: "CompletePickupHandoff",
      correlationReference: operation.correlationReference,
      dataClassification: "Confidential",
      occurredAt: record.handedOverAt,
    }),
    nextPhase: operation.phaseAfter,
    nextAggregateVersion: after,
  });
}
