import { beforeEach, expect, it, vi } from "vitest";

// DEC-PAYMENT-START-FAILURE-ALERT (runbook gap G14): a guest's table payment the provider did not
// start is recorded (when, and the provider's normalized answer), so the Store's alert board can
// tell staff that phone payments keep failing. The guest's answer never changes because of it.
const m = vi.hoisted(() => ({
  bill: null as unknown,
  recorded: [] as { scope: unknown; input: Record<string, unknown> }[],
  recordFails: false,
}));
vi.mock("@rms/payment", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@rms/payment")>()),
  createPostgresDiningTableSettlementStore: () => ({
    listOnlinePaymentsByOrders: async () => [],
    listOnlineRefundsByOrders: async () => [],
  }),
  recordDiningTableOnlinePaymentStartFailure: async (
    _tx: unknown,
    scope: unknown,
    input: Record<string, unknown>,
  ) => {
    if (m.recordFails) throw new Error("database unavailable");
    m.recorded.push({ scope, input });
  },
}));
vi.mock("./merchant-dining-table-checkout.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./merchant-dining-table-checkout.js")>()),
  readDiningTableBill: async () => m.bill,
}));
const { createDiningTableOnlinePayments } = await import("./dining-table-online-payment.js");

const id = (n: number) => "01909988-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const scope = { tenantReference: id(10), brandReference: id(11), storeReference: id(12) };

beforeEach(() => {
  m.recorded = [];
  m.recordFails = false;
  m.bill = {
    diningSessionReference: id(1),
    orderReference: id(2),
    sessionPhase: "Closing",
    paymentTiming: "PayLater",
    consistent: true,
    rounds: [{ orderBatchReference: id(3), paid: false, totalMinor: "2825" }],
    owed: { subtotalMinor: "2500", taxMinor: "325", totalMinor: "2825" },
    split: null,
    settlement: null,
    writeOff: null,
    guestChoices: null,
    waitingRounds: [],
    tips: { enabled: false, tierPercents: [] },
    settlementRecord: null,
    splitPlanRecord: null,
  };
});

function payments(createIntent: () => Promise<unknown>) {
  return createDiningTableOnlinePayments({
    scope,
    providerAccountReference: id(13),
    environment: "Test",
    provider: { createIntent, retrieveIntent: vi.fn(), cancelIntent: vi.fn() } as never,
    transactions: { run: async (work) => work({} as never) },
    now: () => "2026-11-30T18:05:00.123Z",
    nextReference: () => id(20),
  });
}
const start = (createIntent: () => Promise<unknown>) =>
  payments(createIntent).start(
    { diningSessionReference: id(1), guestSessionReference: id(30), allowed: async () => true },
    { operationReference: id(40), tip: { kind: "None" } },
  );
const failure = (code: string) => async () => ({
  kind: "Failure",
  code,
  retryDisposition: "Unknown",
  safeReasonCode: "STRIPE_RESULT_UNRESOLVED",
});

it("records a start the provider did not create, with its answer only, and still answers unavailable", async () => {
  await expect(start(failure("Unknown"))).rejects.toMatchObject({
    code: "TABLE_ONLINE_PAYMENT_UNAVAILABLE",
  });
  expect(m.recorded).toEqual([
    {
      scope,
      input: {
        startFailureReference: id(20),
        failureCode: "Unknown",
        occurredAt: "2026-11-30T18:05:00.123Z",
      },
    },
  ]);
  // No amount, guest, table or order goes with it.
  expect(Object.keys(m.recorded[0]?.input ?? {}).sort()).toEqual([
    "failureCode",
    "occurredAt",
    "startFailureReference",
  ]);
  await expect(start(failure("RateLimited"))).rejects.toMatchObject({
    code: "TABLE_ONLINE_PAYMENT_UNAVAILABLE",
  });
  expect(m.recorded.at(-1)?.input.failureCode).toBe("RateLimited");
});

it("records a provider call that ended with no answer, and the caller sees the same error", async () => {
  const lost = new Error("socket hang up");
  await expect(
    start(async () => {
      throw lost;
    }),
  ).rejects.toBe(lost);
  expect(m.recorded.map((entry) => entry.input.failureCode)).toEqual(["NoAnswer"]);
});

it("does not count a card the bank declined: that is the guest's, not the Store's", async () => {
  await expect(start(failure("Declined"))).rejects.toMatchObject({
    code: "TABLE_ONLINE_PAYMENT_UNAVAILABLE",
  });
  expect(m.recorded).toEqual([]);
});

it("answers the guest the same when the record itself cannot be written", async () => {
  m.recordFails = true;
  await expect(start(failure("Unavailable"))).rejects.toMatchObject({
    code: "TABLE_ONLINE_PAYMENT_UNAVAILABLE",
  });
});

it("records nothing for a refusal that is not the provider's (the bill was not checking out)", async () => {
  m.bill = { ...(m.bill as object), sessionPhase: "Active" };
  const createIntent = vi.fn(failure("Unavailable"));
  await expect(start(createIntent)).rejects.toMatchObject({
    code: "TABLE_ONLINE_PAYMENT_NOT_CHECKING_OUT",
  });
  expect(createIntent).not.toHaveBeenCalled();
  expect(m.recorded).toEqual([]);
});
