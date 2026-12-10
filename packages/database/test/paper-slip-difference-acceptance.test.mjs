import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { URL } from "node:url";
import pg from "pg";
import { it } from "vitest";
import {
  createPostgresCardMachinePaymentStore,
  listPaperSlipDifferences,
  parseCardMachinePaymentRecord,
  planPaperSlipDifference,
  reviveCardMachinePreparation,
} from "../../rms/payment/src/index.ts";
import { renderPilotAclSql } from "../../../tooling/environment/pilot-acl-render.mjs";
import { withIsolatedDatabase } from "../test-support/isolated-database.mjs";

const { Client } = pg;
const id = (n) => "01a70000-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const sha = "sha256:" + "b".repeat(64);

/**
 * WP-2423 batch 70 (DEC-PAPER-SLIP-AMOUNT, runbook gap G4): a paper order entered after an outage
 * whose slip took another amount than the order. The payment is recorded at the order's amount and
 * the difference beside it, in the same transaction, with its own audit, as the pilot API role
 * holding exactly the rendered pilot ACL. The day's card-machine summary adds the difference; the
 * record is append-only, belongs to a paper payment only, needs a manager above $5.00, and another
 * Store sees nothing of it.
 */
it("records a paper slip's different amount beside its payment, counted in the day's card machine total", async () => {
  await withIsolatedDatabase({ caseId: "wp2423_paper_slip" }, async (context) => {
    const admin = new Client(context.clientConfig);
    await admin.connect();
    const api = "wp2423_psd_" + context.runId,
      worker = "wp2423_psd_w_" + context.runId;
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
      const run = async (work) => {
        const client = new Client(context.clientConfig);
        await client.connect();
        try {
          await client.query("BEGIN");
          await client.query("SET LOCAL ROLE " + api);
          await client.query("SET LOCAL statement_timeout = '5s'");
          await client.query("SET LOCAL lock_timeout = '2s'");
          const result = await work({
            query: (sql, values) => client.query(sql, values === undefined ? [] : [...values]),
          });
          await client.query("COMMIT");
          return result;
        } catch (error) {
          await client.query("ROLLBACK").catch(() => undefined);
          throw error;
        } finally {
          await client.end();
        }
      };
      const scope = { tenantReference: id(3), brandReference: id(1), storeReference: id(2) };
      const store = createPostgresCardMachinePaymentStore({ scope, authorize: async () => true });
      const now = new Date().toISOString().replace(/\.\d+Z$/u, ".000Z");
      const takenAt = new Date(Date.parse(now) - 3 * 60 * 60_000).toISOString();
      const payment = (n, total, reason = "RecordedAfterOutage") =>
        parseCardMachinePaymentRecord({
          tenantReference: scope.tenantReference,
          brandReference: scope.brandReference,
          storeReference: scope.storeReference,
          cardMachinePaymentReference: id(n + 4),
          paymentIntentReference: id(n + 5),
          paymentAttemptReference: id(n + 6),
          paymentOperationReference: id(n + 7),
          operationReference: id(n + 8),
          intentDigest: sha,
          orderReference: id(n + 1),
          orderBatchReference: id(n + 2),
          submissionReference: id(n + 3),
          preparation: reviveCardMachinePreparation({
            preparationReference: id(n + 11),
            orderReference: id(n + 1),
            orderBatchReference: id(n + 2),
            submissionReference: id(n + 3),
            sourceCartReference: id(n + 12),
            sourceCartVersion: 1,
            brandReference: scope.brandReference,
            storeReference: scope.storeReference,
            guestSessionReference: id(n + 13),
            quoteReference: id(n + 14),
            capacityAllocationReference: id(n + 15),
            readiness: "PaymentPending",
            transactionBoundary: "OrderSubmissionPaymentPreparation",
            orderAllocation: { amountMinor: String(total), currencyCode: "CAD" },
            tip: { amountMinor: "0", currencyCode: "CAD" },
            total: { amountMinor: String(total), currencyCode: "CAD" },
            committedAt: takenAt,
            capacityExpiresAt: new Date(Date.parse(now) + 30 * 60_000).toISOString(),
            sourceDigest: sha,
          }),
          environment: "Test",
          slipReference: null,
          recordingReason: reason,
          takenAt: reason === "AtCounter" ? now : takenAt,
          recordedAt: now,
          actorReference: id(10),
          eventReference: id(n + 9),
          auditReference: id(n + 10),
        });
      const differenceAudits = async () =>
        (
          await admin.query(
            "SELECT count(*)::int AS n FROM platform_audit.audit_record WHERE action_code='PAYMENT_PAPER_SLIP_DIFFERENCE_RECORDED'",
          )
        ).rows[0].n;

      // The slip took $23.40 for a $21.90 order: a price changed since it was written.
      const difference = planPaperSlipDifference({
        slipTakenMinor: 2340n,
        systemTakenMinor: 2190n,
        reason: "PriceChanged",
        tender: "CardMachine",
        manager: false,
      });
      assert.deepEqual(difference, {
        slipTakenMinor: 2340n,
        systemTakenMinor: 2190n,
        differenceMinor: 150n,
        reason: "PriceChanged",
        approval: "WithinStaffLimit",
      });
      const saved = await run((tx) =>
        store.record(tx, payment(100, 2190), {
          slipConfirmation: null,
          slipDifference: { difference, auditReference: id(190) },
        }),
      );
      assert.equal(saved.status, "Created");
      // The payment stays the order's amount; the difference is its own record with who and why.
      assert.equal(saved.record.preparation.total.amountMinor, 2190n);
      assert.deepEqual(
        await run((tx) => store.slipDifference(tx, saved.record.cardMachinePaymentReference)),
        difference,
      );
      const row = (
        await admin.query(
          "SELECT tender,slip_taken_minor::int AS slip,system_taken_minor::int AS system,difference_minor::int AS difference,reason_code,approval,actor_id::text AS actor FROM rms_payment.paper_slip_difference",
        )
      ).rows;
      assert.deepEqual(row, [
        {
          tender: "CardMachine",
          slip: 2340,
          system: 2190,
          difference: 150,
          reason_code: "PriceChanged",
          approval: "WithinStaffLimit",
          actor: id(10),
        },
      ]);
      assert.equal(await differenceAudits(), 1);
      const audit = (
        await admin.query(
          "SELECT reason_code,actor_reference::text AS actor FROM platform_audit.audit_record WHERE action_code='PAYMENT_PAPER_SLIP_DIFFERENCE_RECORDED'",
        )
      ).rows[0];
      assert.deepEqual(audit, { reason_code: "PRICE_CHANGED", actor: id(10) });

      // A manager records a $7.00 shortfall (charged a wrong amount) on another paper order.
      const managerDifference = planPaperSlipDifference({
        slipTakenMinor: 1300n,
        systemTakenMinor: 2000n,
        reason: "ChargedWrongAmount",
        tender: "CardMachine",
        manager: true,
      });
      assert.equal(managerDifference.approval, "Manager");
      await run((tx) =>
        store.record(tx, payment(200, 2000), {
          slipConfirmation: null,
          slipDifference: { difference: managerDifference, auditReference: id(290) },
        }),
      );
      // The day's card machine: both payments at the orders' amounts, and the slips' difference
      // (+1.50 and -7.00), so taken plus the difference is what the machine's batch says.
      const day = await run((tx) =>
        store.summarize(tx, {
          from: new Date(Date.parse(now) - 24 * 60 * 60_000).toISOString(),
          to: new Date(Date.parse(now) + 60_000).toISOString(),
        }),
      );
      assert.equal(day.takenMinor, 4190n);
      assert.equal(day.slipDifferenceCount, 2);
      assert.equal(day.slipDifferenceMinor, -550n);
      assert.equal(day.cash.slipDifferenceCount, 0);

      // WP-2423 batch 70 review: Reports (by the day the payment was taken) and order detail (by
      // order) read the same records, with who recorded each and whether a manager did.
      const window = {
        takenFrom: new Date(Date.parse(now) - 24 * 60 * 60_000).toISOString(),
        takenTo: new Date(Date.parse(now) + 60_000).toISOString(),
      };
      const listed = await run((tx) => listPaperSlipDifferences(tx, scope, window));
      assert.deepEqual(
        listed.map((entry) => [
          entry.orderReference,
          entry.tender,
          entry.differenceMinor,
          entry.reason,
          entry.approval,
          entry.actorReference,
          entry.takenAt,
        ]),
        [
          [id(101), "CardMachine", 150n, "PriceChanged", "WithinStaffLimit", id(10), takenAt],
          [id(201), "CardMachine", -700n, "ChargedWrongAmount", "Manager", id(10), takenAt],
        ].sort((a, b) => a[0].localeCompare(b[0])),
      );
      assert.deepEqual(
        (
          await run((tx) => listPaperSlipDifferences(tx, scope, { orderReferences: [id(201)] }))
        ).map((entry) => [entry.slipTakenMinor, entry.systemTakenMinor, entry.differenceMinor]),
        [[1300n, 2000n, -700n]],
      );
      // A window before the payments were taken has none; another Store none at all.
      assert.deepEqual(
        await run((tx) =>
          listPaperSlipDifferences(tx, scope, {
            takenFrom: new Date(Date.parse(takenAt) - 60 * 60_000).toISOString(),
            takenTo: takenAt,
          }),
        ),
        [],
      );
      assert.deepEqual(
        await run((tx) =>
          listPaperSlipDifferences(tx, { ...scope, storeReference: id(9) }, window),
        ),
        [],
      );

      // A difference is never recorded for a payment taken at the counter (not paper), nor above
      // $5.00 as within the staff limit: the database refuses it even outside the product.
      await run((tx) => store.record(tx, payment(300, 1500, "AtCounter")));
      await assert.rejects(
        run(async (tx) => {
          await tx.query(
            "SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)",
            [scope.brandReference, scope.storeReference],
          );
          return tx.query(
            `INSERT INTO rms_payment.paper_slip_difference VALUES
             ($1,$2,$3,$4,$5,'CardMachine',1600,1500,100,'CAD','PriceChanged','WithinStaffLimit',$6,$7,$8)`,
            [...Object.values(scope), id(304), id(301), id(10), now, id(390)],
          );
        }),
        /does not match its payment/u,
      );
      await assert.rejects(
        run(async (tx) => {
          await tx.query(
            "SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)",
            [scope.brandReference, scope.storeReference],
          );
          return tx.query(
            `INSERT INTO rms_payment.paper_slip_difference VALUES
             ($1,$2,$3,$4,$5,'CardMachine',2700,2000,700,'CAD','PriceChanged','WithinStaffLimit',$6,$7,$8)`,
            [...Object.values(scope), id(204), id(201), id(10), now, id(391)],
          );
        }),
        /paper_slip_difference_staff_limit/u,
      );
      // The store itself refuses a difference on a non-paper payment before writing anything.
      await assert.rejects(
        run((tx) =>
          store.record(tx, payment(400, 1000, "AtCounter"), {
            slipConfirmation: null,
            slipDifference: {
              difference: planPaperSlipDifference({
                slipTakenMinor: 1100n,
                systemTakenMinor: 1000n,
                reason: "PriceChanged",
                tender: "CardMachine",
                manager: false,
              }),
              auditReference: id(490),
            },
          }),
        ),
        { code: "CARD_MACHINE_INPUT_INVALID" },
      );
      assert.equal(await differenceAudits(), 2);

      // Append-only: never changed or removed, even by the owner.
      await assert.rejects(
        admin.query("UPDATE rms_payment.paper_slip_difference SET difference_minor=1"),
        /append-only/u,
      );
      await assert.rejects(
        admin.query("DELETE FROM rms_payment.paper_slip_difference"),
        /append-only/u,
      );

      // Another Store (its own scope) sees none of it.
      const other = createPostgresCardMachinePaymentStore({
        scope: { ...scope, storeReference: id(9) },
        authorize: async () => true,
      });
      assert.equal(
        await run((tx) => other.slipDifference(tx, saved.record.cardMachinePaymentReference)),
        null,
      );
    } finally {
      await admin.query("RESET ROLE").catch(() => undefined);
      for (const name of [api, worker])
        await admin
          .query("DROP OWNED BY " + name + " CASCADE")
          .then(() => admin.query("DROP ROLE " + name))
          .catch(() => undefined);
      await admin.end();
    }
  });
});
