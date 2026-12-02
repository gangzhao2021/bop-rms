import type { ConsumerTransaction } from "@bop/eventing";
import { PaperOrderHandoverError, recordPaperOrderHandover } from "@rms/ordering";
import { counterOrderPermission } from "./merchant-counter-order.js";
import { onlyRefusal } from "./merchant-failure.js";
import { createMerchantStoreScope } from "./merchant-store-scope.js";
import { withMerchantTransactionAuthorization } from "./merchant-transaction-authorization.js";
import type { MerchantBffService } from "./merchant-bff.js";
import type { PersistentMerchantBffOptions } from "./persistent-merchant-bff.js";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;
const instant = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u;

/**
 * WP-2423 batch 70 review (DEC-PAPER-SLIP-AMOUNT, runbook gap G5): the paper send says the order
 * was already made and handed over (or served) during the outage, and when (the paper slip's time).
 * Null when the body says nothing about it; the split body is the command without the field.
 * Undefined when the field is malformed (the send is refused before anything is placed).
 */
export function splitPaperHandover(
  body: unknown,
): { readonly command: unknown; readonly handedOverAt: string | null } | undefined {
  if (body === null || typeof body !== "object" || Array.isArray(body))
    return { command: body, handedOverAt: null };
  if (!Object.prototype.hasOwnProperty.call(body, "paperHandedOver"))
    return { command: body, handedOverAt: null };
  const { paperHandedOver, ...command } = body as Record<string, unknown>;
  if ((body as Record<string, unknown>).recordedAfterOutage !== true) return undefined;
  if (
    paperHandedOver === null ||
    typeof paperHandedOver !== "object" ||
    Array.isArray(paperHandedOver) ||
    Object.keys(paperHandedOver).join(",") !== "handedOverAt"
  )
    return undefined;
  const at = (paperHandedOver as { handedOverAt: unknown }).handedOverAt;
  if (typeof at !== "string" || !instant.test(at) || !Number.isFinite(Date.parse(at)))
    return undefined;
  return { command, handedOverAt: at };
}

export type PaperHandoverAnswer =
  | { readonly handover: { readonly status: "Recorded"; readonly handedOverAt: string } }
  | { readonly handoverError: "handover_not_recorded" };

/**
 * Records that a round just entered from paper was handed over during the outage, as the staff
 * member who entered it (`ordering.order.create_staff`, the paper send's own permission). The order
 * is placed either way: a refusal or failure here is part of the send's answer (the page says to
 * finish it on Kitchen and Pickup as before), never an error of the order.
 */
export function createMerchantPaperOrderHandover(options: {
  persistence: PersistentMerchantBffOptions;
  authentication: Pick<MerchantBffService, "authorize">;
  nextReference(): string;
}) {
  const resolveScope = createMerchantStoreScope(options.persistence);
  const denied = (): never => {
    throw new PaperOrderHandoverError("PAPER_ORDER_HANDOVER_INPUT_INVALID");
  };
  return async (input: {
    sessionCookie: unknown;
    csrf: unknown;
    orderReference: string;
    orderBatchReference: string;
    handedOverAt: string;
  }): Promise<{
    readonly status: "Created" | "AlreadyRecorded";
    readonly handedOverAt: string;
  }> => {
    const session = await options.authentication.authorize(input);
    if (!uuid.test(input.orderReference) || !uuid.test(input.orderBatchReference)) return denied();
    return options.persistence.transactions.run((transaction) =>
      withMerchantTransactionAuthorization(
        {
          transaction,
          resolve: async () => {
            const current = await resolveScope(
              transaction,
              input.sessionCookie,
              counterOrderPermission,
              session.sessionReference,
            ).catch(onlyRefusal(denied));
            if ((await current.allowed()) !== true) return denied();
            return current;
          },
          recheck: async (current) => (await current.allowed()) === true,
          denied,
        },
        async (authority) => {
          const resolved = authority.scope;
          const tx = transaction as unknown as ConsumerTransaction;
          authority.bind(tx);
          const result = await recordPaperOrderHandover(
            tx as never,
            {
              brandReference: String(resolved.context.brand.brandReference),
              storeReference: String(resolved.store.storeReference),
            },
            {
              orderReference: input.orderReference,
              orderBatchReference: input.orderBatchReference,
              handedOverAt: input.handedOverAt,
              actorReference: String(resolved.actorReference),
              recordedAt: new Date(Date.parse(String(options.persistence.now()))).toISOString(),
              auditReference: options.nextReference(),
            },
          );
          return Object.freeze({
            status: result.status,
            handedOverAt: result.handover.handedOverAt,
          });
        },
      ),
    );
  };
}

/** The send's answer part for the handover: recorded, or not (the order stands either way). */
export async function recordPaperHandover(
  record: ReturnType<typeof createMerchantPaperOrderHandover>,
  auth: { readonly sessionCookie: unknown; readonly csrf: unknown },
  placed: { readonly orderReference: string; readonly orderBatchReference: string },
  handedOverAt: string,
  onFailure?: (error: unknown) => void,
): Promise<PaperHandoverAnswer> {
  try {
    const recorded = await record({
      ...auth,
      orderReference: placed.orderReference,
      orderBatchReference: placed.orderBatchReference,
      handedOverAt,
    });
    return { handover: { status: "Recorded", handedOverAt: recorded.handedOverAt } };
  } catch (error) {
    onFailure?.(error);
    return { handoverError: "handover_not_recorded" };
  }
}
