import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  createSessionPaymentResultClient,
  type SessionPaymentResult,
} from "./session-payment-result-client.js";
import { createSessionPaymentResultController } from "./session-payment-result-controller.js";
import {
  setCustomerCsrfCredential,
  setCheckoutSessionReference,
} from "../session/customer-transaction-context.js";
const id = (n: number) => "01909999-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const success: SessionPaymentResult = {
  checkoutSessionReference: id(1),
  paymentIntentReference: id(2),
  orderReference: id(3),
  status: "Succeeded",
  total: { amountMinor: "238", currency: "CAD" },
  payBy: "2026-08-03T15:30:00.000Z",
  failure: null,
};
beforeEach(() => {
  setCustomerCsrfCredential("c".repeat(43));
  setCheckoutSessionReference(id(1));
});
afterEach(() => {
  vi.unstubAllGlobals();
  setCustomerCsrfCredential(null);
});
it("uses a no-store CSRF GET with no operation mutation or request body", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValue(
      Response.json(
        { schemaVersion: 1, payment: success },
        { headers: { "cache-control": "no-store" } },
      ),
    );
  vi.stubGlobal("fetch", fetch);
  expect(await createSessionPaymentResultClient().read(id(1))).toEqual(success);
  expect(fetch.mock.calls[0]?.[0]).toBe("/api/v1/checkout-sessions/" + id(1) + "/payment-result");
  expect(fetch.mock.calls[0]?.[1]).toMatchObject({
    method: "GET",
    cache: "no-store",
    headers: { "x-csrf-token": "c".repeat(43) },
  });
  expect(fetch.mock.calls[0]?.[1]).not.toHaveProperty("body");
});
it("rejects cached, malformed, cross-session and out-of-range result claims", async () => {
  for (const [payment, cache] of [
    [success, ""],
    [{ ...success, checkoutSessionReference: id(9) }, "no-store"],
    [{ ...success, extra: true }, "no-store"],
    [{ ...success, paymentIntentReference: null }, "no-store"],
    [{ ...success, total: { amountMinor: "9223372036854775808", currency: "CAD" } }, "no-store"],
  ] as const) {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ schemaVersion: 1, payment }, { headers: { "cache-control": cache } }),
        ),
    );
    await expect(createSessionPaymentResultClient().read(id(1))).rejects.toMatchObject({
      code: "unknown",
    });
  }
});
it("preserves pending/unknown/failed and rejects responses after credential replacement", async () => {
  for (const status of ["Pending", "Unknown", "Failed"] as const) {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json(
          {
            schemaVersion: 1,
            payment: { ...success, status, failure: status === "Failed" ? "NotCompleted" : null },
          },
          { headers: { "cache-control": "no-store" } },
        ),
      ),
    );
    expect((await createSessionPaymentResultClient().read(id(1))).status).toBe(status);
  }
  // v15 batch-5: a payment its round's payer stopped (dishes back in the cart) is read as that.
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      Response.json(
        {
          schemaVersion: 1,
          payment: { ...success, status: "Failed", failure: "StoppedByGuest" },
        },
        { headers: { "cache-control": "no-store" } },
      ),
    ),
  );
  expect((await createSessionPaymentResultClient().read(id(1))).failure).toBe("StoppedByGuest");
  // v15 b15: the restaurant cancelled the round before it was paid.
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      Response.json(
        {
          schemaVersion: 1,
          payment: { ...success, status: "Failed", failure: "CancelledByStaff" },
        },
        { headers: { "cache-control": "no-store" } },
      ),
    ),
  );
  expect((await createSessionPaymentResultClient().read(id(1))).failure).toBe("CancelledByStaff");
  // WP-2423 abandoned payment: a failure reason only with a failed payment, from a closed set.
  for (const payment of [
    { ...success, failure: "Declined" },
    { ...success, status: "Failed", failure: null },
    { ...success, status: "Failed", failure: "Unknown" },
    { ...success, payBy: null },
  ]) {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          Response.json(
            { schemaVersion: 1, payment },
            { headers: { "cache-control": "no-store" } },
          ),
        ),
    );
    await expect(createSessionPaymentResultClient().read(id(1))).rejects.toThrow();
  }
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      setCustomerCsrfCredential(null);
      return Response.json(
        { schemaVersion: 1, payment: success },
        { headers: { "cache-control": "no-store" } },
      );
    }),
  );
  await expect(createSessionPaymentResultClient().read(id(1))).rejects.toThrow();
});
it("deduplicates reads, discards in-flight offline results and requires explicit refresh", async () => {
  let resolve!: (value: SessionPaymentResult) => void;
  const read = vi.fn(
    () =>
      new Promise<SessionPaymentResult>((done) => {
        resolve = done;
      }),
  );
  const c = createSessionPaymentResultController({ read });
  const first = c.load();
  expect(c.refresh()).toBe(first);
  await Promise.resolve();
  c.setOnline(false);
  expect(c.getState()).toEqual({ status: "offline" });
  c.setOnline(true);
  expect(read).toHaveBeenCalledTimes(1);
  resolve(success);
  await first;
  expect(c.getState()).toEqual({ status: "unknown" });
  read.mockResolvedValue(success);
  await c.refresh();
  expect(c.getState()).toEqual({ status: "ready", result: success });
  expect(read).toHaveBeenCalledTimes(2);
  setCustomerCsrfCredential(null);
  expect(c.getState()).toEqual({ status: "denied" });
});
it("does not read without a current checkout and never changes session on retry", async () => {
  setCheckoutSessionReference(null);
  const read = vi.fn().mockResolvedValue(success);
  const c = createSessionPaymentResultController({ read });
  await c.load();
  expect(c.getState()).toEqual({ status: "missing" });
  setCheckoutSessionReference(id(9));
  await c.refresh();
  expect(read).not.toHaveBeenCalled();
});

it("uses an explicit reconciliation POST with no tip or new payment identity", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValue(
      Response.json(
        { schemaVersion: 1, payment: success },
        { headers: { "cache-control": "no-store" } },
      ),
    );
  vi.stubGlobal("fetch", fetch);
  expect(await createSessionPaymentResultClient().reconcile(id(1))).toEqual(success);
  expect(fetch.mock.calls[0]?.[0]).toBe(
    "/api/v1/checkout-sessions/" + id(1) + "/payment-reconciliation",
  );
  expect(fetch.mock.calls[0]?.[1]).toMatchObject({
    method: "POST",
    body: "{}",
    headers: { "x-csrf-token": "c".repeat(43), "content-type": "application/json" },
  });
});
it("loads read-only and reconciles only on explicit refresh, deduplicating refresh calls", async () => {
  const read = vi.fn().mockResolvedValue({ ...success, status: "Unknown" }),
    reconcile = vi.fn().mockResolvedValue(success);
  const c = createSessionPaymentResultController({ read, reconcile });
  await c.load();
  expect(read).toHaveBeenCalledTimes(1);
  expect(reconcile).not.toHaveBeenCalled();
  const first = c.refresh();
  expect(c.refresh()).toBe(first);
  await first;
  expect(reconcile).toHaveBeenCalledExactlyOnceWith(id(1));
  expect(c.getState()).toEqual({ status: "ready", result: success });
});
it("WP-2423: keeps the paid round when the server names it, and rejects a malformed one", async () => {
  const read = (payment: unknown) => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          Response.json(
            { schemaVersion: 1, payment },
            { headers: { "cache-control": "no-store" } },
          ),
        ),
    );
    return createSessionPaymentResultClient().read(id(1));
  };
  expect(await read({ ...success, orderBatchReference: id(4) })).toEqual({
    ...success,
    orderBatchReference: id(4),
  });
  for (const orderBatchReference of [null, "round-1", 4])
    await expect(read({ ...success, orderBatchReference })).rejects.toMatchObject({
      code: "unknown",
    });
  const unprepared = {
    checkoutSessionReference: id(1),
    paymentIntentReference: null,
    orderReference: null,
    status: "Pending",
    total: null,
    payBy: null,
    failure: null,
  };
  expect(await read({ ...unprepared, orderBatchReference: null })).toMatchObject({
    paymentIntentReference: null,
  });
  await expect(read({ ...unprepared, orderBatchReference: id(4) })).rejects.toMatchObject({
    code: "unknown",
  });
  // v15 b15: a round cancelled unpaid before any payment existed (never declined or paid).
  for (const failure of ["NotCompleted", "CancelledByStaff", "StoppedByGuest"] as const)
    expect(
      await read({ ...unprepared, orderBatchReference: null, status: "Failed", failure }),
    ).toEqual({ ...unprepared, status: "Failed", failure });
  for (const [status, failure] of [
    ["Failed", "Declined"],
    ["Succeeded", null],
    ["Unknown", null],
  ] as const)
    await expect(
      read({ ...unprepared, orderBatchReference: null, status, failure }),
    ).rejects.toMatchObject({ code: "unknown" });
});

// Batch 72 final check: the table-round poll on a declined (or staff-stopped) round must never
// replace what the guest is doing: a read that turns Pending because the guest opened "Pay with
// another card", or a failed read, keeps the result on screen; only staff's record replaces it.
it("batch 72: the table-round poll shows only what staff recorded and keeps the result when a read fails", async () => {
  const declined: SessionPaymentResult = {
    ...success,
    status: "Failed",
    payBy: "2099-01-01T12:30:00.000Z",
    failure: "Declined",
  };
  const atTable = (result: SessionPaymentResult) =>
    result.status === "Failed" && result.failure === "PaidAtTable";
  const read = vi.fn().mockResolvedValue(declined);
  const c = createSessionPaymentResultController({ read });
  await c.load();
  const shown = c.getState();
  expect(shown).toEqual({ status: "ready", result: declined });
  const changes = vi.fn();
  c.subscribe(changes);
  // The guest opened another card: the latest attempt reads Pending. Not shown, no re-render.
  read.mockResolvedValueOnce({ ...declined, status: "Pending", failure: null });
  await c.recheck(atTable);
  expect(c.getState()).toBe(shown);
  // A network error, then a 503: the last result stays (never "Status not confirmed").
  read.mockRejectedValueOnce(new TypeError("Failed to fetch"));
  await c.recheck(atTable);
  // (the result client throws a plain Error for a 503)
  read.mockRejectedValueOnce(new Error());
  await c.recheck(atTable);
  expect(c.getState()).toBe(shown);
  expect(changes).not.toHaveBeenCalled();
  // Staff recorded the payment at the table: that replaces it.
  const paid = { ...declined, failure: "PaidAtTable" as const };
  read.mockResolvedValueOnce(paid);
  await c.recheck(atTable);
  expect(c.getState()).toEqual({ status: "ready", result: paid });
  expect(read).toHaveBeenCalledTimes(5);
});

it("batch 72: a guest's own check never joins a quiet poll, so its answer is shown", async () => {
  const declined: SessionPaymentResult = {
    ...success,
    status: "Failed",
    payBy: "2099-01-01T12:30:00.000Z",
    failure: "Declined",
  };
  let resolve!: (value: SessionPaymentResult) => void;
  const read = vi.fn().mockResolvedValueOnce(declined);
  const c = createSessionPaymentResultController({ read });
  await c.load();
  read.mockImplementationOnce(
    () =>
      new Promise<SessionPaymentResult>((done) => {
        resolve = done;
      }),
  );
  const poll = c.recheck(() => false);
  // The guest's card was submitted while the poll is in flight.
  read.mockResolvedValueOnce(success);
  const own = c.refresh();
  expect(own).not.toBe(poll);
  await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(2));
  resolve({ ...declined, status: "Pending", failure: null });
  await own;
  expect(c.getState()).toEqual({ status: "ready", result: success });
  // A poll with nothing on screen does nothing.
  const empty = createSessionPaymentResultController({ read });
  await empty.recheck(() => true);
  expect(empty.getState()).toEqual({ status: "loading" });
});
