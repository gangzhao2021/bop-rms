import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { URL } from "node:url";
import pg from "pg";
import { it } from "vitest";
import { listStoreOrdersWithRoundsSince } from "../../rms/ordering/src/index.ts";
import {
  readEarlierOpenPickupOrders,
  readEarlierOrdersAtSeatedTables,
  readEarlierOrdersAwaitingPaidAcceptance,
} from "../../../apps/api/src/merchant-stock-holding-orders.ts";
import { earlierDayListing } from "../../../apps/api/src/merchant-order-queue-read.ts";
import { renderPilotAclSql } from "../../../tooling/environment/pilot-acl-render.mjs";
import { withIsolatedDatabase } from "../test-support/isolated-database.mjs";

const { Client } = pg;
const id = (n) => "0190b176-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const digest = "sha256:" + "e".repeat(64);

/**
 * Batch 76 (b69 live, Test Merchant 2): the first Orders page lists at most 50 earlier-day Orders
 * with today's. Tables still seated from an earlier day shared those 50 with open earlier pickups,
 * so pickups a guest paid for fell off Today, and the header ("50 from earlier days") and Needs
 * attention ("45 orders from earlier days aren't finished") both understated what was waiting.
 * Under a restricted NOBYPASSRLS role holding exactly the pilot ACL, with 5 tables still seated
 * from last night, 120 accepted pickups of earlier days never handed over and 60 orders today:
 * every seated table is listed beside 50 others, and the rest are counted, never hidden.
 */
it("batch 76: still-seated tables have their own allowance and the earlier days' open pickups left off are counted, under the pilot api role", async () => {
  await withIsolatedDatabase({ caseId: "orders_earlier_count" }, async (context) => {
    const admin = new Client(context.clientConfig);
    await admin.connect();
    const api = "orders_earlier_api_" + context.runId,
      worker = "orders_earlier_w_" + context.runId;
    try {
      for (const name of [api, worker])
        await admin.query(
          "CREATE ROLE " + name + " NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE",
        );
      const root = new URL("../../../docs/spec/", import.meta.url);
      const matrices = await Promise.all(
        ["pilot-acl-matrix.json", "pilot-acl-additions.json"].map(async (file) =>
          JSON.parse(await readFile(new URL(file, root), "utf8")),
        ),
      );
      await admin.query(renderPilotAclSql(matrices, { api, worker }));

      const scope = { tenantReference: id(9), brandReference: id(1), storeReference: id(2) };
      const today = { businessDate: "2026-11-30", startsAt: "2026-11-30T09:00:00.000Z" };
      // Owner-side seeds (FKs and triggers are not under test here).
      await admin.query("SET session_replication_role = replica");
      const session = async (store, n, phase, startedAt) => {
        const snapshot = {
          diningSessionReference: id(n),
          brandReference: store.brandReference,
          storeReference: store.storeReference,
          tableReference: id(n + 1),
          tableAssignmentVersion: 1,
          phase,
          version: 1,
          startedByActorReference: id(n + 2),
          startedAt,
          hostParticipantReference: null,
        };
        await admin.query(
          "INSERT INTO rms_dining.dining_session (session_id,tenant_id,brand_id,store_id,table_id,version,phase,session_snapshot,started_at) VALUES ($1,$2,$3,$4,$5,1,$6,$7::jsonb,$8)",
          [
            id(n),
            store.tenantReference,
            store.brandReference,
            store.storeReference,
            id(n + 1),
            phase,
            JSON.stringify(snapshot),
            startedAt,
          ],
        );
        return id(n);
      };
      const order = async (store, n, day, number, at, diningSession = null) => {
        const submission = id(n + 1),
          batch = id(n + 2);
        await admin.query(
          "INSERT INTO rms_ordering.order_header (order_id,brand_id,store_id,business_date,order_number,order_type,source_channel,created_by_actor_id,submitted_by_actor_id,aggregate_version,canonical_phase,closure_status,payment_status,created_at,dining_session_id) VALUES ($1,$2,$3,$4::date,$5,$6,'Qr',$7,$7,1,'Submitted','Open','NotReported',$8,$9)",
          [
            id(n),
            store.brandReference,
            store.storeReference,
            day,
            number,
            diningSession === null ? "Pickup" : "DineIn",
            id(n + 3),
            at,
            diningSession,
          ],
        );
        await admin.query(
          "INSERT INTO rms_ordering.order_submission_record (submission_id,brand_id,store_id,order_id,guest_session_id,intent_digest,source_cart_id,source_cart_version,quote_id,created_at,submission_kind) VALUES ($1,$2,$3,$4,$5,$6,$7,1,$8,$9,'Initial')",
          [
            submission,
            store.brandReference,
            store.storeReference,
            id(n),
            id(n + 3),
            digest,
            id(n + 4),
            id(n + 5),
            at,
          ],
        );
        await admin.query(
          "INSERT INTO rms_ordering.order_batch (order_batch_id,brand_id,store_id,order_id,submission_id,source_cart_id,source_cart_version,checkout_validation_id,quote_id,submitted_by_actor_id,submitted_at) VALUES ($1,$2,$3,$4,$5,$6,1,$7,$8,$9,$10)",
          [
            batch,
            store.brandReference,
            store.storeReference,
            id(n),
            submission,
            id(n + 4),
            id(n + 6),
            id(n + 5),
            id(n + 3),
            at,
          ],
        );
        return id(n);
      };
      const accept = async (n, at) =>
        admin.query(
          "INSERT INTO rms_ordering.order_acceptance_record (acceptance_id,operation_id,brand_id,store_id,order_id,order_batch_id,expected_order_version,accepted_order_version,actor_type,actor_id,purpose_code,permission_code,reason_code,workflow_version_id,transition_id,source_digest,accepted_at) VALUES ($1,$2,$3,$4,$5,$6,1,2,'User',$7,'OrderFulfillment','order.accept','STAFF_ACCEPT',$8,$9,$10,$11)",
          [
            id(n + 7),
            id(n + 8),
            scope.brandReference,
            scope.storeReference,
            id(n),
            id(n + 2),
            id(n + 3),
            id(n + 9),
            id(n + 10),
            digest,
            at,
          ],
        );
      // Last night: 5 tables still seated, sent nothing today.
      const seated = [];
      for (let n = 0; n < 5; n += 1)
        seated.push(
          await order(
            scope,
            0x1000 + n * 0x20,
            "2026-11-29",
            String(20 + n),
            new Date(Date.parse("2026-11-30T03:10:00.000Z") + n * 60_000).toISOString(),
            await session(scope, 0x100 + n * 0x10, "Active", "2026-11-30T03:00:00.000Z"),
          ),
        );
      // 120 pickups of 11/12–11/25 accepted and never handed over, cancelled or closed.
      const pickups = [];
      for (let n = 0; n < 120; n += 1) {
        const day = "2026-11-" + String(12 + Math.floor(n / 10)).padStart(2, "0");
        const at = day + "T15:" + String(n % 60).padStart(2, "0") + ":00.000Z";
        pickups.push(await order(scope, 0x10000 + n * 0x20, day, String(n + 1), at));
        await accept(0x10000 + n * 0x20, at);
      }
      // Today: 60 newer orders.
      for (let n = 0; n < 60; n += 1)
        await order(
          scope,
          0x20000 + n * 0x20,
          "2026-11-30",
          String(n + 1),
          new Date(Date.parse("2026-11-30T10:00:00.000Z") + n * 60_000).toISOString(),
        );
      await admin.query("SET session_replication_role = origin");
      await admin.query("ANALYZE rms_ordering.order_header, rms_dining.dining_session");

      const runAs = async (work) => {
        const client = new Client({ ...context.clientConfig, query_timeout: 5000 });
        await client.connect();
        try {
          await client.query("BEGIN READ ONLY");
          await client.query("SET LOCAL ROLE " + api);
          await client.query("SET LOCAL statement_timeout='5s'");
          const result = await work({
            query: (sql, values) => client.query(sql, [...(values ?? [])]),
          });
          await client.query("COMMIT");
          return result;
        } catch (error) {
          await client.query("ROLLBACK");
          throw error;
        } finally {
          await client.end();
        }
      };

      // The Orders read's earlier-day sources, as the first page reads them (pickups and paid rounds
      // waiting up to 500, so they can be counted).
      const sources = await runAs(async (tx) => {
        const owner = {
          brandReference: scope.brandReference,
          storeReference: scope.storeReference,
        };
        return {
          carried: (
            await listStoreOrdersWithRoundsSince(tx, owner, {
              since: today.startsAt,
              businessDate: today.businessDate,
              limit: 100,
            })
          ).map((row) => row.orderReference),
          paidWaiting: await readEarlierOrdersAwaitingPaidAcceptance(tx, scope, today, 500),
          seated: await readEarlierOrdersAtSeatedTables(tx, scope, today, 50),
          openPickups: await readEarlierOpenPickupOrders(tx, scope, today, 500),
        };
      });
      assert.deepEqual(sources.carried, []);
      assert.deepEqual(sources.paidWaiting, []);
      assert.deepEqual(sources.seated, seated);
      // All 120 open pickups, oldest first (read past the first 100 in one answer).
      assert.deepEqual(sources.openPickups, pickups);

      // Before (batch 69): one list of 50, seated tables before pickups; 75 pickups fell off and
      // the page counted 50 earlier-day orders where 125 were waiting.
      const before = [
        ...new Set([
          ...sources.carried,
          ...sources.paidWaiting,
          ...sources.seated,
          ...sources.openPickups,
        ]),
      ].slice(0, 50);
      assert.equal(before.filter((reference) => pickups.includes(reference)).length, 45);

      // Now: every seated table beside 50 pickups (the oldest), the other 70 counted.
      const now = earlierDayListing({ ...sources, held: [], limit: 50 });
      assert.deepEqual(now.listed, [...seated, ...pickups.slice(0, 50)]);
      assert.deepEqual(now.notListed, pickups.slice(50));
      assert.equal(now.listed.length + now.notListed.length, seated.length + pickups.length);
    } finally {
      await admin.query("SET session_replication_role = origin").catch(() => undefined);
      await admin.end();
    }
  });
});
