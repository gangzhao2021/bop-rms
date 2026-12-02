import { it } from "vitest";
import { withAutoAcceptWorld } from "../test-support/auto-accept-world.mjs";
import { createPersistentMerchantOrderQueue } from "../../../apps/api/src/persistent-merchant-order-queue.ts";
import { orderListResponse } from "../../../apps/api/src/merchant-bff-order-routes.ts";
import { parseCurrentOrderQueue } from "../../../apps/merchant-web/src/current-order-queue-client.ts";

/**
 * Batch 77 (b76 live, Test Merchant 2 blocker): batch 76 lists every table still seated from an
 * earlier day (up to 50) beside 50 other earlier-day Orders and the newest 50, so the first Orders
 * page holds up to 150 Orders. The per-order reads the page then made with every listed Order
 * refused more than 100 references (listStoreUnfulfillablePaidOrders first, then Fulfillment's,
 * Payment's and the dining payment windows'), so Orders, Home and Pickup answered 503 at TM2 every
 * time. Under the restricted NOBYPASSRLS api role with the rendered pilot ACL, real table rounds
 * paid online at a TM2-like volume (170 tables seated on an earlier business day and still seated,
 * each with a paid round staff have not accepted): the whole first page is read, 50 seated tables
 * and 50 other earlier-day Orders are listed beside the newest 50, the rest are counted, each
 * listed Order shows exactly what the guest paid online, the next page reads too, and the read
 * stays bounded: its statements do not grow per listed Order beyond the batch 37 point reads.
 */
const tables = 170;

/**
 * Batch 78 (b77 live, Test Merchant 2: 5 seated tables and 46 open pickups from earlier days, the
 * newest 50): GET /merchant/orders answered 200, yet the Orders screen refused the reply (more than
 * 50 earlier-day Orders) and showed "Orders unavailable" with nothing. The server's reply, as the
 * route sends it (with and without what the screen asks for), is read by the screen's own parser,
 * page after page, and every listed Order is read (none left out as unreadable).
 */
const asks = [
  { dayCountAsked: true, earlierCountAsked: true, phoneStoppedAsked: true },
  { dayCountAsked: false, earlierCountAsked: false, phoneStoppedAsked: false },
];
/** The screen's reading of the reply, as the current screen asks for it. */
const screenReads = (assert, view, after) => {
  const [current] = asks.map((asked) => {
    const wire = JSON.parse(JSON.stringify(orderListResponse(view, asked)));
    const parsed = parseCurrentOrderQueue(wire, after);
    assert.deepEqual(parsed.unreadable, [], "every listed Order is read");
    assert.equal(parsed.items.length, view.items.length);
    assert.equal(parsed.nextAfterOrderReference, view.nextAfterOrderReference);
    return parsed;
  });
  return current;
};

/** As merchant-read-cost: owner-table reads only (scope settings and savepoints are local). */
const local =
  /^\s*(?:SELECT\s+(?:set_config|pg_advisory|current_setting)|SAVEPOINT|RELEASE|ROLLBACK TO)/iu;
const counted = (persistence) => {
  const counter = { statements: 0 };
  const count = (tx) => ({
    query: (sql, values) => {
      if (!local.test(String(sql))) counter.statements++;
      return tx.query(sql, values);
    },
  });
  return {
    counter,
    persistence: {
      ...persistence,
      transactions: {
        run: (unit) => persistence.transactions.run((tx) => unit(count(tx))),
        runSnapshot: (unit) => persistence.transactions.runSnapshot((tx) => unit(count(tx))),
      },
    },
  };
};

it("batch 77: the first Orders page with seated tables and over 100 earlier-day orders reads in full, under the pilot api role", async () => {
  await withAutoAcceptWorld(
    { caseId: "wp2423_b77_volume", orderType: "DineIn", stockUnits: 5000 },
    async (world) => {
      const { assert } = world;
      await world.setting.change({
        pickup: false,
        dineIn: true,
        at: world.time(-world.minutes(99)),
      });
      await world.kitchenScreen.seenNow();
      // The Store's published business day (from 00:00 Toronto), so Orders knows which day is today.
      await world.useRealOperatingReader();
      const seated = [];
      for (let n = 0; n < tables; n += 1) {
        const round = await world.seedPaidTableRound({
          paidMinutesAgo: 95 - n * 0.5,
          suffix: "c" + n.toString(16).padStart(3, "0"),
          ownParty: true,
        });
        await world.transactions().run((tx) => world.paid.consume(tx, round.event));
        seated.push(round);
      }
      const paidMinor = new Map(
        seated.map((round) => [
          round.orderReference,
          String(round.items.reduce((sum, item) => sum + item.pricing.total.amountMinor, 0n)),
        ]),
      );
      // The next business day: every table seated today is still seated from an earlier day, and
      // its paid round still waits for staff.
      world.clock.offset = world.minutes(24 * 60);

      const staff = await world.session([], "01a6ab77");
      const persistence = {
        ...staff.persistence,
        now: world.now,
        // The Store's published configuration, as the pilot composition reads it.
        publication: {
          configurationType: "STORE_CONFIGURATION",
          purposeCode: "STORE_CONFIGURATION",
          requiredLiveGateRequirementCodes: ["SYNTHETIC_STORE_READY"],
        },
      };
      const read = async (afterOrderReference) => {
        const run = counted(persistence);
        const at = Date.now();
        const view = await createPersistentMerchantOrderQueue({
          persistence: run.persistence,
          quoteVersion: 1,
          acceptanceConfigured: true,
        })({ sessionCookie: staff.sessionCookie, afterOrderReference });
        return { view, statements: run.counter.statements, ms: Date.now() - at };
      };

      // Before: MERCHANT_ORDER_INDEX_UNAVAILABLE (503 retry_later) on every read.
      const first = await read(null);
      const listed = first.view.items.map((item) => item.orderReference);
      assert.equal(new Set(listed).size, listed.length, "each Order listed once");
      assert.equal(listed.length, 150, "50 seated tables, 50 other earlier-day Orders, 50 newest");
      assert.equal(first.view.items.filter((item) => item.earlierDay).length, 100);
      assert.equal(first.view.earlierDayNotListedCount, tables - 150);
      // Batch 78: the Orders screen reads that reply (before: refused, "Orders unavailable").
      const screen = screenReads(assert, first.view, null);
      assert.equal(screen.earlierDayNotListedCount, tables - 150);
      // Money: each listed table shows exactly what its guest paid online, never another's.
      for (const item of first.view.items) {
        assert.deepEqual(item.paidOnline, {
          amountMinor: paidMinor.get(item.orderReference),
          currencyCode: "CAD",
        });
        assert.equal(item.awaitingPayment, false);
      }

      // The next page reads too (at most 50 Orders, no earlier-day part).
      assert.ok(first.view.nextAfterOrderReference !== null);
      const next = await read(first.view.nextAfterOrderReference);
      assert.ok(next.view.items.length > 0 && next.view.items.length <= 50);
      assert.ok(next.view.items.every((item) => !item.earlierDay));
      // Every later page reads on the screen too, to the last.
      let after = first.view.nextAfterOrderReference;
      let pages = 1;
      let seen = listed.length;
      while (after !== null) {
        const page = await read(after);
        screenReads(assert, page.view, after);
        seen += page.view.items.length;
        after = page.view.nextAfterOrderReference;
        pages += 1;
        assert.ok(pages < 20);
      }
      assert.equal(seen, tables, "every table read once across the pages");

      // Bounded cost: the list is read in pages of at most 100 references, so a listed Order costs
      // the first page no more than it costs the next one (no growth with the list; each table
      // Order's own dining reads stay per Order, as before), and the whole page stays bounded by
      // its 150 Orders.
      const perOrder = {
        first: first.statements / listed.length,
        next: next.statements / next.view.items.length,
      };
      assert.ok(
        perOrder.first <= perOrder.next + 2,
        "statements per Order: " + JSON.stringify(perOrder),
      );
      assert.ok(first.ms < 15_000, "first page read in " + first.ms + " ms");
    },
  );
});

it("batch 78: over 100 earlier-day pickups paid online or on the card machine read on the Orders screen, page after page, under the pilot api role", async () => {
  const pickups = 120;
  await withAutoAcceptWorld(
    { caseId: "wp2423_b78_pickups", orderType: "Pickup", stockUnits: 5000 },
    async (world) => {
      const { assert } = world;
      await world.setting.change({
        pickup: true,
        dineIn: false,
        at: world.time(-world.minutes(240)),
      });
      await world.kitchenScreen.seenNow();
      await world.useRealOperatingReader();
      // Oldest first. Most are paid online; one in ten is recorded on the card machine.
      const paidOnline = new Map();
      const machine = new Set();
      for (let n = 0; n < pickups; n += 1) {
        const order = await world.seedPaidPickup({ paidMinutesAgo: 95 - n * 0.5 });
        if (n % 10 === 0) {
          const { event } = await world.seedCardMachinePayment(order);
          await world.transactions().run((tx) => world.paid.consume(tx, event));
          machine.add(order.orderReference);
        } else {
          await world.transactions().run((tx) => world.paid.consume(tx, order.event));
          paidOnline.set(
            order.orderReference,
            String(order.items.reduce((sum, item) => sum + item.pricing.total.amountMinor, 0n)),
          );
        }
      }
      // The next business day: every pickup is an earlier day's, unfinished.
      world.clock.offset = world.minutes(24 * 60);
      const staff = await world.session([], "01a6ab78");
      const persistence = {
        ...staff.persistence,
        now: world.now,
        publication: {
          configurationType: "STORE_CONFIGURATION",
          purposeCode: "STORE_CONFIGURATION",
          requiredLiveGateRequirementCodes: ["SYNTHETIC_STORE_READY"],
        },
      };
      const read = (afterOrderReference) =>
        createPersistentMerchantOrderQueue({
          persistence,
          quoteVersion: 1,
          acceptanceConfigured: true,
        })({ sessionCookie: staff.sessionCookie, afterOrderReference });
      const first = await read(null);
      assert.equal(first.items.filter((item) => item.earlierDay).length, 50);
      assert.equal(first.items.length, 100, "50 earlier-day pickups beside the next 50");
      assert.equal(first.earlierDayNotListedCount, pickups - 100);
      const screen = screenReads(assert, first, null);
      assert.equal(screen.earlierDayNotListedCount, pickups - 100);
      const seen = new Set();
      let view = first;
      let after = null;
      for (let pages = 0; ; pages += 1) {
        assert.ok(pages < 10);
        if (after !== null) screenReads(assert, view, after);
        for (const item of view.items) {
          assert.ok(!seen.has(item.orderReference), "each pickup listed once");
          seen.add(item.orderReference);
          // Per tender: an online pickup shows exactly what its guest paid, never another's; a
          // card-machine one is read too. (The fixture's card-machine pickups also carry the
          // test-only online record seeded beside them, so their online figure is not compared.)
          if (!machine.has(item.orderReference))
            assert.deepEqual(item.paidOnline, {
              amountMinor: paidOnline.get(item.orderReference),
              currencyCode: "CAD",
            });
        }
        after = view.nextAfterOrderReference;
        if (after === null) break;
        view = await read(after);
      }
      assert.equal(seen.size, pickups, "every pickup read once across the pages");
    },
  );
});
