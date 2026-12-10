import { beforeEach, describe, expect, it, vi } from "vitest";

const kitchen = vi.hoisted(() => ({
  work: [] as {
    ticketReference: string;
    orderReference: string;
    workItemReference: string;
    orderItemReference: string;
  }[][],
  steps: [] as { lines: { workItemReference: string; idempotencyKey: string }[]; actor: string }[],
  refuse: false,
}));
const ordering = vi.hoisted(() => ({ marks: [] as unknown[], since: [] as string[] }));

vi.mock("@rms/kitchen", async (original) => ({
  ...(await original<typeof import("@rms/kitchen")>()),
  listKitchenBatchUnfinishedWork: vi.fn(async () => kitchen.work.shift() ?? []),
  runKitchenWorkStepChunk: vi.fn(
    async (
      ports: { actorReference: string },
      input: { lines: { workItemReference: string; idempotencyKey: string }[] },
    ) => {
      kitchen.steps.push({ lines: input.lines, actor: ports.actorReference });
      return {
        occurredAt: "2026-11-30T20:00:00.000Z",
        lines: input.lines.map((line) => ({
          ...line,
          outcome: kitchen.refuse ? "Refused" : "Finished",
        })),
      };
    },
  ),
}));
vi.mock("@rms/ordering", async (original) => ({
  ...(await original<typeof import("@rms/ordering")>()),
  // As Ordering's read: oldest first (recordedAt, then round), at most `limit`, after `after`.
  listPaperOrderHandovers: vi.fn(
    async (
      _tx: unknown,
      _scope: unknown,
      query: {
        recordedSince: string;
        limit: number;
        after?: { recordedAt: string; orderBatchReference: string };
      },
    ) => {
      ordering.since.push(query.recordedSince);
      const key = (value: { recordedAt: string; orderBatchReference: string }) =>
        value.recordedAt + "|" + value.orderBatchReference;
      return (ordering.marks as { recordedAt: string; orderBatchReference: string }[])
        .filter((value) => query.after === undefined || key(value) > key(query.after))
        .sort((a, b) => (key(a) < key(b) ? -1 : 1))
        .slice(0, query.limit);
    },
  ),
}));

import {
  createPaperHandoverFollowThrough,
  derivePaperHandoverReference,
} from "./paper-handover-follow-through.js";
import { splitPaperHandover } from "./merchant-paper-order-handover.js";

const ref = (n: number) => "0190fa3a-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const mark = (type: "Pickup" | "DineIn", n: number) => ({
  orderReference: ref(n),
  orderBatchReference: ref(n + 1),
  orderType: type,
  handedOverAt: "2026-11-30T18:00:00.000Z",
  actorReference: ref(99),
  recordedAt: "2026-11-30T19:55:00.000Z",
});
const item = (n: number, order = 10) => ({
  ticketReference: ref(50),
  orderReference: ref(order),
  workItemReference: ref(200 + n),
  orderItemReference: ref(300 + n),
});

function follow(options: { allowed?: boolean; handOver?: unknown; serve?: unknown } = {}) {
  const transactions = { run: vi.fn(async (work: (tx: unknown) => Promise<unknown>) => work({})) };
  return {
    transactions,
    follow: createPaperHandoverFollowThrough({
      scope: { tenantReference: ref(1), brandReference: ref(2), storeReference: ref(3) },
      transactions: transactions as never,
      now: () => "2026-11-30T20:00:00.000Z",
      authorize: async () => options.allowed ?? true,
      kitchen: { validateTicketSource: async () => true } as never,
      ...(options.handOver === undefined ? {} : { handOver: options.handOver as never }),
      ...(options.serve === undefined ? {} : { serve: options.serve as never }),
    }),
  };
}

beforeEach(() => {
  kitchen.work = [];
  kitchen.steps = [];
  kitchen.refuse = false;
  ordering.marks = [];
  ordering.since = [];
});

describe("paper orders already handed over are finished from Ordering's fact (WP-2423 batch 70 review, G5)", () => {
  it("the send carries the slip's time only for a paper order, and only in its own shape", () => {
    const at = "2026-11-30T18:00:00.000Z";
    expect(splitPaperHandover({ recordedAfterOutage: true, lines: [] })).toEqual({
      command: { recordedAfterOutage: true, lines: [] },
      handedOverAt: null,
    });
    expect(
      splitPaperHandover({ recordedAfterOutage: true, paperHandedOver: { handedOverAt: at } }),
    ).toEqual({ command: { recordedAfterOutage: true }, handedOverAt: at });
    for (const body of [
      { recordedAfterOutage: false, paperHandedOver: { handedOverAt: at } },
      { recordedAfterOutage: true, paperHandedOver: { handedOverAt: "2026-11-30" } },
      { recordedAfterOutage: true, paperHandedOver: { handedOverAt: at, by: "x" } },
      { recordedAfterOutage: true, paperHandedOver: null },
    ])
      expect(splitPaperHandover(body)).toBeUndefined();
  });

  it("finishes every unfinished dish of the round in the name of the staff member who said so, then hands the counter order over", async () => {
    ordering.marks = [mark("Pickup", 10)];
    kitchen.work = [[item(1), item(2)], []];
    const handOver = vi.fn(async () => "Done");
    const { follow: run } = follow({ handOver });
    expect(await run.runOnce({ limit: 50 })).toEqual({ followed: 1, done: 1 });
    // The marks of the last day are followed.
    expect(ordering.since).toEqual(["2026-11-29T20:00:00.000Z"]);
    expect(kitchen.steps).toHaveLength(1);
    expect(kitchen.steps[0]?.actor).toBe(ref(99));
    expect(kitchen.steps[0]?.lines.map((line) => line.workItemReference)).toEqual([
      ref(201),
      ref(202),
    ]);
    // The same dish is the same step every time (a retry records nothing twice).
    expect(kitchen.steps[0]?.lines[0]?.idempotencyKey).toBe(
      derivePaperHandoverReference("KitchenFinish", ref(11) + ":" + ref(201)),
    );
    expect(handOver).toHaveBeenCalledWith({}, ordering.marks[0]);
  });

  it("waits for the kitchen before Pickup, and serves a table round one dish per step", async () => {
    ordering.marks = [mark("DineIn", 20)];
    kitchen.work = [[]];
    const serve = vi
      .fn()
      .mockResolvedValueOnce("Progress")
      .mockResolvedValueOnce("Progress")
      .mockResolvedValueOnce("Done");
    const { follow: run } = follow({ serve });
    expect(await run.runOnce({ limit: 50 })).toEqual({ followed: 1, done: 1 });
    expect(serve).toHaveBeenCalledTimes(3);
    expect(kitchen.steps).toHaveLength(0);
  });

  it("leaves a round the kitchen refuses to staff, and never hands it over", async () => {
    ordering.marks = [mark("Pickup", 10)];
    kitchen.work = [[item(1)]];
    kitchen.refuse = true;
    const handOver = vi.fn(async () => "Done");
    const { follow: run } = follow({ handOver });
    expect(await run.runOnce({ limit: 50 })).toEqual({ followed: 1, done: 0 });
    expect(handOver).not.toHaveBeenCalled();
  });

  it("refuses dishes of another order, and does nothing once the pilot binding has ended", async () => {
    ordering.marks = [mark("Pickup", 10)];
    kitchen.work = [[item(1, 77)]];
    const handOver = vi.fn(async () => "Done");
    expect(await follow({ handOver }).follow.runOnce({ limit: 50 })).toEqual({
      followed: 1,
      done: 0,
    });
    expect(kitchen.steps).toHaveLength(0);
    expect(handOver).not.toHaveBeenCalled();
    const ended = follow({ allowed: false, handOver });
    expect(await ended.follow.runOnce({ limit: 50 })).toEqual({ followed: 0, done: 0 });
    expect(ended.transactions.run).not.toHaveBeenCalled();
  });

  it("follows every mark of a busy outage: finished ones never keep a newer one waiting (batch 70 final check)", async () => {
    // 60 marks already finished (handed over), then one more entered: more than a page.
    const finishedMarks = Array.from({ length: 60 }, (_, n) => ({
      ...mark("Pickup", 1000 + n * 2),
      recordedAt: new Date(Date.parse("2026-11-30T19:00:00.000Z") + n * 1000).toISOString(),
    }));
    const newest = { ...mark("Pickup", 5000), recordedAt: "2026-11-30T19:59:00.000Z" };
    ordering.marks = finishedMarks;
    const handOver = vi.fn(async () => "Done");
    const { follow: run } = follow({ handOver });
    // The first cycle finishes all 60, a page of 50 and then the rest.
    expect(await run.runOnce({ limit: 50 })).toEqual({ followed: 60, done: 60 });
    expect(ordering.since).toHaveLength(2);
    ordering.marks = [...finishedMarks, newest];
    handOver.mockClear();
    // The next cycle reaches the newest mark, and the finished ones are not followed again.
    expect(await run.runOnce({ limit: 50 })).toEqual({ followed: 1, done: 1 });
    expect(handOver.mock.calls.map((call) => (call as unknown[])[1])).toEqual([newest]);
  });

  it("a failure is reported, the next order is still followed, and the cycle fails with the first", async () => {
    ordering.marks = [mark("Pickup", 10), mark("Pickup", 30)];
    kitchen.work = [[], []];
    const failure = new Error("busy");
    const handOver = vi.fn().mockRejectedValueOnce(failure).mockResolvedValueOnce("Done");
    const reported: unknown[] = [];
    await expect(
      follow({ handOver }).follow.runOnce({ limit: 50, onFailure: (e) => reported.push(e) }),
    ).rejects.toBe(failure);
    expect(handOver).toHaveBeenCalledTimes(2);
    expect(reported).toEqual([failure]);
  });
});
