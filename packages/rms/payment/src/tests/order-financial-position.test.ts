import { beforeEach, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({
  load: vi.fn(),
  refund: vi.fn(),
  machine: vi.fn(),
  table: vi.fn(async () => [] as unknown[]),
  cashRefunds: vi.fn(async () => [] as unknown[]),
}));
vi.mock("../infrastructure/persistence/dining-table-settlement-store.js", () => ({
  createPostgresDiningTableSettlementStore: () => ({
    // WP-2423 item 8 ⑨: an Order not merged into another table is its own bill.
    billOrderOf: async (_tx: unknown, order: string) => order,
    listByOrders: mock.table,
    listCashRefundsByOrders: mock.cashRefunds,
  }),
}));
vi.mock("../infrastructure/persistence/card-machine-payment-store.js", () => ({
  createPostgresCardMachinePaymentStore: () => ({ listByOrder: mock.machine }),
}));
vi.mock("../infrastructure/persistence/order-payment-attempt-position.js", () => ({
  createPostgresOrderPaymentAttemptPosition: () => ({ load: mock.load }),
}));
vi.mock("../infrastructure/order-payment-refund-position.js", () => ({
  createPostgresOrderPaymentRefundPosition: () => mock.refund,
}));
import { createPostgresOrderFinancialPosition } from "../infrastructure/order-financial-position.js";
const id = (n: number) => "0190fae5-0000-7000-8000-" + String(n).padStart(12, "0"),
  at = "2026-09-20T00:00:00.000Z",
  hash = "sha256:" + "a".repeat(64);
const scope = { tenantReference: id(1), brandReference: id(2), storeReference: id(3) },
  query = { orderReference: id(4), observedAt: at };
const attempts = [
  {
    paymentIntentReference: id(10),
    paymentAttemptReference: id(11),
    orderBatchReference: id(12),
    terminalReference: id(13),
    outcome: "Succeeded",
    totalMinor: "1130",
    orderAllocationMinor: "1030",
    tipMinor: "100",
  },
  {
    paymentIntentReference: id(20),
    paymentAttemptReference: id(21),
    orderBatchReference: id(22),
    terminalReference: id(23),
    outcome: "Succeeded",
    totalMinor: "2260",
    orderAllocationMinor: "2260",
    tipMinor: "0",
  },
];
const position = () => ({
  ...scope,
  ...query,
  providerAccountReference: id(5),
  environment: "Test",
  attempts,
  capturedMinor: 3390n,
  unresolvedCount: 1,
  failedCount: 0,
  snapshotDigest: hash,
});
beforeEach(() => {
  mock.machine.mockReset().mockResolvedValue([]);
  mock.load.mockReset().mockResolvedValue(position());
  mock.refund.mockReset().mockResolvedValue({
    confirmedMinor: 100n,
    pendingMinor: 50n,
    unsentMinor: 20n,
    confirmedOrderAllocationMinor: 100n,
    confirmedTipMinor: 0n,
    unallocatedConfirmedMinor: 0n,
    unallocatedCompensationMinor: 0n,
    snapshotDigest: hash,
  });
});
function setup() {
  const authorize = vi.fn(async () => true),
    tx = { query: vi.fn() },
    read = createPostgresOrderFinancialPosition({
      scope,
      providerAccountReference: id(5),
      environment: "Test",
      authorize,
    });
  return { authorize, tx, read: () => read(tx, query) };
}
it("combines all captures and both-owner refund positions without losing pending facts", async () => {
  const f = setup(),
    result = await f.read();
  expect(result.capturedMinor).toBe(3390n);
  expect(result.capturedOrderAllocationMinor).toBe(3290n);
  expect(result.capturedTipMinor).toBe(100n);
  expect(result.confirmedRefundMinor).toBe(200n);
  expect(result.pendingRefundMinor).toBe(100n);
  // WP-2423 M16: of what is pending, what was never sent, per capture and in all.
  expect(result.unsentRefundMinor).toBe(40n);
  expect(result.settlement.unsentRefundMinor).toBe(40n);
  expect(result.captures[0]?.unsentRefundMinor).toBe(20n);
  expect(result.netCapturedMinor).toBe(3190n);
  expect(result.unresolvedAttemptCount).toBe(1);
  expect(mock.refund).toHaveBeenCalledTimes(2);
  expect(mock.refund.mock.calls[0]?.[0]).toBe(f.tx);
  expect(mock.refund.mock.calls[1]?.[1]).toMatchObject({
    paymentTransactionReference: id(23),
    paymentIntentReference: id(20),
  });
  expect(Object.isFrozen(result.captures)).toBe(true);
  expect(result).not.toHaveProperty("financialClass");
});
it("does not query refunds for failed or unresolved attempts", async () => {
  mock.load.mockResolvedValue({
    ...position(),
    attempts: [{ ...attempts[0], outcome: "Unresolved", terminalReference: null }],
    capturedMinor: 0n,
  });
  const result = await setup().read();
  expect(result.capturedMinor).toBe(0n);
  expect(mock.refund).not.toHaveBeenCalled();
});
it.each([
  { confirmedMinor: 1131n, pendingMinor: 0n },
  { confirmedMinor: 1000n, pendingMinor: 131n },
  { confirmedMinor: -1n, pendingMinor: 0n },
])("rejects over-refund or malformed owner totals case %#", async (amounts) => {
  mock.refund.mockResolvedValue({ ...amounts, snapshotDigest: hash });
  await expect(setup().read()).rejects.toThrow("ORDER_FINANCIAL_POSITION_UNAVAILABLE");
});
it("rejects scope drift and mismatched capture totals", async () => {
  mock.load.mockResolvedValue({ ...position(), storeReference: id(99) });
  await expect(setup().read()).rejects.toThrow();
  mock.load.mockResolvedValue({ ...position(), capturedMinor: 4000n });
  await expect(setup().read()).rejects.toThrow();
});
it("propagates unavailable refund evidence as unavailable, never zero", async () => {
  mock.refund.mockRejectedValue(new Error("private"));
  await expect(setup().read()).rejects.toThrow("ORDER_FINANCIAL_POSITION_UNAVAILABLE");
});
it("denies before reads and after revocation", async () => {
  const f = setup();
  f.authorize.mockResolvedValue(false);
  await expect(f.read()).rejects.toThrow();
  expect(mock.load).not.toHaveBeenCalled();
  f.authorize.mockResolvedValueOnce(true).mockResolvedValue(false);
  await expect(f.read()).rejects.toThrow();
});

it("aggregates bound allocations while preserving separate capture totals", async () => {
  const result = await setup().read();
  expect(result.refundAllocation).toEqual({ orderMinor: 200n, tipMinor: 0n, unallocatedMinor: 0n });
  expect(result.capturedMinor).toBe(3390n);
});
it("rejects refund tip allocations exceeding that payment even when another capture has tips", async () => {
  mock.refund.mockResolvedValue({
    confirmedMinor: 100n,
    pendingMinor: 0n,
    unsentMinor: 0n,
    confirmedOrderAllocationMinor: 0n,
    confirmedTipMinor: 100n,
    unallocatedConfirmedMinor: 0n,
    unallocatedCompensationMinor: 0n,
    snapshotDigest: hash,
  });
  await expect(setup().read()).rejects.toThrow();
});

function fullCompensation(confirmedMinor = 1130n, unallocatedCompensationMinor = 1130n) {
  mock.load.mockResolvedValue({ ...position(), attempts: [attempts[0]], capturedMinor: 1130n });
  mock.refund.mockResolvedValue({
    confirmedMinor,
    pendingMinor: 0n,
    unsentMinor: 0n,
    confirmedOrderAllocationMinor: 0n,
    confirmedTipMinor: 0n,
    unallocatedConfirmedMinor: confirmedMinor,
    unallocatedCompensationMinor,
    snapshotDigest: hash,
  });
}
it("derives full confirmed compensation components only from its exact original capture", async () => {
  fullCompensation();
  const result = await setup().read();
  expect(result.refundAllocation).toEqual({
    orderMinor: 1030n,
    tipMinor: 100n,
    unallocatedMinor: 0n,
  });
  expect(result.capturedMinor).toBe(1130n);
  expect(result.confirmedRefundMinor).toBe(1130n);
  expect(result.netCapturedMinor).toBe(0n);
});
it("completes only residual compensation after fully bound ordinary refund components", async () => {
  fullCompensation();
  mock.refund.mockResolvedValue({
    confirmedMinor: 1130n,
    pendingMinor: 0n,
    unsentMinor: 0n,
    confirmedOrderAllocationMinor: 200n,
    confirmedTipMinor: 50n,
    unallocatedConfirmedMinor: 880n,
    unallocatedCompensationMinor: 880n,
    snapshotDigest: hash,
  });
  expect((await setup().read()).refundAllocation).toEqual({
    orderMinor: 1030n,
    tipMinor: 100n,
    unallocatedMinor: 0n,
  });
});
it("keeps partial compensation and unproven ordinary allocation unresolved", async () => {
  fullCompensation(500n, 500n);
  expect((await setup().read()).refundAllocation.unallocatedMinor).toBe(500n);
  fullCompensation(1130n, 1000n);
  expect((await setup().read()).refundAllocation.unallocatedMinor).toBe(1130n);
});
it("rejects compensation provenance exceeding the unallocated total", async () => {
  fullCompensation(500n, 600n);
  await expect(setup().read()).rejects.toThrow();
});

// WP-2423 (B759): a card-machine payment is a capture of the Order too, and its refunds count.
const machinePayment = (n: number, order: bigint, tip: bigint) => ({
  tenantReference: scope.tenantReference,
  brandReference: scope.brandReference,
  storeReference: scope.storeReference,
  cardMachinePaymentReference: id(n),
  paymentIntentReference: id(n + 1),
  paymentAttemptReference: id(n + 2),
  orderReference: query.orderReference,
  orderBatchReference: id(n + 3),
  environment: "Test",
  recordedAt: at,
  preparation: {
    orderAllocation: { amountMinor: order },
    tip: { amountMinor: tip },
    total: { amountMinor: order + tip },
  },
});
const machineRefund = (
  n: number,
  payment: number,
  sourceKind: string,
  amountMinor: bigint,
  recordedAt = at,
) => ({
  cardMachineRefundReference: id(n),
  cardMachinePaymentReference: id(payment),
  orderReference: query.orderReference,
  sourceKind,
  amountMinor,
  recordedAt,
});
const noRefund = {
  confirmedMinor: 0n,
  pendingMinor: 0n,
  unsentMinor: 0n,
  confirmedOrderAllocationMinor: 0n,
  confirmedTipMinor: 0n,
  unallocatedConfirmedMinor: 0n,
  unallocatedCompensationMinor: 0n,
  snapshotDigest: hash,
};
function onlineOnlyRefunds() {
  mock.load.mockResolvedValue({ ...position(), attempts: [], capturedMinor: 0n });
}
it("B759: counts a served card-machine round as paid (order and tip), online fields unchanged", async () => {
  onlineOnlyRefunds();
  mock.refund.mockResolvedValue(noRefund);
  mock.machine.mockResolvedValue([{ payment: machinePayment(60, 1887n, 167n), refunds: [] }]);
  const result = await setup().read();
  expect(result.capturedMinor).toBe(0n);
  expect(result.settlement).toEqual({
    capturedMinor: 2054n,
    capturedOrderAllocationMinor: 1887n,
    capturedTipMinor: 167n,
    confirmedRefundMinor: 0n,
    pendingRefundMinor: 0n,
    unsentRefundMinor: 0n,
    unrecordedMachineRefundMinor: 0n,
    refundAllocation: { orderMinor: 0n, tipMinor: 0n, unallocatedMinor: 0n },
  });
  expect(mock.refund.mock.calls[0]?.[1]).toMatchObject({
    paymentTransactionReference: id(60),
    paymentIntentReference: id(61),
    paymentAttemptReference: id(62),
  });
});
it("DEC-DINE-IN-PAY-LATER: a table settlement pays its rounds and tip; cash rounding is not the Order's", async () => {
  onlineOnlyRefunds();
  mock.refund.mockResolvedValue(noRefund);
  mock.machine.mockResolvedValue([]);
  mock.table.mockResolvedValueOnce([
    {
      settlementReference: id(80),
      orderReference: id(4),
      method: "Cash",
      environment: "Test",
      recordedAt: at,
      roundsMinor: 3390n,
      tipMinor: 512n,
      totalMinor: 3900n,
      lines: [
        {
          orderReference: id(4),
          orderBatchReference: id(81),
          roundMinor: 2260n,
          tipMinor: 0n,
          roundingMinor: 0n,
        },
        {
          orderReference: id(4),
          orderBatchReference: id(82),
          roundMinor: 1130n,
          tipMinor: 512n,
          roundingMinor: -2n,
        },
      ],
    },
  ]);
  const result = await setup().read();
  expect(result.settlement).toMatchObject({
    capturedMinor: 3902n,
    capturedOrderAllocationMinor: 3390n,
    capturedTipMinor: 512n,
  });
  expect(result.tableSettlementCaptures.map((c) => c.roundingMinor)).toEqual([0n, -2n]);
});
it("DEC-DINE-IN-PAY-LATER: cash given back counts as refunded, the Order's share first, then the tip", async () => {
  onlineOnlyRefunds();
  mock.refund.mockResolvedValue(noRefund);
  mock.machine.mockResolvedValue([]);
  mock.table.mockResolvedValueOnce([
    {
      settlementReference: id(80),
      orderReference: id(4),
      method: "Cash",
      environment: "Test",
      recordedAt: at,
      roundsMinor: 3390n,
      tipMinor: 512n,
      totalMinor: 3900n,
      lines: [
        {
          orderReference: id(4),
          orderBatchReference: id(81),
          roundMinor: 3390n,
          tipMinor: 512n,
          roundingMinor: -2n,
        },
      ],
    },
  ]);
  mock.cashRefunds.mockResolvedValueOnce([
    {
      cashRefundReference: id(90),
      settlementReference: id(80),
      amountMinor: 3500n,
      recordedAt: at,
    },
  ]);
  const result = await setup().read();
  expect(result.settlement.confirmedRefundMinor).toBe(3500n);
  expect(result.settlement.refundAllocation).toEqual({
    orderMinor: 3390n,
    tipMinor: 110n,
    unallocatedMinor: 0n,
  });
  // Batch 74: the table's cash as the drawer moved it — $39.00 taken (rounding included).
  expect(result.tenders.cash).toEqual({
    takenMinor: 3900n,
    refundedMinor: 3500n,
    refundPendingMinor: 0n,
  });
});
it("B759: a cancelled card-machine round refunded in full is reversed in full, tip included", async () => {
  onlineOnlyRefunds();
  mock.refund.mockResolvedValue(noRefund);
  mock.machine.mockResolvedValue([
    {
      payment: machinePayment(60, 1887n, 167n),
      refunds: [machineRefund(70, 60, "StaffCancellation", 2054n)],
    },
  ]);
  const result = await setup().read();
  expect(result.settlement.confirmedRefundMinor).toBe(2054n);
  expect(result.settlement.refundAllocation).toEqual({
    orderMinor: 1887n,
    tipMinor: 167n,
    unallocatedMinor: 0n,
  });
});
it("B759: ordinary refunds on the machine come from the ordinary owner, never twice", async () => {
  onlineOnlyRefunds();
  mock.refund.mockResolvedValue({
    ...noRefund,
    confirmedMinor: 537n,
    confirmedOrderAllocationMinor: 537n,
  });
  mock.machine.mockResolvedValue([
    {
      payment: machinePayment(60, 537n, 0n),
      refunds: [machineRefund(70, 60, "OrdinaryRefund", 537n)],
    },
  ]);
  const result = await setup().read();
  expect(result.settlement.confirmedRefundMinor).toBe(537n);
  expect(result.settlement.refundAllocation.orderMinor).toBe(537n);
});
it("WP-2423 M16: a card-machine refund not yet made on the machine is to record, never 'not sent'", async () => {
  onlineOnlyRefunds();
  mock.refund.mockResolvedValue({ ...noRefund, pendingMinor: 537n, unsentMinor: 537n });
  mock.machine.mockResolvedValue([{ payment: machinePayment(60, 537n, 0n), refunds: [] }]);
  const result = await setup().read();
  expect(result.settlement.pendingRefundMinor).toBe(537n);
  expect(result.settlement.unrecordedMachineRefundMinor).toBe(537n);
  expect(result.settlement.unsentRefundMinor).toBe(0n);
  expect(result.cardMachineCaptures[0]?.unrecordedRefundMinor).toBe(537n);
});
it("B759: item cancellation refunds are the order's; refunds recorded later are not yet counted", async () => {
  onlineOnlyRefunds();
  mock.refund.mockResolvedValue(noRefund);
  mock.machine.mockResolvedValue([
    {
      payment: machinePayment(60, 1000n, 100n),
      refunds: [
        machineRefund(70, 60, "ItemCancellation", 400n),
        machineRefund(71, 60, "StaffCancellation", 700n, "2026-09-20T00:00:01.000Z"),
      ],
    },
  ]);
  const result = await setup().read();
  expect(result.settlement.confirmedRefundMinor).toBe(400n);
  expect(result.settlement.refundAllocation).toEqual({
    orderMinor: 400n,
    tipMinor: 0n,
    unallocatedMinor: 0n,
  });
});
it("B759: rejects a card-machine payment of another environment or refunds above it", async () => {
  onlineOnlyRefunds();
  mock.refund.mockResolvedValue(noRefund);
  mock.machine.mockResolvedValue([
    { payment: { ...machinePayment(60, 1000n, 0n), environment: "Live" }, refunds: [] },
  ]);
  await expect(setup().read()).rejects.toThrow("ORDER_FINANCIAL_POSITION_UNAVAILABLE");
  mock.machine.mockResolvedValue([
    {
      payment: machinePayment(60, 1000n, 0n),
      refunds: [machineRefund(70, 60, "StaffCancellation", 1001n)],
    },
  ]);
  await expect(setup().read()).rejects.toThrow("ORDER_FINANCIAL_POSITION_UNAVAILABLE");
});
// WP-2423 M52/M131: a counter cash payment gives cash back in whole nickels; the Order's amounts
// never count the rounding, and once the drawer gave back all the cash it took the Order is
// refunded in full.
const cashPayment = (n: number, order: bigint, tip: bigint, roundingMinor: bigint) => ({
  ...machinePayment(n, order, tip),
  slipReference: null,
  cash: { roundingMinor, tenderedMinor: order + tip + roundingMinor, changeMinor: 0n },
});
it("M52: a cancelled cash order rounded down is refunded in full though the drawer gave back 2 cents less", async () => {
  onlineOnlyRefunds();
  mock.refund.mockResolvedValue(noRefund);
  // $22.47 paid as $22.45 cash; the cancellation gives back the $22.45 the drawer took.
  mock.machine.mockResolvedValue([
    {
      payment: cashPayment(60, 2047n, 200n, -2n),
      refunds: [machineRefund(70, 60, "StaffCancellation", 2245n)],
    },
  ]);
  const result = await setup().read();
  expect(result.settlement.confirmedRefundMinor).toBe(2247n);
  expect(result.settlement.refundAllocation).toEqual({
    orderMinor: 2047n,
    tipMinor: 200n,
    unallocatedMinor: 0n,
  });
});
it("M52: a dish refunded in cash, then the rest cancelled, leaves no few cents of the Order open", async () => {
  onlineOnlyRefunds();
  // $4.38 of dishes went back as $4.40; the cancellation then gave back the $18.05 left.
  mock.refund.mockResolvedValue({
    ...noRefund,
    confirmedMinor: 438n,
    confirmedOrderAllocationMinor: 438n,
  });
  mock.machine.mockResolvedValue([
    {
      payment: cashPayment(60, 2047n, 200n, -2n),
      refunds: [
        machineRefund(70, 60, "OrdinaryRefund", 440n),
        machineRefund(71, 60, "StaffCancellation", 1805n),
      ],
    },
  ]);
  const result = await setup().read();
  expect(result.settlement.confirmedRefundMinor).toBe(2247n);
  expect(result.settlement.pendingRefundMinor).toBe(0n);
  expect(result.settlement.refundAllocation).toEqual({
    orderMinor: 2047n,
    tipMinor: 200n,
    unallocatedMinor: 0n,
  });
});
it("M52: cash rounding handed back beyond the Order's amount is not a refund of the Order", async () => {
  onlineOnlyRefunds();
  mock.refund.mockResolvedValue({
    ...noRefund,
    confirmedMinor: 437n,
    confirmedOrderAllocationMinor: 437n,
  });
  // $22.43 paid as $22.45: $4.37 went back as $4.35, the cancellation gave back $18.10.
  mock.machine.mockResolvedValue([
    {
      payment: cashPayment(60, 2043n, 200n, 2n),
      refunds: [
        machineRefund(70, 60, "OrdinaryRefund", 435n),
        machineRefund(71, 60, "StaffCancellation", 1810n),
      ],
    },
  ]);
  const result = await setup().read();
  expect(result.settlement.confirmedRefundMinor).toBe(2243n);
  expect(result.settlement.refundAllocation.unallocatedMinor).toBe(0n);
});
it("M52: a cash payment with refunds still in the drawer counts what each refund gave the Order", async () => {
  onlineOnlyRefunds();
  mock.refund.mockResolvedValue({
    ...noRefund,
    confirmedMinor: 438n,
    confirmedOrderAllocationMinor: 438n,
  });
  mock.machine.mockResolvedValue([
    {
      payment: cashPayment(60, 2047n, 200n, -2n),
      refunds: [machineRefund(70, 60, "OrdinaryRefund", 440n)],
    },
  ]);
  const result = await setup().read();
  expect(result.settlement.confirmedRefundMinor).toBe(438n);
});
// Batch 74 (v15 b73 live, DEMO Store 2 order 10): a table paid round 1 on the phone ($5.37), round
// 2 on the card machine ($8.90) and round 3 in cash ($7.77 taken as $7.75). Every tender is said
// apart as the money moved, so no reader sets the drawer's or the machine's refunds against the
// online payment, and the cash given back is the $7.75 the drawer gave, not the Order's $7.77.
it("batch 74: a table paid on the phone, the card machine and in cash says each tender apart", async () => {
  mock.load.mockResolvedValue({
    ...position(),
    attempts: [{ ...attempts[0], totalMinor: "537", orderAllocationMinor: "537", tipMinor: "0" }],
    capturedMinor: 537n,
  });
  const onlineRefunded = { ...noRefund, confirmedMinor: 537n, unallocatedConfirmedMinor: 537n };
  const machine = (cardRefunded: boolean) => [
    {
      payment: machinePayment(60, 735n, 155n),
      refunds: cardRefunded ? [machineRefund(70, 60, "StaffCancellation", 890n)] : [],
    },
    {
      payment: cashPayment(80, 735n, 42n, -2n),
      refunds: [machineRefund(71, 80, "StaffCancellation", 775n)],
    },
  ];
  // The phone round refunded online; then the cash given back; the card refund still to make.
  mock.refund.mockImplementation(
    async (_tx: unknown, input: { paymentTransactionReference: string }) =>
      input.paymentTransactionReference === id(13) ? onlineRefunded : noRefund,
  );
  mock.machine.mockResolvedValue(machine(false));
  const afterCash = await setup().read();
  // The Order's settlement figures are unchanged (the Order's amounts, cash rounding left out).
  expect(afterCash.settlement.confirmedRefundMinor).toBe(537n + 777n);
  expect(afterCash.tenders).toEqual({
    online: { takenMinor: 537n, refundedMinor: 537n, refundPendingMinor: 0n },
    cardMachine: { takenMinor: 890n, refundedMinor: 0n, refundPendingMinor: 0n },
    cash: { takenMinor: 775n, refundedMinor: 775n, refundPendingMinor: 0n },
  });
  mock.machine.mockResolvedValue(machine(true));
  const afterCard = await setup().read();
  expect(afterCard.tenders.cardMachine).toEqual({
    takenMinor: 890n,
    refundedMinor: 890n,
    refundPendingMinor: 0n,
  });
  // What all three tenders took and gave back: $22.02 each way.
  const ways = Object.values(afterCard.tenders);
  expect(ways.reduce((sum, way) => sum + way.takenMinor, 0n)).toBe(2202n);
  expect(ways.reduce((sum, way) => sum + way.refundedMinor, 0n)).toBe(2202n);
});
it("batch 74: a cash refund still to give back is what the drawer will hand over for it", async () => {
  onlineOnlyRefunds();
  // $4.38 asked back from a cash payment the drawer took as $22.45: it goes back as $4.40.
  mock.refund.mockResolvedValue({ ...noRefund, pendingMinor: 438n });
  mock.machine.mockResolvedValue([{ payment: cashPayment(60, 2047n, 200n, -2n), refunds: [] }]);
  expect((await setup().read()).tenders.cash).toEqual({
    takenMinor: 2245n,
    refundedMinor: 0n,
    refundPendingMinor: 440n,
  });
});
