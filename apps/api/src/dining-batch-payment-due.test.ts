import { expect, it } from "vitest";
import {
  resolveCustomerBatchPayments,
  resolveMerchantBatchPaymentDue,
} from "./dining-batch-payment-due.js";

const id = (n: number) => `0190ee31-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
const deadline = "2026-10-11T23:06:00.000Z";

it("WP-2423: tells staff a dine-in round's payment failed and when it is cancelled", () => {
  const input = {
    orderType: "DineIn" as const,
    open: true,
    batch: { orderBatchReference: id(2), acceptanceStatus: "NotAccepted" },
    paidBatches: new Set([id(1)]),
    deadlines: new Map([
      [id(1), deadline],
      [id(2), deadline],
    ]),
    outcomes: new Map([
      [id(1), "Succeeded" as const],
      [id(2), "Failed" as const],
    ]),
  };
  expect(resolveMerchantBatchPaymentDue(input)).toEqual({ status: "Failed", cancelsAt: deadline });
  // No terminal outcome yet: the guest has not paid.
  expect(resolveMerchantBatchPaymentDue({ ...input, outcomes: new Map() })).toEqual({
    status: "Awaiting",
    cancelsAt: null,
  });
  // Paid at the Provider but not yet recorded by Ordering: nothing due.
  expect(
    resolveMerchantBatchPaymentDue({ ...input, outcomes: new Map([[id(2), "Succeeded"]]) }),
  ).toBeNull();
  for (const other of [
    { orderType: "Pickup" as const },
    { open: false },
    { batch: { orderBatchReference: id(2), acceptanceStatus: "Accepted" } },
    { batch: { orderBatchReference: id(2), acceptanceStatus: "Cancelled" } },
    { paidBatches: new Set([id(2)]) },
    // Not a Dining-owned checkout: no payment window applies.
    { deadlines: new Map<string, string>() },
  ])
    expect(resolveMerchantBatchPaymentDue({ ...input, ...other })).toBeNull();
});

it("WP-2423 item 8 ⑤: a round waiting for staff has no payment due and is never cancelled by time", () => {
  const input = {
    orderType: "DineIn" as const,
    open: true,
    batch: { orderBatchReference: id(2), acceptanceStatus: "NotAccepted" },
    paidBatches: new Set<string>(),
    // Its capacity link's 30-minute window has long passed (v15 Fireside Table 5).
    deadlines: new Map([[id(2), deadline]]),
    outcomes: new Map<string, "Succeeded" | "Failed">(),
    paymentStarted: new Set<string>(),
  };
  expect(resolveMerchantBatchPaymentDue(input)).toEqual({
    status: "Awaiting",
    cancelsAt: deadline,
  });
  const waitingForStaff = new Set([id(2)]);
  expect(resolveMerchantBatchPaymentDue({ ...input, waitingForStaff })).toBeNull();
  expect(
    resolveMerchantBatchPaymentDue({
      ...input,
      waitingForStaff,
      outcomes: new Map([[id(2), "Failed" as const]]),
    }),
  ).toBeNull();
});

it("WP-2423: gives the customer each Dining-owned round's payment and drops the cancel time once cancelled", () => {
  const deadlines = new Map([
    [id(1), deadline],
    [id(2), deadline],
    [id(3), deadline],
  ]);
  const outcomes = new Map([
    [id(1), "Succeeded" as const],
    [id(2), "Failed" as const],
  ]);
  expect(
    resolveCustomerBatchPayments({
      batchReferences: [id(1), id(2), id(3), id(4)],
      deadlines,
      outcomes,
      cancelled: new Set(),
    }),
  ).toEqual([
    { orderBatchReference: id(1), status: "Succeeded", cancelsAt: null },
    { orderBatchReference: id(2), status: "Failed", cancelsAt: deadline },
    { orderBatchReference: id(3), status: "Awaiting", cancelsAt: null },
  ]);
  expect(
    resolveCustomerBatchPayments({
      batchReferences: [id(2)],
      deadlines,
      outcomes,
      cancelled: new Set([id(2)]),
    }),
  ).toEqual([{ orderBatchReference: id(2), status: "Failed", cancelsAt: null }]);
});

it("WP-2423 item 5 / abandoned payment: an unpaid round is cancelled at its deadline, started or not", () => {
  const input = {
    orderType: "DineIn" as const,
    open: true,
    batch: { orderBatchReference: id(2), acceptanceStatus: "NotAccepted" },
    paidBatches: new Set<string>(),
    deadlines: new Map([[id(2), deadline]]),
    outcomes: new Map<string, "Succeeded" | "Failed">(),
  };
  expect(resolveMerchantBatchPaymentDue({ ...input, paymentStarted: new Set() })).toEqual({
    status: "Awaiting",
    cancelsAt: deadline,
  });
  // A started online payment never finished is cancelled with the Provider at the deadline too.
  expect(resolveMerchantBatchPaymentDue({ ...input, paymentStarted: new Set([id(2)]) })).toEqual({
    status: "Awaiting",
    cancelsAt: deadline,
  });
  const customer = (paymentStarted?: ReadonlySet<string>, cancelled = new Set<string>()) =>
    resolveCustomerBatchPayments({
      batchReferences: [id(2)],
      deadlines: input.deadlines,
      outcomes: input.outcomes,
      cancelled,
      ...(paymentStarted === undefined ? {} : { paymentStarted }),
    })[0]?.cancelsAt;
  expect(customer(new Set())).toBe(deadline);
  expect(customer(new Set([id(2)]))).toBe(deadline);
  expect(customer()).toBeNull();
  expect(customer(new Set(), new Set([id(2)]))).toBeNull();
});

it("batch 77 (b76 live): a failed round whose phone attempt was cancelled (staff stopped it) says so", () => {
  const deadline = "2026-12-01T23:36:00.000Z";
  const input = {
    orderType: "DineIn" as const,
    open: true,
    batch: { orderBatchReference: id(2), acceptanceStatus: "NotAccepted" },
    paidBatches: new Set<string>(),
    deadlines: new Map([[id(2), deadline]]),
    outcomes: new Map<string, "Succeeded" | "Failed">([[id(2), "Failed"]]),
  };
  expect(resolveMerchantBatchPaymentDue({ ...input, cancelledAttempts: new Set([id(2)]) })).toEqual(
    { status: "Failed", cancelsAt: deadline, phonePaymentStopped: true },
  );
  // Declined (or nothing known): failed, with no mark.
  expect(resolveMerchantBatchPaymentDue({ ...input, cancelledAttempts: new Set() })).toEqual({
    status: "Failed",
    cancelsAt: deadline,
  });
  expect(resolveMerchantBatchPaymentDue(input)).toEqual({ status: "Failed", cancelsAt: deadline });
  // Paid on the card machine or in cash meanwhile: nothing is due, whatever the attempt said.
  expect(
    resolveMerchantBatchPaymentDue({
      ...input,
      paidBatches: new Set([id(2)]),
      cancelledAttempts: new Set([id(2)]),
    }),
  ).toBeNull();
});
