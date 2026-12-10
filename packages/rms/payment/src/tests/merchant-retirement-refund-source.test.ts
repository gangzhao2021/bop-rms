import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { countStoreRefundsInProgress } from "../infrastructure/persistence/merchant-retirement-refund-source.js";

const id = (n: number) => "0193d0a0-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const brand = id(1),
  store = id(2);
const digest = "sha256:" + "e".repeat(64);
const scope = { brandReference: brand, storeReference: store };

/** An observation record as rms_payment.ordinary_refund_observation holds it (record_json::text). */
function observation(k: number, said: string) {
  const context = {
    provider: "Stripe",
    environment: "Test",
    brandReference: brand,
    storeReference: store,
    paymentAttemptReference: id(k + 2),
    operationReference: id(k + 1),
  };
  const facts = {
    kind: "RefundObservation",
    context,
    providerRefundReference: "re_synthetic" + k,
    providerIntentReference: "pi_synthetic",
    amount: { amountMinor: "500", currencyCode: "CAD" },
    status: said,
    createdAt: "2026-12-01T12:00:00.000Z",
    observedAt: "2026-12-01T12:00:01.000Z",
    providerRequestDigest: digest,
  };
  const money = { amountMinor: "500", currencyCode: "CAD" };
  const outcome =
    said === "Snapshot"
      ? {
          kind: "Snapshot",
          context,
          providerIntentReference: "pi_synthetic",
          providerTransactionReference: "txn_synthetic",
          paymentMethod: "OnlineCard",
          captureMode: "Automatic",
          status: "Captured",
          requestedAmount: money,
          authorizedAmount: money,
          capturedAmount: money,
          refundedAmount: money,
          observedAt: "2026-12-01T12:00:01.000Z",
          evidenceDigest: digest,
        }
      : {
          ...facts,
          evidenceDigest:
            "sha256:" + createHash("sha256").update(JSON.stringify(facts)).digest("hex"),
        };
  return JSON.stringify({
    tenantReference: id(3),
    brandReference: brand,
    storeReference: store,
    orderReference: id(4),
    requestReference: id(k - 0x10),
    operationReference: id(k),
    providerOperationReference: id(k + 1),
    paymentAttemptReference: id(k + 2),
    dispatchReference: id(k + 3),
    observationReference: id(k + 4),
    auditReference: id(k + 5),
    providerRequestDigest: digest,
    recordedAt: "2026-12-01T12:00:02.000Z",
    outcome,
    state: "NeedsReconciliation",
  });
}

interface Rows {
  requests?: { request: string; legs: unknown; prepared: unknown }[];
  operations?: { request: string; observations: unknown }[];
  tables?: number;
  unmatched?: number;
  compensations?: number;
  cased?: string[];
}
/** A transaction answering the count's reads with these rows (and no card-machine payments). */
function transaction(rows: Rows) {
  const queries: string[] = [];
  return {
    queries,
    async query(sql: string) {
      queries.push(sql);
      if (sql.includes("set_config")) return { rows: [{}] };
      if (sql.trimStart().startsWith("SELECT r.request_id")) return { rows: rows.requests ?? [] };
      if (sql.trimStart().startsWith("SELECT o.request_id")) return { rows: rows.operations ?? [] };
      if (sql.includes("payment_compensation_case_history"))
        return {
          rows: [
            {
              tables: rows.tables ?? 0,
              unmatched: rows.unmatched ?? 0,
              compensations: rows.compensations ?? 0,
              cased: rows.cased ?? [],
            },
          ],
        };
      if (sql.includes("rms_payment.card_machine_payment")) return { rows: [] };
      throw new Error("unexpected query " + sql);
    },
  };
}
const none = { staffCancellations: [] };
const request = id(0x100);
const leg = (k: number, ...said: string[]) => ({
  request,
  observations: said.map((value) => observation(k, value)),
});

it("counts a request no one decided, and one approved with nothing prepared", async () => {
  expect(
    await countStoreRefundsInProgress(
      transaction({ requests: [{ request, legs: 1, prepared: 0 }] }),
      scope,
      none,
    ),
  ).toBe(1);
});

it("counts a refund split over two cards while the second card was never prepared", async () => {
  // Leg 1 refunded; leg 2 never prepared: still money owed (the approval queue's per-leg rule).
  expect(
    await countStoreRefundsInProgress(
      transaction({
        requests: [{ request, legs: 2, prepared: 1 }],
        operations: [leg(0x110, "succeeded")],
      }),
      scope,
      none,
    ),
  ).toBe(1);
  expect(
    await countStoreRefundsInProgress(
      transaction({
        requests: [{ request, legs: 2, prepared: 2 }],
        operations: [leg(0x110, "succeeded"), leg(0x140, "succeeded")],
      }),
      scope,
      none,
    ),
  ).toBe(0);
});

it.each([
  [["pending"], 1],
  [["requires_action"], 1],
  [["Snapshot"], 1],
  [[], 1],
  [["pending", "succeeded"], 0],
  [["Snapshot", "failed"], 0],
  [["canceled"], 0],
])("a sent payment the provider answered %j counts %i", async (said, expected) => {
  expect(
    await countStoreRefundsInProgress(
      transaction({
        requests: [{ request, legs: 1, prepared: 1 }],
        operations: [leg(0x110, ...said)],
      }),
      scope,
      none,
    ),
  ).toBe(expected);
});

it("one request split over two pending cards counts once", async () => {
  expect(
    await countStoreRefundsInProgress(
      transaction({
        requests: [{ request, legs: 2, prepared: 2 }],
        operations: [leg(0x110, "pending"), leg(0x140)],
      }),
      scope,
      none,
    ),
  ).toBe(1);
});

it("ignores operations of a request declined or refunded on the card machine", async () => {
  // The request read leaves those out; their prepared payments are not counted either.
  expect(
    await countStoreRefundsInProgress(
      transaction({ requests: [], operations: [leg(0x110, "pending")] }),
      scope,
      none,
    ),
  ).toBe(0);
});

it("adds table refunds, unmatched charges and compensation refunds without a result", async () => {
  expect(
    await countStoreRefundsInProgress(
      transaction({ tables: 1, unmatched: 2, compensations: 3 }),
      scope,
      none,
    ),
  ).toBe(6);
});

it("counts a staff cancellation paid online until its compensation case opens", async () => {
  const cancellation = {
    cancellationReference: id(0x200),
    orderReference: id(0x201),
    orderBatchReference: id(0x202),
    paymentAttemptReference: id(0x203),
    refundDisposition: "Refund" as const,
  };
  const count = (cased: string[]) =>
    countStoreRefundsInProgress(transaction({ cased }), scope, {
      staffCancellations: [cancellation],
    });
  expect(await count([])).toBe(1);
  // From then on the case itself is counted until its refund is confirmed.
  expect(await count([id(0x203)])).toBe(0);
  expect(
    await countStoreRefundsInProgress(transaction({}), scope, {
      staffCancellations: [{ ...cancellation, refundDisposition: "AlreadyRefunded" }],
    }),
  ).toBe(0);
});

it("treats a record it cannot read as unavailable, never as nothing owed", async () => {
  await expect(
    countStoreRefundsInProgress(
      transaction({
        requests: [{ request, legs: 1, prepared: 1 }],
        operations: [{ request, observations: ["{}"] }],
      }),
      scope,
      none,
    ),
  ).rejects.toThrow();
  for (const bad of [null, "2", -1, 0])
    await expect(
      countStoreRefundsInProgress(
        transaction({ requests: [{ request, legs: bad, prepared: 0 }] }),
        scope,
        none,
      ),
    ).rejects.toThrow("MERCHANT_RETIREMENT_REFUNDS_UNAVAILABLE");
});
