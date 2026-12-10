import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { randomBytes } from "node:crypto";
import pg from "pg";
import { it } from "vitest";
import {
  createGuestSessionCredentialProvider,
  createPostgresGuestSessionEntryStore,
} from "../../bop/identity/src/index.ts";
import { createCustomerStoreRouting } from "../../../tooling/environment/pilot-customer-store-routing.mjs";
import { withIsolatedDatabase } from "../test-support/isolated-database.mjs";
import { createPilotApiRole } from "../test-support/sole-operator-brand-gate.mjs";

const { Client, Pool } = pg;
const id = (n) => "01909a2e-0000-7000-8000-" + n.toString(16).padStart(12, "0");

/**
 * WP-2423 DEC-BRAND-MULTI-STORE-ONE-INSTALLATION segment 4: a guest request reaches the customer
 * API of the Store whose own records hold the guest's Session — found through Identity's
 * Store-scoped owner read as the restricted pilot API role, each Store in its own scope — the
 * scanned table code's Store for an entry, the path's Store for the public menu; anything else
 * the installation's first Store (which refuses what is not its own). Never a request field.
 */
it("guest requests reach their own Store's customer API from server-side records only", async () => {
  await withIsolatedDatabase({ caseId: "wp2423_cust_route" }, async (context) => {
    const admin = new Client(context.clientConfig);
    await admin.connect();
    const pool = new Pool({ ...context.clientConfig, max: 4 });
    try {
      const api = await createPilotApiRole(admin, context, "wp2423_crt");
      const brand = id(2),
        storeOne = id(3),
        storeTwo = id(4),
        publicOne = id(13),
        publicTwo = id(14);
      const credentials = createGuestSessionCredentialProvider(randomBytes(32));
      const createdAt = (
        await admin.query("SELECT date_trunc('milliseconds',now()) at")
      ).rows[0].at.toISOString();
      const seed = async (n, store, publicStore, key = credentials) => {
        const credential = key.generateCredential("Session");
        await admin.query(
          "INSERT INTO bop_identity.guest_session (guest_session_id,session_selector_hash,csrf_selector_hash,operation_id,operation_intent_hash,brand_id,store_id,public_store_id,public_table_id,channel,locale,qr_id,qr_revocation_version,dining_state,status,created_at,last_seen_at,idle_expires_at,absolute_expires_at,version) VALUES ($1,decode($2,'hex'),decode($3,'hex'),$4,decode($5,'hex'),$6,$7,$8,NULL,'Pickup','en-CA',$9,1,'ContextOnly','Active',$10,$10,$10::timestamptz + interval '4 hours',$10::timestamptz + interval '24 hours',1)",
          [
            id(100 + n),
            key.hashCredential("Session", credential),
            key.hashCredential("Csrf", key.generateCredential("Csrf")),
            id(200 + n),
            key.hashOperationIntent("seed" + n),
            brand,
            store,
            publicStore,
            id(300 + n),
            createdAt,
          ],
        );
        return credential;
      };
      const guestOne = await seed(1, storeOne, publicOne),
        guestTwo = await seed(2, storeTwo, publicTwo);
      // Each Store's transactions as the pilot API role (the Store owner sets its own scope), each
      // on its own connection as at a real installation: batch 81 reads every Store at once.
      let reads = 0;
      const transactions = {
        async run(work) {
          reads += 1;
          const connection = await pool.connect();
          try {
            await connection.query("BEGIN");
            try {
              await connection.query("SET LOCAL ROLE " + api);
              const value = await work({
                query: (sql, values) =>
                  connection.query(sql, values === undefined ? [] : [...values]),
              });
              await connection.query("COMMIT");
              return value;
            } catch (error) {
              await connection.query("ROLLBACK");
              throw error;
            }
          } finally {
            connection.release();
          }
        },
      };
      const store = (storeReference, publicStoreReference, port) => ({
        storeReference,
        brandReference: brand,
        publicStoreReference,
        port,
        transactions,
        hashSession: (credential) => credentials.hashCredential("Session", credential),
      });
      const route = createCustomerStoreRouting({
        stores: [store(storeOne, publicOne, 4300), store(storeTwo, publicTwo, 4301)],
      });
      const cookie = (value) => "theme=x; __Host-bop-guest=" + value;
      const portOf = async (request) => (await route(request)).port;
      // The guest's own Store, whichever Store is asked first.
      assert.equal(
        await portOf({ method: "GET", url: "/api/v1/dine-in/session", cookie: cookie(guestTwo) }),
        4301,
      );
      assert.equal(
        await portOf({ method: "GET", url: "/api/v1/dine-in/session", cookie: cookie(guestOne) }),
        4300,
      );
      // Remembered: a known Session reads nothing more.
      const before = reads;
      assert.equal(
        await portOf({ method: "POST", url: "/api/v1/orders", cookie: cookie(guestTwo) }),
        4301,
      );
      assert.equal(reads, before);
      // No Session, an unknown one, or a malformed cookie: the first Store.
      for (const value of [
        undefined,
        cookie(credentials.generateCredential("Session")),
        cookie("short"),
      ])
        assert.equal(
          await portOf({ method: "GET", url: "/bff/customer/cart", cookie: value }),
          4300,
        );
      // The scanned code's Store (its runtime verifies the code), and the public menu's.
      const token = (publicStoreReference) =>
        "eyJhbGciOiJFUzI1NiJ9." +
        Buffer.from(JSON.stringify({ publicStoreReference })).toString("base64url") +
        ".sig";
      const entry = (publicStoreReference) =>
        portOf({
          method: "POST",
          url: "/bff/customer/entry",
          body: Buffer.from(JSON.stringify({ qrToken: token(publicStoreReference) })),
        });
      assert.equal(await entry(publicTwo), 4301);
      // M02: a well-formed reference to a Store this installation doesn't serve now is an outage
      // to retry (503 CUSTOMER_STORE_UNAVAILABLE), never another Store that would refuse the code;
      // a code naming no well-formed reference still goes to the first Store, which refuses it.
      await assert.rejects(entry(id(99)), { message: "CUSTOMER_STORE_UNAVAILABLE" });
      assert.equal(await entry("not-a-store"), 4300);
      assert.equal(
        await portOf({
          method: "POST",
          url: "/bff/customer/entry",
          body: Buffer.from(JSON.stringify({ qrToken: "garbage" })),
        }),
        4300,
      );
      assert.equal(
        await portOf({ method: "GET", url: "/api/v1/public/stores/" + publicTwo + "/menu" }),
        4301,
      );
      assert.equal(
        await portOf({ method: "GET", url: "/api/v1/public/stores/" + id(98) + "/menu" }),
        4300,
      );
      // M02, two Tenants (each its own guest key), as the pilot role: a replay of the waiting scan
      // (`{resume:true}`) goes to the Store its `__Secure-bop-scan` cookie names; with no cookie,
      // or a malformed one, to no Store; naming a Store not served now, a retryable outage.
      const keyTwo = createGuestSessionCredentialProvider(randomBytes(32));
      const guestThree = await seed(3, storeTwo, publicTwo, keyTwo);
      const tenants = createCustomerStoreRouting({
        stores: [
          { ...store(storeOne, publicOne, 4300), tenantReference: id(21) },
          {
            ...store(storeTwo, publicTwo, 4301),
            tenantReference: id(22),
            hashSession: (credential) => keyTwo.hashCredential("Session", credential),
          },
        ],
      });
      const resume = (scan) =>
        tenants({
          method: "POST",
          url: "/bff/customer/entry",
          cookie: scan === undefined ? "theme=x" : "theme=x; __Secure-bop-scan=" + scan,
          body: Buffer.from(JSON.stringify({ resume: true })),
        });
      assert.equal((await resume(token(publicTwo))).port, 4301);
      assert.equal((await resume(token(publicOne))).port, 4300);
      assert.equal(await resume(undefined), null);
      assert.equal(await resume("garbage"), null);
      await assert.rejects(resume(token(id(99))), { message: "CUSTOMER_STORE_UNAVAILABLE" });
      // A Session at Tenant B reaches B (found in B's own records under B's key), and a Session
      // no Store holds reaches no Store: never the primary Store.
      assert.equal(
        (
          await tenants({
            method: "GET",
            url: "/api/v1/dine-in/session",
            cookie: cookie(guestThree),
          })
        ).port,
        4301,
      );
      assert.equal(
        await tenants({
          method: "GET",
          url: "/bff/customer/cart",
          cookie: cookie(keyTwo.generateCredential("Session")),
        }),
        null,
      );
      assert.equal(
        (await tenants({ method: "GET", url: "/bff/customer/cart", cookie: cookie(guestOne) }))
          .port,
        4300,
      );
      // stores.json names two Stores but only the first started: a scan or replay of the other is
      // a retryable outage, the first Store's own scans still reach it.
      const degraded = createCustomerStoreRouting({
        stores: [store(storeOne, publicOne, 4300)],
        multiStore: true,
      });
      await assert.rejects(
        degraded({
          method: "POST",
          url: "/bff/customer/entry",
          body: Buffer.from(JSON.stringify({ qrToken: token(publicTwo) })),
        }),
        { message: "CUSTOMER_STORE_UNAVAILABLE" },
      );
      await assert.rejects(
        degraded({
          method: "POST",
          url: "/bff/customer/entry",
          cookie: "__Secure-bop-scan=" + token(publicTwo),
          body: Buffer.from(JSON.stringify({ resume: true })),
        }),
        { message: "CUSTOMER_STORE_UNAVAILABLE" },
      );
      assert.equal(
        (
          await degraded({
            method: "POST",
            url: "/bff/customer/entry",
            body: Buffer.from(JSON.stringify({ qrToken: token(publicOne) })),
          })
        ).port,
        4300,
      );
      // Batch 79 (store-hot-reload): the routing the HTTPS entry rebuilds while running, two
      // merchants, as the pilot role. Before merchant B's Store is opened only A is served (B's
      // scan is an outage to retry); opened, B's guest reaches B from B's own records at once;
      // retired, B's codes are refused without reaching any Store, and A's own Store-scoped read
      // never finds B's guest, so a retired merchant's guest is never served from A's records.
      const merchantA = { ...store(storeOne, publicOne, 4300), tenantReference: id(21) },
        merchantB = {
          ...store(storeTwo, publicTwo, 4302),
          tenantReference: id(22),
          hashSession: (credential) => keyTwo.hashCredential("Session", credential),
        };
      const scanOf = (route, publicStoreReference) =>
        route({
          method: "POST",
          url: "/bff/customer/entry",
          body: Buffer.from(JSON.stringify({ qrToken: token(publicStoreReference) })),
        });
      const beforeOpen = createCustomerStoreRouting({ stores: [merchantA], multiStore: true });
      await assert.rejects(scanOf(beforeOpen, publicTwo), {
        message: "CUSTOMER_STORE_UNAVAILABLE",
      });
      const opened = createCustomerStoreRouting({
        stores: [merchantA, merchantB],
        multiStore: true,
      });
      assert.equal((await scanOf(opened, publicTwo)).port, 4302);
      const readsBefore = reads;
      assert.equal(
        (await opened({ method: "GET", url: "/bff/customer/cart", cookie: cookie(guestThree) }))
          .port,
        4302,
      );
      assert.ok(reads > readsBefore, "B's guest is found in B's own records");
      assert.equal(
        (await opened({ method: "GET", url: "/bff/customer/cart", cookie: cookie(guestOne) })).port,
        4300,
      );
      const afterRetire = createCustomerStoreRouting({
        stores: [merchantA],
        multiStore: true,
        retiredPublicStores: [publicTwo],
      });
      assert.equal(await scanOf(afterRetire, publicTwo), null);
      assert.equal(
        await afterRetire({
          method: "POST",
          url: "/bff/customer/entry",
          cookie: "__Secure-bop-scan=" + token(publicTwo),
          body: Buffer.from(JSON.stringify({ resume: true })),
        }),
        null,
      );
      assert.equal((await scanOf(afterRetire, publicOne)).port, 4300);
      const ownRecordsOfA = createPostgresGuestSessionEntryStore(transactions, {
        brandReference: brand,
        storeReference: storeOne,
      });
      for (const key of [credentials, keyTwo])
        assert.equal(await ownRecordsOfA.resolve(key.hashCredential("Session", guestThree)), null);
      assert.notEqual(
        await ownRecordsOfA.resolve(credentials.hashCredential("Session", guestOne)),
        null,
      );
      // A one-Store installation never reads anything.
      const single = createCustomerStoreRouting({ stores: [store(storeOne, publicOne, 4300)] });
      const quiet = reads;
      assert.equal(
        (await single({ method: "GET", url: "/x", cookie: cookie(guestTwo) })).port,
        4300,
      );
      assert.equal(reads, quiet);
    } finally {
      await pool.end();
      await admin.end();
    }
  });
});
