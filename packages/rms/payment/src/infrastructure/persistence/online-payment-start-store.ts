import { parsePaymentReference } from "../../application/payment-provider-adapter.js";
import { parsePaymentInstant } from "../../application/payment-intent-creation.js";

/**
 * WP-2423 gap G14 (DEC-PAYMENT-START-FAILURE-ALERT): whether guests' phone payments are starting at
 * a Store. A guest paying before ordering has each attempt's creation answer recorded already (an
 * attempt, then a Failure or Snapshot observation); a guest paying the table's bill has an attempt
 * recorded only once the provider created it, so a failed start of that kind is recorded here.
 * Recorded: when it failed and the provider's normalized answer only (no amount, guest, table,
 * order or provider text). Append-only; Store row security.
 */
export type OnlinePaymentStartFailureCode =
  | "AuthenticationRequired"
  | "InvalidRequest"
  | "Conflict"
  | "RateLimited"
  | "Unavailable"
  | "Unknown"
  /** The provider call ended with no answer at all. */
  | "NoAnswer";
const failureCodes: ReadonlySet<string> = new Set([
  "AuthenticationRequired",
  "InvalidRequest",
  "Conflict",
  "RateLimited",
  "Unavailable",
  "Unknown",
  "NoAnswer",
]);

export class OnlinePaymentStartStoreError extends Error {
  constructor() {
    super("online payment start records are unavailable");
    this.name = "OnlinePaymentStartStoreError";
  }
}
const fail = (): never => {
  throw new OnlinePaymentStartStoreError();
};
interface Transaction {
  query(text: string, values?: readonly unknown[]): Promise<unknown>;
}
interface Scope {
  readonly brandReference: string;
  readonly storeReference: string;
}
const ref = (value: unknown) => String(parsePaymentReference(value));
const instant = (column: string) =>
  `to_char(${column} AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;
function rows(result: unknown): readonly Record<string, unknown>[] {
  const value = (result as { rows?: unknown } | null)?.rows;
  return Array.isArray(value) ? (value as Record<string, unknown>[]) : fail();
}
const milliseconds = (value: unknown) => {
  const at = new Date(String(parsePaymentInstant(value)));
  return new Date(Math.floor(at.getTime())).toISOString();
};
async function context(tx: Transaction, scope: Scope) {
  const brand = ref(scope.brandReference),
    store = ref(scope.storeReference);
  await tx.query("SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)", [
    brand,
    store,
  ]);
  return { brand, store };
}

/** A guest's start of a table bill payment the provider did not create (nothing was charged). */
export async function recordDiningTableOnlinePaymentStartFailure(
  tx: Transaction,
  scope: Scope,
  input: {
    readonly startFailureReference: string;
    readonly failureCode: OnlinePaymentStartFailureCode;
    readonly occurredAt: string;
  },
): Promise<void> {
  if (!failureCodes.has(input.failureCode)) return fail();
  const reference = ref(input.startFailureReference);
  const occurredAt = milliseconds(input.occurredAt);
  const { brand, store } = await context(tx, scope);
  await tx.query(
    `INSERT INTO rms_payment.dining_table_online_payment_start_failure
 (start_failure_id,brand_id,store_id,failure_code,occurred_at) VALUES ($1,$2,$3,$4,$5)`,
    [reference, brand, store, input.failureCode, occurredAt],
  );
}

export interface OnlinePaymentStarts {
  /** When phone payment starts failed since the latest one that started (oldest first, at most 500). */
  readonly failedAt: readonly string[];
  /** The latest start the provider created since `since`, or null. */
  readonly lastStartedAt: string | null;
}

/**
 * The Store's phone payment starts since `since`: the failed ones after the latest that started.
 * A card the bank declined is the guest's, not the Store's, and is not a failed start.
 */
export async function readOnlinePaymentStarts(
  tx: Transaction,
  scope: Scope,
  input: { readonly since: string },
): Promise<OnlinePaymentStarts> {
  const since = milliseconds(input.since);
  const { brand, store } = await context(tx, scope);
  const started = rows(
    await tx.query(
      `SELECT ${instant("max(at)")} AS at FROM (
 SELECT max(p.created_at) AS at FROM rms_payment.dining_table_online_payment p
  WHERE p.brand_id=$1 AND p.store_id=$2 AND p.created_at>=$3
 UNION ALL
 SELECT max(a.created_at) FROM rms_payment.payment_attempt a
  WHERE a.brand_id=$1 AND a.store_id=$2 AND a.created_at>=$3 AND EXISTS (
   SELECT 1 FROM rms_payment.payment_provider_observation o
    WHERE o.brand_id=a.brand_id AND o.store_id=a.store_id
    AND o.payment_attempt_id=a.payment_attempt_id AND o.observation_kind='Snapshot')
) s`,
      [brand, store, since],
    ),
  );
  const lastStartedAt = started[0]?.at ?? null;
  if (lastStartedAt !== null && typeof lastStartedAt !== "string") return fail();
  const after = lastStartedAt === null ? since : lastStartedAt;
  const failed = rows(
    await tx.query(
      `SELECT ${instant("at")} AS at FROM (
 SELECT f.occurred_at AS at FROM rms_payment.dining_table_online_payment_start_failure f
  WHERE f.brand_id=$1 AND f.store_id=$2 AND f.occurred_at>=$3 AND f.occurred_at>$4
 UNION ALL
 SELECT o.recorded_at FROM rms_payment.payment_provider_observation o
  WHERE o.brand_id=$1 AND o.store_id=$2 AND o.observation_kind='Failure'
  AND o.failure_code<>'Declined' AND o.recorded_at>=$3 AND o.recorded_at>$4
) s ORDER BY at DESC LIMIT 500`,
      [brand, store, since, after],
    ),
  );
  const failedAt = failed.map((row) => (typeof row.at === "string" ? row.at : fail())).reverse();
  return Object.freeze({ failedAt: Object.freeze(failedAt), lastStartedAt });
}
