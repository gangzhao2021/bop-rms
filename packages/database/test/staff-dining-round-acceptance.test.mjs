import { loadDiningGuestPhones } from "../../../apps/api/src/dining-guest-phones.ts";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { appendFile, readFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import process from "node:process";
import { setTimeout as delay } from "node:timers/promises";
import { URL } from "node:url";
import pg from "pg";
import { it, vi } from "vitest";
import { createAllergenRegistryVersion } from "../../rms/catalog/src/index.ts";
import {
  createDiningGuestBindingQuery,
  createPostgresDiningCheckoutCommitmentStore,
  createPostgresDiningGuestBindingStore,
} from "../../rms/dining/src/index.ts";
import { loadOutboxEnvelope } from "../../bop/eventing/src/index.ts";
import { canonicalizeRfc8785, sha256Hex } from "../../bop/audit/src/index.ts";
import { parseSubmissionInventoryFinalValidation } from "../../rms/inventory/src/index.ts";
import {
  createPostgresReceiptOrderSource,
  createOrderNumberAllocation,
  createPostgresAdditionalDiningExecutionReader,
  createPostgresOrderBatchIdentitySource,
  createPostgresOrderSubmittedConsumer,
  createPostgresStaffDiningRoundEntryStore,
  createPostgresStaffOrderCancellationReader,
  parseAdditionalDiningBatchSnapshot,
} from "../../rms/ordering/src/index.ts";
import {
  createCardMachinePaymentEnvelope,
  createPaymentProviderSnapshot,
  createPostgresCardMachinePaymentStore,
  createPostgresOrdinaryRefundApprovalQueueRuntime,
  createPostgresPaymentReceiptCoverageSource,
  createPostgresStoreSalesPaymentLedger,
} from "../../rms/payment/src/index.ts";
import {
  createIdentityActor,
  generateHotp,
  totpTimeStep,
  verifyTotp,
} from "../../bop/identity/src/index.ts";
import { createBrand, createStore, createTenantContext } from "../../bop/tenant/src/index.ts";
import { createMerchantWorkforcePermissionSource } from "../../../apps/api/src/merchant-workforce-authority-source.ts";
import { createMerchantMfaStepUp } from "../../../apps/api/src/merchant-mfa-step-up.ts";
import { kdsOperatorProfileAllows } from "../../../apps/api/src/merchant-kds-operator-profile.ts";
import { createMerchantOrdinaryRefundRequest } from "../../../apps/api/src/merchant-ordinary-refund-request.ts";
import { createMerchantOrdinaryRefundApproval } from "../../../apps/api/src/merchant-ordinary-refund-approval.ts";
import { createMerchantOrdinaryRefundItems } from "../../../apps/api/src/merchant-ordinary-refund-items.ts";
import { createMerchantOrdinaryRefundStatus } from "../../../apps/api/src/merchant-ordinary-refund-status.ts";
import { createMerchantRefundPaymentContext } from "../../../apps/api/src/merchant-refund-payment-context.ts";
import { createMerchantCardMachineOrdinaryRefund } from "../../../apps/api/src/merchant-card-machine-ordinary-refund.ts";
import {
  createRefundReceiptIssuance,
  hasDigitalReceipt,
} from "../../../apps/api/src/refund-receipt-issuance.ts";
import { refreshInternalOrderReceiptObservations } from "../../../tooling/environment/pilot-receipt-observations.mjs";
import { createInternalRefundWorkforceContext } from "../../../tooling/environment/pilot-refund-workforce.mjs";
import { standardRefundRoleMapping } from "../../../tooling/environment/pilot-refund-role-mapping.mjs";
import { createCustomerAdditionalDiningSubmissionStore } from "../../../apps/api/src/customer-additional-dining-submission-store.ts";
import { createCustomerAdditionalDiningPaymentAdmission } from "../../../apps/api/src/customer-additional-dining-payment-store.ts";
import { createCustomerDiningSessionRead } from "../../../apps/api/src/customer-dining-session-read.ts";
import { createCustomerOrderStatusRead } from "../../../apps/api/src/customer-order-status-read.ts";
import { readCustomerReceiptFinancial } from "../../../apps/api/src/customer-receipt-financial.ts";
import {
  createMerchantCardMachinePayment,
  withPaidBatchAcceptance,
} from "../../../apps/api/src/merchant-card-machine-payment.ts";
import { createMerchantOrderAcceptanceCommand } from "../../../apps/api/src/merchant-order-acceptance-command.ts";
import { createMerchantAcceptanceConfigurationResolver } from "../../../apps/api/src/merchant-acceptance-configuration-resolver.ts";
import { createOriginalReceiptIssuance } from "../../../apps/api/src/original-receipt-issuance.ts";
import { createAdditionalReceiptIssuance } from "../../../apps/api/src/additional-receipt-issuance.ts";
import { createInternalAdditionalReceiptConsumer } from "../../../tooling/environment/pilot-additional-receipt-consumer.mjs";
import { exerciseReceiptTemplate } from "../test-support/receipt-template.mjs";
import { assertLateRoundBusinessDate } from "../test-support/round-business-date-assertions.mjs";
import { createMerchantStaffDiningRound } from "../../../apps/api/src/merchant-staff-dining-round.ts";
import { createMerchantDiningTables } from "../../../apps/api/src/merchant-dining-tables.ts";
import { createMerchantDiningTableAllergies } from "../../../apps/api/src/merchant-dining-table-allergies.ts";
import {
  fullServiceTemplate,
  navigationForStoreFeatures,
  readStoreFeatures,
} from "../../../apps/api/src/merchant-store-features.ts";
import { changeStoreFeatureSetting } from "../../rms/store/src/index.ts";
import { staffTableRoundsComposed } from "../../../tooling/environment/pilot-merchant-workspace.mjs";
import { readStaffDiningRoundPaymentPreparation } from "../../../apps/api/src/staff-dining-round-payment-preparation.ts";
import { createPersistentMerchantOrderQueue } from "../../../apps/api/src/persistent-merchant-order-queue.ts";
import { kitchenPreparation } from "../../../apps/api/src/merchant-kitchen-query.ts";
import { createOrderCapturedPaymentSource } from "../../../apps/api/src/order-captured-payment-source.ts";
import { createAdditionalOrderPaidContextSource } from "../../../apps/api/src/additional-order-paid-context-source.ts";
import { createMerchantDiningTableClosePlan } from "../../../apps/api/src/merchant-dining-table-close-plan.ts";
import { createMerchantOrderStaffCancellation } from "../../../apps/api/src/merchant-order-staff-cancellation.ts";
import { createMerchantDiningOrderCloseCommand } from "../../../apps/api/src/merchant-dining-order-close-command.ts";
import { createDiningOrderCloseConfiguration } from "../../../apps/api/src/dining-order-close-configuration.ts";
import { createMerchantDiningClosingCommand } from "../../../apps/api/src/merchant-dining-closing-command.ts";
import { createPaymentCompensationComposition } from "../../../apps/api/src/payment-compensation-composition.ts";
import { createInternalCompensationIdentity } from "../../../tooling/environment/pilot-compensation-identity.mjs";
import { renderPilotAclSql } from "../../../tooling/environment/pilot-acl-render.mjs";
import { createTransactionStatementMemo } from "../src/transaction-statement-memo.ts";
import { withIsolatedDatabase } from "../test-support/isolated-database.mjs";
import { snapshotBegin } from "../test-support/snapshot-read-runner.mjs";
import { snapshotReadStatement } from "../src/snapshot-read.ts";
import { seedAcceptanceOrderHistory } from "../test-support/acceptance-order-history.mjs";
import { seedAdditionalDiningGuest } from "../test-support/additional-dining-guest.mjs";
import { seedSubmissionCart } from "../test-support/dining-order-submission-seed.mjs";
import { seedSubmissionInventoryStock } from "../test-support/submission-inventory-stock.mjs";
import { seedSubmissionInventoryRecipe } from "../test-support/submission-inventory-recipe.mjs";
import { seedSubmissionInventoryWorkflow } from "../test-support/submission-inventory-workflow.mjs";
import { seedMerchantAcceptanceSession } from "../test-support/merchant-acceptance-session.mjs";
import { prepareRealStaffRoundStore } from "../test-support/real-staff-round-store.mjs";
import { readStoreFirstConfigurationGoverningFrom } from "../../rms/store/src/index.ts";
import { createPilotApiRole } from "../test-support/sole-operator-brand-gate.mjs";
import {
  journeyRound,
  seedJourneyAcceptance,
  seedJourneyCheckout,
  seedJourneyDining,
  seedJourneyPayment,
  seedJourneyQuote,
  seedJourneyStorePublication,
} from "../test-support/dine-in-journey-seed.mjs";

// WP-2423 item 4: only the merchant session lookup of the refund staff (manager, owner) is a test
// double, as in the dine-in journey; every other cookie (the real encrypted staff sessions) goes to
// the real scope resolution.
const signedIn = vi.hoisted(() => ({ cookies: new Set(), scopeFor: null, ended: false }));
vi.mock("../../../apps/api/src/merchant-store-scope.ts", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    createMerchantStoreScope: (source) => {
      let real = null;
      return async (tx, cookie, action, ...rest) => {
        if (signedIn.cookies.has(cookie)) return signedIn.scopeFor(tx, cookie, action);
        real ??= actual.createMerchantStoreScope(source);
        return real(tx, cookie, action, ...rest);
      };
    },
  };
});

const { Client } = pg;
const id = (n) => "01a0ff00-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const minutes = (n) => n * 60_000;
let references = 0xa000;
/** Fresh UUIDv7 whose timestamp prefix is the current instant. */
const fresh = () =>
  Date.now()
    .toString(16)
    .padStart(12, "0")
    .replace(/^(.{8})(.{4})$/u, "$1-$2") +
  "-7000-8000-" +
  (references++).toString(16).padStart(12, "0");
const now = () => new Date().toISOString();

/**
 * WP-2423 query budgets: every statement the restricted API role runs is counted, so each staff
 * command is held to a cost a busy Store can afford. Before (e597b252) every owner check inside a
 * command re-resolved the caller in full (Session, selection, membership, store assignment and
 * permission policy, ~30 statements each); now the caller is resolved once at the start and once
 * before the commit.
 */
const restricted = { statements: 0 };
// Before (e597b252) → now, statements: card-machine payment 594 → 134, its replay 60 → 60, order
// accept 639 → 271 (its replay 133 → 110), refund request 852 → 150. Answering repeated scope
// settings and already-held locks inside the transaction (transaction-statement-memo.ts, as the
// pilot runner does): card-machine payment 134 → 92, its replay 60 → 42, order accept 271 → 171
// (its replay 110 → 74), refund request 150 → 81.
const commandBudgets = {
  "card-machine payment": 130,
  "card-machine payment replay": 60,
  "order accept": 230,
  "refund request": 120,
};
/**
 * WP-2423 M35 (DEC-STAFF-ROUND-SPEED): a staff round must reach the card machine in under 2 s.
 * Every statement this process sends to PostgreSQL while one real staff round is sent is counted
 * (the per-connection SET ROLE this test's pool adds is not: the pilot logs in as its role). At
 * about 0.33 ms a statement on the pilot's container, the count is the time. Before (564b8217):
 * 8,088 statements (opening a table), 3.1–3.5 s on the container; now about 4,160 (one-trip
 * transaction setup, scope settings sent only when they change, repeated stable reads answered
 * inside a transaction, each guest check of the table cart in one transaction). The budget, 4,400,
 * is about 6% above that: 4,400 × 0.33 ms ≈ 1.45 s of database time, so a regression that would
 * take the round towards 2 s fails here. The 2 s target itself is only shown by the v15 measurement.
 */
const roundBudget = 4400;
const roundStatements = { on: false, count: 0 };
const clientQuery = pg.Client.prototype.query;
pg.Client.prototype.query = function (config, ...rest) {
  const text = typeof config === "string" ? config : config?.text;
  if (roundStatements.on && !(typeof text === "string" && text.startsWith("SET ROLE ")))
    roundStatements.count += 1;
  return clientQuery.call(this, config, ...rest);
};
async function withinRoundBudget(label, budget, work) {
  roundStatements.count = 0;
  roundStatements.on = true;
  const started = performance.now();
  let result;
  try {
    result = await work();
  } finally {
    roundStatements.on = false;
  }
  const cost = { statements: roundStatements.count, ms: Math.round(performance.now() - started) };
  if (process.env.WP2423_COST_LOG)
    await appendFile(process.env.WP2423_COST_LOG, label + " " + JSON.stringify(cost) + "\n");
  assert.ok(
    cost.statements <= budget,
    label + " ran " + cost.statements + " statements (budget " + budget + ")",
  );
  return result;
}
async function withinBudget(label, work) {
  const before = restricted.statements,
    started = performance.now();
  const result = await work();
  const cost = {
    statements: restricted.statements - before,
    ms: Math.round(performance.now() - started),
  };
  if (process.env.WP2423_COST_LOG)
    await appendFile(process.env.WP2423_COST_LOG, label + " " + JSON.stringify(cost) + "\n");
  assert.ok(
    cost.statements <= commandBudgets[label],
    label + " ran " + cost.statements + " statements (budget " + commandBudgets[label] + ")",
  );
  return result;
}
/**
 * WP-2423 Q7 slice 2 (DEC-STAFF-DINE-IN-ROUND). A table whose first round a guest paid online gets a
 * second round entered by staff for guests who don't use a phone. The round is submitted by the
 * staff command's table guest through the actual Ordering additional-round writer (Dining gate and
 * seal, Inventory reservation), exactly as a guest's round. Then, under the restricted
 * NOBYPASSRLS API role holding the rendered pilot grants (matrix plus approved additions) and real
 * merchant sessions (membership, role, permission grants, encrypted session): the Ordering staff
 * record (audit, replay, conflict, append-only, other Store), the staff command's permission
 * refusal, the order queue and table view before payment (awaiting card-machine payment, never
 * cancelled automatically), the card-machine payment of the round through the dine-in additional
 * payment admission (wrong amount, other Store, missing permission refused), the paid round as
 * Ordering's payment consumer reads it, and the "Entered by staff" marks on the order queue, the
 * kitchen and the guests' table view.
 *
 * This journey seeds its rounds, to reach the screens and the money after a round: its submission
 * has test-only policies, and the command's pipeline is a Proxy that must not be touched. The next
 * test drives the command itself. Not covered here: the acceptance-to-kitchen-ticket step after
 * payment (unchanged code behind the paid context checked here, accepted in the dine-in journey and
 * additional-round acceptance tests).
 */
it("enters a dine-in round by staff, takes its card-machine payment and marks it on every screen", async () => {
  await withIsolatedDatabase({ caseId: "wp2423_staff_round" }, async (context) => {
    const admin = new Client(context.clientConfig);
    await admin.connect();
    const api = "wp2423_sr_" + context.runId,
      worker = "wp2423_sr_w_" + context.runId;
    assert.match(api, /^wp2423_sr_[a-f0-9]+$/u);
    vi.stubEnv("NODE_ENV", "development");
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

      const base = Date.parse(
        (
          await admin.query("SELECT date_trunc('milliseconds',clock_timestamp()) AS at")
        ).rows[0].at.toISOString(),
      );
      const time = (offset) => new Date(base + offset).toISOString();
      const R1 = journeyRound({ at: time(-minutes(40)), prefix: "01a00001" });
      // The staff command's table guest submits round 2 (its own Guest session at the table).
      const staffGuest = id(0x602);
      const R2 = journeyRound({ at: time(-minutes(5)), prefix: "01a00002", submitter: staffGuest });
      const scope = R1.f.scope;
      const tenant = scope.brandReference.slice(0, 24) + "000000000900";
      const ownerScope = { tenantReference: tenant, ...scope };
      const orderReference = R1.f.request.record.order.orderReference;
      const guestSession = R1.f.request.record.guestSessionReference;
      const provider = id(1);
      const paymentScope = { ...scope, providerAccountReference: provider, environment: "Test" };

      /** One restricted-role transaction on its own connection (the pilot API's grants). */
      const transactions = ({ guc = false } = {}) => ({
        async run(work, snapshot = false) {
          const client = new Client(context.clientConfig);
          await client.connect();
          try {
            await client.query(snapshot ? snapshotBegin : "BEGIN");
            await client.query("SET LOCAL ROLE " + api);
            await client.query("SET LOCAL lock_timeout='10s'");
            await client.query("SET LOCAL statement_timeout='20s'");
            if (guc)
              await client.query(
                "SELECT set_config('bop.tenant_id',$1,true),set_config('bop.brand_id',$2,true),set_config('bop.store_id',$3,true)",
                [tenant, scope.brandReference, scope.storeReference],
              );
            // As the pilot's runner: repeats of scope settings and of locks this transaction
            // already holds are answered without a round trip (and are not counted).
            const memo = createTransactionStatementMemo(
              guc
                ? {
                    "bop.tenant_id": tenant,
                    "bop.brand_id": scope.brandReference,
                    "bop.store_id": scope.storeReference,
                  }
                : {},
            );
            let pending = 0;
            const result = await work({
              query: async (written, values) => {
                const list = values === undefined ? [] : [...values];
                // WP-2423: a snapshot read runs the pilot's statement rules (snapshot-read).
                let sql = written;
                if (snapshot) {
                  const planned = snapshotReadStatement(written);
                  if (planned.kind === "Answer") return planned.result;
                  sql = planned.sql;
                }
                const answered = pending === 0 ? memo.answer(sql, list) : null;
                if (answered !== null) return answered;
                restricted.statements += 1;
                pending += 1;
                try {
                  const answer = await client.query(sql, list);
                  memo.observe(sql, list);
                  return answer;
                } catch (error) {
                  memo.forget();
                  throw error;
                } finally {
                  pending -= 1;
                }
              },
            });
            await client.query("COMMIT");
            return result;
          } catch (error) {
            await client.query("ROLLBACK").catch(() => undefined);
            throw error;
          } finally {
            await client.end();
          }
        },
        /** WP-2423: polled merchant reads (Orders) run as the pilot's snapshot read. */
        runSnapshot(work) {
          return this.run(work, true);
        },
      });
      const ownerRunner = () => ({
        async run(work) {
          const client = new Client(context.clientConfig);
          await client.connect();
          try {
            await client.query("BEGIN");
            const result = await work({ query: (sql, values) => client.query(sql, values) });
            await client.query("COMMIT");
            return result;
          } catch (error) {
            await client.query("ROLLBACK");
            throw error;
          } finally {
            await client.end();
          }
        },
      });
      const one = async (sql, values = []) => (await admin.query(sql, values)).rows;

      // ── The table: Host H (the fixture guest) and the staff command's table guest S.
      const dining = await seedJourneyDining({
        client: admin,
        scope: ownerScope,
        round: R1,
        startedAt: time(-minutes(50)),
        guestParticipant: id(0x601),
      });
      const host = await seedAdditionalDiningGuest({
        client: admin,
        runner: ownerRunner,
        f: R1.f,
        dining: {
          ...dining,
          participant: dining.host,
          link: { paymentOperationReference: id(0x100) },
        },
        at: time(-minutes(45)),
      });
      await seedAdditionalDiningGuest({
        client: admin,
        runner: ownerRunner,
        f: R1.f,
        dining: { ...dining, participant: dining.guest },
        at: time(-minutes(44)),
        second: { idPrefix: "01909993-0000-7000-8000-", sessionReference: staffGuest },
      });
      const stock = await seedSubmissionInventoryStock({
        admin,
        runner: ownerRunner,
        ownerScope,
        actorReference: guestSession,
        at: time(-minutes(48)),
      });
      await seedSubmissionInventoryRecipe({
        admin,
        scope: ownerScope,
        actorReference: guestSession,
        at: time(-minutes(48)),
        cart: R2.f.cart,
        stock,
      });
      const inventoryWorkflow = await seedSubmissionInventoryWorkflow({
        runner: ownerRunner,
        scope: ownerScope,
        actorReference: guestSession,
        at: time(-minutes(48)),
        orderType: "DineIn",
      });

      // ── Round 1: a guest's round, paid online and accepted (owner-seeded history).
      const r1 = R1.f.request.record,
        items1 = R1.items();
      await seedAcceptanceOrderHistory(admin, {
        ...r1,
        items: items1,
        orderNumberAllocation: createOrderNumberAllocation({
          orderReference,
          allocatedAt: r1.createdAt,
          sequence: 1n,
          businessDateResolution: R1.f.request.businessDateResolution,
        }),
      });
      await seedJourneyQuote({
        runner: ownerRunner,
        scope: ownerScope,
        snapshot: { items: items1, batch: R1.batch },
        prefix: "01a10001",
      });
      const roundTotal = items1.reduce((sum, item) => sum + item.pricing.total.amountMinor, 0n);
      const refs = (n) => ({
        paymentIntent: id(n + 1),
        attempt: id(n + 2),
        observation: id(n + 3),
        webhook: id(n + 4),
        transaction: id(n + 5),
        paymentEvent: id(n + 6),
        projection: id(n + 7),
        preparation: id(n + 8),
        commitment: id(n + 9),
        paymentOperation: id(n + 10),
        providerIntent: "pi_SYNTHETICSTAFF" + n.toString(16),
        providerEvent: "evt_SYNTHETICSTAFF" + n.toString(16),
        acceptance: id(n + 11),
        acceptanceOperation: id(n + 12),
        acceptanceWorkflow: id(n + 13),
        acceptanceTransition: id(n + 14),
        disposition: id(n + 15),
        correlation: id(n + 16),
        confirmation: id(n + 17),
        confirmedEvent: id(n + 18),
        ticket: id(n + 19),
        sourceEvidence: id(n + 20),
        workPlan: id(n + 21),
        station: id(n + 22),
        routing: id(n + 23),
        preparationStep: id(n + 24),
        workItems: [id(n + 30), id(n + 31)],
      });
      const pay1 = refs(0x1000);
      await seedJourneyPayment(admin, {
        scope,
        providerAccountReference: provider,
        round: R1,
        refs: pay1,
        outcome: "Succeeded",
        requestedAt: time(-minutes(39)),
        occurredAt: time(-minutes(38)),
        totalMinor: roundTotal,
      });
      await seedJourneyAcceptance(admin, {
        scope,
        round: R1,
        items: items1,
        refs: pay1,
        staff: id(3),
        version: 1,
        previousRevision: r1.submissionReference,
        acceptedAt: time(-minutes(37)),
        kitchenAt: time(-minutes(36)),
      });

      // ── Staff sessions: front of house with staff ordering and the table operation, one
      // without staff ordering, and one at another Store of the Brand (real authorization).
      const frontOfHouse = id(0x700);
      const staffSession = await seedMerchantAcceptanceSession({
        admin,
        runner: transactions(),
        scope: ownerScope,
        actor: frontOfHouse,
        at: now(),
        extraPermissions: ["ordering.order.create_staff", "dining.operate", "kitchen.operate"],
      });
      const noOrdering = await seedMerchantAcceptanceSession({
        admin,
        runner: transactions(),
        scope: ownerScope,
        actor: id(0x701),
        at: now(),
        extraPermissions: ["dining.operate"],
        referencePrefix: "01909966",
        sessionReferencePrefix: "01909965",
      });
      const otherStore = { ...ownerScope, storeReference: id(0x7ff) };
      await admin.query(
        "INSERT INTO bop_tenant.store VALUES ($1,$2,'SYNTHETIC_OTHER_STORE','Synthetic Other Store','America/Toronto','en-CA','CAD','Active',1,$3,$3)",
        [otherStore.storeReference, scope.brandReference, time(-minutes(60))],
      );
      const elsewhere = await seedMerchantAcceptanceSession({
        admin,
        runner: transactions(),
        scope: otherStore,
        actor: id(0x702),
        at: now(),
        extraPermissions: ["ordering.order.create_staff", "dining.operate"],
        referencePrefix: "01909964",
        sessionReferencePrefix: "01909963",
      });

      // The staff command refuses a member without staff ordering before touching the table.
      const pipelineTouched = [];
      const untouchable = new Proxy(
        {},
        {
          get: (_target, name) => async () => {
            pipelineTouched.push(String(name));
            throw new Error("the table must not be touched");
          },
        },
      );
      const staffCommand = (session) =>
        createMerchantStaffDiningRound({
          persistence: { ...session.persistence, now },
          authentication: session.authentication,
          pipeline: untouchable,
          nextReference: fresh,
        })({
          sessionCookie: session.sessionCookie,
          csrf: session.csrf,
          command: {
            operationReference: fresh(),
            tableReference: dining.table.tableReference,
            lines: [
              { sellableReference: id(0x900), quantity: 1, optionSelections: [], note: null },
            ],
            tip: { kind: "None" },
            recordedAfterOutage: false,
          },
        });
      await assert.rejects(staffCommand(noOrdering), { code: "STAFF_ROUND_PERMISSION_DENIED" });
      assert.deepEqual(pipelineTouched, []);

      // ── Round 2: the staff command's table guest S submits the table Cart through the actual
      // Ordering writer, on a Dining commitment S prepared (any seated participant may).
      await seedSubmissionCart(admin, R2.f);
      const pay2 = refs(0x2000);
      const link2 = await dining.prepare(R2, {
        paymentOperationReference: pay2.paymentOperation,
        participant: dining.guest,
      });
      const evidence2 = R2.evidence(link2),
        items2 = R2.items(evidence2);
      await seedJourneyCheckout(admin, {
        round: R2,
        evidence: evidence2,
        link: link2,
        references: {
          createOperation: id(0x2101),
          checkoutSession: id(0x2102),
          details: id(0x2103),
          detailsOperation: id(0x2104),
        },
      });
      const snapshot2 = parseAdditionalDiningBatchSnapshot({
        orderReference,
        brandReference: scope.brandReference,
        storeReference: scope.storeReference,
        diningSessionReference: dining.session.diningSessionReference,
        guestSessionReference: staffGuest,
        originalOrderCreatedAt: r1.createdAt,
        expectedOrderVersion: 2,
        batchSequence: 2,
        snapshotVersion: 1,
        batch: R2.batch,
        items: items2,
      });
      await seedJourneyQuote({
        runner: ownerRunner,
        scope: ownerScope,
        snapshot: snapshot2,
        prefix: "01a10002",
      });
      let submittedEvent = null;
      const submitted = await transactions().run((tx) =>
        createCustomerAdditionalDiningSubmissionStore({
          ...scope,
          authorize: async (_tx, candidate) =>
            [guestSession, staffGuest].includes(candidate.guestSessionReference),
          audit: async (candidate) => ({
            auditId: fresh(),
            brandId: scope.brandReference,
            storeId: scope.storeReference,
            actor: { type: "System" },
            actionCode: "ORDERING_ADDITIONAL_BATCH_SUBMIT",
            targetType: "OrderingOrderBatch",
            targetId: candidate.batch.orderBatchReference,
            reasonCode: "AUTHORIZED_ADDITIONAL_BATCH_SUBMIT",
            correlationId: fresh(),
            occurredAt: candidate.batch.submittedAt,
            sourceChannel: "CUSTOMER_PWA",
            dataClassification: "Restricted",
            retentionPolicyCode: "AUDIT_DEFAULT",
            retentionPolicyVersion: 1,
          }),
          eventReference: () => {
            submittedEvent = fresh();
            return submittedEvent;
          },
          // Test-only stand-ins as in the dine-in journey: no policies required and the
          // Identity/CSRF recheck not composed. Dining gate, Inventory and the seal are real.
          currentPolicies: async (_tx, request) => ({
            ...scope,
            orderType: "DineIn",
            checkedAt: request.observedAt,
            validUntil: new Date(Date.parse(request.observedAt) + minutes(5)).toISOString(),
            required: [],
          }),
          validateCurrent: async () => undefined,
          inventory: {
            scope: ownerScope,
            stockSiteReference: stock.stockSiteReference,
            workflow: {
              ...inventoryWorkflow,
              gates: {
                ...inventoryWorkflow.gates,
                authorizeResource: async (innerTx, request) =>
                  inventoryWorkflow.gates.authorizeResource(innerTx, {
                    ...request,
                    actorReference:
                      request.actorReference === staffGuest ? guestSession : request.actorReference,
                  }),
              },
            },
            authorize: async (_tx, input) =>
              [guestSession, staffGuest].includes(input.actorReference),
            resolveExpiryCutoff: stock.resolveExpiryCutoff,
            generateReference: fresh,
            audit: {
              reasonCode: "SYNTHETIC_SUBMISSION",
              sourceChannel: "CUSTOMER_PWA",
              retentionPolicyCode: "SYNTHETIC_AUDIT",
              retentionPolicyVersion: 1,
            },
          },
          diningSealAudit: async (record) => dining.audit(record),
        }).append({
          // The writer's transaction clock at the round's own instant (test-only clock injection).
          transaction: {
            query: (sql, values) =>
              sql === "SELECT clock_timestamp() AS observed_at"
                ? Promise.resolve({
                    rows: [{ observed_at: new Date(Date.parse(R2.batch.submittedAt) + 1000) }],
                    rowCount: 1,
                  })
                : tx.query(sql, values),
          },
          snapshot: snapshot2,
          capacityLink: link2,
          checkoutValidationEvidence: evidence2,
        }),
      );
      assert.equal(submitted.status, "Created");
      // The order-status projection takes the round (the pilot worker's consumer and ports).
      const same = (q) =>
        q.brandReference === scope.brandReference && q.storeReference === scope.storeReference;
      const orderStatusConsumer = createPostgresOrderSubmittedConsumer({
        projection: {
          ...scope,
          authorize: async (_tx, q) => same(q),
          validateCurrentSource: async (_tx, p) => same(p.snapshot),
        },
        authorization: {
          authorize: async (_tx, event) =>
            event.tenantId === scope.brandReference && event.storeId === scope.storeReference,
        },
        history: { quoteVersion: 1, locale: "en-CA" },
        references: { generateGeneration: fresh, now },
        freshness: async (tx, snapshot) => {
          const batch = snapshot.batches.at(-1);
          const identity = await createPostgresOrderBatchIdentitySource({
            ...scope,
            authorize: async () => true,
          }).load(tx, {
            orderReference: snapshot.orderReference,
            orderBatchReference: batch.orderBatchReference,
            observedAt: now(),
          });
          if (!identity || identity.kind !== "Additional")
            throw new Error("ORDER_SUBMITTED_IDENTITY_UNAVAILABLE");
          const execution = await createPostgresAdditionalDiningExecutionReader({
            ...scope,
            authorize: async (_tx, q) =>
              same(q) && q.submissionReference === identity.submissionReference,
          }).loadBySubmission({
            transaction: tx,
            submissionReference: identity.submissionReference,
            observedAt: now(),
          });
          if (!execution) throw new Error("ORDER_SUBMITTED_EXECUTION_UNAVAILABLE");
          return execution.orderVersion === snapshot.sourceVersion ? "Fresh" : "Stale";
        },
      });
      assert.deepEqual(
        await transactions({ guc: true }).run(async (tx) =>
          orderStatusConsumer.consume(tx, await loadOutboxEnvelope(tx, submittedEvent)),
        ),
        { status: "processed" },
      );
      const sealed = await createPostgresDiningCheckoutCommitmentStore(ownerRunner(), ownerScope, {
        now,
      }).loadSubmission(R2.batch.submissionReference);
      assert.equal(sealed.state, "PaymentPending");
      // The tip choice staff keyed with the round (Payment's record, as the tip step writes it).
      const tipSelection = id(0x2201);
      const tipMinor = 150n;
      await admin.query(
        "INSERT INTO rms_payment.payment_tip_selection (selection_id,brand_id,store_id,payment_operation_id,submission_id,cart_id,cart_version,quote_id,guest_session_id,tip_minor,currency_code,selected_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'CAD',$11)",
        [
          tipSelection,
          scope.brandReference,
          scope.storeReference,
          sealed.paymentOperationReference,
          R2.batch.submissionReference,
          R2.batch.sourceCartReference,
          R2.batch.sourceCartVersion,
          R2.batch.quoteReference,
          staffGuest,
          tipMinor,
          R2.batch.submittedAt,
        ],
      );

      // ── The Ordering staff record: who entered the round, for which table and session.
      const entries = (selected = ownerScope) =>
        createPostgresStaffDiningRoundEntryStore({
          brandReference: selected.brandReference,
          storeReference: selected.storeReference,
          authorize: async () => true,
        });
      const operation = id(0x2301),
        auditReference = id(0x2302);
      const entry = {
        brandReference: scope.brandReference,
        storeReference: scope.storeReference,
        operationReference: operation,
        intentHash: "sha256:" + "a".repeat(64),
        actorReference: frontOfHouse,
        tableReference: dining.table.tableReference,
        diningSessionReference: dining.session.diningSessionReference,
        guestSessionReference: staffGuest,
        tipSelectionReference: tipSelection,
        recordedAfterOutage: false,
        createdAt: R2.batch.submittedAt,
        auditReference,
      };
      const recorded = await transactions().run((tx) => entries().record(tx, entry));
      assert.equal(recorded.status, "Created");
      assert.equal(
        (await transactions().run((tx) => entries().record(tx, entry))).status,
        "AlreadyRecorded",
      );
      await assert.rejects(
        transactions().run((tx) =>
          entries().record(tx, { ...entry, intentHash: "sha256:" + "b".repeat(64) }),
        ),
        { code: "STAFF_DINING_ROUND_IDEMPOTENCY_CONFLICT" },
      );
      assert.deepEqual(
        await one(
          "SELECT action_code,target_type,target_id::text,reason_code,actor_type,actor_reference::text AS actor FROM platform_audit.audit_record WHERE audit_id=$1",
          [auditReference],
        ),
        [
          {
            action_code: "ORDERING_STAFF_DINING_ROUND_STARTED",
            target_type: "DiningSession",
            target_id: dining.session.diningSessionReference,
            reason_code: "STAFF_DINING_ROUND",
            actor_type: "User",
            actor: frontOfHouse,
          },
        ],
      );
      await assert.rejects(
        admin.query("UPDATE rms_ordering.staff_dining_round_entry SET recorded_after_outage=true"),
        /append-only/u,
      );
      await assert.rejects(
        admin.query("DELETE FROM rms_ordering.staff_dining_round_entry"),
        /append-only/u,
      );
      const batch = await transactions().run((tx) => entries().loadBatch(tx, staffGuest));
      assert.equal(String(batch.orderBatchReference), R2.batch.orderBatchReference);
      assert.equal(String(batch.submissionReference), R2.batch.submissionReference);
      // Another Store of the Brand sees nothing of it (row-level security on the Store scope).
      assert.equal(
        await transactions().run((tx) => entries(otherStore).loadByOperation(tx, operation)),
        null,
      );
      assert.equal(
        (await transactions().run((tx) => entries(otherStore).listByOrders(tx, [orderReference])))
          .size,
        0,
      );

      // WP-2423 (46940b76 L6): the staff command's own authorization is one current-fact read for
      // both its permissions (staff ordering and the table operation), not two full ones. Measured
      // on the command's first transaction (authorize, then the retry lookup, which refuses the
      // recorded operation's different intent before anything touches the table).
      // Before → after (statements): 42 → 27; each staff round runs three such transactions
      // (retry lookup, staff record, reply), so about 45 fewer statements per round.
      const touchedOnReplay = [];
      const replayBefore = restricted.statements;
      await assert.rejects(
        createMerchantStaffDiningRound({
          persistence: { ...staffSession.persistence, now },
          authentication: staffSession.authentication,
          pipeline: new Proxy(
            {},
            {
              get: (_target, name) => async () => {
                touchedOnReplay.push(String(name));
                throw new Error("the table must not be touched");
              },
            },
          ),
          nextReference: fresh,
        })({
          sessionCookie: staffSession.sessionCookie,
          csrf: staffSession.csrf,
          command: {
            operationReference: operation,
            tableReference: dining.table.tableReference,
            lines: [
              { sellableReference: id(0x900), quantity: 1, optionSelections: [], note: null },
            ],
            tip: { kind: "None" },
            recordedAfterOutage: false,
          },
        }),
        { code: "STAFF_ROUND_IDEMPOTENCY_CONFLICT" },
      );
      const replayStatements = restricted.statements - replayBefore;
      if (process.env.WP2423_COST_LOG)
        await appendFile(
          process.env.WP2423_COST_LOG,
          "staff round retry lookup " + JSON.stringify({ statements: replayStatements }) + "\n",
        );
      assert.deepEqual(touchedOnReplay, []);
      assert.ok(
        replayStatements <= 35,
        "staff round retry lookup ran " + replayStatements + " statements (budget 35)",
      );

      // ── What staff charge: the round's quote total plus the tip, from owner records only.
      const prepared = await transactions().run((tx) =>
        readStaffDiningRoundPaymentPreparation(
          tx,
          { scope: ownerScope, now, nextPreparationReference: fresh, authorize: async () => true },
          {
            submissionReference: R2.batch.submissionReference,
            guestSessionReference: staffGuest,
            tipSelectionReference: tipSelection,
          },
        ),
      );
      const round2Total = items2.reduce((sum, item) => sum + item.pricing.total.amountMinor, 0n);
      assert.equal(prepared.additional, true);
      assert.equal(prepared.preparation.orderAllocation.amountMinor, round2Total);
      assert.equal(prepared.preparation.tip.amountMinor, tipMinor);
      assert.equal(prepared.preparation.total.amountMinor, round2Total + tipMinor);
      assert.equal(prepared.paymentOperationReference, sealed.paymentOperationReference);

      // ── Before payment: the order queue and the table read it as entered by staff and awaiting
      // payment, never as a failed payment. WP-2423 item 5: no payment was started for it, so staff
      // are told when it is cancelled if nobody records the card-machine payment.
      const queue = createPersistentMerchantOrderQueue({
        persistence: { ...staffSession.persistence, now },
        quoteVersion: 1,
        acceptanceConfigured: true,
      });
      const queued = async () =>
        (
          await queue({
            sessionCookie: staffSession.sessionCookie,
            afterOrderReference: null,
            orderReference,
          })
        ).items[0];
      const before = await queued();
      assert.deepEqual(
        before.batches.map((b) => [b.sequence, b.staffRound, b.paymentDue]),
        [
          [1, null, null],
          [
            2,
            // D5: Orders shows what to charge, so the payment can be recorded from there.
            {
              recordedAfterOutage: false,
              paidOnCardMachine: null,
              amountDueMinor: String(round2Total + tipMinor),
            },
            { status: "Awaiting", cancelsAt: before.batches[1]?.paymentDue?.cancelsAt },
          ],
        ],
      );
      // The Orders list polled by every tablet leaves the amount out (the order's own read above
      // builds it, from five owners' records, when staff open the payment form).
      const listedRound = (
        await queue({ sessionCookie: staffSession.sessionCookie, afterOrderReference: null })
      ).items
        .find((item) => item.orderReference === orderReference)
        ?.batches.find((b) => b.sequence === 2);
      assert.deepEqual(listedRound?.staffRound, {
        recordedAfterOutage: false,
        paidOnCardMachine: null,
        amountDueMinor: null,
      });
      assert.match(String(before.batches[1]?.paymentDue?.cancelsAt), /^\d{4}-\d\d-\d\dT.*Z$/u);
      assert.ok(Date.parse(before.batches[1].paymentDue.cancelsAt) > Date.parse(now()));
      const tableRead = createCustomerDiningSessionRead({
        scope,
        transactions: transactions(),
        credentials: host.identity.session.credentials,
        diningScope: ownerScope,
        paymentScope,
        itemRefundScope: {
          tenantReference: tenant,
          providerAccountReference: provider,
          environment: "Test",
        },
        now,
        binding: (transaction) => ({
          validate: async (session, observedAt) => {
            const evidence = await createDiningGuestBindingQuery({
              scope,
              now: () => observedAt,
              repository: createPostgresDiningGuestBindingStore(
                { run: (work) => work(transaction) },
                ownerScope,
              ),
            }).resolve({
              purpose: "GuestSessionBinding",
              diningSessionReference: session.diningSessionReference,
              participantReference: session.diningParticipantReference,
              tableReference: dining.table.tableReference,
            });
            return evidence ? "Current" : "Unavailable";
          },
        }),
      });
      const table = () =>
        tableRead.read({
          sessionCredential: host.sessionCredential,
          csrfCredential: host.csrfCredential,
        });
      const rounds = (view) =>
        view.rounds.map((round) => [
          round.roundNumber,
          round.orderedBy,
          round.status,
          round.payment,
        ]);
      assert.deepEqual(rounds(await table()), [
        [1, "You", "Queued", "Paid"],
        [2, "Staff", "AwaitingPayment", "Awaiting"],
      ]);

      // ── The card-machine payment of the round (dine-in later-round payment admission).
      // `midway` runs once inside the next payment command, after its staff member was resolved
      // and while its Payment and Ordering rows are read (WP-2423 refusal-before-commit checks).
      let midway = null;
      const admission = ({ scope: selected, preparation, allowed, kind }) => {
        assert.equal(kind, "DiningAdditional");
        const during = midway;
        midway = null;
        const authorize = async (_tx, value) =>
          value.submissionReference === String(preparation.submissionReference) &&
          value.actorReference === String(preparation.guestSessionReference) &&
          (await allowed());
        const admitted = createCustomerAdditionalDiningPaymentAdmission({
          scope: selected,
          quoteVersion: 1,
          authorizeHistory: async (tx, value) =>
            value.submissionReference === String(preparation.submissionReference) &&
            (await authorize(tx, {
              submissionReference: value.submissionReference,
              actorReference: String(preparation.guestSessionReference),
            })),
          inventory: {
            workflow: inventoryWorkflow.payment,
            authorize,
            authorizeOverride: async () => false,
            resolveExpiryCutoff: stock.resolveExpiryCutoff,
          },
        });
        if (during === null) return admitted;
        return {
          ...admitted,
          admit: async (...args) => {
            const result = await admitted.admit(...args);
            await during();
            return result;
          },
        };
      };
      const cardPayment = (session) =>
        createMerchantCardMachinePayment({
          persistence: { ...session.persistence, now },
          authentication: session.authentication,
          admission,
          environment: "Test",
          nextReference: fresh,
        });
      const payInput = (session, overrides = {}) => ({
        sessionCookie: session.sessionCookie,
        csrf: session.csrf,
        command: {
          operationReference: id(0x2401),
          orderReference,
          orderBatchReference: R2.batch.orderBatchReference,
          expectedTotalMinor: String(round2Total + tipMinor),
          slipReference: "AUTH 771204",
          takenAt: null,
          ...overrides,
        },
      });
      const counts = async () =>
        (
          await one(
            "SELECT (SELECT count(*)::int FROM rms_payment.card_machine_payment) AS payments,(SELECT count(*)::int FROM platform_eventing.outbox_event WHERE event_type='PaymentSucceeded') AS events",
          )
        )[0];
      const start = await counts();
      await assert.rejects(
        cardPayment(staffSession)(payInput(staffSession, { expectedTotalMinor: "1" })),
        {
          code: "CARD_MACHINE_AMOUNT_CHANGED",
          totalMinor: String(round2Total + tipMinor),
        },
      );
      await assert.rejects(cardPayment(noOrdering)(payInput(noOrdering)), {
        code: "CARD_MACHINE_PERMISSION_DENIED",
      });
      await assert.rejects(cardPayment(elsewhere)(payInput(elsewhere)), {
        code: "CARD_MACHINE_NOT_FOUND",
      });
      assert.deepEqual(await counts(), start);
      // WP-2423: the staff member's Session ending while the payment is being recorded (after
      // they were resolved, while the Payment and Ordering rows are read, before the commit)
      // records nothing. (A permission change cannot land mid-command: the permission policy
      // read holds SHARE locks on the permission tables, so an administrator's change waits
      // for the command to commit and applies to the next one.)
      let sessionEnded = false;
      midway = async () => {
        sessionEnded = true;
      };
      await assert.rejects(
        createMerchantCardMachinePayment({
          persistence: {
            ...staffSession.persistence,
            // The Session's idle and absolute lifetimes have passed by the commit.
            now: () => (sessionEnded ? new Date(Date.now() + 86_400_000).toISOString() : now()),
          },
          authentication: staffSession.authentication,
          admission,
          environment: "Test",
          nextReference: fresh,
        })(payInput(staffSession)),
        { code: "CARD_MACHINE_PERMISSION_DENIED" },
      );
      assert.equal(sessionEnded, true);
      assert.deepEqual(await counts(), start);
      const paid = await withinBudget("card-machine payment", () =>
        cardPayment(staffSession)(payInput(staffSession)),
      );
      assert.equal(paid.status, "Recorded");
      assert.equal(paid.amountMinor, String(round2Total + tipMinor));
      assert.equal(paid.recordingReason, "AtCounter");
      assert.deepEqual(await counts(), {
        payments: start.payments + 1,
        events: start.events + 1,
      });
      assert.equal(
        (
          await withinBudget("card-machine payment replay", () =>
            cardPayment(staffSession)(payInput(staffSession)),
          )
        ).status,
        "AlreadyRecorded",
      );
      await assert.rejects(
        cardPayment(staffSession)(payInput(staffSession, { operationReference: id(0x2402) })),
        { code: "CARD_MACHINE_ALREADY_PAID" },
      );

      // Ordering's payment consumer reads the round as a paid later round of the table Order.
      const saved = await transactions().run((tx) =>
        createPostgresCardMachinePaymentStore({
          scope: ownerScope,
          authorize: async () => true,
        }).loadByOperation(tx, id(0x2401)),
      );
      const event = await transactions().run(
        async (tx) =>
          (
            await createOrderCapturedPaymentSource({
              scope: paymentScope,
              now,
              authorize: async () => true,
            }).resolve(tx, createCardMachinePaymentEnvelope(saved))
          ).terminal.event,
      );
      assert.equal(event.eventType, "PaymentSucceeded");
      const paidContext = await transactions().run((tx) =>
        createAdditionalOrderPaidContextSource({
          scope: paymentScope,
          tenantReference: tenant,
          quoteVersion: 1,
          now,
          authorize: async () => true,
          authorizeOrder: async (_tx, request) =>
            request.submissionReference === R2.batch.submissionReference,
          authorizeInventory: async (_tx, input) => input.actorReference === staffGuest,
        }).resolve(tx, event),
      );
      assert.equal(
        String(paidContext.execution.snapshot.batch.orderBatchReference),
        R2.batch.orderBatchReference,
      );
      assert.equal(paidContext.execution.batchPhase, "Submitted");
      assert.equal(paidContext.payment.intent.paymentMethod, "StoreCardMachine");

      // ── After payment: "Entered by staff" and the card-machine payment on every screen.
      const after = await queued();
      // WP-2423 (3cd0f8dd M1): the order detail carries the tip its payments took (the tip staff
      // keyed on the card machine, plus any online tip), so staff read a total equal to what was paid.
      const afterDetail = await queue({
        sessionCookie: staffSession.sessionCookie,
        afterOrderReference: null,
        orderReference,
      });
      assert.deepEqual(afterDetail.lines.totals.tip, {
        amountMinor: String(tipMinor),
        currencyCode: "CAD",
      });
      // WP-2423 M61: the order's record names who took round 2's card-machine payment (the
      // person reading it: "You"), never an id.
      assert.deepEqual(
        afterDetail.record.payments.map((entry) => [
          entry.method,
          entry.part,
          entry.round,
          entry.by,
        ]),
        [["CardMachine", null, 2, "You"]],
      );
      assert.equal(afterDetail.record.payments[0].at, String(saved.takenAt));
      assert.doesNotMatch(JSON.stringify(afterDetail.record), /[0-9a-f]{8}-[0-9a-f]{4}-/u);
      assert.deepEqual(after.batches[1].staffRound, {
        recordedAfterOutage: false,
        amountDueMinor: null,
        paidOnCardMachine: {
          amountMinor: String(round2Total + tipMinor),
          refundedMinor: "0",
          takenAt: String(saved.takenAt),
        },
      });
      const view = await table();
      assert.deepEqual(rounds(view)[1].slice(0, 2), [2, "Staff"]);
      assert.equal(view.rounds[1].payment, "Paid");
      assert.equal(view.summary.paid.amountMinor, roundTotal + round2Total + tipMinor);
      const kitchen = await transactions().run((tx) =>
        kitchenPreparation(tx, scope, [
          {
            workItemReference: pay1.workItems[0],
            orderReference,
            orderBatchReference: R1.batch.orderBatchReference,
          },
          {
            workItemReference: id(0x2501),
            orderReference,
            orderBatchReference: R2.batch.orderBatchReference,
          },
        ]),
      );
      assert.equal(kitchen.get(pay1.workItems[0]).orderLabel.enteredByStaff, false);
      assert.equal(kitchen.get(id(0x2501)).orderLabel.enteredByStaff, true);
      assert.equal(kitchen.get(id(0x2501)).orderLabel.orderType, "DineIn");

      // WP-2423 (M171, Owner decision 17): front of house ticks the allergens this table must
      // avoid (from the Brand's TEST-only list); every kitchen ticket of the table shows them,
      // and an empty set clears them. Codes only, append-only, through the real command under
      // the restricted role.
      await admin.query("BEGIN");
      await admin.query(
        "SELECT set_config('bop.tenant_id',$1,true),set_config('bop.brand_id',$2,true),set_config('bop.store_id','',true)",
        [tenant, scope.brandReference],
      );
      await createAllergenRegistryVersion(admin, ownerScope, {
        registryVersionReference: id(0x2790),
        jurisdictionCode: "CA",
        policyDocument: "TEST-ONLY synthetic allergen list",
        entries: [
          { allergenReference: id(0x2791), code: "PEANUT", localizedNames: { "en-CA": "Peanuts" } },
          { allergenReference: id(0x2792), code: "SESAME", localizedNames: { "en-CA": "Sesame" } },
        ],
        actorReference: frontOfHouse,
        at: time(-minutes(40)),
        auditReference: id(0x2793),
      });
      await admin.query("COMMIT");
      const tableAllergies = createMerchantDiningTableAllergies({
        persistence: { ...staffSession.persistence, now },
        authentication: staffSession.authentication,
        references: { next: fresh },
      });
      // The set the screen was based on travels with each save (the table's expected state).
      const markAllergies = (operationReference, allergenCodes, basedOnAllergenCodes = []) =>
        tableAllergies({
          sessionCookie: staffSession.sessionCookie,
          csrf: staffSession.csrf,
          command: {
            operationReference,
            diningSessionReference: dining.session.diningSessionReference,
            allergenCodes,
            basedOnAllergenCodes,
          },
        });
      assert.deepEqual(await markAllergies(id(0x2794), ["SESAME", "PEANUT"]), {
        status: "Applied",
        allergenCodes: ["PEANUT", "SESAME"],
      });
      // The same operation again records nothing more; a code off the list is refused.
      assert.equal(
        (await markAllergies(id(0x2794), ["PEANUT", "SESAME"])).status,
        "AlreadyApplied",
      );
      assert.deepEqual(await markAllergies(id(0x2795), ["SHELLFISH"]), { status: "Invalid" });
      const ticketsNow = async () =>
        transactions().run((tx) =>
          kitchenPreparation(tx, scope, [
            {
              workItemReference: id(0x2501),
              orderReference,
              orderBatchReference: R2.batch.orderBatchReference,
            },
          ]),
        );
      assert.deepEqual((await ticketsNow()).get(id(0x2501)).orderLabel.tableAllergies, [
        { code: "PEANUT", name: "Peanuts" },
        { code: "SESAME", name: "Sesame" },
      ]);
      // The Tables page reads the table's marks and the list staff tick from.
      const marked = (
        await createMerchantDiningTables({
          persistence: { ...staffSession.persistence, now },
          authentication: staffSession.authentication,
        })({
          sessionCookie: staffSession.sessionCookie,
          csrf: staffSession.csrf,
          query: { afterTableReference: null, limit: 50 },
        })
      ).items.find((entry) => entry.tableAllergies !== undefined);
      assert.deepEqual(marked?.tableAllergies, ["PEANUT", "SESAME"]);
      assert.equal(
        (
          await admin.query(
            "SELECT count(*)::int AS n FROM rms_dining.dining_table_allergy_mark WHERE session_id=$1",
            [dining.session.diningSessionReference],
          )
        ).rows[0].n,
        1,
      );
      await assert.rejects(
        admin.query("UPDATE rms_dining.dining_table_allergy_mark SET allergen_codes='{}'"),
        /append-only table allergy history/u,
      );
      await assert.rejects(
        admin.query("DELETE FROM rms_dining.dining_table_allergy_mark"),
        /append-only table allergy history/u,
      );
      // Two servers: one whose Tables page still shows no marks saves Sesame alone. Peanut is
      // not dropped; the save is refused with what the table holds now.
      assert.deepEqual(await markAllergies(id(0x2797), ["SESAME"], []), {
        status: "Changed",
        allergenCodes: ["PEANUT", "SESAME"],
      });
      assert.deepEqual((await ticketsNow()).get(id(0x2501)).orderLabel.tableAllergies, [
        { code: "PEANUT", name: "Peanuts" },
        { code: "SESAME", name: "Sesame" },
      ]);
      // Two saves from the same screen state at the same moment: exactly one is recorded.
      const racing = await Promise.all([
        markAllergies(id(0x2798), ["PEANUT"], ["PEANUT", "SESAME"]),
        markAllergies(id(0x2799), ["SESAME"], ["SESAME", "PEANUT"]),
      ]);
      assert.deepEqual(racing.map((r) => r.status).sort(), ["Applied", "Changed"]);
      const won = racing.find((r) => r.status === "Applied").allergenCodes;
      assert.deepEqual(racing.find((r) => r.status === "Changed").allergenCodes, won);
      assert.equal((await markAllergies(id(0x2796), [], won)).status, "Applied");
      assert.equal((await ticketsNow()).get(id(0x2501)).orderLabel.tableAllergies, undefined);

      // WP-2423 D4: the staff round is its own business day's work. The Order opened with round 1;
      // a business day that started between the two rounds (the table left open overnight) lists
      // the Order with that day's orders, and the Tables page finds the session's one Order.
      const opened = (
        await one(
          "SELECT business_date::text AS day FROM rms_ordering.order_header WHERE order_id=$1",
          [orderReference],
        )
      )[0].day;
      const nextDay = new Date(Date.parse(opened + "T12:00:00Z") + 86_400_000)
        .toISOString()
        .slice(0, 10);
      await transactions({ guc: true }).run((tx) =>
        assertLateRoundBusinessDate(tx, scope, {
          orderReference,
          initialBatchReference: R1.batch.orderBatchReference,
          laterBatchReference: R2.batch.orderBatchReference,
          openedBusinessDate: opened,
          todayStartsAt: new Date(
            (Date.parse(r1.createdAt) + Date.parse(R2.batch.submittedAt)) / 2,
          ).toISOString(),
          todayBusinessDate: nextDay,
          diningSessionReference: dining.session.diningSessionReference,
        }),
      );

      await exerciseServerSideAcceptance({
        one,
        scope,
        orderReference,
        R2,
        paymentScope,
        tenant,
        staffSession,
        frontOfHouse,
        inventoryWorkflow,
        staffGuest,
        queued,
        record: cardPayment(staffSession),
        payInput: payInput(staffSession),
      });

      // ── WP-2423 (v15 3cd0f8dd H1): the guest's order page, read by the restricted API role,
      // counts round 2 (paid on the Store's card machine, with the tip staff keyed) with round 1
      // (paid online), so the table is never shown as owing money.
      const hostStatus = await createCustomerOrderStatusRead({
        scope,
        transactions: transactions(),
        credentials: host.identity.session.credentials,
        diningScope: ownerScope,
        paymentScope,
        itemRefundScope: {
          tenantReference: tenant,
          providerAccountReference: provider,
          environment: "Test",
        },
        now,
        binding: (transaction) => ({
          validate: async (session, observedAt) => {
            const evidence = await createDiningGuestBindingQuery({
              scope,
              now: () => observedAt,
              repository: createPostgresDiningGuestBindingStore(
                { run: (work) => work(transaction) },
                ownerScope,
              ),
            }).resolve({
              purpose: "GuestSessionBinding",
              diningSessionReference: session.diningSessionReference,
              participantReference: session.diningParticipantReference,
              tableReference: dining.table.tableReference,
            });
            return evidence ? "Current" : "Unavailable";
          },
        }),
      }).read({
        sessionCredential: host.sessionCredential,
        csrfCredential: host.csrfCredential,
        orderReference,
      });
      const machinePaid = hostStatus.sources.payments.filter(
        (payment) => payment.method === "CardMachine",
      );
      assert.deepEqual(
        machinePaid.map((payment) => [
          payment.status,
          payment.amount.amountMinor,
          payment.orderBatchReference,
        ]),
        [["Succeeded", round2Total + tipMinor, R2.batch.orderBatchReference]],
      );
      const onlinePaid = hostStatus.sources.payments
        .filter((payment) => payment.status === "Succeeded" && payment.method === undefined)
        .reduce((sum, payment) => sum + payment.amount.amountMinor, 0n);
      assert.ok(onlinePaid > 0n, "round 1 was paid online");
      // The round's tip is part of what was paid (the page's total is what was paid).
      assert.deepEqual(
        hostStatus.sources.tips.find(
          (entry) => entry.orderBatchReference === R2.batch.orderBatchReference,
        )?.amount,
        { amountMinor: tipMinor, currencyCode: "CAD" },
      );
      // The receipt's payment section reads the same two tenders (Payment's settlement figures).
      const receiptPaid = await transactions().run((tx) =>
        readCustomerReceiptFinancial(
          tx,
          { scope: ownerScope, providerAccountReference: provider, environment: "Test" },
          { orderReference, observedAt: now() },
          async () => true,
        ),
      );
      assert.deepEqual(
        [
          receiptPaid.capturedMinor,
          receiptPaid.paidOnlineMinor,
          receiptPaid.paidOnCardMachineMinor,
        ],
        [onlinePaid + round2Total + tipMinor, onlinePaid, round2Total + tipMinor],
      );

      // ── v15 2026-10-15: round 2 was paid while a third round staff entered was still unpaid
      // (Ordering facts of round 3 seeded by the owner, test-only: the round writer path is the
      // one round 2 took above). The table's receipt covers the paid rounds and leaves round 3
      // off; round 3 is then cancelled unpaid and the card-machine refunds of round 2 append
      // refund versions to that receipt.
      const R3 = await seedUnpaidRound(admin, {
        from: R2.batch.orderBatchReference,
        at: now(),
        id: (k) => id(0x3000 + k),
      });
      const refreshReceiptObservations = receiptObservationRefresh({
        admin,
        runner: transactions({ guc: true }),
        scope,
        provider,
        fresh,
        now,
      });
      await exerciseCardMachineRoundReceipt({
        admin,
        context,
        // The pilot's business consumers run on the API role's grants (consumer inbox included).
        worker: api,
        tenant,
        scope,
        ownerScope,
        provider,
        orderReference,
        items1,
        items2,
        unpaid: R3,
        saved,
        paid1At: time(-minutes(38)),
        refreshReceiptObservations,
        time,
      });
      await cancelUnpaidRound(admin, {
        tenant,
        scope,
        orderReference,
        round: R3,
        id: (k) => id(0x3400 + k),
      });

      await exerciseCardMachinePartialRefund({
        admin,
        one,
        transactions,
        tenant,
        scope,
        ownerScope,
        provider,
        orderReference,
        rounds: { R1, R2, items1, items2, roundTotal, round2Total, tipMinor },
        saved,
        staffSession,
        elsewhere,
        refreshReceiptObservations,
        time,
      });

      await exerciseGuestsLeftOrderClose({
        admin,
        one,
        transactions,
        tenant,
        scope,
        ownerScope,
        provider,
        orderReference,
        dining,
        rounds: { R1, R2, roundTotal, round2Total, tipMinor },
        pay1,
        saved,
      });
    } finally {
      vi.unstubAllEnvs();
      signedIn.cookies = new Set();
      signedIn.scopeFor = null;
      for (const name of [api, worker]) {
        await admin.query("DROP OWNED BY " + name).catch(() => undefined);
        await admin.query("DROP ROLE " + name).catch(() => undefined);
      }
      await admin.end();
    }
  });
});

/**
 * WP-2423 item 10: the real staff round command on a real Store. A party is seated; the pilot's own
 * composition (createInternalCounterOrder, tooling/environment) takes the round through table QR
 * entry, Join, Dining binding, the table's Cart, Quote v2 with tax, details, checkout, submission
 * and tip, under the restricted API role holding the rendered pilot ACL. Then the card machine
 * takes it through the dine-in payment admission. Only owner setup facts are seeded (see the helper).
 */
it("the real staff round command takes a round from table entry to the card machine", async () => {
  await withIsolatedDatabase({ caseId: "wp2423_real_round" }, async (context) => {
    const admin = new Client(context.clientConfig);
    await admin.connect();
    vi.stubEnv("NODE_ENV", "development");
    const api = await createPilotApiRole(admin, context, "wp2423_rr");
    let store = null;
    try {
      store = await prepareRealStaffRoundStore({ admin, context, api, paymentTiming: "PayFirst" });
      const { soup, tableReference, reference } = store;
      const rows = async (sql, values = []) => (await admin.query(sql, values)).rows;
      const serverActor = id(0x710);
      const server = await store.staff(serverActor, [
        "ordering.order.create_staff",
        "dining.operate",
        "dining.session.close",
      ]);
      const tablesOnly = await store.staff(id(0x711), ["dining.operate"]);
      const as = (who) => ({ sessionCookie: who.sessionCookie, csrf: who.csrf });
      const line = (quantity, sellableReference = soup.skuReference, note = null) => ({
        sellableReference,
        quantity,
        optionSelections: [],
        note,
      });
      const send = async (who, command) =>
        (await store.counterFor(who)).staffDiningRound({
          ...as(who),
          command: {
            operationReference: reference(),
            tableReference,
            tip: { kind: "None" },
            recordedAfterOutage: false,
            ...command,
          },
        });
      const counts = async () =>
        (
          await rows(
            "SELECT (SELECT count(*)::int FROM rms_ordering.order_batch) AS batches,(SELECT count(*)::int FROM rms_ordering.staff_dining_round_entry) AS entries,(SELECT count(*)::int FROM rms_inventory.stock_reservation_version) AS reservations",
          )
        )[0];
      const balance = async () =>
        (await rows("SELECT on_hand,reserved,available FROM rms_inventory.stock_balance"))[0];
      // The table is free: the first round opens it (WP-2423 2026-11-03: this used to always fail).
      const empty = await counts();

      // Without the staff ordering permission nothing is touched.
      await assert.rejects(send(tablesOnly, { lines: [line(1)] }), {
        code: "STAFF_ROUND_PERMISSION_DENIED",
      });
      assert.deepEqual(await counts(), empty);

      // The first round: priced by the Quote from the Owner's price, with 13 % tax and a 15 % tip,
      // all integer minor units. The amount staff charge is its total.
      const firstOperation = reference();
      const firstLines = [line(2, soup.skuReference, "no onions")];
      // M35: the round that opens the table, from Send to the card machine's amount.
      const first = await withinRoundBudget("staff round (opens the table)", roundBudget, () =>
        send(server, {
          operationReference: firstOperation,
          lines: firstLines,
          tip: { kind: "Percent", percent: 15 },
        }),
      );
      assert.deepEqual(
        [
          first.status,
          first.payLater,
          first.recordedAfterOutage,
          first.orderMinor,
          first.tipMinor,
          first.totalMinor,
          first.tableLabel,
        ],
        ["Placed", false, false, "1469", "195", "1664", "T01"],
      );
      assert.ok(Date.parse(first.payBy) > Date.now(), "the card machine has a deadline");
      // v15 batch-5: staff are told the minute the round is really cancelled at, the one Tables
      // and Orders show (its payment window), never a later one from the payment clock.
      const windowEnd = (
        await rows(
          `SELECT to_char((l.created_at+interval '30 minutes') AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS at
           FROM rms_ordering.order_capacity_link l WHERE l.order_batch_id=$1 AND l.link_json->>'owner'='Dining'`,
          [first.orderBatchReference],
        )
      )[0].at;
      assert.equal(first.payBy, windowEnd);
      assert.deepEqual(
        await rows(
          "SELECT quantity,transaction_snapshot_json->'catalog'->>'sellableReference' AS sku,transaction_snapshot_json->>'customerNote' AS customer_note FROM rms_ordering.order_item WHERE order_batch_id=$1",
          [first.orderBatchReference],
        ),
        [{ quantity: 2, sku: soup.skuReference, customer_note: "no onions" }],
      );
      // Who entered it, for which table, audited; and its stock is held.
      const entry = async () =>
        rows(
          "SELECT e.actor_id::text AS actor,e.table_id::text AS table_ref,e.recorded_after_outage,a.action_code,a.actor_reference::text AS audit_actor FROM rms_ordering.staff_dining_round_entry e JOIN platform_audit.audit_record a ON a.audit_id=e.audit_id ORDER BY e.created_at",
        );
      assert.deepEqual((await entry())[0], {
        actor: serverActor,
        table_ref: tableReference,
        recorded_after_outage: false,
        action_code: "ORDERING_STAFF_DINING_ROUND_STARTED",
        audit_actor: serverActor,
      });
      const held = await balance();
      assert.deepEqual([held.reserved, held.available], ["2", "98"]);

      // A retry of the same command returns the same round and sends nothing.
      const placed = await counts();
      const retried = await send(server, {
        operationReference: firstOperation,
        lines: firstLines,
        tip: { kind: "Percent", percent: 15 },
      });
      assert.equal(retried.status, "AlreadyPlaced");
      assert.equal(retried.orderBatchReference, first.orderBatchReference);
      assert.equal(retried.totalMinor, first.totalMinor);
      assert.deepEqual(await counts(), placed);
      // The same operation for another round is refused, not merged.
      await assert.rejects(send(server, { operationReference: firstOperation, lines: [line(1)] }), {
        code: "STAFF_ROUND_IDEMPOTENCY_CONFLICT",
      });
      assert.deepEqual(await counts(), placed);

      // More than the stock left: the Cart's own stock check names the line, nothing is ordered,
      // and the next round is not refused for it.
      await assert.rejects(send(server, { lines: [line(99)] }), {
        code: "STAFF_ROUND_ITEM_UNAVAILABLE",
        lineIndex: 0,
      });
      assert.deepEqual(await counts(), { ...placed, entries: placed.entries + 1 });
      assert.deepEqual(await balance(), held);

      // A later round of the table's Order, a paper round taken during an outage.
      // M35: a later round of an open table.
      const secondOperation = reference();
      const second = await withinRoundBudget("staff round (later round)", roundBudget, () =>
        send(server, {
          operationReference: secondOperation,
          lines: [line(1)],
          recordedAfterOutage: true,
        }),
      );
      assert.deepEqual(
        [second.status, second.orderReference, second.recordedAfterOutage, second.totalMinor],
        ["Placed", first.orderReference, true, "735"],
      );
      assert.notEqual(second.orderBatchReference, first.orderBatchReference);
      assert.equal((await entry()).at(-1).recorded_after_outage, true);
      // Owner 2026-11-03: the kitchen sees it came from a paper slip, so nothing is made twice.
      const paperKitchen = await store.asApi((tx) =>
        kitchenPreparation(tx, store.scope, [
          {
            workItemReference: id(0x2601),
            orderReference: first.orderReference,
            orderBatchReference: second.orderBatchReference,
          },
          {
            workItemReference: id(0x2602),
            orderReference: first.orderReference,
            orderBatchReference: first.orderBatchReference,
          },
        ]),
      );
      assert.equal(paperKitchen.get(id(0x2601)).takenOnPaper, true);
      assert.equal(paperKitchen.get(id(0x2602)).takenOnPaper, undefined);
      assert.deepEqual((await balance()).reserved, "3");

      // The first round stays payable after the refused attempt and the later round moved the
      // table's session (2026-11-03: they used to make it unpayable).
      // ── The card machine takes the first round through the real payment admission.
      const { cardMachinePayment } = await store.counterFor(server);
      const pay = (overrides = {}) =>
        cardMachinePayment({
          ...as(server),
          command: {
            operationReference: reference(),
            orderReference: first.orderReference,
            orderBatchReference: first.orderBatchReference,
            expectedTotalMinor: first.totalMinor,
            slipReference: "AUTH 771204",
            takenAt: null,
            ...overrides,
          },
        });
      await assert.rejects(pay({ expectedTotalMinor: "1" }), {
        code: "CARD_MACHINE_AMOUNT_CHANGED",
        totalMinor: first.totalMinor,
      });
      // WP-2423 M160: a paid-at time entered after an outage from before the Store started using
      // the system would be in no report or settlement (an outage is always after that): it is
      // refused and nothing is written; a time after it is taken (below, at the counter now).
      const [owner] = await rows(
        "SELECT brand_id::text AS brand,store_id::text AS store FROM rms_ordering.order_header WHERE order_id=$1",
        [first.orderReference],
      );
      const opening = await readStoreFirstConfigurationGoverningFrom(
        { query: (sql, values) => admin.query(sql, [...values]) },
        { brandReference: owner.brand, storeReference: owner.store },
      );
      assert.ok(opening !== null && Date.now() - Date.parse(opening) < 71 * 3_600_000);
      const paymentsBefore = await rows(
        "SELECT count(*)::int AS n FROM rms_payment.card_machine_payment",
      );
      await assert.rejects(pay({ takenAt: new Date(Date.parse(opening) - 1).toISOString() }), {
        code: "CARD_MACHINE_TAKEN_BEFORE_RECORDS",
      });
      assert.deepEqual(
        await rows("SELECT count(*)::int AS n FROM rms_payment.card_machine_payment"),
        paymentsBefore,
      );
      // DEC-PAPER-ORDER-PAID-AT-SEND (v15 batch-5 review): a paper send checks its paid-at the same
      // way before anything is placed (the pilot composition, as the pilot API role), so a time
      // the payment record would refuse never leaves a placed, unpaid paper order behind.
      const { paperPaidAtCheck } = await store.counterFor(server);
      await assert.rejects(
        paperPaidAtCheck({
          ...as(server),
          takenAt: new Date(Date.parse(opening) - 1).toISOString(),
        }),
        { code: "CARD_MACHINE_TAKEN_BEFORE_RECORDS" },
      );
      await assert.rejects(
        paperPaidAtCheck({
          ...as(server),
          takenAt: new Date(Date.now() + 5 * 60_000).toISOString(),
        }),
        { code: "CARD_MACHINE_INPUT_INVALID" },
      );
      await paperPaidAtCheck({
        ...as(server),
        takenAt: new Date(Math.max(Date.parse(opening) + 1000, Date.now() - 60_000)).toISOString(),
      });
      assert.deepEqual(
        await rows("SELECT count(*)::int AS n FROM rms_payment.card_machine_payment"),
        paymentsBefore,
      );
      // WP-2423 (v15 fabf0261): the first round was sent live in the system, so it is paid as it
      // is recorded. A back-dated paid-at for it (the counter and Orders never send one) is
      // refused and nothing is written; only a round taken on paper has an earlier paid-at.
      const [{ at: firstEnteredAt }] = await rows(
        "SELECT min(created_at) AS at FROM rms_ordering.staff_dining_round_entry",
      );
      const earlier = new Date(
        Math.max(Date.parse(opening) + 1000, firstEnteredAt.getTime() - 60_000),
      ).toISOString();
      await assert.rejects(pay({ takenAt: earlier }), { code: "CARD_MACHINE_INPUT_INVALID" });
      assert.deepEqual(
        await rows("SELECT count(*)::int AS n FROM rms_payment.card_machine_payment"),
        paymentsBefore,
      );
      const operationReference = reference();
      const paid = await pay({ operationReference });
      assert.deepEqual([paid.status, paid.amountMinor], ["Recorded", "1664"]);
      assert.equal((await pay({ operationReference })).status, "AlreadyRecorded");

      // The paper round was paid on paper during the outage, before it was entered: recorded at
      // that time, as recorded after the outage.
      const paperPayOperation = reference();
      const paidLater = await pay({
        operationReference: paperPayOperation,
        orderBatchReference: second.orderBatchReference,
        expectedTotalMinor: second.totalMinor,
        takenAt: earlier,
      });
      assert.deepEqual(
        [paidLater.status, paidLater.amountMinor, paidLater.recordingReason, paidLater.takenAt],
        ["Recorded", "735", "RecordedAfterOutage", earlier],
      );
      // DEC-PAPER-SEND-IDEMPOTENT (v15 batch-9 L5): the paper round's send is sent again after a
      // lost answer, once its payment is recorded and the server accepted it with that record
      // (as the pilot does, WP-2423 D1; the round then no longer waits for payment): the same
      // round comes back from its payment record, read under this restricted role, at the amounts
      // it holds and marked paid (never "didn't go through"), and nothing new is ordered.
      const acceptedWithPayment = await withPaidBatchAcceptance(cardMachinePayment, {
        accept: await store.acceptanceFor(server),
        nextReference: reference,
      })({
        ...as(server),
        command: {
          operationReference: paperPayOperation,
          orderReference: first.orderReference,
          orderBatchReference: second.orderBatchReference,
          expectedTotalMinor: second.totalMinor,
          slipReference: "AUTH 771204",
          takenAt: earlier,
        },
      });
      assert.deepEqual(
        [acceptedWithPayment.status, acceptedWithPayment.acceptance],
        ["AlreadyRecorded", "Accepted"],
      );
      const beforeReplay = await counts();
      const replayed = await send(server, {
        operationReference: secondOperation,
        lines: [line(1)],
        recordedAfterOutage: true,
      });
      assert.deepEqual(
        [
          replayed.status,
          replayed.orderReference,
          replayed.orderBatchReference,
          replayed.orderNumber,
          replayed.totalMinor,
          replayed.payLater,
          replayed.recordedAfterOutage,
          replayed.paid,
        ],
        [
          "AlreadyPlaced",
          first.orderReference,
          second.orderBatchReference,
          second.orderNumber,
          "735",
          false,
          true,
          true,
        ],
      );
      assert.deepEqual(await counts(), beforeReplay);

      assert.deepEqual(
        await rows(
          "SELECT order_allocation_minor::text AS round,tip_minor::text AS tip,total_minor::text AS total,slip_reference FROM rms_payment.card_machine_payment ORDER BY total_minor DESC",
        ),
        [
          { round: "1469", tip: "195", total: "1664", slip_reference: "AUTH 771204" },
          { round: "735", tip: "0", total: "735", slip_reference: "AUTH 771204" },
        ],
      );

      // b11 review: a table that pays each round paid two paper rounds with one swipe. Another
      // round of the same seating's order carries the same slip: the send's check (as the
      // restricted role) lets it through for that seating, and its payment is recorded. A send
      // that names no seating is refused unless staff confirm the slip, and this round's payment
      // operation is never accepted for a new round.
      const [{ seating }] = await rows(
        "SELECT dining_session_id::text AS seating FROM rms_ordering.staff_dining_round_entry WHERE operation_id=$1",
        [secondOperation],
      );
      const slipCheck = (paperSlip) =>
        paperPaidAtCheck({
          ...as(server),
          takenAt: earlier,
          paperSlip: {
            slipReference: "auth 771204",
            paymentOperationReference: reference(),
            orderOperationReference: reference(),
            ...paperSlip,
          },
        });
      await slipCheck({ tableReference, diningSessionReference: seating });
      // b12 (DEC-PAPER-SLIP-SAME-TABLE): staff send "Another order for this table" naming no
      // seating; the server takes the table's current seating, so the round goes through with no
      // question. A seating that is not the table's, or another table, still asks staff.
      await slipCheck({ tableReference });
      await assert.rejects(slipCheck({ tableReference, diningSessionReference: id(0x3f01) }), {
        code: "CARD_MACHINE_SLIP_ALREADY_RECORDED",
        slipOrderNumber: second.orderNumber,
      });
      await assert.rejects(slipCheck({ tableReference: id(0x3f02) }), {
        code: "CARD_MACHINE_SLIP_ALREADY_RECORDED",
        slipOrderNumber: second.orderNumber,
      });
      // b12: the paper round sent again after its paid-at passed the 3-day window is let through
      // to its own replay (which names its order); a new send with that paid-at is refused.
      const pastWindow = (orderOperationReference) =>
        paperPaidAtCheck({
          ...as(server),
          takenAt: new Date(Date.now() - 73 * 3_600_000).toISOString(),
          paperSlip: {
            slipReference: null,
            paymentOperationReference: reference(),
            orderOperationReference,
          },
        });
      await pastWindow(secondOperation);
      await assert.rejects(pastWindow(reference()), { code: "CARD_MACHINE_INPUT_INVALID" });
      await slipCheck({ tableReference, slipConfirmation: "DifferentSlipSameReference" });
      await assert.rejects(
        slipCheck({
          tableReference,
          diningSessionReference: seating,
          paymentOperationReference: paperPayOperation,
          slipConfirmation: "SameSlipAlsoPaysThisOrder",
        }),
        { code: "CARD_MACHINE_SLIP_ALREADY_RECORDED", slipOrderNumber: second.orderNumber },
      );
      const sharedRound = await send(server, {
        lines: [line(1)],
        recordedAfterOutage: true,
      });
      assert.equal(sharedRound.orderReference, first.orderReference);
      const sharedPaid = await pay({
        orderBatchReference: sharedRound.orderBatchReference,
        expectedTotalMinor: sharedRound.totalMinor,
        slipReference: "AUTH 771204",
        takenAt: earlier,
      });
      assert.deepEqual(
        [sharedPaid.status, sharedPaid.recordingReason],
        ["Recorded", "RecordedAfterOutage"],
      );
      // The shared slip is recorded once per payment, and its audit names the earlier round.
      assert.deepEqual(
        await rows(
          `SELECT a.after_summary_json AS summary FROM rms_payment.card_machine_payment p
           JOIN platform_audit.audit_record a ON a.audit_id=p.audit_id WHERE p.order_batch_id=$1`,
          [sharedRound.orderBatchReference],
        ),
        [
          {
            summary: {
              amountMinor: sharedRound.totalMinor,
              recordingReason: "RecordedAfterOutage",
              slipAlsoRecordedWithRound: second.orderBatchReference,
            },
          },
        ],
      );
      // An older page still asks and staff answer "Same slip, it also paid for this order" for a
      // round of the same order: the answer is kept in the audit with the earlier round.
      const confirmedRound = await send(server, { lines: [line(1)], recordedAfterOutage: true });
      await pay({
        orderBatchReference: confirmedRound.orderBatchReference,
        expectedTotalMinor: confirmedRound.totalMinor,
        slipReference: "AUTH 771204",
        takenAt: earlier,
        slipConfirmation: "SameSlipAlsoPaysThisOrder",
      });
      assert.deepEqual(
        await rows(
          `SELECT a.after_summary_json AS summary FROM rms_payment.card_machine_payment p
           JOIN platform_audit.audit_record a ON a.audit_id=p.audit_id WHERE p.order_batch_id=$1`,
          [confirmedRound.orderBatchReference],
        ),
        [
          {
            summary: {
              amountMinor: confirmedRound.totalMinor,
              recordingReason: "RecordedAfterOutage",
              slipConfirmation: "SameSlipAlsoPaysThisOrder",
              slipAlsoRecordedWithRound: second.orderBatchReference,
            },
          },
        ],
      );

      // DEC-PAPER-SEND-IDEMPOTENT (b11 major): a third round is left unpaid until the System
      // takes it off; sent again with the same operation (the answer was lost), it is named by
      // its order and table under this restricted role, never offered for a card-machine charge,
      // and nothing new is ordered or charged.
      const thirdOperation = reference();
      const third = await send(server, { operationReference: thirdOperation, lines: [line(1)] });
      assert.equal(third.status, "Placed");
      const unpaidAgain = await send(server, {
        operationReference: thirdOperation,
        lines: [line(1)],
      });
      assert.deepEqual([unpaidAgain.status, unpaidAgain.paid], ["AlreadyPlaced", undefined]);
      const [{ version: thirdVersion }] = await rows(
        "SELECT max(version)::int AS version FROM rms_ordering.order_revision WHERE order_id=$1",
        [first.orderReference],
      );
      await cancelUnpaidRound(admin, {
        tenant: store.ownerScope.tenantReference,
        scope: store.ownerScope,
        orderReference: first.orderReference,
        round: {
          orderBatchReference: third.orderBatchReference,
          submissionReference: (
            await rows(
              "SELECT submission_id::text AS s FROM rms_ordering.order_batch WHERE order_batch_id=$1",
              [third.orderBatchReference],
            )
          )[0].s,
          orderVersion: thirdVersion,
          items: (
            await rows(
              "SELECT order_item_id::text AS i FROM rms_ordering.order_item WHERE order_batch_id=$1",
              [third.orderBatchReference],
            )
          ).map((row) => row.i),
        },
        id: (k) => id(0x3500 + k),
      });
      const beforeEnded = await counts();
      const paymentsBeforeEnded = await rows(
        "SELECT count(*)::int AS n FROM rms_payment.card_machine_payment",
      );
      await assert.rejects(send(server, { operationReference: thirdOperation, lines: [line(1)] }), {
        code: "STAFF_ROUND_ALREADY_SENT",
        placedOrderNumber: third.orderNumber,
        placedTableLabel: "T01",
      });
      assert.deepEqual(await counts(), beforeEnded);
      assert.deepEqual(
        await rows("SELECT count(*)::int AS n FROM rms_payment.card_machine_payment"),
        paymentsBeforeEnded,
      );

      // Staff sending rounds are no phones at the table (2026-11-03: "Phone 1 just joined").
      const [{ session }] = await rows(
        "SELECT dining_session_id::text AS session FROM rms_ordering.staff_dining_round_entry LIMIT 1",
      );
      assert.deepEqual(
        await store.asApi((tx) => loadDiningGuestPhones(tx, store.ownerScope, session)),
        [],
      );

      // The restricted role is what ran all this: it is not the owner and cannot bypass RLS.
      assert.deepEqual(
        await store.asApi(async (tx) => {
          const seen = await tx.query(
            "SELECT current_user AS who,(SELECT rolbypassrls FROM pg_roles WHERE rolname=current_user) AS bypass",
            [],
          );
          return seen.rows[0];
        }),
        { who: api, bypass: false },
      );
    } finally {
      vi.unstubAllEnvs();
      if (store !== null) await store.close();
      for (const name of [api, api + "_w"]) {
        await admin.query("DROP OWNED BY " + name).catch(() => undefined);
        await admin.query("DROP ROLE " + name).catch(() => undefined);
      }
      await admin.end();
    }
  });
});

/**
 * WP-2423 M08 (simulation blocker, hotpot dinner): with counter ordering off (the full-service
 * setting) the Tables panel offered no "Take order for table", although the Store features page,
 * the last-orders banner and the guest page all say table rounds still work. Under the restricted
 * API role with the rendered pilot ACL and real staff sessions: the owner turns counter ordering
 * off; the navigation drops the walk-up screen; the Tables read still offers table rounds to the
 * server (and not to a Tables-only role); the pilot's real staff round command sends the round,
 * attributed and audited, confirmed for the kitchen; the walk-up counter order is refused with
 * COUNTER_ORDER_TURNED_OFF and writes nothing. Synthetic TEST references only.
 */
it("with counter ordering off a table round still reaches the kitchen and a walk-up order is refused", async () => {
  await withIsolatedDatabase({ caseId: "wp2423_m08" }, async (context) => {
    const admin = new Client(context.clientConfig);
    await admin.connect();
    vi.stubEnv("NODE_ENV", "development");
    const api = await createPilotApiRole(admin, context, "wp2423_m08");
    let store = null;
    try {
      store = await prepareRealStaffRoundStore({ admin, context, api });
      const { soup, tableReference, reference, ownerScope } = store;
      const owner = id(0x7a2);
      const rows = async (sql, values = []) => (await admin.query(sql, values)).rows;
      const serverActor = id(0x7a0);
      const server = await store.staff(serverActor, [
        "ordering.order.create_staff",
        "dining.operate",
      ]);
      const tablesOnly = await store.staff(id(0x7a1), ["dining.operate"]);
      const as = (who) => ({ sessionCookie: who.sessionCookie, csrf: who.csrf });

      // The owner applies the full-service template: counter ordering off.
      const applied = await store.asApi((tx) =>
        changeStoreFeatureSetting(tx, ownerScope, {
          operationReference: reference(),
          expectedVersion: 0,
          template: "FullService",
          modules: {
            counterOrder: true,
            pickup: true,
            inventory: true,
            loyalty: true,
            complianceDocuments: true,
            alcohol: false,
            ...fullServiceTemplate,
          },
          actorReference: owner,
          observedAt: new Date().toISOString(),
        }),
      );
      assert.equal(applied.counterOrder, false);
      // The sidebar drops the walk-up "Counter order" screen (unchanged).
      const features = await store.asApi((tx) => readStoreFeatures(tx, store.scope, "Refuse"));
      assert.deepEqual(
        navigationForStoreFeatures(
          [
            { screenId: "OPS-ORDER-ENTRY", href: "/operations/order-entry" },
            { screenId: "DIN-FLOOR-BOARD", href: "/operations/dining" },
          ],
          features,
        ).map((item) => item.screenId),
        ["DIN-FLOOR-BOARD"],
      );

      // Tables still offers a table round to the server, never to a Tables-only role.
      const counter = await store.counterFor(server);
      const tablesFor = (who) =>
        createMerchantDiningTables({
          persistence: store.persistenceOf(who),
          authentication: who.authentication,
          tableAvailabilityCommandEnabled: true,
          // As the pilot composes it: from the staff round and its menu actually composed.
          staffDiningRoundEnabled: staffTableRoundsComposed(counter),
        })({ ...as(who), csrf: who.csrf, query: { afterTableReference: null, limit: 50 } });
      assert.equal((await tablesFor(server)).canTakeTableRounds, true);
      assert.equal((await tablesFor(tablesOnly)).canTakeTableRounds, false);

      // The real staff round command sends the table's round (the table opens with it).
      const batches = async () =>
        (await rows("SELECT count(*)::int AS n FROM rms_ordering.order_batch"))[0].n;
      const before = await batches();
      const round = await counter.staffDiningRound({
        ...as(server),
        command: {
          operationReference: reference(),
          tableReference,
          lines: [
            { sellableReference: soup.skuReference, quantity: 1, optionSelections: [], note: null },
          ],
          tip: { kind: "None" },
          recordedAfterOutage: false,
        },
      });
      assert.deepEqual([round.status, round.payLater], ["Placed", true]);
      assert.equal(await batches(), before + 1);
      // Recorded and attributed to the server who entered it, audited.
      assert.deepEqual(
        await rows(
          "SELECT e.actor_id::text AS actor,e.table_id::text AS table_ref,a.action_code,a.actor_reference::text AS audit_actor FROM rms_ordering.staff_dining_round_entry e JOIN platform_audit.audit_record a ON a.audit_id=e.audit_id",
        ),
        [
          {
            actor: serverActor,
            table_ref: tableReference,
            action_code: "ORDERING_STAFF_DINING_ROUND_STARTED",
            audit_actor: serverActor,
          },
        ],
      );
      // Confirmed for the kitchen: the OrderConfirmed event the kitchen takes, for this round.
      const confirmed = [];
      for (const { event } of await rows(
        "SELECT event_id::text AS event FROM platform_eventing.outbox_event WHERE event_type='OrderConfirmed'",
      ))
        confirmed.push(
          await store.restricted.run(async (tx) => (await loadOutboxEnvelope(tx, event)).payload),
        );
      assert.ok(
        confirmed.some((payload) => payload.orderBatchReference === round.orderBatchReference),
        "the table's round is sent to the kitchen",
      );

      // The walk-up counter order is refused and writes nothing.
      const entriesBefore = await rows(
        "SELECT (SELECT count(*)::int FROM rms_ordering.order_batch) AS batches,(SELECT count(*)::int FROM rms_ordering.counter_order_entry) AS counter",
      );
      await assert.rejects(
        counter.counterOrder({
          ...as(server),
          command: {
            operationReference: reference(),
            lines: [{ sellableReference: soup.skuReference, quantity: 1, optionSelections: [] }],
            tip: { kind: "None" },
            recordedAfterOutage: false,
          },
        }),
        { code: "COUNTER_ORDER_TURNED_OFF" },
      );
      assert.deepEqual(
        await rows(
          "SELECT (SELECT count(*)::int FROM rms_ordering.order_batch) AS batches,(SELECT count(*)::int FROM rms_ordering.counter_order_entry) AS counter",
        ),
        entriesBefore,
      );

      // The restricted role ran all this.
      assert.deepEqual(
        await store.asApi(async (tx) => {
          const seen = await tx.query(
            "SELECT current_user AS who,(SELECT rolbypassrls FROM pg_roles WHERE rolname=current_user) AS bypass",
            [],
          );
          return seen.rows[0];
        }),
        { who: api, bypass: false },
      );
    } finally {
      vi.unstubAllEnvs();
      if (store !== null) await store.close();
      for (const name of [api, api + "_w"]) {
        await admin.query("DROP OWNED BY " + name).catch(() => undefined);
        await admin.query("DROP ROLE " + name).catch(() => undefined);
      }
      await admin.end();
    }
  });
});

/**
 * WP-2423 item 4 (DEC-COUNTER-PAYMENT-RECORD, partial refunds): the round staff entered and that
 * was paid on the Store's card machine is refunded by item, with the same rules as an online
 * refund, under the restricted API role and real Payment/Ordering/Pricing owners. A manager refunds
 * one unit (no approval needed: same business day, under CAD 100, within 24 hours): the request is
 * allocated from the original quote (tax and tip share), never prepared or sent to a Provider, and
 * recorded once made on the machine (slip reference, never a card number; replay, refusal of a
 * second record, of staff who don't handle refunds and of another Store). After the business day
 * changes the rest of the round needs the owner's approval (both people re-verify): recording the
 * machine refund before it is refused; the approval sends nothing and asks staff to record it;
 * then the cumulative refund equals what the machine took and nothing more can be requested. The
 * payment page, request status, approval list, receipt coverage, day-end settlement and the sales
 * ledger (by item with tax) all count the machine refunds on the day they were made.
 */
async function exerciseCardMachinePartialRefund({
  admin,
  one,
  transactions,
  tenant,
  scope,
  ownerScope,
  provider,
  orderReference,
  rounds: { R1, R2, items1, items2, roundTotal, round2Total, tipMinor },
  saved,
  staffSession,
  elsewhere,
  refreshReceiptObservations,
  time,
}) {
  const id = (n) => "01a3ff00-0000-7000-8000-" + n.toString(16).padStart(12, "0");
  let n = 0xa000;
  const fresh = () =>
    Date.now()
      .toString(16)
      .padStart(12, "0")
      .replace(/^(.{8})(.{4})$/u, "$1-$2") +
    "-7000-8000-" +
    (n++).toString(16).padStart(12, "0");
  const now = () => new Date().toISOString();
  const minutes = (m) => m * 60_000;
  const from = time(-minutes(240)),
    until = new Date(Date.now() + minutes(600)).toISOString();
  const [manager, owner, cashier] = [id(0x801), id(0x802), id(0x803)];
  const brandFact = createBrand({
    brandReference: scope.brandReference,
    code: "SYNTHETIC_STAFF_ROUND",
    displayName: "Synthetic Brand",
    defaultLocale: "en-CA",
    currencyCode: "CAD",
    lifecycle: "Active",
    version: 1,
    createdAt: from,
    updatedAt: from,
  });
  const storeFact = createStore({
    storeReference: scope.storeReference,
    brandReference: scope.brandReference,
    code: "SYNTHETIC_STAFF_ROUND",
    displayName: "Synthetic Store",
    timeZone: "America/Toronto",
    locale: "en-CA",
    currencyCode: "CAD",
    lifecycle: "Active",
    version: 1,
    createdAt: from,
    updatedAt: from,
  });
  // The catalog's store manager and owner roles (the pilot's refund role mapping).
  const roleSets = {
    manager: {
      id: id(0x810),
      code: "store_manager",
      actions: ["merchant.access", "payment.refund.request", "payment.refund.execute"],
    },
    owner: {
      id: id(0x811),
      code: "store_owner",
      actions: ["merchant.access", "payment.refund.approve", "payment.refund.execute"],
    },
    // b9 refund-cashier-authorization: Front of House as catalog v27 has it (WP-2423 M14), mapped
    // as Staff: asks for refunds, never sends them.
    cashier: {
      id: id(0x812),
      code: "front_of_house",
      actions: ["merchant.access", "payment.refund.request"],
    },
  };
  let permissionNumber = 0x850;
  for (const r of Object.values(roleSets)) {
    await admin.query(
      "INSERT INTO bop_permission.role VALUES ($1,$2,$3,$4,'Active',$5,$6,1,$5,$5)",
      [r.id, scope.brandReference, scope.storeReference, r.code, from, until],
    );
    for (const action of r.actions) {
      let permission = (
        await one(
          "SELECT permission_id FROM bop_permission.permission_definition WHERE action_code=$1",
          [action],
        )
      )[0]?.permission_id;
      if (!permission) {
        permission = id(permissionNumber++);
        await admin.query(
          "INSERT INTO bop_permission.permission_definition VALUES ($1,$2,'Active',1,$3,$3)",
          [permission, action, from],
        );
      }
      await admin.query(
        "INSERT INTO bop_permission.permission_grant VALUES ($1,$2,$3,$4,$5,'Active',$6,$7,1,$6,$6)",
        [
          id(permissionNumber++),
          r.id,
          permission,
          scope.brandReference,
          scope.storeReference,
          from,
          until,
        ],
      );
    }
  }
  for (const [i, [actor, held]] of [
    [manager, roleSets.manager],
    [owner, roleSets.owner],
    [cashier, roleSets.cashier],
  ].entries()) {
    const m = 0x900 + i * 0x10;
    await admin.query(
      "INSERT INTO bop_membership.membership VALUES ($1,$2,$3,$4,'Active',$5,$6,1,$5,$5)",
      [id(m), actor, scope.brandReference, id(m + 1), from, until],
    );
    await admin.query(
      "INSERT INTO bop_membership.store_assignment VALUES ($1,$2,$3,$4,$5,'Active',$6,$7,1,$6,$6)",
      [id(m + 2), id(m), actor, scope.brandReference, scope.storeReference, from, until],
    );
    await admin.query(
      "INSERT INTO bop_permission.role_assignment VALUES ($1,$2,$3,$4,$5,$6,$7,'Active',$8,$9,1,$8,$8)",
      [
        id(m + 3),
        held.id,
        id(m),
        id(m + 2),
        actor,
        scope.brandReference,
        scope.storeReference,
        from,
        until,
      ],
    );
    await admin.query(
      "INSERT INTO bop_identity.workforce_mfa_status (actor_id,status,provider_evidence_id,verified_at,reset_at,version) VALUES ($1,'TotpVerified',$2,$3,NULL,1)",
      [actor, id(m + 6), time(-minutes(120))],
    );
  }
  const currentActor = async (_tx, reference, authenticatedAt) => {
    assert.ok([manager, owner, cashier].includes(reference));
    return createIdentityActor({
      actorType: "User",
      actorReference: reference,
      accountKind: "Workforce",
      status: "Active",
      authenticationMethod: "Oidc",
      verificationLevel: "SingleFactor",
      authenticatedAt,
      recentMfaAt: null,
    });
  };
  const cookies = { manager, owner, cashier };
  signedIn.cookies = new Set(Object.keys(cookies));
  signedIn.scopeFor = async (tx, cookie, action) => {
    const actorReference = cookies[cookie];
    const resolvedAt = now();
    const actor = await currentActor(tx, actorReference, from);
    const decide = async (requested) => {
      try {
        const at = now();
        const result = await createMerchantWorkforcePermissionSource({
          resolveContext: async () => ({
            tenantReference: tenant,
            context: createTenantContext(actor, brandFact, storeFact, at),
          }),
        })(tx, { ...ownerScope, actorReference, observedAt: at, permissionCode: requested });
        return result.decision;
      } catch {
        return null;
      }
    };
    return {
      selected: { tenantReference: tenant },
      context: createTenantContext(actor, brandFact, storeFact, resolvedAt),
      store: storeFact,
      actorReference,
      sessionReference: id(0xa00 + Object.keys(cookies).indexOf(cookie)),
      kdsOperatorProfileAllows: (requested) =>
        kdsOperatorProfileAllows({ policy: { code: "WorkforceStandard" } }, requested),
      allowed: async () => {
        if (signedIn.ended) throw new Error("STORE_SERVICE_PERMISSION_DENIED");
        return (await decide(action))?.effect === "Allow";
      },
      authorizeAction: decide,
      // 46940b76 L6: several permissions at one checkpoint, each decided as authorizeAction would.
      authorizeActions: async (actions) =>
        new Map(await Promise.all(actions.map(async (a) => [a, await decide(a)]))),
    };
  };
  const session = (who) => ({ sessionCookie: who, csrf: "synthetic-csrf" });

  // Synthetic test-only Store configuration whose business day starts in about a minute: the round
  // was paid on the business day before that start; the first refund is made on the same day.
  const boundaryAt = Math.ceil((Date.now() + 50_000) / 60_000) * 60_000;
  const boundary =
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "America/Toronto",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(new Date(boundaryAt)) + ":00";
  const { businessDate } = await seedJourneyStorePublication({
    client: admin,
    scope: ownerScope,
    publishedAt: time(-minutes(300)),
    businessDayStart: boundary,
    prefix: "01a30000",
  });

  const persistence = { transactions: transactions(), now };
  const authentication = {
    authorize: async (input) => ({
      sessionReference: id(0xa00 + Object.keys(cookies).indexOf(input.sessionCookie)),
    }),
  };
  const refundConfiguration = async () => ({
    providerAccountReference: provider,
    environment: "Test",
    roleMapping: standardRefundRoleMapping,
  });
  const workforceFor = (actorReference, sessionContext, current) => ({
    resolveContext: createInternalRefundWorkforceContext({
      expected: ownerScope,
      persistence: { currentActor },
      sessionActorReference: actorReference,
      sessionContext,
      current,
    }),
    resolveRoleMapping: async () => standardRefundRoleMapping,
    stepUp: true,
  });
  // `midway` runs once inside the next refund request, after the requester was resolved and
  // before the request is prepared and recorded (WP-2423 refusal-before-commit check).
  let midway = null;
  const request = createMerchantOrdinaryRefundRequest({
    persistence,
    authentication,
    resolveConfiguration: async (...args) => {
      const during = midway;
      midway = null;
      await during?.();
      return refundConfiguration(...args);
    },
    newAuditReference: fresh,
    retentionPolicyCode: "FINANCIAL_COMPLIANCE",
    retentionPolicyVersion: 1,
    businessDate,
  });
  const refundItems = createMerchantOrdinaryRefundItems({
    persistence,
    authentication,
    resolveConfiguration: refundConfiguration,
    newReference: fresh,
    locale: "en-CA",
  });
  const status = createMerchantOrdinaryRefundStatus({
    persistence,
    authentication,
    resolveConfiguration: refundConfiguration,
  });
  const paymentPage = createMerchantRefundPaymentContext({
    persistence,
    authentication,
    resolveConfiguration: refundConfiguration,
  });
  const providerCalls = [];
  const approve = createMerchantOrdinaryRefundApproval({
    persistence,
    authentication,
    resolveConfiguration: async (_tx, selected, authority) => ({
      providerAccountReference: provider,
      environment: "Test",
      businessDate,
      workforce: workforceFor(
        selected.actorReference,
        async () => authority.context,
        async () => authority.authorize(),
      ),
    }),
    // A card-machine refund is never prepared or sent to the payment provider.
    prepare: async () => {
      providerCalls.push("prepare");
      throw new Error("must not prepare");
    },
    send: async () => {
      providerCalls.push("send");
      throw new Error("must not send");
    },
    retentionPolicyCode: "FINANCIAL_COMPLIANCE",
    retentionPolicyVersion: 1,
  });
  const receipts = [],
    issuedReceipts = [];
  const receiptVersions = () =>
    one(
      "SELECT version::int AS version,kind,receipt_record_json#>>'{snapshot,paymentStatus}' AS status,receipt_record_json#>>'{snapshot,refundedTotal,amountMinor}' AS refunded FROM rms_ordering.digital_receipt_record WHERE order_id=$1 ORDER BY version",
      [orderReference],
    );
  const versionsBefore = (await receiptVersions()).length;
  assert.ok(versionsBefore >= 1, "the table's receipt was issued before the refunds");
  const machineRefund = (selected = { persistence, authentication }) =>
    createMerchantCardMachineOrdinaryRefund({
      persistence: selected.persistence,
      authentication: selected.authentication,
      resolveConfiguration: refundConfiguration,
      businessDate,
      nextReference: fresh,
      // The pilot's port: a refund version follows only when the Order has a digital receipt;
      // its online round's Provider is asked again first, then the refund version is appended.
      issueRefundReceipt: async ({ orderReference: order }) => {
        const has = await transactions().run((tx) =>
          hasDigitalReceipt(tx, { ...scope, orderReference: order, authorize: async () => true }),
        );
        receipts.push(has);
        if (!has) return "NoDigitalReceipt";
        const freshAfter = now();
        await refreshReceiptObservations(order);
        const issued = await transactions({ guc: true }).run((tx) =>
          createRefundReceiptIssuance({
            scope: { ...ownerScope, providerAccountReference: provider, environment: "Test" },
            authorize: async () => true,
            authorizeSources: async () => true,
            authorizeOrder: async () => true,
            identities: () => ({ recordReference: fresh(), operationReference: fresh() }),
            audit: async (record, operationReference) => ({
              auditId: fresh(),
              brandId: scope.brandReference,
              storeId: scope.storeReference,
              actor: { type: "System" },
              actionCode: "DIGITAL_RECEIPT_APPEND",
              targetType: "DigitalReceipt",
              targetId: record.recordReference,
              reasonCode: "SYNTHETIC_REFUND_RECEIPT",
              correlationId: operationReference,
              occurredAt: record.recordedAt,
              sourceChannel: "SYSTEM",
              dataClassification: "Restricted",
              retentionPolicyCode: "AUDIT_DEFAULT",
              retentionPolicyVersion: 1,
            }),
          })(tx, { orderReference: order, observedAt: now(), freshAfter }),
        );
        issuedReceipts.push(issued.status);
        return "Issued";
      },
    });
  const secrets = new Map([manager, owner].map((a) => [a, randomBytes(20)]));
  const stepUp = createMerchantMfaStepUp({
    persistence,
    authentication,
    method: "InternalTestTotp",
    verify: async ({ actorReference, code, atMilliseconds }) =>
      verifyTotp({ secret: secrets.get(actorReference), code, atMilliseconds }),
    newReference: fresh,
    retentionPolicyCode: "SECURITY_AUDIT",
    retentionPolicyVersion: 1,
  });
  const codeFor = (actor) => generateHotp(secrets.get(actor), totpTimeStep(Date.now()));
  const queue = () =>
    transactions().run((tx) =>
      createPostgresOrdinaryRefundApprovalQueueRuntime({
        scope: ownerScope,
        providerAccountReference: provider,
        environment: "Test",
        authorize: async () => true,
        businessDate,
      })(tx, { observedAt: now() }),
    );
  const captured = round2Total + tipMinor;
  const line = (item, quantity, batch = R2.batch) => ({
    orderBatchReference: batch.orderBatchReference,
    orderItemReference: item.orderItemReference,
    quantity,
  });
  const machineRows = () =>
    one(
      "SELECT source_kind,source_id::text AS source,amount_minor::text AS amount,slip_reference FROM rms_payment.card_machine_refund ORDER BY recorded_at,card_machine_refund_id",
    );
  const providerRows = async (requestReference) =>
    (
      await one(
        "SELECT (SELECT count(*)::int FROM rms_payment.ordinary_refund_operation WHERE request_id=$1)+(SELECT count(*)::int FROM rms_payment.ordinary_refund_dispatch WHERE request_id=$1) AS n",
        [requestReference],
      )
    )[0].n;

  // ── The payment page: the round was paid on the card machine; nothing refunded yet.
  const page = await paymentPage({
    ...session("manager"),
    query: { paymentIntentReference: saved.paymentIntentReference },
  });
  assert.deepEqual(
    [
      page.paymentMethod,
      page.paymentState,
      page.capturedAmountMinor,
      page.confirmedRefundMinor,
      page.pendingRefundMinor,
      page.canRequest,
    ],
    ["CardMachine", "Captured", String(captured), "0", "0", true],
  );
  // b69: a card-machine payment has no cash rounding (only a counter cash payment says one).
  assert.equal(page.cashRoundingMinor, null);
  // Another Store of the Brand never reads it (row-level security on the Store scope).
  await assert.rejects(
    createMerchantRefundPaymentContext({
      persistence: { ...elsewhere.persistence, now },
      authentication: elsewhere.authentication,
      resolveConfiguration: refundConfiguration,
    })({
      sessionCookie: elsewhere.sessionCookie,
      csrf: elsewhere.csrf,
      query: { paymentIntentReference: saved.paymentIntentReference },
    }),
    // M126 I.5: refused (this sign-in there can't read refunds) or said as another Store's
    // payment (switch Store), never an outage to retry.
    (error) => {
      for (let current = error, depth = 0; current && depth < 6; depth += 1) {
        if (
          current.message === "MERCHANT_REFUND_PAYMENT_NOT_FOUND" ||
          current.message === "ORDINARY_REFUND_REQUEST_DENIED"
        )
          return true;
        current = current.cause;
      }
      return false;
    },
  );
  const listed = await refundItems({ ...session("manager"), query: { orderReference } });
  const paidRounds = listed.items.filter((item) => item.paymentCaptured);
  assert.deepEqual(
    [...new Set(paidRounds.map((item) => [item.orderBatchReference, item.paymentMethod].join()))],
    [R1.batch.orderBatchReference + ",Online", R2.batch.orderBatchReference + ",CardMachine"],
  );
  // The round cancelled unpaid is listed as not paid, with nothing to refund.
  assert.ok(
    listed.items
      .filter((item) => !item.paymentCaptured)
      .every((item) => item.paymentMethod === null && item.unclaimedQuantity === 0),
  );

  // ── Request A: one unit of the round's first item (no approval needed).
  const itemA = items2[0];
  const commandA = {
    orderReference,
    requestReference: fresh(),
    operationReference: fresh(),
    expectedClaimVersion: 0,
    reasonCode: "QUALITY_ISSUE",
    items: [line(itemA, 1)],
  };
  // Items paid online and on the card machine are never refunded in one request.
  await assert.rejects(
    request.preview({
      ...session("manager"),
      command: { ...commandA, items: [line(itemA, 1), line(items1[0], 1, R1.batch)] },
    }),
  );
  const previewA = await request.preview({ ...session("manager"), command: commandA });
  assert.equal(previewA.approvalRequired, false);
  assert.deepEqual(previewA.escalationReasons, []);
  const amountA = BigInt(previewA.amountMinor);
  assert.ok(amountA > 0n && amountA < captured);
  assert.ok(BigInt(previewA.components.taxAmountMinor) > 0n, "the refund carries its tax");
  assert.equal(
    Object.values(previewA.components).reduce((sum, value) => sum + BigInt(value), 0n),
    amountA,
  );
  // WP-2423: the manager's Session ending while the request is being made (after they were
  // resolved, before the commit) records nothing. The test double of the manager's scope refuses
  // as the real one does once the Session's lifetime has passed.
  const requests = async () =>
    (
      await one(
        "SELECT (SELECT count(*)::int FROM rms_payment.ordinary_refund_request WHERE order_id=$1)+(SELECT count(*)::int FROM platform_audit.audit_record WHERE target_id=$1) AS n",
        [orderReference],
      )
    )[0].n;
  const requestsBefore = await requests();
  midway = async () => {
    signedIn.ended = true;
  };
  await assert.rejects(request({ ...session("manager"), command: commandA }), {
    message: "ORDINARY_REFUND_REQUEST_DENIED",
  });
  signedIn.ended = false;
  assert.equal(await requests(), requestsBefore);
  const recordedA = await withinBudget("refund request", () =>
    request({ ...session("manager"), command: commandA }),
  );
  assert.equal(recordedA.status, "Created");
  assert.equal(recordedA.approvalRequired, false);
  const statusA = async () =>
    (
      await status({
        ...session("manager"),
        query: { orderReference, operationReference: commandA.operationReference },
      })
    ).payments;
  assert.deepEqual(
    (await statusA()).map((p) => [
      p.method,
      p.state,
      p.pendingMinor,
      p.executionOperationReference,
    ]),
    [["CardMachine", "NotDispatched", String(amountA), null]],
  );
  const pending = await paymentPage({
    ...session("manager"),
    query: { paymentIntentReference: saved.paymentIntentReference },
  });
  assert.deepEqual(
    [pending.confirmedRefundMinor, pending.pendingRefundMinor],
    ["0", String(amountA)],
  );
  // Recording the machine refund: who handles refunds only, never a card number.
  const recordA = (overrides = {}, who = "manager") => ({
    ...session(who),
    command: {
      operationReference: id(0xb01),
      orderReference,
      requestReference: commandA.requestReference,
      slipReference: "REF 5521",
      refundedAt: null,
      ...overrides,
    },
  });
  await assert.rejects(
    machineRefund({
      persistence: { ...staffSession.persistence, now },
      authentication: staffSession.authentication,
    })({ ...recordA(), sessionCookie: staffSession.sessionCookie, csrf: staffSession.csrf }),
    { code: "CARD_MACHINE_REFUND_PERMISSION_DENIED" },
  );
  // b9 refund-cashier-authorization (WP-2423 M14): the cashier reads the request and is told a
  // manager or the owner sends it; recording the machine refund as made sends it, so a cashier
  // is refused, at the start and with nothing written.
  const cashierPage = await paymentPage({
    ...session("cashier"),
    query: { paymentIntentReference: saved.paymentIntentReference },
  });
  assert.deepEqual(
    [cashierPage.canRequest, cashierPage.canSend, cashierPage.pendingRefundMinor],
    [true, false, String(amountA)],
  );
  assert.deepEqual([pending.canRequest, pending.canSend], [true, true], "the manager may send it");
  await assert.rejects(machineRefund()(recordA({}, "cashier")), {
    code: "CARD_MACHINE_REFUND_PERMISSION_DENIED",
  });
  assert.deepEqual(await machineRows(), []);
  assert.equal(
    (
      await one(
        "SELECT count(*)::int AS n FROM platform_audit.audit_record WHERE action_code='PAYMENT_CARD_MACHINE_REFUND_RECORDED'",
      )
    )[0].n,
    0,
  );
  await assert.rejects(machineRefund()(recordA({ slipReference: "4111 1111 1111 1111" })), {
    code: "CARD_MACHINE_REFUND_INPUT_INVALID",
  });
  await assert.rejects(
    machineRefund()(recordA({ refundedAt: new Date(Date.now() - minutes(60)).toISOString() })),
    { code: "CARD_MACHINE_REFUND_INPUT_INVALID" },
  );
  assert.deepEqual(await machineRows(), []);
  const madeA = await machineRefund()(recordA());
  assert.deepEqual(
    [madeA.status, madeA.amountMinor, madeA.receipt],
    ["Recorded", String(amountA), "Issued"],
  );
  // v15 2026-10-15: the refund version follows the receipt of the paid rounds, the cancelled
  // unpaid round left off as before.
  assert.deepEqual((await receiptVersions()).slice(versionsBefore), [
    {
      version: versionsBefore + 1,
      kind: "Refund",
      status: "PartiallyRefunded",
      refunded: String(amountA),
    },
  ]);
  // WP-2423 (v15 3cd0f8dd M4): the refund version says what the machine refund returned — the
  // round-2 item, its tax and its share of the tip — and adds up to the refund.
  const [{ refunds: statedA }] = await one(
    "SELECT receipt_record_json#>'{snapshot,refunds}' AS refunds FROM rms_ordering.digital_receipt_record WHERE order_id=$1 ORDER BY version DESC LIMIT 1",
    [orderReference],
  );
  assert.equal(statedA.length, 1);
  assert.equal(statedA[0].kind, "Refund");
  assert.equal(statedA[0].refundReference, commandA.requestReference);
  assert.equal(statedA[0].total.amountMinor, String(amountA));
  assert.deepEqual(
    statedA[0].lines.map((line) => line.lineReference),
    commandA.items.map((item) => item.orderItemReference),
  );
  assert.equal(
    statedA[0].lines.reduce((sum, line) => sum + BigInt(line.amount.amountMinor), 0n) +
      BigInt(statedA[0].tax.amountMinor) +
      BigInt(statedA[0].tip.amountMinor) +
      BigInt(statedA[0].other.amountMinor),
    amountA,
  );
  assert.equal((await machineRefund()(recordA())).status, "AlreadyRecorded");
  await assert.rejects(machineRefund()(recordA({ operationReference: id(0xb02) })), {
    code: "CARD_MACHINE_REFUND_NOTHING_OWED",
  });
  assert.deepEqual(await machineRows(), [
    {
      source_kind: "OrdinaryRefund",
      source: commandA.requestReference,
      amount: String(amountA),
      slip_reference: "REF 5521",
    },
  ]);
  assert.equal(
    (
      await one(
        "SELECT count(*)::int AS n FROM platform_audit.audit_record WHERE action_code='PAYMENT_CARD_MACHINE_REFUND_RECORDED' AND actor_reference=$1",
        [manager],
      )
    )[0].n,
    1,
  );
  assert.equal(await providerRows(commandA.requestReference), 0);
  assert.deepEqual(
    (await statusA()).map((p) => [p.method, p.state, p.confirmedMinor, p.pendingMinor]),
    [["CardMachine", "Confirmed", String(amountA), "0"]],
  );
  await assert.rejects(
    admin.query("UPDATE rms_payment.card_machine_refund SET slip_reference=NULL"),
    /append-only/u,
  );
  // The receipt coverage counts the machine refund on the card-machine round (a refund version of
  // a dine-in receipt reads it); the online round is unchanged.
  const coverage = await transactions().run((tx) =>
    createPostgresPaymentReceiptCoverageSource({
      scope: { ...ownerScope, providerAccountReference: provider, environment: "Test" },
      authorize: async () => true,
    }).resolve(tx, {
      orderReference,
      observedAt: now(),
      freshAfter: time(-minutes(60)),
      expectedBatches: [
        { orderBatchReference: R1.batch.orderBatchReference, orderAllocationMinor: roundTotal },
        { orderBatchReference: R2.batch.orderBatchReference, orderAllocationMinor: round2Total },
      ],
    }),
  );
  assert.deepEqual(
    coverage.batches.map((b) => [
      b.orderBatchReference,
      b.captured.amountMinor,
      b.refunded.amountMinor,
      b.pendingRefund.amountMinor,
    ]),
    [
      [R1.batch.orderBatchReference, roundTotal, 0n, 0n],
      [R2.batch.orderBatchReference, captured, amountA, 0n],
    ],
  );
  // The record and its replay both checked the digital receipt (a replay retries a version that
  // could not be issued); the replay finds the refund version already there.
  assert.deepEqual(receipts, [true, true]);
  assert.deepEqual(issuedReceipts, ["Created", "Existing"]);
  assert.equal((await receiptVersions()).length, versionsBefore + 1);

  // ── The business day changes: the rest of the round now needs the owner's approval.
  assert.ok(Date.now() < boundaryAt, "request A was made before the business day changed");
  await delay(boundaryAt + 2_000 - Date.now());
  const remaining = items2
    .map((item) => [
      item,
      item.orderItemReference === itemA.orderItemReference ? item.quantity - 1 : item.quantity,
    ])
    .filter(([, quantity]) => quantity > 0);
  const commandB = {
    orderReference,
    requestReference: fresh(),
    operationReference: fresh(),
    expectedClaimVersion: 1,
    reasonCode: "STORE_ERROR",
    items: remaining.map(([item, quantity]) => line(item, quantity)),
  };
  const previewB = await request.preview({ ...session("manager"), command: commandB });
  assert.equal(previewB.approvalRequired, true);
  assert.ok(previewB.escalationReasons.includes("DifferentBusinessDate"));
  // Cumulative: the rest of the round and of its tip, never more than the machine took.
  assert.equal(BigInt(previewB.amountMinor) + amountA, captured);
  assert.equal(
    (
      await stepUp({
        ...session("manager"),
        command: { purpose: "RefundRequest", code: codeFor(manager) },
      })
    ).status,
    "Verified",
  );
  const recordedB = await request({ ...session("manager"), command: commandB });
  assert.equal(recordedB.approvalRequired, true);
  const recordB = (overrides = {}) => ({
    ...session("manager"),
    command: {
      operationReference: id(0xb03),
      orderReference,
      requestReference: commandB.requestReference,
      slipReference: null,
      refundedAt: null,
      ...overrides,
    },
  });
  // Not before the approval.
  await assert.rejects(machineRefund()(recordB()), {
    code: "CARD_MACHINE_REFUND_APPROVAL_REQUIRED",
  });
  const waiting = (await queue()).filter((e) => e.requestReference === commandB.requestReference);
  assert.deepEqual(
    waiting.map((e) => [e.state, e.paymentMethod]),
    [["AwaitingApproval", "CardMachine"]],
  );
  assert.equal(
    (
      await stepUp({
        ...session("owner"),
        command: { purpose: "RefundApproval", code: codeFor(owner) },
      })
    ).status,
    "Verified",
  );
  const approval = {
    orderReference,
    requestReference: commandB.requestReference,
    approvalReference: fresh(),
  };
  const approved = await approve({ ...session("owner"), command: approval });
  assert.deepEqual(
    approved.payments.map((p) => p.state),
    ["RecordOnCardMachine"],
  );
  assert.equal((await approve({ ...session("owner"), command: approval })).replayed, true);
  assert.deepEqual(providerCalls, []);
  assert.deepEqual(
    (await queue())
      .filter((e) => e.requestReference === commandB.requestReference)
      .map((e) => [e.state, e.paymentMethod]),
    [["Approved", "CardMachine"]],
  );
  const madeB = await machineRefund()(recordB());
  assert.equal(madeB.status, "Recorded");
  assert.equal(madeB.amountMinor, previewB.amountMinor);
  assert.equal(await providerRows(commandB.requestReference), 0);
  assert.deepEqual(
    (await queue()).filter((e) => e.requestReference === commandB.requestReference),
    [],
  );
  const done = await paymentPage({
    ...session("manager"),
    query: { paymentIntentReference: saved.paymentIntentReference },
  });
  assert.deepEqual([done.confirmedRefundMinor, done.pendingRefundMinor], [String(captured), "0"]);
  assert.deepEqual((await receiptVersions()).at(-1), {
    version: versionsBefore + 2,
    kind: "Refund",
    status: "PartiallyRefunded",
    refunded: String(captured),
  });
  // Nothing is left to request on the round.
  await assert.rejects(
    request.preview({
      ...session("manager"),
      command: {
        ...commandA,
        requestReference: fresh(),
        operationReference: fresh(),
        expectedClaimVersion: 2,
      },
    }),
  );

  // ── Day end and reports: both machine refunds, on the business days they were made.
  const cards = createPostgresCardMachinePaymentStore({
    scope: ownerScope,
    authorize: async () => true,
  });
  const day = await transactions().run((tx) =>
    cards.summarize(tx, {
      from: time(-minutes(120)),
      to: new Date(Date.now() + 60_000).toISOString(),
    }),
  );
  assert.deepEqual([day.refundCount, day.refundedMinor], [2, captured]);
  const today = await transactions().run((tx) =>
    cards.summarize(tx, {
      from: new Date(boundaryAt).toISOString(),
      to: new Date(Date.now() + 60_000).toISOString(),
    }),
  );
  assert.deepEqual([today.refundCount, today.refundedMinor], [1, captured - amountA]);
  const ledger = await transactions().run((tx) =>
    createPostgresStoreSalesPaymentLedger({
      scope: { ...ownerScope, providerAccountReference: provider, environment: "Test" },
      authorize: async () => true,
    })(tx, {
      startsAt: time(-minutes(120)),
      endsAt: new Date(Date.now() + 1_000).toISOString(),
      observedAt: new Date(Date.now() + 2_000).toISOString(),
    }),
  );
  const machine = ledger.refunds.filter((r) => r.channel === "CardMachine");
  assert.equal(machine.length, 2);
  assert.equal(
    machine[0].items.reduce((sum, item) => sum + item.taxMinor, 0n),
    BigInt(previewA.components.taxAmountMinor),
  );
  assert.equal(
    machine.reduce(
      (sum, r) =>
        sum +
        r.items.reduce(
          (total, item) =>
            total + item.netMinor + item.taxMinor + item.tipMinor + item.serviceChargeMinor,
          0n,
        ),
      0n,
    ),
    captured,
  );
}

/**
 * WP-2423 B759 (v15 2026-10-15): the guests of this table left. Its Order has round 1 paid online
 * and accepted, round 2 paid on the Store's card machine, accepted and refunded on the machine in
 * full by item, and round 3 cancelled unpaid. Under the restricted API role and a real merchant
 * session (membership, role grants, encrypted session) of a manager holding the close-dialog
 * permissions, the table close plan names what still stops the Order from closing; the manager
 * resolves the open rounds as the close dialog does (staff cancellation, reason GUEST_LEFT): round
 * 2 owes nothing more (AlreadyRefunded), round 1's online payment is refunded by Payment's
 * compensation workload (Provider simulated). Until that refund is made the Order is not closable
 * (REFUND_PENDING, never a permission refusal); then it closes: the Payment finality counts the
 * card-machine round with the online round, a replay writes nothing, another close is refused as
 * already closed, and a manager whose permission was withdrawn is refused. The dining session is
 * put into Closing before the Order close and finalized after it.
 *
 * Test-only owner seeds (the fixture writes the history of round 1 and the acceptance of round 2
 * without the owners' side records the pilot worker leaves): round 1's submission inventory record
 * (nothing was tracked, so its cancellation releases no stock), round 2's Confirmed payment
 * disposition the Ordering payment-outcome consumer records once a paid later round is accepted,
 * and the table version Dining's session start leaves (the journey seed keeps the version before).
 * Round 1 is cancelled rather than served: the fixture has no kitchen progress or service path for
 * its seeded ticket, while the cancellation and the Provider refund are the v15 shape (every round
 * of the Order cancelled and refunded).
 */
async function exerciseGuestsLeftOrderClose({
  admin,
  one,
  transactions,
  tenant,
  scope,
  ownerScope,
  provider,
  orderReference,
  dining,
  rounds: { R1, R2, roundTotal, round2Total, tipMinor },
  pay1,
  saved,
}) {
  const id = (n) => "01a5ff00-0000-7000-8000-" + n.toString(16).padStart(12, "0");
  let n = 0xe000;
  const fresh = () =>
    Date.now()
      .toString(16)
      .padStart(12, "0")
      .replace(/^(.{8})(.{4})$/u, "$1-$2") +
    "-7000-8000-" +
    (n++).toString(16).padStart(12, "0");
  const now = () => new Date().toISOString();
  const digest = (value) => "sha256:" + sha256Hex(canonicalizeRfc8785(value));
  const cardMachineTotal = round2Total + tipMinor;

  // ── Test-only owner seeds (see above), triggers and foreign keys skipped for the seed only.
  const [r1] = await one(
    "SELECT submission_id::text AS submission,source_cart_id::text AS cart,source_cart_version::int AS version,quote_id::text AS quote,submitted_at FROM rms_ordering.order_batch WHERE order_batch_id=$1",
    [R1.batch.orderBatchReference],
  );
  const inventoryRecord = parseSubmissionInventoryFinalValidation({
    schemaVersion: 1,
    validationReference: id(0x10),
    operationReference: id(0x11),
    actorReference: R1.f.request.record.guestSessionReference,
    auditReference: id(0x12),
    tenantReference: tenant,
    brandReference: scope.brandReference,
    storeReference: scope.storeReference,
    orderReference,
    submissionReference: r1.submission,
    cartReference: r1.cart,
    cartVersion: r1.version,
    quoteReference: r1.quote,
    demandReference: id(0x13),
    demandDigest: digest(["demand", r1.submission]),
    workflowReference: id(0x14),
    workflowVersionReference: id(0x15),
    workflowVersion: 1,
    transitionReference: id(0x16),
    observedAt: r1.submitted_at.toISOString(),
    items: [
      {
        itemReference: id(0x17),
        currentItemVersion: 1,
        configurationOperationReferences: [id(0x18)],
        unit: {
          unitCode: "EA",
          dimension: "Count",
          displayPrecision: 0,
          ledgerPrecision: 0,
          roundingMode: "HalfEven",
        },
        quantity: "1",
        stockTrackingEnabled: false,
        disposition: "NotTracked",
        deferredActionCode: null,
      },
    ],
    reservationSet: null,
  });
  const machineEvent = createCardMachinePaymentEnvelope(saved);
  const [accepted2] = await one(
    "SELECT acceptance_id::text AS acceptance,accepted_order_version::int AS version,accepted_at FROM rms_ordering.order_acceptance_record WHERE order_batch_id=$1",
    [R2.batch.orderBatchReference],
  );
  await admin.query("SET session_replication_role = replica");
  try {
    const v = inventoryRecord;
    await admin.query(
      "INSERT INTO rms_inventory.submission_final_validation (tenant_id,brand_id,store_id,validation_id,operation_id,actor_id,audit_id,order_id,submission_id,cart_id,cart_version,quote_id,demand_id,demand_digest,workflow_id,workflow_version_id,workflow_version,transition_id,reservation_set_id,observed_at,record_digest,record_json) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,NULL,$19,$20,$21)",
      [
        tenant,
        scope.brandReference,
        scope.storeReference,
        v.validationReference,
        v.operationReference,
        v.actorReference,
        v.auditReference,
        v.orderReference,
        v.submissionReference,
        v.cartReference,
        v.cartVersion,
        v.quoteReference,
        v.demandReference,
        v.demandDigest,
        v.workflowReference,
        v.workflowVersionReference,
        v.workflowVersion,
        v.transitionReference,
        v.observedAt,
        digest(v),
        v,
      ],
    );
    await admin.query(
      "INSERT INTO rms_ordering.order_payment_disposition_record (disposition_id,brand_id,store_id,order_id,order_batch_id,submission_id,payment_transaction_id,payment_intent_id,payment_attempt_id,payment_event_id,source_checkpoint,correlation_id,source_version,source_digest,evaluated_at,disposition,confirmation_id,source_snapshot_digest,confirmed_at,order_confirmed_event_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'Confirmed',$16,$17,$15,$18)",
      [
        id(0x20),
        scope.brandReference,
        scope.storeReference,
        orderReference,
        R2.batch.orderBatchReference,
        R2.batch.submissionReference,
        machineEvent.payload.paymentTransactionReference,
        machineEvent.payload.paymentIntentReference,
        machineEvent.payload.paymentAttemptReference,
        machineEvent.eventId,
        accepted2.acceptance,
        id(0x21),
        accepted2.version,
        digest(["disposition", id(0x20)]),
        accepted2.accepted_at,
        id(0x22),
        digest(["snapshot", id(0x20)]),
        id(0x23),
      ],
    );
    // The journey fixture's table still reads its pre-assignment version; Dining's session start
    // advances the occupied table past the session's assignment version (releasing it checks so).
    await admin.query(
      "UPDATE rms_dining.dining_table SET version=version+1,table_snapshot=jsonb_set(table_snapshot,'{aggregateVersion}',to_jsonb(version+1)) WHERE table_id=$1 AND version=1",
      [dining.table.tableReference],
    );
  } finally {
    await admin.query("SET session_replication_role = origin");
  }

  // ── A Store Manager's real session: cancel orders, close tables and close Orders.
  const permissions = [
    "dining.operate",
    "ordering.order.cancel",
    "dining.session.close",
    "order.close",
  ];
  const manager = await seedMerchantAcceptanceSession({
    admin,
    runner: transactions(),
    scope: ownerScope,
    actor: id(0x703),
    at: now(),
    extraPermissions: permissions,
    referencePrefix: "01909962",
    sessionReferencePrefix: "01909961",
  });
  // WP-2423 query budget: every statement the restricted role runs for these commands is counted,
  // so the Order close and the table close are held to a cost a busy Store can afford.
  let statements = 0;
  const counted = {
    run: (work) =>
      manager.persistence.transactions.run((tx) =>
        work({
          query: (sql, values) => {
            statements += 1;
            return tx.query(sql, values);
          },
        }),
      ),
  };
  const persistence = { ...manager.persistence, now, transactions: counted };
  // Before (0e1a9130, v15 7-8.5 s per close): every owner read re-resolved the caller in full
  // (Session, selection, membership, store assignment, permission packet), so a one-round table's
  // Order close ran 7,757 statements, its refusal 2,318, a replay 534, Begin 196 and Finalize 3,148.
  // Now the caller is resolved once at the start and once before the reply.
  const budgets = {
    "order close refused": 260,
    "table begin": 150,
    "close plan": 400,
    "order close": 700,
    "order close replay": 120,
    "table finalize": 450,
    // WP-2423: a staff round cancellation resolves the manager once and once before the commit
    // (before: card-machine round 615, online round 382 statements; now 132 and 129).
    "round cancellation card machine": 200,
    "round cancellation online": 200,
  };
  const measured = async (label, work) => {
    const before = statements,
      started = performance.now();
    const result = await work();
    const cost = { statements: statements - before, ms: Math.round(performance.now() - started) };
    if (process.env.WP2423_COST_LOG)
      await appendFile(process.env.WP2423_COST_LOG, label + " " + JSON.stringify(cost) + "\n");
    assert.ok(
      cost.statements <= budgets[label],
      label + " ran " + cost.statements + " statements (budget " + budgets[label] + ")",
    );
    return { result, ...cost };
  };
  const session = { sessionCookie: manager.sessionCookie, csrf: manager.csrf };
  const refundConfiguration = async () => ({
    providerAccountReference: provider,
    environment: "Test",
  });
  const diningSessionReference = dining.session.diningSessionReference;
  // The pilot's compositions (tooling/environment/pilot-merchant.mjs).
  const plan = () =>
    createMerchantDiningTableClosePlan({
      persistence,
      authentication: manager.authentication,
      resolveRefundConfiguration: refundConfiguration,
    })({ ...session, query: { orderReference, diningSessionReference } });
  const cancelRound = createMerchantOrderStaffCancellation({
    persistence,
    authentication: manager.authentication,
    installContext: async (tx, selected) => {
      await tx.query(
        "SELECT set_config('bop.tenant_id',$1,true),set_config('bop.brand_id',$2,true),set_config('bop.store_id',$3,true)",
        [selected.tenantReference, selected.brandReference, selected.storeReference],
      );
    },
    nextReference: fresh,
    resolveRefundConfiguration: refundConfiguration,
  });
  const closeOrder = createMerchantDiningOrderCloseCommand({
    persistence,
    authentication: manager.authentication,
    resolveConfiguration: createDiningOrderCloseConfiguration({
      ...ownerScope,
      providerAccountReference: provider,
      environment: "Test",
    }),
    newReference: fresh,
    audit: { retentionPolicyCode: "ORDER_AUDIT", retentionPolicyVersion: 1 },
  });
  const closeTable = createMerchantDiningClosingCommand({
    persistence,
    authentication: manager.authentication,
    providerAccountReference: provider,
    environment: "Test",
    newReference: fresh,
    retentionPolicyCode: "AUDIT_DEFAULT",
    retentionPolicyVersion: 1,
  });
  const sessionVersion = async () =>
    Number(
      (
        await one("SELECT version FROM rms_dining.dining_session WHERE session_id=$1", [
          diningSessionReference,
        ])
      )[0].version,
    );
  const closeInput = (orderVersion, operationReference = fresh()) => ({
    ...session,
    command: {
      orderReference,
      operationReference,
      expectedOrderVersion: orderVersion,
      expectedClosureVersion: 0,
      reasonCode: "ORDER_CANCELLED",
    },
  });
  const notReady = (reasons) => (error) => {
    assert.equal(error.code, "ORDER_CLOSE_NOT_READY");
    assert.deepEqual([...error.reasons], reasons);
    return true;
  };
  const written = async () =>
    (
      await one(
        "SELECT (SELECT count(*)::int FROM rms_ordering.order_closure_version WHERE order_id=$1) AS closures,(SELECT count(*)::int FROM rms_payment.order_settled_finality WHERE order_id=$1) AS finalities,(SELECT count(*)::int FROM platform_audit.audit_record WHERE action_code IN ('ORDER_CLOSURE_RECORDED','ORDER_FINANCIAL_FINALITY_RECORDED') AND target_id=$1) AS audits",
        [orderReference],
      )
    )[0];
  const nothing = { closures: 0, finalities: 0, audits: 0 };
  const states = (view) => view.rounds.map((round) => [round.sequence, round.state, round.refund]);

  // ── The close dialog: two rounds still open. Payment counts the card-machine round as paid
  // (B759: before, its capture was missing and the Order read ORDER_BALANCE_UNPAID forever).
  const open = await plan();
  assert.deepEqual(states(open), [
    [1, "NotStarted", { method: "Online", amountMinor: String(roundTotal) }],
    [2, "NotStarted", { method: "CardMachine", amountMinor: "0" }],
  ]);
  assert.deepEqual(open.totals, {
    onlineMinor: String(roundTotal),
    cardMachineMinor: "0",
    cashMinor: "0",
  });
  const openReasons = ["EVIDENCE_INCOMPLETE", "EXECUTION_NOT_FINAL", "FULFILLMENT_NOT_FINAL"];
  assert.deepEqual([...open.closeBlockers], openReasons);
  // The close is refused with what is outstanding, never as a permission refusal; nothing written.
  await measured("order close refused", () =>
    assert.rejects(closeOrder(closeInput(open.orderVersion)), notReady(openReasons)),
  );
  assert.deepEqual(await written(), nothing);

  // The table is put into Closing first (no new rounds); the Order close continues from there.
  const beginVersion = await sessionVersion();
  const { result: begun } = await measured("table begin", () =>
    closeTable({
      ...session,
      command: {
        action: "Begin",
        diningSessionReference,
        operationReference: fresh(),
        expectedSessionVersion: beginVersion,
      },
    }),
  );
  assert.deepEqual([begun.status, begun.phase], ["Applied", "Closing"]);

  // ── The manager resolves the rounds (GUEST_LEFT). Round 2 was refunded on the machine in full:
  // cancelled with nothing more owed. Round 1: Payment refunds the online payment.
  const cancel = async (round, operationReference = fresh(), label = null) => {
    const expectedOrderVersion = (await plan()).orderVersion;
    const run = () =>
      cancelRound({
        ...session,
        command: {
          orderReference,
          orderBatchReference: round.orderBatchReference,
          expectedOrderVersion,
          operationReference,
          reasonCode: "GUEST_LEFT",
        },
      });
    return label === null ? run() : (await measured(label, run)).result;
  };
  const machineRound = await cancel(open.rounds[1], fresh(), "round cancellation card machine");
  assert.deepEqual(
    [machineRound.status, machineRound.refundMethod, machineRound.refundStatus],
    ["Cancelled", "CardMachine", "Refunded"],
  );
  assert.equal(machineRound.refundAmountMinor, String(cardMachineTotal));
  const onlineRound = await cancel(open.rounds[0], fresh(), "round cancellation online");
  assert.deepEqual(
    [onlineRound.status, onlineRound.refundMethod, onlineRound.refundStatus],
    ["Cancelled", "Online", "Pending"],
  );
  assert.deepEqual(
    await one(
      "SELECT order_batch_id::text AS batch,reason_code,refund_disposition FROM rms_ordering.order_staff_cancellation WHERE order_id=$1 ORDER BY cancelled_order_version",
      [orderReference],
    ),
    [
      {
        batch: R2.batch.orderBatchReference,
        reason_code: "GUEST_LEFT",
        refund_disposition: "AlreadyRefunded",
      },
      {
        batch: R1.batch.orderBatchReference,
        reason_code: "GUEST_LEFT",
        refund_disposition: "Refund",
      },
    ],
  );
  // While the online refund is still owed, the plan and the close both name it.
  const refunding = await plan();
  assert.deepEqual(states(refunding), [[1, "Refunding", null]]);
  assert.deepEqual([...refunding.closeBlockers], ["REFUND_PENDING"]);
  await assert.rejects(
    closeOrder(closeInput(refunding.orderVersion)),
    notReady(["REFUND_PENDING"]),
  );
  assert.deepEqual(await written(), nothing);

  // ── Payment's compensation workload refunds round 1 in full (Provider simulated, InternalTest).
  const source = await transactions({ guc: true }).run((tx) =>
    createPostgresStaffOrderCancellationReader({
      brandReference: scope.brandReference,
      storeReference: scope.storeReference,
    }).loadCompensationByPaymentEvent({
      transaction: tx,
      paymentEventReference: pay1.paymentEvent,
    }),
  );
  assert.deepEqual(
    [source.orderBatchReference, source.reason],
    [R1.batch.orderBatchReference, "CancelledByStaff"],
  );
  const [observed] = await one(
    "SELECT provider_intent_reference AS intent,provider_transaction_reference AS transaction FROM rms_payment.payment_provider_observation WHERE payment_intent_id=$1 ORDER BY provider_observed_at DESC LIMIT 1",
    [pay1.paymentIntent],
  );
  const money = (amountMinor) => ({ amountMinor, currencyCode: "CAD" });
  let providerRefunded = 0n;
  const providerSnapshot = (request) =>
    createPaymentProviderSnapshot({
      kind: "Snapshot",
      context: request.context,
      providerIntentReference: observed.intent,
      providerTransactionReference: observed.transaction,
      paymentMethod: "OnlineCard",
      captureMode: "Automatic",
      status: "Captured",
      requestedAmount: money(roundTotal),
      authorizedAmount: money(roundTotal),
      capturedAmount: money(roundTotal),
      refundedAmount: money(providerRefunded),
      observedAt: now(),
      evidenceDigest: digest(["synthetic guests-left refund", fresh()]),
    });
  const identity = createInternalCompensationIdentity(source, now);
  const compensation = await createPaymentCompensationComposition({
    disposition: source,
    tenantReference: tenant,
    transactions: transactions({ guc: true }),
    scope: {
      brandReference: scope.brandReference,
      storeReference: scope.storeReference,
      providerAccountReference: provider,
      environment: "Test",
    },
    clock: { now },
    references: identity.references,
    audit: identity.audit,
    provider: {
      retrieveIntent: async (request) => providerSnapshot(request),
      refundPayment: async (request) => {
        assert.equal(request.amount.amountMinor, roundTotal);
        providerRefunded = request.amount.amountMinor;
        return providerSnapshot(request);
      },
    },
    authorize: async () => true,
    otherRefunds: async () => ({ confirmedMinor: 0n, pendingMinor: 0n, version: 1 }),
    lease: { leaseDurationMs: 30000, newFenceReference: fresh },
    newObservationReference: fresh,
    operations: { authorize: async () => true, validateEvidence: async () => false },
    authorizeOperations: async () => false,
  });
  await compensation.execute(source);
  assert.equal(providerRefunded, roundTotal);

  // ── Everything resolved: nothing left in the dialog and the Order closes.
  const { result: resolved } = await measured("close plan", plan);
  assert.deepEqual(states(resolved), []);
  assert.deepEqual([...resolved.closeBlockers], []);
  const operationReference = fresh();
  const closing = await measured("order close", () =>
    closeOrder(closeInput(resolved.orderVersion, operationReference)),
  );
  const closed = closing.result;
  assert.deepEqual(closed, {
    status: "Committed",
    closedOrderVersion: resolved.orderVersion,
    closureVersion: 1,
  });
  // Payment's finality counts the card-machine round with the online round.
  assert.deepEqual(
    await one(
      "SELECT priced_order_total_minor::text AS priced,captured_minor::text AS captured,captured_order_allocation_minor::text AS allocation,captured_tip_minor::text AS tip FROM rms_payment.order_settled_finality WHERE order_id=$1",
      [orderReference],
    ),
    [
      {
        priced: String(roundTotal + round2Total),
        captured: String(roundTotal + cardMachineTotal),
        allocation: String(roundTotal + round2Total),
        tip: String(tipMinor),
      },
    ],
  );
  const once = { closures: 1, finalities: 1, audits: 2 };
  assert.deepEqual(await written(), once);
  // A retry of the same close reports it, writing nothing; another close is told it is closed.
  const replayed = await measured("order close replay", () =>
    closeOrder(closeInput(resolved.orderVersion, operationReference)),
  );
  assert.deepEqual(replayed.result, { ...closed, status: "AlreadyCommitted" });
  await assert.rejects(closeOrder(closeInput(resolved.orderVersion)), {
    code: "ORDER_CLOSE_ALREADY_CLOSED",
  });
  assert.deepEqual(await written(), once);

  // ── The table is released from Closing.
  const finalizeVersion = await sessionVersion();
  const finalizing = await measured("table finalize", () =>
    closeTable({
      ...session,
      command: {
        action: "Finalize",
        diningSessionReference,
        operationReference: fresh(),
        expectedSessionVersion: finalizeVersion,
      },
    }),
  );
  const finalized = finalizing.result;
  assert.deepEqual([finalized.status, finalized.phase], ["Applied", "Closed"]);
  // Handoff §25.3: the freed table now waits for cleaning (a table block by the manager who
  // closed it, with its own audit); staff mark it clean before it is seated again.
  assert.deepEqual(
    await one(
      "SELECT table_snapshot->>'operationalState' AS state,table_snapshot->>'blockReasonCode' AS reason,table_snapshot->>'activeDiningSessionReference' AS session FROM rms_dining.dining_table WHERE table_id=$1",
      [dining.table.tableReference],
    ),
    [{ state: "TemporarilyBlocked", reason: "CLEANING", session: null }],
  );
  assert.equal(
    (
      await one(
        "SELECT count(*)::int AS n FROM platform_audit.audit_record WHERE action_code='DINING_TABLE_SETBLOCK' AND target_id=$1 AND reason_code='CLEANING'",
        [dining.table.tableReference],
      )
    )[0].n,
    1,
  );

  // ── The manager's Order close permission is withdrawn: refused as such, before anything else.
  await admin.query(
    "UPDATE bop_permission.permission_grant SET lifecycle='Revoked',version=version+1 WHERE grant_id=$1",
    [
      "01909962-0000-7000-8000-" +
        (20 + 3 + permissions.indexOf("order.close")).toString(16).padStart(12, "0"),
    ],
  );
  await assert.rejects(closeOrder(closeInput(resolved.orderVersion)), {
    code: "ORDER_CLOSE_PERMISSION_DENIED",
  });
  await assert.rejects(closeOrder(closeInput(resolved.orderVersion, operationReference)), {
    code: "ORDER_CLOSE_PERMISSION_DENIED",
  });
  assert.deepEqual(await written(), once);
}

/**
 * WP-2423 D1: the round paid on the card machine is accepted by the server with its payment
 * record, at the table Order's current version (past 1: round 1 was accepted and round 2 added,
 * while the Order header still reads 1), by the staff member who recorded it and under the restricted API role — the
 * page that sent it plays no part. A stale version from a page is a conflict (409 on the route),
 * never a permission refusal; a retry of the payment record reports the acceptance already made.
 */
async function exerciseServerSideAcceptance({
  one,
  scope,
  orderReference,
  R2,
  paymentScope,
  tenant,
  staffSession,
  frontOfHouse,
  inventoryWorkflow,
  staffGuest,
  queued,
  record,
  payInput,
}) {
  let n = 0xd100;
  const fresh = () =>
    Date.now()
      .toString(16)
      .padStart(12, "0")
      .replace(/^(.{8})(.{4})$/u, "$1-$2") +
    "-7000-8000-" +
    (n++).toString(16).padStart(12, "0");
  const now = () => new Date().toISOString();
  const header = await one(
    "SELECT aggregate_version::int AS version FROM rms_ordering.order_header WHERE order_id=$1",
    [orderReference],
  );
  assert.equal(header[0].version, 1);
  const before = await queued();
  // The table Order moved past the header's version with round 1's acceptance and round 2.
  const version = before.currentVersion;
  assert.ok(version > 1);
  assert.equal(before.batches[1].acceptanceStatus, "NotAccepted");
  // `midway` runs once inside the next acceptance, after the staff member was resolved and
  // before the Order is read and accepted (WP-2423 refusal-before-commit check). `sessionEnded`
  // moves only the staff member's Session clock past its lifetime.
  let midway = null,
    sessionEnded = false;
  const accept = createMerchantOrderAcceptanceCommand({
    persistence: {
      ...staffSession.persistence,
      now: () => (sessionEnded ? new Date(Date.now() + 86_400_000).toISOString() : now()),
    },
    authentication: staffSession.authentication,
    generateAuditReference: fresh,
    audit: { retentionPolicyCode: "FINANCIAL_COMPLIANCE", retentionPolicyVersion: 1 },
    resolveConfiguration: async (tx, selected, command) => {
      const during = midway;
      midway = null;
      await during?.();
      return createMerchantAcceptanceConfigurationResolver({
        now,
        authorize: async (_tx, value) =>
          value.brandReference === scope.brandReference &&
          value.storeReference === scope.storeReference &&
          value.actorReference === frontOfHouse,
        resolvePolicy: async () => ({
          paymentScope,
          additional: {
            quoteVersion: 1,
            acceptance: {
              action: "Accept",
              purposeCode: inventoryWorkflow.payment.purposeCode,
              permissionCode: "order.accept",
            },
            workflowVersionReference: inventoryWorkflow.payment.workflowVersionReference,
            reasonCode: "SYNTHETIC_TEST",
            context: createAdditionalOrderPaidContextSource({
              scope: paymentScope,
              tenantReference: tenant,
              quoteVersion: 1,
              now,
              authorize: async (_tx, event) => event.payload.orderReference === orderReference,
              authorizeOrder: async (_tx, current) =>
                current.submissionReference === R2.batch.submissionReference,
              authorizeInventory: async (_tx, input) => input.actorReference === staffGuest,
            }),
            // As the pilot's gates: the resource is this Order at the version the command names.
            gates: {
              authorizeResource: async (_tx, request) =>
                request.actorReference === frontOfHouse &&
                request.resourceReference === orderReference &&
                request.resourceVersion === command.expectedOrderVersion,
              authorizeAction: async () => true,
              evaluateRule: async () => true,
              authorizeOverride: async () => false,
            },
          },
        }),
      })(tx, selected, command);
    },
  });
  const session = { sessionCookie: staffSession.sessionCookie, csrf: staffSession.csrf };
  const seen = (expectedOrderVersion) => ({
    ...session,
    command: {
      acceptanceReference: fresh(),
      operationReference: fresh(),
      orderReference,
      orderBatchReference: R2.batch.orderBatchReference,
      expectedOrderVersion,
    },
  });
  // The page's version from the Order header (the live defect) is a conflict, not a refusal.
  await assert.rejects(accept(seen(1)), { code: "ORDER_ACCEPTANCE_VERSION_CONFLICT" });
  const acceptances = async () =>
    (
      await one(
        "SELECT count(*)::int AS n FROM rms_ordering.order_acceptance_record WHERE order_batch_id=$1",
        [R2.batch.orderBatchReference],
      )
    )[0].n;
  assert.equal(await acceptances(), 0);
  // WP-2423: the staff member's Session ending while the acceptance runs (after they were
  // resolved, after the Order was accepted in this transaction, before the commit) accepts
  // nothing: the Order version and its acceptance stay as they were.
  midway = async () => {
    sessionEnded = true;
  };
  await assert.rejects(accept(seen(version)), { message: "ORDER_ACCEPTANCE_COMMAND_DENIED" });
  sessionEnded = false;
  assert.equal(await acceptances(), 0);
  assert.equal((await queued()).currentVersion, version);
  // The payment record (a retry of the same operation) brings the server-side acceptance.
  const paid = withPaidBatchAcceptance(record, {
    accept: (input, mode) => withinBudget("order accept", () => accept(input, mode)),
    nextReference: fresh,
  });
  const first = await paid(payInput);
  assert.equal(first.status, "AlreadyRecorded");
  assert.equal(first.acceptance, "Accepted");
  assert.equal(await acceptances(), 1);
  assert.deepEqual(
    await one(
      "SELECT expected_order_version::int AS expected,accepted_order_version::int AS accepted,actor_id::text AS actor FROM rms_ordering.order_acceptance_record WHERE order_batch_id=$1",
      [R2.batch.orderBatchReference],
    ),
    [{ expected: version, accepted: version + 1, actor: frontOfHouse }],
  );
  const after = await queued();
  assert.equal(after.currentVersion, version + 1);
  assert.equal(after.batches[1].acceptanceStatus, "Accepted");
  // Replay: reported as accepted, nothing new written.
  assert.equal((await paid(payInput)).acceptance, "Accepted");
  assert.equal(await acceptances(), 1);
  // Someone else accepting it again from a stale page is told it was already accepted.
  await assert.rejects(accept(seen(version)), { code: "ORDER_ACCEPTANCE_ALREADY_ACCEPTED" });
}

/**
 * WP-2423 D2: the pilot's additional-receipt consumer takes the PaymentSucceeded of a later round
 * paid on the Store's card machine (it went to dead letters on v15) and issues the table's receipt
 * covering the online round and the card-machine round, under the restricted pilot API role.
 * Provider observation refresh is a recorded stand-in here (it has no Provider work for a
 * card-machine round; tooling/environment/pilot-receipt-observations.test.mjs covers it).
 */
async function exerciseCardMachineRoundReceipt({
  admin,
  context,
  worker,
  tenant,
  scope,
  ownerScope,
  provider,
  orderReference,
  items1,
  items2,
  unpaid,
  saved,
  paid1At,
  refreshReceiptObservations,
  time,
}) {
  let n = 0xd200;
  const id = (k) => "01a4ff00-0000-7000-8000-" + k.toString(16).padStart(12, "0");
  const fresh = () =>
    Date.now()
      .toString(16)
      .padStart(12, "0")
      .replace(/^(.{8})(.{4})$/u, "$1-$2") +
    "-7000-8000-" +
    (n++).toString(16).padStart(12, "0");
  const now = () => new Date().toISOString();
  const runAs = (role) => ({
    async run(work) {
      const client = new Client(context.clientConfig);
      await client.connect();
      try {
        await client.query("BEGIN");
        await client.query("SET LOCAL ROLE " + role);
        // The pilot consumer's Store scope (consumer inbox row-level security).
        await client.query(
          "SELECT set_config('bop.tenant_id',$1,true),set_config('bop.brand_id',$2,true),set_config('bop.store_id',$3,true)",
          [tenant, scope.brandReference, scope.storeReference],
        );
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
    },
  });
  await admin.query(
    "INSERT INTO bop_operating_entity.operating_entity(operating_entity_id,kind,legal_name,trade_name,jurisdiction_code,registration_reference,tax_registration_reference,billing_identity_reference,settlement_reference,evidence_reference,lifecycle,version,created_at,updated_at) VALUES($1,'LegalEntity','Synthetic staff round issuer','Synthetic Staff Round Kitchen','CA-ON',$2,$3,$4,$5,$6,'Active',1,$7,$7)",
    [id(1), id(2), id(3), id(4), id(5), id(6), time(-minutes(300))],
  );
  await admin.query(
    "INSERT INTO bop_operating_entity.store_operating_entity_assignment(assignment_id,brand_id,store_id,operating_entity_id,business_function,lifecycle,effective_from,effective_until,version,created_at,updated_at) VALUES($1,$2,$3,$4,'SalesReceiptIssuer','Active',$5,NULL,1,$5,$5)",
    [id(7), scope.brandReference, scope.storeReference, id(1), time(-minutes(300))],
  );
  const templateRole = "wp2423_sr_t_" + context.runId,
    templateWorker = "wp2423_sr_tw_" + context.runId;
  try {
    for (const name of [templateRole, templateWorker])
      await admin.query(
        "CREATE ROLE " + name + " NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE",
      );
    const root = new URL("../../../docs/spec/", import.meta.url);
    const matrices = await Promise.all(
      ["pilot-acl-matrix.json", "pilot-acl-additions.json"].map(async (file) =>
        JSON.parse(await readFile(new URL(file, root), "utf8")),
      ),
    );
    await admin.query(renderPilotAclSql(matrices, { api: templateRole, worker: templateWorker }));
    const templateSource = await exerciseReceiptTemplate({
      admin,
      runner: runAs(templateRole),
      role: templateRole,
      scope,
      at: time(-minutes(200)),
      tenantReference: tenant,
    });
    const sources = {
      scope: { ...ownerScope, providerAccountReference: provider, environment: "Test" },
      authorize: async () => true,
      order: (tx, input) =>
        createPostgresReceiptOrderSource({ ...scope, authorize: async () => true })(tx, input),
      template: (tx) => templateSource(tx),
    };
    const issuance = {
      sources,
      authorize: async () => true,
      identities: () => ({
        recordReference: fresh(),
        receiptReference: fresh(),
        operationReference: fresh(),
      }),
      audit: async (record, operationReference) => ({
        auditId: fresh(),
        brandId: scope.brandReference,
        storeId: scope.storeReference,
        actor: { type: "System" },
        actionCode: "DIGITAL_RECEIPT_APPEND",
        targetType: "DigitalReceipt",
        targetId: record.recordReference,
        reasonCode: "SYNTHETIC_RECEIPT",
        correlationId: operationReference,
        occurredAt: record.recordedAt,
        sourceChannel: "SYSTEM",
        dataClassification: "Restricted",
        retentionPolicyCode: "AUDIT_DEFAULT",
        retentionPolicyVersion: 1,
      }),
    };
    const refreshed = [];
    const consumer = createInternalAdditionalReceiptConsumer(
      {
        scope,
        now,
        publicProfile: { binding: { validUntil: new Date(Date.now() + 3_600_000).toISOString() } },
      },
      {
        providerAccountReference: provider,
        // The pilot's refresh (real Ordering/Payment reads and observation writes under the API
        // role): the online round's Provider is asked again (simulated: a fresh snapshot equal to
        // the last one); the card-machine round has nothing to ask; the unpaid round is skipped.
        refreshObservations: async (_resources, event) => {
          refreshed.push(event.payload.orderReference);
          await refreshReceiptObservations(event.payload.orderReference);
        },
        createReceipt: async (_resources, runner) => ({
          issueOriginal: (request) =>
            runner.run((tx) => createOriginalReceiptIssuance(issuance)(tx, request)),
          issueAdditional: (request) =>
            runner.run((tx) => createAdditionalReceiptIssuance(issuance)(tx, request)),
        }),
      },
    );
    const envelope = createCardMachinePaymentEnvelope(saved);
    assert.ok(paid1At < envelope.occurredAt);
    const consumed = await runAs(worker).run((tx) => consumer.consume(tx, envelope));
    assert.equal(consumed.status, "processed");
    assert.deepEqual(refreshed, [orderReference]);
    const receipts = await admin.query(
      "SELECT kind,receipt_record_json AS record FROM rms_ordering.digital_receipt_record WHERE order_id=$1 ORDER BY version",
      [orderReference],
    );
    // The table had no receipt yet (round 1's own consumer is not run here), so the consumer
    // issues it covering every charged round; either way the latest version holds both rounds.
    assert.ok(receipts.rows.length >= 1, "the table's receipt");
    const latest = receipts.rows.at(-1).record.snapshot;
    const lines = new Set(latest.lines.map((line) => line.lineReference));
    for (const item of [...items1, ...items2]) assert.ok(lines.has(item.orderItemReference));
    // v15 2026-10-15: the round still waiting for its card-machine payment is not on the receipt
    // (nothing was charged for it) and does not stop the receipt of the paid rounds.
    for (const item of unpaid.items) assert.ok(!lines.has(item), "the unpaid round is left off");
    // A replay of the same event does nothing new.
    await runAs(worker).run((tx) => consumer.consume(tx, envelope));
    assert.equal(
      (
        await admin.query(
          "SELECT count(*)::int AS n FROM rms_ordering.digital_receipt_record WHERE order_id=$1",
          [orderReference],
        )
      ).rows[0].n,
      receipts.rows.length,
    );
  } finally {
    for (const name of [templateRole, templateWorker]) {
      await admin.query("DROP OWNED BY " + name).catch(() => undefined);
      await admin.query("DROP ROLE " + name).catch(() => undefined);
    }
  }
}

/**
 * v15 2026-10-15 (test-only owner seed): a later round of the table Order that staff entered and
 * nobody has paid yet. Its Ordering facts are copied from round 2 by the database owner with
 * triggers and foreign keys skipped for the seed only, every reference renamed, and written the way
 * the additional-round writer leaves them: the submission, the round and its items, the round's
 * snapshot and the Order revision it adds (so the Order's revision chain stays whole for every
 * owner read). No payment exists for it.
 */
async function seedUnpaidRound(admin, { from, at, id }) {
  const batch = id(1),
    submission = id(2);
  const rows = (
    await admin.query(
      "SELECT order_item_id::text AS item,source_cart_line_id::text AS line FROM rms_ordering.order_item WHERE order_batch_id=$1 ORDER BY ordinal",
      [from],
    )
  ).rows;
  assert.ok(rows.length > 0);
  const [source] = (
    await admin.query(
      "SELECT order_id::text AS order,submission_id::text AS submission,source_cart_id::text AS cart,checkout_validation_id::text AS validation,quote_id::text AS quote FROM rms_ordering.order_batch WHERE order_batch_id=$1",
      [from],
    )
  ).rows;
  const [last] = (
    await admin.query(
      "SELECT revision_id::text AS revision,version::int AS version,occurred_at FROM rms_ordering.order_revision WHERE order_id=$1 ORDER BY version DESC LIMIT 1",
      [source.order],
    )
  ).rows;
  // The round is submitted after the Order's last change (revisions are in time order).
  assert.ok(Date.parse(at) > last.occurred_at.getTime());
  const renames = [
    [from, batch],
    [source.submission, submission],
    [source.cart, id(3)],
    [source.validation, id(4)],
    [source.quote, id(5)],
  ];
  const items = [];
  await admin.query("SET session_replication_role = replica");
  try {
    await admin.query(
      "INSERT INTO rms_ordering.order_submission_record (submission_id,brand_id,store_id,order_id,guest_session_id,intent_digest,source_cart_id,source_cart_version,quote_id,created_at,submission_kind) SELECT $2,brand_id,store_id,order_id,guest_session_id,intent_digest,$3,source_cart_version,$4,$5,submission_kind FROM rms_ordering.order_submission_record WHERE submission_id=$1",
      [source.submission, submission, id(3), id(5), at],
    );
    await admin.query(
      "INSERT INTO rms_ordering.order_batch (order_batch_id,brand_id,store_id,order_id,submission_id,source_cart_id,source_cart_version,checkout_validation_id,quote_id,submitted_by_actor_id,submitted_at) SELECT $2,brand_id,store_id,order_id,$3,$4,source_cart_version,$5,$6,submitted_by_actor_id,$7 FROM rms_ordering.order_batch WHERE order_batch_id=$1",
      [from, batch, submission, id(3), id(4), id(5), at],
    );
    for (const [index, row] of rows.entries()) {
      const item = id(0x10 + index),
        line = id(0x20 + index);
      renames.push([row.item, item], [row.line, line]);
      await admin.query(
        "INSERT INTO rms_ordering.order_item (order_item_id,brand_id,store_id,order_id,order_batch_id,source_cart_line_id,quantity,catalog_snapshot_digest,quote_input_digest,transaction_snapshot_json,snapshot_captured_at,ordinal) SELECT $2,brand_id,store_id,order_id,$3,$4,quantity,catalog_snapshot_digest,quote_input_digest,replace(replace(replace(transaction_snapshot_json::text,$5::text,$8::text),$6::text,$9::text),$7::text,$10::text)::jsonb,snapshot_captured_at,ordinal FROM rms_ordering.order_item WHERE order_item_id=$1",
        [row.item, item, batch, line, from, row.item, row.line, batch, item, line],
      );
      items.push(item);
    }
    await admin.query(
      "INSERT INTO rms_ordering.order_revision (revision_id,brand_id,store_id,order_id,kind,version,expected_version,previous_revision_id,initial_submission_id,occurred_at) SELECT $1,brand_id,store_id,order_id,'AdditionalBatch',$2,$3,$4,NULL,$5 FROM rms_ordering.order_batch WHERE order_batch_id=$6",
      [submission, last.version + 1, last.version, last.revision, at, batch],
    );
    const [record] = (
      await admin.query(
        "SELECT batch_sequence,snapshot_json::text AS snapshot FROM rms_ordering.additional_dining_batch_record WHERE order_batch_id=$1",
        [from],
      )
    ).rows;
    const snapshot = JSON.parse(
      renames.reduce((text, [a, b]) => text.split(a).join(b), record.snapshot),
    );
    snapshot.batchSequence = record.batch_sequence + 1;
    snapshot.expectedOrderVersion = last.version;
    snapshot.batch.submittedAt = at;
    await admin.query(
      "INSERT INTO rms_ordering.additional_dining_batch_record (submission_id,brand_id,store_id,order_id,order_batch_id,batch_sequence,snapshot_json) SELECT $1,brand_id,store_id,order_id,order_batch_id,$3,$4::jsonb FROM rms_ordering.order_batch WHERE order_batch_id=$2",
      [submission, batch, record.batch_sequence + 1, JSON.stringify(snapshot)],
    );
  } finally {
    await admin.query("SET session_replication_role = origin");
  }
  return Object.freeze({
    orderBatchReference: batch,
    submissionReference: submission,
    orderVersion: last.version + 1,
    items: Object.freeze(items),
  });
}

/**
 * The System's cancellation of that round when its payment window ended unpaid (owner seed), with
 * the Order revision it adds, as the checkout cancellation writer records it.
 */
async function cancelUnpaidRound(admin, { tenant, scope, orderReference, round, id }) {
  const sha = "sha256:" + "c".repeat(64);
  const [{ at }] = (await admin.query("SELECT date_trunc('milliseconds',clock_timestamp()) AS at"))
    .rows;
  await admin.query("SET session_replication_role = replica");
  try {
    await admin.query(
      "INSERT INTO rms_ordering.order_batch_checkout_cancellation (cancellation_id,operation_id,tenant_id,brand_id,store_id,order_id,order_batch_id,submission_id,payment_operation_id,expiry_record_id,expiry_evidence_digest,expected_order_version,cancelled_order_version,expected_source_checkpoint,workflow_version_id,transition_id,order_item_ids,cancelled_at,phase,reason_code) SELECT $1,$2,$3,b.brand_id,b.store_id,b.order_id,b.order_batch_id,b.submission_id,$4,$5,$6,$14,$14+1,b.submission_id,$8,$9,$10::uuid[],$7,'Cancelled','PAYMENT_NOT_STARTED' FROM rms_ordering.order_batch b WHERE b.order_batch_id=$11 AND b.order_id=$12 AND b.brand_id=$13",
      [
        id(1),
        id(2),
        tenant,
        id(3),
        id(4),
        sha,
        at,
        id(6),
        id(7),
        round.items,
        round.orderBatchReference,
        orderReference,
        scope.brandReference,
        round.orderVersion,
      ],
    );
    await admin.query(
      "INSERT INTO rms_ordering.order_revision (revision_id,brand_id,store_id,order_id,kind,version,expected_version,previous_revision_id,initial_submission_id,occurred_at) SELECT $1,brand_id,store_id,order_id,'BatchCancellation',$2,$3,$4,NULL,$5 FROM rms_ordering.order_batch WHERE order_batch_id=$6",
      [
        id(1),
        round.orderVersion + 1,
        round.orderVersion,
        round.submissionReference,
        at,
        round.orderBatchReference,
      ],
    );
  } finally {
    await admin.query("SET session_replication_role = origin");
  }
}

/**
 * The pilot's receipt observation refresh (`refreshInternalOrderReceiptObservations`: real Ordering
 * and Payment reads, observation writes under the API role). The Provider is simulated: it answers
 * with the online round's last recorded state, observed now.
 */
function receiptObservationRefresh({ admin, runner, scope, provider, fresh, now }) {
  const money = (value) => ({ amountMinor: BigInt(value), currencyCode: "CAD" });
  const simulator = {
    adapter: {
      retrieveIntent: async (request) => {
        const [row] = (
          await admin.query(
            "SELECT o.normalized_status,o.provider_transaction_reference,o.requested_minor::text AS requested,o.authorized_minor::text AS authorized,o.captured_minor::text AS captured,o.refunded_minor::text AS refunded,i.payment_method,i.capture_mode FROM rms_payment.payment_provider_observation o JOIN rms_payment.payment_intent i ON i.payment_intent_id=o.payment_intent_id WHERE o.provider_intent_reference=$1 AND o.observation_kind='Snapshot' ORDER BY o.provider_observed_at DESC LIMIT 1",
            [request.providerIntentReference],
          )
        ).rows;
        assert.ok(row, "only a recorded online payment is asked again");
        return createPaymentProviderSnapshot({
          kind: "Snapshot",
          context: request.context,
          providerIntentReference: request.providerIntentReference,
          providerTransactionReference: row.provider_transaction_reference,
          paymentMethod: row.payment_method,
          captureMode: row.capture_mode,
          status: row.normalized_status,
          requestedAmount: money(row.requested),
          authorizedAmount: money(row.authorized),
          capturedAmount: money(row.captured),
          refundedAmount: money(row.refunded),
          observedAt: now(),
          evidenceDigest: "sha256:" + createHash("sha256").update(fresh()).digest("hex"),
        });
      },
    },
    close: () => undefined,
  };
  const resources = {
    scope,
    now,
    publicProfile: { binding: { validUntil: new Date(Date.now() + 3_600_000).toISOString() } },
    transactions: runner,
    credentials: { reference: fresh },
  };
  return (orderReference) =>
    refreshInternalOrderReceiptObservations(resources, orderReference, async () => true, {
      providerAccountReference: provider,
      createSimulatedProvider: async () => simulator,
    });
}
