import { afterEach, expect, it, vi } from "vitest";
import { createInternalPaymentTerminal } from "./pilot-payment-terminal.mjs";

afterEach(() => {
  vi.unstubAllEnvs();
});

const id = (n) => "01909999-0000-7000-8000-" + n.toString(16).padStart(12, "0");

/**
 * Batch 72 review (DEC-UNPAID-ROUND-STAFF-PAYMENT): the pilot's guest payment result is composed
 * with Payment's "staff took this round at the table" read (and Ordering's round cancellation), in
 * the Store's scope, so the guest's page can say "paid at your table" or "refunded" on v15.
 */
it("composes the guest payment result with the paid-at-the-table read in the Store's scope", async () => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("BOP_PILOT_ENVIRONMENT", "InternalTest");
  const scope = { brandReference: id(1), storeReference: id(2) };
  const queries = [];
  let refunded = null;
  const tx = {
    async query(sql, values) {
      queries.push({ sql, values });
      if (sql.includes("card_machine_payment"))
        return { rows: refunded === null ? [] : [{ refunded }] };
      return { rows: [] };
    },
  };
  const runs = [];
  const terminal = createInternalPaymentTerminal(
    {
      scope,
      transactions: { run: (work) => (runs.push(work), work(tx)) },
      now: () => "2026-12-01T12:00:00.000Z",
      credentials: { reference: () => id(9) },
    },
    { accessOptions: { now: () => "2026-12-01T12:00:00.000Z" } },
    {},
    { simulation: true },
    { providerAccountReference: id(5) },
  );
  const { paidAtTable, cancelledBy } = terminal.resultOptions;
  expect(typeof paidAtTable).toBe("function");
  expect(typeof cancelledBy).toBe("function");
  expect(await paidAtTable(id(3), id(4))).toBeNull();
  refunded = false;
  expect(await paidAtTable(id(3), id(4))).toBe("Paid");
  refunded = true;
  expect(await paidAtTable(id(3), id(4))).toBe("Refunded");
  expect(runs).toHaveLength(3);
  const reads = queries.filter((query) => query.sql.includes("card_machine_payment"));
  expect(reads).toHaveLength(3);
  for (const read of reads)
    expect(read.values).toEqual([scope.brandReference, scope.storeReference, id(3), id(4)]);
  expect(queries.filter((query) => query.sql.includes("set_config"))[0]?.values).toEqual([
    scope.brandReference,
    scope.storeReference,
  ]);
});
