import { expect, it, vi } from "vitest";
import {
  kitchenReadsDue,
  loadTableKitchenFacts,
  loadTableOrderFacts,
  mergeKitchenFacts,
  prepareServeAllReadyForSession,
  SERVED_TABLE_REREAD_MS,
  sessionOrderReferences,
} from "./table-order-facts.js";
import { listFactsOf } from "./DiningSessionWorkspace.js";
import { CURRENT_ORDER_REFS, currentOrderQueueFixture } from "./current-order-queue.fixtures.js";
import { tableNeed } from "./table-needs.js";
import { serveReadySummary } from "./dining-serve-ready.js";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Cache-Control": "no-store", "Content-Type": "application/json" },
  });
const id = (n: number) => "018f7600-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const progress = (orderReference: string, phases: readonly string[]) => ({
  tableLabel: "SBC 1 (TEST)",
  orderReference,
  observedAt: "2026-11-13T12:00:00.000Z",
  items: phases.map((phase, index) => ({
    orderItemReference: id(700 + index),
    displayName: "Beef noodles (TEST)",
    batchSequence: index + 1,
    itemOrdinal: 1,
    orderBatchReference: id(800 + index),
    phase,
    orderedQuantity: 1,
    deliveredQuantity: phase === "Fulfilled" ? 1 : 0,
    remainingQuantity: phase === "Fulfilled" ? 0 : 1,
    itemServiceVersion: 1,
  })),
  closureStatus: "Open",
  sessionPhase: "Closing",
  diningSessionReference: id(900),
  closureVersion: 0,
  currentOrderVersion: 4,
  orderVersion: 4,
  sessionVersion: 3,
  tableAssignmentVersion: 2,
  phase: "Accepted",
});
const csrf = "a".repeat(43);

// v15 b12 live (SBC 1): a table comped to $0 with 3 dishes ready read "Nothing to pay · close
// when the guests leave" and offered no Serve all, while the table's own Mark served showed them.
it("b13: a table checking out is said from its own serving progress, so ready dishes offer Serve all", async () => {
  const table = CURRENT_ORDER_REFS.awaitingAcceptance;
  const fetcher = vi.fn(async (_path: RequestInfo | URL, init?: RequestInit) =>
    json(
      progress(JSON.parse(String(init?.body)).orderReference as string, [
        "Ready",
        "Ready",
        "Ready",
      ]),
    ),
  );
  const kitchen = await loadTableKitchenFacts([table], csrf, new AbortController().signal, fetcher);
  expect(kitchen.get(table)).toEqual({ readyToServe: 3, inKitchen: false, allServed: false });
  const closing = {
    tableReference: id(1),
    stableLabel: "SBC 1 (TEST)",
    areaCode: "MAIN",
    capacity: 4,
    lifecycle: "Published",
    operationalState: "Available",
    blockReasonCode: null,
    aggregateVersion: 1,
    currentDiningSessionReference: id(900),
    elapsedMinutes: 30,
    qrCodeValidUntil: "2027-01-01T00:00:00.000Z",
    paymentTiming: "PayLater",
    staffRoundsAwaitingPayment: [],
    guestRoundsAwaitingPayment: [],
    roundsAwaitingAcceptance: [],
    session: { phase: "Closing", version: 3, orderReference: table },
    staffCall: null,
  } as const;
  // The queue said nothing is ready and the bill says nothing is to pay: the progress stands.
  const queued = new Map([
    [
      table,
      { readyToServe: 0, inKitchen: false, allServed: true, bill: { totalMinor: "0", paid: null } },
    ],
  ]);
  const facts = listFactsOf(closing, queued, new Map(), 1, kitchen);
  expect(facts).toMatchObject({ readyToServe: 3, bill: { totalMinor: "0" } });
  const need = tableNeed(closing, facts, Date.parse("2026-11-13T12:00:00.000Z"));
  expect(need.step).toBe("ServeAll");
  // Before the queue or the bill answered, dishes at the pass are said already.
  expect(listFactsOf(closing, new Map(), new Map(), 0, kitchen)).toMatchObject({ readyToServe: 3 });
  // Nothing ready: still "Checking the bill" until the bill is read.
  const none = new Map([[table, { readyToServe: 0, inKitchen: false, allServed: true }]]);
  expect(listFactsOf(closing, new Map(), new Map(), 0, none)).toBeNull();
});

it("b13: a table's Order the queue pages did not bring is read on its own; one that can't be read stays unsaid", async () => {
  const missing = id(42);
  const fetcher = vi.fn(async (path: RequestInfo | URL) =>
    String(path) === "/merchant/dining/order-progress"
      ? json(progress(missing, ["Ready", "Fulfilled"]))
      : json({ ...currentOrderQueueFixture(), items: [] }),
  );
  const facts = await loadTableOrderFacts([missing], new AbortController().signal, fetcher, {
    csrf,
  });
  expect(facts.get(missing)).toEqual({
    readyToServe: 1,
    inKitchen: false,
    allServed: false,
    bill: null,
  });
  const failing = vi.fn(async (path: RequestInfo | URL) =>
    String(path) === "/merchant/dining/order-progress"
      ? json({ error: "retry_later" }, 503)
      : json({ ...currentOrderQueueFixture(), items: [] }),
  );
  const none = await loadTableOrderFacts([missing], new AbortController().signal, failing, {
    csrf,
  });
  expect(none.size).toBe(0);
  // Without the table's own reads (an older caller), only the queue is read.
  const queueOnly = vi.fn(async () => json({ ...currentOrderQueueFixture(), items: [] }));
  await loadTableOrderFacts([missing], new AbortController().signal, queueOnly);
  expect(queueOnly).toHaveBeenCalledTimes(1);
});

// b13 review: on a busy host one table's own read fails; its Serve all must not vanish for a poll.
it("b13: a table whose own serving read failed keeps what was read before", async () => {
  const [ready, other] = [id(51), id(52)];
  const previous = new Map([
    [ready, { readyToServe: 3, inKitchen: false, allServed: false }],
    [other, { readyToServe: 0, inKitchen: true, allServed: false }],
    [id(53), { readyToServe: 1, inKitchen: false, allServed: false }],
  ]);
  const fetcher = vi.fn(async (_path: RequestInfo | URL, init?: RequestInit) => {
    const order = JSON.parse(String(init?.body)).orderReference as string;
    return order === ready ? json({ error: "retry_later" }, 503) : json(progress(order, ["Ready"]));
  });
  const found = await loadTableKitchenFacts(
    [ready, other],
    csrf,
    new AbortController().signal,
    fetcher,
  );
  expect(found.has(ready)).toBe(false);
  const merged = mergeKitchenFacts(previous, found, [ready, other]);
  // The failed table keeps its 3 dishes at the pass; the one read now says what it read.
  expect(merged.get(ready)).toEqual({ readyToServe: 3, inKitchen: false, allServed: false });
  expect(merged.get(other)).toEqual({ readyToServe: 1, inKitchen: false, allServed: false });
  // A table no longer checking out is dropped.
  expect(merged.has(id(53))).toBe(false);
});

// b13 review (load): a table at checkout with every dish served is not read on its own each poll.
it("b13: a served table checking out is read on its own again only after a while", async () => {
  const done = { readyToServe: 0, inKitchen: false, allServed: true };
  const [served, ready, missing, fresh] = [id(61), id(62), id(63), id(64)];
  const now = Date.parse("2026-11-13T12:00:00.000Z");
  const lastOwn = new Map([
    [served, { at: now - 30_000, facts: done }],
    [ready, { at: now - 30_000, facts: done }],
    [missing, { at: now - 30_000, facts: done }],
  ]);
  const queued = new Map([
    [served, done],
    // The queue now says a dish is at the pass: read it on its own again at once.
    [ready, { readyToServe: 1, inKitchen: false, allServed: false }],
    [fresh, done],
  ]);
  const orders = [served, ready, missing, fresh];
  expect(kitchenReadsDue(orders, lastOwn, queued, now)).toEqual([ready, missing, fresh]);
  expect(kitchenReadsDue(orders, lastOwn, queued, now + SERVED_TABLE_REREAD_MS)).toEqual(orders);
  // The queue's own reads leave out the tables read on their own (never read twice).
  const fetcher = vi.fn(async (path: RequestInfo | URL) =>
    String(path) === "/merchant/dining/order-progress"
      ? json(progress(id(65), ["Ready"]))
      : json({ ...currentOrderQueueFixture(), items: [] }),
  );
  await loadTableOrderFacts([served, id(65)], new AbortController().signal, fetcher, {
    csrf,
    except: new Set([served]),
  });
  expect(
    fetcher.mock.calls.filter(([path]) => String(path) === "/merchant/dining/order-progress"),
  ).toHaveLength(1);
});

// Batch 69 (inventory 2026-11-30): at a merged table the row's Serve all served only the table's
// own Order; the merged table's ready dishes stayed at the pass while staff thought all was served.
const mergedTable = (phase: "Active" | "Closing") =>
  ({
    tableReference: id(61),
    stableLabel: "M1 (TEST)",
    areaCode: "MAIN",
    capacity: 4,
    lifecycle: "Published",
    operationalState: "Available",
    blockReasonCode: null,
    aggregateVersion: 1,
    currentDiningSessionReference: id(960),
    elapsedMinutes: 30,
    qrCodeValidUntil: "2027-01-01T00:00:00.000Z",
    paymentTiming: "PayLater",
    staffRoundsAwaitingPayment: [],
    guestRoundsAwaitingPayment: [],
    roundsAwaitingAcceptance: [],
    session: {
      phase,
      version: 3,
      orderReference: id(62),
      mergedTables: [
        { fromTableLabel: "M2 (TEST)", orderReference: id(63) },
        { fromTableLabel: "M3 (TEST)", orderReference: null },
      ],
    },
    staffCall: null,
  }) as const;

it("batch 69: a merged table's row counts the merged tables' ready dishes and offers Serve all", () => {
  const table = mergedTable("Active");
  expect(sessionOrderReferences(table.session)).toEqual([id(62), id(63)]);
  const queued = new Map([
    [id(62), { readyToServe: 0, inKitchen: false, allServed: true, bill: null }],
    [id(63), { readyToServe: 2, inKitchen: true, allServed: false, bill: null }],
  ]);
  const facts = listFactsOf(table, queued, new Map(), 1);
  expect(facts).toMatchObject({ readyToServe: 2, inKitchen: true, allServed: false });
  const need = tableNeed(table, facts, Date.parse("2026-11-30T12:00:00.000Z"));
  expect(need).toMatchObject({ step: "ServeAll", words: "2 dishes ready to serve" });
  // Both Orders' dishes count; the table is all served only once both are.
  queued.set(id(62), { readyToServe: 1, inKitchen: false, allServed: false, bill: null });
  expect(listFactsOf(table, queued, new Map(), 1)).toMatchObject({ readyToServe: 3 });
  // Checking out, each Order is read from its own serving progress.
  const closing = mergedTable("Closing");
  const kitchen = new Map([
    [id(62), { readyToServe: 0, inKitchen: false, allServed: true }],
    [id(63), { readyToServe: 1, inKitchen: false, allServed: false }],
  ]);
  expect(listFactsOf(closing, new Map(), new Map(), 0, kitchen)).toMatchObject({
    readyToServe: 1,
    bill: null,
  });
});

it("batch 69: Serve all on a merged table serves every Order's ready dishes, and says them together", async () => {
  const sent: { orderReference: string; operationReference: string }[] = [];
  let lose = id(63);
  const fetcher = vi.fn(async (path: RequestInfo | URL, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as {
      orderReference: string;
      operationReference: string;
      lines: { orderItemReference: string }[];
    };
    if (String(path) === "/merchant/dining/order-progress")
      return json(
        progress(
          body.orderReference,
          body.orderReference === id(62) ? ["Ready"] : ["Ready", "Ready"],
        ),
      );
    sent.push({ orderReference: body.orderReference, operationReference: body.operationReference });
    // The merged table's answer is lost once.
    if (body.orderReference === lose) {
      lose = "";
      return json({ error: "retry_later" }, 503);
    }
    return json({
      operationReference: body.operationReference,
      served: body.lines.length,
      alreadyServed: 0,
      changed: 0,
      failed: 0,
      lines: body.lines.map((line) => ({
        orderItemReference: line.orderItemReference,
        outcome: "Served",
      })),
    });
  });
  const serve = prepareServeAllReadyForSession([id(62), id(63)], csrf, fetcher);
  // The table's own dish is served although the merged table's answer was lost.
  expect(await serve.execute()).toMatchObject({
    done: { served: 1 },
    problem: "OutcomeUnknown",
  });
  // Pressed again: only the lost Order goes, as the same request.
  expect(await serve.execute()).toMatchObject({
    done: { served: 3, alreadyServed: 0, changed: 0, failed: 0 },
    problem: null,
  });
  expect(sent.map((entry) => entry.orderReference)).toEqual([id(62), id(63), id(63)]);
  expect(sent[2]?.operationReference).toBe(sent[1]?.operationReference);
});

// Batch 76 (b67 build): one-tap Serve all on a merged table said "All 3 items marked served." while
// the merged table's second round was still in the kitchen: the line counted only what was served.
// It now counts every Order's dishes, as the table's own panel does since batch 67.
it("b76: Serve all on a merged table says how many of all its Orders' dishes are served", async () => {
  const fetcher = vi.fn(async (path: RequestInfo | URL, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as {
      orderReference: string;
      operationReference: string;
      lines: { orderItemReference: string }[];
    };
    if (String(path) === "/merchant/dining/order-progress")
      return json(
        progress(
          body.orderReference,
          // The table's own Order: one dish ready. The merged table's: two ready, one still made.
          body.orderReference === id(62) ? ["Ready"] : ["Ready", "Ready", "InProgress"],
        ),
      );
    return json({
      operationReference: body.operationReference,
      served: body.lines.length,
      alreadyServed: 0,
      changed: 0,
      failed: 0,
      lines: body.lines.map((line) => ({
        orderItemReference: line.orderItemReference,
        outcome: "Served",
      })),
    });
  });
  const outcome = await prepareServeAllReadyForSession([id(62), id(63)], csrf, fetcher).execute();
  expect(outcome).toMatchObject({
    done: { served: 3 },
    problem: null,
    table: { served: 3, ordered: 4 },
  });
  expect(serveReadySummary(outcome.done as NonNullable<typeof outcome.done>, outcome.table)).toBe(
    "3 of 4 items served.",
  );
  // Everything ready and nothing else to make: said as all served, as before.
  const all = vi.fn(async (path: RequestInfo | URL, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as {
      orderReference: string;
      operationReference: string;
      lines: { orderItemReference: string }[];
    };
    if (String(path) === "/merchant/dining/order-progress")
      return json(progress(body.orderReference, ["Ready", "Fulfilled"]));
    return json({
      operationReference: body.operationReference,
      served: body.lines.length,
      alreadyServed: 0,
      changed: 0,
      failed: 0,
      lines: body.lines.map((line) => ({
        orderItemReference: line.orderItemReference,
        outcome: "Served",
      })),
    });
  });
  const whole = await prepareServeAllReadyForSession([id(62), id(63)], csrf, all).execute();
  expect(whole.table).toEqual({ served: 4, ordered: 4 });
  expect(serveReadySummary(whole.done as NonNullable<typeof whole.done>, whole.table)).toBe(
    "All 2 items marked served.",
  );
});
