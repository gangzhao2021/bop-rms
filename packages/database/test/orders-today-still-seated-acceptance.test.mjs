import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { URL } from "node:url";
import pg from "pg";
import { it } from "vitest";
import {
  listStoreEarlierOpenPickupOrders,
  listStoreEarlierOrdersWithPaidRoundsAwaitingAcceptance,
  listStoreOrdersWithRoundsSince,
} from "../../rms/ordering/src/index.ts";
import { readEarlierOrdersAtSeatedTables } from "../../../apps/api/src/merchant-stock-holding-orders.ts";
import { renderPilotAclSql } from "../../../tooling/environment/pilot-acl-render.mjs";
import { withIsolatedDatabase } from "../test-support/isolated-database.mjs";

const { Client } = pg;
const id = (n) => "0190b169-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const digest = "sha256:" + "e".repeat(64);

/**
 * Batch 69 (inventory 2026-11-30): Orders listed only the Store's newest 50 Orders plus earlier-day
 * Orders that sent a round today, held stock, were open pickups or had a paid round waiting. A
 * table seated last night and still seated, with nothing sent today, fell off the first page at a
 * busy Store, so staff could miss serving it or taking its payment. Under a restricted NOBYPASSRLS
 * role holding exactly the pilot ACL, the seated tables' earlier-day Orders are read from Dining's
 * open sessions and Ordering's Orders by dining session: never a closed table, never today's Order,
 * never another Store's, through the Store's indexes.
 */
it("batch 69: a table still seated from an earlier business day is found behind 60 newer orders, under the pilot api role", async () => {
  await withIsolatedDatabase({ caseId: "orders_still_seated" }, async (context) => {
    const admin = new Client(context.clientConfig);
    await admin.connect();
    const api = "orders_seated_api_" + context.runId,
      worker = "orders_seated_w_" + context.runId;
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
      const otherStore = { ...scope, storeReference: id(3) };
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
      // Last night (11/29): table 24 still seated (Active), table 25 paying (Closing), table 26
      // closed; table 27 seated at 04:58 Toronto and ordered after the day began (today's order).
      const seated = await order(
        scope,
        0x1000,
        "2026-11-29",
        "24",
        "2026-11-30T03:10:00.000Z",
        await session(scope, 0x10, "Active", "2026-11-30T03:00:00.000Z"),
      );
      const paying = await order(
        scope,
        0x1100,
        "2026-11-29",
        "25",
        "2026-11-30T03:20:00.000Z",
        await session(scope, 0x20, "Closing", "2026-11-30T03:15:00.000Z"),
      );
      await order(
        scope,
        0x1200,
        "2026-11-29",
        "26",
        "2026-11-30T03:30:00.000Z",
        await session(scope, 0x30, "Closed", "2026-11-30T03:25:00.000Z"),
      );
      await order(
        scope,
        0x1300,
        "2026-11-30",
        "1",
        "2026-11-30T09:01:00.000Z",
        await session(scope, 0x40, "Active", "2026-11-30T08:58:00.000Z"),
      );
      // Today: 60 newer pickups, and another Store's table still seated from last night.
      for (let n = 0; n < 60; n += 1)
        await order(
          scope,
          0x2000 + n * 0x10,
          "2026-11-30",
          String(n + 2),
          new Date(Date.parse("2026-11-30T10:00:00.000Z") + n * 60_000).toISOString(),
        );
      const elsewhere = await order(
        otherStore,
        0x3000,
        "2026-11-29",
        "24",
        "2026-11-30T03:10:00.000Z",
        await session(otherStore, 0x50, "Active", "2026-11-30T03:00:00.000Z"),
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

      // What the first Orders page held before: the newest 50 plus earlier-day Orders with a round
      // today, a paid round waiting or an open pickup. Table 24 was in none of them.
      const before = await runAs(async (tx) => {
        await tx.query(
          "SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)",
          [scope.brandReference, scope.storeReference],
        );
        const newest = (
          await tx.query(
            "SELECT order_id::text o FROM rms_ordering.order_header WHERE brand_id=$1 AND store_id=$2 ORDER BY created_at DESC, order_id DESC LIMIT 50",
            [scope.brandReference, scope.storeReference],
          )
        ).rows.map((row) => row.o);
        const owner = {
          brandReference: scope.brandReference,
          storeReference: scope.storeReference,
        };
        return [
          ...newest,
          ...(
            await listStoreOrdersWithRoundsSince(tx, owner, {
              since: today.startsAt,
              businessDate: today.businessDate,
              limit: 100,
            })
          ).map((row) => row.orderReference),
          ...(await listStoreEarlierOrdersWithPaidRoundsAwaitingAcceptance(tx, owner, {
            beforeBusinessDate: today.businessDate,
            limit: 50,
          })),
          ...(await listStoreEarlierOpenPickupOrders(tx, owner, {
            beforeBusinessDate: today.businessDate,
            limit: 50,
          })),
        ];
      });
      assert.equal(before.includes(seated), false);
      assert.equal(before.includes(paying), false);

      // Now: the seated and paying tables of last night, oldest first; not the closed table, not
      // today's table, not another Store's.
      assert.deepEqual(await runAs((tx) => readEarlierOrdersAtSeatedTables(tx, scope, today, 50)), [
        seated,
        paying,
      ]);
      assert.deepEqual(
        await runAs((tx) => readEarlierOrdersAtSeatedTables(tx, otherStore, today, 50)),
        [elsewhere],
      );
      // At most the limit asked for.
      assert.deepEqual(await runAs((tx) => readEarlierOrdersAtSeatedTables(tx, scope, today, 1)), [
        seated,
      ]);
      // Another tenant's scope sees nothing of this Store's tables.
      assert.deepEqual(
        await runAs((tx) =>
          readEarlierOrdersAtSeatedTables(tx, { ...scope, tenantReference: id(8) }, today, 50),
        ),
        [],
      );

      // Both reads go through the Store's indexes, never every Order the Store took.
      const plans = await runAs(async (tx) => {
        await tx.query("SET LOCAL enable_seqscan=off");
        await tx.query(
          "SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)",
          [scope.brandReference, scope.storeReference],
        );
        const plan = async (sql, values) =>
          (await tx.query("EXPLAIN " + sql, values)).rows
            .map((row) => row["QUERY PLAN"])
            .join("\n");
        return [
          await plan(
            "SELECT session_id FROM rms_dining.dining_session WHERE tenant_id=$1 AND brand_id=$2 AND store_id=$3 AND phase IN ('Active','Closing') AND started_at<$4::timestamptz",
            [scope.tenantReference, scope.brandReference, scope.storeReference, today.startsAt],
          ),
          await plan(
            "SELECT order_id FROM rms_ordering.order_header WHERE brand_id=$1 AND store_id=$2 AND dining_session_id=ANY($3::uuid[]) AND order_type='DineIn' AND business_date<$4::date",
            [scope.brandReference, scope.storeReference, [id(0x10), id(0x20)], today.businessDate],
          ),
        ];
      });
      assert.match(plans[0], /dining_session_open_table_idx/u);
      assert.match(plans[1], /order_header_store_dining_session_idx/u);
    } finally {
      await admin.query("SET session_replication_role = origin").catch(() => undefined);
      await admin.end();
    }
  });
});
