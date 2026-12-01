import {
  createDiningOrderDeliveryProgress,
  readyToServeQuantity,
  remakingQuantity,
} from "./dining-order-delivery-progress.js";
import { createHash } from "node:crypto";
import type { ConsumerTransaction } from "@bop/eventing";
import {
  createKitchenCustomerStatusPointReads,
  createPostgresKitchenCustomerStatusReader,
  loadKitchenBatchPreparationDecision,
  listOpenKitchenReworkItems,
} from "@rms/kitchen";
import { withOptionalRead } from "./merchant-round-business-date.js";
import {
  readEarlierOpenPickupOrders,
  readEarlierOrdersAtSeatedTables,
  readEarlierOrdersAwaitingPaidAcceptance,
  readEarlierOrdersHoldingStock,
  type EarlierOrderHoldingStock,
} from "./merchant-stock-holding-orders.js";
import {
  acquireOrderDispositionFence,
  createPostgresMerchantOrderIndex,
  createPostgresOrderAcceptanceReader,
  createPostgresOrderCreationQueryStore,
  readOrderCreationQuoteVersion,
  createPostgresOrderExecutionReader,
  createPostgresDiningOrderItemStateReader,
  createPostgresDiningOrderPreparationSource,
  parseOrderingInstant,
  listStoreOrdersWithRoundsSince,
  countStoreOrdersOfBusinessDate,
  createOrderListPointReads,
} from "@rms/ordering";

type Scope = Readonly<{
  tenantReference: string;
  brandReference: string;
  storeReference: string;
  sessionReference: string;
}>;
const unavailable = (): never => {
  throw new Error("MERCHANT_ORDER_QUEUE_UNAVAILABLE");
};

/**
 * Batch 76 (b69 live, Test Merchant 2: 1 paid round waiting, 5 tables still seated from earlier
 * days and ~65 open earlier pickups): which earlier-day Orders the first Orders page lists with
 * today's, in this order: a round sent today, a paid round waiting, a table still seated, stock
 * held, an open pickup. The tables still seated (Dining names at most `limit`) have their own
 * allowance beside `limit` others: sharing the 50, they pushed open pickups off Today, and behind
 * 50 others a seated table fell off itself. What could not be listed (a paid round waiting, stock
 * held or an open pickup; an Order that sent a round today is today's work) is returned to be
 * counted, so the page says how many there are rather than how many fit; those stay on the page of
 * their own day.
 */
export function earlierDayListing(input: {
  readonly carried: readonly string[];
  readonly paidWaiting: readonly string[];
  readonly seated: readonly string[];
  readonly held: readonly string[];
  readonly openPickups: readonly string[];
  readonly limit: number;
}): { readonly listed: readonly string[]; readonly notListed: readonly string[] } {
  const seated = new Set(input.seated);
  const others = new Set(
    [...new Set([...input.carried, ...input.paidWaiting, ...input.held, ...input.openPickups])]
      .filter((reference) => !seated.has(reference))
      .slice(0, input.limit),
  );
  const listed = [
    ...new Set([
      ...input.carried,
      ...input.paidWaiting,
      ...input.seated,
      ...input.held,
      ...input.openPickups,
    ]),
  ].filter((reference) => seated.has(reference) || others.has(reference));
  const shown = new Set([...listed, ...input.carried]);
  const notListed = new Set(
    [...input.paidWaiting, ...input.held, ...input.openPickups].filter(
      (reference) => !shown.has(reference),
    ),
  );
  return Object.freeze({ listed: Object.freeze(listed), notListed: Object.freeze([...notListed]) });
}

/** Scoped current owner reads, not the old immutable Submitted/Fulfilled projection. */
export function createMerchantOrderQueueRead(options: {
  transactions: { run<T>(work: (transaction: ConsumerTransaction) => Promise<T>): Promise<T> };
  authorize(transaction: ConsumerTransaction, sessionCookie: unknown): Promise<Scope | null>;
  quoteVersion: 1 | 2;
  now(): string;
  /**
   * WP-2423 D4: the Store's current business day (its date and start), so an Order opened on an
   * earlier day that had a round today is listed with today's orders. Without it, Orders are
   * listed by the day they were opened only.
   */
  today?(transaction: ConsumerTransaction): Promise<{
    readonly businessDate: string;
    readonly startsAt: string;
  }>;
  /**
   * Batch 37: the transaction is a read-only snapshot (runMerchantSnapshotRead), so the listed
   * Orders' point reads may be answered from one read each (createOrderListPointReads).
   */
  snapshot?: boolean;
}) {
  return async (input: {
    sessionCookie: unknown;
    afterOrderReference: string | null;
    limit: number;
    /** WP-2423 OPS-ORDER-DETAIL: only this Order (an empty page when not at this Store). */
    onlyOrderReference?: string;
  }) =>
    options.transactions.run(async (transaction) => {
      const scope = await options.authorize(transaction, input.sessionCookie);
      if (scope === null) throw new Error("MERCHANT_ORDER_QUEUE_DENIED");
      const recheck = async () => {
        const current = await options.authorize(transaction, input.sessionCookie);
        return (
          current !== null &&
          current.tenantReference === scope.tenantReference &&
          current.brandReference === scope.brandReference &&
          current.storeReference === scope.storeReference &&
          current.sessionReference === scope.sessionReference
        );
      };
      // WP-2423: the per-order readers are read-only and share one confirmation instead of a full
      // session/membership/policy evaluation each (3–5 per order made a 50-order page exceed its
      // timeout). Nothing is returned unless the full recheck after the last read still holds.
      let confirmed: Promise<boolean> | null = null;
      const allowed = () => (confirmed ??= recheck());
      const ownerScope = {
        brandReference: scope.brandReference,
        storeReference: scope.storeReference,
      };
      const orderIndex = createPostgresMerchantOrderIndex({
        ...ownerScope,
        authorize: allowed,
      });
      // WP-2423 D4: a table's Order opened on an earlier business day that had a round today is
      // today's work. A real floor reads the Orders page as "what is happening today", so such an
      // Order is listed first with today's orders (under today, latest round first) instead of
      // pages back under the day it was opened; it keeps its own business date, since its order
      // number belongs to that day. Other pages leave it out so it is listed once.
      // An unreadable business day never blanks the Orders page: Orders keep their own day.
      const readToday = options.today;
      const today =
        readToday === undefined
          ? null
          : await withOptionalRead(transaction, () => readToday(transaction), null);
      const carried =
        today === null
          ? []
          : await listStoreOrdersWithRoundsSince(transaction, ownerScope, {
              since: today.startsAt,
              businessDate: today.businessDate,
              limit: 100,
            });
      // WP-2423 (2026-10-16 v15 stock leak): an Order of an earlier day that still has stock set
      // aside is listed first with today's orders too (oldest first, after the tables above), so it
      // is never left holding stock unseen: staff make and hand it over, cancel it, or release the
      // stock of one that already ended. An unreadable answer never blanks the Orders page.
      const holding =
        today === null
          ? []
          : await withOptionalRead(
              transaction,
              () => readEarlierOrdersHoldingStock(transaction, scope, today),
              [] as readonly EarlierOrderHoldingStock[],
            );
      const heldByOrder = new Map<string, EarlierOrderHoldingStock>();
      for (const entry of holding) {
        // One row per Order: a live round wins over an ended one, the oldest hold is shown.
        const prior = heldByOrder.get(entry.orderReference);
        if (
          prior === undefined ||
          (prior.state === "Ended" && entry.state === "Open") ||
          (prior.state === entry.state && entry.heldSince < prior.heldSince)
        )
          heldByOrder.set(entry.orderReference, entry);
      }
      // Batch 76 (b69 live, TM2 ~65 open earlier pickups): the earlier days' unfinished Orders are
      // read up to this many, so the Orders page can say how many there really are when more than
      // the first page lists are waiting (each listed one costs a full read; a count does not).
      const earlierCountCap = 500;
      // WP-2423 (2026-11-03): an accepted pickup of an earlier day that never ended is listed too,
      // held stock or not, so a guest who paid and got nothing is not left unseen.
      const openEarlierPickups = new Set(
        today === null
          ? []
          : await withOptionalRead(
              transaction,
              () => readEarlierOpenPickupOrders(transaction, scope, today, earlierCountCap),
              [] as readonly string[],
            ),
      );
      // v15 batch 7: an earlier-day Order with a paid round staff never accepted is listed first
      // with today's too: the guest paid, and only staff decide (accept it, or Can't make it ·
      // refund). An unreadable answer never blanks the Orders page.
      const earlierPaidWaiting =
        today === null
          ? []
          : await withOptionalRead(
              transaction,
              () =>
                readEarlierOrdersAwaitingPaidAcceptance(transaction, scope, today, earlierCountCap),
              [] as readonly string[],
            );
      const carriedOrders = new Set([
        ...carried.map((order) => order.orderReference),
        ...earlierPaidWaiting,
        ...heldByOrder.keys(),
        ...openEarlierPickups,
      ]);
      const listing = input.onlyOrderReference === undefined;
      // Batch 69 (inventory 2026-11-30): a table seated on an earlier business day and still seated
      // is listed on the first page too, whatever the page size: with more than 50 newer Orders it
      // fell off the first page, and staff could miss serving it or taking its payment. It keeps
      // its own day (Orders lists it under that day's heading until the table closes, batch 67).
      // An unreadable answer never blanks the Orders page.
      const seatedEarlier =
        today === null || !listing
          ? []
          : await withOptionalRead(
              transaction,
              () => readEarlierOrdersAtSeatedTables(transaction, scope, today, input.limit),
              [] as readonly string[],
            );
      // WP-2423 (2026-10-16 v15): the earlier-day Orders listed with today's (first page only) are
      // a separate part of the answer. The page itself leaves exactly those Orders out, so it still
      // holds `limit` Orders whenever another page follows and the next page starts after its last
      // Order. Earlier-day Orders beyond this count stay on the page of the day they were opened.
      // A seated table comes after a paid round still waiting and before held stock and open
      // pickups: its guests are in the room.
      // Batch 76 (b69 live, TM2): still-seated tables have their own allowance, and the earlier
      // days' unfinished Orders the first page could not list are counted (earlierDayListing).
      const { listed: earlierList, notListed: earlierNotListed } = listing
        ? earlierDayListing({
            carried: carried.map((order) => order.orderReference),
            paidWaiting: earlierPaidWaiting,
            seated: seatedEarlier,
            held: [...heldByOrder.keys()],
            openPickups: [...openEarlierPickups],
            limit: input.limit,
          })
        : { listed: [] as readonly string[], notListed: [] as readonly string[] };
      const earlier = new Set(earlierList);
      const index = await orderIndex.list({
        transaction,
        afterOrderReference: input.afterOrderReference,
        limit: input.limit,
        newestFirst: true,
        ...(input.onlyOrderReference === undefined
          ? { excludeOrderReferences: earlierList }
          : { onlyOrderReference: input.onlyOrderReference }),
      });
      // Batch 76: those the page itself holds (a quiet Store's page reaches earlier days) are
      // listed, so not counted again.
      const paged = new Set(index.items.map((item) => String(item.orderReference)));
      const earlierDayNotListedCount = earlierNotListed.filter(
        (reference) => !paged.has(reference),
      ).length;
      const earlierItems = [];
      if (input.afterOrderReference === null && listing)
        for (const orderReference of earlierList)
          earlierItems.push(
            ...(
              await orderIndex.list({
                transaction,
                afterOrderReference: null,
                limit: 1,
                newestFirst: true,
                onlyOrderReference: orderReference,
              })
            ).items,
          );
      const listed = [
        ...earlierItems.map((item) => ({ item, earlierDay: true })),
        ...index.items.map((item) => ({ item, earlierDay: false })),
      ];
      // Batch 37 (v15 b36: ~1,600 statements for one Orders page, Home waited for it): in the
      // read-only snapshot, the listed Orders' owner point reads are each answered from one read
      // for every listed Order; the readers below and their checks are unchanged.
      const pointReads =
        options.snapshot === true
          ? createKitchenCustomerStatusPointReads(
              createOrderListPointReads(
                transaction,
                ownerScope,
                listed.map(({ item }) => ({
                  orderReference: String(item.orderReference),
                  initialBatchReference: String(item.initialBatchReference),
                  initialSubmissionReference: String(item.initialSubmissionReference),
                })),
              ),
              ownerScope,
              listed.map(({ item }) => String(item.orderReference)),
            )
          : transaction;
      // WP-2423: history may hold Orders priced with either Quote version; each is decoded with its own.
      const readers = {
        1: createPostgresOrderCreationQueryStore(
          { run: (work) => work(pointReads) },
          ownerScope,
          1,
        ),
        2: createPostgresOrderCreationQueryStore(
          { run: (work) => work(pointReads) },
          ownerScope,
          2,
        ),
      } as const;
      // WP-2423 (v15 2026-10-18, 40P01): every listed Order's disposition fence is taken first, in
      // ascending Order reference: the one order every read that fences several Orders uses (the
      // pickup queue too). Fenced one by one in list order (newest first), this read deadlocked
      // with the pickup queue fencing the same two Orders oldest first. Re-entrant: each Order's
      // readers below take the fence again. The list keeps its order.
      // The pilot runs this read as a snapshot read (55P03, same day), where these fences and the
      // readers' row locks are answered locally: one snapshot of every owner, no lock held. They
      // remain for a composition that runs it as an ordinary transaction.
      for (const orderReference of [...new Set(listed.map(({ item }) => item.orderReference))]
        .map(String)
        .sort())
        await acquireOrderDispositionFence(transaction, { ...ownerScope, orderReference });
      // WP-2423 (2026-10-18): portions the kitchen is remaking at the listed tables (Kitchen's public
      // Query, by Order item), so "ready to serve" here and on the Home matches the serving page:
      // a dish being made again is not ready. Unreadable leaves the count as the delivery says.
      const tables = [
        ...new Set(
          listed
            .filter(({ item }) => item.orderType === "DineIn")
            .map(({ item }) => String(item.orderReference)),
        ),
      ].slice(0, 200);
      const remakes = new Map<string, Map<string, number>>();
      for (const remake of tables.length === 0
        ? []
        : await withOptionalRead(
            transaction,
            () => listOpenKitchenReworkItems(transaction, ownerScope, tables),
            [] as Awaited<ReturnType<typeof listOpenKitchenReworkItems>>,
          )) {
        const order = remakes.get(remake.orderReference) ?? new Map<string, number>();
        order.set(
          remake.orderItemReference,
          (order.get(remake.orderItemReference) ?? 0) + remake.openQuantity,
        );
        remakes.set(remake.orderReference, order);
      }
      const items = [];
      for (const { item, earlierDay } of listed) {
        // Match acceptance/payment writers: disposition fence before the header row lock.
        const initialAcceptance = await createPostgresOrderAcceptanceReader({
          ...ownerScope,
          authorize: allowed,
        }).loadByBatch({
          transaction: pointReads,
          orderReference: item.orderReference,
          orderBatchReference: item.initialBatchReference,
        });
        const version =
          (await readOrderCreationQuoteVersion(
            pointReads,
            ownerScope,
            item.initialSubmissionReference,
          )) ?? options.quoteVersion;
        // Orders v2: the table's dining session, for the list row's table label.
        let diningSessionReference: string | null = null;
        const current = await (readers[version] as (typeof readers)[1]).withCurrentSubmission(
          item.initialSubmissionReference,
          async (_, original) => {
            if (
              original.order.orderReference !== item.orderReference ||
              original.order.orderType !== item.orderType ||
              original.order.batches[0]?.orderBatchReference !== item.initialBatchReference
            )
              return unavailable();
            const observedAt = parseOrderingInstant(options.now());
            if (item.orderType === "Pickup") {
              const execution = await createPostgresOrderExecutionReader({
                ...ownerScope,
                authorize: allowed,
                sha256: (value) => "sha256:" + createHash("sha256").update(value).digest("hex"),
              }).loadByBatch({
                transaction: pointReads,
                orderReference: item.orderReference,
                orderBatchReference: item.initialBatchReference,
              });
              if (execution.occurredAt > observedAt) return unavailable();
              // WP-2423 (v15 2026-10-18): what the kitchen itself shows now — the public source the
              // customer's page reads — so staff see "Preparing"/"Ready" the moment the kitchen
              // does, as the customer does. Orders v3 (2026-10-26 live check): on the list too, so
              // a row, its tab count and its next step ("Hand over") follow the kitchen. It changes
              // nothing on the Order (its version and commands still follow Ordering).
              // Unreadable leaves it unknown.
              let kitchenPhase: "InProgress" | "Ready" | null = null;
              // A pickup's Ordering phase stays Accepted until it is handed over.
              if (execution.phase === "Accepted") {
                const work = await createPostgresKitchenCustomerStatusReader({
                  ...ownerScope,
                  authorize: async (_tx, kitchenScope) =>
                    kitchenScope.orderReference === item.orderReference && (await allowed()),
                })
                  .loadByOrder({ transaction: pointReads, orderReference: item.orderReference })
                  .catch(() => null);
                const batch =
                  work !== null && work.batches.length === 1 ? work.batches[0] : undefined;
                if (
                  batch !== undefined &&
                  batch.orderBatchReference === item.initialBatchReference &&
                  batch.updatedAt <= observedAt &&
                  (batch.status === "InProgress" || batch.status === "Ready")
                )
                  kitchenPhase = batch.status;
                // WP-2423 item 8a: nothing to prepare, so no ticket: ready as it reached the kitchen.
                if (
                  work === null &&
                  (
                    await loadKitchenBatchPreparationDecision(
                      pointReads as never,
                      ownerScope,
                      item.initialBatchReference,
                    ).catch(() => null)
                  )?.allNotPrepared === true
                )
                  kitchenPhase = "Ready";
              }
              return {
                phase: execution.phase,
                version: execution.version,
                observedAt,
                kitchenPhase,
                // Pickup readiness is a Fulfillment fact (the pickup queue), never served here.
                readyToServeItemCount: 0,
                remakingItemCount: 0,
                batches: [
                  {
                    orderBatchReference: item.initialBatchReference,
                    sequence: 1,
                    // A pickup's one batch is sent with the order.
                    submittedAt: String(item.submittedAt),
                    acceptanceStatus: initialAcceptance ? "Accepted" : "NotAccepted",
                  },
                ],
              };
            }
            if (original.order.diningSessionReference === null) return unavailable();
            diningSessionReference = String(original.order.diningSessionReference);
            const execution = await createPostgresDiningOrderItemStateReader({
              ...ownerScope,
              authorize: allowed,
            }).load({
              transaction: pointReads,
              ...ownerScope,
              orderReference: item.orderReference,
              diningSessionReference: original.order.diningSessionReference,
              guestSessionReference: original.guestSessionReference,
              observedAt,
            });
            const progress =
              execution === null
                ? null
                : await createDiningOrderDeliveryProgress({
                    ...ownerScope,
                    diningScope: {
                      tenantReference: scope.tenantReference,
                      ...ownerScope,
                    },
                    authorize: allowed,
                    authorizeKitchen: allowed,
                    authorizeDining: allowed,
                  }).load({
                    transaction: pointReads,
                    ...ownerScope,
                    orderReference: item.orderReference,
                    diningSessionReference: original.order.diningSessionReference,
                    guestSessionReference: original.guestSessionReference,
                    observedAt,
                  });
            if (
              execution !== null &&
              (progress === null || progress.orderVersion !== execution.orderVersion)
            )
              return unavailable();
            // Payable-state absence is not a terminal phase. Resolve cancellation
            // from owning history; unsupported terminal states remain unresolved.
            const cancelled =
              execution === null
                ? await createPostgresDiningOrderPreparationSource({
                    ...ownerScope,
                    authorize: allowed,
                  }).resolveCancelled({
                    transaction: pointReads,
                    ...ownerScope,
                    orderReference: item.orderReference,
                    diningSessionReference: original.order.diningSessionReference,
                    guestSessionReference: original.guestSessionReference,
                    observedAt,
                  })
                : null;
            // v15 batch-5 (shared-table-staff-round): an Order whose every round was cancelled
            // unpaid still lists those rounds, each Cancelled, so staff read them as "not charged"
            // and its totals are never the sum of dishes nobody owes (display only; no command
            // reads this).
            const cancelledRounds =
              execution === null && cancelled !== null
                ? await createPostgresDiningOrderItemStateReader({
                    ...ownerScope,
                    authorize: allowed,
                    includeCancelled: true,
                  }).load({
                    transaction: pointReads,
                    ...ownerScope,
                    orderReference: item.orderReference,
                    diningSessionReference: original.order.diningSessionReference,
                    guestSessionReference: original.guestSessionReference,
                    observedAt,
                  })
                : null;
            return execution === null
              ? {
                  phase: cancelled?.phase ?? null,
                  version: cancelled?.orderVersion ?? null,
                  observedAt,
                  readyToServeItemCount: 0,
                  remakingItemCount: 0,
                  kitchenPhase: null,
                  batches: (cancelledRounds?.batches ?? []).map((batch) => ({
                    orderBatchReference: batch.orderBatchReference,
                    sequence: batch.sequence,
                    submittedAt: batch.submittedAt,
                    acceptanceStatus: "Cancelled" as const,
                  })),
                }
              : {
                  phase: progress?.phase ?? unavailable(),
                  version: execution.orderVersion,
                  observedAt,
                  // A table's phase already follows the kitchen (delivery progress).
                  kitchenPhase: null,
                  // WP-2423: items the kitchen marked ready that nobody served yet, in any round —
                  // the same delivery progress and rule as the Tables page's close dialog, less
                  // the portions the kitchen is remaking (2026-10-18).
                  readyToServeItemCount: readyToServeQuantity(
                    progress?.items ?? [],
                    remakes.get(String(item.orderReference)),
                  ),
                  remakingItemCount: remakingQuantity(
                    progress?.items ?? [],
                    remakes.get(String(item.orderReference)) ?? new Map(),
                  ),
                  batches: execution.batches.map((batch) => ({
                    orderBatchReference: batch.orderBatchReference,
                    sequence: batch.sequence,
                    // Orders v3 (Owner 2026-10-26): when the round was sent.
                    submittedAt: batch.submittedAt,
                    // WP-2423 Q6: a batch staff cancelled after acceptance is Cancelled too.
                    acceptanceStatus:
                      batch.cancellation || batch.staffCancellation
                        ? "Cancelled"
                        : batch.acceptance
                          ? "Accepted"
                          : "NotAccepted",
                  })),
                };
          },
        );
        if (current === null) return unavailable();
        items.push(
          Object.freeze({
            orderReference: item.orderReference,
            orderNumber: item.orderNumber,
            orderType: item.orderType,
            sourceChannel: item.sourceChannel,
            businessDate: item.businessDate,
            /**
             * WP-2423 D4: the business day the Order is listed under — today when a round was
             * submitted today on an Order opened on an earlier day, otherwise its own day. Batch 69:
             * a table still seated from an earlier day, and nothing else, keeps its own day.
             */
            listedBusinessDate:
              today !== null &&
              carriedOrders.has(item.orderReference) &&
              (!listing || earlier.has(item.orderReference))
                ? today.businessDate
                : item.businessDate,
            /**
             * WP-2423 (2026-10-16 v15): listed with today's orders from an earlier day (first page
             * only), outside the page's newest-first sequence and its page size.
             */
            earlierDay,
            submittedAt: item.submittedAt,
            initialBatchReference: item.initialBatchReference,
            /** WP-2423 (2026-10-16): stock still set aside for this earlier-day Order, else null. */
            heldStock: ((held) =>
              held === undefined
                ? null
                : Object.freeze({
                    since: held.heldSince,
                    state: held.state,
                    orderBatchReference: held.orderBatchReference,
                    productionStarted: held.productionStarted,
                  }))(heldByOrder.get(item.orderReference)),
            /** WP-2423 (2026-11-03): an accepted pickup of an earlier day that never ended. */
            earlierOpenPickup: openEarlierPickups.has(item.orderReference),
            batches: Object.freeze(current.batches.map((batch) => Object.freeze(batch))),
            currentPhase: current.phase,
            currentVersion: current.version,
            /** WP-2423: dine-in items ready at the pass and not yet served (0 for pickups). */
            readyToServeItemCount: current.readyToServeItemCount,
            /**
             * WP-2423 (2026-10-18): dine-in portions the kitchen is remaking (0 for pickups, whose
             * remakes the pickup queue shows); the list reads "Being remade" for a ready table.
             */
            remakingItemCount: current.remakingItemCount,
            /**
             * WP-2423 (v15 2026-10-18): a pickup's kitchen state while Ordering has not recorded it
             * yet (null otherwise); Orders v3: on the list too.
             */
            kitchenPhase: current.kitchenPhase,
            observedAt: current.observedAt,
            /** Orders v2: a dine-in Order's dining session (server side only, for its table). */
            // Assigned in the batch callback above, which control-flow narrowing does not see.
            diningSessionReference: diningSessionReference as string | null,
          }),
        );
      }
      // Batch 56 (v15 batch 55 live): the Orders header's "N orders today" counted the page (the
      // newest 50, plus an older table listed with them) while the Store had 74 that day. The day's
      // Orders are counted where they are kept; an unreadable count never blanks the Orders page,
      // and the header then says what the page shows.
      const todayOrderCount =
        today === null || !listing
          ? null
          : await withOptionalRead(
              transaction,
              () =>
                countStoreOrdersOfBusinessDate(transaction, ownerScope, {
                  businessDate: today.businessDate,
                }),
              null as number | null,
            );
      if (!(await recheck())) return unavailable();
      return Object.freeze({
        items: Object.freeze(items),
        nextAfterOrderReference: index.nextAfterOrderReference,
        /** Batch 56: how many Orders the Store has on its current business day (absent: unknown). */
        ...(todayOrderCount === null ? {} : { todayOrderCount }),
        /**
         * Batch 76: earlier days' unfinished Orders left off the first page (first page only;
         * absent when there are none).
         */
        ...(input.afterOrderReference === null && earlierDayNotListedCount > 0
          ? { earlierDayNotListedCount }
          : {}),
      });
    });
}
