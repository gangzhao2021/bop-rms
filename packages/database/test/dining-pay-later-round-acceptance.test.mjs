import assert from "node:assert/strict";
import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import { readFile } from "node:fs/promises";
import { setTimeout } from "node:timers";
import { URL } from "node:url";
import pg from "pg";
import { it, vi } from "vitest";
import { canonicalizeRfc8785, sha256Hex } from "../../bop/audit/src/index.ts";
import { loadOutboxEnvelope } from "../../bop/eventing/src/index.ts";
import {
  changeDiningRoundHoldSetting,
  changeDiningServiceSetting,
  changeDiningTeaChargeSetting,
  createDiningGuestBindingQuery,
  createDiningParticipantSubmissionQuery,
  createDiningTable,
  createPostgresDiningGuestBindingStore,
  createPostgresDiningQrJoinStore,
  listDiningSessionMovedFrom,
  listDiningSessionTableLabels,
  listDiningSessionMergedInto,
  loadDiningParticipantMove,
  parseDiningSession,
  recordDiningPartySize,
} from "../../rms/dining/src/index.ts";
import { createMerchantDiningPartySize } from "../../../apps/api/src/merchant-dining-party-size.ts";
import { createMerchantDiningTableMove } from "../../../apps/api/src/merchant-dining-table-move.ts";
import { createMerchantDiningTableMerge } from "../../../apps/api/src/merchant-dining-table-merge.ts";
import { createPersistentMerchantOrderQueue } from "../../../apps/api/src/persistent-merchant-order-queue.ts";
import {
  createPostgresDiningTableSettlementStore,
  recordDiningTableBillOrder,
} from "../../rms/payment/src/index.ts";
import { createMerchantDiningTableCommand } from "../../../apps/api/src/merchant-dining-table-command.ts";
import { parseDiningJoinCapability } from "../../bop/public-capability/src/index.ts";
import {
  createCustomerSessionBootstrapHandler,
  createCustomerSessionBootstrapRead,
} from "../../../apps/api/src/customer-session-bootstrap.ts";
import { restoreCustomerSession } from "../../../apps/customer-pwa/src/session/session-bootstrap.ts";
import { createHttpDiningSessionClient } from "../../../apps/customer-pwa/src/dining/dining-session-client.ts";
import {
  getMovedTableLabel,
  getMovedTableMerged,
  getMovedTableNothingOrdered,
  setCustomerCsrfCredential,
} from "../../../apps/customer-pwa/src/session/customer-transaction-context.ts";
import { createMerchantDiningTeaCharge } from "../../../apps/api/src/merchant-dining-tea-charge.ts";
import {
  createOrderNumberAllocation,
  createPostgresOrderKitchenSourceStore,
  createPostgresOrderPriceReductionStore,
  createPostgresOrderPayLaterConfirmationStore,
  createPostgresOrderRoundStaffHoldStore,
  parseAdditionalDiningBatchSnapshot,
} from "../../rms/ordering/src/index.ts";
import { createCustomerAdditionalDiningSubmissionStore } from "../../../apps/api/src/customer-additional-dining-submission-store.ts";
import { createDiningPayLaterRound } from "../../../apps/api/src/dining-pay-later-round.ts";
import {
  createMerchantDiningTableBillRead,
  createMerchantDiningTableSettle,
  createMerchantDiningTableSplit,
  refreshBillTaxRounding,
} from "../../../apps/api/src/merchant-dining-table-checkout.ts";
import { createMerchantDiningUnpaidDeparture } from "../../../apps/api/src/merchant-dining-unpaid-departure.ts";
import {
  createMerchantDiningUnpaidItemRemoval,
  createMerchantDiningUnpaidItemRemovalPreview,
} from "../../../apps/api/src/merchant-dining-unpaid-item-removal.ts";
import {
  createMerchantDiningItemComp,
  createMerchantDiningItemCompPreview,
} from "../../../apps/api/src/merchant-dining-item-comp.ts";
import { createMerchantDiningItemCompReversal } from "../../../apps/api/src/merchant-dining-item-comp-reversal.ts";
import { createCustomerMember } from "../../../apps/api/src/customer-member.ts";
import { createMemberPointsSweep } from "../../../apps/api/src/member-points-sweep.ts";
import {
  createMemberPhoneProtector,
  createMemberPointsStore,
} from "../../rms/customer-loyalty/src/index.ts";
import { createMerchantDiningOrderCloseCommand } from "../../../apps/api/src/merchant-dining-order-close-command.ts";
import { loadStoreSalesReportSources } from "../../../apps/api/src/persistent-merchant-store-reports.ts";
import { managerCompsTakenOff } from "../../../apps/api/src/merchant-settlement-read.ts";
import {
  readCustomerTableBillFacts,
  readCustomerTablePayments,
} from "../../../apps/api/src/customer-dining-session-read.ts";
import { readTonightFacts } from "../../../apps/api/src/merchant-tonight-summary.ts";
import {
  computeStoreSalesReport,
  storeSalesReportCsv,
} from "../../../apps/api/src/store-sales-report.ts";
import { createMerchantDiningServeCommand } from "../../../apps/api/src/merchant-dining-serve-command.ts";
import { createDiningTableOnlineRefundSender } from "../../../apps/api/src/dining-table-online-refund.ts";
import { createDiningTableOnlinePayments } from "../../../apps/api/src/dining-table-online-payment.ts";
import { createMerchantDiningTableOnlinePaymentStop } from "../../../apps/api/src/merchant-dining-table-online-payment.ts";
import {
  CustomerDiningTablePaymentHandler,
  createCustomerDiningTablePayment,
  customerOwnPaymentBody,
  customerSettledTableReceiptBody,
} from "../../../apps/api/src/customer-dining-table-payment.ts";
import { createMerchantDiningOrderProgress } from "../../../apps/api/src/merchant-dining-order-progress.ts";
import { createMerchantDiningTableClosePlan } from "../../../apps/api/src/merchant-dining-table-close-plan.ts";
import { createMerchantDiningHeldRound } from "../../../apps/api/src/merchant-dining-held-round.ts";
import { tableClosePlanResponse } from "../../../apps/api/src/merchant-dining-table-close-plan-response.ts";
import { createKitchenInventoryConsumption } from "../../../apps/api/src/kitchen-inventory-consumption.ts";
import {
  changeKitchenNotPreparedProduct,
  createConfirmedOrderIntakeReceipt,
  createKitchenNotPreparedIntakeAdapter,
  createKitchenWorkLifecycleService,
  createPostgresKitchenWorkLifecycleStore,
  loadKitchenBatchPreparationDecision,
  loadKitchenNotPreparedProducts,
} from "../../rms/kitchen/src/index.ts";
import { createMerchantDiningClosingCommand } from "../../../apps/api/src/merchant-dining-closing-command.ts";
import { createDiningOrderCloseConfiguration } from "../../../apps/api/src/dining-order-close-configuration.ts";
import {
  assessOrderSettlement,
  createPostgresOrderFinancialPosition,
  createPostgresPaymentCaptureWindowSource,
} from "../../rms/payment/src/index.ts";
import {
  createPostgresOrderPricedAmountSource,
  createPostgresStoreSalesOrderSource,
  listStorePriceReductionsDecided,
  listOrdersTaxRoundingLines,
} from "../../rms/ordering/src/index.ts";
import {
  changeStoreTipSetting,
  createPostgresPaymentTipSelectionStore,
  createPostgresStoreSalesPaymentLedger,
  parsePaymentTipSelection,
} from "../../rms/payment/src/index.ts";
import { readStoreTipChoices } from "../../../apps/api/src/merchant-store-features.ts";
import {
  createMerchantDiningTableCardRefund,
  createMerchantDiningTableCashRefund,
  createMerchantDiningTableOnlineRefund,
  createMerchantDiningTablePaymentRead,
} from "../../../apps/api/src/merchant-dining-table-payment.ts";
import { seedMerchantAcceptanceSession } from "../test-support/merchant-acceptance-session.mjs";
import { prepareRealStaffRoundStore } from "../test-support/real-staff-round-store.mjs";
import { createPilotApiRole } from "../test-support/sole-operator-brand-gate.mjs";
import { createInternalKitchen } from "../../../tooling/environment/pilot-kitchen.mjs";
import { createPaidPickupOrderSeeder } from "../test-support/ordinary-refund-paid-pickup-order.mjs";
import { renderPilotAclSql } from "../../../tooling/environment/pilot-acl-render.mjs";
import { withIsolatedDatabase } from "../test-support/isolated-database.mjs";
import { seedAcceptanceOrderHistory } from "../test-support/acceptance-order-history.mjs";
import { seedAdditionalDiningGuest } from "../test-support/additional-dining-guest.mjs";
import { seedSubmissionCart } from "../test-support/dining-order-submission-seed.mjs";
import { readStoreFirstConfigurationGoverningFrom } from "../../rms/store/src/index.ts";
import { seedSubmissionInventoryStock } from "../test-support/submission-inventory-stock.mjs";
import { seedSubmissionInventoryRecipe } from "../test-support/submission-inventory-recipe.mjs";
import { seedSubmissionInventoryWorkflow } from "../test-support/submission-inventory-workflow.mjs";
import {
  journeyRound,
  seedJourneyCheckout,
  seedJourneyDining,
  seedJourneyQuote,
} from "../test-support/dine-in-journey-seed.mjs";

/**
 * v15 b15 (DEC-TAX-WHOLE-RECEIPT): an Order's rounds as checkout's bill charges them, in the shape
 * the Order's detail carries them (`tableBill.rounds`).
 */
const billRoundsOf = (rounds, orderReference) =>
  rounds
    .filter((round) => round.orderReference === orderReference)
    .map((round) => ({
      orderBatchReference: round.orderBatchReference,
      subtotalMinor: round.subtotalMinor,
      taxMinor: round.taxMinor,
      totalMinor: round.totalMinor,
    }));

const { Client } = pg;
const id = (n) => "01a0fe00-0000-7000-8000-" + n.toString(16).padStart(12, "0");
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
const sha256 = (value) => "sha256:" + createHash("sha256").update(value).digest("hex");
/** What the Provider answers a refund, in the shape its adapters give (bound to the request). */
function refundAnswer(request, status, reference) {
  const text = (value) =>
    JSON.stringify(value, (_key, item) => (typeof item === "bigint" ? item.toString() : item));
  const observedAt = new Date().toISOString();
  const facts = {
    kind: "RefundObservation",
    context: request.context,
    providerRefundReference: reference,
    providerIntentReference: request.providerIntentReference,
    amount: request.amount,
    status,
    createdAt: new Date(Math.floor(Date.parse(observedAt) / 1000) * 1000).toISOString(),
    observedAt,
    providerRequestDigest: sha256(text(request)),
  };
  return { ...facts, evidenceDigest: sha256(text(facts)) };
}

/**
 * WP-2423 DEC-DINE-IN-PAY-LATER. A table opened "pay later" (the Store's setting when it was
 * opened, captured by Dining). Its first round (a guest's) and a later round (submitted through the
 * actual Ordering additional-round writer) each go straight to the kitchen when sent, under the
 * restricted NOBYPASSRLS API role holding the rendered pilot grants: the published dining
 * workflow's Accept for the System, Ordering's automatic acceptance with its revision and audit,
 * the pay-later confirmation, the OrderConfirmed event the kitchen takes, and the kitchen source
 * that event resolves to (both rounds). Sending again returns the same round; the round is never
 * closed as "not paid in time"; the records are append-only; another Store sees none of it.
 *
 * Not covered here: the guest and staff command steps before the submission (cart, quote,
 * checkout; unit-tested and covered by the dine-in journey and staff round acceptance tests).
 */
it("sends each round of a pay-later table to the kitchen unpaid, once; the table pays", () =>
  journey("Paid"));
// v15 2026-10-27 (DEMO-02): the guests left without paying — a manager writes the bill off and the
// table closes, then waits for cleaning; it can never be paid as well.
it("a table the guests left without paying is written off and closes", () => journey("WrittenOff"));
// S4 (decisions 3-5): a guest pays the whole table on their phone; staff can't take another
// payment meanwhile; a failed payment is tried again; staff stop one a guest gave up on.
it("a guest pays the whole table on their phone, once, split by round", () =>
  journey("PaidOnline"));

// WP-2423 item 8 ① segment 2 (Owner decision 2): a manager comps or discounts dishes the kitchen
// started or the table was served, before it pays; the bill, the payment, the Order's settlement,
// the reports and the day-end settlement all follow, and nothing can be deleted.
it("a manager comps and discounts served dishes before the table pays; it stays on record", () =>
  journey("Comped"));

// DEC-KITCHEN-ONE-TAP: Start is optional, so a dish with no Start fact may be comped; its kitchen
// work stays open, and the comped dish can no longer be taken off the bill.
it("a manager comps a dish with no Start fact and its kitchen work stays open", () =>
  journey("CompBeforeStart"));
// v15 2026-10-27 follow-up: a table whose every dish was comped owes nothing and closes as usual.
it("a table comped in full owes nothing and closes without a payment", () =>
  journey("CompedWhole"));
// v15 b16 (DEC-COMP-BILL-CENT, L15 MDF 2): two $12.50 dishes at 13 % are a $28.25 bill (whole-bill
// tax $3.25, each round charged $1.63). Comping both takes off $28.25, never $28.26: the records,
// the preview the button names, the bill, Ordering's priced total, reports and the day-end line
// all agree to the cent, and the reductions plus what is still owed are the bill before.
it("comping both dishes of a $28.25 table takes off $28.25, and every record agrees to the cent", () =>
  journey("CompCentsWhole"));
it("a comp then a 50 % discount take off exactly what the bill goes down by; the table pays the rest", () =>
  journey("CompCentsPartial"));
// Batch 60 (v15 b59 live, L59S B): round 1 is 2 × Beef noodles ($25.00, its own tax $3.25), round
// 2 one more ($14.13). A manager comps 1 of the 2 ($14.13), later the other ($14.12, the line's tax
// left); more than is left, a percentage on a line comped in part and a third comp are refused,
// and the bill, Orders, reports and the day-end line all agree to the cent.
it("a manager comps 1 of 2 identical dishes, then the other; every record agrees to the cent", () =>
  journey("CompCentsLine"));
// Batch 61 (v15 b60 live, order 54): 3 × Beef noodles on one line, 1 comped; three managers comp
// 1 dish each at the same moment. Two are recorded; the third, sent while dishes were still left,
// is told fewer are left than it chose (never "already has a comp"); the comps add up to the line.
it("three part comps of one line at once never cover more than it has; the last is told fewer are left", () =>
  journey("CompCentsLineRace"));
// v15 b16 review: two $3.80 rounds at 13 % are charged $0.49 tax each, the whole bill $0.99 (+$0.01):
// comping both takes off $8.59, one cent more than the dishes. Ordering's priced total, closing the
// table without a payment and the day's report still read it ($0.00 owed, $8.59 comped).
it("comping every dish of a bill whose tax is a cent over its rounds' takes that cent too; the table closes", () =>
  journey("CompCentsUp"));
// v15 b16 review: a merged table's dish comped in full owes nothing, though the bill's cent is on
// the host's Order: no $0.01 round is left on the bill, its parts or Ordering's priced total.
it("a merged table's dish comped in full owes nothing; the host pays the rest and both close", () =>
  journey("MergedCompCent"));
// v15 b19 (DEC-TAX-WHOLE-RECEIPT): a dish taken off a merged bill reads, on its Order's detail,
// what the merged bill went down by — never its own Order's rounds worked out alone.
it("a dish taken off a merged table's bill reads what the merged bill went down by", () =>
  journey("MergedRemoved"));
// b39/b40 (v15 sweep 38, H4/H6): the merged table ordered two rounds, each round's tax rounded on
// its own ($1.63 + $1.63) where its own bill's tax is $3.25: that table's part of the merged bill
// keeps the $28.25 it showed before the merge, and the parts add up to the merged bill exactly.
it("a merged table with its own tax rounding keeps its own bill to the cent; the parts add up", () =>
  journey("MergedOwnRounding"));

// WP-2423 DEC-TAX-WHOLE-RECEIPT step 2: the bill's tax is rounded once over every dish; the rounds'
// difference is recorded by the system rule as the bill's tax rounding, paid exactly, part by part.
it("a table's bill is charged its whole-bill tax; the rounding is recorded and paid exactly", () =>
  journey("TaxRounding"));
// v15 2026-11-06 (Fireside Table 2): a guest's phone payment that was cancelled took no money, so
// it never fixes the bill's tax rounding: a comp after it still gives the whole-bill tax, and the
// panel, checkout, the Order's detail, the payment and the reports agree to the cent.
it("a cancelled phone payment never fixes the bill's tax rounding; a later comp still rounds", () =>
  journey("TaxRoundingCancelled"));

// v15 b12 (DEC-DINE-IN-SPLIT-BILL rule 7): a comp under a split before any part is paid splits
// the bill again the same way, so no guest is asked for an outdated share; when that split no
// longer exists, the bill owes its whole amount and no old part can be paid until staff split it.
it("a comp under a split bill splits it again, or owes the whole bill until staff split it again", () =>
  journey("TaxRoundingSplitComped"));
// WP-2423 item 8 ④ DEC-DINE-IN-SPLIT-BILL: the table splits the bill evenly in three; each part is
// paid once, by its own method, with its own tip and cash rounding; a whole-table payment, a
// second payment of a part and a new split once paying started are all refused.
it("a table splits the bill evenly and pays it part by part", () => journey("PaidSplit"));
// WP-2423 按菜分单: each dish goes to one part at its own price and tax, or everyone shares it; the
// parts are paid as usual, and a dish left out, a part with nothing or a changed bill is refused.
it("a table splits the bill by dish and pays it part by part", () => journey("PaidByDish"));
// WP-2423 同桌结账 (DEC-OWNER-DEFAULTS-2026-11-06): guests at one table pay by dish on their phones
// as they go; two phones choosing the same dish at once, a failed card, staff take the rest.
it("guests pay by dish as they go; each dish is paid once and the table closes", () =>
  journey("PaidByGuests"));
// WP-2423 取舍 18 DEC-MEMBER-POINTS: points on a real bill: a comp and a redemption come off what
// earns, tax and tip never earn, the reports and settlement still agree, refunds take back.
it("a member earns and spends points on a table's bill, and the books still agree", () =>
  journey("MemberPoints"));
it("each paid part of a split bill earns on its own, once, and answers for its own refund", () =>
  journey("MemberPointsSplit"));
it("points spent on a table that never paid come back", () => journey("MemberPointsWrittenOff"));
it("a member's points are added without asking only when this phone certainly paid", () =>
  journey("MemberPointsOnline"));
// v15 batch 8 (table-pay-by-dish): a payment another phone made on its own card is that phone's:
// this phone is offered none of its points and can't claim them.
it("a phone is never offered the points of a payment another phone made", () =>
  journey("MemberPointsOtherPhone"));
// v15 M60: a receipt refunded in part before the guest claims offers what is left; the claim
// records the earning and the refunded share in one transaction, racing the background sweep
// without taking the share twice; a later full refund takes back the rest.
it("a claim after a partial refund earns what is left, once, even while the sweep runs", () =>
  journey("MemberPointsRefunded"));
// v15 2026-11-06 (points-sweep): a Store's points sweep reads its ledger under the Store's own
// Provider account, and catches up with refunds made while it could not run.
it("the points sweep settles a table's refund only under the Store's own account, and catches up after days of failures", () =>
  journey("MemberPointsStoreAccount"));
// v15 b61 live (TM2 orders 61 and 62): two phones each pay their own part online, then staff
// refund phone A. Phone B, never refunded, is offered and claims all of its points with nothing said
// about a refund, before or after A claims; A's points answer for A's refund alone.
it("a phone that paid its own part keeps its points when another phone's part is refunded", () =>
  journey("MemberPointsSplitOnline"));
// Batch 64 (v15 b63 live, M63 A): one phone paid both parts of staff's even split online. Its
// table read names both parts as its own (staff's split records no guest claim of a part), and a
// TEST member on it is offered both parts' points once, claims them in turn into one account, and
// each part earns once; the other phone is told it paid nothing.
it("a phone that paid both parts of staff's even split is told so and earns both parts once", () =>
  journey("MemberPointsSplitOnePhone"));
it("a paid pickup earns for the guest who ordered it, once, and for nobody else", () =>
  journey("MemberPointsPickup"));
// WP-2423 item 8 ④: a split table pays one part in cash (some of it refunded), the guests leave;
// the manager writes off exactly the parts still unpaid, and the day's ledger keeps each.
it("a split table that paid one part and left is written off for the rest", () =>
  journey("SplitWrittenOff"));
// Batch 56 (v15 b55 live, L55 CB3 order 80): a guest paid part 1 of staff's even split on their
// phone, then staff closed the rest. That guest reads their own payment's receipt — while the
// table is open and, once it closed, with the ended visit's value — and no other phone does.
it("a guest who paid one part on their phone keeps its receipt after staff close the rest", () =>
  journey("SplitPhoneWrittenOff"));
// Batch 56 review (v15 b55 live, L55 CB2 order 76): a guest paid one dish on their phone (by dish,
// another phone's card declined on the other dish), then staff closed the rest. That guest's own
// receipt names the dish, its before-tax and tax, from the real composition; no other phone reads it.
it("a guest who paid their dish on their phone keeps its receipt after staff close the rest", () =>
  journey("ByGuestsPhoneWrittenOff"));
// WP-2423 item 8 ⑤ DEC-DINING-QR-JOIN decisions 5–7: with the Store's "a new phone's first round
// waits for staff" on, each guest's first round waits: it is not sent to the kitchen (the database
// refuses that and a cancellation without staff), asking again finds the same hold, and staff send
// it with their release in one transaction. Then the table goes on and pays as usual.
it("a new phone's first round waits for staff, who send it to the kitchen", () => journey("Held"));
// v15 2026-11-06 (Fireside Table 5): a guest round still waiting for staff at checkout is not on
// the bill, has no payment deadline and is never "cancelled automatically"; no payment is taken
// until staff decide it, and a "Send to kitchen" racing a payment leaves exactly one of them.
it("a round waiting for staff at checkout is not on the bill and stops payment until staff decide it", () =>
  journey("HeldAtCheckout"));
// WP-2423 item 8 ⑦ DEC-STORE-FEATURES (Owner 2026-10-28 decision 11): the owner turned tips off.
// Neither staff at checkout nor a guest on their phone can add a tip (the commands refuse, and the
// database refuses a tip selection by any path); the table pays with no tip, part of it is
// refunded, and the Order's settlement, the day's ledger and reports follow with no tip.
it("a store with tips off takes no tip from staff or guests; the table pays and is refunded without one", () =>
  journey("TipsOff"));
// WP-2423 item 8 ⑦ 4b-2 (Owner decision 2, coordinator 2026-10-29): with a tea charge set, the
// table's tea follows its party size until it pays — added for more guests, taken off (who, when,
// "guests left"; the original line kept) for fewer, a retry never doing either twice; a server who
// may not take dishes off leaves it for a manager; none before a party size.
it("the per-head tea charge follows a pay-later table's party size until it pays", () =>
  realTeaRounds());
// WP-2423 (v15 fabf0261, Hotpot PC 9): the most common outage. A table orders live rounds, the
// network drops, a later round is taken on paper and the bill is paid on paper, and everything is
// entered afterwards. The paid-at is after the last live round and before the paper round was
// entered: recorded. A paid-at well before the last live round is a mistyped time: refused, and
// nothing is written.
it("a table paid on paper after an outage pays after its live rounds; well before them is refused", () =>
  paperPaidAfterLiveRounds());
// WP-2423 item 8 ⑧ (Owner decision 3): staff move the party to another free table with a code;
// everything the party has goes with it, once (two staff at once: one move wins), the old table
// is marked for cleaning, the kitchen names the table it came from, the old table's phones no
// longer act for the party (and are told where it sits now); a table with a party, without a
// code or blocked is refused, and so is a table checking out.
it("staff move a table's party to another free table, once; the old table waits for cleaning", () =>
  journey("Moved"));

// WP-2423 item 8 ⑨ (DEC-DINING-TABLE-MERGE): staff merge another table's party, with its own
// Order, into this table: once (two staff at once: one merges); that table waits for cleaning; the
// bill holds both tables' rounds, each on its own Order; the table pays once and both Orders close.
it("staff merge another table's party into this table; it pays once and closes", () =>
  journey("Merged"));

/**
 * Coordinator 2026-10-30 (Owner authorized): what a guest's phone sees after its table closed — the
 * visit restore (the real bootstrap read) and then the settled table's receipt read with the ended
 * visit's value (the real table-payment port and public body), as the pilot API role. The phone's
 * table binding no longer holds (its table closed). Null when the restore says nothing was settled.
 */
async function settledReceiptFor({ scope, ownerScope, transactions, phone, provider }) {
  const access = {
    scope,
    transactions,
    credentials: phone.identity.session.credentials,
    now: () => new Date().toISOString(),
    binding: () => ({ validate: async () => "Unavailable" }),
  };
  // Batch 44: the pilot reads the Store's published names with it (same transaction, as the API
  // role). Where they can't be read the answer is the same, without them.
  const publicProfile = {
    binding: { ...ownerScope, validUntil: new Date(Date.now() + 3_600_000).toISOString() },
    authorize: async () => true,
  };
  const settled = await createCustomerSessionBootstrapRead({
    ...access,
    publicProfile,
  }).readSettledTable(phone.sessionCredential);
  if (settled === null) return null;
  assert.equal(typeof settled.csrfToken, "string");
  if (settled.store !== undefined) {
    assert.deepEqual(Object.keys(settled.store).sort(), ["brandDisplayName", "storeDisplayName"]);
  }
  const port = createCustomerDiningTablePayment({
    access,
    payments: createDiningTableOnlinePayments({
      scope: ownerScope,
      providerAccountReference: provider,
      environment: "Test",
      provider: {},
      transactions,
      now: () => new Date().toISOString(),
      nextReference: () => {
        throw new Error("a receipt read records nothing");
      },
    }),
    providerEnvironment: "Test",
    // Batch 63 (F05): the receipt's header, read as the pilot API role with the ended visit.
    publicProfile,
  });
  const body = customerSettledTableReceiptBody(
    await port.settledReceipt({
      sessionCredential: phone.sessionCredential,
      csrfCredential: settled.csrfToken,
    }),
  );
  // Public fields only: no references, card details, staff or Provider identifiers.
  assert.doesNotMatch(
    JSON.stringify(body),
    /[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}|slip|TEST 0001|actor|provider|tendered/iu,
  );
  // Batch 63 (design review D62B-03, F05): the guest's copy says who it is from — the same
  // published names the restore read, and the Store's published address.
  if (settled.store !== undefined) {
    assert.equal(body.receipt.merchant?.storeDisplayName, settled.store.storeDisplayName);
    assert.equal(body.receipt.merchant?.brandDisplayName, settled.store.brandDisplayName);
    assert.ok(body.receipt.merchant.address.addressLines.length >= 1);
    assert.equal(typeof body.receipt.merchant.address.postalCode, "string");
  }
  return { settledTableLabel: settled.tableLabel, ...body.receipt };
}

/**
 * WP-2423 item 10: the tea charge on real tea rounds. The tea is a listed dish declared "a charge,
 * no stock ingredients" and marked not prepared by the kitchen (the Owner's menu commands); each
 * tea added is a real round of the pilot's own staff command (table QR entry, Join, the table's
 * Cart, Quote with tax, checkout, submission, pay-later send), all under the restricted API role.
 * Staff's party size and tea count changes run the real tea command and the real unpaid removal.
 * The Kitchen's own consumer takes the confirmed rounds; the table then pays in Cash (no Provider).
 * Tea is money: integer minor units, append-only, attributed, and the bill adds up at every step.
 */
async function realTeaRounds() {
  await withIsolatedDatabase({ caseId: "wp2423_pltea" }, async (context) => {
    const admin = new Client(context.clientConfig);
    await admin.connect();
    vi.stubEnv("NODE_ENV", "development");
    const api = await createPilotApiRole(admin, context, "wp2423_plt");
    let store = null;
    try {
      store = await prepareRealStaffRoundStore({ admin, context, api });
      const { ownerScope, now, reference: fresh, tea: teaDish, soup } = store;
      const rows = async (sql, values = []) => (await admin.query(sql, values)).rows;
      const permissions = [
        "ordering.order.create_staff",
        "dining.operate",
        "dining.session.close",
        "order.close",
        "ordering.order.cancel",
        "dining.item.serve",
      ];
      const [serverActor, frontActor] = [id(0x700), id(0x703)];
      const server = await store.staff(serverActor, permissions);
      // Front of house may enter rounds and record the party, but may not take dishes off.
      const front = await store.staff(frontActor, [
        "ordering.order.create_staff",
        "dining.operate",
      ]);
      const as = (who) => ({ sessionCookie: who.sessionCookie, csrf: who.csrf });
      const removeFor = (who) =>
        createMerchantDiningUnpaidItemRemoval({
          persistence: store.persistenceOf(who),
          authentication: who.authentication,
          nextReference: fresh,
          installContext: async (tx, selected) => {
            await tx.query(
              "SELECT set_config('bop.tenant_id',$1,true),set_config('bop.brand_id',$2,true),set_config('bop.store_id',$3,true)",
              [selected.tenantReference, selected.brandReference, selected.storeReference],
            );
          },
        });
      const tea = async (who, command) =>
        createMerchantDiningTeaCharge({
          persistence: store.persistenceOf(who),
          authentication: who.authentication,
          now,
          // As the pilot: the staff round command it composes, and the unpaid removal.
          placeRound: (await store.counterFor(who)).staffDiningRound,
          removeItems: removeFor(who),
        })({ ...as(who), command });
      const seated = await store.seatTable(server);
      assert.equal(seated.status, "Issued");
      const sessionReference = String(seated.session.diningSessionReference);
      const sync = (who, operationReference = fresh()) =>
        tea(who, {
          action: "Sync",
          diningSessionReference: sessionReference,
          operationReference,
        });
      const readTea = () =>
        tea(server, { action: "Read", diningSessionReference: sessionReference });
      const party = (version, size) =>
        store.asApi((tx) =>
          recordDiningPartySize(tx, ownerScope, {
            diningSessionReference: sessionReference,
            operationReference: fresh(),
            expectedVersion: version,
            partySize: size,
            actorReference: serverActor,
            observedAt: now(),
          }),
        );
      const bill = () =>
        createMerchantDiningTableBillRead({
          persistence: store.persistenceOf(server),
          authentication: server.authentication,
        })({ ...as(server), query: { diningSessionReference: sessionReference } });
      const orderLines = (orderReference) =>
        rows(
          "SELECT i.order_item_id::text AS item,i.quantity,i.order_batch_id::text AS batch,i.transaction_snapshot_json->'catalog'->>'sellableReference' AS sku,EXISTS(SELECT 1 FROM rms_ordering.order_item_staff_cancellation c WHERE i.order_item_id=ANY(c.order_item_ids)) AS off FROM rms_ordering.order_item i JOIN rms_ordering.order_batch b ON b.order_batch_id=i.order_batch_id WHERE i.order_id=$1 ORDER BY b.submitted_at,i.order_item_id",
          [orderReference],
        );
      const stockRows = async () =>
        (
          await rows(
            "SELECT (SELECT count(*)::int FROM rms_inventory.stock_reservation_version) AS reservations,(SELECT count(*)::int FROM rms_inventory.stock_movement) AS movements",
          )
        )[0];
      const money = (minor) => {
        assert.match(minor, /^-?[0-9]+$/u, "money is an integer count of minor units");
        return BigInt(minor);
      };
      /** 13 % whole-bill tax on the dishes still on the bill, half up, in integer minor units. */
      const expectedBill = (subtotalMinor) => ({
        subtotalMinor,
        taxMinor: (subtotalMinor * 13n + 50n) / 100n,
        totalMinor: subtotalMinor + (subtotalMinor * 13n + 50n) / 100n,
      });
      const assertBill = async (subtotalMinor) => {
        const current = await bill();
        const expected = expectedBill(subtotalMinor);
        assert.deepEqual(
          {
            subtotalMinor: money(current.owed.subtotalMinor),
            taxMinor: money(current.owed.taxMinor),
            totalMinor: money(current.owed.totalMinor),
          },
          expected,
        );
        // The rounds add up to what is owed, to the cent.
        assert.equal(
          current.rounds.reduce((sum, round) => sum + money(round.totalMinor), 0n),
          expected.totalMinor,
        );
        return current;
      };

      // The Kitchen's own consumer, as the pilot's worker runs it, takes each round once confirmed.
      const kitchen = createInternalKitchen(store.resources);
      const consumed = new Set();
      // The soup's published recipe has no kitchen preparation content in this fixture (a dish's
      // way to its ticket is the dine-in journey's and the kitchen tests'), so its round is left.
      const notTea = new Set();
      const kitchenTakesRounds = async () => {
        const confirmed = await rows(
          "SELECT event_id::text AS event FROM platform_eventing.outbox_event WHERE event_type='OrderConfirmed' ORDER BY event_id",
        );
        for (const { event } of confirmed) {
          if (consumed.has(event)) continue;
          await store.restricted.run(async (tx) => {
            const envelope = await loadOutboxEnvelope(tx, event);
            if (!notTea.has(envelope.payload.orderBatchReference))
              await kitchen.consume(tx, envelope);
          });
          consumed.add(event);
        }
      };

      // ── No tea charge yet: nothing is ever added.
      assert.equal((await readTea()).status, "NoTeaCharge");
      await store.setTeaCharge();
      assert.deepEqual([(await readTea()).status, (await readTea()).charged], ["NoPartySize", 0]);
      const stockBeforeTea = await stockRows();

      // ── Party of 3: tea is added as a real staff round, attributed to the server.
      await party(0, 3);
      const addOperation = fresh();
      const added = await sync(server, addOperation);
      assert.deepEqual(
        [added.status, added.charged, added.expected, added.problem],
        ["Charged", 3, 3, null],
      );
      await kitchenTakesRounds();
      const afterAdd = await assertBill(450n);
      const orderReference = afterAdd.orderReference;
      assert.equal(afterAdd.paymentTiming, "PayLater");
      const firstLines = await orderLines(orderReference);
      assert.deepEqual(
        firstLines.map((line) => [line.sku, line.quantity, line.off]),
        [[teaDish.skuReference, 3, false]],
      );
      const staffEntries = () =>
        rows(
          "SELECT e.actor_id::text AS actor,a.action_code,a.actor_reference::text AS audit_actor FROM rms_ordering.staff_dining_round_entry e JOIN platform_audit.audit_record a ON a.audit_id=e.audit_id WHERE e.dining_session_id=$1 ORDER BY e.created_at",
          [sessionReference],
        );
      assert.deepEqual(await staffEntries(), [
        {
          actor: serverActor,
          action_code: "ORDERING_STAFF_DINING_ROUND_STARTED",
          audit_actor: serverActor,
        },
      ]);
      // The same sync again adds nothing: the charge is met and the round is not sent twice.
      const addedAgain = await sync(server, addOperation);
      assert.deepEqual([addedAgain.status, addedAgain.charged], ["Charged", 3]);
      assert.equal((await orderLines(orderReference)).length, 1);
      assert.equal((await staffEntries()).length, 1);

      // ── A soup round beside it: the contrast. The soup holds stock; the tea never did.
      assert.deepEqual(await stockRows(), stockBeforeTea, "a tea round touches no stock");
      const soupRound = await (
        await store.counterFor(server)
      ).staffDiningRound({
        ...as(server),
        command: {
          operationReference: fresh(),
          tableReference: store.tableReference,
          lines: [
            { sellableReference: soup.skuReference, quantity: 1, optionSelections: [], note: null },
          ],
          tip: { kind: "None" },
          recordedAfterOutage: false,
        },
      });
      assert.deepEqual(
        [soupRound.status, soupRound.payLater, soupRound.payBy],
        ["Placed", true, null],
      );
      const stockAfterSoup = await stockRows();
      assert.ok(
        stockAfterSoup.reservations > stockBeforeTea.reservations,
        "a soup round reserves its stock",
      );
      notTea.add(soupRound.orderBatchReference);
      await kitchenTakesRounds();
      await assertBill(450n + 650n);

      // A reward dish is matched on the product a real round's item names (it never matched:
      // the product is on the item's catalog snapshot, and live items all read as no product).
      const redeemable = await store.restricted.run((tx) =>
        createPostgresOrderPriceReductionStore({
          brandReference: ownerScope.brandReference,
          storeReference: ownerScope.storeReference,
          authorize: async () => true,
        }).listRedeemableDishes(tx, [soupRound.orderReference]),
      );
      assert.ok(redeemable.some((dish) => dish.productReference === soup.productReference));

      // ── The kitchen took the tea round: it decided the tea is not prepared; no ticket, no work.
      const teaBatch = firstLines[0].batch;
      const ticketsOf = async (batch) =>
        (
          await rows(
            "SELECT count(*)::int AS n FROM rms_kitchen.kitchen_ticket WHERE order_batch_id=$1",
            [batch],
          )
        )[0].n;
      assert.equal(await ticketsOf(teaBatch), 0, "the tea reaches no kitchen ticket");
      assert.deepEqual(
        await store.asApi(async (tx) => {
          const marks = await loadKitchenNotPreparedProducts(tx, ownerScope, [
            teaDish.productReference,
            soup.productReference,
          ]);
          return [
            marks.get(teaDish.productReference)?.notPrepared,
            marks.get(soup.productReference)?.notPrepared ?? false,
          ];
        }),
        [true, false],
      );
      assert.deepEqual(
        (
          await rows(
            "SELECT not_prepared_order_item_ids::text[] AS items FROM rms_kitchen.kitchen_batch_preparation_decision WHERE order_batch_id=$1",
            [teaBatch],
          )
        )[0].items,
        [firstLines[0].item],
      );
      assert.equal(
        (
          await rows(
            "SELECT count(*)::int AS n FROM rms_kitchen.kitchen_work_item w JOIN rms_kitchen.kitchen_ticket t USING (kitchen_ticket_id) WHERE t.order_id=$1 AND w.order_item_id=$2",
            [orderReference, firstLines[0].item],
          )
        )[0].n,
        0,
        "no kitchen work for the tea",
      );

      // ── Party of 2. Front of house may not take dishes off: nothing changes; left for a manager.
      await party(1, 2);
      const refused = await sync(front);
      assert.deepEqual(
        [refused.status, refused.problem, refused.charged, refused.expected],
        ["Mismatch", "NeedsManager", 3, 2],
      );
      const cancellations = () =>
        rows(
          "SELECT c.basis,c.reason_code,c.actor_id::text AS actor,c.order_item_ids::text[] AS items,c.cancelled_at=a.occurred_at AS recorded,c.cancelled_order_version>c.expected_order_version AS moved,a.actor_reference::text AS audit_actor FROM rms_ordering.order_item_staff_cancellation c JOIN platform_audit.audit_record a ON a.audit_id=c.audit_id WHERE c.order_id=$1 ORDER BY c.cancelled_at",
          [orderReference],
        );
      assert.deepEqual(await cancellations(), []);
      await assertBill(450n + 650n);

      // The server syncs: the tea line of 3 comes off (the line stays, with who, when and why) and
      // the 2 still owed are added as a new real round.
      const lessOperation = fresh();
      const less = await sync(server, lessOperation);
      assert.deepEqual(
        [less.status, less.charged, less.expected, less.problem],
        ["Charged", 2, 2, null],
      );
      assert.deepEqual(await cancellations(), [
        {
          basis: "PayLater",
          reason_code: "GUEST_LEFT",
          actor: serverActor,
          items: [firstLines[0].item],
          recorded: true,
          moved: true,
          audit_actor: serverActor,
        },
      ]);
      assert.deepEqual(
        (await orderLines(orderReference))
          .filter((line) => line.sku === teaDish.skuReference)
          .map((line) => [line.quantity, line.off]),
        [
          [3, true],
          [2, false],
        ],
      );
      await kitchenTakesRounds();
      assert.equal((await staffEntries()).length, 3);
      await assertBill(300n + 650n);
      // Again: nothing more comes off and no tea is added.
      await sync(server, lessOperation);
      assert.equal((await cancellations()).length, 1);
      assert.equal((await staffEntries()).length, 3);

      // ── Party of 4: the difference is added. Taking tea off gave its stock back to nobody.
      await party(2, 4);
      const more = await sync(server);
      await kitchenTakesRounds();
      assert.deepEqual([more.status, more.charged, more.expected], ["Charged", 4, 4]);
      await assertBill(600n + 650n);

      // ── Staff set a lower tea count (a guest declined): recorded with who, when and why, the
      // bill follows, and a stale count is refused.
      const lower = await tea(server, {
        action: "SetTeaCount",
        diningSessionReference: sessionReference,
        operationReference: fresh(),
        expectedVersion: 0,
        teaQuantity: 3,
        reason: "GuestDeclined",
      });
      await kitchenTakesRounds();
      assert.deepEqual(lower.override, { teaQuantity: 3, reason: "GuestDeclined", version: 1 });
      assert.deepEqual(
        [lower.status, lower.charged, lower.expected, lower.guests],
        ["Charged", 3, 3, 4],
      );
      assert.deepEqual(
        await rows(
          "SELECT version,tea_quantity,reason_code,actor_id::text AS actor,recorded_at IS NOT NULL AS recorded FROM rms_dining.dining_session_tea_override WHERE session_id=$1",
          [sessionReference],
        ),
        [
          {
            version: 1,
            tea_quantity: 3,
            reason_code: "GuestDeclined",
            actor: serverActor,
            recorded: true,
          },
        ],
      );
      assert.ok(
        (await cancellations()).some(
          (row) => row.reason_code === "CUSTOMER_REQUEST" && row.actor === serverActor,
        ),
        "a count staff set lower is recorded as at the guests' request",
      );
      await assertBill(450n + 650n);
      // A stale count says so (staff read it again), never "the system is busy".
      await assert.rejects(
        tea(server, {
          action: "SetTeaCount",
          diningSessionReference: sessionReference,
          operationReference: fresh(),
          expectedVersion: 0,
          teaQuantity: 1,
          reason: "Other",
        }),
        (error) => error?.code === "DINING_TEA_CHARGE_CHANGED",
      );
      // A higher count (one more than guests): the tea follows it, with its own record.
      const higher = await tea(server, {
        action: "SetTeaCount",
        diningSessionReference: sessionReference,
        operationReference: fresh(),
        expectedVersion: 1,
        teaQuantity: 5,
        reason: "Other",
      });
      await kitchenTakesRounds();
      assert.deepEqual(
        [higher.override?.version, higher.status, higher.charged, higher.expected, higher.guests],
        [2, "Charged", 5, 5, 4],
      );
      await assertBill(750n + 650n);

      // ── History is append-only, for the database owner and for the pilot API role.
      for (const statement of [
        "UPDATE rms_dining.dining_session_tea_override SET tea_quantity=9",
        "DELETE FROM rms_dining.dining_session_tea_override",
        "UPDATE rms_dining.dining_session_party_size SET party_size=9",
        "UPDATE rms_ordering.order_item_staff_cancellation SET reason_code='STORE_ERROR'",
        "DELETE FROM rms_ordering.order_item_staff_cancellation",
        "UPDATE rms_ordering.staff_dining_round_entry SET recorded_after_outage=true",
      ]) {
        await assert.rejects(admin.query(statement), /append-only/u, statement);
        await assert.rejects(
          store.asApi((tx) => tx.query(statement, [])),
          /permission denied|append-only/u,
          statement,
        );
      }

      // ── A party size recorded later: the tea follows the guests again. 5 on the bill, 1 guest:
      // the drop spans more than one tea line, each removal at the Order's current version.
      await party(3, 1);
      const fewer = await sync(server);
      assert.deepEqual(
        [fewer.override, fewer.status, fewer.charged, fewer.expected],
        [null, "Charged", 1, 1],
      );
      await assertBill(150n + 650n);
      // The kitchen consumes these rounds late, after the next one: it must still take them.
      await party(4, 3);
      const backToGuests = await sync(server);
      await kitchenTakesRounds();
      assert.deepEqual(
        [backToGuests.override, backToGuests.status, backToGuests.charged, backToGuests.expected],
        [null, "Charged", 3, 3],
      );
      const before = await assertBill(450n + 650n);
      // Seven tea rounds later (a line holding more than the drop comes off and the difference is
      // added back) the stock is as the soup left it, and Inventory recorded each tea as
      // not tracked (only the soup's validation holds a reservation).
      assert.deepEqual(await stockRows(), stockAfterSoup);
      assert.deepEqual(
        (
          await rows(
            "SELECT reservation_set_id IS NULL AS no_reservation,count(*)::int AS n,bool_and(record_json->'items'->0->>'disposition'='NotTracked') AS untracked FROM rms_inventory.submission_final_validation GROUP BY 1 ORDER BY 1",
          )
        ).map((row) => [row.no_reservation, row.n, row.untracked]),
        [
          [false, 1, false],
          [true, 7, true],
        ],
      );
      // Every tea round the table sent reached the Kitchen and none of them made work.
      await kitchenTakesRounds();
      assert.deepEqual(
        (
          await rows(
            "SELECT (SELECT count(*)::int FROM rms_kitchen.kitchen_ticket WHERE order_id=$1) AS tickets,(SELECT count(*)::int FROM rms_kitchen.kitchen_batch_preparation_decision WHERE order_id=$1 AND all_not_prepared) AS tea_rounds,(SELECT count(*)::int FROM rms_ordering.staff_dining_round_entry WHERE dining_session_id=$2) AS staff_rounds",
            [orderReference, sessionReference],
          )
        ).map((row) => [row.tickets, row.tea_rounds, row.staff_rounds]),
        [[0, 7, 8]],
      );

      // ── The table checks out and pays once, in Cash: what is charged is what the bill says.
      const { sessionVersion } = await bill();
      assert.equal(
        (
          await createMerchantDiningClosingCommand({
            // As the pilot composes it; read only when a Task must be opened (none here).
            exceptionTaskPolicy: { synthetic: "test-only exception task policy" },
            persistence: store.persistenceOf(server),
            authentication: server.authentication,
            providerAccountReference: id(0x1),
            environment: "Test",
            newReference: fresh,
            retentionPolicyCode: "AUDIT_DEFAULT",
            retentionPolicyVersion: 1,
          })({
            ...as(server),
            command: {
              action: "Begin",
              diningSessionReference: sessionReference,
              operationReference: fresh(),
              expectedSessionVersion: sessionVersion,
            },
          })
        ).phase,
        "Closing",
      );
      const settle = createMerchantDiningTableSettle({
        persistence: store.persistenceOf(server),
        authentication: server.authentication,
        environment: "Test",
        nextReference: fresh,
      });
      const cash = (overrides = {}) =>
        settle({
          ...as(server),
          command: {
            operationReference: fresh(),
            diningSessionReference: sessionReference,
            method: "Cash",
            tip: { kind: "None" },
            tenderedMinor: "100000",
            slipReference: null,
            recordedAfterOutage: false,
            takenAt: null,
            ...overrides,
          },
        });
      // WP-2423 M160: a table paid "after an outage" at a time before the Store started using
      // the system would be in no report or settlement (an outage is always after that): it is
      // refused and nothing is written.
      const [owner] = await rows(
        "SELECT brand_id::text AS brand,store_id::text AS store FROM rms_ordering.order_header WHERE order_id=$1",
        [orderReference],
      );
      const opening = await readStoreFirstConfigurationGoverningFrom(
        { query: (sql, values) => admin.query(sql, [...values]) },
        { brandReference: owner.brand, storeReference: owner.store },
      );
      assert.ok(opening !== null);
      const tableSettlements = () =>
        rows("SELECT count(*)::int AS n FROM rms_payment.dining_table_settlement");
      const settledBefore = await tableSettlements();
      await assert.rejects(
        cash({
          recordedAfterOutage: true,
          takenAt: new Date(Date.parse(opening) - 1).toISOString(),
        }),
        { code: "TABLE_CHECKOUT_TAKEN_BEFORE_RECORDS" },
      );
      assert.deepEqual(await tableSettlements(), settledBefore);
      const paid = await cash();
      assert.equal(paid.bill.settlement.roundsMinor, before.owed.totalMinor);
      assert.equal(paid.bill.owed.totalMinor, "0");
      // A paid table's tea no longer moves: a change is a refund or adjustment.
      const afterPaid = await sync(server);
      assert.deepEqual([afterPaid.status, afterPaid.charged], ["Paid", 3]);
      assert.equal((await staffEntries()).length, 8, "a paid table's party change sends no round");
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
}

async function paperPaidAfterLiveRounds() {
  await withIsolatedDatabase({ caseId: "wp2423_plpaper" }, async (context) => {
    const admin = new Client(context.clientConfig);
    await admin.connect();
    vi.stubEnv("NODE_ENV", "development");
    const api = await createPilotApiRole(admin, context, "wp2423_plp");
    let store = null;
    try {
      store = await prepareRealStaffRoundStore({ admin, context, api });
      const { reference: fresh, soup } = store;
      const rows = async (sql, values = []) => (await admin.query(sql, values)).rows;
      const server = await store.staff(id(0x710), [
        "ordering.order.create_staff",
        "dining.operate",
        "dining.session.close",
      ]);
      const as = (who) => ({ sessionCookie: who.sessionCookie, csrf: who.csrf });
      const seated = await store.seatTable(server);
      assert.equal(seated.status, "Issued");
      const sessionReference = String(seated.session.diningSessionReference);
      const { staffDiningRound } = await store.counterFor(server);
      const round = async (recordedAfterOutage) => {
        const placed = await staffDiningRound({
          ...as(server),
          command: {
            operationReference: fresh(),
            tableReference: store.tableReference,
            lines: [
              {
                sellableReference: soup.skuReference,
                quantity: 1,
                optionSelections: [],
                note: null,
              },
            ],
            tip: { kind: "None" },
            recordedAfterOutage,
          },
        });
        assert.deepEqual([placed.status, placed.payLater], ["Placed", true]);
        return placed.orderBatchReference;
      };
      // Two rounds ordered live in the system.
      const live = [await round(false), await round(false)];
      // TEST-only seed of time: the live rounds were sent two hours ago (the records are
      // append-only; the owner moves them back once, with triggers off, so the gaps below are
      // real minutes rather than a test's seconds).
      const seedTime = async (statement, values = []) => {
        await admin.query("SET session_replication_role = replica");
        try {
          await admin.query(statement, values);
        } finally {
          await admin.query("SET session_replication_role = origin");
        }
      };
      await seedTime(
        "UPDATE rms_ordering.order_pay_later_confirmation SET confirmed_at=confirmed_at-interval '2 hours' WHERE order_batch_id=ANY($1::uuid[])",
        [live],
      );
      const [{ at: lastLiveAt }] = await rows(
        "SELECT max(confirmed_at) AS at FROM rms_ordering.order_pay_later_confirmation WHERE order_batch_id=ANY($1::uuid[])",
        [live],
      );
      const lastLive = lastLiveAt.getTime();
      // The network dropped: the next round was taken on paper and is entered now.
      const paper = await round(true);
      const bill = () =>
        createMerchantDiningTableBillRead({
          persistence: store.persistenceOf(server),
          authentication: server.authentication,
        })({ ...as(server), query: { diningSessionReference: sessionReference } });
      const before = await bill();
      assert.deepEqual(
        before.rounds.map((entry) => [
          entry.orderBatchReference,
          entry.orderedBy,
          entry.liveOrderedAt === null ? null : Date.parse(entry.liveOrderedAt) <= lastLive,
        ]),
        [
          [live[0], null, true],
          [live[1], null, true],
          [paper, null, null],
        ],
      );
      const { sessionVersion } = before;
      assert.equal(
        (
          await createMerchantDiningClosingCommand({
            exceptionTaskPolicy: { synthetic: "test-only exception task policy" },
            persistence: store.persistenceOf(server),
            authentication: server.authentication,
            providerAccountReference: id(0x1),
            environment: "Test",
            newReference: fresh,
            retentionPolicyCode: "AUDIT_DEFAULT",
            retentionPolicyVersion: 1,
          })({
            ...as(server),
            command: {
              action: "Begin",
              diningSessionReference: sessionReference,
              operationReference: fresh(),
              expectedSessionVersion: sessionVersion,
            },
          })
        ).phase,
        "Closing",
      );
      // TEST-only seed of time, likewise: the Store started recording three hours ago.
      await seedTime(
        "UPDATE rms_store.store_configuration_publication_content SET recorded_at=recorded_at-interval '3 hours'",
      );
      await seedTime(
        "UPDATE rms_store.store_configuration_version SET effective_from=effective_from-interval '3 hours',created_at=created_at-interval '3 hours',updated_at=updated_at-interval '3 hours'",
      );
      const settle = createMerchantDiningTableSettle({
        persistence: store.persistenceOf(server),
        authentication: server.authentication,
        environment: "Test",
        nextReference: fresh,
      });
      const paidOnPaper = (takenAt) =>
        settle({
          ...as(server),
          command: {
            operationReference: fresh(),
            diningSessionReference: sessionReference,
            method: "Cash",
            tip: { kind: "None" },
            tenderedMinor: "100000",
            slipReference: null,
            recordedAfterOutage: true,
            takenAt: new Date(takenAt).toISOString(),
          },
        });
      const written = async () =>
        (
          await rows(
            "SELECT (SELECT count(*)::int FROM rms_payment.dining_table_settlement) AS settlements,(SELECT count(*)::int FROM rms_payment.dining_table_settlement_round) AS lines,(SELECT count(*)::int FROM rms_ordering.order_tax_rounding_adjustment) AS rounding,(SELECT count(*)::int FROM platform_audit.audit_record) AS audit",
          )
        )[0];
      const nothing = await written();
      // 31 minutes before the last live round: refused. The bill's tax rounding the command
      // records before a payment is in the same transaction and rolls back with the refusal.
      await assert.rejects(paidOnPaper(lastLive - minutes(31)), {
        code: "TABLE_CHECKOUT_TAKEN_BEFORE_ORDERED",
      });
      assert.deepEqual(await written(), nothing);
      // After the last live round, but before the paper round was entered (more than the
      // tolerance before it): the paper round's own record time is no bound. Recorded.
      const paidAt = lastLive + minutes(30);
      const paid = await paidOnPaper(paidAt);
      assert.equal(paid.status, "Recorded");
      assert.equal(paid.bill.settlement.recordedAfterOutage, true);
      assert.equal(paid.bill.owed.totalMinor, "0");
      assert.deepEqual(
        await rows(
          "SELECT recording_reason,taken_at FROM rms_payment.dining_table_settlement WHERE dining_session_id=$1",
          [sessionReference],
        ),
        [{ recording_reason: "RecordedAfterOutage", taken_at: new Date(paidAt) }],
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
}

async function journey(journeyEnding) {
  // DEC-KITCHEN-ONE-TAP: the comp journey up to the comp, with no Start fact on the dish.
  const compBeforeStartOnly = journeyEnding === "CompBeforeStart";
  const ending = compBeforeStartOnly ? "Comped" : journeyEnding;
  await withIsolatedDatabase(
    {
      caseId:
        ending === "Paid"
          ? "wp2423_paylater"
          : ending === "WrittenOff"
            ? "wp2423_plwo"
            : ending === "TaxRounding"
              ? "wp2423_pltaxr"
              : ending === "TaxRoundingCancelled"
                ? "wp2423_pltaxrc"
                : ending === "TaxRoundingSplitComped"
                  ? "wp2423_pltaxsc"
                  : ending === "Comped"
                    ? "wp2423_plcomp"
                    : ending === "CompedWhole"
                      ? "wp2423_plcwhole"
                      : ending === "CompCentsWhole"
                        ? "wp2423_plccw"
                        : ending === "CompCentsPartial"
                          ? "wp2423_plccp"
                          : ending === "CompCentsLine"
                            ? "wp2423_plccl"
                            : ending === "CompCentsLineRace"
                              ? "wp2423_plcclr"
                              : ending === "CompCentsUp"
                                ? "wp2423_plccu"
                                : ending === "MergedCompCent"
                                  ? "wp2423_plmergc"
                                  : ending === "MergedOwnRounding"
                                    ? "wp2423_plmergor"
                                    : ending === "MergedRemoved"
                                      ? "wp2423_plmergrm"
                                      : ending === "MemberPointsOnline"
                                        ? "wp2423_plmembon"
                                        : ending === "MemberPointsOtherPhone"
                                          ? "wp2423_plmembop"
                                          : ending === "MemberPointsStoreAccount"
                                            ? "wp2423_plmembac"
                                            : ending === "MemberPointsSplitOnline"
                                              ? "wp2423_plmembso"
                                              : ending === "MemberPointsRefunded"
                                                ? "wp2423_plmembrf"
                                                : ending === "MemberPointsPickup"
                                                  ? "wp2423_plmembpk"
                                                  : ending === "MemberPoints"
                                                    ? "wp2423_plmember"
                                                    : ending === "MemberPointsSplit"
                                                      ? "wp2423_plmembsp"
                                                      : ending === "MemberPointsWrittenOff"
                                                        ? "wp2423_plmembwo"
                                                        : ending === "PaidSplit"
                                                          ? "wp2423_plsplit"
                                                          : ending === "SplitWrittenOff"
                                                            ? "wp2423_plsplwo"
                                                            : ending === "SplitPhoneWrittenOff"
                                                              ? "wp2423_plsplpwo"
                                                              : ending === "ByGuestsPhoneWrittenOff"
                                                                ? "wp2423_plbgpwo"
                                                                : ending === "Held"
                                                                  ? "wp2423_plheld"
                                                                  : ending === "HeldAtCheckout"
                                                                    ? "wp2423_plheldco"
                                                                    : ending === "TipsOff"
                                                                      ? "wp2423_pltips"
                                                                      : ending === "Moved"
                                                                        ? "wp2423_plmove"
                                                                        : ending === "Merged"
                                                                          ? "wp2423_plmerge"
                                                                          : ending ===
                                                                              "MemberPointsSplitOnePhone"
                                                                            ? "wp2423_plmembs1"
                                                                            : "wp2423_plon",
    },
    async (context) => {
      const admin = new Client(context.clientConfig);
      await admin.connect();
      const api = "wp2423_plr_" + context.runId,
        worker = "wp2423_plr_w_" + context.runId;
      assert.match(api, /^wp2423_plr_[a-f0-9]+$/u);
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
        // v15 b16 (DEC-COMP-BILL-CENT): one $12.50 dish a round, 13 % HST — each round's tax is
        // $1.63, the whole bill's $3.25 (v15 L15 MDF 2, $28.25). A comp no longer moves the bill's
        // tax rounding, so the journeys about a rounding being recorded, paid and placed (merged
        // bills) give their rounds prices whose whole-bill tax differs from the rounds' own: a
        // $3.80 dish a round is charged $0.49 each, the bill $0.99 (+$0.01).
        const centsPrice =
          ending === "TaxRounding" || ending === "TaxRoundingCancelled" || ending === "CompCentsUp"
            ? { quantity: 1, unitPriceMinor: 380n }
            : ending.startsWith("CompCents") || ending.startsWith("Merged")
              ? { quantity: 1, unitPriceMinor: 1250n }
              : {};
        const R1 = journeyRound({
          at: time(-minutes(40)),
          prefix: "01a00011",
          ...centsPrice,
          // Batch 60: two bowls on one line.
          ...(ending === "CompCentsLine" ? { quantity: 2 } : {}),
          // Batch 61: three on one line (the v15 b60 race, order 54).
          ...(ending === "CompCentsLineRace" ? { quantity: 3 } : {}),
        });
        const tableGuest = id(0x602);
        const R2 = journeyRound({
          at: time(-minutes(5)),
          prefix: "01a00012",
          submitter: tableGuest,
          ...centsPrice,
        });
        const scope = R1.f.scope;
        const tenant = scope.brandReference.slice(0, 24) + "000000000900";
        const ownerScope = { tenantReference: tenant, ...scope };
        const orderReference = R1.f.request.record.order.orderReference;
        const guestSession = R1.f.request.record.guestSessionReference;

        /** One restricted-role transaction on its own connection (the pilot API's grants). */
        const transactions = ({ guc = false } = {}) => ({
          async run(work) {
            const client = new Client(context.clientConfig);
            await client.connect();
            try {
              await client.query("BEGIN");
              await client.query("SET LOCAL ROLE " + api);
              await client.query("SET LOCAL lock_timeout='10s'");
              await client.query("SET LOCAL statement_timeout='20s'");
              if (guc)
                await client.query(
                  "SELECT set_config('bop.tenant_id',$1,true),set_config('bop.brand_id',$2,true),set_config('bop.store_id',$3,true)",
                  [tenant, scope.brandReference, scope.storeReference],
                );
              // As the pilot's transaction runner (v15 2026-10-14): one query at a time; a second query
              // while one is in flight (Promise.all over one transaction) is refused.
              let inFlight = false;
              const result = await work({
                query: async (sql, values) => {
                  if (inFlight) throw new Error("TENANT_DATABASE_TRANSACTION_CONCURRENT_QUERY");
                  inFlight = true;
                  try {
                    return await client.query(sql, values);
                  } finally {
                    inFlight = false;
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
        const rows = async (sql, values = []) => (await admin.query(sql, values)).rows;

        // ── The Store opens tables "pay later" (its Owner's setting); the table is opened after.
        await admin.query(
          "INSERT INTO rms_dining.store_dining_payment_timing (tenant_id,brand_id,store_id,version,payment_timing,operation_id,intent_hash,actor_id,changed_at) VALUES ($1,$2,$3,1,'PayLater',$4,$5,$6,$7)",
          [
            tenant,
            scope.brandReference,
            scope.storeReference,
            id(0x50),
            "a".repeat(64),
            id(0x51),
            time(-minutes(60)),
          ],
        );
        const dining = await seedJourneyDining({
          client: admin,
          scope: ownerScope,
          round: R1,
          startedAt: time(-minutes(50)),
          guestParticipant: id(0x601),
          // The table closes in the write-off ending: seated as the real open moved it on.
          tableVersion: 2,
        });
        const sessionReference = dining.session.diningSessionReference;
        assert.deepEqual(
          await rows(
            "SELECT payment_timing FROM rms_dining.dining_session_payment_timing WHERE session_id=$1",
            [sessionReference],
          ),
          [{ payment_timing: "PayLater" }],
        );
        const hostPhone = await seedAdditionalDiningGuest({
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
        const tablePhone = await seedAdditionalDiningGuest({
          client: admin,
          runner: ownerRunner,
          f: R1.f,
          dining: { ...dining, participant: dining.guest },
          at: time(-minutes(44)),
          second: { idPrefix: "01909993-0000-7000-8000-", sessionReference: tableGuest },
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
        // The Store's published dine-in workflow (its Accept is what the System goes through).
        const inventoryWorkflow = await seedSubmissionInventoryWorkflow({
          runner: ownerRunner,
          scope: ownerScope,
          actorReference: guestSession,
          at: time(-minutes(48)),
          orderType: "DineIn",
        });

        // ── Round 1: the guest's first round, submitted (owner-seeded history), not paid.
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
          prefix: "01a10011",
        });

        // Each round is sent when it is submitted (round 1 at its own time in the fixture's past).
        let clock = time(-minutes(38));
        const payLater = createDiningPayLaterRound({
          scope: ownerScope,
          // The fixture's Orders are priced with Quote v1 (the pilot prices with v2).
          quoteVersion: 1,
          workflow: {
            purposeCode: inventoryWorkflow.payment.purposeCode,
            applicabilityCode: "DineIn",
            workflowVersionReference: inventoryWorkflow.payment.workflowVersionReference,
          },
          now: () => clock,
          generateReference: fresh,
        });
        const send = (submissionReference, actorReference, operationReference = fresh()) =>
          transactions().run((tx) =>
            payLater.confirm(tx, {
              submissionReference,
              actorReference,
              operationReference,
              correlationReference: operationReference,
              authorize: async () => true,
            }),
          );
        assert.equal(
          await transactions().run((tx) => payLater.isPayLater(tx, sessionReference)),
          true,
        );

        // WP-2423 item 8 ⑤: the Store turns on "a new phone's first round waits for staff".
        const holdStore = createPostgresOrderRoundStaffHoldStore({
          ...scope,
          authorize: async () => true,
        });
        const staffMember = id(0x701);
        if (ending === "Held") {
          const setting = await transactions().run((tx) =>
            changeDiningRoundHoldSetting(tx, ownerScope, {
              operationReference: fresh(),
              expectedVersion: 0,
              firstRoundNeedsStaff: true,
              actorReference: staffMember,
              observedAt: clock,
            }),
          );
          assert.deepEqual([setting.version, setting.firstRoundNeedsStaff], [1, true]);
        }
        const holdIfNeeded = (submissionReference, guest) =>
          transactions().run((tx) =>
            payLater.holdIfNeeded(tx, {
              submissionReference,
              guestSessionReference: guest,
              authorize: async () => true,
            }),
          );
        /** A guest's round as sent from their phone: held, then sent by staff (Held ending). */
        const guestSends = async (submissionReference, guest) => {
          if (ending !== "Held") {
            assert.equal(await holdIfNeeded(submissionReference, guest), null);
            return send(submissionReference, guest);
          }
          const held = await holdIfNeeded(submissionReference, guest);
          assert.equal(held.status, "Waiting");
          assert.equal(held.reason, "FirstOrder");
          // Asking again finds the same hold; nothing more is written.
          assert.deepEqual(await holdIfNeeded(submissionReference, guest), held);
          assert.equal(
            (
              await rows(
                "SELECT count(*)::int AS n FROM rms_ordering.order_round_staff_hold WHERE order_batch_id=$1",
                [held.orderBatchReference],
              )
            )[0].n,
            1,
          );
          // Not in the kitchen while it waits: the database refuses its confirmation...
          await assert.rejects(send(submissionReference, guest));
          // ...and a release recorded without its outcome fails when the transaction commits.
          await assert.rejects(
            transactions().run((tx) =>
              holdStore.release({
                transaction: tx,
                operationReference: fresh(),
                orderReference: held.orderReference,
                orderBatchReference: held.orderBatchReference,
                outcome: "Cancelled",
                actorReference: staffMember,
                observedAt: clock,
              }),
            ),
          );
          assert.deepEqual(
            await rows(
              "SELECT 1 FROM rms_ordering.order_pay_later_confirmation WHERE order_batch_id=$1",
              [held.orderBatchReference],
            ),
            [],
          );
          // Staff send it: their release and the round's confirmation, together.
          const operation = fresh();
          const sent = await transactions().run(async (tx) => {
            await holdStore.release({
              transaction: tx,
              operationReference: operation,
              orderReference: held.orderReference,
              orderBatchReference: held.orderBatchReference,
              outcome: "Confirmed",
              actorReference: staffMember,
              observedAt: clock,
            });
            return payLater.confirm(tx, {
              submissionReference,
              actorReference: staffMember,
              operationReference: operation,
              correlationReference: operation,
              authorize: async () => true,
            });
          });
          assert.equal(sent.status, "Confirmed");
          assert.deepEqual(await holdIfNeeded(submissionReference, guest), {
            status: "Confirmed",
          });
          assert.deepEqual(
            await rows(
              "SELECT outcome,actor_id FROM rms_ordering.order_round_staff_hold_release WHERE order_batch_id=$1",
              [held.orderBatchReference],
            ),
            [{ outcome: "Confirmed", actor_id: staffMember }],
          );
          return sent;
        };

        // The round is sent: the System's acceptance, its revision, the confirmation and the event.
        const sent1 = await guestSends(r1.submissionReference, guestSession);
        assert.equal(sent1.status, "Confirmed");
        const c1 = sent1.confirmation;
        assert.equal(String(c1.orderBatchReference), R1.batch.orderBatchReference);
        assert.equal(String(c1.diningSessionReference), sessionReference);
        assert.equal(c1.acceptedOrderVersion, 2);
        assert.deepEqual(
          await rows(
            "SELECT actor_type,reason_code,accepted_order_version FROM rms_ordering.order_acceptance_record WHERE acceptance_id=$1",
            [c1.acceptanceReference],
          ),
          [
            {
              actor_type: "System",
              reason_code: "PAY_LATER_SENT_TO_KITCHEN",
              accepted_order_version: 2,
            },
          ],
        );
        assert.deepEqual(
          (
            await rows(
              "SELECT max(version)::int AS version FROM rms_ordering.order_revision WHERE order_id=$1",
              [orderReference],
            )
          )[0],
          { version: 2 },
        );
        // Nothing was paid: no payment disposition, and the round still owes its items.
        assert.deepEqual(
          await rows(
            "SELECT 1 FROM rms_ordering.order_payment_disposition_record WHERE order_id=$1",
            [orderReference],
          ),
          [],
        );
        const event1 = await transactions({ guc: true }).run((tx) =>
          loadOutboxEnvelope(tx, c1.orderConfirmedEventReference),
        );
        assert.equal(event1.eventType, "OrderConfirmed");
        assert.equal(event1.causationId, c1.acceptanceReference);
        assert.equal(event1.aggregateVersion, 2n);
        assert.deepEqual(event1.actor, { type: "System" });
        assert.equal(event1.payload.orderBatchReference, R1.batch.orderBatchReference);
        assert.deepEqual(
          (
            await rows(
              "SELECT action_code,actor_type,retention_policy_code FROM platform_audit.audit_record WHERE target_id=$1 AND action_code IN ('ORDER_ACCEPTED','ORDER_PAY_LATER_SENT_TO_KITCHEN') ORDER BY action_code",
              [orderReference],
            )
          ).map((row) => [row.action_code, row.actor_type, row.retention_policy_code]),
          [
            ["ORDER_ACCEPTED", "System", "FINANCIAL_COMPLIANCE"],
            ["ORDER_PAY_LATER_SENT_TO_KITCHEN", "System", "FINANCIAL_COMPLIANCE"],
          ],
        );
        // Sent again (a retry, or another guest's tap): the same round, never a second acceptance.
        const again = await send(r1.submissionReference, guestSession);
        assert.equal(again.status, "AlreadyConfirmed");
        assert.equal(again.confirmation.confirmationReference, c1.confirmationReference);
        assert.equal(
          (
            await rows(
              "SELECT count(*)::int AS n FROM rms_ordering.order_acceptance_record WHERE order_id=$1",
              [orderReference],
            )
          )[0].n,
          1,
        );
        // What the round adds to the table's bill (tax included), from its own items.
        assert.equal(
          await transactions().run((tx) =>
            payLater.roundTotalMinor(tx, {
              orderReference,
              orderBatchReference: R1.batch.orderBatchReference,
              authorize: async () => true,
            }),
          ),
          items1.reduce((sum, item) => sum + item.pricing.total.amountMinor, 0n),
        );

        // ── The kitchen takes the round from its OrderConfirmed event (the source it resolves to).
        const kitchenSource = (confirmation, event) =>
          transactions().run((tx) =>
            createPostgresOrderKitchenSourceStore({
              ...scope,
              quoteVersion: 1,
              sha256,
              authorize: async () => true,
            }).resolve({
              transaction: tx,
              query: {
                brandReference: scope.brandReference,
                storeReference: scope.storeReference,
                orderReference,
                orderBatchReference: String(confirmation.orderBatchReference),
                confirmationReference: String(confirmation.confirmationReference),
                sourceEventReference: event.eventId,
                sourceAggregateVersion: event.aggregateVersion,
                sourceSnapshotDigest: String(confirmation.sourceSnapshotDigest),
                observedAt: now(),
              },
            }),
          );
        const source1 = await kitchenSource(c1, event1);
        assert.ok(source1, "the kitchen resolves the first pay-later round");
        assert.equal(String(source1.orderBatchReference), R1.batch.orderBatchReference);

        // ── S2: the table checks out and pays once (DEC-DINE-IN-PAY-LATER rules 3, 6).
        const provider = id(0x1);
        const staffPermissions = [
          "ordering.order.create_staff",
          "dining.operate",
          "dining.session.close",
          "order.close",
          "ordering.order.cancel",
          "dining.item.serve",
        ];
        const server = await seedMerchantAcceptanceSession({
          admin,
          runner: transactions(),
          scope: ownerScope,
          actor: id(0x700),
          at: now(),
          extraPermissions: staffPermissions,
        });
        const manager = await seedMerchantAcceptanceSession({
          admin,
          runner: transactions(),
          scope: ownerScope,
          actor: id(0x701),
          at: now(),
          extraPermissions: [
            ...staffPermissions,
            "payment.refund.approve",
            "ordering.order.comp",
            "ordering.order.write_off",
          ],
          referencePrefix: "01909966",
          sessionReferencePrefix: "01909965",
        });
        const as = (who) => ({ sessionCookie: who.sessionCookie, csrf: who.csrf });
        const persistenceOf = (who) => ({ ...who.persistence, now });
        const bill = (who = server) =>
          createMerchantDiningTableBillRead({
            persistence: persistenceOf(who),
            authentication: who.authentication,
          })({ ...as(who), query: { diningSessionReference: sessionReference } });
        // v15 2026-11-02: what the guest's table page reads of a table paying at the end, under the
        // pilot API's grants, is what staff read, whatever came off the bill. (The journey builds no
        // order-status projection, so the page's whole read is covered in the browser suite.)
        const pageFacts = async () => {
          const facts = await transactions({ guc: true }).run((tx) =>
            readCustomerTableBillFacts(tx, ownerScope, {
              diningSessionReference: sessionReference,
              observedAt: now(),
              authorize: async () => true,
            }),
          );
          const owed = await bill();
          assert.equal(facts.owedMinor.toString(), owed.owed.totalMinor);
          assert.equal(facts.taxRoundingMinor.toString(), owed.taxRoundingMinor);
          // b22: each round's share of the bill's tax rounding, as the bill holds it (so a round
          // the guest's page can't print as lines still totals what the bill charges for it).
          assert.deepEqual(
            [...facts.roundTaxRounding].map(([batch, share]) => [batch, share.toString()]),
            owed.rounds.map((round) => [round.orderBatchReference, round.taxRoundingMinor]),
          );
          // b13 (DEC-TAX-WHOLE-RECEIPT): the guest's Table total and round cards are the bill as
          // staff checkout prints it — after comps, one tax worked out on the whole bill — never
          // the items' own tax with a rounding line beside it.
          const sum = (pick) =>
            owed.rounds.reduce((total, round) => total + BigInt(pick(round)), 0n);
          assert.deepEqual(
            [facts.bill.subtotalMinor, facts.bill.taxMinor, facts.bill.totalMinor],
            [
              sum((round) => round.subtotalMinor),
              sum((round) => round.taxMinor),
              sum((round) => round.totalMinor),
            ],
          );
          assert.equal(
            facts.bill.itemsMinor - facts.bill.takenOffMinor - facts.bill.pointsMinor,
            facts.bill.subtotalMinor,
          );
          for (const round of owed.rounds)
            assert.equal(
              facts.rounds.get(round.orderBatchReference)?.totalMinor.toString(),
              round.totalMinor,
            );
          assert.equal(facts.splitStale === true, owed.split?.stale === true);
          return facts;
        };
        const settleWith = (who, command) =>
          createMerchantDiningTableSettle({
            persistence: persistenceOf(who),
            authentication: who.authentication,
            environment: "Test",
            nextReference: fresh,
          })({
            ...as(who),
            command: {
              operationReference: fresh(),
              diningSessionReference: sessionReference,
              method: "Cash",
              tip: ending === "TipsOff" ? { kind: "None" } : { kind: "Percent", percent: 15 },
              tenderedMinor: "100000",
              slipReference: null,
              recordedAfterOutage: false,
              takenAt: null,
              ...command,
            },
          });
        const departure = (who, expectedOrderVersion) =>
          createMerchantDiningUnpaidDeparture({
            persistence: persistenceOf(who),
            authentication: who.authentication,
            resolveConfiguration: createDiningOrderCloseConfiguration({
              ...ownerScope,
              providerAccountReference: provider,
              environment: "Test",
            }),
            newReference: fresh,
            audit: { retentionPolicyCode: "ORDER_AUDIT", retentionPolicyVersion: 1 },
          })({
            ...as(who),
            command: {
              orderReference,
              operationReference: fresh(),
              expectedOrderVersion,
              expectedClosureVersion: 0,
            },
          });

        // The table's checkout (Dining's closing command, as the merchant API composes it).
        const closing = (who, action, reference = sessionReference) =>
          rows("SELECT version FROM rms_dining.dining_session WHERE session_id=$1", [
            sessionReference,
          ]).then(([row]) =>
            createMerchantDiningClosingCommand({
              // As the pilot composes it: with the Store's exception Task policy, so closing uses
              // the general evidence (unresolved money needs a manager Task). Its content is read
              // only when a Task must be opened, which none of these tables needs (test-only).
              exceptionTaskPolicy: { synthetic: "test-only exception task policy" },
              persistence: persistenceOf(who),
              authentication: who.authentication,
              providerAccountReference: provider,
              environment: "Test",
              newReference: fresh,
              retentionPolicyCode: "AUDIT_DEFAULT",
              retentionPolicyVersion: 1,
            })({
              ...as(who),
              command: {
                action,
                diningSessionReference: reference,
                operationReference: fresh(),
                expectedSessionVersion: Number(row.version),
              },
            }),
          );
        // ── Checkout started, then cancelled: the guests want more (DEC rule 3). Back to Active,
        // recorded with who did it; then the table orders round 2 and checkout starts again.
        if (ending === "Paid") {
          // Batch 45 (v15 b44 live 2026-11-22 01:33:25 UTC): a close for a table this Store has no
          // record of (a stale panel after a store switch) is "not found" (404), and two staff
          // devices pressing Start checkout at the same moment leave the slower one "the table
          // changed" (409, it reads again): neither is "unavailable, try again" (503, level 50).
          // The closing fence read the session, then waited for the table's lock; the session the
          // other press had just changed read as an outage. A barrier holds the table's lock until
          // both presses wait on it, each having read the session at the same version.
          await assert.rejects(closing(server, "Begin", fresh()), {
            name: "DiningClosingError",
            code: "DINING_CLOSING_SESSION_NOT_FOUND",
          });
          const [held] = await rows(
            "SELECT tenant_id::text AS tenant,brand_id::text AS brand,store_id::text AS store,session_snapshot->>'tableReference' AS table_ref FROM rms_dining.dining_session WHERE session_id=$1",
            [sessionReference],
          );
          const tableKey = `DiningTable:${held.tenant}:${held.brand}:${held.store}:${held.table_ref}`;
          const waitingOnTable = async () =>
            (
              await admin.query(
                "SELECT count(*)::int n FROM pg_locks WHERE locktype='advisory' AND NOT granted AND ((classid::bigint<<32)|objid::bigint)=hashtextextended($1,0)",
                [tableKey],
              )
            ).rows[0].n;
          const holder = new Client(context.clientConfig);
          await holder.connect();
          let presses;
          try {
            await holder.query("BEGIN");
            await holder.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [tableKey]);
            const press = () =>
              closing(server, "Begin").then(
                (result) => result,
                (error) => error,
              );
            const first = press(),
              second = press();
            let queued = 0;
            for (let tries = 0; tries < 200 && queued < 2; tries += 1) {
              queued = await waitingOnTable();
              if (queued < 2) await new Promise((resolve) => setTimeout(resolve, 25));
            }
            assert.equal(queued, 2, "both presses wait on the table's lock");
            await holder.query("COMMIT");
            presses = await Promise.all([first, second]);
          } finally {
            await holder.end();
          }
          const won = presses.filter((result) => !(result instanceof Error));
          const lost = presses.filter((result) => result instanceof Error);
          assert.equal(won.length, 1, String(lost.map((error) => error.code ?? error)));
          assert.equal(won[0].phase, "Closing");
          assert.equal(lost.length, 1);
          assert.equal(lost[0].name, "DiningClosingError");
          assert.equal(lost[0].code, "DINING_CLOSING_VERSION_CONFLICT");
          assert.deepEqual(
            await rows(
              "SELECT count(*)::int AS n FROM rms_dining.dining_closing_operation WHERE session_id=$1 AND action='Begin'",
              [sessionReference],
            ),
            [{ n: 1 }],
          );
        } else assert.equal((await closing(server, "Begin")).phase, "Closing");
        const reopened = await closing(server, "Cancel");
        assert.equal(reopened.phase, "Active");
        assert.deepEqual(
          await rows(
            "SELECT actor_reference::text AS actor,reason_code FROM platform_audit.audit_record WHERE action_code='DINING_SESSION_CLOSING_CANCEL' AND target_id=$1",
            [sessionReference],
          ),
          // v15 b11: staff bringing the table back to ordering, never "the guests finished".
          [{ actor: id(0x700), reason_code: "CHECKOUT_CANCELLED" }],
        );
        assert.equal(
          (
            await rows(
              "SELECT session_snapshot->>'phase' AS phase FROM rms_dining.dining_session WHERE session_id=$1",
              [sessionReference],
            )
          )[0].phase,
          "Active",
        );

        // ── Round 2: the table guest's later round through the actual Ordering writer.
        await seedSubmissionCart(admin, R2.f);
        const liveSession = parseDiningSession(
          (
            await rows(
              "SELECT session_snapshot FROM rms_dining.dining_session WHERE session_id=$1",
              [sessionReference],
            )
          )[0].session_snapshot,
        );
        const link2 = await dining.prepare(R2, {
          currentSession: liveSession,
          paymentOperationReference: id(0x2010),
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
          diningSessionReference: sessionReference,
          guestSessionReference: tableGuest,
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
          prefix: "01a10012",
        });
        const submitted = await transactions().run((tx) =>
          createCustomerAdditionalDiningSubmissionStore({
            ...scope,
            authorize: async (_tx, candidate) =>
              [guestSession, tableGuest].includes(candidate.guestSessionReference),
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
            eventReference: fresh,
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
                        request.actorReference === tableGuest
                          ? guestSession
                          : request.actorReference,
                    }),
                },
              },
              authorize: async (_tx, input) =>
                [guestSession, tableGuest].includes(input.actorReference),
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

        clock = now();
        if (ending === "HeldAtCheckout") {
          await heldAtCheckoutEnding();
          return;
        }
        const sent2 = await guestSends(R2.batch.submissionReference, tableGuest);
        assert.equal(sent2.status, "Confirmed");
        const c2 = sent2.confirmation;
        assert.equal(String(c2.orderBatchReference), R2.batch.orderBatchReference);
        const event2 = await transactions({ guc: true }).run((tx) =>
          loadOutboxEnvelope(tx, c2.orderConfirmedEventReference),
        );
        assert.equal(event2.causationId, c2.acceptanceReference);
        const source2 = await kitchenSource(c2, event2);
        assert.ok(source2, "the kitchen resolves the later pay-later round");
        assert.equal(String(source2.orderBatchReference), R2.batch.orderBatchReference);

        // ── S3 (rule 2): a dish comes off the unpaid bill before the table pays — who and why, as
        // an append-only cancellation on the 'PayLater' basis; the table is never charged for it.
        // b40: the written-off table's dish came off because it sold out; staff read that reason.
        const removalReason = ending === "WrittenOff" ? "SOLD_OUT" : "CUSTOMER_REQUEST";
        const removal = (who, command) =>
          createMerchantDiningUnpaidItemRemoval({
            persistence: persistenceOf(who),
            authentication: who.authentication,
            nextReference: fresh,
            installContext: async (tx, selected) => {
              await tx.query(
                "SELECT set_config('bop.tenant_id',$1,true),set_config('bop.brand_id',$2,true),set_config('bop.store_id',$3,true)",
                [selected.tenantReference, selected.brandReference, selected.storeReference],
              );
            },
          })({
            ...as(who),
            command: {
              orderReference,
              orderBatchReference: R2.batch.orderBatchReference,
              orderItemReferences: [String(items2[0].orderItemReference)],
              reasonCode: removalReason,
              ...command,
            },
          });
        // v15 b20: what taking those dishes off would take off the bill, for the button.
        const removalPreview = (who, command) =>
          createMerchantDiningUnpaidItemRemovalPreview({
            persistence: persistenceOf(who),
            authentication: who.authentication,
            nextReference: fresh,
            installContext: async (tx, selected) => {
              await tx.query(
                "SELECT set_config('bop.tenant_id',$1,true),set_config('bop.brand_id',$2,true),set_config('bop.store_id',$3,true)",
                [selected.tenantReference, selected.brandReference, selected.storeReference],
              );
            },
          })({
            ...as(who),
            command: {
              orderReference,
              orderBatchReference: R2.batch.orderBatchReference,
              orderItemReferences: [String(items2[0].orderItemReference)],
              ...command,
            },
          });
        const versionNow = async () =>
          Number(
            (
              await rows(
                "SELECT max(version)::int AS version FROM rms_ordering.order_revision WHERE order_id=$1",
                [orderReference],
              )
            )[0].version,
          );
        // Batch 70: the Order's detail as a given member of staff reads it.
        const orderDetailAs = (who) =>
          createPersistentMerchantOrderQueue({
            persistence: persistenceOf(who),
            quoteVersion: 1,
            acceptanceConfigured: true,
          })({ sessionCookie: who.sessionCookie, afterOrderReference: null, orderReference });
        // The Order's detail on the Orders page, as staff read it.
        const orderDetail = () =>
          createPersistentMerchantOrderQueue({
            persistence: persistenceOf(server),
            quoteVersion: 1,
            acceptanceConfigured: true,
          })({ sessionCookie: server.sessionCookie, afterOrderReference: null, orderReference });
        /** v15 b19: the Order's bill before round 2 came off it (null: it stays on the bill). */
        let billBeforeRemovalMinor = null;
        if (ending.startsWith("Merged")) {
          // ── WP-2423 item 8 ⑨ (DEC-DINING-TABLE-MERGE): the party at another table (T-M, its own
          // Order and round) merges into this table. TEST-only identities.
          const M = journeyRound({
            at: time(-minutes(30)),
            prefix: "01a00021",
            party: { prefix: "01a0002f" },
            ...centsPrice,
          });
          const mRecord = M.f.request.record;
          const mOrder = mRecord.order.orderReference;
          const mGuest = mRecord.guestSessionReference;
          assert.notEqual(mOrder, orderReference);
          const mDining = await seedJourneyDining({
            client: admin,
            scope: ownerScope,
            round: M,
            startedAt: time(-minutes(35)),
            guestParticipant: id(0x611),
            tableVersion: 2,
            table: { suffix: "a101", label: "T-M", auditBase: 0xb100 },
          });
          const mSession = mDining.session.diningSessionReference;
          const mHost = await seedAdditionalDiningGuest({
            client: admin,
            runner: ownerRunner,
            f: M.f,
            dining: {
              ...mDining,
              participant: mDining.host,
              link: { paymentOperationReference: id(0x1100) },
            },
            at: time(-minutes(34)),
            idPrefix: "01909994-0000-7000-8000-",
          });
          const mItems = M.items();
          await seedAcceptanceOrderHistory(admin, {
            ...mRecord,
            items: mItems,
            orderNumberAllocation: createOrderNumberAllocation({
              orderReference: mOrder,
              allocatedAt: mRecord.createdAt,
              sequence: 7n,
              businessDateResolution: M.f.request.businessDateResolution,
            }),
          });
          await seedJourneyQuote({
            runner: ownerRunner,
            scope: ownerScope,
            snapshot: { items: mItems, batch: M.batch },
            prefix: "01a10021",
          });
          const mSent = await send(mRecord.submissionReference, mGuest);
          assert.equal(mSent.status, "Confirmed");
          const mEvent = await transactions({ guc: true }).run((tx) =>
            loadOutboxEnvelope(tx, mSent.confirmation.orderConfirmedEventReference),
          );
          /** b40: T-M's own bill before the merge (its rounds, its own tax rounding). */
          let mBillBefore = null;
          let M2 = null;
          if (ending === "MergedOwnRounding") {
            // ── T-M's phone sends a second $12.50 round, through the actual Ordering writer.
            // After T-M's first round was sent (its Order's revision is from just now).
            M2 = journeyRound({
              at: now(),
              prefix: "01a00022",
              party: { prefix: "01a0002f" },
              laterRound: true,
              ...centsPrice,
            });
            assert.equal(M2.f.request.record.order.orderReference, mOrder);
            await seedSubmissionCart(admin, M2.f);
            const mLive = parseDiningSession(
              (
                await rows(
                  "SELECT session_snapshot FROM rms_dining.dining_session WHERE session_id=$1",
                  [mSession],
                )
              )[0].session_snapshot,
            );
            const mLink2 = await mDining.prepare(M2, {
              currentSession: mLive,
              paymentOperationReference: id(0x2210),
              participant: mDining.host,
            });
            const mEvidence2 = M2.evidence(mLink2),
              mItems2 = M2.items(mEvidence2);
            await seedJourneyCheckout(admin, {
              round: M2,
              evidence: mEvidence2,
              link: mLink2,
              references: {
                createOperation: id(0x2201),
                checkoutSession: id(0x2202),
                details: id(0x2203),
                detailsOperation: id(0x2204),
              },
            });
            const mSnapshot2 = parseAdditionalDiningBatchSnapshot({
              orderReference: mOrder,
              brandReference: scope.brandReference,
              storeReference: scope.storeReference,
              diningSessionReference: mSession,
              guestSessionReference: mGuest,
              originalOrderCreatedAt: mRecord.createdAt,
              expectedOrderVersion: 2,
              batchSequence: 2,
              snapshotVersion: 1,
              batch: M2.batch,
              items: mItems2,
            });
            await seedJourneyQuote({
              runner: ownerRunner,
              scope: ownerScope,
              snapshot: mSnapshot2,
              prefix: "01a10022",
            });
            const mSubmitted = await transactions().run((tx) =>
              createCustomerAdditionalDiningSubmissionStore({
                ...scope,
                authorize: async (_tx, candidate) => candidate.guestSessionReference === mGuest,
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
                eventReference: fresh,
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
                            request.actorReference === mGuest
                              ? guestSession
                              : request.actorReference,
                        }),
                    },
                  },
                  authorize: async (_tx, input) =>
                    [guestSession, mGuest].includes(input.actorReference),
                  resolveExpiryCutoff: stock.resolveExpiryCutoff,
                  generateReference: fresh,
                  audit: {
                    reasonCode: "SYNTHETIC_SUBMISSION",
                    sourceChannel: "CUSTOMER_PWA",
                    retentionPolicyCode: "SYNTHETIC_AUDIT",
                    retentionPolicyVersion: 1,
                  },
                },
                diningSealAudit: async (record) => mDining.audit(record),
              }).append({
                transaction: {
                  query: (sql, values) =>
                    sql === "SELECT clock_timestamp() AS observed_at"
                      ? Promise.resolve({
                          rows: [
                            { observed_at: new Date(Date.parse(M2.batch.submittedAt) + 1000) },
                          ],
                          rowCount: 1,
                        })
                      : tx.query(sql, values),
                },
                snapshot: mSnapshot2,
                capacityLink: mLink2,
                checkoutValidationEvidence: mEvidence2,
              }),
            );
            assert.equal(mSubmitted.status, "Created");
            // Sent once the round is recorded (the writer's clock was a second after it).
            clock = new Date(Date.parse(M2.batch.submittedAt) + 2000).toISOString();
            assert.equal(
              (await guestSends(M2.batch.submissionReference, mGuest)).status,
              "Confirmed",
            );
            // What T-M's own table showed before the merge: two rounds charged $1.63 tax each,
            // its own bill's tax $3.25 (−$0.01 on its rounds), $28.25 in all.
            mBillBefore = await createMerchantDiningTableBillRead({
              persistence: persistenceOf(server),
              authentication: server.authentication,
            })({ ...as(server), query: { diningSessionReference: mSession } });
            assert.equal(mBillBefore.rounds.length, 2);
            assert.equal(mBillBefore.taxRoundingMinor, "-1");
            assert.equal(mBillBefore.owed.totalMinor, "2825");
          }
          const tableVersion = async (table) =>
            Number(
              (
                await rows("SELECT version FROM rms_dining.dining_table WHERE table_id=$1", [table])
              )[0].version,
            );
          const fromTable = mDining.table.tableReference,
            toTable = dining.table.tableReference;
          const merge = (who, operationReference, versions = {}) =>
            Promise.all([tableVersion(fromTable), tableVersion(toTable)]).then(([from, to]) =>
              createMerchantDiningTableMerge({
                persistence: persistenceOf(who),
                authentication: who.authentication,
                newReference: fresh,
                retentionPolicyCode: "AUDIT_DEFAULT",
                retentionPolicyVersion: 1,
              })({
                ...as(who),
                command: {
                  action: "Merge",
                  operationReference,
                  tableReference: fromTable,
                  expectedTableVersion: versions.from ?? from,
                  targetTableReference: toTable,
                  expectedTargetTableVersion: versions.to ?? to,
                },
              }),
            );
          // TEST-ONLY dining credentials (the pilot's are internal, keyed per environment).
          const joinKey = randomBytes(32);
          const diningCredentials = {
            generateReference: fresh,
            generateJoinCredential: (kind) =>
              kind === "HumanCode"
                ? String(randomInt(0, 1000000)).padStart(6, "0")
                : randomBytes(16).toString("base64url"),
            hashJoinCredential: (kind, value) =>
              createHmac("sha256", joinKey).update(`DiningJoin:${kind}:${value}`).digest("hex"),
            hashOperationIntent: (value) => createHash("sha256").update(value).digest("hex"),
            equals: (a, b) => a === b,
          };
          // The table's join code, as a table started with one has it (the guests' QR joins renew
          // it). TEST-ONLY code value.
          const seedCode = async (table, session, startedAt, assignmentVersion) => {
            const joinCode = parseDiningJoinCapability({
              capabilityReference: fresh(),
              purpose: "DiningJoin",
              kind: "HumanCode",
              storeReference: scope.storeReference,
              tableReference: table,
              diningSessionReference: session,
              selectorHash: diningCredentials.hashJoinCredential(
                "HumanCode",
                "TEST-" + table.slice(-4),
              ),
              pepperVersion: 1,
              assignmentVersion,
              generation: 1,
              status: "Active",
              version: 1,
              issuedAt: startedAt,
              expiresAt: new Date(Date.parse(startedAt) + 15 * 60_000).toISOString(),
              consumedAt: null,
              revokedAt: null,
            });
            await admin.query(
              "INSERT INTO rms_dining.dining_join_capability (capability_id,tenant_id,brand_id,store_id,session_id,version,status,capability_snapshot) VALUES ($1,$2,$3,$4,$5,1,'Active',$6::jsonb)",
              [
                joinCode.capabilityReference,
                tenant,
                scope.brandReference,
                scope.storeReference,
                session,
                JSON.stringify(joinCode),
              ],
            );
          };
          // A guest scans a table's code and taps "Join this table" (the code it is issued).
          const scanAt = (table, guestSession) =>
            createPostgresDiningQrJoinStore(transactions(), {
              scope: ownerScope,
              credentials: diningCredentials,
              pepperVersion: 1,
              now: () => new Date().toISOString(),
              authorize: async () => true,
              audit: (record) => ({
                auditId: fresh(),
                brandId: scope.brandReference,
                storeId: scope.storeReference,
                actor: { type: "System" },
                actionCode: "DINING_QR_JOIN_ISSUE",
                targetType: "DiningTable",
                targetId: record.tableReference,
                reasonCode: "GUEST_SCANNED_OPEN_TABLE",
                correlationId: record.operationReference,
                occurredAt: record.observedAt,
                sourceChannel: "CUSTOMER_PWA",
                dataClassification: "Restricted",
                retentionPolicyCode: "AUDIT_DEFAULT",
                retentionPolicyVersion: 1,
              }),
            }).issue({
              operationReference: fresh(),
              guestSessionReference: guestSession,
              tableReference: table,
              observedAt: new Date().toISOString(),
            });
          await seedCode(
            toTable,
            sessionReference,
            dining.session.startedAt,
            dining.session.tableAssignmentVersion,
          );
          await seedCode(
            fromTable,
            mSession,
            mDining.session.startedAt,
            mDining.session.tableAssignmentVersion,
          );
          // Refused while this table is checking out (back to ordering after).
          assert.equal((await closing(server, "Begin")).phase, "Closing");
          await assert.rejects(merge(server, fresh()), { code: "DINING_TABLE_MERGE_CHECKING_OUT" });
          assert.equal((await closing(server, "Cancel")).phase, "Active");
          // b63 review (T14): which parties staff counted before the merge (TEST-only sizes, as
          // the party-size command records them): neither, this table only, T-M only, or both.
          const counted =
            {
              MergedCompCent: { here: 3 },
              MergedRemoved: { there: 2 },
              MergedOwnRounding: { here: 3, there: 2 },
            }[ending] ?? {};
          const countParty = (session, size) =>
            admin.query(
              "INSERT INTO rms_dining.dining_session_party_size (tenant_id,brand_id,store_id,session_id,version,operation_id,party_size,actor_id,recorded_at) SELECT $1::uuid,$2::uuid,$3::uuid,$4::uuid,coalesce(max(version),0)+1,$5::uuid,$6::int,$7::uuid,date_trunc('milliseconds',now()) FROM rms_dining.dining_session_party_size WHERE session_id=$4::uuid",
              [
                tenant,
                ownerScope.brandReference,
                ownerScope.storeReference,
                session,
                fresh(),
                size,
                id(0x700),
              ],
            );
          if (counted.here !== undefined) await countParty(sessionReference, counted.here);
          if (counted.there !== undefined) await countParty(mSession, counted.there);
          const latestParty = async (session) =>
            (
              await rows(
                "SELECT party_size FROM rms_dining.dining_session_party_size WHERE session_id=$1 ORDER BY version DESC LIMIT 1",
                [session],
              )
            )[0]?.party_size;
          const partyBefore = await latestParty(sessionReference),
            mPartyBefore = await latestParty(mSession);
          assert.deepEqual([partyBefore, mPartyBefore], [counted.here, counted.there]);

          // ── Two staff merge T-M at the same moment: one merges, the other is told the tables
          // changed (never two merges).
          const versions = { from: await tableVersion(fromTable), to: await tableVersion(toTable) };
          const [byServer, byManager] = [fresh(), fresh()];
          const raced = await Promise.allSettled([
            merge(server, byServer, versions),
            merge(manager, byManager, versions),
          ]);
          const won = raced.filter((outcome) => outcome.status === "fulfilled");
          assert.equal(
            won.length,
            1,
            JSON.stringify(raced.map((o) => String(o.reason ?? o.status))),
          );
          assert.equal(
            raced.find((outcome) => outcome.status === "rejected")?.reason?.code,
            "DINING_TABLE_MERGE_CHANGED",
          );
          const merged = won[0].value;
          const winner = raced[0].status === "fulfilled" ? byServer : byManager;
          assert.deepEqual(
            [
              merged.status,
              merged.diningSessionReference,
              merged.tableLabel,
              merged.fromTableLabel,
            ],
            ["Applied", sessionReference, dining.table.stableLabel, "T-M"],
          );
          // The same request again: the same merge, nothing recorded twice.
          const again = await merge(
            raced[0].status === "fulfilled" ? server : manager,
            winner,
            versions,
          );
          assert.equal(again.status, "AlreadyApplied");
          assert.deepEqual(
            await rows(
              "SELECT operation_id::text op,source_session_id::text src,target_session_id::text dst,merged_party_size::int party FROM rms_dining.dining_session_merge_operation",
            ),
            // The merge record keeps 1 for a party never counted (its table requires a size).
            [
              {
                op: winner,
                src: mSession,
                dst: sessionReference,
                party: (partyBefore ?? 1) + (mPartyBefore ?? 1),
              },
            ],
          );
          // b63 (T14, v15 D62DW): a party never counted is never said or recorded as a made-up 1:
          // both counted, their sum; one counted, no sum and staff are asked to set it; neither,
          // nothing. The same request again answers the same.
          const bothCounted = partyBefore !== undefined && mPartyBefore !== undefined;
          assert.deepEqual(
            [merged.partySize, merged.partySizeToSet],
            [
              bothCounted ? partyBefore + mPartyBefore : null,
              !bothCounted && (partyBefore !== undefined || mPartyBefore !== undefined),
            ],
          );
          assert.deepEqual(
            [again.partySize, again.partySizeToSet],
            [merged.partySize, merged.partySizeToSet],
          );
          assert.deepEqual(
            await rows(
              "SELECT count(*)::int n FROM platform_audit.audit_record WHERE action_code='DINING_SESSION_MERGE_TABLE' AND target_id=$1",
              [mSession],
            ),
            [{ n: 1 }],
          );
          // T-M's party ended here; its table waits for cleaning; this table seats both parties.
          assert.deepEqual(
            await rows("SELECT phase FROM rms_dining.dining_session WHERE session_id=$1", [
              mSession,
            ]),
            [{ phase: "Closed" }],
          );
          assert.deepEqual(
            await rows(
              "SELECT table_snapshot->>'activeDiningSessionReference' party,table_snapshot->>'blockReasonCode' reason FROM rms_dining.dining_table WHERE table_id=$1",
              [fromTable],
            ),
            [{ party: null, reason: "CLEANING" }],
          );
          assert.deepEqual(
            (
              await rows(
                "SELECT party_size FROM rms_dining.dining_session_party_size WHERE session_id=$1 ORDER BY version DESC LIMIT 1",
                [sessionReference],
              )
            )[0],
            bothCounted
              ? { party_size: partyBefore + mPartyBefore }
              : partyBefore === undefined
                ? undefined
                : { party_size: partyBefore },
          );
          // Its Order is on this table's bill (Ordering and Payment each record their side).
          assert.deepEqual(
            await rows(
              "SELECT source_order_id::text s,target_order_id::text t FROM rms_ordering.order_merge",
            ),
            [{ s: mOrder, t: orderReference }],
          );
          assert.deepEqual(
            await rows(
              "SELECT member_order_id::text m,bill_order_id::text b FROM rms_payment.dining_table_bill_order",
            ),
            [{ m: mOrder, b: orderReference }],
          );
          if (ending === "MergedOwnRounding") {
            // ── b40: the merged bill, as staff read it under the pilot API's grants. Four $12.50
            // rounds charged $1.63 tax each ($6.52); the bill's tax is $6.50 (−$0.02). Each
            // table's Order keeps its own bill: −$0.01 on T-M's rounds, −$0.01 on the host's.
            const mergedOwn = await bill();
            assert.equal(mergedOwn.rounds.length, 4);
            assert.equal(mergedOwn.taxRoundingMinor, "-2");
            assert.equal(mergedOwn.owed.taxMinor, "650");
            assert.equal(mergedOwn.owed.totalMinor, "5650");
            const share = (order) =>
              mergedOwn.rounds
                .filter((round) => round.orderReference === order)
                .reduce((sum, round) => sum + BigInt(round.taxRoundingMinor), 0n)
                .toString();
            assert.deepEqual([share(mOrder), share(orderReference)], ["-1", "-1"]);
            // Split by table ("each pays own rounds" as staff choose it for T-M's party).
            assert.equal((await closing(server, "Begin")).phase, "Closing");
            const ownSplit = await createMerchantDiningTableSplit({
              persistence: persistenceOf(server),
              authentication: server.authentication,
              nextReference: fresh,
            })({
              ...as(server),
              command: {
                operationReference: fresh(),
                diningSessionReference: sessionReference,
                mode: "ByRounds",
                people: null,
                rounds: mergedOwn.rounds.map((round) => ({
                  roundNumber: round.roundNumber,
                  partNumber: round.orderReference === mOrder ? 2 : 1,
                })),
              },
            });
            assert.equal(ownSplit.status, "Recorded");
            const parts = ownSplit.bill.split.parts.map((part) => [
              part.partNumber,
              part.amountMinor,
            ]);
            // T-M's part is the $28.25 its table showed before the merge, to the cent; the
            // host's part is its own $28.25; together they are the merged bill.
            assert.deepEqual(parts, [
              [1, "2825"],
              [2, mBillBefore.owed.totalMinor],
            ]);
            assert.equal(
              ownSplit.bill.split.parts
                .reduce((sum, part) => sum + BigInt(part.amountMinor), 0n)
                .toString(),
              mergedOwn.owed.totalMinor,
            );
            assert.equal(M2.batch.orderBatchReference.length, 36);
            return;
          }
          // ── Codes: T-M's code admits no one now (its party ended); this table's code admits a
          // phone from either table (no host needed) — T-M's host scans it and joins again.
          const stale = await scanAt(fromTable, fresh());
          assert.equal(stale.status, "Refused", JSON.stringify(stale));
          const rejoined = await scanAt(toTable, mGuest);
          assert.equal(rejoined.status, "Issued", JSON.stringify(rejoined));
          const another = await scanAt(toTable, fresh());
          assert.equal(another.status, "Issued", JSON.stringify(another));
          // T-M's phone reloads its table page: it is told its table was merged into this one
          // (the real restore handler and the guest app's own clients, its cookie, the API role).
          const bootstrap = createCustomerSessionBootstrapHandler({
            allowedOrigin: "https://synthetic-journey.invalid",
            port: createCustomerSessionBootstrapRead({
              scope,
              transactions: transactions(),
              credentials: mHost.identity.session.credentials,
              now: () => new Date().toISOString(),
              // The pilot's binding: the phone's table (the one it scanned and joined at).
              binding: (transaction) => ({
                validate: async (session, observedAt) =>
                  (await createDiningGuestBindingQuery({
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
                    tableReference: fromTable,
                  }))
                    ? "Current"
                    : "Unavailable",
              }),
            }),
          });
          const restoreOnReload = async (handler = bootstrap, cookie = mHost.sessionCredential) => {
            setCustomerCsrfCredential(null);
            await restoreCustomerSession(async () => {
              const wire = await new Promise((resolve, reject) => {
                const headers = {};
                const response = {
                  statusCode: 0,
                  setHeader: (name, value) => {
                    headers[name.toLowerCase()] = value;
                  },
                  status(code) {
                    this.statusCode = code;
                    return this;
                  },
                  json(body) {
                    resolve({
                      status: this.statusCode,
                      headers: { ...headers, "content-type": "application/json" },
                      body: JSON.stringify(body),
                    });
                    return this;
                  },
                  end() {
                    resolve({ status: this.statusCode, headers, body: null });
                    return this;
                  },
                };
                Promise.resolve(
                  handler(
                    {
                      get: (name) =>
                        ({ "sec-fetch-site": "same-origin", "x-bop-session-bootstrap": "1" })[
                          name.toLowerCase()
                        ],
                      query: {},
                      body: undefined,
                      headers: { cookie: "__Host-bop-guest=" + cookie },
                    },
                    response,
                    reject,
                  ),
                ).catch(reject);
              });
              return new globalThis.Response(wire.body, {
                status: wire.status,
                headers: wire.headers,
              });
            });
            return createHttpDiningSessionClient(async () => {
              throw new Error("the table page reads nothing without the visit's token");
            })
              .load()
              .then(
                () => "loaded",
                (error) => [error.code, error.tableLabel ?? null],
              );
          };
          assert.deepEqual(await restoreOnReload(), ["moved", dining.table.stableLabel]);
          assert.equal(getMovedTableMerged(), true);
          // Batch 46: T-M ordered (its round is on this table's bill), so its phone is told so;
          // read under the pilot API role (the merges into T-M and each session's Order).
          assert.equal(getMovedTableNothingOrdered(), false);
          setCustomerCsrfCredential("x".repeat(43));
          setCustomerCsrfCredential(null);
          // The kitchen: T-M's dishes go to this table, "merged from T-M".
          assert.deepEqual(
            [
              ...(
                await transactions().run((tx) => listDiningSessionMergedInto(tx, scope, [mSession]))
              ).values(),
            ].map((entry) => [entry.tableLabel, entry.fromTableLabel]),
            [[dining.table.stableLabel, "T-M"]],
          );
          const merges = await rows(
            "SELECT count(*)::int n FROM rms_dining.dining_session_merge_operation",
          );
          // Refused after: T-M has no party now.
          await assert.rejects(merge(server, fresh()), { code: "DINING_TABLE_MERGE_NOT_SEATED" });
          assert.deepEqual(
            await rows("SELECT count(*)::int n FROM rms_dining.dining_session_merge_operation"),
            merges,
          );
          // The bill: every round of both tables, each with its own Order and who ordered it.
          const merchantBill = await bill();
          assert.deepEqual(
            merchantBill.rounds.map((round) => [round.orderReference, round.orderBatchReference]),
            [
              [orderReference, R1.batch.orderBatchReference],
              [orderReference, R2.batch.orderBatchReference],
              [mOrder, M.batch.orderBatchReference],
            ],
          );
          const mRound = merchantBill.rounds.find((round) => round.orderReference === mOrder);
          assert.notEqual(mRound.orderedBy, null);
          assert.ok(
            merchantBill.rounds
              .filter(
                (round) => round.orderReference === orderReference && round.orderedBy !== null,
              )
              .every((round) => round.orderedBy !== mRound.orderedBy),
          );
          // b40 review: Orders numbers the merged bill's rounds as the bill does, on the host's
          // Order and on T-M's (its own round 1 is round 3 there), never two "round 1"s.
          const billNumbers = merchantBill.rounds.map((round) => ({
            orderBatchReference: round.orderBatchReference,
            roundNumber: round.roundNumber,
          }));
          assert.deepEqual(
            billNumbers.map((round) => round.roundNumber),
            [1, 2, 3],
          );
          assert.deepEqual((await orderDetail()).items[0].tableBill.billRoundNumbers, billNumbers);
          const mergedDetail = await createPersistentMerchantOrderQueue({
            persistence: persistenceOf(server),
            quoteVersion: 1,
            acceptanceConfigured: true,
          })({
            sessionCookie: server.sessionCookie,
            afterOrderReference: null,
            orderReference: mOrder,
          });
          assert.equal(
            mergedDetail.items[0].tableBill.mergedInto.tableLabel,
            dining.table.stableLabel,
          );
          assert.deepEqual(mergedDetail.items[0].tableBill.billRoundNumbers, billNumbers);
          // b41 (v15 b40 live): closing the merged table lists T-M's unserved round too. Its
          // Order's plan is read under this table's session (it was refused before: T-M's own
          // session is not this one), with its round on the bill it is on; a session the Order
          // has nothing to do with is still refused.
          const planOf = (order, session) =>
            createMerchantDiningTableClosePlan({
              persistence: persistenceOf(manager),
              authentication: manager.authentication,
              resolveRefundConfiguration: async () => ({
                providerAccountReference: provider,
                environment: "Test",
              }),
            })({
              ...as(manager),
              query: { orderReference: order, diningSessionReference: session },
            });
          const mPlan = await planOf(mOrder, sessionReference);
          assert.ok(mPlan !== null);
          assert.equal(mPlan.orderReference, mOrder);
          assert.equal(mPlan.diningSessionReference, sessionReference);
          assert.deepEqual(
            mPlan.rounds.map((round) => [round.orderBatchReference, round.state]),
            [[M.batch.orderBatchReference, "OnTableBill"]],
          );
          assert.equal(await planOf(orderReference, mSession), null);
          if (ending === "Merged") {
            // Batch 42 (v15 2026-11-21 15:01–15:03 UTC, 14 × 40P01 on these two Orders' fences):
            // staff closing the merged table read both Orders' close plans at once. With the bill's
            // tax rounding recorded (a split or a dish taken off records it), each plan reads the
            // bill. The host's plan waits for its own Order's fence; the merged-in Order's plan
            // starts behind it. Before the fix the merged-in plan held its own Order's fence and
            // waited for the host's, while the host's plan then waited for it: deadlock detected,
            // one plan failed and staff saw 503. Now both take the bill's fences host first.
            await transactions({ guc: true }).run((tx) =>
              refreshBillTaxRounding(tx, ownerScope, {
                orderReference,
                observedAt: now(),
                authorize: async () => true,
                nextReference: fresh,
                whenNeverRecorded: true,
              }),
            );
            assert.equal(
              (
                await rows(
                  "SELECT count(*)::int n FROM rms_ordering.order_tax_rounding_adjustment WHERE bill_order_id=$1",
                  [orderReference],
                )
              )[0].n,
              1,
            );
            const fenceKey = (order) =>
              "OrderingOrderDisposition:" +
              scope.brandReference +
              ":" +
              scope.storeReference +
              ":" +
              order;
            const waitingFor = async (order) =>
              (
                await admin.query(
                  "SELECT count(*)::int n FROM pg_locks WHERE locktype='advisory' AND NOT granted AND ((classid::bigint<<32)|objid::bigint)=hashtextextended($1,0)",
                  [fenceKey(order)],
                )
              ).rows[0].n;
            const until = async (check) => {
              for (let tries = 0; tries < 200; tries += 1) {
                if (await check()) return;
                await new Promise((resolve) => setTimeout(resolve, 25));
              }
              assert.fail("the close plans never queued on the host Order's fence");
            };
            // What each plan says read alone (a deadlock inside the plan's readiness savepoint was
            // answered as "couldn't check" rather than failing the plan) and the database's own
            // count of deadlocks, which must not move.
            const calm = {
              [orderReference]: (await planOf(orderReference, sessionReference)).closeBlockers,
              [mOrder]: (await planOf(mOrder, sessionReference)).closeBlockers,
            };
            const deadlocks = async () => {
              await admin.query("SELECT pg_stat_clear_snapshot()");
              return (
                await admin.query(
                  "SELECT deadlocks::int n FROM pg_stat_database WHERE datname=current_database()",
                )
              ).rows[0].n;
            };
            const deadlocksBefore = await deadlocks();
            const holder = new Client(context.clientConfig);
            await holder.connect();
            try {
              await holder.query("BEGIN");
              await holder.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
                fenceKey(orderReference),
              ]);
              const hostPlan = planOf(orderReference, sessionReference).then(
                (plan) => plan,
                (error) => error,
              );
              await until(async () => (await waitingFor(orderReference)) === 1);
              const mergedPlan = planOf(mOrder, sessionReference).then(
                (plan) => plan,
                (error) => error,
              );
              await until(async () => (await waitingFor(orderReference)) === 2);
              await holder.query("COMMIT");
              const [host, merged] = await Promise.all([hostPlan, mergedPlan]);
              for (const [plan, order] of [
                [host, orderReference],
                [merged, mOrder],
              ]) {
                assert.ok(
                  !(plan instanceof Error),
                  String(plan?.cause?.code ?? plan?.code ?? plan),
                );
                assert.equal(plan.orderReference, order);
                assert.equal(plan.diningSessionReference, sessionReference);
                assert.deepEqual(plan.closeBlockers, calm[order]);
              }
            } finally {
              await holder.end();
            }
            // And as staff screens read them: both plans, several times at once, all answered.
            for (let round = 0; round < 4; round += 1)
              for (const result of await Promise.allSettled([
                planOf(mOrder, sessionReference),
                planOf(orderReference, sessionReference),
                planOf(mOrder, sessionReference),
              ]))
                assert.equal(
                  result.status,
                  "fulfilled",
                  String(result.reason?.code ?? result.reason),
                );
            // Each backend reports its counts when its transaction ends, at most a second later.
            await new Promise((resolve) => setTimeout(resolve, 1500));
            assert.equal(await deadlocks(), deadlocksBefore);
          }

          if (ending === "MergedRemoved") {
            // Three $12.50 rounds (two on the host's Order, T-M's on its own) are $42.38 on the
            // merged bill. Staff take the host's round 2 dish off before the kitchen starts it:
            // the bill is $28.25 ($25.00 + $3.25 tax), so $14.13 came off. The host's two rounds
            // alone would say $28.25 − $14.13 = $14.12, a cent off the bill it was on.
            const before = BigInt((await orderDetail()).items[0].tableBill.totalMinor);
            assert.equal(before, 4238n);
            // v15 b20: the button names what the merged bill goes down by, before it is pressed.
            const hostPreview = await removalPreview(server, {
              expectedOrderVersion: await versionNow(),
            });
            assert.equal(hostPreview.totalMinor, "1413");
            const off = await removal(server, {
              expectedOrderVersion: await versionNow(),
              operationReference: fresh(),
            });
            assert.equal(off.status, "Removed");
            const host = (await orderDetail()).items[0].tableBill;
            assert.equal(host.totalMinor, (await bill()).owed.totalMinor);
            assert.equal(host.totalMinor, "2825");
            assert.equal(host.removedMinor, "1413");
            // v15 b20 live check: T-M's $12.50 round ($14.13 on its own) would take the merged
            // $28.25 bill to $14.13, so its button says $14.12, never the dish's own price.
            const mVersion = Number(
              (
                await rows(
                  "SELECT max(version)::int AS version FROM rms_ordering.order_revision WHERE order_id=$1",
                  [mOrder],
                )
              )[0].version,
            );
            assert.equal(mItems[0].pricing.total.amountMinor, 1413n);
            assert.equal(
              (
                await removalPreview(server, {
                  orderReference: mOrder,
                  orderBatchReference: M.batch.orderBatchReference,
                  orderItemReferences: [String(mItems[0].orderItemReference)],
                  expectedOrderVersion: mVersion,
                })
              ).totalMinor,
              "1412",
            );
            // T-M's Order had nothing taken off: its detail says none.
            const merged = await createPersistentMerchantOrderQueue({
              persistence: persistenceOf(server),
              quoteVersion: 1,
              acceptanceConfigured: true,
            })({
              sessionCookie: server.sessionCookie,
              afterOrderReference: null,
              orderReference: mOrder,
            });
            assert.equal(Object.hasOwn(merged.items[0].tableBill, "removedMinor"), false);
            // v15 b26 (live25): a manager then comps T-M's dish in full. The merged bill goes from
            // $28.25 to $14.13 ($14.12 comped). What the host's take-off took off stays the $14.13
            // the bill went down by then; worked out again with the comp it read $14.12, and the
            // figures staff see (Total + comps + taken off) were a cent short of the $42.38 ordered.
            // A comp is for a dish the kitchen has: T-M's round is cooked and served first.
            await cookAndServeRound1([
              {
                c: mSent.confirmation,
                event: mEvent,
                batch: M.batch,
                items: mItems,
                orderReference: mOrder,
              },
            ]);
            const mComp = await createMerchantDiningItemComp({
              persistence: persistenceOf(manager),
              authentication: manager.authentication,
              nextReference: fresh,
              installContext: async (tx, selected) => {
                await tx.query(
                  "SELECT set_config('bop.tenant_id',$1,true),set_config('bop.brand_id',$2,true),set_config('bop.store_id',$3,true)",
                  [selected.tenantReference, selected.brandReference, selected.storeReference],
                );
              },
            })({
              ...as(manager),
              command: {
                orderReference: mOrder,
                orderItemReferences: [String(mItems[0].orderItemReference)],
                kind: "Comp",
                percent: null,
                amountOffMinor: null,
                reasonCode: "GOODWILL",
                operationReference: fresh(),
              },
            });
            assert.equal(mComp.status, "Recorded");
            const mCompMinor = mComp.reductions.reduce(
              (sum, entry) => sum + BigInt(entry.amountMinor),
              0n,
            );
            assert.equal(mCompMinor, 1412n);
            const hostAfterComp = (await orderDetail()).items[0].tableBill;
            assert.equal(hostAfterComp.totalMinor, (await bill()).owed.totalMinor);
            assert.equal(hostAfterComp.totalMinor, "1413");
            assert.equal(hostAfterComp.removedMinor, "1413");
            assert.equal(
              BigInt(hostAfterComp.totalMinor) + mCompMinor + BigInt(hostAfterComp.removedMinor),
              before,
            );
            return;
          }
          // ── The table eats, pays once and closes: both Orders' rounds cooked and served at this
          // table, one cash payment whose lines keep each round's Order, both Orders closed.
          await cookAndServeRound1([
            { c: c1, event: event1, batch: R1.batch, items: items1 },
            { c: c2, event: event2, batch: R2.batch, items: items2 },
          ]);
          await cookAndServeRound1([
            {
              c: mSent.confirmation,
              event: mEvent,
              batch: M.batch,
              items: mItems,
              orderReference: mOrder,
            },
          ]);
          if (ending === "MergedCompCent") {
            // v15 b16 review: three $12.50 rounds (two on the host's Order, T-M's on its own) are
            // $42.38 with the bill's −$0.01 on the host's rounds. A manager comps the host's round 2
            // dish, then T-M's dish, each in full: T-M's round owes nothing (it read $0.01, its
            // Order priced at a cent) and the host pays the rest; both Orders close.
            const compIn = (order, item) =>
              createMerchantDiningItemComp({
                persistence: persistenceOf(manager),
                authentication: manager.authentication,
                nextReference: fresh,
                installContext: async (tx, selected) => {
                  await tx.query(
                    "SELECT set_config('bop.tenant_id',$1,true),set_config('bop.brand_id',$2,true),set_config('bop.store_id',$3,true)",
                    [selected.tenantReference, selected.brandReference, selected.storeReference],
                  );
                },
              })({
                ...as(manager),
                command: {
                  orderReference: order,
                  orderItemReferences: [item],
                  kind: "Comp",
                  percent: null,
                  amountOffMinor: null,
                  reasonCode: "GOODWILL",
                  operationReference: fresh(),
                },
              });
            const pricedOf = (order) =>
              transactions().run((tx) =>
                createPostgresOrderPricedAmountSource({ ...scope, authorize: async () => true })(
                  tx,
                  { orderReference: order, observedAt: now() },
                ),
              );
            const amountOf = (recorded) =>
              recorded.reductions.reduce((sum, entry) => sum + BigInt(entry.amountMinor), 0n);
            const original = BigInt((await bill()).owed.totalMinor);
            assert.equal(original, 4238n);
            const hostComp = await compIn(orderReference, String(items2[0].orderItemReference));
            assert.equal(hostComp.status, "Recorded");
            assert.equal(amountOf(hostComp), 1413n);
            assert.equal((await bill()).owed.totalMinor, "2825");
            const mComp = await compIn(mOrder, String(mItems[0].orderItemReference));
            assert.equal(mComp.status, "Recorded");
            // What the bill goes down by: $14.12 (T-M's dish less the bill's cent).
            assert.equal(amountOf(mComp), 1412n);
            assert.deepEqual(
              await rows(
                "SELECT net_minor::text AS net,tax_minor::text AS tax,total_minor::text AS total,tax_rounding_minor::text AS share FROM rms_ordering.order_item_price_reduction WHERE order_id=$1",
                [mOrder],
              ),
              [{ net: "1250", tax: "162", total: "1412", share: "-1" }],
            );
            const comped = await bill();
            assert.equal(comped.consistent, true);
            assert.equal(comped.owed.totalMinor, "1413");
            assert.equal(comped.taxRoundingMinor, "-1");
            // Each round as staff and the guests read it: T-M's comes to nothing, its comp's cent
            // given back on it; the host's round 1 is its $14.13, its round 2 (comped) nothing.
            assert.deepEqual(
              comped.rounds.map((round) => [
                round.orderBatchReference,
                round.totalMinor,
                round.taxRoundingMinor,
              ]),
              [
                [R1.batch.orderBatchReference, "1413", "0"],
                [R2.batch.orderBatchReference, "0", "0"],
                [M.batch.orderBatchReference, "0", "-1"],
              ],
            );
            assert.equal((await pageFacts()).owedMinor, 1413n);
            // Ordering's priced totals, as a payment, a write-off and closing check them.
            assert.deepEqual(
              [
                (await pricedOf(orderReference)).pricedTotalMinor,
                (await pricedOf(mOrder)).pricedTotalMinor,
              ],
              [1413n, 0n],
            );
            // The comps and what is still owed are the bill before, to the cent.
            assert.equal(amountOf(hostComp) + amountOf(mComp) + 1413n, original);
            // Split by rounds: T-M's round owes nothing, so it is in no part (before the review it
            // owed $0.01 and became a $0.01 part); naming it is refused, nothing recorded.
            assert.equal((await closing(server, "Begin")).phase, "Closing");
            const splitByRounds = (rounds) =>
              createMerchantDiningTableSplit({
                persistence: persistenceOf(server),
                authentication: server.authentication,
                nextReference: fresh,
              })({
                ...as(server),
                command: {
                  operationReference: fresh(),
                  diningSessionReference: sessionReference,
                  mode: "ByRounds",
                  people: null,
                  rounds,
                },
              });
            const toSplit = await bill();
            const mNumber = toSplit.rounds.find(
              (round) => round.orderBatchReference === M.batch.orderBatchReference,
            ).roundNumber;
            await assert.rejects(
              splitByRounds(
                toSplit.rounds.map((round) => ({
                  roundNumber: round.roundNumber,
                  partNumber: round.roundNumber === mNumber ? 2 : 1,
                })),
              ),
              { code: "TABLE_CHECKOUT_INPUT_INVALID" },
            );
            assert.deepEqual(
              await rows(
                "SELECT count(*)::int n FROM rms_payment.dining_table_split_plan WHERE order_id=$1",
                [orderReference],
              ),
              [{ n: 0 }],
            );
            // Staff take the whole bill in cash: $14.13.
            const paid = await settleWith(server, {
              tip: { kind: "None" },
              tenderedMinor: "100000",
            });
            assert.equal(paid.status, "Recorded");
            assert.equal(paid.bill.settlement.roundsMinor, "1413");
            // b41 (v15 b40 live): once paid, the host's Order still numbers its rounds as the
            // merged bill does (it went back to its own 1, 2 while T-M's kept 3: two "round 2"s).
            assert.deepEqual(
              (await orderDetail()).items[0].tableBill.billRoundNumbers,
              billNumbers,
            );
            const paidBill = await bill();
            assert.equal(paidBill.owed.totalMinor, "0");
            assert.equal(
              paidBill.rounds.find(
                (round) => round.orderBatchReference === M.batch.orderBatchReference,
              ).totalMinor,
              "0",
            );
            assert.deepEqual(
              [
                (await pricedOf(orderReference)).pricedTotalMinor,
                (await pricedOf(mOrder)).pricedTotalMinor,
              ],
              [1413n, 0n],
            );
            for (const order of [mOrder, orderReference]) {
              const progress = await createMerchantDiningOrderProgress({
                persistence: persistenceOf(server),
                locale: "en-CA",
                authentication: server.authentication,
              })({ ...as(server), query: { orderReference: order } });
              const closed = await createMerchantDiningOrderCloseCommand({
                persistence: persistenceOf(server),
                authentication: server.authentication,
                resolveConfiguration: createDiningOrderCloseConfiguration({
                  ...ownerScope,
                  providerAccountReference: provider,
                  environment: "Test",
                }),
                newReference: fresh,
                audit: { retentionPolicyCode: "ORDER_AUDIT", retentionPolicyVersion: 1 },
              })({
                ...as(server),
                command: {
                  orderReference: order,
                  operationReference: fresh(),
                  expectedOrderVersion: progress.currentOrderVersion,
                  expectedClosureVersion: progress.closureVersion,
                  reasonCode: "ORDER_COMPLETED",
                },
              });
              assert.equal(closed.status, "Committed");
            }
            assert.equal((await closing(server, "Finalize")).phase, "Closed");
            // The day's report: the comps with their tax and what was paid are the bill, to the
            // cent; net sales and tax are what was paid.
            const report = await salesReport();
            assert.equal(report.summary.grossSalesMinor, "3750");
            assert.equal(BigInt(report.summary.compsWithTaxMinor), 2825n);
            assert.equal(BigInt(report.summary.compsWithTaxMinor) + 1413n, original);
            assert.equal(
              BigInt(report.summary.netSalesMinor) + BigInt(report.summary.taxMinor),
              1413n,
            );
            return;
          }
          const owed = (await bill()).owed.totalMinor;
          // The tea read (staff) works on a merged bill (each Order's lines, one at a time).
          const [{ sku }] = await rows(
            "SELECT transaction_snapshot_json->'catalog'->>'sellableReference' AS sku FROM rms_ordering.order_item WHERE order_item_id=$1",
            [String(mItems[0].orderItemReference)],
          );
          await transactions().run((tx) =>
            changeDiningTeaChargeSetting(tx, ownerScope, {
              operationReference: fresh(),
              expectedVersion: 0,
              teaSellableReference: sku,
              actorReference: id(0x701),
              observedAt: now(),
            }),
          );
          const teaRead = await createMerchantDiningTeaCharge({
            persistence: persistenceOf(server),
            authentication: server.authentication,
            now,
            placeRound: async () => ({ status: "Placed" }),
            removeItems: async () => ({ status: "Removed" }),
          })({
            ...as(server),
            command: { action: "Read", diningSessionReference: sessionReference },
          });
          assert.ok(teaRead.charged >= 1, JSON.stringify(teaRead));

          // v15 2026-10-30: each round says the table it came from (the default split gives each
          // table one part), and the Orders list (the Tables page's amount) shows the whole bill.
          const merchantRounds = (await bill()).rounds;
          assert.deepEqual(
            merchantRounds.map((round) => round.fromTableLabel),
            merchantRounds.map((round) =>
              round.orderBatchReference === M.batch.orderBatchReference ? "T-M" : null,
            ),
          );
          const queued = await createPersistentMerchantOrderQueue({
            persistence: persistenceOf(server),
            quoteVersion: 1,
            acceptanceConfigured: true,
          })({ sessionCookie: server.sessionCookie, afterOrderReference: null, orderReference });
          // (Three $12.50 rounds: the bill's tax is a cent under the rounds', on the host's rounds.)
          assert.deepEqual(queued.items[0].tableBill, {
            totalMinor: merchantRounds
              .reduce((sum, round) => sum + BigInt(round.totalMinor), 0n)
              .toString(),
            paid: null,
            // b40 review: each round's number on the merged bill, as checkout numbers it.
            billRoundNumbers: merchantRounds.map((round) => ({
              orderBatchReference: round.orderBatchReference,
              roundNumber: round.roundNumber,
            })),
            taxRoundingMinor: "-1",
            rounds: billRoundsOf(merchantRounds, orderReference),
          });
          // DEC-TAX-WHOLE-RECEIPT (v15 batch 7): the bill's tax rounding is one line of the bill,
          // on the host's Order (the one that holds the bill); the merged table's Order keeps what
          // it ordered. The two details still add up to the bill checkout takes.
          // A manager takes $0.50 off T-M's dish (a recorded, attributed discount). Three $12.50
          // rounds were charged $1.63 each; the merged bill's tax, rounded once over both tables,
          // is $4.88, so there is a rounding to place (−$0.01). v15 b16: the discount takes off
          // exactly what the bill goes down by, so the rounding stays what it was.
          await createMerchantDiningItemComp({
            persistence: persistenceOf(manager),
            authentication: manager.authentication,
            nextReference: fresh,
            installContext: async (tx, selected) => {
              await tx.query(
                "SELECT set_config('bop.tenant_id',$1,true),set_config('bop.brand_id',$2,true),set_config('bop.store_id',$3,true)",
                [selected.tenantReference, selected.brandReference, selected.storeReference],
              );
            },
          })({
            ...as(manager),
            command: {
              orderReference: mOrder,
              orderItemReferences: [String(mItems[0].orderItemReference)],
              kind: "Amount",
              percent: null,
              amountOffMinor: "50",
              reasonCode: "GOODWILL",
              operationReference: fresh(),
            },
          });
          const mergedBill = await bill();
          // The rounding is real here. v15 batch 9 (rule version 2): it is on the host's rounds
          // (the Order holding the bill), never on T-M's, so T-M's round — and any part made of it —
          // is what T-M's Order says it ordered (version 1 put it on T-M's round).
          assert.notEqual(mergedBill.taxRoundingMinor, "0");
          assert.equal(
            mergedBill.rounds
              .filter((round) => round.orderReference === mOrder)
              .reduce((sum, round) => sum + BigInt(round.taxRoundingMinor), 0n),
            0n,
          );
          assert.equal(
            mergedBill.rounds
              .filter((round) => round.orderReference === orderReference)
              .reduce((sum, round) => sum + BigInt(round.taxRoundingMinor), 0n)
              .toString(),
            mergedBill.taxRoundingMinor,
          );
          const details = [];
          for (const reference of [orderReference, mOrder])
            details.push(
              await createPersistentMerchantOrderQueue({
                persistence: persistenceOf(server),
                quoteVersion: 1,
                acceptanceConfigured: true,
              })({
                sessionCookie: server.sessionCookie,
                afterOrderReference: null,
                orderReference: reference,
              }),
            );
          // v15 batch 9 review: an Order's Total is what it ordered and never moves with a comp,
          // here or on a table merged into it. The comp was on T-M's dish only, yet it gave the
          // bill a rounding on the host's rounds: the host's Total is still what it was before the
          // comp (it read lines + that rounding), and the rounding is listed apart, on its bill.
          assert.notEqual(mergedBill.taxRoundingMinor, "0");
          assert.deepEqual(
            details.map((detail) => detail.lines.totals.taxRounding.amountMinor),
            ["0", "0"],
          );
          assert.equal(
            details[0].lines.totals.total.amountMinor,
            queued.lines.totals.total.amountMinor,
          );
          assert.equal(
            details[0].lines.totals.total.amountMinor,
            details[0].lines.items
              .reduce((sum, line) => sum + BigInt(line.total.amountMinor), 0n)
              .toString(),
          );
          // v15 batch 7 review: the figure under the comps on the host table ("Whole bill to pay
          // after comps") is the whole merged bill less the comp, as checkout takes it: it drops
          // by the comp, and the merged-away table's Order says where it pays, with no amount.
          const compedMinor = mergedBill.rounds
            .flatMap((round) => round.items)
            .reduce((sum, item) => sum + BigInt(item.reduction?.amountMinor ?? "0"), 0n);
          assert.ok(compedMinor > 0n);
          assert.equal(
            BigInt(queued.items[0].tableBill.totalMinor) -
              BigInt(details[0].items[0].tableBill.totalMinor),
            compedMinor,
          );
          // b40 review: both Orders number the rounds as the merged bill does.
          const mergedNumbers = mergedBill.rounds.map((round) => ({
            orderBatchReference: round.orderBatchReference,
            roundNumber: round.roundNumber,
          }));
          assert.deepEqual(details[0].items[0].tableBill, {
            totalMinor: mergedBill.owed.totalMinor,
            paid: null,
            billRoundNumbers: mergedNumbers,
            taxRoundingMinor: mergedBill.taxRoundingMinor,
            rounds: billRoundsOf(mergedBill.rounds, orderReference),
          });
          assert.deepEqual(details[1].items[0].tableBill, {
            totalMinor: "0",
            paid: null,
            mergedInto: { tableLabel: dining.table.stableLabel, paid: false },
            billRoundNumbers: mergedNumbers,
            rounds: billRoundsOf(mergedBill.rounds, mOrder),
          });
          // v15 b15: the two details' rounds are the bill's rounds, so the host and the merged
          // table's panels add up, round by round and in Tax, to what checkout takes.
          for (const field of ["subtotalMinor", "taxMinor", "totalMinor"])
            assert.equal(
              details
                .flatMap((detail) => detail.items[0].tableBill.rounds)
                .reduce((sum, round) => sum + BigInt(round[field]), 0n)
                .toString(),
              mergedBill.owed[field],
            );
          // The merged table's Order totals exactly what it ordered (its dishes' own totals).
          assert.equal(
            details[1].lines.totals.total.amountMinor,
            details[1].lines.items
              .reduce((sum, line) => sum + BigInt(line.total.amountMinor), 0n)
              .toString(),
          );
          // An Order's Total is before its comps and the bill's rounding (both shown apart): the
          // Totals less the comps plus the rounding are what checkout takes.
          const compsMinor = mergedBill.rounds
            .flatMap((round) => round.items)
            .reduce((sum, item) => sum + BigInt(item.reduction?.amountMinor ?? "0"), 0n);
          assert.equal(
            (
              details.reduce(
                (sum, detail) => sum + BigInt(detail.lines.totals.total.amountMinor),
                0n,
              ) -
              compsMinor +
              BigInt(details[0].items[0].tableBill.taxRoundingMinor)
            ).toString(),
            mergedBill.owed.totalMinor,
          );

          // ── The table checks out and splits "each pays own rounds": T-M's phone pays its own
          // round on the phone (the guests' real payment entry), staff take the rest in cash.
          assert.equal((await closing(server, "Begin")).phase, "Closing");
          // v15 batch 9: a split belongs to its checkout. Split, then Cancel checkout (the guests
          // want more): the split ends with it — recorded as a new "pay whole" plan under the
          // staff member's name with its reason, the split kept on record — and the next
          // checkout starts from the whole bill, never the old parts and "to go".
          const early = await bill();
          const earlyPhones = [...new Set(early.rounds.map((round) => round.orderedBy ?? 0))].sort(
            (a, b) => a - b,
          );
          const earlySplit = await createMerchantDiningTableSplit({
            persistence: persistenceOf(server),
            authentication: server.authentication,
            nextReference: fresh,
          })({
            ...as(server),
            command: {
              operationReference: fresh(),
              diningSessionReference: sessionReference,
              mode: "ByRounds",
              people: null,
              rounds: early.rounds.map((round) => ({
                roundNumber: round.roundNumber,
                partNumber: earlyPhones.indexOf(round.orderedBy ?? 0) + 1,
              })),
            },
          });
          assert.equal(earlySplit.status, "Recorded");
          assert.ok(earlySplit.bill.split.parts.length >= 2);
          assert.equal((await closing(server, "Cancel")).phase, "Active");
          const afterCancel = await bill();
          assert.equal(afterCancel.split, null);
          assert.equal(afterCancel.consistent, true);
          assert.deepEqual(
            await rows(
              "SELECT mode,part_count::int parts,bill_minor::text bill,actor_id::text actor FROM rms_payment.dining_table_split_plan WHERE order_id=$1 ORDER BY plan_version",
              [orderReference],
            ),
            [
              {
                mode: "ByRounds",
                parts: earlySplit.bill.split.parts.length,
                bill: early.owed.totalMinor,
                actor: id(0x700),
              },
              {
                mode: "Whole",
                parts: 0,
                bill: early.owed.totalMinor,
                actor: id(0x700),
              },
            ],
          );
          assert.deepEqual(
            await rows(
              "SELECT reason_code FROM platform_audit.audit_record WHERE action_code='PAYMENT_DINING_TABLE_SPLIT_PLANNED' AND target_id=$1 ORDER BY occurred_at,reason_code",
              [orderReference],
            ),
            [{ reason_code: "SPLIT_BILL" }, { reason_code: "CHECKOUT_CANCELLED" }],
          );
          assert.equal((await closing(server, "Begin")).phase, "Closing");
          const restarted = await bill();
          assert.equal(restarted.split, null);
          assert.equal(restarted.owed.totalMinor, early.owed.totalMinor);
          // WP-2423 (v15 fabf0261): a merged bill's rounds come from both Orders, and the last
          // round sent in the system may be the merged table's. TEST-only seed of time: the host's
          // second round was sent a second after its first, 38 minutes ago (append-only; moved
          // once by the owner with triggers off). T-M's round was sent just now. A paper paid-at
          // 35 minutes ago is after the host's rounds but well before T-M's: refused, nothing
          // written (so a check over the host's Order alone would wrongly take it).
          const [{ at: hostFirstAt }] = await rows(
            "SELECT confirmed_at AS at FROM rms_ordering.order_pay_later_confirmation WHERE order_batch_id=$1",
            [R1.batch.orderBatchReference],
          );
          await admin.query("SET session_replication_role = replica");
          try {
            await admin.query(
              "UPDATE rms_ordering.order_pay_later_confirmation SET confirmed_at=$2::timestamptz+interval '1 second' WHERE order_batch_id=$1",
              [R2.batch.orderBatchReference, hostFirstAt],
            );
          } finally {
            await admin.query("SET session_replication_role = origin");
          }
          const [{ at: mSentAt }] = await rows(
            "SELECT confirmed_at AS at FROM rms_ordering.order_pay_later_confirmation WHERE order_batch_id=$1",
            [M.batch.orderBatchReference],
          );
          assert.ok(mSentAt.getTime() - hostFirstAt.getTime() > minutes(35));
          const mergedPaidBefore = await rows(
            "SELECT (SELECT count(*)::int FROM rms_payment.dining_table_settlement) AS settlements,(SELECT count(*)::int FROM rms_ordering.order_tax_rounding_adjustment) AS rounding",
          );
          await assert.rejects(
            settleWith(server, {
              tip: { kind: "None" },
              recordedAfterOutage: true,
              takenAt: new Date(mSentAt.getTime() - minutes(35)).toISOString(),
            }),
            { code: "TABLE_CHECKOUT_TAKEN_BEFORE_ORDERED" },
          );
          assert.deepEqual(
            await rows(
              "SELECT (SELECT count(*)::int FROM rms_payment.dining_table_settlement) AS settlements,(SELECT count(*)::int FROM rms_ordering.order_tax_rounding_adjustment) AS rounding",
            ),
            mergedPaidBefore,
          );
          // As the Tables page proposes it: one part per phone that ordered (staff rounds in 1).
          const toSplit = await bill();
          const phones = [...new Set(toSplit.rounds.map((round) => round.orderedBy ?? 0))].sort(
            (a, b) => a - b,
          );
          const split = await createMerchantDiningTableSplit({
            persistence: persistenceOf(server),
            authentication: server.authentication,
            nextReference: fresh,
          })({
            ...as(server),
            command: {
              operationReference: fresh(),
              diningSessionReference: sessionReference,
              mode: "ByRounds",
              people: null,
              rounds: toSplit.rounds.map((round) => ({
                roundNumber: round.roundNumber,
                partNumber: phones.indexOf(round.orderedBy ?? 0) + 1,
              })),
            },
          });
          assert.equal(split.status, "Recorded");
          const mRoundNumber = split.bill.rounds.find(
            (round) => round.orderBatchReference === M.batch.orderBatchReference,
          ).roundNumber;
          const mPart = split.bill.split.parts.find((part) =>
            part.roundNumbers.includes(mRoundNumber),
          );
          assert.deepEqual(mPart.roundNumbers, [mRoundNumber]);
          // v15 batch 9 (original finding L5): T-M's part is what T-M's Order (Orders, Tables)
          // says it owes — its dishes less the discount on them — and the host's part holds the
          // bill's tax rounding, as the host's Order does: one figure per table everywhere.
          const mComps = mergedBill.rounds
            .filter((round) => round.orderReference === mOrder)
            .flatMap((round) => round.items)
            .reduce((sum, item) => sum + BigInt(item.reduction?.amountMinor ?? "0"), 0n);
          assert.equal(
            mPart.amountMinor,
            (BigInt(details[1].lines.totals.total.amountMinor) - mComps).toString(),
          );
          assert.equal(
            split.bill.split.parts
              .filter((part) => part.partNumber !== mPart.partNumber)
              .reduce((sum, part) => sum + BigInt(part.amountMinor), 0n)
              .toString(),
            (
              BigInt(details[0].lines.totals.total.amountMinor) +
              BigInt(details[0].items[0].tableBill.taxRoundingMinor)
            ).toString(),
          );
          const intents = new Map();
          const answer = (request, intent) => ({
            kind: "Snapshot",
            context: request.context,
            providerIntentReference: intent.reference,
            providerTransactionReference: intent.status === "Captured" ? intent.transaction : null,
            paymentMethod: "OnlineCard",
            captureMode: "Automatic",
            status: intent.status,
            requestedAmount: intent.amount,
            authorizedAmount:
              intent.status === "Captured"
                ? intent.amount
                : { amountMinor: 0n, currencyCode: "CAD" },
            capturedAmount:
              intent.status === "Captured"
                ? intent.amount
                : { amountMinor: 0n, currencyCode: "CAD" },
            refundedAmount: { amountMinor: 0n, currencyCode: "CAD" },
            observedAt: new Date().toISOString(),
            evidenceDigest: sha256("intent:" + intent.reference + ":" + intent.status),
          });
          const phone = createDiningTableOnlinePayments({
            scope: ownerScope,
            providerAccountReference: provider,
            environment: "Test",
            provider: {
              async createIntent(request) {
                const intent = intents.get(request.idempotencyKey) ?? {
                  reference: "pi_TESTMERGE" + String(intents.size + 1).padStart(4, "0"),
                  transaction: "ch_TESTMERGE" + String(intents.size + 1).padStart(4, "0"),
                  status: "RequiresCustomerAction",
                  amount: request.amount,
                };
                intents.set(request.idempotencyKey, intent);
                intents.set(intent.reference, intent);
                return answer(request, intent);
              },
              async retrieveIntent(request) {
                return answer(request, intents.get(String(request.providerIntentReference)));
              },
              async cancelIntent(request) {
                const intent = intents.get(String(request.providerIntentReference));
                if (intent.status === "RequiresCustomerAction") intent.status = "Cancelled";
                return answer(request, intent);
              },
            },
            transactions: transactions(),
            now,
            nextReference: fresh,
          });
          const guestAt = (guestSessionReference) => ({
            diningSessionReference: sessionReference,
            guestSessionReference,
            allowed: async () => true,
          });
          const paying = await phone.start(guestAt(mGuest), {
            operationReference: fresh(),
            tip: { kind: "None" },
            partNumber: mPart.partNumber,
          });
          assert.equal(paying.attempt.totalMinor, mPart.amountMinor);
          for (const intent of intents.values()) intent.status = "Captured";
          await phone.refresh(guestAt(mGuest));
          for (const part of split.bill.split.parts.filter(
            (entry) => entry.partNumber !== mPart.partNumber,
          ))
            await settleWith(server, {
              partNumber: part.partNumber,
              tip: { kind: "None" },
              tenderedMinor: "100000",
            });
          const paid = await bill();
          assert.deepEqual(
            [paid.split.paidParts, paid.split.remainingMinor],
            [split.bill.split.parts.length, "0"],
          );
          // The bill's tax rounding as recorded before the payments: rule version 2, every line on
          // the host's Order (append-only; the reports and receipts read this version).
          const recordedRounding = await rows(
            "SELECT DISTINCT a.rule_version::int v,l.order_id::text o FROM rms_ordering.order_tax_rounding_adjustment a JOIN rms_ordering.order_tax_rounding_adjustment_line l ON l.adjustment_id=a.adjustment_id WHERE a.bill_order_id=$1 AND a.version=(SELECT max(version) FROM rms_ordering.order_tax_rounding_adjustment WHERE bill_order_id=$1)",
            [orderReference],
          );
          assert.deepEqual(recordedRounding, [{ v: 2, o: orderReference }]);
          // Each payment line keeps its round's own Order.
          assert.deepEqual(
            (
              await rows(
                "SELECT DISTINCT r.order_id::text o,r.order_batch_id::text b FROM rms_payment.dining_table_settlement_round r JOIN rms_payment.dining_table_settlement s ON s.settlement_id=r.settlement_id WHERE s.order_id=$1 ORDER BY 2",
                [orderReference],
              )
            ).map((row) => [row.o, row.b]),
            [
              [orderReference, R1.batch.orderBatchReference],
              [orderReference, R2.batch.orderBatchReference],
              [mOrder, M.batch.orderBatchReference],
            ].sort((a, b) => (a[1] < b[1] ? -1 : 1)),
          );
          assert.notEqual(owed, "0");
          // Nothing more joins a bill once anything on it was paid (Payment's own rule, under the
          // pilot role).
          await assert.rejects(
            transactions().run((tx) =>
              recordDiningTableBillOrder(tx, scope, {
                operationReference: fresh(),
                billOrderReference: orderReference,
                memberOrderReference: fresh(),
                recordedAt: now(),
              }),
            ),
            { code: "DINING_TABLE_SETTLEMENT_ALREADY_PAID" },
          );
          const closeOrder = async (order) => {
            const progress = await createMerchantDiningOrderProgress({
              persistence: persistenceOf(server),
              locale: "en-CA",
              authentication: server.authentication,
            })({ ...as(server), query: { orderReference: order } });
            return createMerchantDiningOrderCloseCommand({
              persistence: persistenceOf(server),
              authentication: server.authentication,
              resolveConfiguration: createDiningOrderCloseConfiguration({
                ...ownerScope,
                providerAccountReference: provider,
                environment: "Test",
              }),
              newReference: fresh,
              audit: { retentionPolicyCode: "ORDER_AUDIT", retentionPolicyVersion: 1 },
            })({
              ...as(server),
              command: {
                orderReference: order,
                operationReference: fresh(),
                expectedOrderVersion: progress.currentOrderVersion,
                expectedClosureVersion: progress.closureVersion,
                reasonCode: "ORDER_COMPLETED",
              },
            });
          };
          assert.equal((await closeOrder(mOrder)).status, "Committed");
          assert.equal((await closeOrder(orderReference)).status, "Committed");
          assert.equal((await closing(server, "Finalize")).phase, "Closed");
          // b41 (v15 b40 live): paid part by part and closed, both Orders keep the merged bill's
          // round numbers (the paid record and refunds read them), never each Order's own.
          for (const reference of [orderReference, mOrder])
            assert.deepEqual(
              (
                await createPersistentMerchantOrderQueue({
                  persistence: persistenceOf(server),
                  quoteVersion: 1,
                  acceptanceConfigured: true,
                })({
                  sessionCookie: server.sessionCookie,
                  afterOrderReference: null,
                  orderReference: reference,
                })
              ).items[0].tableBill.billRoundNumbers,
              mergedNumbers,
            );
          // Coordinator 2026-10-30: the table paid and closed. A phone of this table and the phone
          // merged in from T-M reload their table page: both are thanked at this table, never
          // asked to join (the real restore handler and guest clients, the pilot API role).
          const tableBootstrap = createCustomerSessionBootstrapHandler({
            allowedOrigin: "https://synthetic-journey.invalid",
            port: createCustomerSessionBootstrapRead({
              scope,
              transactions: transactions(),
              credentials: tablePhone.identity.session.credentials,
              now: () => new Date().toISOString(),
              binding: (transaction) => ({
                validate: async (session, observedAt) =>
                  (await createDiningGuestBindingQuery({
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
                  }))
                    ? "Current"
                    : "Unavailable",
              }),
            }),
          });
          for (const [handler, cookie] of [
            [tableBootstrap, tablePhone.sessionCredential],
            [bootstrap, mHost.sessionCredential],
          ]) {
            setCustomerCsrfCredential("x".repeat(43));
            setCustomerCsrfCredential(null);
            assert.deepEqual(await restoreOnReload(handler, cookie), [
              "settled",
              dining.table.stableLabel,
            ]);
            assert.equal(getMovedTableLabel(), null);
          }
          setCustomerCsrfCredential("x".repeat(43));
          setCustomerCsrfCredential(null);
          // The merged-in table's round is sold on its own Order, once.
          await assertSalesCountEveryRoundOnce();
          return;
        }
        if (ending === "Moved") {
          // TEST-ONLY tables beside the party's: free B and F (with codes), C without a code,
          // D being cleaned, E with another party.
          const fromTable = dining.table.tableReference;
          const tableAt = (n, label, overrides = {}) =>
            createDiningTable({
              ...ownerScope,
              tableReference: id(0x900 + n),
              stableLabel: label,
              areaReference: dining.table.areaReference,
              areaCode: "ROOM",
              capacity: 4,
              accessibilityAttributes: [],
              lifecycle: "Published",
              qrStatus: "Active",
              qrVersion: 1,
              operationalState: "Available",
              blockReasonCode: null,
              activeDiningSessionReference: null,
              aggregateVersion: 1,
              createdAt: time(-minutes(60)),
              observedAt: time(-minutes(60)),
              ...overrides,
            });
          const otherParty = id(0x9e0);
          const seeded = [
            tableAt(1, "T-B"),
            tableAt(2, "T-C", { qrStatus: "Inactive", qrVersion: 0 }),
            tableAt(3, "T-D", {
              operationalState: "TemporarilyBlocked",
              blockReasonCode: "CLEANING",
            }),
            tableAt(4, "T-E", { activeDiningSessionReference: otherParty }),
            tableAt(5, "T-F"),
          ];
          for (const table of seeded)
            await admin.query(
              "INSERT INTO rms_dining.dining_table (table_id,tenant_id,brand_id,store_id,version,table_snapshot,created_at,observed_at) VALUES ($1,$2,$3,$4,1,$5::jsonb,$6,$6)",
              [
                table.tableReference,
                tenant,
                scope.brandReference,
                scope.storeReference,
                JSON.stringify(table),
                table.createdAt,
              ],
            );
          const [B, C, D, E, F] = seeded.map((table) => table.tableReference);
          await admin.query(
            "INSERT INTO rms_dining.dining_session (session_id,tenant_id,brand_id,store_id,table_id,version,phase,session_snapshot,started_at) VALUES ($1,$2,$3,$4,$5,2,'Active',$6::jsonb,$7)",
            [
              otherParty,
              tenant,
              scope.brandReference,
              scope.storeReference,
              E,
              JSON.stringify(
                parseDiningSession({
                  ...dining.session,
                  diningSessionReference: otherParty,
                  tableReference: E,
                  hostParticipantReference: id(0x9e1),
                }),
              ),
              dining.session.startedAt,
            ],
          );
          const tableVersion = async (table) =>
            Number(
              (
                await rows("SELECT version FROM rms_dining.dining_table WHERE table_id=$1", [table])
              )[0].version,
            );
          // TEST-ONLY dining credentials (the pilot's are internal, keyed per environment).
          const joinKey = randomBytes(32);
          const diningCredentials = {
            generateReference: fresh,
            generateJoinCredential: (kind) =>
              kind === "HumanCode"
                ? String(randomInt(0, 1000000)).padStart(6, "0")
                : randomBytes(16).toString("base64url"),
            hashJoinCredential: (kind, value) =>
              createHmac("sha256", joinKey).update(`DiningJoin:${kind}:${value}`).digest("hex"),
            hashOperationIntent: (value) => createHash("sha256").update(value).digest("hex"),
            equals: (a, b) => a === b,
          };
          const move = (who, operationReference, to, versions = {}) =>
            Promise.all([tableVersion(versions.from ?? fromTable), tableVersion(to)]).then(
              ([fromVersion, toVersion]) =>
                createMerchantDiningTableMove({
                  persistence: persistenceOf(who),
                  authentication: who.authentication,
                  newReference: fresh,
                  retentionPolicyCode: "AUDIT_DEFAULT",
                  retentionPolicyVersion: 1,
                  credentials: diningCredentials,
                  pepperVersion: 1,
                })({
                  ...as(who),
                  command: {
                    action: "Move",
                    operationReference,
                    tableReference: versions.from ?? fromTable,
                    expectedTableVersion: versions.fromVersion ?? fromVersion,
                    targetTableReference: to,
                    expectedTargetTableVersion: versions.toVersion ?? toVersion,
                  },
                }),
            );
          // The table's join code, as a table started with one has it (the guests' QR joins renew
          // it). TEST-ONLY code value.
          const joinCode = parseDiningJoinCapability({
            capabilityReference: fresh(),
            purpose: "DiningJoin",
            kind: "HumanCode",
            storeReference: scope.storeReference,
            tableReference: fromTable,
            diningSessionReference: sessionReference,
            selectorHash: diningCredentials.hashJoinCredential("HumanCode", "TEST-CODE"),
            pepperVersion: 1,
            assignmentVersion: dining.session.tableAssignmentVersion,
            generation: 1,
            status: "Active",
            version: 1,
            issuedAt: dining.session.startedAt,
            expiresAt: new Date(Date.parse(dining.session.startedAt) + 15 * 60_000).toISOString(),
            consumedAt: null,
            revokedAt: null,
          });
          await admin.query(
            "INSERT INTO rms_dining.dining_join_capability (capability_id,tenant_id,brand_id,store_id,session_id,version,status,capability_snapshot) VALUES ($1,$2,$3,$4,$5,1,'Active',$6::jsonb)",
            [
              joinCode.capabilityReference,
              tenant,
              scope.brandReference,
              scope.storeReference,
              sessionReference,
              JSON.stringify(joinCode),
            ],
          );
          // A guest scans a table's code and taps "Join this table" (the code it is issued).
          const scanAt = (table, guestSession) =>
            createPostgresDiningQrJoinStore(transactions(), {
              scope: ownerScope,
              credentials: diningCredentials,
              pepperVersion: 1,
              now: () => new Date().toISOString(),
              authorize: async () => true,
              audit: (record) => ({
                auditId: fresh(),
                brandId: scope.brandReference,
                storeId: scope.storeReference,
                actor: { type: "System" },
                actionCode: "DINING_QR_JOIN_ISSUE",
                targetType: "DiningTable",
                targetId: record.tableReference,
                reasonCode: "GUEST_SCANNED_OPEN_TABLE",
                correlationId: record.operationReference,
                occurredAt: record.observedAt,
                sourceChannel: "CUSTOMER_PWA",
                dataClassification: "Restricted",
                retentionPolicyCode: "AUDIT_DEFAULT",
                retentionPolicyVersion: 1,
              }),
            }).issue({
              operationReference: fresh(),
              guestSessionReference: guestSession,
              tableReference: table,
              observedAt: new Date().toISOString(),
            });
          const partyBefore = await rows(
            "SELECT party_size,version FROM rms_dining.dining_session_party_size WHERE session_id=$1 ORDER BY version",
            [sessionReference],
          );
          const fromVersion = await tableVersion(fromTable);

          // ── Two staff move the party at the same moment, to B and to F: one move wins, the
          // other is told the tables changed (never two moves, never a party at two tables).
          const [toB, toF] = [fresh(), fresh()];
          const raced = await Promise.allSettled([
            move(server, toB, B, { fromVersion }),
            move(manager, toF, F, { fromVersion }),
          ]);
          const won = raced.filter((outcome) => outcome.status === "fulfilled");
          assert.equal(won.length, 1, JSON.stringify(raced.map((outcome) => outcome.status)));
          const lost = raced.find((outcome) => outcome.status === "rejected");
          assert.equal(lost?.reason?.code, "DINING_TABLE_MOVE_CHANGED", String(lost?.reason));
          const moved = won[0].value;
          const target = moved.tableReference;
          assert.ok(target === B || target === F);
          const winner = target === B ? toB : toF;
          assert.deepEqual(
            [moved.status, moved.diningSessionReference, moved.fromTableLabel],
            ["Applied", sessionReference, dining.table.stableLabel],
          );
          // The table it left is free and waits for cleaning at once (not only after a retry).
          const leftTable = () =>
            rows(
              "SELECT table_snapshot->>'activeDiningSessionReference' party,table_snapshot->>'operationalState' state,table_snapshot->>'blockReasonCode' reason FROM rms_dining.dining_table WHERE table_id=$1",
              [fromTable],
            );
          assert.deepEqual(await leftTable(), [
            { party: null, state: "TemporarilyBlocked", reason: "CLEANING" },
          ]);
          // The same request again: the same move, nothing recorded twice.
          const again = await move(target === B ? server : manager, winner, target, {
            fromVersion,
            toVersion: 1,
          }).catch((error) => error);
          assert.equal(again.status, "AlreadyApplied", String(again));
          const moves = await rows(
            "SELECT operation_id::text op,source_table_id::text src,target_table_id::text dst,record_json->'audit'->'actor'->>'reference' actor,record_json->'command'->>'expectedSourceTableVersion' sv,record_json->'session'->>'version' version FROM rms_dining.dining_session_move_operation WHERE session_id=$1",
            [sessionReference],
          );
          assert.deepEqual(
            moves.map((row) => [row.op, row.src, row.dst, row.actor, Number(row.sv)]),
            [[winner, fromTable, target, target === B ? id(0x700) : id(0x701), fromVersion]],
          );
          assert.equal(
            (
              await rows(
                "SELECT count(*)::int n FROM platform_audit.audit_record WHERE action_code='DINING_SESSION_MOVE_TABLE' AND target_id=$1",
                [sessionReference],
              )
            )[0].n,
            1,
          );
          // The party (its order, rounds, party size, tea) is the session's: it sits at the
          // target now; the table it left is free and waits for cleaning.
          assert.deepEqual(
            await rows(
              "SELECT table_id::text t,phase FROM rms_dining.dining_session WHERE session_id=$1",
              [sessionReference],
            ),
            [{ t: target, phase: "Active" }],
          );
          assert.deepEqual(
            await rows(
              "SELECT table_snapshot->>'activeDiningSessionReference' party,table_snapshot->>'operationalState' state,table_snapshot->>'blockReasonCode' reason FROM rms_dining.dining_table WHERE table_id=$1",
              [fromTable],
            ),
            [{ party: null, state: "TemporarilyBlocked", reason: "CLEANING" }],
          );
          assert.deepEqual(
            await rows(
              "SELECT party_size,version FROM rms_dining.dining_session_party_size WHERE session_id=$1 ORDER BY version",
              [sessionReference],
            ),
            partyBefore,
          );
          assert.equal(
            (
              await rows(
                "SELECT dining_session_id::text s FROM rms_ordering.order_header WHERE order_id=$1",
                [orderReference],
              )
            )[0].s,
            sessionReference,
          );
          // v15 2026-10-30: the party's join code was reissued for the table it sits at now, linked
          // to the move, so the host's phone (it joined at the old table) can scan the new table's
          // code and join again, as can any phone (no host needed).
          const rescanned = await scanAt(target, fresh());
          assert.equal(rescanned.status, "Issued", JSON.stringify(rescanned));
          assert.deepEqual(
            await rows(
              "SELECT move_operation_id::text m FROM rms_dining.dining_join_regeneration_operation WHERE session_id=$1 AND move_operation_id IS NOT NULL",
              [sessionReference],
            ),
            [{ m: winner }],
          );
          // The kitchen names the table the party came from beside the one it sits at.
          assert.deepEqual(
            await transactions().run(async (tx) => [
              ...(await listDiningSessionTableLabels(tx, scope, [sessionReference])),
              ...(await listDiningSessionMovedFrom(tx, scope, [sessionReference])),
            ]),
            [
              [sessionReference, target === B ? "T-B" : "T-F"],
              [sessionReference, dining.table.stableLabel],
            ],
          );
          // WP-2423 table-move-payment (v15 fabf0261, 2026-11-06): the phone that joined at the
          // old table follows the party. Its binding, named by the code it scanned (the old table)
          // or by the table the party sits at now, is current at the new table, and the round it
          // sends next is prepared there (the guest preparation names the party's current table).
          const binding = (table, purpose = "GuestSessionBinding") =>
            transactions().run((tx) =>
              (purpose === "GuestSessionBinding"
                ? createDiningGuestBindingQuery
                : createDiningParticipantSubmissionQuery)({
                scope,
                now: () => new Date().toISOString(),
                repository: createPostgresDiningGuestBindingStore(
                  { run: (work) => work(tx) },
                  ownerScope,
                ),
              }).resolve({
                purpose,
                diningSessionReference: sessionReference,
                participantReference: id(0x601),
                tableReference: table,
              }),
            );
          assert.equal((await binding(fromTable))?.tableReference, target);
          assert.equal((await binding(target))?.tableReference, target);
          assert.equal(
            (await binding(target, "DiningParticipantSubmission"))?.tableReference,
            target,
          );
          // A table the party never sat at names nothing.
          assert.equal(await binding(target === B ? F : B), null);
          assert.deepEqual(
            await transactions().run((tx) =>
              loadDiningParticipantMove(tx, scope, {
                diningSessionReference: sessionReference,
                participantReference: id(0x601),
              }),
            ),
            { tableLabel: target === B ? "T-B" : "T-F", fromTableLabel: dining.table.stableLabel },
          );

          // v15 2026-10-30, changed by table-move-payment: the phone that joined at the old table
          // reloads the table page. The visit is restored first (the page's CSRF token lives in
          // memory); its binding follows the party, so the restore gives the visit back instead of
          // asking the guest to scan the new table (the real restore handler and the guest app's
          // own restore and table clients, the phone's cookie, the pilot API role).
          const bootstrap = createCustomerSessionBootstrapHandler({
            allowedOrigin: "https://synthetic-journey.invalid",
            port: createCustomerSessionBootstrapRead({
              scope,
              transactions: transactions(),
              credentials: tablePhone.identity.session.credentials,
              now: () => new Date().toISOString(),
              // The pilot's binding: the phone's table (the one it scanned and joined at).
              binding: (transaction) => ({
                validate: async (session, observedAt) =>
                  (await createDiningGuestBindingQuery({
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
                    tableReference: fromTable,
                  }))
                    ? "Current"
                    : "Unavailable",
              }),
            }),
          });
          const restoreOnReload = async () => {
            setCustomerCsrfCredential(null);
            await restoreCustomerSession(async () => {
              const wire = await new Promise((resolve, reject) => {
                const headers = {};
                const response = {
                  statusCode: 0,
                  setHeader: (name, value) => {
                    headers[name.toLowerCase()] = value;
                  },
                  status(code) {
                    this.statusCode = code;
                    return this;
                  },
                  json(body) {
                    resolve({
                      status: this.statusCode,
                      headers: { ...headers, "content-type": "application/json" },
                      body: JSON.stringify(body),
                    });
                    return this;
                  },
                  end() {
                    resolve({ status: this.statusCode, headers, body: null });
                    return this;
                  },
                };
                Promise.resolve(
                  bootstrap(
                    {
                      get: (name) =>
                        ({ "sec-fetch-site": "same-origin", "x-bop-session-bootstrap": "1" })[
                          name.toLowerCase()
                        ],
                      query: {},
                      body: undefined,
                      headers: { cookie: "__Host-bop-guest=" + tablePhone.sessionCredential },
                    },
                    response,
                    reject,
                  ),
                ).catch(reject);
              });
              return new globalThis.Response(wire.body, {
                status: wire.status,
                headers: wire.headers,
              });
            });
            return createHttpDiningSessionClient(async () => {
              throw new Error("the table page reads nothing without the visit's token");
            })
              .load()
              .then(
                () => "loaded",
                (error) => [error.code, error.tableLabel ?? null],
              );
          };
          assert.notEqual((await restoreOnReload())[0], "moved");
          assert.equal(getMovedTableLabel(), null);
          // A new visit (the phone scans the new table's code) has nothing to forget.
          setCustomerCsrfCredential("x".repeat(43));
          assert.equal(getMovedTableLabel(), null);
          setCustomerCsrfCredential(null);

          // ── Refused, with nothing recorded: a table with another party (merging is not
          // offered), one without a code, one being cleaned; and a table checking out.
          const from = { from: target };
          for (const [to, code] of [
            [E, "DINING_TABLE_MOVE_TARGET_OCCUPIED"],
            [C, "DINING_TABLE_MOVE_TARGET_NO_CODE"],
            [D, "DINING_TABLE_MOVE_TARGET_UNAVAILABLE"],
          ])
            await assert.rejects(move(server, fresh(), to, from), { code });
          assert.equal((await closing(server, "Begin")).phase, "Closing");
          const other = target === B ? F : B;
          await assert.rejects(move(server, fresh(), other, from), {
            code: "DINING_TABLE_MOVE_CHECKING_OUT",
          });
          // Back to ordering: the party goes on, pays and its table closes (below, as usual).
          assert.equal((await closing(server, "Cancel")).phase, "Active");

          // ── v15 2026-10-30: moved back to the first table (A to B and back to A) once it is
          // cleaned. The host's phone (it joined at A before) follows the party back to A; the
          // move it was last told about came from the other table (never "from A to A"); a scan
          // of A's code still joins a phone.
          const cleanedVersion = await tableVersion(fromTable);
          await createMerchantDiningTableCommand({
            persistence: persistenceOf(server),
            authentication: server.authentication,
            newReference: fresh,
            retentionPolicyCode: "AUDIT_DEFAULT",
            retentionPolicyVersion: 1,
          })({
            ...as(server),
            command: {
              action: "ClearBlock",
              tableReference: fromTable,
              expectedAggregateVersion: cleanedVersion,
              operationReference: fresh(),
              reasonCode: null,
            },
          });
          const back = await move(server, fresh(), fromTable, from);
          assert.equal(back.tableLabel, dining.table.stableLabel);
          assert.deepEqual(
            await transactions().run((tx) =>
              loadDiningParticipantMove(tx, scope, {
                diningSessionReference: sessionReference,
                participantReference: id(0x601),
              }),
            ),
            { tableLabel: dining.table.stableLabel, fromTableLabel: target === B ? "T-B" : "T-F" },
          );
          assert.equal((await binding(fromTable))?.tableReference, fromTable);
          const rejoined = await scanAt(fromTable, fresh());
          assert.equal(rejoined.status, "Issued", JSON.stringify(rejoined));
          assert.equal(
            (
              await rows(
                "SELECT count(*)::int n FROM rms_dining.dining_session_move_operation WHERE session_id=$1",
                [sessionReference],
              )
            )[0].n,
            2,
          );
          // The move record is append-only: the pilot role can't change it (and nothing does).
          const changed = await transactions({ guc: true })
            .run((tx) =>
              tx.query(
                "UPDATE rms_dining.dining_session_move_operation SET occurred_at=occurred_at WHERE session_id=$1",
                [sessionReference],
              ),
            )
            .then(
              (result) => result.rowCount,
              (error) => String(error),
            );
          assert.ok(
            changed === 0 || /permission denied/u.test(String(changed)),
            "the move record changed: " + String(changed),
          );
        }
        // The Comped ending keeps round 2 on the bill: its one dish is comped instead (v15 case).
        if (
          ending !== "Comped" &&
          !ending.startsWith("CompCents") &&
          !ending.startsWith("TaxRounding") &&
          !ending.startsWith("MemberPoints")
        ) {
          const removeOperation = fresh();
          const beforeRemoval = await versionNow();
          // v15 b19 (DEC-TAX-WHOLE-RECEIPT): the Order's bill with round 2, before it comes off.
          billBeforeRemovalMinor = BigInt((await orderDetail()).items[0].tableBill.totalMinor);
          // Without the cancel permission nothing is written.
          const outsider = await seedMerchantAcceptanceSession({
            admin,
            runner: transactions(),
            scope: ownerScope,
            actor: id(0x702),
            at: now(),
            extraPermissions: ["dining.operate"],
            referencePrefix: "01909964",
            sessionReferencePrefix: "01909963",
          });
          await assert.rejects(
            removal(outsider, { expectedOrderVersion: beforeRemoval, operationReference: fresh() }),
            { code: "UNPAID_ITEM_REMOVAL_PERMISSION_DENIED" },
          );
          // A stale Order version is refused.
          await assert.rejects(
            removal(server, {
              expectedOrderVersion: beforeRemoval - 1,
              operationReference: fresh(),
            }),
            { code: "UNPAID_ITEM_REMOVAL_VERSION_CONFLICT" },
          );
          // v15 b20 (DEC-TAX-WHOLE-RECEIPT): the button's amount, worked out on the whole bill,
          // with the command's permission and version checks and nothing recorded.
          await assert.rejects(removalPreview(outsider, { expectedOrderVersion: beforeRemoval }), {
            code: "UNPAID_ITEM_REMOVAL_PERMISSION_DENIED",
          });
          await assert.rejects(
            removalPreview(server, { expectedOrderVersion: beforeRemoval - 1 }),
            {
              code: "UNPAID_ITEM_REMOVAL_VERSION_CONFLICT",
            },
          );
          const previewed = await removalPreview(server, { expectedOrderVersion: beforeRemoval });
          assert.equal(previewed.status, "Preview");
          assert.equal(await versionNow(), beforeRemoval);
          const removed = await removal(server, {
            expectedOrderVersion: beforeRemoval,
            operationReference: removeOperation,
          });
          assert.equal(removed.status, "Removed");
          assert.equal(removed.cancelledOrderVersion, beforeRemoval + 1);
          // The same command again returns that removal; nothing is written twice.
          assert.equal(
            (
              await removal(server, {
                expectedOrderVersion: beforeRemoval,
                operationReference: removeOperation,
              })
            ).status,
            "AlreadyRemoved",
          );
          assert.deepEqual(
            await rows(
              "SELECT basis,reason_code,actor_id::text AS actor,payment_disposition_id,refund_request_id FROM rms_ordering.order_item_staff_cancellation WHERE order_id=$1",
              [orderReference],
            ),
            [
              {
                basis: "PayLater",
                reason_code: removalReason,
                actor: id(0x700),
                payment_disposition_id: null,
                refund_request_id: null,
              },
            ],
          );
          assert.equal(
            (
              await rows(
                "SELECT count(*)::int AS n FROM rms_ordering.order_revision WHERE order_id=$1 AND version=$2 AND kind='StaffItemCancellation'",
                [orderReference, beforeRemoval + 1],
              )
            )[0].n,
            1,
          );
          assert.equal(
            (
              await rows(
                "SELECT count(*)::int AS n FROM platform_audit.audit_record WHERE action_code='ORDER_ITEMS_REMOVED_FROM_UNPAID_BILL'",
              )
            )[0].n,
            1,
          );
          // The Order's detail says what came off as what the bill went down by, to the cent.
          const afterRemoval = (await orderDetail()).items[0].tableBill;
          assert.equal(
            afterRemoval.removedMinor,
            (billBeforeRemovalMinor - BigInt(afterRemoval.totalMinor)).toString(),
          );
          // v15 b20: and the button named exactly that (a dish's own price can be a cent more).
          assert.equal(previewed.totalMinor, afterRemoval.removedMinor);
          // Two $12.50 rounds at 13%: each dish is $14.13, the bill $28.25, so it goes down $14.12.
          if (billBeforeRemovalMinor === 2825n && items2[0].pricing.total.amountMinor === 1413n)
            assert.equal(previewed.totalMinor, "1412");
          // Once removed, the preview of the same dishes is refused as the round changed.
          await assert.rejects(removalPreview(server, { expectedOrderVersion: beforeRemoval + 1 }));
        }
        // Round 2's only dish came off: the whole round is off the bill (it owes nothing).
        assert.equal(items2.length, 1);
        const removedMinor =
          ending === "Comped" ||
          ending.startsWith("CompCents") ||
          ending.startsWith("TaxRounding") ||
          ending.startsWith("MemberPoints")
            ? 0n
            : items2[0].pricing.total.amountMinor;
        // Paying before checkout started is refused: rounds can still be added.
        await assert.rejects(settleWith(server, {}), { code: "TABLE_CHECKOUT_NOT_STARTED" });
        // Checkout starts again with round 2 on the table.
        const begun = await closing(server, "Begin");
        assert.equal(begun.phase, "Closing");

        // The bill: round 1 owed with its items, before tax, tax and total; round 2 owes nothing.
        const round1Minor = items1.reduce((sum, item) => sum + item.pricing.total.amountMinor, 0n);
        const round2Minor =
          items2.reduce((sum, item) => sum + item.pricing.total.amountMinor, 0n) - removedMinor;
        if (
          ending !== "Comped" &&
          !ending.startsWith("CompCents") &&
          !ending.startsWith("TaxRounding") &&
          !ending.startsWith("MemberPoints")
        )
          assert.equal(round2Minor, 0n);
        const open = await bill();
        assert.equal(open.paymentTiming, "PayLater");
        assert.equal(open.sessionPhase, "Closing");
        assert.equal(open.consistent, true);
        // v15 b16: two $12.50 rounds were each charged $1.63; the whole bill's tax is $3.25, so
        // the bill's tax rounding (−$0.01) is on round 2, and at $3.80 a round the +$0.01 is too
        // (b28: on the last round, so round 1 keeps what it was charged; it was round 1 before).
        const [rounding1, rounding2] =
          centsPrice.unitPriceMinor === 380n
            ? [0n, 1n]
            : ending.startsWith("CompCents") && ending !== "CompCentsLine"
              ? [0n, -1n]
              : [0n, 0n];
        assert.deepEqual(
          open.rounds.map((round) => [round.roundNumber, round.totalMinor, round.paid]),
          [
            [1, (round1Minor + rounding1).toString(), false],
            [2, (round2Minor + rounding2).toString(), false],
          ],
        );
        // b25 (live24): round 2 taken off whole names its dish (not charged) instead of an empty
        // "Round 2 $0.00"; a comped dish stays among the charged items instead.
        assert.deepEqual(open.rounds[0].takenOffDishes, []);
        assert.deepEqual(
          open.rounds[1].takenOffDishes.map((dish) => [dish.orderItemReference, dish.quantity]),
          removedMinor === 0n
            ? []
            : [[String(items2[0].orderItemReference), items2[0].quantity ?? 1]],
        );
        if (removedMinor !== 0n) {
          assert.deepEqual(open.rounds[1].items, []);
          assert.equal(typeof open.rounds[1].takenOffDishes[0].displayName, "string");
          assert.ok(open.rounds[1].takenOffDishes[0].displayName.length > 0);
          // b40: staff read why, as the guest does: sold out says so, any other reason does not.
          assert.equal(
            open.rounds[1].takenOffDishes[0].soldOut,
            removalReason === "SOLD_OUT" ? true : undefined,
          );
          // The same on Orders and the table's rounds (the order queue's detail).
          const queued = await createPersistentMerchantOrderQueue({
            persistence: persistenceOf(server),
            quoteVersion: 1,
            acceptanceConfigured: true,
          })({ sessionCookie: server.sessionCookie, afterOrderReference: null, orderReference });
          const round2 = queued.items
            .flatMap((order) => order.batches)
            .find((batch) => batch.orderBatchReference === R2.batch.orderBatchReference);
          assert.deepEqual(
            round2?.unpaidSoldOutItems,
            removalReason === "SOLD_OUT" ? [String(items2[0].orderItemReference)] : [],
          );
        }
        assert.equal(
          open.owed.totalMinor,
          (round1Minor + round2Minor + rounding1 + rounding2).toString(),
        );
        assert.equal(open.settlement, null);
        const orderVersion = Number(
          (
            await rows(
              "SELECT max(version)::int AS version FROM rms_ordering.order_revision WHERE order_id=$1",
              [orderReference],
            )
          )[0].version,
        );
        // "Left without paying" is a manager's decision; a server is refused, nothing written.
        await assert.rejects(departure(server, orderVersion), {
          code: "UNPAID_DEPARTURE_PERMISSION_DENIED",
        });
        // v25: approving refunds is not what allows it; the write-off permission alone is enough.
        const refundApprover = await seedMerchantAcceptanceSession({
          admin,
          runner: transactions(),
          scope: ownerScope,
          actor: id(0x7a1),
          at: now(),
          extraPermissions: [...staffPermissions, "payment.refund.approve"],
          referencePrefix: "01909962",
          sessionReferencePrefix: "01909961",
        });
        await assert.rejects(departure(refundApprover, orderVersion), {
          code: "UNPAID_DEPARTURE_PERMISSION_DENIED",
        });
        const nightManager = await seedMerchantAcceptanceSession({
          admin,
          runner: transactions(),
          scope: ownerScope,
          actor: id(0x7a2),
          at: now(),
          extraPermissions: [...staffPermissions, "ordering.order.write_off"],
          referencePrefix: "01909960",
          sessionReferencePrefix: "0190995f",
        });
        // A manager can't write off a table whose dishes are not all served or resolved yet.
        await assert.rejects(departure(nightManager, orderVersion), (error) => {
          assert.equal(error.code, "UNPAID_DEPARTURE_NOT_READY");
          assert.ok(error.reasons.includes("EXECUTION_NOT_FINAL"), String(error.reasons));
          return true;
        });
        assert.deepEqual(
          await rows("SELECT 1 FROM rms_payment.order_unpaid_write_off WHERE order_id=$1", [
            orderReference,
          ]),
          [],
        );
        /**
         * The guests left without paying. The kitchen makes and staff serve round 1 (round 2 came
         * off the bill), a manager records the departure — Payment writes off exactly what is owed
         * and the Order closes on it — the bill and the close check say so, and the table closes
         * and waits for cleaning. The table can never be paid as well (2000_101).
         */
        /**
         * The kitchen makes round 1 (accepts, starts and completes each dish through the pilot
         * kitchen lifecycle) and staff serve it; round 2 came off the bill. Returns the progress.
         */
        async function cookAndServeRound1(
          rounds = [{ c: c1, event: event1, batch: R1.batch, items: items1 }],
          options = {},
        ) {
          for (const round of rounds) {
            if (options.notPrepared) {
              // WP-2423 item 8 ⑦: a round of dishes the kitchen does not prepare has no kitchen
              // source (its kitchen work is nothing), so no ticket, nothing to cook or serve.
              await assert.rejects(
                transactions().run((tx) =>
                  createPostgresOrderKitchenSourceStore({
                    ...scope,
                    quoteVersion: 1,
                    sha256,
                    authorize: async () => true,
                    notPrepared: async (transaction, round) =>
                      new Set(
                        (
                          await loadKitchenBatchPreparationDecision(
                            transaction,
                            scope,
                            round.orderBatchReference,
                          )
                        )?.notPreparedOrderItemReferences ?? [],
                      ),
                  }).resolve({
                    transaction: tx,
                    query: {
                      brandReference: scope.brandReference,
                      storeReference: scope.storeReference,
                      orderReference: round.orderReference ?? orderReference,
                      orderBatchReference: String(round.c.orderBatchReference),
                      confirmationReference: String(round.c.confirmationReference),
                      sourceEventReference: round.event.eventId,
                      sourceAggregateVersion: round.event.aggregateVersion,
                      sourceSnapshotDigest: String(round.c.sourceSnapshotDigest),
                      observedAt: now(),
                    },
                  }),
                ),
                { code: "ORDER_KITCHEN_SOURCE_NOTHING_TO_PREPARE" },
              );
              continue;
            }
            // ── Kitchen: round 1's ticket, one queued work item per dish (test-only owner seed, as
            // the dine-in item cancellation acceptance seeds it), whose source evidence is the real
            // Ordering kitchen source of the pay-later round as it is now.
            const sourceQuery = {
              brandReference: scope.brandReference,
              storeReference: scope.storeReference,
              orderReference: round.orderReference ?? orderReference,
              orderBatchReference: String(round.c.orderBatchReference),
              confirmationReference: String(round.c.confirmationReference),
              sourceEventReference: round.event.eventId,
              sourceAggregateVersion: round.event.aggregateVersion,
              sourceSnapshotDigest: String(round.c.sourceSnapshotDigest),
            };
            const sourceStore = createPostgresOrderKitchenSourceStore({
              ...scope,
              quoteVersion: 1,
              sha256,
              authorize: async () => true,
            });
            const issued = await transactions().run((tx) =>
              sourceStore.resolve({
                transaction: tx,
                query: { ...sourceQuery, observedAt: now() },
              }),
            );
            assert.ok(issued);
            const kitchenAt = now();
            const ticket = fresh(),
              evidence = fresh(),
              plan = fresh(),
              correlation = fresh();
            await admin.query(
              "INSERT INTO rms_kitchen.kitchen_ticket (kitchen_ticket_id,brand_id,store_id,order_id,order_batch_id,confirmation_id,consumer_name,consumer_version,source_event_id,source_aggregate_version,source_snapshot_digest,confirmed_at,correlation_id,semantic_event_binding_digest,source_evidence_id,source_evidence_version,source_evidence_digest,source_evidence_captured_at,work_plan_id,work_plan_version,work_plan_digest,work_plan_generated_at,aggregate_version,status,created_by_actor_type,updated_by_actor_type,created_at,updated_at) VALUES ($1,$2,$3,$4,$5,$6,'kitchen.confirmed-order:v1',1,$7,$17,$8,$9,$10,$11,$12,1,$13,$9,$15,1,$16,$14,1,'Open','System','System',$14,$14)",
              [
                ticket,
                scope.brandReference,
                scope.storeReference,
                round.orderReference ?? orderReference,
                round.batch.orderBatchReference,
                String(round.c.confirmationReference),
                round.event.eventId,
                String(round.c.sourceSnapshotDigest),
                String(round.c.confirmedAt),
                correlation,
                sha256("binding:" + ticket),
                evidence,
                issued.evidenceDigest,
                kitchenAt,
                plan,
                sha256("plan:" + ticket),
                round.event.aggregateVersion,
              ],
            );
            const workItems = round.items.map(() => fresh());
            for (const [j, item] of round.items.entries())
              await admin.query(
                "INSERT INTO rms_kitchen.kitchen_work_item (kitchen_work_item_id,brand_id,store_id,kitchen_ticket_id,order_id,order_batch_id,order_item_id,source_evidence_id,work_plan_id,source_item_ordinal,split_ordinal,version,status,required_quantity,completed_quantity,product_id,product_version_id,sku_id,menu_version_id,localized_display_names_json,selected_options_json,source_line_digest,station_id,routing_rule_id,routing_rule_version,routing_rule_digest,preparation_id,preparation_version,preparation_digest,preparation_instructions_json,execution_snapshot_digest,created_by_actor_type,updated_by_actor_type,created_at,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,1,1,'Queued',$11,0,$12,$13,$14,$15,$16::jsonb,'[]'::jsonb,$17,$18,$19,1,$20,$21,1,$22,$23::jsonb,$24,'System','System',$25,$25)",
                [
                  workItems[j],
                  scope.brandReference,
                  scope.storeReference,
                  ticket,
                  round.orderReference ?? orderReference,
                  round.batch.orderBatchReference,
                  String(item.orderItemReference),
                  evidence,
                  plan,
                  j + 1,
                  item.quantity,
                  fresh(),
                  fresh(),
                  fresh(),
                  fresh(),
                  JSON.stringify({ "en-CA": "Synthetic dish " + (j + 1) }),
                  sha256("line:" + j),
                  fresh(),
                  fresh(),
                  sha256("routing"),
                  fresh(),
                  sha256("preparation"),
                  JSON.stringify(["Synthetic preparation"]),
                  sha256("execution:" + j),
                  kitchenAt,
                ],
              );
            if (options.queuedOnly) return;
            // ── The kitchen accepts, starts and completes each dish (the pilot kitchen lifecycle,
            // its current-source check over the real Ordering kitchen source); synthetic admission
            // and Expo decisions, as in the pilot kitchen command.
            const issuedSourceIsCurrent = async (tx) =>
              (
                await sourceStore.resolveIssued({
                  transaction: tx,
                  query: { ...sourceQuery, observedAt: new Date().toISOString() },
                })
              ).evidenceDigest === issued.evidenceDigest;
            const kitchenReferences = {
              next: fresh,
              derive(purpose, identity) {
                const digest = createHash("sha256")
                  .update(purpose + identity)
                  .digest("hex");
                return (
                  "0190abcf-" +
                  digest.slice(0, 4) +
                  "-7" +
                  digest.slice(4, 7) +
                  "-8" +
                  digest.slice(7, 10) +
                  "-" +
                  digest.slice(10, 22)
                );
              },
            };
            const cook = id(0x720);
            let active = null;
            const kitchenRunner = transactions({ guc: true });
            const kitchen = createKitchenWorkLifecycleService({
              trustedContext: {
                resolveAuthority: async () => ({
                  actorReference: cook,
                  brandReference: scope.brandReference,
                  storeReference: scope.storeReference,
                  observedAt: new Date().toISOString(),
                }),
              },
              correlationContext: { resolve: async () => ({ correlationReference: correlation }) },
              authorization: { authorize: async () => true },
              transactions: { withTransaction: (work) => kitchenRunner.run(work) },
              tenantContext: { install: async () => undefined },
              idempotency: {
                acquireFence: async ({ transaction, idempotencyKey }) => {
                  await transaction.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
                    scope.brandReference + ":" + scope.storeReference + ":" + idempotencyKey,
                  ]);
                },
              },
              repository: createPostgresKitchenWorkLifecycleStore({
                brandReference: scope.brandReference,
                storeReference: scope.storeReference,
                references: kitchenReferences,
                digests: { sha256 },
                authorize: async () => true,
                validateCurrentSource: (transaction) => issuedSourceIsCurrent(transaction),
              }),
              references: kitchenReferences,
              digests: { sha256 },
              clock: { now: () => new Date().toISOString() },
              admission: {
                resolve: async ({ command, acceptedOperationReference }) => ({
                  decisionReference: fresh(),
                  decisionVersion: 1,
                  decisionDigest: sha256("synthetic admission"),
                  producerContractVersion: 1,
                  actorReference: command.actorReference,
                  brandReference: scope.brandReference,
                  storeReference: scope.storeReference,
                  ticketReference: command.ticketReference,
                  workItemReference: command.workItemReference,
                  acceptedOperationReference,
                  ticketVersion: BigInt(command.expectedTicketVersion),
                  workItemVersion: BigInt(command.expectedWorkItemVersion),
                  action: "StartKitchenWorkItem",
                  purpose: "KitchenWorkExecution",
                  outcome: "Allowed",
                  evaluatedAt: new Date().toISOString(),
                  validUntil: new Date(Date.now() + minutes(60)).toISOString(),
                }),
              },
              expo: {
                resolve: async () => ({
                  decisionReference: fresh(),
                  decisionVersion: 1,
                  decisionDigest: sha256("synthetic Expo"),
                  producerContractVersion: 1,
                  brandReference: scope.brandReference,
                  storeReference: scope.storeReference,
                  purpose: "KitchenReadiness",
                  mode: "Disabled",
                  evaluatedAt: new Date().toISOString(),
                  validUntil: new Date(Date.now() + minutes(60)).toISOString(),
                }),
              },
            });
            for (const [j, item] of round.items.entries()) {
              const step = async (action, extra = {}) => {
                const [versions] = await rows(
                  "SELECT t.aggregate_version::text AS ticket,w.version::text AS item FROM rms_kitchen.kitchen_ticket t JOIN rms_kitchen.kitchen_work_item w ON w.kitchen_ticket_id=t.kitchen_ticket_id WHERE w.kitchen_work_item_id=$1",
                  [workItems[j]],
                );
                active = {
                  action,
                  idempotencyKey: "pay-later-write-off-" + workItems[j] + "-" + action,
                  actorReference: cook,
                  brandReference: scope.brandReference,
                  storeReference: scope.storeReference,
                  ticketReference: ticket,
                  workItemReference: workItems[j],
                  orderItemReference: String(item.orderItemReference),
                  expectedTicketVersion: versions.ticket,
                  expectedWorkItemVersion: versions.item,
                  correlationReference: correlation,
                  ...extra,
                };
                return kitchen.execute(active);
              };
              assert.equal((await step("AcceptKitchenWorkItem")).outcome, "Accepted");
              assert.equal((await step("StartKitchenWorkItem")).outcome, "Started");
              assert.match(
                (await step("CompleteKitchenWorkItem", { quantityDelta: item.quantity })).outcome,
                /^Completed/u,
              );
            }
            void active;
          }
          // Inventory uses the dishes from the Kitchen lifecycle Events (as the pilot consumers do).
          // WP-2423 item 8 ⑨: the rounds of one Order (a merged table's round is of its own).
          const cooked = rounds[0]?.orderReference ?? orderReference;
          const consume = createKitchenInventoryConsumption({
            scope: ownerScope,
            nextReference: fresh,
            authorize: async () => true,
            retentionPolicy: { code: "AUDIT_DEFAULT", version: 1 },
          });
          for (const event of await rows(
            "SELECT event_id::text AS id FROM platform_eventing.outbox_event WHERE event_type IN ('KitchenWorkStarted','KitchenItemCompleted') AND payload_json->>'orderReference'=$1 ORDER BY occurred_at,event_id",
            [cooked],
          ))
            await transactions({ guc: true }).run(async (tx) =>
              consume(tx, await loadOutboxEnvelope(tx, event.id)),
            );

          // ── Staff serve round 1 while the table is checking out.
          const progress = () =>
            createMerchantDiningOrderProgress({
              persistence: persistenceOf(server),
              locale: "en-CA",
              authentication: server.authentication,
            })({ ...as(server), query: { orderReference: cooked } });
          const ready = await progress();
          const serve = createMerchantDiningServeCommand({
            persistence: persistenceOf(server),
            authentication: server.authentication,
            reference: fresh,
            audit: {
              reasonCode: "DINING_ITEM_SERVED",
              retentionPolicyCode: "AUDIT_DEFAULT",
              retentionPolicyVersion: 1,
            },
          });
          for (const item of options.notPrepared ? [] : rounds.flatMap((round) => round.items))
            await serve({
              ...as(server),
              command: {
                operationReference: fresh(),
                orderReference: cooked,
                orderItemReference: String(item.orderItemReference),
                quantity: item.quantity,
                expectedOrderVersion: ready.currentOrderVersion,
                expectedItemServiceVersion: 0,
                expectedSessionVersion: ready.sessionVersion,
                expectedTableAssignmentVersion: ready.tableAssignmentVersion,
              },
            });
          const served = await progress();
          if (
            ending !== "Comped" &&
            !ending.startsWith("CompCents") &&
            !ending.startsWith("TaxRounding") &&
            !ending.startsWith("MemberPoints") &&
            ending !== "Merged" &&
            ending !== "MergedCompCent" &&
            cooked === orderReference
          ) {
            // Round 1 served; round 2's dishes, taken off the bill before the table paid, are cancelled.
            assert.deepEqual(
              served.items.map((item) => [item.batchSequence, item.phase]),
              [
                [1, "Fulfilled"],
                [2, "Cancelled"],
              ],
            );
          }
          return served;
        }
        async function writtenOffEnding() {
          const served = await cookAndServeRound1();

          // A write-off is exactly what is owed (Payment's own check), never a guess.
          await assert.rejects(
            admin.query(
              "INSERT INTO rms_payment.order_unpaid_write_off (write_off_id,tenant_id,brand_id,store_id,operation_id,dining_session_id,order_id,order_version,order_checkpoint,reason_code,currency_code,priced_order_total_minor,captured_order_allocation_minor,written_off_minor,requested_by_actor_id,approved_by_actor_id,order_evidence_digest,payment_evidence_digest,decided_at,audit_id) VALUES ($1,$2,$3,$4,$5,$6,$7,2,$8,'GUEST_LEFT_UNPAID','CAD',1000,0,999,$9,$9,$10,$10,now(),$11)",
              [
                fresh(),
                tenant,
                scope.brandReference,
                scope.storeReference,
                fresh(),
                sessionReference,
                orderReference,
                fresh(),
                id(0x701),
                "sha256:" + "b".repeat(64),
                fresh(),
              ],
            ),
            /order_unpaid_write_off_amount/u,
          );

          // ── The guests left without paying: the manager records it; Payment writes off what is
          // owed and the Order closes on it.
          const left = await departure(manager, served.currentOrderVersion);
          assert.ok(left);
          const [writeOff] = await rows(
            "SELECT written_off_minor::text AS amount,approved_by_actor_id::text AS manager FROM rms_payment.order_unpaid_write_off WHERE order_id=$1",
            [orderReference],
          );
          assert.deepEqual(writeOff, { amount: round1Minor.toString(), manager: id(0x701) });
          // The day's sales ledger keeps it on its own line (decision 4): never collected.
          const day = await transactions().run((tx) =>
            createPostgresStoreSalesPaymentLedger({
              scope: { ...ownerScope, providerAccountReference: provider, environment: "Test" },
              authorize: async () => true,
            })(tx, {
              startsAt: time(-minutes(120)),
              endsAt: new Date(Date.now() + 1000).toISOString(),
              observedAt: new Date(Date.now() + 1000).toISOString(),
            }),
          );
          assert.deepEqual(
            day.unpaidWriteOffs.map((entry) => [entry.orderReference, entry.amountMinor]),
            [[orderReference, round1Minor]],
          );
          assert.equal(day.settlement.cashTaken.count, 0);
          // The bill says written off and takes no payment.
          const afterBill = await bill();
          assert.deepEqual(afterBill.writeOff, {
            amountMinor: round1Minor.toString(),
            decidedAt: afterBill.writeOff?.decidedAt,
          });
          assert.equal(afterBill.settlement, null);
          await assert.rejects(settleWith(server, {}), { code: "TABLE_CHECKOUT_ALREADY_PAID" });
          // Nor can a payment be recorded for it directly (2000_101).
          await assert.rejects(
            admin.query(
              "INSERT INTO rms_payment.dining_table_settlement (settlement_id,tenant_id,brand_id,store_id,operation_id,intent_digest,dining_session_id,order_id,method,rounds_minor,tip_minor,rounding_minor,total_minor,currency_code,payment_environment,recording_reason,taken_at,recorded_at,actor_id,audit_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'CardMachine',100,0,0,100,'CAD','Test','AtTable',date_trunc('milliseconds',now()),date_trunc('milliseconds',now()),$9,$10)",
              [
                fresh(),
                tenant,
                scope.brandReference,
                scope.storeReference,
                fresh(),
                "sha256:" + "c".repeat(64),
                sessionReference,
                orderReference,
                id(0x700),
                fresh(),
              ],
            ),
            /written off/u,
          );
          // The close check no longer says the table hasn't paid: nothing stops it from closing.
          const closePlan = await createMerchantDiningTableClosePlan({
            persistence: persistenceOf(manager),
            authentication: manager.authentication,
            resolveRefundConfiguration: async () => ({
              providerAccountReference: provider,
              environment: "Test",
            }),
          })({
            ...as(manager),
            query: { orderReference, diningSessionReference: sessionReference },
          });
          assert.deepEqual(closePlan.closeBlockers, []);
          // ── The table closes and waits for cleaning.
          assert.equal((await closing(manager, "Finalize")).phase, "Closed");
          const [table] = await rows(
            "SELECT t.table_snapshot->>'operationalState' AS state,t.table_snapshot->>'blockReasonCode' AS reason FROM rms_dining.dining_table t JOIN rms_dining.dining_session s ON s.table_id=t.table_id WHERE s.session_id=$1",
            [sessionReference],
          );
          assert.deepEqual(table, { state: "TemporarilyBlocked", reason: "CLEANING" });
          // Batch 55 review (v15 b54, order 59): a guest at this table who reloads is told staff
          // closed the bill and nothing was paid, never given receipt access (a written-off bill
          // has no receipt). The real visit restore, as the pilot API role, reading Payment's
          // write-off through its own store.
          const restored = await createCustomerSessionBootstrapRead({
            scope,
            transactions: transactions(),
            credentials: tablePhone.identity.session.credentials,
            now: () => new Date().toISOString(),
            binding: () => ({ validate: async () => "Unavailable" }),
            publicProfile: {
              binding: {
                ...ownerScope,
                validUntil: new Date(Date.now() + 3_600_000).toISOString(),
              },
              authorize: async () => true,
            },
          }).readSettledTable(tablePhone.sessionCredential);
          assert.equal(restored?.closedByStaff, "Nothing");
          assert.equal("csrfToken" in (restored ?? {}), false);
        }
        /**
         * S4: the guest pays the whole table on their phone. The Provider is a test-only stand-in
         * (Stripe's normalized answers; the test decides each outcome); everything else is the
         * real composition under the restricted role.
         */
        const comp = (who, command) =>
          createMerchantDiningItemComp({
            persistence: persistenceOf(who),
            authentication: who.authentication,
            nextReference: fresh,
            installContext: async (tx, selected) => {
              await tx.query(
                "SELECT set_config('bop.tenant_id',$1,true),set_config('bop.brand_id',$2,true),set_config('bop.store_id',$3,true)",
                [selected.tenantReference, selected.brandReference, selected.storeReference],
              );
            },
          })({
            ...as(who),
            command: {
              orderReference,
              orderItemReferences: [String(items1[0].orderItemReference)],
              kind: "Comp",
              percent: null,
              amountOffMinor: null,
              reasonCode: "QUALITY",
              operationReference: fresh(),
              ...command,
            },
          });
        const price = (item) => ({
          net: item.pricing.subtotal.amountMinor - item.pricing.discount.amountMinor,
          tax: item.pricing.tax.amountMinor,
          fee: item.pricing.fee.amountMinor,
          total: item.pricing.total.amountMinor,
          subtotal: item.pricing.subtotal.amountMinor,
        });
        /** The day's sales reports from the same sources and composition the reports page uses. */
        // Function declarations (hoisted): the merged table's journey ends earlier in this block.
        function salesReport() {
          return transactions().run(async (tx) => {
            const window = {
              startsAt: time(-minutes(120)),
              endsAt: new Date(Date.now() + 1000).toISOString(),
            };
            const sources = await loadStoreSalesReportSources(tx, {
              scope: ownerScope,
              configuration: { providerAccountReference: provider, environment: "Test" },
              window,
              observedAt: new Date(Date.now() + 1000).toISOString(),
              locale: "en-CA",
              authorize: async () => true,
            });
            return computeStoreSalesReport({
              storeLabel: "Synthetic Store",
              timeZone: "America/Toronto",
              days: [
                {
                  businessDate: "2026-10-27",
                  ...window,
                  timeZone: "America/Toronto",
                  status: "Open",
                },
              ],
              payments: sources.ledger.payments,
              refundedPayments: sources.ledger.refundedPayments,
              refunds: sources.ledger.refunds,
              settlement: sources.ledger.settlement,
              unresolvedOnlineRefundCount: sources.ledger.unresolvedOnlineRefundCount,
              unpaidWriteOffs: sources.ledger.unpaidWriteOffs,
              orders: sources.orders,
              priceReductions: sources.priceReductions,
              mayExport: true,
              generatedAt: new Date().toISOString(),
            });
          });
        }
        /**
         * v15 2026-10-30 (the reported books gap): every round a table paid counts once in the day's
         * sales and tax, however it paid — whole, split evenly or by rounds, across cash, card
         * machine and phone, merged or comped — so net sales, service charges and tax are exactly
         * what the table bills took for their rounds, nothing is left unmatched, and the money
         * still agrees with the day-end settlement.
         */
        async function assertSalesCountEveryRoundOnce() {
          const report = await salesReport();
          const [paid] = await rows(
            "SELECT coalesce(sum(rounds_minor),0)::text AS rounds FROM rms_payment.dining_table_settlement",
          );
          const s = report.summary;
          assert.deepEqual(
            {
              unmatched: s.unmatchedMinor,
              sold: (
                BigInt(s.netSalesMinor) +
                BigInt(s.serviceChargesMinor) +
                BigInt(s.taxMinor)
              ).toString(),
              taxes: s.taxes.reduce((sum, tax) => sum + BigInt(tax.amountMinor), 0n).toString(),
              matches: report.reconciliation.matchesSettlement,
            },
            { unmatched: "0", sold: paid.rounds, taxes: s.taxMinor, matches: true },
          );
          for (const row of report.byChannel) assert.equal(row.unmatchedMinor, "0", row.channel);
          return report;
        }
        /** WP-2423 item 8 ②: the closing summary's open tables and cancellations, as the API role. */
        const tonightFacts = () =>
          transactions().run((tx) =>
            readTonightFacts(tx, {
              scope: ownerScope,
              window: {
                startsAt: time(-minutes(120)),
                endsAt: new Date(Date.now() + 1000).toISOString(),
              },
              observedAt: new Date().toISOString(),
              // No online refund here: an online payment the ledger does not hold counts as kept (M40).
              ledger: { payments: [], refundedPayments: [], refunds: [] },
              authorize: async () => true,
            }),
          );
        const round2 = { c: c2, event: event2, batch: R2.batch, items: items2 };
        const round1 = { c: c1, event: event1, batch: R1.batch, items: items1 };
        /**
         * v15 2026-10-27 (the reported case): round 2 is one dish, comped in full by a manager; round
         * 1 is discounted 50 % and paid in cash. The comped dish stays in the sales, the comps are
         * their own line, and reports, the day-end settlement and the export all say so.
         */
        /**
         * DEC-KITCHEN-ONE-TAP: Start is optional, so a dish with no Start fact may well be in the wok.
         * A comp leaves the kitchen's work alone: a manager comps the dish the table has waited 40
         * minutes for, and the kitchen still makes it. (The default the coordinator recorded for
         * the Owner; reversed by restoring the one check in merchant-dining-item-comp.ts.)
         */
        async function compBeforeStart() {
          const mocha = String(items2[0].orderItemReference);
          // On the kitchen board, nobody tapped anything.
          await cookAndServeRound1([round2], { queuedOnly: true });
          // v15 2026-11-06: the close plan, as the route sends it, says when the kitchen got round 2
          // (read under the pilot grants) and that round 1 has no kitchen ticket.
          const queuedPlan = await createMerchantDiningTableClosePlan({
            persistence: persistenceOf(manager),
            authentication: manager.authentication,
            resolveRefundConfiguration: async () => ({
              providerAccountReference: provider,
              environment: "Test",
            }),
          })({
            ...as(manager),
            query: { orderReference, diningSessionReference: sessionReference },
          });
          const queuedWire = JSON.parse(JSON.stringify(tableClosePlanResponse(queuedPlan)));
          const received = new Map(
            queuedWire.rounds.map((round) => [round.orderBatchReference, round.kitchenReceivedAt]),
          );
          const [first, second] = [round1, round2].map((round) =>
            String(round.c.orderBatchReference),
          );
          assert.equal(received.get(first), null);
          assert.match(received.get(second), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u);
          assert.ok(Date.parse(received.get(second)) <= Date.now());
          for (const round of queuedWire.rounds)
            assert.ok(Object.hasOwn(round, "kitchenReceivedAt"));
          // Batch 70: the bill before any comp, to compare the reversal against.
          const billBeforeComp = await bill(manager);
          const comped = await comp(manager, { orderItemReferences: [mocha] });
          assert.deepEqual(
            comped.reductions.map((entry) => [entry.kind, entry.reasonCode]),
            [["Comp", "QUALITY"]],
          );
          const work = await admin.query(
            "SELECT status,completed_quantity FROM rms_kitchen.kitchen_work_item WHERE order_item_id=$1",
            [mocha],
          );
          assert.deepEqual(work.rows, [{ status: "Queued", completed_quantity: 0 }]);
          assert.equal(
            (
              await admin.query(
                "SELECT count(*)::int AS n FROM rms_kitchen.kitchen_work_lifecycle_operation WHERE order_item_id=$1",
                [mocha],
              )
            ).rows[0].n,
            0,
          );
          assert.equal(
            (
              await admin.query(
                "SELECT count(*)::int AS n FROM platform_audit.audit_record WHERE action_code='ORDER_ITEM_COMPED' AND actor_reference=$1",
                [id(0x701)],
              )
            ).rows[0].n,
            1,
          );
          // Cancelling is still another way to refuse what is on the table's bill: a second decision
          // on the dish is refused, and the money stays on record.
          await assert.rejects(comp(manager, { orderItemReferences: [mocha] }), {
            code: "ITEM_COMP_ALREADY_COMPED",
          });
          // A comped dish stays on the bill. With Start optional it still reads not started, but
          // taking it off now would leave its comp on a dish the table no longer has, and the bill
          // could no longer be taken. Refused; nothing is cancelled and the bill is unchanged.
          const billBeforeRemoval = await bill(manager);
          assert.equal(billBeforeRemoval.consistent, true);
          await assert.rejects(
            removal(server, {
              expectedOrderVersion: await versionNow(),
              operationReference: fresh(),
              orderItemReferences: [mocha],
            }),
            { code: "UNPAID_ITEM_REMOVAL_COMPED" },
          );
          const billAfterRemoval = await bill(manager);
          assert.equal(billAfterRemoval.consistent, true);
          assert.deepEqual(billAfterRemoval.owed, billBeforeRemoval.owed);
          assert.deepEqual(
            await rows(
              "SELECT count(*)::int AS n FROM rms_ordering.order_item_staff_cancellation WHERE $1::uuid=ANY(order_item_ids)",
              [mocha],
            ),
            [{ n: 0 }],
          );
          assert.deepEqual(
            (
              await admin.query(
                "SELECT status FROM rms_kitchen.kitchen_work_item WHERE order_item_id=$1",
                [mocha],
              )
            ).rows,
            [{ status: "Queued" }],
          );

          // ── Batch 70 (DEC-COMP-REVERSAL, runbook G15): the comp was a mistake. A manager undoes
          // it on its own record; the comp stays, the money comes back to the bill exactly.
          const reverse = (who, command) =>
            createMerchantDiningItemCompReversal({
              persistence: persistenceOf(who),
              authentication: who.authentication,
              nextReference: fresh,
              installContext: async (tx, selected) => {
                await tx.query(
                  "SELECT set_config('bop.tenant_id',$1,true),set_config('bop.brand_id',$2,true),set_config('bop.store_id',$3,true)",
                  [selected.tenantReference, selected.brandReference, selected.storeReference],
                );
              },
            })({
              ...as(who),
              command: {
                orderReference,
                reductionReferences: [firstComp],
                reasonCode: "ENTERED_IN_ERROR",
                operationReference: fresh(),
                ...command,
              },
            });
          const [{ reduction_id: firstComp }] = await rows(
            "SELECT reduction_id::text FROM rms_ordering.order_item_price_reduction WHERE order_item_id=$1",
            [mocha],
          );
          // Orders offers the undo to the manager only, with the comp's record.
          const offered = (await orderDetailAs(manager)).items[0].batches.flatMap(
            (batch) => batch.compedItems,
          );
          assert.deepEqual(
            offered.map((entry) => [entry.reductionReference, entry.reversible]),
            [[firstComp, true]],
          );
          assert.deepEqual(
            (await orderDetail()).items[0].batches
              .flatMap((batch) => batch.compedItems)
              .map((entry) => entry.reversible),
            [false],
          );
          // A server, who may not comp, may not undo one either; nothing is written.
          await assert.rejects(reverse(server), { code: "ITEM_COMP_REVERSAL_PERMISSION_DENIED" });
          const undoOperation = fresh();
          const undone = await reverse(manager, { operationReference: undoOperation });
          assert.equal(undone.status, "Reversed");
          assert.deepEqual(
            undone.reversals.map((entry) => [
              entry.reductionReference,
              entry.reasonCode,
              entry.restoredMinor,
            ]),
            [[firstComp, "ENTERED_IN_ERROR", comped.reductions[0].amountMinor]],
          );
          // The same request again (a lost answer) is its result; a second undo is refused.
          assert.equal(
            (await reverse(manager, { operationReference: undoOperation })).status,
            "AlreadyReversed",
          );
          await assert.rejects(reverse(manager), { code: "ITEM_COMP_REVERSAL_ALREADY_REVERSED" });
          const billAfterUndo = await bill(manager);
          assert.equal(billAfterUndo.consistent, true);
          assert.deepEqual(billAfterUndo.owed, billBeforeComp.owed);
          // Both records stay; the reversal is attributed and audited, and can't be changed.
          assert.deepEqual(
            await rows(
              "SELECT (SELECT count(*)::int FROM rms_ordering.order_item_price_reduction WHERE order_item_id=$1) AS comps," +
                "(SELECT count(*)::int FROM rms_ordering.order_item_price_reduction_reversal WHERE order_item_id=$1 AND actor_id=$2 AND reason_code='ENTERED_IN_ERROR') AS reversals," +
                "(SELECT count(*)::int FROM platform_audit.audit_record WHERE action_code='ORDER_ITEM_COMP_REVERSED' AND actor_reference=$2) AS audits",
              [mocha, id(0x701)],
            ),
            [{ comps: 1, reversals: 1, audits: 1 }],
          );
          await assert.rejects(
            admin.query(
              "UPDATE rms_ordering.order_item_price_reduction_reversal SET reason_code='WRONG_DISH_CHOSEN' WHERE order_item_id=$1",
              [mocha],
            ),
            /append-only price reduction reversal/u,
          );
          // Orders lists the comp as undone; the bill no longer carries it.
          const detailAfterUndo = (await orderDetailAs(manager)).items[0];
          assert.deepEqual(
            detailAfterUndo.batches.flatMap((batch) => batch.compedItems),
            [],
          );
          assert.deepEqual(
            detailAfterUndo.batches
              .flatMap((batch) => batch.compReversals)
              .map((entry) => [entry.reasonCode, entry.reversalReasonCode, entry.amountMinor]),
            [["QUALITY", "ENTERED_IN_ERROR", comped.reductions[0].amountMinor]],
          );

          // ── The dish can be comped again (the line is free once its comp is undone); then the
          // guests refuse it. A manager takes it off the bill: its comp is undone with it
          // (DISH_REMOVED), its kitchen work is cancelled, and the bill is the bill without it.
          const recomped = await comp(manager, {
            orderItemReferences: [mocha],
            reasonCode: "LONG_WAIT",
          });
          assert.equal(recomped.reductions.length, 1);
          assert.equal((await bill(manager)).consistent, true);
          const removable = (await orderDetailAs(manager)).items[0].batches.flatMap(
            (batch) => batch.unpaidRemovableItems,
          );
          assert.ok(removable.includes(mocha));
          assert.ok(
            !(await orderDetail()).items[0].batches
              .flatMap((batch) => batch.unpaidRemovableItems)
              .includes(mocha),
          );
          const removed = await removal(manager, {
            expectedOrderVersion: await versionNow(),
            operationReference: fresh(),
            orderItemReferences: [mocha],
          });
          assert.equal(removed.status, "Removed");
          assert.deepEqual(
            await rows(
              "SELECT r.reason_code,r.total_minor::text AS total FROM rms_ordering.order_item_price_reduction_reversal v " +
                "JOIN rms_ordering.order_item_price_reduction r ON r.reduction_id=v.reduction_id WHERE v.order_item_id=$1 ORDER BY v.reversed_at",
              [mocha],
            ),
            [
              { reason_code: "QUALITY", total: comped.reductions[0].amountMinor },
              { reason_code: "LONG_WAIT", total: recomped.reductions[0].amountMinor },
            ],
          );
          assert.deepEqual(
            await rows(
              "SELECT reason_code FROM rms_ordering.order_item_price_reduction_reversal WHERE order_item_id=$1 ORDER BY reversed_at",
              [mocha],
            ),
            [{ reason_code: "ENTERED_IN_ERROR" }, { reason_code: "DISH_REMOVED" }],
          );
          assert.deepEqual(
            await rows(
              "SELECT count(*)::int AS n FROM rms_ordering.order_item_staff_cancellation WHERE $1::uuid=ANY(order_item_ids)",
              [mocha],
            ),
            [{ n: 1 }],
          );
          assert.deepEqual(
            (
              await admin.query(
                "SELECT status FROM rms_kitchen.kitchen_work_item WHERE order_item_id=$1",
                [mocha],
              )
            ).rows,
            [{ status: "Cancelled" }],
          );
          const billAfterDishOff = await bill(manager);
          assert.equal(billAfterDishOff.consistent, true);
          assert.ok(
            BigInt(billAfterDishOff.owed.totalMinor) < BigInt(billBeforeComp.owed.totalMinor),
          );
          // No comp stands on a dish the table no longer has.
          assert.deepEqual(
            (await orderDetailAs(manager)).items[0].batches.flatMap((batch) => batch.compedItems),
            [],
          );
          // The day-end comps line is net: two comps given, both undone, none counted; both stay
          // on the record with their reversals.
          const decidedToday = await transactions().run((tx) =>
            listStorePriceReductionsDecided(tx, scope, {
              startsAt: time(-minutes(120)),
              endsAt: new Date(Date.now() + 1000).toISOString(),
            }),
          );
          assert.deepEqual(decidedToday, []);
          assert.deepEqual(managerCompsTakenOff(decidedToday), managerCompsTakenOff([]));
          assert.deepEqual(
            await rows(
              "SELECT count(*)::int AS n FROM rms_ordering.order_item_price_reduction WHERE order_item_id=$1",
              [mocha],
            ),
            [{ n: 2 }],
          );
        }
        async function compedEnding() {
          const mocha = String(items2[0].orderItemReference);
          await cookAndServeRound1([round1, round2]);
          // A server (no comp permission) is refused; nothing is written.
          await assert.rejects(comp(server, { orderItemReferences: [mocha] }), {
            code: "ITEM_COMP_PERMISSION_DENIED",
          });
          const first = price(items1[0]),
            second = price(items2[0]);
          // The browser never sets the money: an amount off the whole dish or more is refused.
          await assert.rejects(
            comp(manager, { kind: "Amount", amountOffMinor: String(first.net) }),
            {
              code: "ITEM_COMP_INVALID_AMOUNT",
            },
          );
          // The database checks the money itself: 0.01 off with 0.05 tax is not this dish's rule.
          await assert.rejects(
            admin.query(
              "INSERT INTO rms_ordering.order_item_price_reduction (reduction_id,operation_id,brand_id,store_id,order_id,order_batch_id,order_item_id,kind,percent,net_minor,tax_minor,fee_minor,total_minor,currency_code,reason_code,actor_id,permission_code,audit_id,decided_at) VALUES ($1,$2,$3,$4,$5,$6,$7,'Amount',NULL,1,5,0,6,'CAD','GOODWILL',$8,'ordering.order.comp',$9,date_trunc('milliseconds',now()))",
              [
                fresh(),
                fresh(),
                scope.brandReference,
                scope.storeReference,
                orderReference,
                R1.batch.orderBatchReference,
                String(items1[0].orderItemReference),
                id(0x701),
                fresh(),
              ],
            ),
            /price reduction amount mismatch/u,
          );
          // The manager comps round 2's only dish (food quality): net, tax and fee all come off.
          const compOperation = fresh();
          const comped = await comp(manager, {
            orderItemReferences: [mocha],
            operationReference: compOperation,
          });
          assert.deepEqual(
            comped.reductions.map((entry) => [entry.kind, entry.amountMinor, entry.reasonCode]),
            [["Comp", second.total.toString(), "QUALITY"]],
          );
          // The same request again is that comp; a second decision on the dish is refused.
          assert.equal(
            (
              await comp(manager, {
                orderItemReferences: [mocha],
                operationReference: compOperation,
              })
            ).status,
            "AlreadyRecorded",
          );
          await assert.rejects(comp(manager, { orderItemReferences: [mocha] }), {
            code: "ITEM_COMP_ALREADY_COMPED",
          });
          // Round 1's dish 50 % off (the guests waited too long): tax in proportion, half up.
          const discountNet = (first.net * 50n + 50n) / 100n;
          const share = (amount) => (amount * discountNet * 2n + first.net) / (2n * first.net);
          const discountMinor = discountNet + share(first.tax) + share(first.fee);
          const discounted = await comp(manager, {
            kind: "Percent",
            percent: 50,
            reasonCode: "LONG_WAIT",
          });
          assert.deepEqual(
            discounted.reductions.map((entry) => [entry.kind, entry.percent, entry.amountMinor]),
            [["Percent", 50, discountMinor.toString()]],
          );
          await assert.rejects(
            admin.query("UPDATE rms_ordering.order_item_price_reduction SET total_minor=1"),
            /append-only/u,
          );
          await assert.rejects(
            admin.query("DELETE FROM rms_ordering.order_item_price_reduction"),
            /append-only/u,
          );
          assert.deepEqual(
            await rows(
              "SELECT action_code,actor_reference::text AS actor,reason_code FROM platform_audit.audit_record WHERE action_code IN ('ORDER_ITEM_COMPED','ORDER_ITEM_DISCOUNTED') ORDER BY action_code",
            ),
            [
              { action_code: "ORDER_ITEM_COMPED", actor: id(0x701), reason_code: "QUALITY" },
              { action_code: "ORDER_ITEM_DISCOUNTED", actor: id(0x701), reason_code: "LONG_WAIT" },
            ],
          );
          // The bill: round 2 owes nothing, round 1 less its discount; the dishes stay on it.
          // Comped and discounted dishes: the page says what came off, and owes what staff see.
          const pageAfterComps = await pageFacts();
          assert.ok(pageAfterComps.takenOffMinor > 0n);
          assert.equal(pageAfterComps.pointsUsedMinor, 0n);
          const owedNow = await bill();
          assert.equal(owedNow.consistent, true);
          assert.deepEqual(
            owedNow.rounds.map((round) => [round.roundNumber, round.totalMinor]),
            [
              [1, (round1Minor - discountMinor).toString()],
              [2, "0"],
            ],
          );
          assert.equal(owedNow.owed.totalMinor, (round1Minor - discountMinor).toString());
          assert.deepEqual(owedNow.rounds[1].items[0].reduction, {
            kind: "Comp",
            percent: null,
            amountMinor: second.total.toString(),
            // The comp before tax, as the printed bill shows it (DEC-TAX-WHOLE-RECEIPT): the dish less
            // its comp adds up to the Subtotal, and its tax is what the comp total adds on top.
            netMinor: second.net.toString(),
          });
          // Closing summary: the table is open, checking out, and owes exactly its bill.
          const beforePaying = await tonightFacts();
          assert.deepEqual(
            beforePaying.openTables.map((table) => [
              table.phase,
              table.paymentTiming,
              table.owedMinor,
            ]),
            [["Closing", "PayLater", (round1Minor - discountMinor).toString()]],
          );
          assert.ok(beforePaying.openTables[0].openedMinutes >= 0);
          assert.equal(beforePaying.openTablesOwedMinor, (round1Minor - discountMinor).toString());
          assert.equal(beforePaying.cancelled.removedBeforePayment.dishCount, 0);
          // The table pays what is left, in cash; round 2 is never a payment line.
          const paid = await settleWith(server, {});
          assert.equal(paid.status, "Recorded");
          assert.equal(paid.bill.settlement.roundsMinor, (round1Minor - discountMinor).toString());
          assert.deepEqual(
            await rows(
              "SELECT r.order_batch_id::text AS batch FROM rms_payment.dining_table_settlement_round r JOIN rms_payment.dining_table_settlement s ON s.settlement_id=r.settlement_id WHERE s.order_id=$1",
              [orderReference],
            ),
            [{ batch: R1.batch.orderBatchReference }],
          );
          // A paid table is refunded instead: no comp after payment.
          await assert.rejects(comp(manager, {}), { code: "ITEM_COMP_ALREADY_PAID" });
          // Paid and still seated: the closing summary lists it with nothing left to take.
          assert.deepEqual(
            (await tonightFacts()).openTables.map((table) => table.owedMinor),
            ["0"],
          );
          // The Order is settled at its priced total less the comps (closing can follow).
          const settledNow = await transactions().run(async (tx) => {
            const at = now();
            const financial = await createPostgresOrderFinancialPosition({
              scope: ownerScope,
              providerAccountReference: provider,
              environment: "Test",
              authorize: async () => true,
            })(tx, { orderReference, observedAt: at });
            const priced = await createPostgresOrderPricedAmountSource({
              ...scope,
              authorize: async () => true,
            })(tx, { orderReference, observedAt: at });
            assert.equal(priced.pricedTotalMinor, round1Minor - discountMinor);
            return assessOrderSettlement({
              currencyCode: "CAD",
              pricedOrderTotalMinor: priced.pricedTotalMinor,
              capturedMinor: financial.settlement.capturedMinor,
              capturedOrderAllocationMinor: financial.settlement.capturedOrderAllocationMinor,
              capturedTipMinor: financial.settlement.capturedTipMinor,
              confirmedRefundMinor: financial.settlement.confirmedRefundMinor,
              refundAllocation: financial.settlement.refundAllocation,
              pendingRefundMinor: financial.settlement.pendingRefundMinor,
              unresolvedAttemptCount: financial.unresolvedAttemptCount,
              pendingAmendmentCount: priced.pendingAmendmentCount,
            });
          });
          assert.equal(settledNow.classification, "Settled");
          // Reports (as the reports page composes them, under the pilot API role): both dishes sold
          // at their price, the two comps on their own line, net sales and tax less them, and the
          // takings still the settlement's (no sales suppression).
          const report = await salesReport();
          const compsMinor = second.net + discountNet;
          assert.equal(
            report.summary.grossSalesMinor,
            (first.subtotal + second.subtotal).toString(),
          );
          // b64 (v15 b62 live): by the portions the discount and the comp covered (each whole line).
          assert.equal(
            report.summary.compCount,
            Number(items1[0].quantity) + Number(items2[0].quantity),
          );
          assert.equal(report.summary.compsMinor, compsMinor.toString());
          assert.equal(
            report.summary.netSalesMinor,
            (first.subtotal + second.subtotal - compsMinor).toString(),
          );
          assert.equal(report.summary.unmatchedPaymentCount, 0);
          assert.equal(report.reconciliation.matchesSettlement, true);
          // Every dish sold is in the item rows (the comped one too), with its comp.
          assert.equal(
            report.items.reduce((sum, row) => sum + row.quantitySold, 0),
            items1[0].quantity + items2[0].quantity,
          );
          assert.equal(
            report.items.reduce((sum, row) => sum + BigInt(row.compsMinor), 0n),
            compsMinor,
          );
          // …and in the export.
          const [header, line] = storeSalesReportCsv(report, "summary").slice(1).split("\r\n");
          const columns = header.split(",");
          const values = line.split(",");
          assert.equal(
            values[columns.indexOf("comps_and_discounts_count")],
            String(report.summary.compCount),
          );
          assert.equal(
            values[columns.indexOf("comps_and_discounts_by_manager")],
            (Number(compsMinor) / 100).toFixed(2),
          );
          // The day-end settlement's line: what managers took off today, by dish.
          const decided = await transactions().run((tx) =>
            listStorePriceReductionsDecided(tx, scope, {
              startsAt: time(-minutes(120)),
              endsAt: new Date(Date.now() + 1000).toISOString(),
            }),
          );
          assert.equal(decided.length, 2);
          assert.equal(
            decided.reduce((sum, record) => sum + record.totalMinor, 0n),
            second.total + discountMinor,
          );
          // b64: the settlement line counts the same portions as Reports.
          assert.equal(managerCompsTakenOff(decided).count, report.summary.compCount);
          // Another Store of the Brand sees none of it (row security).
          assert.deepEqual(
            await transactions().run((tx) =>
              listStorePriceReductionsDecided(
                tx,
                { brandReference: scope.brandReference, storeReference: id(0x7ff) },
                {
                  startsAt: time(-minutes(120)),
                  endsAt: new Date(Date.now() + 1000).toISOString(),
                },
              ),
            ),
            [],
          );
        }
        /**
         * Round 2 came off the bill (S3); the manager comps round 1's dishes in full. The table owes
         * nothing: no payment is taken, the Order is settled at zero and the table closes as usual,
         * and the comped dishes are still in the day's sales.
         */
        /**
         * WP-2423 item 8 ⑦ (decision 2): how many guests sit at the table, as the merchant API
         * composes it. Not asked until the owner turns it on; recorded against the version seen
         * (a stale one is refused, the same operation returns); the record is append-only.
         */
        const partySize = (who, command) =>
          createMerchantDiningPartySize({
            persistence: persistenceOf(who),
            authentication: who.authentication,
            now,
          })({ ...as(who), command });
        async function partySizeWhileOpen() {
          const read = () =>
            partySize(server, { action: "Read", diningSessionReferences: [sessionReference] });
          assert.deepEqual(await read(), { askPartySize: false, partySizes: [] });
          await transactions().run((tx) =>
            changeDiningServiceSetting(tx, ownerScope, {
              operationReference: fresh(),
              expectedVersion: 0,
              staffCall: false,
              chaseDish: false,
              askPartySize: true,
              actorReference: id(0x701),
              observedAt: now(),
            }),
          );
          const first = fresh();
          const record = (operationReference, expectedVersion, size) =>
            partySize(server, {
              action: "Record",
              diningSessionReference: sessionReference,
              operationReference,
              expectedVersion,
              partySize: size,
            });
          assert.deepEqual(await record(first, 0, 4), {
            diningSessionReference: sessionReference,
            partySize: 4,
            version: 1,
          });
          // The same operation again returns it; the same with another number is a conflict.
          assert.equal((await record(first, 0, 4)).version, 1);
          await assert.rejects(record(first, 0, 5), { code: "DINING_PARTY_SIZE_CHANGED" });
          // Another server saw no party size yet: refused, read again.
          await assert.rejects(record(fresh(), 0, 3), { code: "DINING_PARTY_SIZE_CHANGED" });
          // A fifth guest arrives.
          assert.equal((await record(fresh(), 1, 5)).version, 2);
          await assert.rejects(record(fresh(), 2, 100), {
            code: "DINING_PARTY_SIZE_INPUT_INVALID",
          });
          assert.deepEqual(await read(), {
            askPartySize: true,
            partySizes: [{ diningSessionReference: sessionReference, partySize: 5, version: 2 }],
          });
          assert.deepEqual(
            await rows(
              "SELECT version,party_size,actor_id::text AS actor FROM rms_dining.dining_session_party_size WHERE session_id=$1 ORDER BY version",
              [sessionReference],
            ),
            [
              { version: 1, party_size: 4, actor: id(0x700) },
              { version: 2, party_size: 5, actor: id(0x700) },
            ],
          );
          await assert.rejects(
            admin.query("UPDATE rms_dining.dining_session_party_size SET party_size=2"),
            /append-only party size/u,
          );
          return record;
        }

        /**
         * WP-2423 item 8 ⑦ (decision 2): the owner marks round 1's dish as not prepared by the
         * kitchen before the round reaches it. The kitchen fixes that for the round as it takes it
         * (a later change of the mark doesn't move it); a round of only such dishes makes no
         * ticket and is still taken once; the dish counts as served once ordered.
         */
        async function notPreparedRound1() {
          const all = await transactions().run((tx) =>
            createPostgresOrderKitchenSourceStore({
              ...scope,
              quoteVersion: 1,
              sha256,
              authorize: async () => true,
            }).resolve({
              transaction: tx,
              query: {
                brandReference: scope.brandReference,
                storeReference: scope.storeReference,
                orderReference,
                orderBatchReference: String(c1.orderBatchReference),
                confirmationReference: String(c1.confirmationReference),
                sourceEventReference: event1.eventId,
                sourceAggregateVersion: event1.aggregateVersion,
                sourceSnapshotDigest: String(c1.sourceSnapshotDigest),
                observedAt: now(),
              },
            }),
          );
          const lines = all.items.map((item) => ({
            orderItemReference: String(item.orderItemReference),
            productReference: String(item.productReference),
          }));
          assert.equal(lines.length, 1);
          const mark = await transactions().run((tx) =>
            changeKitchenNotPreparedProduct(tx, ownerScope, {
              productReference: lines[0].productReference,
              operationReference: fresh(),
              expectedVersion: 0,
              notPrepared: true,
              actorReference: id(0x701),
              observedAt: now(),
            }),
          );
          assert.deepEqual(mark, { notPrepared: true, version: 1 });
          const ticketsMade = [];
          const intake = () =>
            createKitchenNotPreparedIntakeAdapter({
              inner: {
                resolveByIdentity: async () => ({ status: "NotFound" }),
                accept: async (input) => {
                  ticketsMade.push(input.receipt);
                  return { status: "Created", receipt: input.receipt };
                },
              },
              scope,
              now,
              allLines: async () =>
                lines.map((line) => ({ ...line, skuReference: id(0x7a0), quantity: 1 })),
              // This case is about the mark; the default is the charge acceptance's.
              notPreparedByDefault: async () => new Set(),
              orderType: async () => "DineIn",
              derive: () => fresh(),
            });
          const receipt = createConfirmedOrderIntakeReceipt({
            sourceEvent: event1,
            semanticEventBindingDigest: sha256("semantic:" + event1.eventId),
          });
          const accepted = await transactions().run((tx) =>
            intake().accept({ receipt, transaction: tx }),
          );
          assert.equal(accepted.status, "Created");
          // Nothing to prepare: no ticket was asked for, and the round is known as taken.
          assert.deepEqual(ticketsMade, []);
          const again = await transactions().run((tx) =>
            intake().resolveByIdentity({
              brandReference: receipt.brandReference,
              storeReference: receipt.storeReference,
              sourceEventReference: receipt.sourceEventReference,
              confirmationReference: receipt.confirmationReference,
              orderBatchReference: receipt.orderBatchReference,
              transaction: tx,
            }),
          );
          assert.equal(again.status, "Resolved");
          assert.equal(again.receipt.sourceAggregateVersion, receipt.sourceAggregateVersion);
          assert.equal(
            (await transactions().run((tx) => intake().accept({ receipt, transaction: tx })))
              .status,
            "AlreadyAccepted",
          );
          // Clearing the mark later doesn't move what the kitchen decided for the round.
          await transactions().run((tx) =>
            changeKitchenNotPreparedProduct(tx, ownerScope, {
              productReference: lines[0].productReference,
              operationReference: fresh(),
              expectedVersion: 1,
              notPrepared: false,
              actorReference: id(0x701),
              observedAt: now(),
            }),
          );
          assert.deepEqual(
            await rows(
              "SELECT not_prepared_order_item_ids::text[] AS items,all_not_prepared FROM rms_kitchen.kitchen_batch_preparation_decision WHERE order_batch_id=$1",
              [String(c1.orderBatchReference)],
            ),
            [{ items: [lines[0].orderItemReference], all_not_prepared: true }],
          );
          await assert.rejects(
            admin.query(
              "UPDATE rms_kitchen.kitchen_batch_preparation_decision SET all_not_prepared=false",
            ),
            /append-only kitchen preparation record/u,
          );
        }

        /**
         * WP-2423 DEC-TAX-WHOLE-RECEIPT step 2: the bill is one receipt — its tax is rounded once
         * over every dish, and the difference from what the rounds were charged is the bill's "Tax
         * rounding", recorded by the system rule before a payment is planned or taken (a new version
         * when the bill changed), frozen once anything is paid, and part of the Order's priced total.
         * $0.50 off a $20.00 dish leaves 253.5¢ tax, charged 253¢ on its round: two such rounds are
         * charged 506¢ while the bill's tax is 507¢.
         */
        async function taxRoundingEnding() {
          await cookAndServeRound1([round1, round2]);
          const dish1 = String(items1[0].orderItemReference),
            dish2 = String(items2[0].orderItemReference);
          // What the bill's tax should be, from its own figures (every dish here is 13% HST).
          const wholeBill = (current) => {
            const taxable = current.rounds.reduce((sum, r) => sum + BigInt(r.subtotalMinor), 0n);
            const charged = current.rounds.reduce(
              (sum, r) => sum + BigInt(r.taxMinor) - BigInt(r.taxRoundingMinor),
              0n,
            );
            return { taxable, charged, tax: (taxable * 13n + 50n) / 100n };
          };
          const recorded = () =>
            rows(
              "SELECT version,supersedes_adjustment_id IS NOT NULL AS supersedes,rule_code,rule_version,total_minor::text AS total,(SELECT array_agg(l.order_batch_id::text||':'||l.tax_component_code||':'||l.amount_minor ORDER BY l.line_number) FROM rms_ordering.order_tax_rounding_adjustment_line l WHERE l.adjustment_id=a.adjustment_id) AS lines FROM rms_ordering.order_tax_rounding_adjustment a WHERE bill_order_id=$1 ORDER BY version",
              [orderReference],
            );
          const splitInTwo = () =>
            createMerchantDiningTableSplit({
              persistence: persistenceOf(server),
              authentication: server.authentication,
              nextReference: fresh,
            })({
              ...as(server),
              command: {
                operationReference: fresh(),
                diningSessionReference: sessionReference,
                mode: "Even",
                people: 3,
                rounds: null,
              },
            });
          const discount = (dish) =>
            comp(manager, {
              orderItemReferences: [dish],
              kind: "Amount",
              amountOffMinor: "50",
              reasonCode: "GOODWILL",
            });

          // v15 b16: two $3.80 rounds were charged $0.49 of tax each; the whole bill's tax is
          // 7.60 × 13 % = $0.99, so the bill has a rounding (+$0.01) before any discount, shown
          // (not yet recorded).
          const before = await bill();
          const plain = wholeBill(before);
          assert.equal(before.taxRoundingMinor, "1");
          assert.equal(plain.tax - plain.charged, 1n);
          assert.deepEqual(await recorded(), []);
          const reductionsMinor = async () =>
            (
              await rows(
                "SELECT coalesce(sum(total_minor),0)::text AS total FROM rms_ordering.order_item_price_reduction WHERE order_id=$1",
                [orderReference],
              )
            )[0].total;

          // $0.50 off round 1's dish. v15 b16 (DEC-COMP-BILL-CENT): its own tax share is 6¢, but
          // the whole bill's tax goes from 99¢ to 92¢, so the discount takes 7¢ of tax: $0.57,
          // exactly what the bill goes down by, and the bill's rounding stays +$0.01. Having
          // taken that cent, the discount records the rounding it leaves (version 1).
          await discount(dish1);
          const one = await bill();
          const afterOne = wholeBill(one);
          assert.equal(BigInt(one.taxRoundingMinor), afterOne.tax - afterOne.charged);
          assert.equal(one.taxRoundingMinor, "1");
          assert.equal(BigInt(before.owed.totalMinor) - BigInt(one.owed.totalMinor), 57n);
          assert.equal(await reductionsMinor(), "57");
          assert.equal(one.consistent, true);
          assert.deepEqual(
            (await recorded()).map((row) => [row.version, row.total]),
            [[1, "1"]],
          );
          // Planning the split records nothing new: the bill is what was recorded.
          const firstSplit = await splitInTwo();
          assert.equal(firstSplit.status, "Recorded");
          const v1 = await recorded();
          assert.deepEqual(
            v1.map((row) => [row.version, row.total]),
            [[1, "1"]],
          );

          // $0.50 off round 2's dish: the bill changed before anything was paid. The discount
          // records a new rounding version superseding the last and (v15 b12) splits the bill
          // again the same way in its transaction, so the split is never stale. Staff may still
          // plan it again.
          await discount(dish2);
          const two = await bill();
          const afterTwo = wholeBill(two);
          // Here its own 6¢ share is exactly the whole bill's change (92¢ → 86¢): $0.56.
          assert.equal(BigInt(one.owed.totalMinor) - BigInt(two.owed.totalMinor), 56n);
          assert.equal(await reductionsMinor(), "113");
          assert.equal(
            BigInt(await reductionsMinor()) + BigInt(two.owed.totalMinor),
            BigInt(before.owed.totalMinor),
          );
          assert.equal(afterTwo.tax - afterTwo.charged, 1n);
          assert.equal(two.taxRoundingMinor, "1");
          assert.equal(two.split.stale, false);
          assert.equal(two.consistent, true);
          assert.equal(
            two.split.parts.reduce((sum, part) => sum + BigInt(part.amountMinor), 0n),
            BigInt(two.owed.totalMinor),
          );
          const resplit = await splitInTwo();
          assert.equal(resplit.status, "Recorded");
          // The Order's detail (the table panel and Orders) reads its share of the bill's tax
          // rounding. v15 batch 9: with comps, that rounding is worked out after them, so the
          // Order's Total stays as ordered and the rounding is said under the comps; Total less
          // the comps plus that rounding ("To pay after comps") is what checkout asks for —
          // before payment (as checkout reads it now) and after.
          const detailAgreesWithCheckout = async (expectedOwedMinor) => {
            const detail = await createPersistentMerchantOrderQueue({
              persistence: persistenceOf(server),
              quoteVersion: 1,
              acceptanceConfigured: true,
            })({ sessionCookie: server.sessionCookie, afterOrderReference: null, orderReference });
            const comps = detail.items[0].batches
              .flatMap((batch) => batch.compedItems)
              .reduce((sum, item) => sum + BigInt(item.amountMinor), 0n);
            assert.ok(comps > 0n);
            assert.equal(detail.lines.totals.taxRounding.amountMinor, "0");
            assert.equal(
              detail.lines.totals.total.amountMinor,
              detail.lines.items
                .reduce((sum, line) => sum + BigInt(line.total.amountMinor), 0n)
                .toString(),
            );
            assert.equal(detail.items[0].tableBill.taxRoundingMinor, "1");
            assert.equal(
              (BigInt(detail.lines.totals.total.amountMinor) - comps + 1n).toString(),
              expectedOwedMinor,
            );
            return detail;
          };
          const unpaidDetail = await detailAgreesWithCheckout(resplit.bill.owed.totalMinor);
          assert.equal(unpaidDetail.items[0].tableBill.totalMinor, resplit.bill.owed.totalMinor);
          const versions = await recorded();
          const last = versions.at(-1);
          assert.deepEqual(
            [last.version, last.supersedes, last.rule_code, last.rule_version, last.total],
            [versions.length, versions.length > 1, "DEC_TAX_WHOLE_RECEIPT", 2, "1"],
          );
          assert.equal(last.lines.length, 1);
          // The bill charges exactly the whole bill's tax: the rounds' tax (with the rounding)
          // adds up to round(taxable × 13%), and the parts add up to the bill.
          const planned = resplit.bill;
          const owed = BigInt(planned.owed.totalMinor);
          assert.equal(
            planned.rounds.reduce((sum, r) => sum + BigInt(r.taxMinor), 0n),
            afterTwo.tax,
          );
          assert.equal(owed, afterTwo.taxable + afterTwo.tax);
          assert.equal(
            planned.split.parts.reduce((sum, part) => sum + BigInt(part.amountMinor), 0n),
            owed,
          );

          // Part 1 in cash (rounded to 5¢ on its own), part 2 on the card machine, part 3 on a
          // guest's phone (TEST Provider stand-in; everything else is the real composition).
          const cash = await settleWith(server, {
            partNumber: 1,
            tip: { kind: "None" },
            tenderedMinor: "100000",
          });
          assert.equal(cash.status, "Recorded");
          const cardPaid = await settleWith(server, {
            partNumber: 2,
            method: "CardMachine",
            tip: { kind: "None" },
            tenderedMinor: null,
            slipReference: "TEST 0002",
          });
          assert.equal(cardPaid.status, "Recorded");
          const intents = new Map();
          const answer = (request, intent) => ({
            kind: "Snapshot",
            context: request.context,
            providerIntentReference: intent.reference,
            providerTransactionReference: intent.status === "Captured" ? intent.transaction : null,
            paymentMethod: "OnlineCard",
            captureMode: "Automatic",
            status: intent.status,
            requestedAmount: intent.amount,
            authorizedAmount:
              intent.status === "Captured"
                ? intent.amount
                : { amountMinor: 0n, currencyCode: "CAD" },
            capturedAmount:
              intent.status === "Captured"
                ? intent.amount
                : { amountMinor: 0n, currencyCode: "CAD" },
            refundedAmount: { amountMinor: 0n, currencyCode: "CAD" },
            observedAt: new Date().toISOString(),
            evidenceDigest: sha256("intent:" + intent.reference + ":" + intent.status),
          });
          const phone = createDiningTableOnlinePayments({
            scope: ownerScope,
            providerAccountReference: provider,
            environment: "Test",
            provider: {
              async createIntent(request) {
                const intent = intents.get(request.idempotencyKey) ?? {
                  reference: "pi_TESTTAXR" + String(intents.size + 1).padStart(4, "0"),
                  transaction: "ch_TESTTAXR" + String(intents.size + 1).padStart(4, "0"),
                  status: "RequiresCustomerAction",
                  amount: request.amount,
                };
                intents.set(request.idempotencyKey, intent);
                intents.set(intent.reference, intent);
                return answer(request, intent);
              },
              async retrieveIntent(request) {
                return answer(request, intents.get(String(request.providerIntentReference)));
              },
              async cancelIntent(request) {
                return answer(request, intents.get(String(request.providerIntentReference)));
              },
            },
            transactions: transactions(),
            now,
            nextReference: fresh,
          });
          const guest = {
            diningSessionReference: sessionReference,
            guestSessionReference: guestSession,
            allowed: async () => true,
          };
          const paying = await phone.start(guest, {
            operationReference: fresh(),
            tip: { kind: "None" },
            partNumber: 3,
          });
          assert.equal(paying.attempt.totalMinor, paying.bill.split.parts[2].amountMinor);
          for (const intent of intents.values()) intent.status = "Captured";
          const card = { bill: (await phone.refresh(guest)).bill };
          const paidParts = card.bill.split.parts;
          assert.deepEqual(
            paidParts.map((part) => part.payment?.method),
            ["Cash", "CardMachine", "Online"],
          );
          assert.ok(paidParts.every((part) => part.payment !== null));
          // What was paid for the rounds is exactly the bill (cash rounding apart).
          const lines = await rows(
            "SELECT coalesce(sum(r.round_minor),0)::text AS rounds FROM rms_payment.dining_table_settlement_round r JOIN rms_payment.dining_table_settlement s ON s.settlement_id=r.settlement_id WHERE s.order_id=$1",
            [orderReference],
          );
          assert.equal(lines[0].rounds, owed.toString());
          // Paid: the detail reads the recorded rounding, equal to what the settlement took.
          await detailAgreesWithCheckout(lines[0].rounds);
          // Frozen once paid: the bill keeps the recorded rounding; nothing new is recorded.
          assert.equal(card.bill.taxRoundingMinor, "1");
          assert.deepEqual(await recorded(), versions);
          await assert.rejects(discount(dish1), { code: "ITEM_COMP_ALREADY_PAID" });
          // Ordering's priced total includes the rounding, so the Order is settled.
          const settledNow = await transactions().run(async (tx) => {
            const at = now();
            const financial = await createPostgresOrderFinancialPosition({
              scope: ownerScope,
              providerAccountReference: provider,
              environment: "Test",
              authorize: async () => true,
            })(tx, { orderReference, observedAt: at });
            const priced = await createPostgresOrderPricedAmountSource({
              ...scope,
              authorize: async () => true,
            })(tx, { orderReference, observedAt: at });
            assert.equal(priced.pricedTotalMinor, owed);
            assert.equal(priced.taxRoundingMinor, 1n);
            return assessOrderSettlement({
              currencyCode: "CAD",
              pricedOrderTotalMinor: priced.pricedTotalMinor,
              capturedMinor: financial.settlement.capturedMinor,
              capturedOrderAllocationMinor: financial.settlement.capturedOrderAllocationMinor,
              capturedTipMinor: financial.settlement.capturedTipMinor,
              confirmedRefundMinor: financial.settlement.confirmedRefundMinor,
              refundAllocation: financial.settlement.refundAllocation,
              pendingRefundMinor: financial.settlement.pendingRefundMinor,
              unresolvedAttemptCount: financial.unresolvedAttemptCount,
              pendingAmendmentCount: priced.pendingAmendmentCount,
            });
          });
          assert.equal(settledNow.classification, "Settled");
          // Reports read each round's share under tax (the sales source, as the pilot API role):
          // the latest recorded version's lines, adding up to the bill's rounding.
          const reported = await transactions().run((tx) =>
            listOrdersTaxRoundingLines(tx, scope, [orderReference]),
          );
          assert.equal(
            reported.reduce((sum, line) => sum + line.amountMinor, 0n),
            1n,
          );
          assert.ok(reported.every((line) => line.taxComponentCode.length > 0));
          // Append-only: the records can't be changed or removed.
          for (const sql of [
            "UPDATE rms_ordering.order_tax_rounding_adjustment SET total_minor=0",
            "DELETE FROM rms_ordering.order_tax_rounding_adjustment_line",
          ])
            await assert.rejects(admin.query(sql), /append-only tax rounding/u);
          // The lines must add up to the record (checked at commit).
          await assert.rejects(
            (async () => {
              await admin.query("BEGIN");
              try {
                await admin.query(
                  "SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)",
                  [scope.brandReference, scope.storeReference],
                );
                await admin.query(
                  "INSERT INTO rms_ordering.order_tax_rounding_adjustment (adjustment_id,brand_id,store_id,bill_order_id,version,supersedes_adjustment_id,rule_code,rule_version,basis_digest,total_minor,currency_code,recorded_at) SELECT $1,brand_id,store_id,bill_order_id,version+1,adjustment_id,rule_code,rule_version,basis_digest,5,'CAD',date_trunc('milliseconds',now()) FROM rms_ordering.order_tax_rounding_adjustment WHERE bill_order_id=$2 ORDER BY version DESC LIMIT 1",
                  [fresh(), orderReference],
                );
                await admin.query("COMMIT");
              } catch (error) {
                await admin.query("ROLLBACK");
                throw error;
              }
            })(),
            /do not add up to the total/u,
          );
          // The table closes as the Tables page does it (the Order, then the table): its Order's
          // detail still reads the recorded rounding and equals what the settlement took.
          const progress = await createMerchantDiningOrderProgress({
            persistence: persistenceOf(server),
            locale: "en-CA",
            authentication: server.authentication,
          })({ ...as(server), query: { orderReference } });
          const closed = await createMerchantDiningOrderCloseCommand({
            persistence: persistenceOf(server),
            authentication: server.authentication,
            resolveConfiguration: createDiningOrderCloseConfiguration({
              ...ownerScope,
              providerAccountReference: provider,
              environment: "Test",
            }),
            newReference: fresh,
            audit: { retentionPolicyCode: "ORDER_AUDIT", retentionPolicyVersion: 1 },
          })({
            ...as(server),
            command: {
              orderReference,
              operationReference: fresh(),
              expectedOrderVersion: progress.currentOrderVersion,
              expectedClosureVersion: progress.closureVersion,
              reasonCode: "ORDER_COMPLETED",
            },
          });
          assert.equal(closed.status, "Committed");
          assert.equal((await closing(server, "Finalize")).phase, "Closed");
          await detailAgreesWithCheckout(lines[0].rounds);
        }

        /**
         * v15 2026-11-06 (Fireside Table 2): a guest started paying the whole table on their phone
         * and it was cancelled — no money moved. A manager then took $0.50 off each dish, which
         * makes the whole-bill tax 1¢ more than the rounds were charged. The cancelled attempt must
         * not fix the rounding at what it was (0): checkout, the Orders panel's "To pay after
         * comps", the Order's detail and the guest's bill all read the same figure, the card
         * machine payment records it as a new rounding version, and the reports agree.
         */
        async function splitThenCompedEnding() {
          await cookAndServeRound1([round1, round2]);
          const dish1 = String(items1[0].orderItemReference),
            dish2 = String(items2[0].orderItemReference);
          const splitWith = (command) =>
            createMerchantDiningTableSplit({
              persistence: persistenceOf(server),
              authentication: server.authentication,
              nextReference: fresh,
            })({
              ...as(server),
              command: {
                operationReference: fresh(),
                diningSessionReference: sessionReference,
                mode: "Even",
                people: 2,
                rounds: null,
                ...command,
              },
            });
          const plans = () =>
            rows(
              "SELECT plan_version AS version,mode,part_count AS parts,bill_minor::text AS bill,actor_id::text AS actor,audit_id::text AS audit FROM rms_payment.dining_table_split_plan WHERE order_id=$1 ORDER BY plan_version",
              [orderReference],
            );
          const evenly = (total, count) =>
            Array.from({ length: count }, (_, index) =>
              (
                total / BigInt(count) +
                (BigInt(index) < total % BigInt(count) ? 1n : 0n)
              ).toString(),
            );
          assert.equal((await splitWith({})).status, "Recorded");
          const [first] = await plans();
          // $0.50 off round 2's dish before anything was paid: the bill changed under the split.
          await comp(manager, {
            orderItemReferences: [dish2],
            kind: "Amount",
            amountOffMinor: "50",
            reasonCode: "GOODWILL",
          });
          const after = await bill();
          const total = after.rounds.reduce((sum, round) => sum + BigInt(round.totalMinor), 0n);
          // Split again the same way (two even parts of the bill as it now stands), in the comp's
          // transaction: the guest's phone and the Tables list never read the old shares.
          assert.equal(after.split.stale, false);
          assert.equal(after.consistent, true);
          assert.equal(after.owed.totalMinor, total.toString());
          assert.equal(after.split.remainingMinor, total.toString());
          assert.deepEqual(
            after.split.parts.map((part) => part.amountMinor),
            evenly(total, 2),
          );
          assert.equal((await pageFacts()).owedMinor, total);
          const resplit = await plans();
          assert.equal(resplit.length, 2);
          assert.deepEqual(
            [resplit[1].mode, resplit[1].parts, resplit[1].bill],
            ["Even", 2, total.toString()],
          );
          // Attributed to the manager who changed the bill (not the server who split it), and
          // audited as the bill changing; the first plan stays on record unchanged.
          assert.notEqual(resplit[1].actor, first.actor);
          assert.deepEqual(resplit[0], first);
          assert.deepEqual(
            await rows(
              "SELECT reason_code AS reason,actor_reference::text AS actor FROM platform_audit.audit_record WHERE audit_id=$1",
              [resplit[1].audit],
            ),
            [{ reason: "BILL_CHANGED", actor: resplit[1].actor }],
          );
          // A part of the bill as it stands is paid as usual (the guests may pay now).
          // Staff split by rounds instead; then round 1's dish is comped in full: part 1 would be
          // left with nothing, so that split no longer exists and nothing is recorded for it.
          assert.equal(
            (
              await splitWith({
                mode: "ByRounds",
                people: null,
                rounds: [
                  { roundNumber: 1, partNumber: 1 },
                  { roundNumber: 2, partNumber: 2 },
                ],
              })
            ).status,
            "Recorded",
          );
          await comp(manager, { orderItemReferences: [dish1] });
          assert.equal((await plans()).length, 3);
          const stale = await bill();
          const left = stale.rounds.reduce((sum, round) => sum + BigInt(round.totalMinor), 0n);
          assert.equal(stale.split.stale, true);
          assert.equal(stale.consistent, false);
          // Apart from the out-of-date split, the bill matches the Order (nothing else changing).
          assert.equal(stale.matchesOrderApartFromSplit, true);
          // What is owed is the bill as it stands (round 2), never the old parts' amounts.
          assert.equal(stale.owed.totalMinor, left.toString());
          assert.equal(stale.split.remainingMinor, left.toString());
          assert.equal((await pageFacts()).owedMinor, left);
          // No old part can be paid; staff split it again and the parts are the bill again.
          await assert.rejects(
            settleWith(server, { partNumber: 2, tip: { kind: "None" }, tenderedMinor: "100000" }),
            { code: "TABLE_CHECKOUT_BILL_CHANGED" },
          );
          assert.equal((await splitWith({})).status, "Recorded");
          const again = await bill();
          assert.equal(again.split.stale, false);
          assert.equal(again.consistent, true);
          assert.equal("matchesOrderApartFromSplit" in again, false);
          assert.deepEqual(
            again.split.parts.map((part) => part.amountMinor),
            evenly(left, 2),
          );
          const paid = await settleWith(server, {
            partNumber: 1,
            tip: { kind: "None" },
            tenderedMinor: "100000",
          });
          assert.equal(paid.bill.split.parts[0].payment.method, "Cash");
          assert.equal(paid.bill.owed.totalMinor, evenly(left, 2)[1]);
        }

        async function taxRoundingCancelledEnding() {
          await cookAndServeRound1([round1, round2]);
          const dish1 = String(items1[0].orderItemReference),
            dish2 = String(items2[0].orderItemReference);
          const recorded = () =>
            rows(
              "SELECT version,total_minor::text AS total FROM rms_ordering.order_tax_rounding_adjustment WHERE bill_order_id=$1 ORDER BY version",
              [orderReference],
            );
          // v15 b16: two $3.80 rounds ($0.49 tax each, the whole bill's $0.99): +$0.01 rounding.
          const before = await bill();
          assert.equal(before.taxRoundingMinor, "1");
          // A guest starts paying the whole table on their phone (TEST Provider stand-in), then
          // gives up: the Provider cancels it. Nothing was charged.
          const intents = new Map();
          const answer = (request, intent) => ({
            kind: "Snapshot",
            context: request.context,
            providerIntentReference: intent.reference,
            providerTransactionReference: null,
            paymentMethod: "OnlineCard",
            captureMode: "Automatic",
            status: intent.status,
            requestedAmount: intent.amount,
            authorizedAmount: { amountMinor: 0n, currencyCode: "CAD" },
            capturedAmount: { amountMinor: 0n, currencyCode: "CAD" },
            refundedAmount: { amountMinor: 0n, currencyCode: "CAD" },
            observedAt: new Date().toISOString(),
            evidenceDigest: sha256("intent:" + intent.reference + ":" + intent.status),
          });
          const phone = createDiningTableOnlinePayments({
            scope: ownerScope,
            providerAccountReference: provider,
            environment: "Test",
            provider: {
              async createIntent(request) {
                const intent = intents.get(request.idempotencyKey) ?? {
                  reference: "pi_TESTTAXC" + String(intents.size + 1).padStart(4, "0"),
                  status: "RequiresCustomerAction",
                  amount: request.amount,
                };
                intents.set(request.idempotencyKey, intent);
                intents.set(intent.reference, intent);
                return answer(request, intent);
              },
              async retrieveIntent(request) {
                return answer(request, intents.get(String(request.providerIntentReference)));
              },
              async cancelIntent(request) {
                const intent = intents.get(String(request.providerIntentReference));
                intent.status = "Cancelled";
                return answer(request, intent);
              },
            },
            transactions: transactions(),
            now,
            nextReference: fresh,
          });
          const guest = {
            diningSessionReference: sessionReference,
            guestSessionReference: guestSession,
            allowed: async () => true,
          };
          const paying = await phone.start(guest, {
            operationReference: fresh(),
            tip: { kind: "None" },
          });
          assert.equal(paying.attempt.totalMinor, before.owed.totalMinor);
          const stopped = await phone.stop(guest, id(0x700));
          assert.equal(stopped.attempt, null);
          assert.equal((await bill()).onlinePayment.status, "Cancelled");
          // Starting it recorded the bill's rounding (version 1, +1¢).
          assert.deepEqual(
            (await recorded()).map((row) => [row.version, row.total]),
            [[1, "1"]],
          );
          // v15 b16: a comp no longer moves the rounding, so to tell whether the cancelled attempt
          // fixed the bill, a version recorded for a bill as it no longer stands (−1¢ on round 1,
          // as the system rule had recorded BR C on v15) is the latest before the discounts.
          const stale = fresh();
          await admin.query("BEGIN");
          try {
            await admin.query(
              "SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)",
              [scope.brandReference, scope.storeReference],
            );
            await admin.query(
              "INSERT INTO rms_ordering.order_tax_rounding_adjustment (adjustment_id,brand_id,store_id,bill_order_id,version,supersedes_adjustment_id,rule_code,rule_version,basis_digest,total_minor,currency_code,recorded_at) VALUES ($1,$2,$3,$4::uuid,2,(SELECT adjustment_id FROM rms_ordering.order_tax_rounding_adjustment WHERE bill_order_id=$4::uuid AND version=1),'DEC_TAX_WHOLE_RECEIPT',2,$5,-1,'CAD',date_trunc('milliseconds',now()))",
              [
                stale,
                scope.brandReference,
                scope.storeReference,
                orderReference,
                "sha256:" + "c".repeat(64),
              ],
            );
            await admin.query(
              "INSERT INTO rms_ordering.order_tax_rounding_adjustment_line (adjustment_id,brand_id,store_id,bill_order_id,line_number,order_id,order_batch_id,tax_component_code,amount_minor) VALUES ($1,$2,$3,$4,1,$4,$5,'HST',-1)",
              [
                stale,
                scope.brandReference,
                scope.storeReference,
                orderReference,
                R1.batch.orderBatchReference,
              ],
            );
            await admin.query("COMMIT");
          } catch (error) {
            await admin.query("ROLLBACK");
            throw error;
          }
          // $0.50 off each dish (as in the TaxRounding case); the whole-bill tax stays 1¢ over
          // the rounds' (the discounts take exactly what the bill goes down by).
          for (const dish of [dish1, dish2])
            await comp(manager, {
              orderItemReferences: [dish],
              kind: "Amount",
              amountOffMinor: "50",
              reasonCode: "GOODWILL",
            });
          const after = await bill();
          const taxable = after.rounds.reduce((sum, r) => sum + BigInt(r.subtotalMinor), 0n);
          const charged = after.rounds.reduce(
            (sum, r) => sum + BigInt(r.taxMinor) - BigInt(r.taxRoundingMinor),
            0n,
          );
          assert.equal((taxable * 13n + 50n) / 100n - charged, 1n);
          assert.equal(after.taxRoundingMinor, "1", "the cancelled attempt fixed the rounding");
          assert.equal(after.consistent, true);
          const owed = after.owed.totalMinor;
          assert.equal(BigInt(owed), taxable + (taxable * 13n + 50n) / 100n);
          // The Orders panel's "To pay after comps" and the Order's detail read the same figure.
          const detail = await createPersistentMerchantOrderQueue({
            persistence: persistenceOf(server),
            quoteVersion: 1,
            acceptanceConfigured: true,
          })({ sessionCookie: server.sessionCookie, afterOrderReference: null, orderReference });
          const comps = detail.items[0].batches
            .flatMap((batch) => batch.compedItems)
            .reduce((sum, item) => sum + BigInt(item.amountMinor), 0n);
          assert.equal(detail.items[0].tableBill.totalMinor, owed);
          // v15 batch 9: the Total stays as ordered; the rounding (after the comps) is under them.
          assert.equal(detail.lines.totals.taxRounding.amountMinor, "0");
          assert.equal(detail.items[0].tableBill.taxRoundingMinor, "1");
          assert.equal(
            (BigInt(detail.lines.totals.total.amountMinor) - comps + 1n).toString(),
            owed,
          );
          // v15 b15 review: with comps, each round, the Tax and the Total staff read are the
          // bill's (after the comps, one tax figure), never the ordered block's tax.
          assert.deepEqual(
            detail.items[0].tableBill.rounds,
            billRoundsOf(after.rounds, orderReference),
          );
          for (const field of ["subtotalMinor", "taxMinor", "totalMinor"])
            assert.equal(
              detail.items[0].tableBill.rounds
                .reduce((sum, round) => sum + BigInt(round[field]), 0n)
                .toString(),
              after.owed[field],
            );
          // The guest's own phone bill too.
          await pageFacts();
          // Paid on the card machine: it records the rounding (version 1, 1¢) and takes exactly it.
          const paid = await settleWith(server, {
            method: "CardMachine",
            tip: { kind: "None" },
            tenderedMinor: null,
            slipReference: "TEST 0003",
          });
          assert.equal(paid.status, "Recorded");
          assert.equal(paid.bill.settlement.roundsMinor, owed);
          // Each discount recorded the bill as it then stood (versions 3 and 4), never the stale
          // −1¢; the payment took the last.
          assert.deepEqual(
            (await recorded()).map((row) => [row.version, row.total]),
            [
              [1, "1"],
              [2, "-1"],
              [3, "1"],
              [4, "1"],
            ],
          );
          const reported = await transactions().run((tx) =>
            listOrdersTaxRoundingLines(tx, scope, [orderReference]),
          );
          assert.equal(
            reported.reduce((sum, line) => sum + line.amountMinor, 0n),
            1n,
          );
          // Paid: the detail still reads what the payment took.
          const paidDetail = await createPersistentMerchantOrderQueue({
            persistence: persistenceOf(server),
            quoteVersion: 1,
            acceptanceConfigured: true,
          })({ sessionCookie: server.sessionCookie, afterOrderReference: null, orderReference });
          assert.equal(paidDetail.lines.totals.taxRounding.amountMinor, "0");
          assert.equal(paidDetail.items[0].tableBill.taxRoundingMinor, "1");
          assert.equal(
            (BigInt(paidDetail.lines.totals.total.amountMinor) - comps + 1n).toString(),
            owed,
          );
          // v15 b15: paid, the rounds are worked out from the recorded rounding (the table is not
          // read again) and are the rounds the payment took.
          assert.deepEqual(
            paidDetail.items[0].tableBill.rounds,
            billRoundsOf(after.rounds, orderReference),
          );
        }

        /**
         * v15 2026-11-06 (Fireside Table 5): the Store turned on "a new phone's first round waits
         * for staff" after round 1 went to the kitchen; round 2, the table guest's first, waits.
         * At checkout it is not on the bill (shown apart with what it would add), has no payment
         * deadline on Orders and is never cancelled by time on the close check. No payment is
         * taken while it waits (staff at the table, after an outage, or the guest's phone). Staff
         * "Send to kitchen" and a card machine payment at once: they run one after the other on
         * the bill's fence, and exactly one commits (the round goes on the bill; the payment
         * taken for the old amount is refused). Then the table pays the bill with the round.
         */
        async function heldAtCheckoutEnding() {
          const setting = await transactions().run((tx) =>
            changeDiningRoundHoldSetting(tx, ownerScope, {
              operationReference: fresh(),
              expectedVersion: 0,
              firstRoundNeedsStaff: true,
              actorReference: staffMember,
              observedAt: clock,
            }),
          );
          assert.equal(setting.firstRoundNeedsStaff, true);
          const held = await holdIfNeeded(R2.batch.submissionReference, tableGuest);
          assert.equal(held.status, "Waiting");
          const round2Minor = items2.reduce(
            (sum, item) => sum + item.pricing.total.amountMinor,
            0n,
          );
          const round1Minor = items1.reduce(
            (sum, item) => sum + item.pricing.total.amountMinor,
            0n,
          );
          assert.equal((await closing(server, "Begin")).phase, "Closing");

          // Checkout: round 1 is the bill; round 2 is shown apart, with what it would add.
          const open = await bill();
          assert.deepEqual(
            open.rounds.map((round) => [round.roundNumber, round.totalMinor]),
            [[1, round1Minor.toString()]],
          );
          assert.equal(open.owed.totalMinor, round1Minor.toString());
          assert.deepEqual(
            (open.waitingRounds ?? []).map((round) => [
              round.orderBatchReference,
              round.totalMinor,
            ]),
            [[R2.batch.orderBatchReference, round2Minor.toString()]],
          );
          assert.equal(open.consistent, true);
          // Orders: no payment deadline, nothing to cancel as unpaid; marked as waiting.
          const detail = await createPersistentMerchantOrderQueue({
            persistence: persistenceOf(server),
            quoteVersion: 1,
            acceptanceConfigured: true,
          })({ sessionCookie: server.sessionCookie, afterOrderReference: null, orderReference });
          const batch2 = detail.items[0].batches.find(
            (batch) => batch.orderBatchReference === R2.batch.orderBatchReference,
          );
          assert.equal(batch2.paymentDue, null);
          assert.equal(batch2.canCancelUnpaid, false);
          assert.notEqual(batch2.waitingForStaff ?? null, null);
          assert.equal(detail.items[0].tableBill.totalMinor, round1Minor.toString());
          // The close check: waiting for staff, never "cancelled automatically".
          const plan = await createMerchantDiningTableClosePlan({
            persistence: persistenceOf(manager),
            authentication: manager.authentication,
            resolveRefundConfiguration: async () => ({
              providerAccountReference: provider,
              environment: "Test",
            }),
          })({
            ...as(manager),
            query: { orderReference, diningSessionReference: sessionReference },
          });
          const planned = plan.rounds.find(
            (round) => round.orderBatchReference === R2.batch.orderBatchReference,
          );
          assert.deepEqual([planned.state, planned.cancelsAt], ["WaitingForStaff", null]);

          // No payment while it waits: at the table, after an outage, on the guest's phone.
          await assert.rejects(
            settleWith(server, {
              method: "CardMachine",
              tip: { kind: "None" },
              tenderedMinor: null,
              slipReference: "TEST 0004",
            }),
            { code: "TABLE_CHECKOUT_ROUNDS_WAITING" },
          );
          await assert.rejects(
            settleWith(server, {
              tip: { kind: "None" },
              recordedAfterOutage: true,
              takenAt: now(),
            }),
            { code: "TABLE_CHECKOUT_ROUNDS_WAITING" },
          );
          const phone = createDiningTableOnlinePayments({
            scope: ownerScope,
            providerAccountReference: provider,
            environment: "Test",
            provider: {
              async createIntent() {
                throw new Error("no Provider transaction may be created");
              },
              async retrieveIntent() {
                throw new Error("nothing to ask the Provider about");
              },
              async cancelIntent() {
                throw new Error("nothing to cancel");
              },
            },
            transactions: transactions(),
            now,
            nextReference: fresh,
          });
          await assert.rejects(
            phone.start(
              {
                diningSessionReference: sessionReference,
                guestSessionReference: guestSession,
                allowed: async () => true,
              },
              { operationReference: fresh(), tip: { kind: "None" } },
            ),
            { code: "TABLE_ONLINE_PAYMENT_ROUNDS_WAITING" },
          );
          assert.deepEqual(
            await rows("SELECT 1 FROM rms_payment.dining_table_settlement WHERE order_id=$1", [
              orderReference,
            ]),
            [],
          );

          // "Send to kitchen" and a card machine payment for the bill as staff saw it, at once.
          // A barrier on the bill's fence starts them together (deterministic, no sleeps).
          const heldRound = createMerchantDiningHeldRound({
            persistence: persistenceOf(server),
            authentication: server.authentication,
            payLater: () => payLater,
            cancellation: {
              cancelUnpaidForStaff: async () => {
                throw new Error("not cancelled here");
              },
            },
            now,
          });
          const barrier = new Client(context.clientConfig);
          await barrier.connect();
          await barrier.query("BEGIN");
          await barrier.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
            "OrderingOrderDisposition:" +
              [scope.brandReference, scope.storeReference, orderReference].join(":"),
          ]);
          const outcomes = Promise.allSettled([
            heldRound({
              ...as(server),
              command: {
                action: "Confirm",
                orderReference,
                orderBatchReference: R2.batch.orderBatchReference,
                operationReference: fresh(),
              },
            }),
            settleWith(server, {
              method: "CardMachine",
              tip: { kind: "None" },
              tenderedMinor: null,
              slipReference: "TEST 0005",
              owedMinor: open.owed.totalMinor,
            }),
          ]);
          for (let tries = 0; ; tries += 1) {
            const [waiting] = await rows(
              "SELECT count(*)::int AS n FROM pg_locks WHERE locktype='advisory' AND NOT granted",
            );
            if (waiting.n >= 2) break;
            if (tries > 400) assert.fail("both commands should wait on the bill's fence");
            await new Promise((resolve) => setTimeout(resolve, 25));
          }
          await barrier.query("COMMIT");
          await barrier.end();
          const [confirmed, payment] = await outcomes;
          assert.equal(confirmed.status, "fulfilled", String(confirmed.reason?.code ?? ""));
          assert.deepEqual(confirmed.value, { status: "Sent" });
          assert.equal(payment.status, "rejected", "a payment for the old bill was recorded");
          assert.match(payment.reason.code, /^TABLE_CHECKOUT_(ROUNDS_WAITING|BILL_CHANGED)$/u);
          assert.deepEqual(
            await rows("SELECT 1 FROM rms_payment.dining_table_settlement WHERE order_id=$1", [
              orderReference,
            ]),
            [],
          );

          // Round 2 is on the bill now; the table pays it.
          const now2 = await bill();
          assert.deepEqual(now2.waitingRounds, []);
          assert.equal(now2.owed.totalMinor, (round1Minor + round2Minor).toString());
          const paid = await settleWith(server, {
            method: "CardMachine",
            tip: { kind: "None" },
            tenderedMinor: null,
            slipReference: "TEST 0006",
            owedMinor: now2.owed.totalMinor,
          });
          assert.equal(paid.status, "Recorded");
          assert.equal(paid.bill.settlement.roundsMinor, now2.owed.totalMinor);
        }

        /**
         * v15 b16 (DEC-COMP-BILL-CENT): a comp or discount takes off exactly what the bill goes
         * down by. The bill's tax is worked out once over the whole bill, so the dishes' own tax
         * can be a cent more or less than the change; that cent is on the reduction's tax
         * (tax_rounding_minor), never left as a gap between the comps and the bill.
         */
        /**
         * v15 b16 (DEC-COMP-BILL-CENT). `mode`: "Whole" comps both $12.50 dishes at once, "Partial"
         * comps one then takes 50 % off the other, "Up" comps both $3.80 dishes (b16 review: the
         * bill's tax a cent over its rounds', so the comps take a cent more than the dishes).
         */
        async function compCentsEnding(mode) {
          const whole = mode !== "Partial";
          const up = mode === "Up";
          await cookAndServeRound1([round1, round2]);
          const dish1 = String(items1[0].orderItemReference),
            dish2 = String(items2[0].orderItemReference);
          assert.deepEqual(
            [price(items1[0]), price(items2[0])].map((p) => [p.net, p.tax, p.total]),
            up
              ? [
                  [380n, 49n, 429n],
                  [380n, 49n, 429n],
                ]
              : [
                  [1250n, 163n, 1413n],
                  [1250n, 163n, 1413n],
                ],
          );
          const original = BigInt((await bill()).owed.totalMinor);
          assert.equal(original, up ? 859n : 2825n);
          const previewOf = (who, command) =>
            createMerchantDiningItemCompPreview({
              persistence: persistenceOf(who),
              authentication: who.authentication,
              nextReference: fresh,
              installContext: async (tx, selected) => {
                await tx.query(
                  "SELECT set_config('bop.tenant_id',$1,true),set_config('bop.brand_id',$2,true),set_config('bop.store_id',$3,true)",
                  [selected.tenantReference, selected.brandReference, selected.storeReference],
                );
              },
            })({
              ...as(who),
              command: {
                orderReference,
                orderItemReferences: [dish1],
                kind: "Comp",
                percent: null,
                amountOffMinor: null,
                ...command,
              },
            });
          const records = () =>
            rows(
              "SELECT order_item_id::text AS item,kind,net_minor::text AS net,tax_minor::text AS tax,total_minor::text AS total,tax_rounding_minor::text AS share FROM rms_ordering.order_item_price_reduction WHERE order_id=$1 ORDER BY decided_at,order_item_id",
              [orderReference],
            );
          const sum = (values) => values.reduce((total, value) => total + BigInt(value), 0n);
          const reductionsNow = async () => sum((await records()).map((row) => row.total));
          // A server without the comp permission can't even ask what it would come to.
          await assert.rejects(previewOf(server, {}), { code: "ITEM_COMP_PERMISSION_DENIED" });
          /** One decision: the button's amount, then the comp with it; the bill goes down by it. */
          const decide = async (command, expectedMinor) => {
            const before = BigInt((await bill()).owed.totalMinor);
            const shown = await previewOf(manager, command);
            assert.equal(shown.status, "Preview");
            assert.equal(shown.totalMinor, expectedMinor.toString());
            // Asking records nothing.
            assert.equal((await records()).length, recordedSoFar);
            // A button that showed another amount (the table changed meanwhile) is refused.
            await assert.rejects(
              comp(manager, {
                ...command,
                reasonCode: "GOODWILL",
                expectedTotalMinor: (expectedMinor + 1n).toString(),
              }),
              { code: "ITEM_COMP_CONFLICT" },
            );
            const recorded = await comp(manager, {
              ...command,
              reasonCode: "GOODWILL",
              expectedTotalMinor: shown.totalMinor,
            });
            assert.equal(recorded.status, "Recorded");
            assert.equal(sum(recorded.reductions.map((entry) => entry.amountMinor)), expectedMinor);
            const after = await bill();
            assert.equal(after.consistent, true);
            assert.equal(before - BigInt(after.owed.totalMinor), expectedMinor);
            recordedSoFar = (await records()).length;
            return after;
          };
          let recordedSoFar = 0;
          let after;
          if (up) {
            // Both $3.80 dishes at once: $8.59, the bill. The dishes are $4.29 each (858); the
            // whole bill's extra cent of tax is on the last dish's comp (+1).
            after = await decide({ orderItemReferences: [dish1, dish2].sort() }, 859n);
            assert.deepEqual(
              (await records()).map((row) => [row.net, row.tax, row.total, row.share]),
              [
                ["380", "49", "429", "0"],
                ["380", "50", "430", "1"],
              ],
            );
            assert.equal(after.owed.totalMinor, "0");
            assert.ok(after.rounds.every((round) => round.totalMinor === "0"));
            // The bill's tax rounding is still +$0.01, now recorded (no payment will record it).
            assert.equal(after.taxRoundingMinor, "1");
            assert.deepEqual(
              await rows(
                "SELECT total_minor::text AS total FROM rms_ordering.order_tax_rounding_adjustment WHERE bill_order_id=$1 ORDER BY version DESC LIMIT 1",
                [orderReference],
              ),
              [{ total: "1" }],
            );
          } else if (whole) {
            // Both dishes at once: $28.25 (v15 offered "Comp $28.26" and recorded 1413 + 1413).
            after = await decide({ orderItemReferences: [dish1, dish2].sort() }, 2825n);
            assert.deepEqual(
              (await records()).map((row) => [row.net, row.tax, row.total, row.share]),
              [
                ["1250", "163", "1413", "0"],
                ["1250", "162", "1412", "-1"],
              ],
            );
            assert.equal(after.owed.totalMinor, "0");
            assert.ok(after.rounds.every((round) => round.totalMinor === "0"));
            // The bill's tax rounding is what it was before the comp (−$0.01), now recorded.
            assert.equal(after.taxRoundingMinor, "-1");
            assert.deepEqual(
              await rows(
                "SELECT total_minor::text AS total FROM rms_ordering.order_tax_rounding_adjustment WHERE bill_order_id=$1 ORDER BY version DESC LIMIT 1",
                [orderReference],
              ),
              [{ total: "-1" }],
            );
          } else {
            // One dish comped: $14.12 off (the bill goes from $28.25 to $14.13, one $12.50 dish
            // with its own $1.63 tax), then 50 % off the other: $7.07 off, $7.06 left.
            await decide({ orderItemReferences: [dish1] }, 1412n);
            assert.equal((await bill()).owed.totalMinor, "1413");
            after = await decide(
              { orderItemReferences: [dish2], kind: "Percent", percent: 50 },
              707n,
            );
            assert.deepEqual(
              (await records()).map((row) => [row.kind, row.net, row.tax, row.total, row.share]),
              [
                ["Comp", "1250", "162", "1412", "-1"],
                ["Percent", "625", "82", "707", "0"],
              ],
            );
            // 6.25 × 13 % = 0.8125 → $0.81: what is left is $6.25 and its whole-bill tax.
            assert.equal(after.owed.totalMinor, "706");
          }
          // The reductions and what is still owed are the bill before them, to the cent.
          assert.equal((await reductionsNow()) + BigInt(after.owed.totalMinor), original);
          // The database checks the cent too: a share on a dish's tax must match the tax, and is
          // never more than nine cents (b16 review: it was a dollar).
          // ($1.00 off a $12.50 or $3.80 dish takes $0.13 of its tax: 13 with a −1 share would be 12.)
          for (const [tax, share, pattern] of [
            [13, -1, /price reduction amount mismatch/u],
            [23, 10, /order_item_price_reduction_tax_rounding/u],
            [3, -10, /order_item_price_reduction_tax_rounding/u],
          ])
            await assert.rejects(
              (async () => {
                await admin.query("BEGIN");
                try {
                  await admin.query(
                    "SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)",
                    [scope.brandReference, scope.storeReference],
                  );
                  await admin.query(
                    "INSERT INTO rms_ordering.order_item_price_reduction (reduction_id,operation_id,brand_id,store_id,order_id,order_batch_id,order_item_id,kind,percent,net_minor,tax_minor,fee_minor,total_minor,currency_code,reason_code,actor_id,permission_code,audit_id,decided_at,tax_rounding_minor) VALUES ($1,$2,$3,$4,$5,$6,$7,'Amount',NULL,100,$8,0,$9,'CAD','GOODWILL',$10,'ordering.order.comp',$11,date_trunc('milliseconds',now()),$12)",
                    [
                      fresh(),
                      fresh(),
                      scope.brandReference,
                      scope.storeReference,
                      orderReference,
                      R1.batch.orderBatchReference,
                      dish1,
                      tax,
                      100 + tax,
                      id(0x701),
                      fresh(),
                      share,
                    ],
                  );
                } finally {
                  await admin.query("ROLLBACK");
                }
              })(),
              pattern,
            );
          // Append-only, the cent with it.
          await assert.rejects(
            admin.query("UPDATE rms_ordering.order_item_price_reduction SET tax_rounding_minor=0"),
            /append-only/u,
          );
          // Ordering's priced total is the bill.
          const pricedNow = () =>
            transactions().run((tx) =>
              createPostgresOrderPricedAmountSource({ ...scope, authorize: async () => true })(tx, {
                orderReference,
                observedAt: now(),
              }),
            );
          // b16 review: with the +$0.01 the comps (859) are more than the Order's dishes (858); the
          // Order's recorded rounding gives the cent back, so it prices at $0.00 (it was unavailable).
          const pricedAfterComps = await pricedNow();
          assert.equal(pricedAfterComps.pricedTotalMinor, BigInt(after.owed.totalMinor));
          if (up)
            assert.deepEqual(
              [
                pricedAfterComps.submittedTotalMinor,
                pricedAfterComps.cancelledBatchTotalMinor,
                pricedAfterComps.taxRoundingMinor,
              ],
              [858n, 859n, 1n],
            );
          let paidMinor = 0n;
          if (whole) {
            await assert.rejects(settleWith(server, {}), { code: "TABLE_CHECKOUT_NOTHING_OWED" });
          } else {
            const paid = await settleWith(server, {
              tip: { kind: "None" },
              tenderedMinor: "100000",
            });
            assert.equal(paid.status, "Recorded");
            assert.equal(paid.bill.settlement.roundsMinor, after.owed.totalMinor);
            paidMinor = BigInt(paid.bill.settlement.roundsMinor);
            assert.equal((await pricedNow()).pricedTotalMinor, paidMinor);
          }
          // Reports (as the reports page composes them): the comps with their tax are what came
          // off the bill, and with what was paid they are the bill before, to the cent; the tax is
          // the bill's whole-bill tax after the comps.
          if (up) {
            // Nothing to pay: the table closes without a payment, as the Tables page does it (the
            // close check, the Order, then the table), and its phone reads a $0.00 receipt.
            const closePlan = await createMerchantDiningTableClosePlan({
              persistence: persistenceOf(server),
              authentication: server.authentication,
              resolveRefundConfiguration: async () => ({
                providerAccountReference: provider,
                environment: "Test",
              }),
            })({
              ...as(server),
              query: { orderReference, diningSessionReference: sessionReference },
            });
            assert.deepEqual(closePlan.closeBlockers, []);
            const progress = await createMerchantDiningOrderProgress({
              persistence: persistenceOf(server),
              locale: "en-CA",
              authentication: server.authentication,
            })({ ...as(server), query: { orderReference } });
            const closed = await createMerchantDiningOrderCloseCommand({
              persistence: persistenceOf(server),
              authentication: server.authentication,
              resolveConfiguration: createDiningOrderCloseConfiguration({
                ...ownerScope,
                providerAccountReference: provider,
                environment: "Test",
              }),
              newReference: fresh,
              audit: { retentionPolicyCode: "ORDER_AUDIT", retentionPolicyVersion: 1 },
            })({
              ...as(server),
              command: {
                orderReference,
                operationReference: fresh(),
                expectedOrderVersion: progress.currentOrderVersion,
                expectedClosureVersion: progress.closureVersion,
                reasonCode: "ORDER_COMPLETED",
              },
            });
            assert.equal(closed.status, "Committed");
            assert.equal((await closing(server, "Finalize")).phase, "Closed");
            assert.equal((await pricedNow()).pricedTotalMinor, 0n);
            const receipt = await settledReceiptFor({
              scope,
              ownerScope,
              transactions: transactions(),
              phone: tablePhone,
              provider,
            });
            assert.notEqual(receipt, null);
            assert.equal(receipt.paidMinor, "0");
            assert.equal(receipt.ordersTotalMinor, "0");
          }
          const report = await salesReport();
          assert.equal(report.summary.grossSalesMinor, up ? "760" : "2500");
          assert.equal(report.summary.compCount, 2);
          assert.equal(BigInt(report.summary.compsWithTaxMinor), await reductionsNow());
          assert.equal(BigInt(report.summary.compsWithTaxMinor) + paidMinor, original);
          assert.equal(report.summary.taxMinor, whole ? "0" : "81");
          assert.equal(
            BigInt(report.summary.netSalesMinor) + BigInt(report.summary.taxMinor),
            paidMinor,
          );
          // The day-end settlement's line: what managers took off today.
          const decided = await transactions().run((tx) =>
            listStorePriceReductionsDecided(tx, scope, {
              startsAt: time(-minutes(120)),
              endsAt: new Date(Date.now() + 1000).toISOString(),
            }),
          );
          assert.equal(
            decided.reduce((total, record) => total + record.totalMinor, 0n),
            await reductionsNow(),
          );
          assert.deepEqual(
            decided.map((record) => record.taxRoundingMinor),
            up ? [0n, 1n] : whole ? [0n, -1n] : [-1n, 0n],
          );
        }

        /**
         * Batch 60: comp 1 of 2 × Beef noodles, then the other one, under the restricted role.
         */
        async function compPartOfLineEnding() {
          await cookAndServeRound1([round1, round2]);
          const line = String(items1[0].orderItemReference),
            other = String(items2[0].orderItemReference);
          assert.equal(items1[0].quantity, 2);
          assert.deepEqual(
            [price(items1[0]), price(items2[0])].map((p) => [p.net, p.tax, p.total]),
            [
              [2500n, 325n, 2825n],
              [1250n, 163n, 1413n],
            ],
          );
          const original = BigInt((await bill()).owed.totalMinor);
          assert.equal(original, 4238n);
          const previewOf = (command) =>
            createMerchantDiningItemCompPreview({
              persistence: persistenceOf(manager),
              authentication: manager.authentication,
              nextReference: fresh,
              installContext: async (tx, selected) => {
                await tx.query(
                  "SELECT set_config('bop.tenant_id',$1,true),set_config('bop.brand_id',$2,true),set_config('bop.store_id',$3,true)",
                  [selected.tenantReference, selected.brandReference, selected.storeReference],
                );
              },
            })({
              ...as(manager),
              command: {
                orderReference,
                orderItemReferences: [line],
                kind: "Comp",
                percent: null,
                amountOffMinor: null,
                ...command,
              },
            });
          const records = () =>
            rows(
              "SELECT order_item_id::text AS item,kind,net_minor::text AS net,tax_minor::text AS tax,total_minor::text AS total,tax_rounding_minor::text AS share,comped_quantity AS dishes FROM rms_ordering.order_item_price_reduction WHERE order_id=$1 ORDER BY decided_at,reduction_id",
              [orderReference],
            );
          const one = [{ orderItemReference: line, quantity: 1 }];
          const sum = (values) => values.reduce((total, value) => total + BigInt(value), 0n);
          const queue = async () =>
            (
              await createPersistentMerchantOrderQueue({
                persistence: persistenceOf(manager),
                quoteVersion: 1,
                acceptanceConfigured: true,
              })({
                sessionCookie: manager.sessionCookie,
                afterOrderReference: null,
                orderReference,
              })
            ).items[0];
          // Before: the whole line is offered, as before.
          assert.ok((await queue()).batches.some((b) => b.compableItems.includes(line)));
          // 1 of 2: one bowl's $12.50 and its half-up share of the line's tax ($1.63).
          const shown = await previewOf({ compQuantities: one });
          assert.deepEqual(
            [shown.totalMinor, shown.lines],
            [
              "1413",
              [
                {
                  orderItemReference: line,
                  amountMinor: "1413",
                  compedQuantity: 1,
                  lineQuantity: 2,
                },
              ],
            ],
          );
          // Not chosen: the whole line, as before ($28.25).
          assert.equal((await previewOf({})).totalMinor, "2825");
          const operation = fresh();
          const first = await comp(manager, {
            orderItemReferences: [line],
            compQuantities: one,
            reasonCode: "WRONG_DISH",
            operationReference: operation,
            expectedTotalMinor: "1413",
          });
          assert.equal(first.status, "Recorded");
          assert.deepEqual(
            first.reductions.map((r) => [r.amountMinor, r.compedQuantity, r.lineQuantity]),
            [["1413", 1, 2]],
          );
          // The same request again (a lost answer) is the same comp, never a second one.
          const again = await comp(manager, {
            orderItemReferences: [line],
            compQuantities: one,
            reasonCode: "WRONG_DISH",
            operationReference: operation,
          });
          assert.equal(again.status, "AlreadyRecorded");
          // ...and the same reference for another count is refused.
          await assert.rejects(
            comp(manager, {
              orderItemReferences: [line],
              compQuantities: [{ orderItemReference: line, quantity: 2 }],
              reasonCode: "WRONG_DISH",
              operationReference: operation,
            }),
            { code: "ITEM_COMP_CONFLICT" },
          );
          let now1 = await bill();
          assert.equal(now1.consistent, true);
          assert.equal(now1.owed.totalMinor, "2825");
          const billLine = now1.rounds
            .flatMap((round) => round.items)
            .find((item) => item.orderItemReference === line);
          // The line stays at its price; its comp says 1 of the 2.
          assert.deepEqual(
            [billLine.quantity, billLine.subtotalMinor, billLine.totalMinor, billLine.reduction],
            [
              2,
              "2500",
              "1412",
              {
                kind: "Comp",
                percent: null,
                amountMinor: "1413",
                netMinor: "1250",
                compedQuantity: 1,
              },
            ],
          );
          // Orders: the comp is on the record with its count; the line still offers the other bowl.
          const afterFirst = await queue();
          assert.deepEqual(
            afterFirst.batches
              .flatMap((b) => b.compedItems)
              .map((c) => [c.orderItemReference, c.compedQuantity, c.lineQuantity, c.amountMinor]),
            [[line, 1, 2, "1413"]],
          );
          assert.ok(afterFirst.batches.some((b) => b.compableItems.includes(line)));
          // More than is left, or a percentage on a line comped in part, is refused.
          await assert.rejects(
            previewOf({ compQuantities: [{ orderItemReference: line, quantity: 2 }] }),
            {
              code: "ITEM_COMP_NOT_THAT_MANY",
            },
          );
          await assert.rejects(
            comp(manager, {
              orderItemReferences: [line],
              compQuantities: [{ orderItemReference: line, quantity: 2 }],
            }),
            { code: "ITEM_COMP_NOT_THAT_MANY" },
          );
          await assert.rejects(
            comp(manager, { orderItemReferences: [line], kind: "Percent", percent: 50 }),
            { code: "ITEM_COMP_ALREADY_COMPED" },
          );
          // The other bowl (the dishes left, not named): $12.50 and the $1.62 left of the tax.
          assert.equal((await previewOf({})).totalMinor, "1412");
          const second = await comp(manager, {
            orderItemReferences: [line],
            reasonCode: "LONG_WAIT",
            expectedTotalMinor: "1412",
          });
          assert.equal(second.status, "Recorded");
          assert.deepEqual(
            (await records()).map((r) => [
              r.item,
              r.kind,
              r.net,
              r.tax,
              r.total,
              r.share,
              r.dishes,
            ]),
            [
              [line, "Comp", "1250", "163", "1413", "0", 1],
              [line, "Comp", "1250", "162", "1412", "0", 1],
            ],
          );
          now1 = await bill();
          assert.equal(now1.owed.totalMinor, "1413");
          const wholeLine = now1.rounds
            .flatMap((round) => round.items)
            .find((item) => item.orderItemReference === line);
          // Both bowls comped: the line reads comped (no count), at its price, and owes nothing.
          assert.deepEqual(
            [wholeLine.subtotalMinor, wholeLine.totalMinor, wholeLine.reduction?.amountMinor],
            ["2500", "0", "2825"],
          );
          assert.equal(wholeLine.reduction?.compedQuantity, undefined);
          // A line comped in full can't be comped again; it is no longer offered.
          await assert.rejects(comp(manager, { orderItemReferences: [line] }), {
            code: "ITEM_COMP_ALREADY_COMPED",
          });
          const afterBoth = await queue();
          assert.ok(!afterBoth.batches.some((b) => b.compableItems.includes(line)));
          assert.ok(afterBoth.batches.some((b) => b.compableItems.includes(other)));
          assert.equal(afterBoth.batches.flatMap((b) => b.compedItems).length, 2);
          // The database holds the same rules: no comp beyond the line, no whole-line reduction
          // beside comps, the count only on a comp, and the amounts by the dishes covered so far.
          const insert = async (values) => {
            await admin.query("BEGIN");
            try {
              await admin.query(
                "SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)",
                [scope.brandReference, scope.storeReference],
              );
              await admin.query(
                "INSERT INTO rms_ordering.order_item_price_reduction (reduction_id,operation_id,brand_id,store_id,order_id,order_batch_id,order_item_id,kind,percent,net_minor,tax_minor,fee_minor,total_minor,currency_code,reason_code,actor_id,permission_code,audit_id,decided_at,comped_quantity) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NULL,$9,$10,0,$11,'CAD','GOODWILL',$12,'ordering.order.comp',$13,date_trunc('milliseconds',now()),$14)",
                [
                  fresh(),
                  fresh(),
                  scope.brandReference,
                  scope.storeReference,
                  orderReference,
                  values.batch ?? R1.batch.orderBatchReference,
                  values.item ?? line,
                  values.kind ?? "Comp",
                  values.net,
                  values.tax,
                  values.net + values.tax,
                  id(0x701),
                  fresh(),
                  values.dishes,
                ],
              );
            } finally {
              await admin.query("ROLLBACK");
            }
          };
          await assert.rejects(insert({ net: 1250, tax: 163, dishes: 1 }), /covers more dishes/u);
          await assert.rejects(insert({ net: 2500, tax: 325, dishes: null }), /already reduced/u);
          await assert.rejects(
            insert({ kind: "Amount", net: 100, tax: 13, dishes: 1 }),
            /names dishes only for a comp/u,
          );
          // Three more dishes of a line of two: the amounts can't follow them either.
          await assert.rejects(insert({ net: 1250, tax: 163, dishes: 3 }), /amount mismatch/u);
          // On the other line (one bowl): a comp of it must take its whole price.
          await assert.rejects(
            insert({
              batch: R2.batch.orderBatchReference,
              item: other,
              net: 1250,
              tax: 162,
              dishes: 1,
            }),
            /price reduction amount mismatch/u,
          );
          await assert.rejects(
            admin.query("UPDATE rms_ordering.order_item_price_reduction SET comped_quantity=2"),
            /append-only/u,
          );
          // The table pays the rest; the comps and the payment are the bill before, to the cent.
          const paid = await settleWith(server, { tip: { kind: "None" }, tenderedMinor: "100000" });
          assert.equal(paid.status, "Recorded");
          assert.equal(paid.bill.settlement.roundsMinor, "1413");
          const comped = sum((await records()).map((r) => r.total));
          assert.equal(comped, 2825n);
          assert.equal(comped + 1413n, original);
          const report = await salesReport();
          assert.equal(report.summary.grossSalesMinor, "3750");
          // One line of two bowls comped (in two parts), with its tax: $28.25. b64: 2 portions.
          assert.equal(report.summary.compCount, 2);
          assert.equal(report.summary.compsWithTaxMinor, "2825");
          assert.equal(
            BigInt(report.summary.netSalesMinor) + BigInt(report.summary.taxMinor),
            1413n,
          );
          const decided = await transactions().run((tx) =>
            listStorePriceReductionsDecided(tx, scope, {
              startsAt: time(-minutes(120)),
              endsAt: new Date(Date.now() + 1000).toISOString(),
            }),
          );
          assert.deepEqual(
            decided.map((r) => [r.totalMinor, r.compedQuantity, r.lineQuantity]),
            [
              [1413n, 1, 2],
              [1412n, 1, 2],
            ],
          );
          // The day-end "Taken off bills" line reads the same: 2 portions (份), $28.25, as Reports.
          assert.deepEqual(managerCompsTakenOff(decided), {
            count: report.summary.compCount,
            amountMinor: report.summary.compsWithTaxMinor,
            currencyCode: "CAD",
          });
          assert.equal(managerCompsTakenOff(decided).count, 2);
        }

        /**
         * Batch 61 (v15 b60 live, order 54): 3 × Beef noodles ($42.38), 1 comped; three 1-dish
         * comps at once, each with its own reference, under the restricted role.
         */
        async function compPartOfLineRaceEnding() {
          await cookAndServeRound1([round1, round2]);
          const line = String(items1[0].orderItemReference);
          assert.equal(items1[0].quantity, 3);
          const lineTotal = price(items1[0]).total;
          assert.equal(lineTotal, 4238n);
          const original = BigInt((await bill()).owed.totalMinor);
          const one = [{ orderItemReference: line, quantity: 1 }];
          const first = await comp(manager, {
            orderItemReferences: [line],
            compQuantities: one,
            reasonCode: "WRONG_DISH",
          });
          assert.equal(first.status, "Recorded");
          // Two left: each of the three asks for 1 (fewer than are left, as the dialog sends it).
          const raced = await Promise.allSettled(
            [0, 1, 2].map(() =>
              comp(manager, {
                orderItemReferences: [line],
                compQuantities: one,
                reasonCode: "WRONG_DISH",
              }),
            ),
          );
          const told = raced.map((outcome) =>
            outcome.status === "fulfilled" ? outcome.value.status : outcome.reason?.code,
          );
          assert.deepEqual(
            [...told].sort(),
            ["ITEM_COMP_NOT_THAT_MANY", "Recorded", "Recorded"],
            JSON.stringify(raced.map((o) => String(o.reason ?? o.status))),
          );
          const recorded = await rows(
            "SELECT comped_quantity AS dishes,total_minor::text AS total,tax_rounding_minor::text AS share FROM rms_ordering.order_item_price_reduction WHERE order_id=$1 AND order_item_id=$2 ORDER BY decided_at,reduction_id",
            [orderReference, line],
          );
          assert.deepEqual(
            recorded.map((r) => r.dishes),
            [1, 1, 1],
          );
          // The comps take off exactly the line, to the cent (and the whole bill's tax cents they
          // carry), and the bill goes down by exactly what they record.
          const takenOff = recorded.reduce((sum, r) => sum + BigInt(r.total), 0n);
          assert.equal(
            recorded.reduce((sum, r) => sum + BigInt(r.total) - BigInt(r.share), 0n),
            lineTotal,
            JSON.stringify(recorded),
          );
          const after = await bill();
          assert.equal(after.consistent, true);
          assert.equal(BigInt(after.owed.totalMinor), original - takenOff);
          // Nothing left: the rest of the line or a percentage is "already comped"; a count (the
          // dialog names one only while more dishes are left) is still "fewer are left".
          for (const [command, code] of [
            [{}, "ITEM_COMP_ALREADY_COMPED"],
            [{ kind: "Percent", percent: 10 }, "ITEM_COMP_ALREADY_COMPED"],
            [{ compQuantities: one }, "ITEM_COMP_NOT_THAT_MANY"],
          ])
            await assert.rejects(comp(manager, { orderItemReferences: [line], ...command }), {
              code,
            });
        }

        async function compedWholeEnding() {
          const recordPartySize = await partySizeWhileOpen();
          await notPreparedRound1();
          const servedOnOrdering = await cookAndServeRound1(undefined, { notPrepared: true });
          // The dish no one cooked or served counts as served (round 2's was taken off the bill).
          assert.deepEqual(
            servedOnOrdering.items.map((item) => [item.batchSequence, item.phase]),
            [
              [1, "Fulfilled"],
              [2, "Cancelled"],
            ],
          );
          // Closing summary: round 2's dish, taken off the bill before payment, is listed (never sold).
          assert.deepEqual((await tonightFacts()).cancelled.removedBeforePayment, {
            dishCount: items2.reduce((sum, item) => sum + item.quantity, 0),
            amountMinor: items2
              .reduce((sum, item) => sum + item.pricing.total.amountMinor, 0n)
              .toString(),
          });
          // v15 batch 9 review: staff split the bill, then a manager comps everything during
          // checkout and staff cancel it. With $0 owed, cancelling records no "pay whole" plan,
          // but the split belonged to that checkout: the next one starts from the whole bill,
          // never the old parts with "the bill changed, split it again".
          const splitFirst = await createMerchantDiningTableSplit({
            persistence: persistenceOf(server),
            authentication: server.authentication,
            nextReference: fresh,
          })({
            ...as(server),
            command: {
              operationReference: fresh(),
              diningSessionReference: sessionReference,
              mode: "Even",
              people: 2,
              rounds: null,
            },
          });
          assert.equal(splitFirst.status, "Recorded");
          assert.equal(splitFirst.bill.split.parts.length, 2);
          // v15 b11 (BR C, order 141): the split had recorded a −$0.01 tax rounding for the bill
          // (set here as the system rule had recorded it on v15: a version superseding the last,
          // one line on round 1). Comping every dish then took their full amounts off, so the
          // Order priced at −$0.01 and the table could be neither read, cancelled nor closed.
          const roundingVersions = () =>
            rows(
              "SELECT version,total_minor::text AS total FROM rms_ordering.order_tax_rounding_adjustment WHERE bill_order_id=$1 ORDER BY version",
              [orderReference],
            );
          const recordStaleRounding = async () => {
            const versions = await roundingVersions();
            const adjustment = fresh();
            await admin.query("BEGIN");
            try {
              await admin.query(
                "SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)",
                [scope.brandReference, scope.storeReference],
              );
              await admin.query(
                "INSERT INTO rms_ordering.order_tax_rounding_adjustment (adjustment_id,brand_id,store_id,bill_order_id,version,supersedes_adjustment_id,rule_code,rule_version,basis_digest,total_minor,currency_code,recorded_at) VALUES ($1,$2,$3,$4::uuid,$5::int,(SELECT adjustment_id FROM rms_ordering.order_tax_rounding_adjustment WHERE bill_order_id=$4::uuid AND version=$5::int-1),'DEC_TAX_WHOLE_RECEIPT',2,$6,-1,'CAD',date_trunc('milliseconds',now()))",
                [
                  adjustment,
                  scope.brandReference,
                  scope.storeReference,
                  orderReference,
                  versions.length + 1,
                  "sha256:" + "b".repeat(64),
                ],
              );
              await admin.query(
                "INSERT INTO rms_ordering.order_tax_rounding_adjustment_line (adjustment_id,brand_id,store_id,bill_order_id,line_number,order_id,order_batch_id,tax_component_code,amount_minor) VALUES ($1,$2,$3,$4,1,$4,$5,'HST',-1)",
                [
                  adjustment,
                  scope.brandReference,
                  scope.storeReference,
                  orderReference,
                  R1.batch.orderBatchReference,
                ],
              );
              await admin.query("COMMIT");
            } catch (error) {
              await admin.query("ROLLBACK");
              throw error;
            }
          };
          await recordStaleRounding();
          const comped = await comp(manager, {
            orderItemReferences: items1.map((item) => String(item.orderItemReference)),
          });
          assert.equal(comped.status, "Recorded");
          // The comp recorded the bill's rounding again, for the bill as it now stands: nothing.
          assert.deepEqual((await roundingVersions()).at(-1)?.total, "0");
          // A table left as v15 left BR C (the −$0.01 version recorded after every dish was comped)
          // is still read: nothing to pay, checkout can be cancelled and the table closed.
          await recordStaleRounding();
          const stuck = await bill();
          // Read (it was 503 on v15): every round comes to nothing; the old split says split again.
          assert.equal(
            stuck.rounds.reduce((sum, round) => sum + BigInt(round.totalMinor), 0n),
            0n,
          );
          assert.equal(stuck.taxRoundingMinor, "0");
          assert.equal(stuck.split.stale, true);
          assert.equal(stuck.matchesOrderApartFromSplit, true);
          // v15 b12: nothing is owed, and the old parts' amounts are never what the guest's phone
          // or the Tables list say is to pay ($28.25 on a $0.00 bill on v15); no new plan either.
          assert.equal(stuck.owed.totalMinor, "0");
          assert.equal(stuck.split.remainingMinor, "0");
          assert.equal((await pageFacts()).owedMinor, 0n);
          // v15 b12 (BR C): the close check reads the bill as Close does (its rounding recorded
          // again first), not "couldn't check" while Close itself works; it records nothing.
          const versionsBeforePlan = await roundingVersions();
          const stuckPlan = await createMerchantDiningTableClosePlan({
            persistence: persistenceOf(server),
            authentication: server.authentication,
            resolveRefundConfiguration: async () => ({
              providerAccountReference: provider,
              environment: "Test",
            }),
          })({
            ...as(server),
            query: { orderReference, diningSessionReference: sessionReference },
          });
          assert.deepEqual(stuckPlan.closeBlockers, []);
          assert.deepEqual(await roundingVersions(), versionsBeforePlan);
          assert.equal((await closing(server, "Cancel")).phase, "Active");
          // Cancelling recorded the bill's rounding as it stands, so Ordering prices it at $0.00.
          assert.deepEqual((await roundingVersions()).at(-1)?.total, "0");
          assert.deepEqual(
            await rows(
              "SELECT mode FROM rms_payment.dining_table_split_plan WHERE order_id=$1 ORDER BY plan_version",
              [orderReference],
            ),
            [{ mode: "Even" }],
          );
          assert.equal((await bill()).split, null);
          assert.equal((await closing(server, "Begin")).phase, "Closing");
          const owedNow = await bill();
          assert.equal(owedNow.split, null);
          assert.equal(owedNow.consistent, true);
          assert.equal(owedNow.owed.totalMinor, "0");
          // Nothing to pay: a payment is refused, and nothing stops the table from closing.
          await assert.rejects(settleWith(server, {}), { code: "TABLE_CHECKOUT_NOTHING_OWED" });
          const closePlan = await createMerchantDiningTableClosePlan({
            persistence: persistenceOf(server),
            authentication: server.authentication,
            resolveRefundConfiguration: async () => ({
              providerAccountReference: provider,
              environment: "Test",
            }),
          })({
            ...as(server),
            query: { orderReference, diningSessionReference: sessionReference },
          });
          assert.deepEqual(closePlan.closeBlockers, []);
          // A server closes it as the Tables page does: the Order, then the table.
          const progress = await createMerchantDiningOrderProgress({
            persistence: persistenceOf(server),
            locale: "en-CA",
            authentication: server.authentication,
          })({ ...as(server), query: { orderReference } });
          const closed = await createMerchantDiningOrderCloseCommand({
            persistence: persistenceOf(server),
            authentication: server.authentication,
            resolveConfiguration: createDiningOrderCloseConfiguration({
              ...ownerScope,
              providerAccountReference: provider,
              environment: "Test",
            }),
            newReference: fresh,
            audit: { retentionPolicyCode: "ORDER_AUDIT", retentionPolicyVersion: 1 },
          })({
            ...as(server),
            command: {
              orderReference,
              operationReference: fresh(),
              expectedOrderVersion: progress.currentOrderVersion,
              expectedClosureVersion: progress.closureVersion,
              reasonCode: "ORDER_COMPLETED",
            },
          });
          assert.equal(closed.status, "Committed");
          assert.equal((await closing(server, "Finalize")).phase, "Closed");
          // v15 b15 (L14 BRD 2): a phone of the table, reloading after it closed, reads its
          // receipt — the comped dishes and $0.00, no payment — not "not found" (it was 404).
          const zeroReceipt = await settledReceiptFor({
            scope,
            ownerScope,
            transactions: transactions(),
            phone: tablePhone,
            provider,
          });
          assert.notEqual(zeroReceipt, null);
          assert.equal(zeroReceipt.paidMinor, "0");
          assert.equal(zeroReceipt.ordersTotalMinor, "0");
          assert.deepEqual(zeroReceipt.payments, []);
          assert.equal(zeroReceipt.split, false);
          assert.ok(zeroReceipt.rounds.length > 0);
          assert.ok(
            zeroReceipt.rounds
              .flatMap((round) => round.items)
              .every((item) => item.reduced === "Comp" && item.subtotalMinor !== undefined),
          );
          // A closed table takes no new party size: the command says so and the database refuses.
          await assert.rejects(recordPartySize(fresh(), 2, 6), {
            code: "DINING_PARTY_SIZE_TABLE_CLOSED",
          });
          await assert.rejects(
            transactions({ guc: true }).run((tx) =>
              tx.query(
                "INSERT INTO rms_dining.dining_session_party_size (tenant_id,brand_id,store_id,session_id,version,operation_id,party_size,actor_id,recorded_at) VALUES ($1,$2,$3,$4,3,$5,6,$6,date_trunc('milliseconds',now()))",
                [
                  tenant,
                  ownerScope.brandReference,
                  ownerScope.storeReference,
                  sessionReference,
                  fresh(),
                  id(0x700),
                ],
              ),
            ),
            /party size only for an open table/u,
          );
          const [table] = await rows(
            "SELECT t.table_snapshot->>'blockReasonCode' AS reason FROM rms_dining.dining_table t JOIN rms_dining.dining_session s ON s.table_id=t.table_id WHERE s.session_id=$1",
            [sessionReference],
          );
          assert.deepEqual(table, { reason: "CLEANING" });
          // Closed: no longer an open table in the closing summary.
          assert.deepEqual((await tonightFacts()).openTables, []);
          // The comped dishes are still sold in the day's report, all of it comped, nothing taken.
          const report = await salesReport();
          const subtotal = items1.reduce(
            (sum, item) => sum + item.pricing.subtotal.amountMinor,
            0n,
          );
          assert.equal(report.summary.grossSalesMinor, subtotal.toString());
          assert.equal(report.summary.compsMinor, subtotal.toString());
          assert.equal(report.summary.netSalesMinor, "0");
          assert.equal(report.summary.collectedMinor, "0");
          // Round 2's dish, taken off the bill before the table paid, was never sold or charged:
          // it is not a line of the sale.
          const [sale] = await transactions().run((tx) =>
            createPostgresStoreSalesOrderSource({
              ...scope,
              locale: "en-CA",
              authorize: async () => true,
            })(tx, [orderReference]),
          );
          assert.deepEqual(
            sale.batches.find((batch) => batch.orderBatchReference === R2.batch.orderBatchReference)
              ?.items ?? [],
            [],
          );
        }
        /**
         * WP-2423 item 8 ⑦ (decision 11): the owner turns tips off before the table pays. Staff
         * can't record the payment with a tip, a guest can't start paying on their phone with
         * one, and the database refuses a tip selection (a guest's checkout, a counter order, a
         * staff round) whatever writes it. Nothing is recorded or charged by the refusals.
         */
        async function tipsOffRefusals() {
          const whileOn = now();
          await new Promise((resolve) => setTimeout(resolve, 5));
          const off = await transactions().run((tx) =>
            changeStoreTipSetting(tx, ownerScope, {
              operationReference: fresh(),
              expectedVersion: 0,
              tipsEnabled: false,
              tierPercents: [10, 15, 18],
              actorReference: id(0x701),
              observedAt: now(),
            }),
          );
          assert.deepEqual([off.version, off.tipsEnabled], [1, false]);
          // The bill staff and guests read says tips are off.
          assert.deepEqual((await bill()).tips, { enabled: false, tierPercents: [10, 15, 18] });
          // The choices in force earlier (a payment taken during an outage is judged by them).
          assert.deepEqual(
            await transactions().run((tx) => readStoreTipChoices(tx, ownerScope, whileOn)),
            { enabled: true, tierPercents: [10, 15, 18] },
          );
          // Staff at checkout: a percentage or a typed tip is refused.
          for (const tip of [
            { kind: "Percent", percent: 15 },
            { kind: "Amount", amountMinor: "250" },
          ])
            await assert.rejects(settleWith(server, { tip }), { code: "TABLE_CHECKOUT_TIPS_OFF" });
          // A guest on their phone: refused before the Provider is asked for anything.
          const untouched = () => {
            throw new Error("the Provider is not called for a refused tip");
          };
          const phone = createDiningTableOnlinePayments({
            scope: ownerScope,
            providerAccountReference: provider,
            environment: "Test",
            provider: {
              createIntent: untouched,
              retrieveIntent: untouched,
              cancelIntent: untouched,
            },
            transactions: transactions(),
            now,
            nextReference: fresh,
          });
          for (const tip of [
            { kind: "Percent", percent: 15 },
            { kind: "Amount", amountMinor: "250" },
          ])
            await assert.rejects(
              phone.start(
                {
                  diningSessionReference: sessionReference,
                  guestSessionReference: guestSession,
                  allowed: async () => true,
                },
                { operationReference: fresh(), tip },
              ),
              { code: "TABLE_ONLINE_PAYMENT_TIPS_OFF" },
            );
          // A tip selection (guest checkout, counter order, staff round): Payment's store refuses
          // it, and the database refuses it even when written directly under the api role.
          const selection = (n, amountMinor) =>
            parsePaymentTipSelection({
              selectionReference: id(0x7a0 + n),
              paymentOperationReference: id(0x7b0 + n),
              submissionReference: id(0x7c0 + n),
              cartReference: id(0x7d0 + n),
              cartVersion: 1,
              quoteReference: id(0x7e0 + n),
              guestSessionReference: guestSession,
              brandReference: ownerScope.brandReference,
              storeReference: ownerScope.storeReference,
              tip: { amountMinor, currencyCode: "CAD" },
              selectedAt: new Date(Date.now() - 1000).toISOString(),
            });
          const tipStore = createPostgresPaymentTipSelectionStore(
            transactions(),
            {
              brandReference: ownerScope.brandReference,
              storeReference: ownerScope.storeReference,
            },
            { now },
          );
          const tipAudit = (record) => ({
            auditId: fresh(),
            brandId: ownerScope.brandReference,
            storeId: ownerScope.storeReference,
            actor: { type: "System" },
            actionCode: "PAYMENT_TIP_SELECT",
            targetType: "PaymentTipSelection",
            targetId: record.selectionReference,
            reasonCode: "AUTHORIZED_PAYMENT_TIP_SELECT",
            correlationId: fresh(),
            occurredAt: record.selectedAt,
            sourceChannel: "CUSTOMER_PWA",
            dataClassification: "Restricted",
            retentionPolicyCode: "AUDIT_DEFAULT",
            retentionPolicyVersion: 1,
          });
          const tipped = selection(1, 125n);
          await assert.rejects(tipStore.append({ record: tipped, audit: tipAudit(tipped) }), {
            code: "PAYMENT_TIP_TURNED_OFF",
          });
          await assert.rejects(
            transactions({ guc: true }).run((tx) =>
              tx.query(
                "INSERT INTO rms_payment.payment_tip_selection (selection_id,brand_id,store_id,payment_operation_id,submission_id,cart_id,cart_version,quote_id,guest_session_id,tip_minor,currency_code,selected_at) VALUES ($1,$2,$3,$4,$5,$6,1,$7,$8,125,'CAD',$9)",
                [
                  tipped.selectionReference,
                  ownerScope.brandReference,
                  ownerScope.storeReference,
                  tipped.paymentOperationReference,
                  tipped.submissionReference,
                  tipped.cartReference,
                  tipped.quoteReference,
                  guestSession,
                  tipped.selectedAt,
                ],
              ),
            ),
            /tips are turned off at this store/u,
          );
          // No tip is still taken as usual.
          const none = selection(2, 0n);
          assert.equal(
            (await tipStore.append({ record: none, audit: tipAudit(none) })).status,
            "Created",
          );
          // Nothing was recorded by the refusals: no table payment, no phone payment, no tip.
          assert.deepEqual(
            (
              await rows(
                "SELECT (SELECT count(*) FROM rms_payment.dining_table_settlement WHERE order_id=$1)::int AS settled,(SELECT count(*) FROM rms_payment.dining_table_online_payment WHERE order_id=$1)::int AS online,(SELECT count(*) FROM rms_payment.payment_tip_selection WHERE tip_minor>0 AND selection_id IN ($2,$3))::int AS tipped",
                [orderReference, tipped.selectionReference, none.selectionReference],
              )
            )[0],
            { settled: 0, online: 0, tipped: 0 },
          );
        }

        function providerStandIn() {
          const intents = new Map();
          let created = 0;
          const answer = (request, intent) => ({
            kind: "Snapshot",
            context: request.context,
            providerIntentReference: intent.reference,
            providerTransactionReference: intent.status === "Captured" ? intent.transaction : null,
            paymentMethod: "OnlineCard",
            captureMode: "Automatic",
            status: intent.status,
            requestedAmount: intent.amount,
            authorizedAmount:
              intent.status === "Captured"
                ? intent.amount
                : { amountMinor: 0n, currencyCode: "CAD" },
            capturedAmount:
              intent.status === "Captured"
                ? intent.amount
                : { amountMinor: 0n, currencyCode: "CAD" },
            refundedAmount: { amountMinor: 0n, currencyCode: "CAD" },
            observedAt: new Date().toISOString(),
            evidenceDigest: sha256("intent:" + intent.reference + ":" + intent.status),
          });
          const stripe = {
            async createIntent(request) {
              const known = intents.get(request.idempotencyKey);
              if (known) return answer(request, known);
              const intent = {
                reference: "pi_TEST" + String(++created).padStart(6, "0"),
                transaction: "ch_TEST" + String(created).padStart(6, "0"),
                status: "RequiresCustomerAction",
                amount: request.amount,
              };
              intents.set(request.idempotencyKey, intent);
              intents.set(intent.reference, intent);
              return answer(request, intent);
            },
            async retrieveIntent(request) {
              return answer(request, intents.get(String(request.providerIntentReference)));
            },
            async cancelIntent(request) {
              const intent = intents.get(String(request.providerIntentReference));
              if (intent.status === "RequiresCustomerAction") intent.status = "Cancelled";
              return answer(request, intent);
            },
          };
          return { intents, stripe, created: () => created };
        }
        /**
         * Batch 56: a guest's own-payment read and the closed table's visit restore, as the pilot
         * API composes them (the real port and public body, under the pilot API role), with the
         * Payment service `paymentsOf` gives.
         */
        const ownPaymentReads = (paymentsOf) => {
          const guestPort = (bound) =>
            createCustomerDiningTablePayment({
              access: {
                scope,
                transactions: transactions(),
                credentials: tablePhone.identity.session.credentials,
                now: () => new Date().toISOString(),
                binding: () => ({ validate: async () => bound }),
              },
              payments: paymentsOf(),
              providerEnvironment: "Test",
            });
          const ownBody = async (phone, csrfCredential, bound) =>
            customerOwnPaymentBody(
              await guestPort(bound).ownPayment({
                sessionCredential: phone.sessionCredential,
                csrfCredential,
              }),
            ).ownPayment;
          const restoreFor = (phone) =>
            createCustomerSessionBootstrapRead({
              scope,
              transactions: transactions(),
              credentials: phone.identity.session.credentials,
              now: () => new Date().toISOString(),
              binding: () => ({ validate: async () => "Unavailable" }),
              publicProfile: {
                binding: {
                  ...ownerScope,
                  validUntil: new Date(Date.now() + 3_600_000).toISOString(),
                },
                authorize: async () => true,
              },
            }).readSettledTable(phone.sessionCredential);
          /** The body without the table's label and each payment's time (checked to be one). */
          const shape = (body) => ({
            ...body,
            tableLabel: undefined,
            payments: body.payments.map(({ paidAt, ...rest }) => {
              assert.ok(Number.isFinite(Date.parse(paidAt)));
              return rest;
            }),
          });
          return { guestPort, ownBody, restoreFor, shape };
        };
        /**
         * WP-2423 同桌结账 (DEC-OWNER-DEFAULTS-2026-11-06, pay at the end): guests pay by dish as
         * they go. Two phones choosing the same dish at once: one part wins, the other is told
         * someone just started paying for it (its Provider transaction cancelled); the database
         * refuses a forced second part for a dish already in one. A failed card gives the dish back
         * (the part is withdrawn, never deleted). The other phone pays one dish; staff take the
         * rest in cash. Each dish is paid once, the parts add up to the bill to the cent (the last
         * part takes the round's tax rounding), the table counts as paid and closes; a refund of
         * one part is bounded by that part.
         */
        async function paidByGuestsEnding() {
          const { intents, stripe, created } = providerStandIn();
          const payments = createDiningTableOnlinePayments({
            scope: ownerScope,
            providerAccountReference: provider,
            environment: "Test",
            provider: stripe,
            transactions: transactions(),
            now,
            nextReference: fresh,
          });
          const adder = String(items1[0].addedByParticipantReference);
          const guestAt = (guestSessionReference, participantReference) => ({
            diningSessionReference: sessionReference,
            guestSessionReference,
            participantReference,
            allowed: async () => true,
          });
          // Phone A added the dishes; phone B (another guest at the table) added none.
          const a = guestAt(guestSession, adder),
            b = guestAt(tableGuest, id(0x6b2));
          const none = { kind: "None" };
          const current = await bill();
          const owing = current.rounds.filter((round) => round.totalMinor !== "0");
          assert.equal(owing.length, 1);
          const [first] = owing;
          const dish = first.items[0];
          assert.equal(dish.quantity, 2);
          const totalMinor = BigInt(first.totalMinor);
          // Nothing split yet: every dish can be chosen, two units of the one dish.
          assert.equal(current.split, null);
          assert.deepEqual(
            current.guestChoices.dishes.map((entry) => [
              entry.orderItemReference,
              entry.unitMinor.length,
            ]),
            [[dish.orderItemReference, 2]],
          );
          const viewA = await payments.read(a);
          assert.equal(viewA.choices.mine.count, 2);
          assert.equal(viewA.choices.mine.amountMinor, totalMinor.toString());
          assert.equal(viewA.choices.dishes[0].mine, true);
          const viewB = await payments.read(b);
          assert.equal(viewB.choices.mine, null);
          assert.equal(viewB.choices.dishes[0].mine, false);
          // Batch 50 (v15 b49 live): why "only what I added" is off says only what is true. B added
          // no dish on the bill; A did.
          assert.equal(viewA.choices.addedAny, true);
          assert.equal(viewB.choices.addedAny, false);
          // "Only what I added" on a phone that added nothing: nothing to pay.
          await assert.rejects(
            payments.start(b, { operationReference: fresh(), tip: none, choice: { kind: "Mine" } }),
            { code: "TABLE_ONLINE_PAYMENT_NOTHING_OWED" },
          );
          const chosen = (quantity) => ({
            kind: "Chosen",
            dishes: [{ orderItemReference: dish.orderItemReference, quantity }],
          });
          // ── Both phones choose the dish at once (A both, B one): exactly one part is recorded.
          const raced = await Promise.allSettled([
            payments.start(a, { operationReference: fresh(), tip: none, choice: chosen(2) }),
            payments.start(b, { operationReference: fresh(), tip: none, choice: chosen(1) }),
          ]);
          const won = raced.filter((entry) => entry.status === "fulfilled");
          const lost = raced.filter((entry) => entry.status === "rejected");
          assert.equal(won.length, 1, JSON.stringify(lost.map((entry) => String(entry.reason))));
          assert.equal(lost[0].reason.code, "TABLE_ONLINE_PAYMENT_DISHES_TAKEN");
          assert.equal(created(), 2);
          // The loser's Provider transaction was cancelled: nothing can be charged on it.
          assert.equal(
            [...new Set(intents.values())].filter((intent) => intent.status === "Cancelled").length,
            1,
          );
          const winner = raced[0].status === "fulfilled" ? a : b;
          const parts = () =>
            rows(
              `SELECT p.part_number,p.amount_minor::text AS amount,a.choice,a.actor_type,a.completes_bill,
 (SELECT count(*)::int FROM rms_payment.dining_table_split_part_unit u WHERE u.split_plan_id=p.split_plan_id AND u.part_number=p.part_number) AS units,
 (SELECT w.reason FROM rms_payment.dining_table_split_part_withdrawal w WHERE w.split_plan_id=p.split_plan_id AND w.part_number=p.part_number) AS withdrawn
 FROM rms_payment.dining_table_split_part p JOIN rms_payment.dining_table_split_part_append a USING (split_plan_id,part_number)
 JOIN rms_payment.dining_table_split_plan q USING (split_plan_id) WHERE q.order_id=$1 ORDER BY p.part_number`,
              [orderReference],
            );
          const [plan] = await rows(
            "SELECT split_plan_id::text AS plan,mode,part_count,plan_version FROM rms_payment.dining_table_split_plan WHERE order_id=$1",
            [orderReference],
          );
          assert.deepEqual([plan.mode, plan.part_count], ["ByGuests", 0]);
          assert.equal((await parts()).length, 1);
          // A forced second part for a unit already in one is refused when it commits.
          const [taken] = await rows(
            "SELECT order_item_id::text AS item,unit_number FROM rms_payment.dining_table_split_part_unit WHERE split_plan_id=$1 ORDER BY unit_number LIMIT 1",
            [plan.plan],
          );
          await assert.rejects(
            (async () => {
              await admin.query("BEGIN");
              try {
                await admin.query(
                  "INSERT INTO rms_payment.dining_table_split_part (split_plan_id,brand_id,store_id,order_id,part_number,amount_minor,subtotal_minor,tax_minor) VALUES ($1,$2,$3,$4,2,1,1,0)",
                  [plan.plan, scope.brandReference, scope.storeReference, orderReference],
                );
                await admin.query(
                  "INSERT INTO rms_payment.dining_table_split_part_round (split_plan_id,part_number,brand_id,store_id,order_id,order_batch_id,round_minor,subtotal_minor,tax_minor) VALUES ($1,2,$2,$3,$4,$5,1,1,0)",
                  [
                    plan.plan,
                    scope.brandReference,
                    scope.storeReference,
                    orderReference,
                    first.orderBatchReference,
                  ],
                );
                await admin.query(
                  "INSERT INTO rms_payment.dining_table_split_part_unit (split_plan_id,part_number,brand_id,store_id,order_item_id,unit_number) VALUES ($1,2,$2,$3,$4,$5)",
                  [
                    plan.plan,
                    scope.brandReference,
                    scope.storeReference,
                    taken.item,
                    taken.unit_number,
                  ],
                );
                await admin.query(
                  "INSERT INTO rms_payment.dining_table_split_part_append (split_plan_id,part_number,tenant_id,brand_id,store_id,order_id,operation_id,intent_digest,choice,actor_type,actor_id,guest_session_id,completes_bill,recorded_at,audit_id) VALUES ($1,2,$2,$3,$4,$5,$6,$7,'Chosen','Guest',NULL,$8,false,date_trunc('milliseconds',now()),$9)",
                  [
                    plan.plan,
                    tenant,
                    scope.brandReference,
                    scope.storeReference,
                    orderReference,
                    fresh(),
                    "sha256:" + "d".repeat(64),
                    tableGuest,
                    fresh(),
                  ],
                );
                await admin.query("COMMIT");
              } catch (error) {
                await admin.query("ROLLBACK");
                throw error;
              }
            })(),
            /split plan parts do not match the plan/u,
          );
          // The plan and its parts are a record: never changed afterwards.
          for (const table of ["dining_table_split_part_append", "dining_table_split_part_unit"])
            await assert.rejects(admin.query(`DELETE FROM rms_payment.${table}`));

          // ── The winner's card is declined: the part is withdrawn, its dishes unpaid again.
          for (const intent of new Set(intents.values()))
            if (intent.status === "RequiresCustomerAction") intent.status = "Failed";
          const failed = await payments.refresh(winner);
          assert.equal(failed.attempt, null);
          assert.deepEqual(
            (await parts()).map((part) => [part.part_number, part.withdrawn]),
            [[1, "PaymentFailed"]],
          );
          assert.equal(failed.choices.dishes[0].unitMinor.length, 2);
          await assert.rejects(
            admin.query("DELETE FROM rms_payment.dining_table_split_part_withdrawal"),
          );

          // ── Phone B pays one dish for the table (choose dishes): its part is paid online.
          const paying = await payments.start(b, {
            operationReference: fresh(),
            tip: none,
            choice: chosen(1),
          });
          assert.equal(paying.attempt.partNumber, 2);
          const unitMinor = BigInt(paying.attempt.totalMinor);
          // Phone A can't take the dish B is paying for, only the other one.
          await assert.rejects(
            payments.start(a, { operationReference: fresh(), tip: none, choice: chosen(2) }),
            { code: "TABLE_ONLINE_PAYMENT_DISHES_TAKEN" },
          );
          // A staff split is locked once a guest started paying by dish.
          await assert.rejects(
            createMerchantDiningTableSplit({
              persistence: persistenceOf(server),
              authentication: server.authentication,
              nextReference: fresh,
            })({
              ...as(server),
              command: {
                operationReference: fresh(),
                diningSessionReference: sessionReference,
                mode: "Even",
                people: 2,
                rounds: null,
              },
            }),
            { code: "TABLE_CHECKOUT_SPLIT_LOCKED" },
          );
          for (const intent of new Set(intents.values()))
            if (intent.status === "RequiresCustomerAction") intent.status = "Captured";
          const paidB = await payments.refresh(b);
          // B paid one of A's dishes: B still added none; A's other one is left to pay.
          assert.equal(paidB.choices.addedAny, false);
          const afterB = await payments.read(a);
          assert.deepEqual([afterB.choices.addedAny, afterB.choices.mine?.count], [true, 1]);
          const half = await bill();
          assert.equal(half.split.mode, "ByGuests");
          assert.equal(half.split.paidInFull, false);
          assert.deepEqual(
            half.split.parts.map((part) => [part.partNumber, part.choice, part.payment?.method]),
            [[2, "Chosen", "Online"]],
          );
          assert.equal(half.owed.totalMinor, (totalMinor - unitMinor).toString());
          assert.equal(half.rounds[0].paid, false);
          // Batch 56 review: B's own receipt, from Payment's record and the bill's ByGuests plan,
          // names the dish it paid for, its before-tax and tax, whatever the table does next.
          const [partB] = await rows(
            "SELECT subtotal_minor::text AS subtotal,tax_minor::text AS tax FROM rms_payment.dining_table_split_part WHERE split_plan_id=$1 AND part_number=2",
            [plan.plan],
          );
          const reads = ownPaymentReads(() => payments);
          const ownB = (restClosedByStaff, tablePaidInFull) => ({
            restClosedByStaff,
            tablePaidInFull,
            payments: [
              {
                covers: "Dishes",
                partNumber: 2,
                partCount: null,
                dishes: [{ displayName: dish.displayName, quantity: 1, shared: false }],
                subtotalMinor: partB.subtotal,
                taxMinor: partB.tax,
                paidForMinor: unitMinor.toString(),
                tipMinor: "0",
                totalMinor: unitMinor.toString(),
                method: "Online",
                // Batch 57: no refund of it.
                refunds: [],
                refundedMinor: "0",
              },
            ],
            totalMinor: unitMinor.toString(),
            refundedMinor: "0",
            netMinor: unitMinor.toString(),
          });
          assert.equal(BigInt(partB.subtotal) + BigInt(partB.tax), unitMinor);
          assert.deepEqual(reads.shape(customerOwnPaymentBody(await payments.read(b)).ownPayment), {
            ...ownB(false, false),
            tableLabel: undefined,
          });
          // A paid nothing yet: never B's payment.
          assert.deepEqual((await payments.read(a)).ownPayments, []);
          if (ending === "ByGuestsPhoneWrittenOff") {
            // A later guest append on the same plan: A starts paying the other dish and its card
            // is declined (that part is withdrawn). B's receipt keeps its dish and amounts.
            const later = await payments.start(a, {
              operationReference: fresh(),
              tip: none,
              choice: chosen(1),
            });
            assert.equal(later.attempt.partNumber, 3);
            for (const intent of new Set(intents.values()))
              if (intent.status === "RequiresCustomerAction") intent.status = "Failed";
            assert.equal((await payments.refresh(a)).attempt, null);
            assert.deepEqual(
              (await parts()).map((part) => [part.part_number, part.withdrawn]),
              [
                [1, "PaymentFailed"],
                [2, null],
                [3, "PaymentFailed"],
              ],
            );
            // The guests leave: staff close the rest (A's dish written off).
            const served = await cookAndServeRound1();
            assert.ok(await departure(manager, served.currentOrderVersion));
            // Batch 61 (v15 b60 live, CRT60 D): round 1 (2 bowls) was paid in part by B's dish,
            // the rest written off: Payment's settlement lines, read under the pilot role, say
            // which round a guest's payment paid some of, so it reads "Unpaid part not charged"
            // while a round nobody paid reads "Not charged to you".
            const closedRead = await transactions({ guc: true }).run((tx) =>
              readCustomerTablePayments(
                tx,
                createPostgresDiningTableSettlementStore({
                  scope: ownerScope,
                  authorize: async () => true,
                }),
                orderReference,
              ),
            );
            assert.deepEqual([...closedRead.dishPaidRounds], [first.orderBatchReference]);
            assert.equal(
              (await bill()).rounds.find(
                (round) => round.orderBatchReference === first.orderBatchReference,
              ).paid,
              false,
            );
            // While the table is open: B reads its own payment by its phone, through the real
            // port; the host's phone, which paid nothing, is told "not found".
            const openBody = await reads.ownBody(tablePhone, tablePhone.csrfCredential, "Current");
            assert.deepEqual(reads.shape(openBody), {
              ...ownB(true, false),
              tableLabel: undefined,
            });
            assert.doesNotMatch(
              JSON.stringify(openBody),
              /[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}|pi_|ch_|provider|actor/iu,
            );
            await assert.rejects(reads.ownBody(hostPhone, hostPhone.csrfCredential, "Current"), {
              code: "GUEST_SESSION_UNAVAILABLE",
            });
            // The table closes: the restore tells B what it paid, with the ended visit's value,
            // and the same receipt reads with it; the host's phone is told how the bill ended.
            assert.equal((await closing(manager, "Finalize")).phase, "Closed");
            const payer = await reads.restoreFor(tablePhone);
            assert.equal(payer?.closedByStaff, "Some");
            assert.deepEqual(payer?.yourPayment, {
              amountMinor: unitMinor.toString(),
              method: "Online",
            });
            const host = await reads.restoreFor(hostPhone);
            assert.equal("yourPayment" in (host ?? {}), false);
            assert.equal("csrfToken" in (host ?? {}), false);
            const endedBody = await reads.ownBody(tablePhone, payer.csrfToken, "Unavailable");
            assert.deepEqual(reads.shape(endedBody), {
              ...ownB(true, false),
              tableLabel: undefined,
            });
            return;
          }
          // v15 batch 7: the Tables list says what is left and how many paid by dish, never a
          // number of parts ("1 of 1 parts paid" while money is still due).
          const halfQueued = await createPersistentMerchantOrderQueue({
            persistence: persistenceOf(server),
            quoteVersion: 1,
            acceptanceConfigured: true,
          })({ sessionCookie: server.sessionCookie, afterOrderReference: null, orderReference });
          assert.deepEqual(halfQueued.items[0].tableBill.partlyPaid, {
            remainingMinor: (totalMinor - unitMinor).toString(),
            paidParts: 1,
            partCount: null,
          });
          // And every guest's table page: paying by dish, one paid, no number of parts (a bill
          // of one part so far is never "1 parts", and never refused as a broken split).
          const pagePayments = await transactions({ guc: true }).run((tx) =>
            readCustomerTablePayments(
              tx,
              createPostgresDiningTableSettlementStore({
                scope: ownerScope,
                authorize: async () => true,
              }),
              orderReference,
            ),
          );
          assert.deepEqual(pagePayments.splitParts, { count: null, paid: 1 });
          assert.equal(pagePayments.splitPaid, false);
          // Phone A still showed "Pay the whole table" (no split when it opened): the table
          // changed, it is told so (never "invalid"), and nothing is started or recorded.
          const intentsBefore = created();
          await assert.rejects(
            payments.start(a, { operationReference: fresh(), tip: none, choice: null }),
            { code: "TABLE_ONLINE_PAYMENT_BILL_CHANGED" },
          );
          assert.equal(created(), intentsBefore);
          assert.equal(paidB.bill.split.paidInFull, false);
          // The whole table is no longer one payment: staff take the rest (or a guest pays it).
          assert.equal(half.split.restMinor, (totalMinor - unitMinor).toString());
          await assert.rejects(
            settleWith(server, { partNumber: 3, tip: none, tenderedMinor: "100000" }),
            { code: "TABLE_CHECKOUT_INPUT_INVALID" },
          );
          // ── Staff take the rest at the counter in cash: the last part takes the round's rest.
          const rest = await settleWith(server, {
            tip: none,
            tenderedMinor: "100000",
            owedMinor: half.split.restMinor,
          });
          assert.equal(rest.status, "Recorded");
          assert.equal(rest.bill.split.paidInFull, true);
          assert.equal(rest.bill.owed.totalMinor, "0");
          // Batch 56 review: after staff's part (the rest, in cash), B's receipt still names its
          // dish and amounts, and now says the table paid in full.
          assert.deepEqual(reads.shape(customerOwnPaymentBody(await payments.read(b)).ownPayment), {
            ...ownB(false, true),
            tableLabel: undefined,
          });
          // Batch 53 (v15 b52 live): once paid in full, every guest's table page still reads that
          // the table paid by dish in 2 payments, never that it paid once at the end.
          const paidPayments = await transactions({ guc: true }).run((tx) =>
            readCustomerTablePayments(
              tx,
              createPostgresDiningTableSettlementStore({
                scope: ownerScope,
                authorize: async () => true,
              }),
              orderReference,
            ),
          );
          assert.equal(paidPayments.splitPaid, true);
          assert.deepEqual(paidPayments.splitParts, { count: null, paid: 2 });
          assert.ok(rest.bill.rounds.every((round) => round.paid || round.totalMinor === "0"));
          assert.ok(rest.bill.consistent);
          assert.equal(rest.bill.guestChoices.dishes.length, 0);
          assert.deepEqual(
            (await parts()).map((part) => [
              part.part_number,
              part.choice,
              part.actor_type,
              part.units,
              part.completes_bill,
              part.withdrawn,
            ]),
            [
              // The winner's part took the whole dish when it was A's (the last of the bill then).
              [1, "Chosen", "Guest", winner === a ? 2 : 1, winner === a, "PaymentFailed"],
              [2, "Chosen", "Guest", 1, false, null],
              [3, "Rest", "Staff", 1, true, null],
            ],
          );
          // Each dish once, to the cent: the paid parts' lines add up to the round exactly.
          const [lines] = await rows(
            "SELECT sum(r.round_minor)::text AS paid,count(DISTINCT s.settlement_id)::int AS n FROM rms_payment.dining_table_settlement_round r JOIN rms_payment.dining_table_settlement s USING (settlement_id) WHERE s.order_id=$1",
            [orderReference],
          );
          assert.deepEqual([lines.paid, lines.n], [totalMinor.toString(), 2]);
          assert.deepEqual(
            await rows("SELECT rms_payment.dining_table_by_guests_paid($1) AS paid", [plan.plan]),
            [{ paid: true }],
          );
          // Paid in full: no part can be added, a phone can't pay again, nothing is written off.
          await assert.rejects(
            payments.start(a, { operationReference: fresh(), tip: none, choice: { kind: "Rest" } }),
            { code: "TABLE_ONLINE_PAYMENT_ALREADY_PAID" },
          );
          await assert.rejects(settleWith(server, { tip: none, tenderedMinor: "100000" }), {
            code: "TABLE_CHECKOUT_NOTHING_OWED",
          });
          // ── A refund of the cash part is bounded by that part; B's part is untouched.
          const cashRefund = (amountMinor) =>
            createMerchantDiningTableCashRefund({
              persistence: persistenceOf(manager),
              authentication: manager.authentication,
              nextReference: fresh,
            })({
              ...as(manager),
              command: {
                orderReference,
                operationReference: fresh(),
                amountMinor,
                reasonCode: "FOOD_ISSUE",
                partNumber: 3,
              },
            });
          const restTotal = BigInt(
            rest.bill.split.parts.find((part) => part.partNumber === 3).payment.totalMinor,
          );
          // v15 M131: cash goes back in whole nickels, so the first nickel above the part.
          await assert.rejects(cashRefund(((restTotal / 5n + 1n) * 5n).toString()), {
            code: "TABLE_PAYMENT_TOO_MUCH",
          });
          assert.equal((await cashRefund("100")).status, "Recorded");
          const refunded = await bill();
          assert.equal(refunded.refundedMinor, "100");
          // Batch 60 (v15 b58/b59 known limit): the round B's phone payment and staff's cash part
          // paid reads partly refunded on every guest page (it said only "Paid"). Batch 60 review:
          // no phone is told "you paid ... after refunds": B's own payment went untouched, and A
          // paid nothing that stands. Payment's own records, read under the pilot role.
          const roundRefundsFor = (guest) =>
            transactions({ guc: true }).run((tx) =>
              readCustomerTablePayments(
                tx,
                createPostgresDiningTableSettlementStore({
                  scope: ownerScope,
                  authorize: async () => true,
                }),
                orderReference,
                guest,
              ),
            );
          assert.deepEqual(
            Object.fromEntries((await roundRefundsFor(tableGuest)).roundPaymentRefunds),
            { [first.orderBatchReference]: { state: "Partly" } },
          );
          assert.deepEqual(
            Object.fromEntries((await roundRefundsFor(guestSession)).roundPaymentRefunds),
            { [first.orderBatchReference]: { state: "Partly" } },
          );
          assert.equal(refunded.split.paidInFull, true);
          assert.equal(
            refunded.split.parts.find((part) => part.partNumber === 2).payment.totalMinor,
            unitMinor.toString(),
          );
          await assertSalesCountEveryRoundOnce();
          // The table counts as paid and closes.
          await cookAndServeRound1();
          const progress = await createMerchantDiningOrderProgress({
            persistence: persistenceOf(server),
            locale: "en-CA",
            authentication: server.authentication,
          })({ ...as(server), query: { orderReference } });
          const closedOrder = await createMerchantDiningOrderCloseCommand({
            persistence: persistenceOf(server),
            authentication: server.authentication,
            resolveConfiguration: createDiningOrderCloseConfiguration({
              ...ownerScope,
              providerAccountReference: provider,
              environment: "Test",
            }),
            newReference: fresh,
            audit: { retentionPolicyCode: "ORDER_AUDIT", retentionPolicyVersion: 1 },
          })({
            ...as(server),
            command: {
              orderReference,
              operationReference: fresh(),
              expectedOrderVersion: progress.currentOrderVersion,
              expectedClosureVersion: progress.closureVersion,
              reasonCode: "ORDER_COMPLETED",
            },
          });
          assert.equal(closedOrder.status, "Committed");
          // b64 (v15 b62 live, S62 E): while the paid table is still checking out, Orders says so
          // (its row can then say what comes next); once the table is closed it no longer does.
          assert.equal((await orderDetail()).items[0].tableBill.checkingOut, true);
          assert.equal((await closing(server, "Finalize")).phase, "Closed");
          assert.equal(
            Object.hasOwn((await orderDetail()).items[0].tableBill, "checkingOut"),
            false,
          );
          assert.notEqual((await orderDetail()).items[0].tableBill.paid, null);
          // Another Store sees none of it.
          const other = await rows(
            "SELECT count(*)::int AS n FROM rms_payment.dining_table_split_part_append WHERE store_id<>$1",
            [scope.storeReference],
          );
          assert.equal(other[0].n, 0);
        }
        // b39 (v15 b38 sweep): a guest at the table asks staff "ready to pay" (TEST-only owner
        // fixture standing in for the guest's call); the payment that completes the bill closes it
        // in its own transaction, recorded as Paid with who took the payment (nobody: online).
        const readyToPay = async () => {
          const call = fresh();
          await admin.query(
            "INSERT INTO rms_dining.dining_staff_call (tenant_id,brand_id,store_id,call_id,session_id,participant_id,reason,intent_hash,called_at) VALUES ($1,$2,$3,$4,$5,$6,'ReadyToPay',$7,date_trunc('milliseconds',now()) - interval '1 minute')",
            [
              tenant,
              scope.brandReference,
              scope.storeReference,
              call,
              sessionReference,
              dining.guest.participantReference,
              "b".repeat(64),
            ],
          );
          return call;
        };
        const callClosure = (call) =>
          rows(
            "SELECT kind,actor_id::text AS actor,participant_id::text AS participant FROM rms_dining.dining_staff_call_closure WHERE call_id=$1",
            [call],
          );
        async function paidOnlineEnding() {
          const { intents, stripe, created } = providerStandIn();
          const payments = createDiningTableOnlinePayments({
            scope: ownerScope,
            providerAccountReference: provider,
            environment: "Test",
            provider: stripe,
            transactions: transactions(),
            now,
            nextReference: fresh,
          });
          const guestAt = (guestSessionReference) => ({
            diningSessionReference: sessionReference,
            guestSessionReference,
            allowed: async () => true,
          });
          const me = guestAt(guestSession),
            other = guestAt(tableGuest);
          const fifteen = { kind: "Percent", percent: 15 };
          const subtotalMinor = BigInt(open.owed.subtotalMinor);
          const tipMinor = (subtotalMinor * 15n + 50n) / 100n;
          const due = round1Minor + tipMinor;
          const attempts = () =>
            rows(
              "SELECT p.total_minor::text AS total,p.tip_minor::text AS tip,o.status FROM rms_payment.dining_table_online_payment p LEFT JOIN rms_payment.dining_table_online_payment_outcome o ON o.online_payment_id=p.online_payment_id WHERE p.order_id=$1 ORDER BY p.created_at,p.online_payment_id",
              [orderReference],
            );

          // ── The guest starts paying the bill as it stands with a 15 % tip, chosen once.
          const firstOperation = fresh();
          const started = await payments.start(me, {
            operationReference: firstOperation,
            tip: fifteen,
          });
          assert.equal(started.attempt?.totalMinor, due.toString());
          assert.equal(started.attempt?.mine, true);
          // The same request again comes back to the same payment (nothing new with the Provider).
          await payments.start(me, { operationReference: firstOperation, tip: fifteen });
          assert.equal(created(), 1);
          assert.deepEqual(await attempts(), [
            { total: due.toString(), tip: tipMinor.toString(), status: null },
          ]);

          // ── While the guest pays, nothing else is taken for the table.
          await assert.rejects(settleWith(server, {}), { code: "TABLE_CHECKOUT_GUEST_PAYING" });
          await assert.rejects(
            admin.query(
              "INSERT INTO rms_payment.dining_table_settlement (settlement_id,tenant_id,brand_id,store_id,operation_id,intent_digest,dining_session_id,order_id,method,rounds_minor,tip_minor,rounding_minor,total_minor,currency_code,payment_environment,recording_reason,taken_at,recorded_at,actor_id,audit_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'CardMachine',100,0,0,100,'CAD','Test','AtTable',date_trunc('milliseconds',now()),date_trunc('milliseconds',now()),$9,$10)",
              [
                fresh(),
                tenant,
                scope.brandReference,
                scope.storeReference,
                fresh(),
                "sha256:" + "c".repeat(64),
                sessionReference,
                orderReference,
                id(0x700),
                fresh(),
              ],
            ),
            /paying for the table on their phone/u,
          );
          await assert.rejects(departure(manager, orderVersion), {
            code: "UNPAID_DEPARTURE_GUEST_PAYING",
          });
          await assert.rejects(closing(server, "Cancel"), {
            code: "DINING_CHECKOUT_GUEST_PAYING",
          });
          // Another guest at the table can't start a second payment.
          await assert.rejects(
            payments.start(other, { operationReference: fresh(), tip: fifteen }),
            {
              code: "TABLE_ONLINE_PAYMENT_ANOTHER_GUEST_PAYING",
            },
          );
          const bill1 = await bill();
          assert.equal(bill1.onlinePayment?.status, "InProgress");

          // ── The card is declined: recorded as failed; the guest tries again (a new payment).
          intents.get("pi_TEST000001").status = "Failed";
          const failedView = await payments.refresh(me);
          assert.equal(failedView.attempt, null);
          assert.equal(failedView.bill.onlinePayment?.status, "Failed");
          // WP-2423 item 8 ⑦: this time the guest types the tip ("Other amount"). One larger
          // than the bill before tax is refused before the Provider is asked for anything.
          await assert.rejects(
            payments.start(me, {
              operationReference: fresh(),
              tip: { kind: "Amount", amountMinor: (subtotalMinor + 1n).toString() },
            }),
            { code: "TABLE_ONLINE_PAYMENT_INPUT_INVALID" },
          );
          assert.equal(created(), 1);
          await payments.start(me, {
            operationReference: fresh(),
            tip: { kind: "Amount", amountMinor: "250" },
          });
          assert.equal(created(), 2);
          assert.deepEqual((await attempts()).at(-1), {
            total: (round1Minor + 250n).toString(),
            tip: "250",
            status: null,
          });

          // ── The guest gives up; staff stop the phone payment (cancelled with the Provider,
          // recorded with who stopped it), so the table could be paid another way.
          // M89: through the staff route's own command, as the restricted API role.
          const stopped = await createMerchantDiningTableOnlinePaymentStop({
            persistence: persistenceOf(server),
            authentication: server.authentication,
            payments: () => payments,
          })({ ...as(server), command: { diningSessionReference: sessionReference } });
          assert.equal(stopped.status, "Stopped");
          assert.equal(stopped.bill.onlinePayment?.status, "Cancelled");
          // M89 (v15 batch 8): the answer is written as JSON, as the staff route writes it (a
          // bigint left in the bill turned the recorded stop into a 503).
          assert.equal(JSON.parse(JSON.stringify(stopped)).bill.onlinePayment?.status, "Cancelled");
          assert.equal(intents.get("pi_TEST000002").status, "Cancelled");
          assert.deepEqual(
            await rows(
              "SELECT actor_reference::text AS actor FROM platform_audit.audit_record WHERE action_code='PAYMENT_DINING_TABLE_ONLINE_CANCELLED' AND target_id=$1",
              [orderReference],
            ),
            [{ actor: id(0x700) }],
          );

          // ── M89 (v15 batch 5): the guest starts again and gives up again. Staff stop it; the
          // Provider cancels it, the guest's phone records the cancel first, and the Provider's
          // reply to staff is lost. The stop is recorded, so staff are told it stopped, not "we
          // couldn't confirm".
          await payments.start(me, { operationReference: fresh(), tip: fifteen });
          const lostReply = createDiningTableOnlinePayments({
            scope: ownerScope,
            providerAccountReference: provider,
            environment: "Test",
            provider: {
              ...stripe,
              async cancelIntent(request) {
                await stripe.cancelIntent(request);
                await payments.refresh(me);
                throw new Error("PROVIDER_REPLY_LOST");
              },
            },
            transactions: transactions(),
            now,
            nextReference: fresh,
          });
          const stoppedAgain = await createMerchantDiningTableOnlinePaymentStop({
            persistence: persistenceOf(server),
            authentication: server.authentication,
            payments: () => lostReply,
          })({ ...as(server), command: { diningSessionReference: sessionReference } });
          assert.equal(stoppedAgain.status, "Stopped");
          assert.equal(stoppedAgain.bill.onlinePayment?.status, "Cancelled");
          assert.equal(JSON.parse(JSON.stringify(stoppedAgain)).status, "Stopped");
          assert.equal(intents.get("pi_TEST000003").status, "Cancelled");

          // ── The guest comes back and pays: captured → the table's one payment, by round.
          await payments.start(me, { operationReference: fresh(), tip: fifteen });
          const readyCall = await readyToPay();
          intents.get("pi_TEST000004").status = "Captured";
          const paidView = await payments.refresh(me);
          assert.deepEqual(await callClosure(readyCall), [
            { kind: "Paid", actor: null, participant: null },
          ]);
          assert.equal(paidView.bill.settlement?.method, "Online");
          assert.equal(paidView.bill.settlement?.totalMinor, due.toString());
          assert.equal(paidView.bill.settlement?.tipMinor, tipMinor.toString());
          assert.deepEqual(
            (await attempts()).map((attempt) => attempt.status),
            ["Failed", "Cancelled", "Cancelled", "Captured"],
          );
          assert.deepEqual(
            await rows(
              "SELECT r.line_number,r.order_batch_id::text AS batch,r.round_minor::text AS round,r.tip_minor::text AS tip,s.method,s.online_payment_id IS NOT NULL AS online FROM rms_payment.dining_table_settlement_round r JOIN rms_payment.dining_table_settlement s ON s.settlement_id=r.settlement_id WHERE s.order_id=$1 ORDER BY r.line_number",
              [orderReference],
            ),
            [
              {
                line_number: 1,
                batch: R1.batch.orderBatchReference,
                round: round1Minor.toString(),
                tip: tipMinor.toString(),
                method: "Online",
                online: true,
              },
            ],
          );
          // Refreshing again records nothing twice; a paid table never goes back to ordering.
          await payments.refresh(me);
          assert.equal(
            (
              await rows("SELECT 1 FROM rms_payment.dining_table_settlement WHERE order_id=$1", [
                orderReference,
              ])
            ).length,
            1,
          );
          await assert.rejects(closing(server, "Cancel"), { code: "DINING_CHECKOUT_ALREADY_PAID" });
          await assert.rejects(payments.start(me, { operationReference: fresh(), tip: fifteen }), {
            code: "TABLE_ONLINE_PAYMENT_ALREADY_PAID",
          });
          // Payment counts the table as paid (the Order can close as usual).
          const settledNow = await transactions().run(async (tx) => {
            const at = now();
            const financial = await createPostgresOrderFinancialPosition({
              scope: ownerScope,
              providerAccountReference: provider,
              environment: "Test",
              authorize: async () => true,
            })(tx, { orderReference, observedAt: at });
            const priced = await createPostgresOrderPricedAmountSource({
              ...scope,
              authorize: async () => true,
            })(tx, { orderReference, observedAt: at });
            return assessOrderSettlement({
              currencyCode: "CAD",
              pricedOrderTotalMinor: priced.pricedTotalMinor,
              capturedMinor: financial.settlement.capturedMinor,
              capturedOrderAllocationMinor: financial.settlement.capturedOrderAllocationMinor,
              capturedTipMinor: financial.settlement.capturedTipMinor,
              confirmedRefundMinor: financial.settlement.confirmedRefundMinor,
              refundAllocation: financial.settlement.refundAllocation,
              pendingRefundMinor: financial.settlement.pendingRefundMinor,
              unresolvedAttemptCount: financial.unresolvedAttemptCount,
              pendingAmendmentCount: priced.pendingAmendmentCount,
            });
          });
          assert.equal(settledNow.classification, "Settled");

          // ── Reports and reconciliation: one online payment (one Provider transaction).
          const window = {
            startsAt: time(-minutes(120)),
            endsAt: new Date(Date.now() + 1000).toISOString(),
            observedAt: new Date(Date.now() + 1000).toISOString(),
          };
          const day = await transactions().run((tx) =>
            createPostgresStoreSalesPaymentLedger({
              scope: { ...ownerScope, providerAccountReference: provider, environment: "Test" },
              authorize: async () => true,
            })(tx, window),
          );
          assert.deepEqual(
            day.payments
              .filter((payment) => payment.orderReference === orderReference)
              .map((payment) => [payment.channel, payment.totalMinor, payment.paymentCount]),
            [["Online", due, 1]],
          );
          assert.deepEqual(day.settlement.onlineCaptured, { count: 1, amountMinor: due });
          assert.equal(day.settlement.cardMachineTaken.count, 0);
          const captures = await transactions().run((tx) =>
            createPostgresPaymentCaptureWindowSource({
              scope: { ...scope, providerAccountReference: provider, environment: "Test" },
              authorize: async () => true,
            })(tx, window),
          );
          assert.deepEqual([captures.captureCount, captures.capturedAmountMinor], [1, due]);

          // ── DEC-TABLE-ONLINE-REFUND: a manager refunds the phone payment to the guest's card.
          const sent = [];
          let answers = "Down";
          const refundProvider = {
            async refundPayment(request) {
              sent.push(request.idempotencyKey);
              if (answers === "Down") throw new Error("the Provider is not answering");
              return refundAnswer(
                request,
                answers,
                "re_TEST" + sha256(request.idempotencyKey).slice(7, 31),
              );
            },
          };
          const refundWith = (actor) =>
            createMerchantDiningTableOnlineRefund({
              persistence: persistenceOf(actor),
              authentication: actor.authentication,
              provider: refundProvider,
              nextReference: fresh,
            });
          const refund = (amountMinor, operationReference = fresh(), actor = manager) =>
            refundWith(actor)({
              ...as(actor),
              command: {
                orderReference,
                operationReference,
                amountMinor,
                reasonCode: "FOOD_ISSUE",
              },
            });
          const dayNow = () =>
            transactions().run((tx) =>
              createPostgresStoreSalesPaymentLedger({
                scope: { ...ownerScope, providerAccountReference: provider, environment: "Test" },
                authorize: async () => true,
              })(tx, {
                startsAt: window.startsAt,
                endsAt: new Date(Date.now() + 2000).toISOString(),
                observedAt: new Date(Date.now() + 2000).toISOString(),
              }),
            );
          const positionNow = () =>
            transactions().run((tx) =>
              createPostgresOrderFinancialPosition({
                scope: ownerScope,
                providerAccountReference: provider,
                environment: "Test",
                authorize: async () => true,
              })(tx, { orderReference, observedAt: new Date().toISOString() }),
            );
          // Only a manager, and never more than the payment took; nothing goes to the Provider.
          await assert.rejects(refund("100", fresh(), server), {
            code: "TABLE_PAYMENT_PERMISSION_DENIED",
          });
          await assert.rejects(refund((due + 1n).toString()), { code: "TABLE_PAYMENT_TOO_MUCH" });
          assert.deepEqual(sent, []);

          // The Provider is down: the approval stands, on its way, and counts against what is left.
          const refundOperation = fresh();
          const waiting = await refund("1000", refundOperation);
          assert.deepEqual(
            waiting.payment.onlineRefunds.map((entry) => [entry.amountMinor, entry.state]),
            [["1000", "Sending"]],
          );
          assert.equal(waiting.payment.refundableMinor, (due - 1000n).toString());
          assert.equal(sent.length, 1);
          assert.equal((await positionNow()).settlement.pendingRefundMinor, 1000n);
          assert.equal((await positionNow()).settlement.confirmedRefundMinor, 0n);
          // b60 (v15 b59 live, TM2 order 27): the Orders row reads the table's refunds from
          // Payment under the pilot role: on its way, never as given back.
          const billRefunds = async () => {
            const { refundedMinor, refundPendingMinor } = (await orderDetail()).items[0].tableBill
              .paid;
            return { refundedMinor, refundPendingMinor };
          };
          assert.deepEqual(await billRefunds(), {
            refundedMinor: undefined,
            refundPendingMinor: "1000",
          });
          // b62 (v15 b61 live, S61 B): the Tables page's checkout reads the bill, which counts a
          // refund on its way in refundedMinor; it now says which part is still on its way, so
          // checkout never says it went back (under the pilot role).
          const checkoutRefunds = async () => {
            const { refundedMinor, refundPendingMinor } = await createMerchantDiningTableBillRead({
              persistence: persistenceOf(manager),
              authentication: manager.authentication,
            })({ ...as(manager), query: { diningSessionReference: sessionReference } });
            return { refundedMinor, refundPendingMinor };
          };
          assert.deepEqual(await checkoutRefunds(), {
            refundedMinor: "1000",
            refundPendingMinor: "1000",
          });
          // b60 review: the tip the bill took is on the Orders row, so the detail's Total (and
          // "Total after refunds") is what was paid, as the list's amount is.
          const paidNow = (await orderDetail()).items[0].tableBill.paid;
          assert.ok(tipMinor > 0n);
          assert.equal(paidNow.amountMinor, due.toString());
          assert.equal(paidNow.tipMinor, tipMinor.toString());
          assert.equal(paidNow.roundingMinor, undefined);
          const duringOutage = await dayNow();
          assert.equal(duringOutage.unresolvedOnlineRefundCount, 1);
          assert.deepEqual(duringOutage.settlement.onlineRefunded, { count: 0, amountMinor: 0n });
          await assert.rejects(refund((due - 999n).toString()), {
            code: "TABLE_PAYMENT_TOO_MUCH",
          });

          // The background retry sends the very same refund once the Provider is back.
          const worker = createDiningTableOnlineRefundSender({
            scope: ownerScope,
            provider: refundProvider,
            transactions: transactions(),
            authorize: async () => true,
            now: () => new Date(Date.now() + 120_000).toISOString(),
            nextReference: fresh,
          });
          const tooSoon = createDiningTableOnlineRefundSender({
            scope: ownerScope,
            provider: refundProvider,
            transactions: transactions(),
            authorize: async () => true,
            now,
            nextReference: fresh,
          });
          assert.equal(await tooSoon.sendOpen({ limit: 5 }), 0, "a request may still be running");
          assert.equal(sent.length, 1);
          answers = "succeeded";
          assert.equal(await worker.sendOpen({ limit: 5 }), 1);
          assert.equal(sent[1], sent[0], "the same Provider key: it can never pay twice");
          assert.equal(await worker.sendOpen({ limit: 5 }), 0, "nothing left to send");
          // A retry of the staff request returns it, sends nothing and records nothing new.
          const repeated = await refund("1000", refundOperation);
          assert.equal(repeated.status, "AlreadyRecorded");
          assert.equal(repeated.payment.onlineRefunds.length, 1);
          assert.equal(repeated.payment.onlineRefunds[0].state, "Refunded");
          assert.equal(sent.length, 2);
          // The same operation can't become a different refund.
          await assert.rejects(refund("1001", refundOperation), {
            code: "TABLE_PAYMENT_IDEMPOTENCY_CONFLICT",
          });

          // The money follows: the Order's position, the day's ledger and reports.
          assert.equal((await positionNow()).settlement.pendingRefundMinor, 0n);
          assert.equal((await positionNow()).settlement.confirmedRefundMinor, 1000n);
          assert.deepEqual(await billRefunds(), {
            refundedMinor: "1000",
            refundPendingMinor: undefined,
          });
          assert.deepEqual(await checkoutRefunds(), {
            refundedMinor: "1000",
            refundPendingMinor: undefined,
          });
          const refundedDay = await dayNow();
          assert.equal(refundedDay.unresolvedOnlineRefundCount, 0);
          assert.deepEqual(refundedDay.settlement.onlineRefunded, { count: 1, amountMinor: 1000n });
          assert.deepEqual(
            refundedDay.refunds.map((entry) => [entry.channel, entry.kind, entry.amountMinor]),
            [["Online", "TableOnline", 1000n]],
          );
          await assertSalesCountEveryRoundOnce();

          // The Provider refuses one: nothing moved, so the amount is free again.
          answers = "failed";
          const refused = await refund("500");
          assert.deepEqual(
            refused.payment.onlineRefunds.map((entry) => entry.state),
            ["Refunded", "Refused"],
          );
          assert.equal(refused.payment.refundableMinor, (due - 1000n).toString());
          assert.equal((await positionNow()).settlement.confirmedRefundMinor, 1000n);
          // A refused refund moved nothing: neither given back nor on its way.
          assert.deepEqual(await billRefunds(), {
            refundedMinor: "1000",
            refundPendingMinor: undefined,
          });
          assert.deepEqual((await dayNow()).settlement.onlineRefunded, {
            count: 1,
            amountMinor: 1000n,
          });

          // The rest goes back; then nothing is left.
          answers = "succeeded";
          const emptied = await refund((due - 1000n).toString());
          assert.equal(emptied.payment.refundableMinor, "0");
          assert.deepEqual(await billRefunds(), {
            refundedMinor: due.toString(),
            refundPendingMinor: undefined,
          });
          assert.deepEqual(await checkoutRefunds(), {
            refundedMinor: due.toString(),
            refundPendingMinor: undefined,
          });
          await assert.rejects(refund("1"), { code: "TABLE_PAYMENT_TOO_MUCH" });
          // b64 (v15 b62 live, S62 E): refunded in full while the guests are still seated: the
          // Orders row reads the table as checking out, under the pilot role.
          assert.equal((await orderDetail()).items[0].tableBill.checkingOut, true);
          assert.deepEqual((await dayNow()).settlement.onlineRefunded, {
            count: 2,
            amountMinor: due,
          });
          await assertSalesCountEveryRoundOnce();

          // On record for good, under the pilot role: no changing, and no going past the payment.
          await assert.rejects(
            transactions().run(async (tx) => {
              await tx.query(
                "SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)",
                [ownerScope.brandReference, ownerScope.storeReference],
              );
              await tx.query(
                "UPDATE rms_payment.dining_table_online_refund SET amount_minor=1 WHERE order_id=$1",
                [orderReference],
              );
            }),
          );
          const audits = await rows(
            "SELECT action_code,count(*)::int AS n FROM platform_audit.audit_record WHERE action_code LIKE 'PAYMENT_DINING_TABLE_ONLINE_REFUND%' GROUP BY 1 ORDER BY 1",
          );
          assert.deepEqual(
            audits.map((row) => [row.action_code, row.n]),
            [
              ["PAYMENT_DINING_TABLE_ONLINE_REFUND_APPROVED", 3],
              ["PAYMENT_DINING_TABLE_ONLINE_REFUND_CONFIRMED", 2],
              ["PAYMENT_DINING_TABLE_ONLINE_REFUND_REFUSED", 1],
            ],
          );
        }
        if (ending.startsWith("MemberPoints")) {
          const protector = createMemberPhoneProtector(Uint8Array.from({ length: 32 }, () => 9));
          const clock = () => new Date().toISOString();
          const sent = [];
          const messages = {
            send: async (message) => {
              sent.push(message);
            },
          };
          const switchLoyalty = async (on) => {
            const [current] = await rows(
              "SELECT coalesce(max(version),0) v FROM rms_store.store_feature_setting WHERE brand_id=$1 AND store_id=$2",
              [scope.brandReference, scope.storeReference],
            );
            await admin.query(
              "INSERT INTO rms_store.store_feature_setting (tenant_id,brand_id,store_id,version,operation_id,template_code,counter_order,pickup,inventory,loyalty,points_offered,compliance_documents,actor_id,occurred_at) " +
                "VALUES ($1,$2,$3,$4,$5,'Custom',false,false,false,false,$6,false,$7,date_trunc('milliseconds',now()))",
              [
                tenant,
                scope.brandReference,
                scope.storeReference,
                Number(current.v) + 1,
                fresh(),
                on,
                fresh(),
              ],
            );
          };
          const access = {
            scope,
            transactions: transactions(),
            credentials: tablePhone.identity.session.credentials,
            now: clock,
            binding: () => ({ validate: async () => "Current" }),
          };
          const port = createCustomerMember({
            access,
            tenantReference: tenant,
            providerAccountReference: provider,
            environment: "Test",
            protector,
            messages,
            budget: { consume: async () => ({ allowed: true, retryAfterSeconds: 0 }) },
            nextReference: fresh,
          });
          const guest = (memberToken = null) => ({
            sessionCredential: tablePhone.sessionCredential,
            csrfCredential: tablePhone.csrfCredential,
            memberToken,
          });
          const ledger = createMemberPointsStore({
            brandReference: scope.brandReference,
            storeReference: scope.storeReference,
            nextReference: fresh,
            now: clock,
            protector,
          });
          const sweep = createMemberPointsSweep({
            scope: { ...ownerScope, providerAccountReference: provider, environment: "Test" },
            transactions: transactions(),
            protector,
            messages,
            nextReference: fresh,
            now: clock,
          });
          const join = async (phone) => {
            await port.sendCode(guest(), phone, "198.51.100.8");
            const code = /(\d{6})/u.exec(sent.at(-1).text)[1];
            const joined = await port.verify(
              guest(),
              { phone, code, marketingConsent: false, claim: false, partNumber: null },
              "198.51.100.8",
            );
            assert.equal(joined.joined, true);
            return joined.token;
          };
          const accountOf = (token) =>
            transactions().run((tx) => ledger.memberOfSession(tx, token));
          const pointsOf = async (token) => (await port.home(guest(token))).availablePoints;
          const refundCash = (amountMinor, partNumber) =>
            createMerchantDiningTableCashRefund({
              persistence: persistenceOf(manager),
              authentication: manager.authentication,
              nextReference: fresh,
            })({
              ...as(manager),
              command: {
                orderReference,
                operationReference: fresh(),
                amountMinor,
                reasonCode: "FOOD_ISSUE",
                ...(partNumber === undefined ? {} : { partNumber }),
              },
            });
          const reportAddsUp = async () => {
            const report = await transactions().run((tx) => ledger.report(tx));
            assert.equal(
              report.issuedPoints + report.returnedPoints + report.owedPoints,
              report.usedPoints +
                report.reversedPoints +
                report.expiredPoints +
                report.forfeitedPoints +
                report.outstandingPoints,
              JSON.stringify(report),
            );
            return report;
          };

          // Off by default: nothing is offered, and ordering never needed any of it.
          assert.deepEqual(await port.state(guest()), { offered: false, signedIn: false });
          await switchLoyalty(true);
          assert.equal((await port.state(guest())).offered, true);
          assert.equal((await port.state(guest())).claim, null, "nothing paid yet");

          if (
            ending === "MemberPointsOnline" ||
            ending === "MemberPointsOtherPhone" ||
            ending === "MemberPointsStoreAccount" ||
            ending === "MemberPointsRefunded"
          ) {
            const storeAccount = ending === "MemberPointsStoreAccount";
            const token = await join("+16135550171");
            // The bill's money: dishes earn, whichever phone is asking.
            const { intents, stripe } = providerStandIn();
            const payments = createDiningTableOnlinePayments({
              scope: ownerScope,
              providerAccountReference: provider,
              environment: "Test",
              provider: stripe,
              transactions: transactions(),
              now,
              nextReference: fresh,
            });
            const payer = {
              diningSessionReference: sessionReference,
              // The table's first phone pays on its own card; this member's phone is the other.
              guestSessionReference:
                ending === "MemberPointsOtherPhone" ? guestSession : tableGuest,
              allowed: async () => true,
            };
            const paying = await payments.start(payer, {
              operationReference: fresh(),
              tip: { kind: "None" },
            });
            intents.get(paying.attempt.providerIntentReference).status = "Captured";
            await payments.refresh(payer);
            if (ending === "MemberPointsOtherPhone") {
              assert.notEqual(guestSession, tableGuest);
              assert.equal((await bill()).settlement?.method, "Online");
              // Nothing is asked ("which part did you pay?") and nothing can be claimed here.
              assert.equal((await port.state(guest(token))).claim, null);
              await assert.rejects(port.claim(guest(token), null), {
                code: "MEMBER_NOTHING_TO_CLAIM",
              });
              assert.deepEqual(
                await rows(
                  "SELECT count(*)::int AS n FROM rms_loyalty.loyalty_points_transaction WHERE order_id=$1",
                  [orderReference],
                ),
                [{ n: 0 }],
              );
              return;
            }
            const dishes = BigInt(open.owed.subtotalMinor);
            if (ending === "MemberPointsRefunded") {
              const gross = Number((dishes * 3n) / 100n);
              const [paidTotal] = await rows(
                "SELECT total_minor::text AS total FROM rms_payment.dining_table_settlement WHERE order_id=$1",
                [orderReference],
              );
              const refundOnline = (amountMinor, providerReference) =>
                createMerchantDiningTableOnlineRefund({
                  persistence: persistenceOf(manager),
                  authentication: manager.authentication,
                  provider: {
                    refundPayment: async (request) =>
                      refundAnswer(request, "succeeded", providerReference),
                  },
                  nextReference: fresh,
                })({
                  ...as(manager),
                  command: {
                    orderReference,
                    operationReference: fresh(),
                    amountMinor,
                    reasonCode: "FOOD_ISSUE",
                  },
                });
              await refundOnline("1000", "re_TESTMEMBERFIRST0001");
              const back = Number((BigInt(gross) * 1000n) / BigInt(paidTotal.total));
              assert.ok(back > 0, "the refund takes some points back");
              // Offered what is left, and said so; never the points the sweep would take back.
              assert.deepEqual((await port.state(guest(token))).claim.parts, [
                { partNumber: null, points: gross - back, certain: true, afterRefund: true },
              ]);
              const before = await pointsOf(token);
              // The claim and the background sweep at the same moment: the share goes once.
              const [claimed] = await Promise.all([
                port.claim(guest(token), null),
                sweep.settlePoints(),
              ]);
              assert.equal(claimed.earnedPoints, gross - back);
              assert.equal(await pointsOf(token), before + gross - back);
              assert.equal(await sweep.settlePoints(), 0, "the claim already took the share back");
              const history = await rows(
                "SELECT type,points::int AS points,reason_code FROM rms_loyalty.loyalty_points_transaction WHERE order_id=$1 AND type IN ('Earn','Reverse') ORDER BY occurred_at,type",
                [orderReference],
              );
              assert.deepEqual(
                history.map((row) => [row.type, row.points]),
                [
                  ["Earn", gross],
                  ["Reverse", back],
                ],
              );
              assert.equal((await port.state(guest(token))).claim, null, "claimed once");
              // The rest refunded: everything earned goes back, once, whoever runs.
              await refundOnline(String(BigInt(paidTotal.total) - 1000n), "re_TESTMEMBERFIRST0002");
              await Promise.all([sweep.settlePoints(), sweep.settlePoints()]);
              assert.equal(await pointsOf(token), before);
              assert.equal(await sweep.settlePoints(), 0);
              await reportAddsUp();
              return;
            }
            assert.deepEqual((await port.state(guest(token))).claim.parts, [
              { partNumber: null, points: Number((dishes * 3n) / 100n), certain: true },
            ]);
            // DEC-TABLE-ONLINE-REFUND: a refund of the phone payment takes back its share of points.
            const earned = (await port.claim(guest(token), null)).earnedPoints;
            const before = await pointsOf(token);
            const [paidOnline] = await rows(
              "SELECT total_minor::text AS total FROM rms_payment.dining_table_settlement WHERE order_id=$1",
              [orderReference],
            );
            // The Store's own sweep, on a clock of its own: it succeeds now, before any refund.
            let sweepClock = null;
            const ownSweep = createMemberPointsSweep({
              scope: { ...ownerScope, providerAccountReference: provider, environment: "Test" },
              transactions: transactions(),
              protector,
              messages,
              nextReference: fresh,
              now: () => sweepClock ?? clock(),
            });
            if (storeAccount) assert.equal(await ownSweep.settlePoints(), 0);
            const refunded = await createMerchantDiningTableOnlineRefund({
              persistence: persistenceOf(manager),
              authentication: manager.authentication,
              provider: {
                refundPayment: async (request) =>
                  refundAnswer(request, "succeeded", "re_TESTMEMBERONLINE0001"),
              },
              nextReference: fresh,
            })({
              ...as(manager),
              command: {
                orderReference,
                operationReference: fresh(),
                amountMinor: "1000",
                reasonCode: "FOOD_ISSUE",
              },
            });
            assert.equal(refunded.payment.onlineRefunds[0].state, "Refunded");
            if (storeAccount) {
              const pointRows = async () =>
                (
                  await rows(
                    "SELECT count(*)::int AS n FROM rms_loyalty.loyalty_points_transaction WHERE brand_id=$1",
                    [scope.brandReference],
                  )
                )[0].n;
              const written = await pointRows();
              // v15: a Store's worker named another Store's Provider account. Its ledger holds none
              // of this Store's captures, so the sweep refuses, names the rule and writes nothing.
              const otherAccount = createMemberPointsSweep({
                scope: { ...ownerScope, providerAccountReference: fresh(), environment: "Test" },
                transactions: transactions(),
                protector,
                messages,
                nextReference: fresh,
                now: clock,
              });
              await assert.rejects(otherAccount.settlePoints(), (error) => {
                assert.equal(error.message, "STORE_SALES_PAYMENT_LEDGER_UNAVAILABLE");
                assert.equal(error.rule, "OnlineCapturesDisagree");
                return true;
              });
              assert.equal(await pointRows(), written);
              assert.equal(await pointsOf(token), before);
              // Its sweeps then fail for five days (no run succeeds); the next success reaches back
              // to its last one, though that is past the usual three days.
              sweepClock = new Date(Date.now() + 5 * 86_400_000).toISOString();
              assert.ok(
                (await ownSweep.settlePoints()) > 0,
                "the refund five days back is settled",
              );
              assert.equal(
                await pointsOf(token),
                before - Number((BigInt(earned) * 1000n) / BigInt(paidOnline.total)),
              );
              assert.equal(await ownSweep.settlePoints(), 0, "running it again changes nothing");
              // A process's first sweep looks back two weeks; it finds the same, already settled.
              assert.equal(await sweep.settlePoints(), 0);
              return;
            }
            assert.ok((await sweep.settlePoints()) > 0);
            assert.equal(
              await pointsOf(token),
              before - Number((BigInt(earned) * 1000n) / BigInt(paidOnline.total)),
            );
            assert.equal(await sweep.settlePoints(), 0, "running it again changes nothing");
            return;
          }

          if (ending === "MemberPointsPickup") {
            const token = await join("+16135550161");
            const ids = (n) =>
              n === 5002
                ? tableGuest
                : "01909994-0000-7000-8000-" + n.toString(16).padStart(12, "0");
            await createPaidPickupOrderSeeder({
              admin,
              ownerRunner: ownerRunner(),
              scope: ownerScope,
              id: ids,
              hash: (value) => "sha256:" + sha256Hex(canonicalizeRfc8785(value)),
              fresh,
              time,
              minutes,
              acceptorReference: id(0x700),
              provider,
              lines: [
                {
                  unitAmountMinor: 2000,
                  quantity: 4,
                  localizedNames: { "en-CA": "Synthetic noodles" },
                },
                {
                  unitAmountMinor: 1000,
                  quantity: 2,
                  localizedNames: { "en-CA": "Synthetic tea" },
                },
              ],
              tipMinor: 300n,
              capturedMinor: 11600n,
            })(5000);
            const pickup = ids(5001);
            // $100.00 of dishes earns 300; the tax and tip on it don't.
            const state = await port.state(guest(token), pickup);
            assert.deepEqual(state.claim.parts, [{ partNumber: null, points: 300, certain: true }]);
            assert.equal((await port.claim(guest(token), null, pickup)).earnedPoints, 300);
            await assert.rejects(port.claim(guest(token), null, pickup), {
              code: "MEMBER_NOTHING_TO_CLAIM",
            });
            // Someone else's Order: nothing to claim, and nothing said about it.
            assert.equal((await port.state(guest(token), orderReference)).claim, null);
            await reportAddsUp();
            return;
          }

          if (ending === "MemberPointsSplitOnePhone") {
            // This port's phone (tablePhone, guest Session tableGuest) pays both parts on its card.
            const token = await join("+16135550141");
            const split = await createMerchantDiningTableSplit({
              persistence: persistenceOf(server),
              authentication: server.authentication,
              nextReference: fresh,
            })({
              ...as(server),
              command: {
                operationReference: fresh(),
                diningSessionReference: sessionReference,
                mode: "Even",
                people: 2,
                rounds: null,
              },
            });
            assert.equal(split.status, "Recorded");
            const parts = split.bill.split.parts;
            // Staff's even split records no guest claim of a part (as on v15: 0 append rows).
            assert.deepEqual(
              await rows(
                "SELECT count(*)::int AS n FROM rms_payment.dining_table_split_part_append WHERE order_id=$1",
                [orderReference],
              ),
              [{ n: 0 }],
            );
            const { intents, stripe } = providerStandIn();
            const payments = createDiningTableOnlinePayments({
              scope: ownerScope,
              providerAccountReference: provider,
              environment: "Test",
              provider: stripe,
              transactions: transactions(),
              now,
              nextReference: fresh,
            });
            const phoneAt = (guestSessionReference) => ({
              diningSessionReference: sessionReference,
              guestSessionReference,
              allowed: async () => true,
            });
            for (const partNumber of [1, 2]) {
              await payments.start(phoneAt(tableGuest), {
                operationReference: fresh(),
                tip: { kind: "None" },
                partNumber,
              });
              for (const intent of new Set(intents.values())) intent.status = "Captured";
              const paid = await payments.refresh(phoneAt(tableGuest));
              // Right after each payment, the phone's read names the parts it paid itself.
              assert.deepEqual(paid.paidByMe, partNumber === 1 ? [1] : [1, 2]);
            }
            const paidBill = (await bill()).split;
            assert.equal(paidBill.paidInFull, true);
            // The phone that paid both: both its own, with its own payments. The other phone at
            // the table: none, and none of this phone's payments.
            const payer = await payments.read(phoneAt(tableGuest));
            assert.deepEqual(payer.paidByMe, [1, 2]);
            assert.deepEqual(
              payer.ownPayments.map((entry) => [entry.partNumber, entry.samePlan]),
              [
                [1, true],
                [2, true],
              ],
            );
            const other = await payments.read(phoneAt(guestSession));
            assert.deepEqual(other.paidByMe, []);
            assert.deepEqual(other.ownPayments, []);
            // Points: both parts offered once, as this phone's own, and claimed in turn into one
            // account (as the guest page does); each part earns once, never twice.
            const expected = (part) => Number((BigInt(part.subtotalMinor) * 3n) / 100n);
            const [fullA, fullB] = [expected(parts[0]), expected(parts[1])];
            assert.ok(fullA > 0 && fullB > 0);
            assert.deepEqual((await port.state(guest(token))).claim.parts, [
              { partNumber: 1, points: fullA, certain: true },
              { partNumber: 2, points: fullB, certain: true },
            ]);
            assert.equal((await port.claim(guest(token), 1)).earnedPoints, fullA);
            assert.deepEqual(
              (await port.state(guest(token))).claim.parts.map((entry) => entry.partNumber),
              [2],
            );
            assert.equal((await port.claim(guest(token), 2)).earnedPoints, fullB);
            assert.equal(await pointsOf(token), fullA + fullB);
            for (const partNumber of [1, 2])
              await assert.rejects(port.claim(guest(token), partNumber), {
                code: "MEMBER_NOTHING_TO_CLAIM",
              });
            const earned = await rows(
              "SELECT account_id::text AS account,source_reference::text AS source,points::int AS points FROM rms_loyalty.loyalty_points_transaction WHERE order_id=$1 AND type='Earn' ORDER BY points",
              [orderReference],
            );
            assert.equal(earned.length, 2);
            assert.equal(new Set(earned.map((row) => row.account)).size, 1);
            assert.equal(earned[0].account, String(await accountOf(token)));
            assert.equal(new Set(earned.map((row) => row.source)).size, 2);
            assert.deepEqual(
              earned.map((row) => row.points),
              [fullA, fullB].sort((a, b) => a - b),
            );
            await reportAddsUp();
            return;
          }

          if (ending === "MemberPointsSplitOnline") {
            // Phone B is this port's phone (tablePhone); phone A is the host's (hostPhone).
            const portA = createCustomerMember({
              access: { ...access, credentials: hostPhone.identity.session.credentials },
              tenantReference: tenant,
              providerAccountReference: provider,
              environment: "Test",
              protector,
              messages,
              budget: { consume: async () => ({ allowed: true, retryAfterSeconds: 0 }) },
              nextReference: fresh,
            });
            const guestA = (memberToken = null) => ({
              sessionCredential: hostPhone.sessionCredential,
              csrfCredential: hostPhone.csrfCredential,
              memberToken,
            });
            const tokenB = await join("+16135550131");
            await portA.sendCode(guestA(), "+16135550132", "198.51.100.9");
            const tokenA = (
              await portA.verify(
                guestA(),
                {
                  phone: "+16135550132",
                  code: /(\d{6})/u.exec(sent.at(-1).text)[1],
                  marketingConsent: false,
                  claim: false,
                  partNumber: null,
                },
                "198.51.100.9",
              )
            ).token;
            const split = await createMerchantDiningTableSplit({
              persistence: persistenceOf(server),
              authentication: server.authentication,
              nextReference: fresh,
            })({
              ...as(server),
              command: {
                operationReference: fresh(),
                diningSessionReference: sessionReference,
                mode: "Even",
                people: 2,
                rounds: null,
              },
            });
            assert.equal(split.status, "Recorded");
            const parts = split.bill.split.parts;
            const { intents, stripe } = providerStandIn();
            const payments = createDiningTableOnlinePayments({
              scope: ownerScope,
              providerAccountReference: provider,
              environment: "Test",
              provider: stripe,
              transactions: transactions(),
              now,
              nextReference: fresh,
            });
            const phoneAt = (guestSessionReference) => ({
              diningSessionReference: sessionReference,
              guestSessionReference,
              allowed: async () => true,
            });
            // Each phone pays its own part on its own card.
            for (const [guestSessionReference, partNumber] of [
              [guestSession, 1],
              [tableGuest, 2],
            ]) {
              await payments.start(phoneAt(guestSessionReference), {
                operationReference: fresh(),
                tip: { kind: "None" },
                partNumber,
              });
              for (const intent of new Set(intents.values())) intent.status = "Captured";
              await payments.refresh(phoneAt(guestSessionReference));
            }
            const paid = (await bill()).split.parts;
            assert.deepEqual(
              paid.map((part) => [part.partNumber, part.payment?.method]),
              [
                [1, "Online"],
                [2, "Online"],
              ],
            );
            const part1Total = BigInt(paid[0].payment.totalMinor);
            const expected = (part) => Number((BigInt(part.subtotalMinor) * 3n) / 100n);
            const [fullA, fullB] = [expected(parts[0]), expected(parts[1])];
            assert.ok(fullA > 0 && fullB > 0);
            // Staff refund part of phone A's payment to its card (order 62's shape).
            let refundNumber = 0;
            const refundA = (amountMinor) =>
              createMerchantDiningTableOnlineRefund({
                persistence: persistenceOf(manager),
                authentication: manager.authentication,
                provider: {
                  refundPayment: async (request) =>
                    refundAnswer(
                      request,
                      "succeeded",
                      "re_TESTSPLITONLINE" + String(++refundNumber).padStart(4, "0"),
                    ),
                },
                nextReference: fresh,
              })({
                ...as(manager),
                command: {
                  orderReference,
                  operationReference: fresh(),
                  amountMinor,
                  reasonCode: "FOOD_ISSUE",
                  partNumber: 1,
                },
              });
            assert.equal((await refundA("800")).status, "Recorded");
            const backA = Math.floor((fullA * 800) / Number(part1Total));
            assert.ok(backA > 0);
            // B claims first, while A has claimed nothing: all of B's points, no "after the refund".
            assert.deepEqual((await port.state(guest(tokenB))).claim.parts, [
              { partNumber: 2, points: fullB, certain: true },
            ]);
            assert.equal((await port.claim(guest(tokenB), 2)).earnedPoints, fullB);
            assert.equal(await sweep.settlePoints(), 0, "B owes nothing back");
            assert.equal(await pointsOf(tokenB), fullB);
            // A is offered what its own refund leaves, and told so.
            assert.deepEqual((await portA.state(guestA(tokenA))).claim.parts, [
              { partNumber: 1, points: fullA - backA, certain: true, afterRefund: true },
            ]);
            assert.equal((await portA.claim(guestA(tokenA), 1)).earnedPoints, fullA - backA);
            // The rest of A refunded: A's points go, B's stay, whoever runs.
            assert.equal((await refundA(String(part1Total - 800n))).status, "Recorded");
            await Promise.all([sweep.settlePoints(), sweep.settlePoints()]);
            assert.equal(await sweep.settlePoints(), 0);
            assert.equal((await portA.home(guestA(tokenA))).availablePoints, 0);
            assert.equal(await pointsOf(tokenB), fullB);
            // Append-only: each Earn once; the only reversals are A's, and B's account has none.
            const history = await rows(
              "SELECT account_id::text AS account,type,points::int AS points FROM rms_loyalty.loyalty_points_transaction WHERE order_id=$1 AND type IN ('Earn','Reverse') ORDER BY occurred_at,type",
              [orderReference],
            );
            const [accountA, accountB] = [await accountOf(tokenA), await accountOf(tokenB)];
            const lines = (account) =>
              history.filter((row) => row.account === String(account)).map((row) => row.type);
            assert.deepEqual(lines(accountB), ["Earn"]);
            assert.equal(lines(accountA)[0], "Earn");
            assert.equal(
              history
                .filter((row) => row.type === "Reverse")
                .reduce((total, row) => total + row.points, 0),
              fullA,
            );
            await reportAddsUp();
            return;
          }

          if (ending === "MemberPointsSplit") {
            const first = await join("+16135550111"),
              second = await join("+16135550112");
            const split = await createMerchantDiningTableSplit({
              persistence: persistenceOf(server),
              authentication: server.authentication,
              nextReference: fresh,
            })({
              ...as(server),
              command: {
                operationReference: fresh(),
                diningSessionReference: sessionReference,
                mode: "Even",
                people: 3,
                rounds: null,
              },
            });
            assert.equal(split.status, "Recorded");
            const parts = split.bill.split.parts;
            // Points can't be used on a split bill: its parts were worked out without them.
            await assert.rejects(
              port.redeem(guest(first), {
                operationReference: fresh(),
                points: 300,
                rewardProductReference: null,
              }),
              { code: "MEMBER_REDEEM_SPLIT" },
            );
            const pay = (partNumber) =>
              settleWith(server, {
                partNumber,
                tip: { kind: "Percent", percent: 15 },
                tenderedMinor: "100000",
              });
            await pay(1);
            await pay(2);
            const state = await port.state(guest(first));
            const expected = (part) => Number((BigInt(part.subtotalMinor) * 3n) / 100n);
            assert.deepEqual(state.claim.parts, [
              // Paid at the counter at a table of two phones: this phone can't be sure, so it asks.
              { partNumber: 1, points: expected(parts[0]), certain: false },
              { partNumber: 2, points: expected(parts[1]), certain: false },
            ]);
            // Two unclaimed parts: this phone says which is theirs.
            await assert.rejects(port.claim(guest(first), null), {
              code: "MEMBER_NOTHING_TO_CLAIM",
            });
            assert.equal((await port.claim(guest(first), 1)).earnedPoints, expected(parts[0]));
            // Batch 63 review (F06): once a part's points are added it is no longer offered, so a
            // phone trying again after a later part failed is offered only what is left.
            assert.deepEqual(
              (await port.state(guest(first))).claim.parts.map((entry) => entry.partNumber),
              [2],
            );
            assert.equal((await port.claim(guest(second), 2)).earnedPoints, expected(parts[1]));
            // Each part once, by anyone; the unpaid part has nothing to earn yet.
            await assert.rejects(port.claim(guest(second), 1), { code: "MEMBER_NOTHING_TO_CLAIM" });
            await assert.rejects(port.claim(guest(first), 3), { code: "MEMBER_NOTHING_TO_CLAIM" });
            await pay(3);
            // Batch 63 review (F06): one account claims a second part of the same order in turn
            // (a phone that paid two parts claims them one after the other).
            assert.equal((await port.claim(guest(first), 3)).earnedPoints, expected(parts[2]));
            assert.equal(await pointsOf(first), expected(parts[0]) + expected(parts[2]));
            await assert.rejects(port.claim(guest(first), 3), { code: "MEMBER_NOTHING_TO_CLAIM" });
            await assertSalesCountEveryRoundOnce();
            // A refund of part 1 takes back only part 1's points.
            const secondBefore = await pointsOf(second);
            const part1Total = BigInt((await bill()).split.parts[0].payment.totalMinor);
            assert.equal((await refundCash("500", 1)).status, "Recorded");
            assert.ok((await sweep.settlePoints()) > 0);
            assert.equal(
              await pointsOf(first),
              expected(parts[0]) +
                expected(parts[2]) -
                Math.floor((expected(parts[0]) * 500) / Number(part1Total)),
            );
            assert.equal(await pointsOf(second), secondBefore);
            assert.equal(await sweep.settlePoints(), 0, "running it again changes nothing");
            await reportAddsUp();
            return;
          }

          const token = await join("+16135550121");
          assert.ok(!sent.at(-1).text.includes("6135550121"), "a message never quotes the number");
          const account = await accountOf(token);
          // Points from an earlier visit at another payment.
          await transactions().run(async (tx) =>
            ledger.earn(tx, {
              accountReference: account,
              sourceReference: fresh(),
              orderReference: fresh(),
              paidDishesMinor: 33_400n,
              rule: await ledger.currentRule(tx),
            }),
          );
          assert.equal(await pointsOf(token), 1002);

          if (ending === "MemberPointsWrittenOff") {
            // Two redemptions of one balance at once, with dishes for both: the second waits and
            // finds the balance gone; it leaves no reduction behind.
            const raced = await Promise.allSettled([
              port.redeem(guest(token), {
                operationReference: fresh(),
                points: 600,
                rewardProductReference: null,
              }),
              port.redeem(guest(token), {
                operationReference: fresh(),
                points: 600,
                rewardProductReference: null,
              }),
            ]);
            assert.deepEqual(raced.map((result) => result.status).sort(), [
              "fulfilled",
              "rejected",
            ]);
            assert.equal(
              raced.find((result) => result.status === "rejected").reason.code,
              "MEMBER_NOT_ENOUGH_POINTS",
            );
            assert.equal(await pointsOf(token), 402);
            const [reduced] = await rows(
              "SELECT sum(total_minor)::text t,sum(net_minor)::text n FROM rms_ordering.order_item_price_reduction WHERE reason_code='POINTS_REDEMPTION'",
            );
            const [spentOn] = await rows(
              "SELECT sum(total_minor)::text t,sum(points)::text p FROM rms_loyalty.loyalty_redemption",
            );
            assert.deepEqual([reduced.t, reduced.n, spentOn.p], [spentOn.t, "600", "600"]);
            const served = await cookAndServeRound1([round1, round2]);
            const left = await departure(manager, served.currentOrderVersion);
            assert.ok(left);
            assert.ok((await sweep.settlePoints()) > 0);
            assert.equal(await pointsOf(token), 1002, "a bill that was never paid gives them back");
            assert.equal(await sweep.settlePoints(), 0);
            await assertSalesCountEveryRoundOnce();
            await reportAddsUp();
            return;
          }

          // A manager comps a served dish: it earns nothing.
          await cookAndServeRound1([round1, round2]);
          const compedDish = price(items2[0]);
          await comp(manager, { orderItemReferences: [String(items2[0].orderItemReference)] });
          const options = await port.redemptionOptions(guest(token));
          assert.equal(options.available, true);
          assert.equal(options.availablePoints, 1002);

          // Refused amounts change nothing.
          for (const [points, code] of [
            [250, "MEMBER_REDEEM_INVALID"],
            [350, "MEMBER_REDEEM_INVALID"],
            [1100, "MEMBER_NOT_ENOUGH_POINTS"],
          ])
            await assert.rejects(
              port.redeem(guest(token), {
                operationReference: fresh(),
                points,
                rewardProductReference: null,
              }),
              { code },
            );
          const before = await bill();
          const operation = fresh();
          const redeemed = await port.redeem(guest(token), {
            operationReference: operation,
            points: 300,
            rewardProductReference: null,
          });
          assert.equal(redeemed.status, "Recorded");
          // The same request again: its result, not a second redemption.
          assert.equal(
            (
              await port.redeem(guest(token), {
                operationReference: operation,
                points: 300,
                rewardProductReference: null,
              })
            ).status,
            "AlreadyRecorded",
          );
          assert.equal(await pointsOf(token), 702);
          // $3.00 off the dishes; the tax on it comes off too, never paid by points on its own.
          const after = await bill();
          assert.equal(BigInt(before.owed.subtotalMinor) - BigInt(after.owed.subtotalMinor), 300n);
          const pageAfterPoints = await pageFacts();
          assert.equal(pageAfterPoints.pointsUsedMinor.toString(), redeemed.takenOffMinor);
          // The manager's comp above stays apart from what points took off.
          assert.ok(pageAfterPoints.takenOffMinor > 0n);
          assert.equal(
            BigInt(before.owed.totalMinor) - BigInt(after.owed.totalMinor),
            BigInt(redeemed.takenOffMinor),
          );

          // Every record names who: never a staff member's permission for a guest's points.
          const permissions = await rows(
            "SELECT DISTINCT permission_code p FROM rms_ordering.order_item_price_reduction WHERE reason_code='POINTS_REDEMPTION'",
          );
          assert.deepEqual(permissions, [{ p: "loyalty.points.redeem" }]);

          // The table pays with a tip. Points earn on what the dishes cost after the comp and the
          // points: not tax, not the tip.
          const owed = await bill();
          const settled = await settleWith(server, {
            tip: { kind: "Percent", percent: 15 },
            tenderedMinor: "100000",
          });
          assert.ok(BigInt(settled.bill.settlement.tipMinor) > 0n);
          const dishes = BigInt(owed.owed.subtotalMinor);
          assert.equal(
            dishes,
            BigInt(open.owed.subtotalMinor) - compedDish.net - 300n,
            "the comp and the points are not what earns",
          );
          const expected = Number((dishes * 3n) / 100n);
          assert.deepEqual((await port.state(guest(token))).claim.parts, [
            { partNumber: null, points: expected, certain: false },
          ]);
          // The same dishes can't also earn through the Order's own receipt, even for its owner
          // (this guest made the owner here: the test's own edit of an append-only record).
          await admin.query("BEGIN");
          await admin.query(
            "ALTER TABLE rms_ordering.order_submission_record DISABLE RULE order_submission_record_no_update",
          );
          await admin.query(
            "SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)",
            [scope.brandReference, scope.storeReference],
          );
          const madeOwner = await admin.query(
            "UPDATE rms_ordering.order_submission_record SET guest_session_id=$1 WHERE order_id=$2 AND submission_kind='Initial'",
            [tableGuest, orderReference],
          );
          assert.equal(madeOwner.rowCount, 1);
          await admin.query(
            "ALTER TABLE rms_ordering.order_submission_record ENABLE RULE order_submission_record_no_update",
          );
          await admin.query("COMMIT");
          assert.equal((await port.state(guest(token), orderReference)).claim, null);
          assert.equal((await port.claim(guest(token), null)).earnedPoints, expected);
          await assert.rejects(port.claim(guest(token), null), { code: "MEMBER_NOTHING_TO_CLAIM" });

          // A redemption is a discount: the sale stands, the reports and settlement still agree.
          const report = await assertSalesCountEveryRoundOnce();
          // v15 M130: the manager's comp and the guest's points are separate lines.
          assert.equal(
            BigInt(report.summary.compsMinor),
            compedDish.net,
            "reports show what a manager took off, nothing hidden",
          );
          assert.equal(report.summary.pointsUsedMinor, "300", "and the points apart");
          assert.equal(report.pointsUsedMinor, "300");
          assert.equal(
            BigInt(report.summary.grossSalesMinor),
            BigInt(open.owed.subtotalMinor),
            "the sale stays recorded at its price",
          );

          // Part of it refunded: the same share of what was earned and spent follows.
          const paidMinor = BigInt(settled.bill.settlement.totalMinor);
          const balance = await pointsOf(token);
          assert.equal((await refundCash("1000")).status, "Recorded");
          assert.ok((await sweep.settlePoints()) > 0);
          const reversed = Number((BigInt(expected) * 1000n) / paidMinor);
          const returned = Number((300n * 1000n) / paidMinor);
          assert.equal(await pointsOf(token), balance - reversed + returned);
          assert.equal(await sweep.settlePoints(), 0, "running it again changes nothing");
          await assertSalesCountEveryRoundOnce();

          // The rest refunded: all of it, what was already spent becoming a debt.
          const spendable = await pointsOf(token);
          await transactions().run(async (tx) =>
            ledger.redeem(tx, {
              accountReference: account,
              operationReference: fresh(),
              orderReference: fresh(),
              points: spendable,
              netMinor: 1n,
              totalMinor: 1n,
              rewardProductReference: null,
              rule: await ledger.currentRule(tx),
            }),
          );
          assert.equal((await refundCash((paidMinor - 1000n).toString())).status, "Recorded");
          assert.ok((await sweep.settlePoints()) > 0);
          const home = await port.home(guest(token));
          assert.equal(home.availablePoints, Math.max(0, 300 - returned - (expected - reversed)));
          assert.equal(home.pointsOwed, Math.max(0, expected - reversed - (300 - returned)));
          await reportAddsUp();

          // The Store switches points off: nothing new here, what they have is untouched, and
          // leaving still works.
          const kept = await pointsOf(token);
          await switchLoyalty(false);
          assert.deepEqual(await port.state(guest(token)), { offered: false, signedIn: false });
          await assert.rejects(
            port.redeem(guest(token), {
              operationReference: fresh(),
              points: 300,
              rewardProductReference: null,
            }),
            { code: "MEMBER_NOT_OFFERED" },
          );
          const offHome = await port.home(guest(token));
          assert.equal(offHome.offeredHere, false);
          assert.equal(offHome.availablePoints, kept);
          assert.deepEqual(await sweep.expirePoints(), { notified: 0, expired: 0 });
          await port.leave(guest(token));
          await assert.rejects(port.home(guest(token)), { code: "MEMBER_SIGN_IN_REQUIRED" });
          const [phones] = await rows(
            "SELECT count(*)::int n FROM rms_loyalty.loyalty_member_contact",
          );
          assert.equal(phones.n, 0);
          const final = await reportAddsUp();
          assert.equal(final.members, 0);
          await assertSalesCountEveryRoundOnce();
          // The phone number is nowhere in the ledger or the audit trail.
          const trail = await rows(
            "SELECT count(*)::int n FROM platform_audit.audit_record a WHERE a::text LIKE '%6135550121%'",
          );
          assert.equal(trail[0].n, 0);
          return;
        }
        if (ending === "WrittenOff") {
          await writtenOffEnding();
          await assertSalesCountEveryRoundOnce();
          return;
        }
        if (compBeforeStartOnly) {
          await compBeforeStart();
          return;
        }
        if (ending === "Comped") {
          await compedEnding();
          await assertSalesCountEveryRoundOnce();
          return;
        }
        if (ending === "TaxRounding") {
          await taxRoundingEnding();
          await assertSalesCountEveryRoundOnce();
          return;
        }
        if (ending === "TaxRoundingCancelled") {
          await taxRoundingCancelledEnding();
          await assertSalesCountEveryRoundOnce();
          return;
        }
        if (ending === "TaxRoundingSplitComped") {
          await splitThenCompedEnding();
          return;
        }
        if (ending.startsWith("CompCents")) {
          if (ending === "CompCentsLine") await compPartOfLineEnding();
          else if (ending === "CompCentsLineRace") await compPartOfLineRaceEnding();
          else
            await compCentsEnding(
              ending === "CompCentsWhole" ? "Whole" : ending === "CompCentsUp" ? "Up" : "Partial",
            );
          return;
        }
        if (ending === "CompedWhole") {
          await compedWholeEnding();
          await assertSalesCountEveryRoundOnce();
          return;
        }
        if (ending === "PaidOnline") {
          await paidOnlineEnding();
          await assertSalesCountEveryRoundOnce();
          return;
        }

        // Cash short of the rounded total is refused; nothing recorded.
        await assert.rejects(settleWith(server, { tenderedMinor: "100" }), {
          code: "TABLE_CHECKOUT_TENDER_SHORT",
        });
        // Cash: 15 % tip on the bill before tax (none with tips off), rounded to 5 cents, change
        // given.
        const subtotalMinor = BigInt(open.owed.subtotalMinor);
        const tipMinor = ending === "TipsOff" ? 0n : (subtotalMinor * 15n + 50n) / 100n;
        const due = round1Minor + round2Minor + tipMinor;
        const digit = due % 10n;
        const rounding =
          digit === 0n || digit === 5n
            ? 0n
            : digit <= 2n
              ? -digit
              : digit <= 7n
                ? 5n - digit
                : 10n - digit;
        // v15 2026-10-28 (b): the close check of a table that pays at the end, its dishes not served
        // yet, says what staff do — never fails (it used to look for a per-round payment).
        const closePlan = () =>
          createMerchantDiningTableClosePlan({
            persistence: persistenceOf(server),
            authentication: server.authentication,
            resolveRefundConfiguration: async () => ({
              providerAccountReference: provider,
              environment: "Test",
            }),
          })({
            ...as(server),
            query: { orderReference, diningSessionReference: sessionReference },
          });
        const openPlan = await closePlan();
        assert.deepEqual(
          openPlan.rounds.map((round) => [round.sequence, round.state, round.refund]),
          [[1, "OnTableBill", null]],
        );
        // v15 2026-11-06: what the route sends (it once dropped kitchenReceivedAt, and the Tables
        // panel could not read any open round).
        const openWire = JSON.parse(JSON.stringify(tableClosePlanResponse(openPlan)));
        // No kitchen ticket in this journey: the key is sent, and says "not received".
        assert.deepEqual(
          openWire.rounds.map((round) => [
            Object.hasOwn(round, "kitchenReceivedAt"),
            round.kitchenReceivedAt,
          ]),
          [[true, null]],
        );
        if (ending === "PaidByGuests" || ending === "ByGuestsPhoneWrittenOff") {
          await paidByGuestsEnding();
          return;
        }
        if (ending === "PaidByDish") {
          // What this table still owes: one round, one line of two dishes.
          const current = await bill();
          const owing = current.rounds.filter((round) => round.totalMinor !== "0");
          assert.equal(owing.length, 1);
          const [first] = owing;
          const dish = first.items[0];
          assert.equal(dish.quantity, 2);
          const splitByDish = (people, partOf) =>
            createMerchantDiningTableSplit({
              persistence: persistenceOf(server),
              authentication: server.authentication,
              nextReference: fresh,
            })({
              ...as(server),
              command: {
                operationReference: fresh(),
                diningSessionReference: sessionReference,
                mode: "ByItems",
                people,
                rounds: null,
                dishes: [1, 2].map((unit) => ({
                  orderItemReference: dish.orderItemReference,
                  unit,
                  partNumber: partOf(unit),
                })),
              },
            });
          const totalMinor = BigInt(first.totalMinor);
          const each = totalMinor / 2n;
          assert.equal(totalMinor % 2n, 0n);
          // One unit to part 1, the other shared by the two parts.
          const shared = await splitByDish(2, (unit) => (unit === 1 ? 1 : null));
          assert.equal(shared.status, "Recorded");
          assert.equal(shared.bill.split.mode, "ByItems");
          assert.deepEqual(
            shared.bill.split.parts.map((part) => BigInt(part.amountMinor)),
            [each + each / 2n, each / 2n],
          );
          assert.deepEqual(shared.bill.split.parts[1].dishes, [
            { displayName: dish.displayName, quantity: 1, shared: true },
          ]);
          assert.equal(shared.bill.split.parts[0].dishes.length, 2);
          // Each part its own unit: exactly half, tax included.
          const own = await splitByDish(2, (unit) => unit);
          assert.deepEqual(
            own.bill.split.parts.map((part) => [
              BigInt(part.amountMinor),
              BigInt(part.subtotalMinor),
              BigInt(part.taxMinor),
            ]),
            [1, 2].map(() => [each, BigInt(first.subtotalMinor) / 2n, BigInt(first.taxMinor) / 2n]),
          );
          assert.equal(own.bill.split.stale, false);
          const choices = await rows(
            "SELECT i.unit_number,i.part_number FROM rms_payment.dining_table_split_part_item i JOIN rms_payment.dining_table_split_plan p USING (split_plan_id) WHERE p.order_id=$1 AND p.plan_version=(SELECT max(plan_version) FROM rms_payment.dining_table_split_plan WHERE order_id=$1) ORDER BY 1",
            [orderReference],
          );
          assert.deepEqual(
            choices.map((row) => [row.unit_number, row.part_number]),
            [
              [1, 1],
              [2, 2],
            ],
          );
          // A part with nothing to pay, a wrong number of parts: refused, nothing recorded.
          await assert.rejects(
            splitByDish(2, () => 1),
            { code: "TABLE_CHECKOUT_INPUT_INVALID" },
          );
          await assert.rejects(
            splitByDish(2, () => 3),
            { code: "TABLE_CHECKOUT_INPUT_INVALID" },
          );
          // A dish left out or one that isn't on this bill.
          const command = (dishes) =>
            createMerchantDiningTableSplit({
              persistence: persistenceOf(server),
              authentication: server.authentication,
              nextReference: fresh,
            })({
              ...as(server),
              command: {
                operationReference: fresh(),
                diningSessionReference: sessionReference,
                mode: "ByItems",
                people: 2,
                rounds: null,
                dishes,
              },
            });
          await assert.rejects(
            command([{ orderItemReference: dish.orderItemReference, unit: 1, partNumber: 1 }]),
            { code: "TABLE_CHECKOUT_INPUT_INVALID" },
          );
          await assert.rejects(command([{ orderItemReference: fresh(), unit: 1, partNumber: 1 }]), {
            code: "TABLE_CHECKOUT_INPUT_INVALID",
          });
          assert.equal(BigInt((await bill()).split.parts[0].amountMinor), each);
          // The choices are a record: never changed afterwards.
          await assert.rejects(
            admin.query("UPDATE rms_payment.dining_table_split_part_item SET part_number=NULL"),
          );
          // The whole table is no longer one payment; each part is paid once, then no new split.
          await assert.rejects(settleWith(server, {}), { code: "TABLE_CHECKOUT_INPUT_INVALID" });
          const none = { tip: { kind: "None" }, tenderedMinor: "100000" };
          const partsCall = await readyToPay();
          assert.equal((await settleWith(server, { ...none, partNumber: 1 })).status, "Recorded");
          // b39: one part paid is not the table paid: the guests' call stays for staff.
          assert.deepEqual(await callClosure(partsCall), []);
          await assert.rejects(
            splitByDish(2, (round) => round),
            {
              code: "TABLE_CHECKOUT_SPLIT_LOCKED",
            },
          );
          await assert.rejects(settleWith(server, { ...none, partNumber: 1 }));
          assert.equal((await settleWith(server, { ...none, partNumber: 2 })).status, "Recorded");
          assert.deepEqual(await callClosure(partsCall), [
            { kind: "Paid", actor: id(0x700), participant: null },
          ]);
          const paid = await bill();
          assert.equal(paid.split.paidParts, 2);
          assert.equal(paid.owed.totalMinor, "0");
          // v15 b19: split and paid in full, the detail still says what round 2 took off.
          assert.equal(
            (await orderDetail()).items[0].tableBill.removedMinor,
            (billBeforeRemovalMinor - round1Minor - rounding1).toString(),
          );
          await assertSalesCountEveryRoundOnce();
          return;
        }
        if (
          ending === "PaidSplit" ||
          ending === "SplitWrittenOff" ||
          ending === "SplitPhoneWrittenOff"
        ) {
          const splitWith = (command) =>
            createMerchantDiningTableSplit({
              persistence: persistenceOf(server),
              authentication: server.authentication,
              nextReference: fresh,
            })({
              ...as(server),
              command: {
                operationReference: fresh(),
                diningSessionReference: sessionReference,
                mode: "Even",
                people: 3,
                rounds: null,
                ...command,
              },
            });
          const billMinor = round1Minor + round2Minor;
          const split = await splitWith({});
          assert.equal(split.status, "Recorded");
          const parts = split.bill.split.parts;
          const base = billMinor / 3n,
            extra = billMinor % 3n;
          assert.deepEqual(
            parts.map((part) => part.amountMinor),
            [0n, 1n, 2n].map((index) => (index < extra ? base + 1n : base).toString()),
          );
          assert.equal(split.bill.split.mode, "Even");
          assert.equal(split.bill.owed.totalMinor, billMinor.toString());
          // The bill is split: one payment for the whole table, or for no part, is refused.
          await assert.rejects(settleWith(server, {}), { code: "TABLE_CHECKOUT_INPUT_INVALID" });
          await assert.rejects(settleWith(server, { partNumber: 4 }), {
            code: "TABLE_CHECKOUT_INPUT_INVALID",
          });
          const ledgerNow = () =>
            transactions().run((tx) =>
              createPostgresStoreSalesPaymentLedger({
                scope: { ...ownerScope, providerAccountReference: provider, environment: "Test" },
                authorize: async () => true,
              })(tx, {
                startsAt: time(-minutes(120)),
                endsAt: new Date(Date.now() + 1000).toISOString(),
                observedAt: new Date(Date.now() + 1000).toISOString(),
              }),
            );
          if (ending === "SplitPhoneWrittenOff") {
            // Part 1 on the phone of the guest at this table (TEST Provider stand-in, Stripe's
            // normalized answers); everything else is the real composition under the pilot role.
            const intents = new Map();
            const answer = (request, intent) => ({
              kind: "Snapshot",
              context: request.context,
              providerIntentReference: intent.reference,
              providerTransactionReference:
                intent.status === "Captured" ? intent.transaction : null,
              paymentMethod: "OnlineCard",
              captureMode: "Automatic",
              status: intent.status,
              requestedAmount: intent.amount,
              authorizedAmount:
                intent.status === "Captured"
                  ? intent.amount
                  : { amountMinor: 0n, currencyCode: "CAD" },
              capturedAmount:
                intent.status === "Captured"
                  ? intent.amount
                  : { amountMinor: 0n, currencyCode: "CAD" },
              refundedAmount: { amountMinor: 0n, currencyCode: "CAD" },
              observedAt: new Date().toISOString(),
              evidenceDigest: sha256("intent:" + intent.reference + ":" + intent.status),
            });
            const payments = (provider) =>
              createDiningTableOnlinePayments({
                scope: ownerScope,
                providerAccountReference: provider,
                environment: "Test",
                provider: {
                  async createIntent(request) {
                    const intent = intents.get(request.idempotencyKey) ?? {
                      reference: "pi_TESTPART" + String(intents.size + 1).padStart(4, "0"),
                      transaction: "ch_TESTPART" + String(intents.size + 1).padStart(4, "0"),
                      status: "RequiresCustomerAction",
                      amount: request.amount,
                    };
                    intents.set(request.idempotencyKey, intent);
                    intents.set(intent.reference, intent);
                    return answer(request, intent);
                  },
                  async retrieveIntent(request) {
                    return answer(request, intents.get(String(request.providerIntentReference)));
                  },
                  async cancelIntent(request) {
                    return answer(request, intents.get(String(request.providerIntentReference)));
                  },
                },
                transactions: transactions(),
                now,
                nextReference: fresh,
              });
            const phonePayments = payments(provider);
            const guestAt = (guestSessionReference) => ({
              diningSessionReference: sessionReference,
              guestSessionReference,
              allowed: async () => true,
            });
            // Batch 59 review: with a $2.00 tip on the part (the write-off's captured order money
            // leaves it out; Payment's settlement total and the refund cap include it).
            const partTipMinor = 200n;
            const partPaidMinor = BigInt(parts[0].amountMinor) + partTipMinor;
            await phonePayments.start(guestAt(tableGuest), {
              operationReference: fresh(),
              tip: { kind: "Amount", amountMinor: partTipMinor.toString() },
              partNumber: 1,
            });
            for (const intent of intents.values()) intent.status = "Captured";
            const captured = await phonePayments.refresh(guestAt(tableGuest));
            // Batch 64 (v15 b63 live, M63 A): staff's even split records no guest claim of a
            // part; the phone's own captured payment says part 1 is its own, and only its own.
            assert.deepEqual(captured.paidByMe, [1]);
            assert.deepEqual((await phonePayments.read(guestAt(guestSession))).paidByMe, []);
            const part1 = captured.bill.split.parts[0];
            assert.deepEqual(
              [part1.payment.method, part1.payment.totalMinor],
              ["Online", partPaidMinor.toString()],
            );
            // The guests leave: staff close the rest (written off: parts 2 and 3).
            const served = await cookAndServeRound1();
            assert.ok(await departure(manager, served.currentOrderVersion));
            // The guest's own-payment read: the real port and public body, as the pilot API role.
            const { guestPort, ownBody, restoreFor, shape } = ownPaymentReads(() =>
              payments(provider),
            );
            const expected = {
              restClosedByStaff: true,
              tablePaidInFull: false,
              payments: [
                {
                  covers: "Part",
                  partNumber: 1,
                  partCount: 3,
                  dishes: [],
                  subtotalMinor: parts[0].subtotalMinor,
                  taxMinor: parts[0].taxMinor,
                  paidForMinor: parts[0].amountMinor,
                  tipMinor: partTipMinor.toString(),
                  totalMinor: partPaidMinor.toString(),
                  method: "Online",
                  refunds: [],
                  refundedMinor: "0",
                },
              ],
              totalMinor: partPaidMinor.toString(),
              refundedMinor: "0",
              netMinor: partPaidMinor.toString(),
            };
            // While the table is open: the payer reads its own payment, and only it.
            const openBody = await ownBody(tablePhone, tablePhone.csrfCredential, "Current");
            assert.deepEqual(shape(openBody), { ...expected, tableLabel: undefined });
            assert.doesNotMatch(
              JSON.stringify(openBody),
              /[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}|pi_|ch_|provider|actor/iu,
            );
            // Another phone at the table paid nothing: not found, never someone else's payment.
            await assert.rejects(ownBody(hostPhone, hostPhone.csrfCredential, "Current"), {
              code: "GUEST_SESSION_UNAVAILABLE",
            });
            // ── Batch 57 (Q36): a manager refunds part of the payer's own payment to its card
            // (DEC-TABLE-ONLINE-REFUND, the real command under the pilot role). The Provider first
            // answers "pending" (on its way), later "succeeded"; a second refund it refuses. The
            // payer's own receipt lists each refund as Payment recorded it and what it paid net;
            // the other phone still reads nothing.
            let refundAnswers = "pending";
            const refundProvider = {
              async refundPayment(request) {
                return refundAnswer(
                  request,
                  refundAnswers,
                  "re_TESTOWN" + sha256(request.idempotencyKey).slice(7, 31),
                );
              },
            };
            const refundOwnPart = (amountMinor) =>
              createMerchantDiningTableOnlineRefund({
                persistence: persistenceOf(manager),
                authentication: manager.authentication,
                provider: refundProvider,
                nextReference: fresh,
              })({
                ...as(manager),
                command: {
                  orderReference,
                  operationReference: fresh(),
                  amountMinor,
                  reasonCode: "FOOD_ISSUE",
                  partNumber: 1,
                },
              });
            const paidMinor = partPaidMinor;
            const withRefunds = (refunds, refundedMinor) => ({
              ...expected,
              tableLabel: undefined,
              payments: [{ ...expected.payments[0], refunds, refundedMinor }],
              refundedMinor,
              netMinor: (paidMinor - BigInt(refundedMinor)).toString(),
            });
            /** The refunds without their times (checked to be instants in order). */
            const refundShape = (body) => {
              const shaped = shape(body);
              return {
                ...shaped,
                payments: shaped.payments.map((payment) => ({
                  ...payment,
                  refunds: payment.refunds.map(({ requestedAt, answeredAt, ...rest }) => {
                    assert.ok(Number.isFinite(Date.parse(requestedAt)));
                    if (answeredAt !== null)
                      assert.ok(Date.parse(answeredAt) >= Date.parse(requestedAt));
                    return { ...rest, answered: answeredAt !== null };
                  }),
                })),
              };
            };
            // Batch 58 (v15 b57 live): what every guest phone's Table total reads of the table's
            // refunds (Payment's records, through its public settlement store, as the pilot API
            // role with the guest read's Store scope).
            const tableRefundedForGuests = async () =>
              (
                await transactions({ guc: true }).run((tx) =>
                  readCustomerTablePayments(
                    tx,
                    createPostgresDiningTableSettlementStore({
                      scope: ownerScope,
                      authorize: async () => true,
                    }),
                    orderReference,
                  ),
                )
              ).refundedMinor;
            assert.equal(await tableRefundedForGuests(), 0n);
            assert.equal((await refundOwnPart("300")).status, "Recorded");
            // On its way back to the card: already not what the table paid.
            assert.equal(await tableRefundedForGuests(), 300n);
            const pendingBody = await ownBody(tablePhone, tablePhone.csrfCredential, "Current");
            assert.deepEqual(
              refundShape(pendingBody),
              withRefunds([{ amountMinor: "300", status: "Pending", answered: false }], "300"),
            );
            // The Provider answers: it went back to the card.
            refundAnswers = "succeeded";
            assert.equal(
              await createDiningTableOnlineRefundSender({
                scope: ownerScope,
                provider: refundProvider,
                transactions: transactions(),
                authorize: async () => true,
                now: () => new Date(Date.now() + 120_000).toISOString(),
                nextReference: fresh,
              }).sendOpen({ limit: 5 }),
              1,
            );
            // A second refund the Provider refuses: on record, nothing moved, not taken off.
            refundAnswers = "failed";
            assert.equal((await refundOwnPart("200")).status, "Recorded");
            const refundedBody = await ownBody(tablePhone, tablePhone.csrfCredential, "Current");
            const refundedExpected = withRefunds(
              [
                { amountMinor: "300", status: "Refunded", answered: true },
                { amountMinor: "200", status: "Failed", answered: true },
              ],
              "300",
            );
            assert.deepEqual(refundShape(refundedBody), refundedExpected);
            // Confirmed, and a refused one that moved nothing: the table paid 300 less.
            assert.equal(await tableRefundedForGuests(), 300n);
            // Batch 59 (v15 b58 live, L58R A): part 1 only partly given back is still paid.
            const splitForGuests = async () =>
              (
                await transactions({ guc: true }).run((tx) =>
                  readCustomerTablePayments(
                    tx,
                    createPostgresDiningTableSettlementStore({
                      scope: ownerScope,
                      authorize: async () => true,
                    }),
                    orderReference,
                  ),
                )
              ).splitParts;
            assert.deepEqual(await splitForGuests(), { count: parts.length, paid: 1 });
            assert.doesNotMatch(
              JSON.stringify(refundedBody),
              /[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}|pi_|ch_|re_|provider|actor|FOOD_ISSUE/iu,
            );
            await assert.rejects(ownBody(hostPhone, hostPhone.csrfCredential, "Current"), {
              code: "GUEST_SESSION_UNAVAILABLE",
            });
            // ── The table closes. The restore tells the payer what it paid, with the ended
            // visit's value for its own receipt; the other phone is told how the bill ended only.
            assert.equal((await closing(manager, "Finalize")).phase, "Closed");
            const payer = await restoreFor(tablePhone);
            assert.equal(payer?.closedByStaff, "Some");
            assert.deepEqual(payer?.yourPayment, {
              amountMinor: paidMinor.toString(),
              method: "Online",
              refundedMinor: "300",
            });
            assert.equal(typeof payer?.csrfToken, "string");
            const other = await restoreFor(hostPhone);
            assert.equal(other?.closedByStaff, "Some");
            assert.equal("yourPayment" in (other ?? {}), false);
            assert.equal("csrfToken" in (other ?? {}), false);
            const endedBody = await ownBody(tablePhone, payer.csrfToken, "Unavailable");
            assert.deepEqual(refundShape(endedBody), refundedExpected);
            await assert.rejects(ownBody(hostPhone, hostPhone.csrfCredential, "Unavailable"), {
              code: "GUEST_SESSION_UNAVAILABLE",
            });
            // The table's own settled receipt stays refused: there is none for a closed bill.
            await assert.rejects(
              guestPort("Unavailable").settledReceipt({
                sessionCredential: tablePhone.sessionCredential,
                csrfCredential: payer.csrfToken,
              }),
              { code: "GUEST_SESSION_UNAVAILABLE" },
            );
            // ── Batch 59 (v15 b58 live, L58R B order 23): a manager then gives the rest of part
            // 1 back to the card, so all of it went back. Every guest phone's read counts part 1
            // as given back in full (never paid), and the restore of either phone says all that
            // was paid went back ("Refunded"), never that it stays paid: Payment's own refund
            // records, through its public settlement store, under the pilot API role.
            refundAnswers = "succeeded";
            // Batch 59 review: first the rest of the order money (the part's $ before the tip):
            // the $2.00 tip stays paid, so part 1 is still paid and either phone's restore says
            // what was paid stays paid ("Some"), never that all of it went back. Before: "Refunded".
            const orderMoneyMinor = BigInt(parts[0].amountMinor);
            // The Provider answers at once: it went back to the card.
            assert.equal(
              (await refundOwnPart((orderMoneyMinor - 300n).toString())).status,
              "Recorded",
            );
            assert.equal(await tableRefundedForGuests(), orderMoneyMinor);
            assert.deepEqual(await splitForGuests(), { count: parts.length, paid: 1 });
            assert.equal((await restoreFor(tablePhone))?.closedByStaff, "Some");
            assert.equal((await restoreFor(hostPhone))?.closedByStaff, "Some");
            // Then the tip too: all of it went back.
            assert.equal((await refundOwnPart(partTipMinor.toString())).status, "Recorded");
            assert.equal(await tableRefundedForGuests(), paidMinor);
            assert.deepEqual(await splitForGuests(), {
              count: parts.length,
              paid: 1,
              refunded: 1,
            });
            const payerAfter = await restoreFor(tablePhone);
            assert.equal(payerAfter?.closedByStaff, "Refunded");
            assert.deepEqual(payerAfter?.yourPayment, {
              amountMinor: paidMinor.toString(),
              method: "Online",
              refundedMinor: paidMinor.toString(),
            });
            const otherAfter = await restoreFor(hostPhone);
            assert.equal(otherAfter?.closedByStaff, "Refunded");
            assert.equal("yourPayment" in (otherAfter ?? {}), false);
            assert.doesNotMatch(JSON.stringify(otherAfter), /refundedMinor|amountMinor|csrfToken/u);
            return;
          }
          if (ending === "SplitWrittenOff") {
            // Part 1 in cash, no tip; a manager gives $5.00 of it back (from that part's cash).
            const cashPart = await settleWith(server, {
              partNumber: 1,
              tip: { kind: "None" },
              tenderedMinor: "100000",
            });
            const part1Total = BigInt(cashPart.bill.split.parts[0].payment.totalMinor);
            const refund = await createMerchantDiningTableCashRefund({
              persistence: persistenceOf(manager),
              authentication: manager.authentication,
              nextReference: fresh,
            })({
              ...as(manager),
              command: {
                orderReference,
                operationReference: fresh(),
                amountMinor: "500",
                reasonCode: "FOOD_ISSUE",
                partNumber: 1,
              },
            });
            assert.equal(refund.status, "Recorded");
            // Owner 2026-11-03: the bill says what went back, under the same restricted role the
            // guest's receipt and the Orders list read it with.
            const refundedBill = await createMerchantDiningTableBillRead({
              persistence: persistenceOf(manager),
              authentication: manager.authentication,
            })({ ...as(manager), query: { diningSessionReference: sessionReference } });
            assert.equal(refundedBill.refundedMinor, "500");
            // Batch 58: and every guest phone's Table total reads the same cash given back.
            assert.equal(
              (
                await transactions({ guc: true }).run((tx) =>
                  readCustomerTablePayments(
                    tx,
                    createPostgresDiningTableSettlementStore({
                      scope: ownerScope,
                      authorize: async () => true,
                    }),
                    orderReference,
                  ),
                )
              ).refundedMinor,
              500n,
            );
            // The guests leave: what is written off is exactly the parts not paid.
            const served = await cookAndServeRound1();
            const left = await departure(manager, served.currentOrderVersion);
            assert.ok(left);
            const [writeOff] = await rows(
              "SELECT written_off_minor::text AS amount FROM rms_payment.order_unpaid_write_off WHERE order_id=$1",
              [orderReference],
            );
            const unpaid = BigInt(parts[1].amountMinor) + BigInt(parts[2].amountMinor);
            assert.equal(writeOff.amount, unpaid.toString());
            await assert.rejects(
              settleWith(server, { partNumber: 2, tip: { kind: "None" }, tenderedMinor: "100000" }),
              { code: "TABLE_CHECKOUT_ALREADY_PAID" },
            );
            const day = await ledgerNow();
            assert.deepEqual(
              day.unpaidWriteOffs.map((entry) => [entry.orderReference, entry.amountMinor]),
              [[orderReference, unpaid]],
            );
            assert.deepEqual(
              [day.settlement.cashTaken.count, day.settlement.cashTaken.amountMinor],
              [1, part1Total],
            );
            assert.deepEqual(day.settlement.cashRefunded, { count: 1, amountMinor: 500n });
            await assertSalesCountEveryRoundOnce();
            return;
          }
          // Part 1 on the card machine with a 15 % tip on its own share before tax.
          const card = await settleWith(server, {
            partNumber: 1,
            method: "CardMachine",
            tenderedMinor: null,
            slipReference: "TEST 0001",
          });
          const part1 = card.bill.split.parts[0];
          const tip1 = (BigInt(part1.subtotalMinor) * 15n + 50n) / 100n;
          assert.deepEqual(part1.payment, {
            method: "CardMachine",
            tipMinor: tip1.toString(),
            roundingMinor: "0",
            totalMinor: (BigInt(part1.amountMinor) + tip1).toString(),
            tenderedMinor: null,
            changeMinor: null,
            recordedAt: part1.payment.recordedAt,
            recordedAfterOutage: false,
          });
          assert.equal(card.bill.split.paidParts, 1);
          // DEC-TABLE-ONLINE-REFUND: a manager records a refund made on the machine, of that part.
          const cardRefund = (actor, amountMinor, operationReference = fresh(), partNumber = 1) =>
            createMerchantDiningTableCardRefund({
              persistence: persistenceOf(actor),
              authentication: actor.authentication,
              nextReference: fresh,
            })({
              ...as(actor),
              command: {
                orderReference,
                operationReference,
                amountMinor,
                reasonCode: "FOOD_ISSUE",
                slipReference: "REFUND 771",
                partNumber,
              },
            });
          const part1Total = BigInt(part1.payment.totalMinor);
          await assert.rejects(cardRefund(server, "100"), {
            code: "TABLE_PAYMENT_PERMISSION_DENIED",
          });
          await assert.rejects(cardRefund(manager, (part1Total + 1n).toString()), {
            code: "TABLE_PAYMENT_TOO_MUCH",
          });
          await assert.rejects(cardRefund(manager, "100", fresh(), 2), {
            code: "TABLE_PAYMENT_NOT_PAID",
          });
          const cardOperation = fresh();
          const recordedCard = await cardRefund(manager, "700", cardOperation);
          assert.equal(recordedCard.status, "Recorded");
          const cardPart = recordedCard.parts.find((entry) => entry.partNumber === 1);
          assert.deepEqual(
            cardPart.cardRefunds.map((entry) => [entry.amountMinor, entry.reasonCode]),
            [["700", "FOOD_ISSUE"]],
          );
          assert.equal(cardPart.refundableMinor, (part1Total - 700n).toString());
          assert.doesNotMatch(JSON.stringify(cardPart), /REFUND 771/u);
          // A retry records nothing new; the same operation can't become a different refund.
          assert.equal((await cardRefund(manager, "700", cardOperation)).status, "AlreadyRecorded");
          await assert.rejects(cardRefund(manager, "701", cardOperation), {
            code: "TABLE_PAYMENT_IDEMPOTENCY_CONFLICT",
          });
          assert.deepEqual(
            await rows(
              "SELECT r.amount_minor::text AS amount,r.slip_reference AS slip,a.action_code FROM rms_payment.dining_table_card_refund r JOIN platform_audit.audit_record a ON a.audit_id=r.audit_id WHERE r.order_id=$1",
              [orderReference],
            ),
            [
              {
                amount: "700",
                slip: "REFUND 771",
                action_code: "PAYMENT_DINING_TABLE_CARD_REFUNDED",
              },
            ],
          );
          const cardDay = await ledgerNow();
          assert.deepEqual(cardDay.settlement.cardMachineRefunded, { count: 1, amountMinor: 700n });
          assert.deepEqual(
            cardDay.refunds.map((entry) => [entry.channel, entry.kind, entry.amountMinor]),
            [["CardMachine", "CardMachine", 700n]],
          );
          await assertSalesCountEveryRoundOnce();
          // Locked once a part is paid; a part is paid once.
          await assert.rejects(splitWith({ people: 2 }), { code: "TABLE_CHECKOUT_SPLIT_LOCKED" });
          // v15 2026-10-28: once a part is paid, checkout can't be cancelled (back to ordering).
          await assert.rejects(closing(server, "Cancel"), { code: "DINING_CHECKOUT_ALREADY_PAID" });
          await assert.rejects(
            settleWith(server, { partNumber: 1, method: "CardMachine", tenderedMinor: null }),
            { code: "TABLE_CHECKOUT_ALREADY_PAID" },
          );
          // Part 2 in cash, no tip, rounded to 5 cents on its own amount.
          for (const partNumber of [2]) {
            const cash = await settleWith(server, {
              partNumber,
              tip: { kind: "None" },
              tenderedMinor: "100000",
            });
            const part = cash.bill.split.parts[partNumber - 1];
            const amount = BigInt(part.amountMinor);
            const digit = amount % 10n;
            const rounding =
              digit === 0n || digit === 5n
                ? 0n
                : digit <= 2n
                  ? -digit
                  : digit <= 7n
                    ? 5n - digit
                    : 10n - digit;
            assert.deepEqual(
              [part.payment.method, part.payment.roundingMinor, part.payment.totalMinor],
              ["Cash", rounding.toString(), (amount + rounding).toString()],
            );
            assert.equal(part.payment.changeMinor, (100000n - amount - rounding).toString());
          }
          // Part 3 on a guest's phone (TEST Provider): while it is open staff can't take that part
          // and another guest can't start it; the capture pays exactly part 3.
          const intents = new Map();
          const answer = (request, intent) => ({
            kind: "Snapshot",
            context: request.context,
            providerIntentReference: intent.reference,
            providerTransactionReference: intent.status === "Captured" ? intent.transaction : null,
            paymentMethod: "OnlineCard",
            captureMode: "Automatic",
            status: intent.status,
            requestedAmount: intent.amount,
            authorizedAmount:
              intent.status === "Captured"
                ? intent.amount
                : { amountMinor: 0n, currencyCode: "CAD" },
            capturedAmount:
              intent.status === "Captured"
                ? intent.amount
                : { amountMinor: 0n, currencyCode: "CAD" },
            refundedAmount: { amountMinor: 0n, currencyCode: "CAD" },
            observedAt: new Date().toISOString(),
            evidenceDigest: sha256("intent:" + intent.reference + ":" + intent.status),
          });
          const phone = createDiningTableOnlinePayments({
            scope: ownerScope,
            providerAccountReference: provider,
            environment: "Test",
            provider: {
              async createIntent(request) {
                const intent = intents.get(request.idempotencyKey) ?? {
                  reference: "pi_TESTSPLIT" + String(intents.size + 1).padStart(4, "0"),
                  transaction: "ch_TESTSPLIT" + String(intents.size + 1).padStart(4, "0"),
                  status: "RequiresCustomerAction",
                  amount: request.amount,
                };
                intents.set(request.idempotencyKey, intent);
                intents.set(intent.reference, intent);
                return answer(request, intent);
              },
              async retrieveIntent(request) {
                return answer(request, intents.get(String(request.providerIntentReference)));
              },
              async cancelIntent(request) {
                const intent = intents.get(String(request.providerIntentReference));
                if (intent.status === "RequiresCustomerAction") intent.status = "Cancelled";
                return answer(request, intent);
              },
            },
            transactions: transactions(),
            now,
            nextReference: fresh,
          });
          const guestAt = (guestSessionReference) => ({
            diningSessionReference: sessionReference,
            guestSessionReference,
            allowed: async () => true,
          });
          const paying = await phone.start(guestAt(guestSession), {
            operationReference: fresh(),
            tip: { kind: "None" },
            partNumber: 3,
          });
          const part3 = paying.bill.split.parts[2];
          assert.deepEqual(
            [paying.attempt.partNumber, paying.attempt.totalMinor, part3.guestPaying],
            [3, part3.amountMinor, true],
          );
          await assert.rejects(
            settleWith(server, { partNumber: 3, tip: { kind: "None" }, tenderedMinor: "100000" }),
            { code: "TABLE_CHECKOUT_GUEST_PAYING" },
          );
          await assert.rejects(
            phone.start(guestAt(tableGuest), {
              operationReference: fresh(),
              tip: { kind: "None" },
              partNumber: 3,
            }),
            { code: "TABLE_ONLINE_PAYMENT_ANOTHER_GUEST_PAYING" },
          );
          for (const intent of intents.values()) intent.status = "Captured";
          const captured = await phone.refresh(guestAt(guestSession));
          assert.deepEqual(
            [
              captured.bill.split.parts[2].payment.method,
              captured.bill.split.parts[2].payment.totalMinor,
            ],
            ["Online", part3.amountMinor],
          );
          const done = await bill();
          assert.deepEqual([done.split.paidParts, done.split.remainingMinor], [3, "0"]);
          // The day's ledger: three payments, one per part, each in its own channel; their round
          // allocations add up to the bill.
          const day = await ledgerNow();
          assert.deepEqual(
            [
              day.settlement.cardMachineTaken.count,
              day.settlement.cashTaken.count,
              day.settlement.onlineCaptured.count,
            ],
            [1, 1, 1],
          );
          assert.equal(
            day.payments
              .filter((payment) => payment.orderReference === orderReference)
              .reduce((sum, payment) => sum + payment.orderAllocationMinor, 0n),
            billMinor,
          );
          assert.equal(done.owed.totalMinor, "0");
          assert.ok(done.rounds.every((round) => round.paid || round.totalMinor === "0"));
          assert.ok(done.consistent);
          // In the database: three payments under one plan; each round's lines add up to it.
          const lines = await rows(
            `SELECT r.order_batch_id::text AS batch,sum(r.round_minor)::text AS paid,count(DISTINCT s.part_number) AS parts
 FROM rms_payment.dining_table_settlement_round r JOIN rms_payment.dining_table_settlement s ON s.settlement_id=r.settlement_id
 WHERE s.order_id=$1 GROUP BY r.order_batch_id ORDER BY 1`,
            [orderReference],
          );
          assert.deepEqual(
            lines.map((line) => line.paid).sort(),
            [round1Minor, round2Minor]
              .filter((minor) => minor > 0n)
              .map(String)
              .sort(),
          );
          assert.equal(
            (
              await rows(
                "SELECT count(*)::int AS n FROM rms_payment.dining_table_settlement WHERE order_id=$1 AND split_plan_id IS NOT NULL",
                [orderReference],
              )
            )[0].n,
            3,
          );
          // Coordinator 2026-10-30: the split table, every part paid, closes; a phone of the table
          // reloads and reads the whole bill and how each part was paid.
          await cookAndServeRound1();
          const progress = await createMerchantDiningOrderProgress({
            persistence: persistenceOf(server),
            locale: "en-CA",
            authentication: server.authentication,
          })({ ...as(server), query: { orderReference } });
          const closedOrder = await createMerchantDiningOrderCloseCommand({
            persistence: persistenceOf(server),
            authentication: server.authentication,
            resolveConfiguration: createDiningOrderCloseConfiguration({
              ...ownerScope,
              providerAccountReference: provider,
              environment: "Test",
            }),
            newReference: fresh,
            audit: { retentionPolicyCode: "ORDER_AUDIT", retentionPolicyVersion: 1 },
          })({
            ...as(server),
            command: {
              orderReference,
              operationReference: fresh(),
              expectedOrderVersion: progress.currentOrderVersion,
              expectedClosureVersion: progress.closureVersion,
              reasonCode: "ORDER_COMPLETED",
            },
          });
          assert.equal(closedOrder.status, "Committed");
          assert.equal((await closing(server, "Finalize")).phase, "Closed");
          const receipt = await settledReceiptFor({
            scope,
            ownerScope,
            transactions: transactions(),
            phone: tablePhone,
            provider,
          });
          assert.equal(receipt.split, true);
          // Batch 61 (v15 b60 live, CRT60 B): this phone paid none of the 3 parts (the card
          // machine, cash, and another guest's phone did), so no part is itemised to it, only how
          // many payments paid the bill; the table's totals below stay whole.
          assert.deepEqual(receipt.payments, []);
          assert.equal(receipt.paymentCount, 3);
          const paidParts = done.split.parts;
          assert.deepEqual(
            paidParts.map((part) => part.payment.method),
            ["CardMachine", "Cash", "Online"],
          );
          assert.equal(
            receipt.paidMinor,
            paidParts.reduce((sum, part) => sum + BigInt(part.payment.totalMinor), 0n).toString(),
          );
          assert.equal(
            receipt.tipMinor,
            paidParts.reduce((sum, part) => sum + BigInt(part.payment.tipMinor), 0n).toString(),
          );
          assert.equal(
            BigInt(receipt.ordersTotalMinor),
            BigInt(receipt.subtotalMinor) + BigInt(receipt.taxMinor),
          );
          await assertSalesCountEveryRoundOnce();
          return;
        }
        if (ending === "TipsOff") await tipsOffRefusals();
        // WP-2423 (v15 fabf0261, Hotpot PC 9): a table pays after it orders. R1 was sent from a
        // guest's phone (R2 came off the bill, so this payment does not cover it). A paper paid-at
        // more than 30 minutes before R1 was sent is a mistyped time: refused, and nothing is
        // written. A card machine's clock a few minutes off is an honest slip: within the 30
        // minutes it is recorded (below, for the store with tips off, as paid on paper).
        const [{ at: r1SentAt }] = await rows(
          "SELECT confirmed_at AS at FROM rms_ordering.order_pay_later_confirmation WHERE order_batch_id=$1",
          [R1.batch.orderBatchReference],
        );
        const liveRounds = (await bill()).rounds.map((round) => [
          round.orderedBy,
          round.liveOrderedAt,
        ]);
        assert.deepEqual(liveRounds[0], [1, r1SentAt.toISOString()]);
        const writtenNow = async () =>
          (
            await rows(
              "SELECT (SELECT count(*)::int FROM rms_payment.dining_table_settlement) AS settlements,(SELECT count(*)::int FROM rms_ordering.order_tax_rounding_adjustment) AS rounding,(SELECT count(*)::int FROM platform_audit.audit_record) AS audit",
            )
          )[0];
        const unpaid = await writtenNow();
        await assert.rejects(
          settleWith(server, {
            recordedAfterOutage: true,
            takenAt: new Date(r1SentAt.getTime() - minutes(31)).toISOString(),
            ...(ending === "TipsOff" ? { tip: { kind: "None" } } : {}),
          }),
          { code: "TABLE_CHECKOUT_TAKEN_BEFORE_ORDERED" },
        );
        assert.deepEqual(await writtenNow(), unpaid);
        const paperPaidAt =
          ending === "TipsOff" ? new Date(r1SentAt.getTime() - minutes(10)).toISOString() : null;
        const operation = fresh();
        const paid = await settleWith(server, {
          operationReference: operation,
          ...(paperPaidAt === null ? {} : { recordedAfterOutage: true, takenAt: paperPaidAt }),
        });
        assert.equal(paid.status, "Recorded");
        // Paid in full while round 1's dishes are still to come: serve them, then close.
        const afterPaying = await closePlan();
        assert.deepEqual(
          afterPaying.rounds.map((round) => [
            round.sequence,
            round.state,
            round.openItemCount,
            round.refund,
          ]),
          [[1, "PaidWithTable", items1.reduce((sum, item) => sum + item.quantity, 0), null]],
        );
        assert.deepEqual(paid.bill.settlement, {
          method: "Cash",
          roundsMinor: (round1Minor + round2Minor).toString(),
          tipMinor: tipMinor.toString(),
          roundingMinor: rounding.toString(),
          totalMinor: (due + rounding).toString(),
          tenderedMinor: "100000",
          changeMinor: (100000n - due - rounding).toString(),
          recordedAt: paid.bill.settlement.recordedAt,
          recordedAfterOutage: paperPaidAt !== null,
        });
        if (paperPaidAt !== null)
          assert.deepEqual(
            await rows(
              "SELECT recording_reason,taken_at FROM rms_payment.dining_table_settlement WHERE order_id=$1",
              [orderReference],
            ),
            [{ recording_reason: "RecordedAfterOutage", taken_at: new Date(paperPaidAt) }],
          );
        assert.deepEqual(
          paid.bill.rounds.map((round) => round.paid),
          // The round taken off the bill is never a payment line.
          [true, false],
        );
        assert.equal(paid.bill.owed.totalMinor, "0");
        // v15 b19: paid, the detail still says what round 2 took off the bill, to the cent.
        assert.equal(
          (await orderDetail()).items[0].tableBill.removedMinor,
          (billBeforeRemovalMinor - round1Minor - rounding1).toString(),
        );
        // A paid table can't go back to ordering: it pays once and its payment never changes.
        await assert.rejects(closing(server, "Cancel"), { code: "DINING_CHECKOUT_ALREADY_PAID" });
        // Once the table paid, no dish comes off its bill (it is refunded from the payment instead).
        await assert.rejects(
          removal(server, {
            orderBatchReference: R1.batch.orderBatchReference,
            orderItemReferences: [String(items1[0].orderItemReference)],
            expectedOrderVersion: await versionNow(),
            operationReference: fresh(),
          }),
          { code: "UNPAID_ITEM_REMOVAL_ALREADY_PAID" },
        );
        // One payment, one line per owed round; the tip and the rounding on the last one.
        assert.deepEqual(
          await rows(
            "SELECT r.line_number,r.order_batch_id::text AS batch,r.round_minor::text AS round,r.tip_minor::text AS tip,r.rounding_minor::text AS rounding FROM rms_payment.dining_table_settlement_round r JOIN rms_payment.dining_table_settlement s ON s.settlement_id=r.settlement_id WHERE s.order_id=$1 ORDER BY r.line_number",
            [orderReference],
          ),
          [
            {
              line_number: 1,
              batch: R1.batch.orderBatchReference,
              round: round1Minor.toString(),
              tip: tipMinor.toString(),
              rounding: rounding.toString(),
            },
          ],
        );
        assert.deepEqual(
          await rows(
            "SELECT action_code,actor_reference::text AS actor,retention_policy_code FROM platform_audit.audit_record WHERE action_code='PAYMENT_DINING_TABLE_SETTLED' AND target_id=$1",
            [orderReference],
          ),
          [
            {
              action_code: "PAYMENT_DINING_TABLE_SETTLED",
              actor: id(0x700),
              retention_policy_code: "FINANCIAL_COMPLIANCE",
            },
          ],
        );
        // The same command again returns that payment; another payment of the table is refused.
        assert.equal(
          (
            await settleWith(server, {
              operationReference: operation,
              ...(paperPaidAt === null ? {} : { recordedAfterOutage: true, takenAt: paperPaidAt }),
            })
          ).status,
          "AlreadyRecorded",
        );
        await assert.rejects(settleWith(server, { method: "CardMachine", tenderedMinor: null }), {
          code: "TABLE_CHECKOUT_ALREADY_PAID",
        });
        assert.equal(
          (
            await rows(
              "SELECT count(*)::int AS n FROM rms_payment.dining_table_settlement WHERE order_id=$1",
              [orderReference],
            )
          )[0].n,
          1,
        );
        // Payment now counts both rounds and the tip as paid: the Order is Settled (rounding apart).
        const settledNow = await transactions().run(async (tx) => {
          const at = now();
          const financial = await createPostgresOrderFinancialPosition({
            scope: ownerScope,
            providerAccountReference: provider,
            environment: "Test",
            authorize: async () => true,
          })(tx, { orderReference, observedAt: at });
          const priced = await createPostgresOrderPricedAmountSource({
            ...scope,
            authorize: async () => true,
          })(tx, { orderReference, observedAt: at });
          return assessOrderSettlement({
            currencyCode: "CAD",
            pricedOrderTotalMinor: priced.pricedTotalMinor,
            capturedMinor: financial.settlement.capturedMinor,
            capturedOrderAllocationMinor: financial.settlement.capturedOrderAllocationMinor,
            capturedTipMinor: financial.settlement.capturedTipMinor,
            confirmedRefundMinor: financial.settlement.confirmedRefundMinor,
            refundAllocation: financial.settlement.refundAllocation,
            pendingRefundMinor: financial.settlement.pendingRefundMinor,
            unresolvedAttemptCount: financial.unresolvedAttemptCount,
            pendingAmendmentCount: priced.pendingAmendmentCount,
          });
        });
        assert.equal(settledNow.classification, "Settled");
        // A round paid with the table can never be paid again on the card machine (trigger).
        await assert.rejects(
          admin.query(
            "INSERT INTO rms_payment.dining_table_settlement_round (settlement_id,brand_id,store_id,order_id,order_batch_id,submission_id,line_number,round_minor,tip_minor,rounding_minor) SELECT settlement_id,brand_id,store_id,order_id,$2,$3,3,1,0,0 FROM rms_payment.dining_table_settlement WHERE order_id=$1",
            [orderReference, R1.batch.orderBatchReference, R1.batch.submissionReference],
          ),
          /duplicate key|paid/u,
        );
        // ── S3: cash given back from the table's cash payment (a manager's decision).
        const cashRefund = (who, amountMinor, operationReference = fresh()) =>
          createMerchantDiningTableCashRefund({
            persistence: persistenceOf(who),
            authentication: who.authentication,
            nextReference: fresh,
          })({
            ...as(who),
            command: { orderReference, operationReference, amountMinor, reasonCode: "FOOD_ISSUE" },
          });
        await assert.rejects(cashRefund(server, "500"), {
          code: "TABLE_PAYMENT_PERMISSION_DENIED",
        });
        const refundOperation = fresh();
        const refunded = await cashRefund(manager, "500", refundOperation);
        assert.equal(refunded.status, "Recorded");
        assert.equal(refunded.payment.refundableMinor, (due + rounding - 500n).toString());
        assert.equal((await cashRefund(manager, "500", refundOperation)).status, "AlreadyRecorded");
        await assert.rejects(cashRefund(manager, String(due + rounding)), {
          code: "TABLE_PAYMENT_TOO_MUCH",
        });
        // v15 M131: cash goes back in whole nickels; an odd cent amount is refused by the command
        // and, written straight to the table, by the database (2000_433).
        await assert.rejects(cashRefund(manager, "501"), { code: "TABLE_PAYMENT_INPUT_INVALID" });
        assert.deepEqual(
          (
            await admin.query(
              "SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conname='dining_table_cash_refund_nickel'",
            )
          ).rows.map((row) => row.def),
          ["CHECK (((amount_minor % (5)::bigint) = 0)) NOT VALID"],
        );
        assert.deepEqual(
          (
            await createMerchantDiningTablePaymentRead({
              persistence: persistenceOf(server),
              authentication: server.authentication,
            })({ ...as(server), query: { orderReference } })
          ).payment.cashRefunds.map((refund) => [refund.amountMinor, refund.reasonCode]),
          [["500", "FOOD_ISSUE"]],
        );
        assert.deepEqual(
          await rows(
            "SELECT action_code,actor_reference::text AS actor FROM platform_audit.audit_record WHERE action_code='PAYMENT_DINING_TABLE_CASH_REFUNDED' AND target_id=$1",
            [orderReference],
          ),
          [{ action_code: "PAYMENT_DINING_TABLE_CASH_REFUNDED", actor: id(0x701) }],
        );
        await assert.rejects(
          admin.query("UPDATE rms_payment.dining_table_cash_refund SET amount_minor=1"),
          /append-only/u,
        );
        // The day's reports count the table's cash payment once, its rounds, tip, rounding and the
        // cash given back — never hidden from them (AGENTS.md: no sales suppression).
        const ledger = await transactions().run((tx) =>
          createPostgresStoreSalesPaymentLedger({
            scope: { ...ownerScope, providerAccountReference: provider, environment: "Test" },
            authorize: async () => true,
          })(tx, {
            startsAt: time(-minutes(120)),
            endsAt: new Date(Date.now() + 1000).toISOString(),
            observedAt: new Date(Date.now() + 1000).toISOString(),
          }),
        );
        const cashLines = ledger.payments.filter((payment) => payment.channel === "Cash");
        assert.deepEqual(
          cashLines.map((line) => [
            line.orderBatchReference,
            line.orderAllocationMinor,
            line.tipMinor,
            line.roundingMinor,
            line.paymentCount,
          ]),
          [[R1.batch.orderBatchReference, round1Minor, tipMinor, rounding, 1]],
        );
        assert.deepEqual(ledger.settlement.cashTaken, {
          count: 1,
          amountMinor: due + rounding,
          tipMinor,
          roundingMinor: rounding,
        });
        assert.deepEqual(ledger.settlement.cashRefunded, { count: 1, amountMinor: 500n });
        assert.deepEqual(
          ledger.refunds.filter((refund) => refund.channel === "Cash").map((r) => r.amountMinor),
          [500n],
        );

        // A paid table can never be written off as well (2000_101; the amount check is Payment's
        // own, covered by the write-off ending), and the payment is append-only.
        await assert.rejects(
          admin.query(
            "INSERT INTO rms_payment.order_unpaid_write_off (write_off_id,tenant_id,brand_id,store_id,operation_id,dining_session_id,order_id,order_version,order_checkpoint,reason_code,currency_code,priced_order_total_minor,captured_order_allocation_minor,written_off_minor,requested_by_actor_id,approved_by_actor_id,order_evidence_digest,payment_evidence_digest,decided_at,audit_id) VALUES ($1,$2,$3,$4,$5,$6,$7,2,$8,'GUEST_LEFT_UNPAID','CAD',1000,0,999,$9,$9,$10,$10,now(),$11)",
            [
              fresh(),
              tenant,
              scope.brandReference,
              scope.storeReference,
              fresh(),
              sessionReference,
              orderReference,
              fresh(),
              id(0x701),
              "sha256:" + "b".repeat(64),
              fresh(),
            ],
          ),
          /the table already paid/u,
        );
        await assert.rejects(
          admin.query("UPDATE rms_payment.dining_table_settlement SET tip_minor=0"),
          /append-only/u,
        );
        await assert.rejects(
          admin.query("DELETE FROM rms_payment.dining_table_settlement_round"),
          /append-only/u,
        );

        // ── A pay-later round is never closed as "not paid in time" (nor any accepted round).
        await assert.rejects(
          admin.query(
            "INSERT INTO rms_ordering.order_batch_checkout_cancellation (cancellation_id,operation_id,tenant_id,brand_id,store_id,order_id,order_batch_id,submission_id,payment_operation_id,expiry_record_id,expiry_evidence_digest,expected_order_version,cancelled_order_version,expected_source_checkpoint,workflow_version_id,transition_id,order_item_ids,cancelled_at,phase,reason_code) SELECT $1,$2,$3,b.brand_id,b.store_id,b.order_id,b.order_batch_id,b.submission_id,$4,NULL,NULL,3,4,b.submission_id,$5,$6,ARRAY(SELECT i.order_item_id FROM rms_ordering.order_item i WHERE i.order_batch_id=b.order_batch_id),$7,'Cancelled','STAFF_CANCELLED_UNPAID' FROM rms_ordering.order_batch b WHERE b.order_batch_id=$8",
            [
              fresh(),
              fresh(),
              tenant,
              id(0x2010),
              inventoryWorkflow.payment.workflowVersionReference,
              id(0x9999),
              now(),
              R2.batch.orderBatchReference,
            ],
          ),
          /pay-later round cannot expire unpaid/u,
        );

        await assertSalesCountEveryRoundOnce();
        if (ending === "Paid" || ending === "TipsOff") {
          // Batch 44 (v15 b43 live 2026-11-21 22:02:33 and 22:14:48 UTC, 5 × 40P01): staff press
          // Close on the cash-paid table while a guest phone still taps pay. The guest's Start took
          // the bill's fence (OrderingOrderDisposition, the bill's lock order) and then the Order
          // header row; the close locked the Order header rows first (the session's Order
          // inventory) and then asked for the same fence: one side died, staff or the guest saw 503.
          // The close now takes the bill's fences before any Order row. A barrier holds the fence
          // until the guest's Start and the close both queue on it: at the first table the guest
          // first (told the table is paid), at the tips-off table the close first (the guest, whose
          // table has ended by the time the fence is theirs, is told so: never "try again").
          const guestFirst = ending === "Paid";
          await cookAndServeRound1();
          const progress = await createMerchantDiningOrderProgress({
            persistence: persistenceOf(server),
            locale: "en-CA",
            authentication: server.authentication,
          })({ ...as(server), query: { orderReference } });
          const closedOrder = await createMerchantDiningOrderCloseCommand({
            persistence: persistenceOf(server),
            authentication: server.authentication,
            resolveConfiguration: createDiningOrderCloseConfiguration({
              ...ownerScope,
              providerAccountReference: provider,
              environment: "Test",
            }),
            newReference: fresh,
            audit: { retentionPolicyCode: "ORDER_AUDIT", retentionPolicyVersion: 1 },
          })({
            ...as(server),
            command: {
              orderReference,
              operationReference: fresh(),
              expectedOrderVersion: progress.currentOrderVersion,
              expectedClosureVersion: progress.closureVersion,
              reasonCode: "ORDER_COMPLETED",
            },
          });
          assert.equal(closedOrder.status, "Committed");
          // The guest's Start runs its transactions one after another (the Provider check of an
          // open payment, then the payment plan under the bill's fence). TEST-ONLY gate: the
          // barrier pauses the Start just before its plan's transaction, holding nothing.
          let guestRuns = 0;
          let pause = null;
          const guestTransactions = {
            run: async (work) => {
              guestRuns += 1;
              if (pause !== null && guestRuns === pause.at) {
                pause.reached();
                await pause.gate;
              }
              return transactions().run(work);
            },
          };
          // The guest's phone of this table, as the pilot composes the guest route (its cookie
          // and CSRF value, the binding to the table it joined at). No card form is ever opened.
          let intentsCreated = 0;
          const guestPort = createCustomerDiningTablePayment({
            access: {
              scope,
              transactions: transactions(),
              credentials: tablePhone.identity.session.credentials,
              now: () => new Date().toISOString(),
              binding: (transaction) => ({
                validate: async (session, observedAt) =>
                  (await createDiningGuestBindingQuery({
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
                  }))
                    ? "Current"
                    : "Unavailable",
              }),
            },
            payments: createDiningTableOnlinePayments({
              scope: ownerScope,
              providerAccountReference: provider,
              environment: "Test",
              provider: {
                async createIntent() {
                  intentsCreated += 1;
                  throw new Error("a paid table never opens a card payment");
                },
                async retrieveIntent() {
                  throw new Error("no card payment to look up");
                },
                async cancelIntent() {
                  throw new Error("no card payment to cancel");
                },
              },
              transactions: guestTransactions,
              now,
              nextReference: fresh,
            }),
            providerEnvironment: "Test",
          });
          const guestCredentials = {
            sessionCredential: tablePhone.sessionCredential,
            csrfCredential: tablePhone.csrfCredential,
          };
          const startNow = () =>
            guestPort.start(guestCredentials, {
              operationReference: fresh(),
              tip: { kind: "None" },
            });
          // What the guest route answers for a failure (status and public code).
          const answerOf = (error) => {
            const answer = { status: 0, code: null };
            new CustomerDiningTablePaymentHandler({
              allowedOrigin: "https://synthetic-journey.invalid",
              port: guestPort,
            }).failure(
              {
                setHeader: () => undefined,
                status(status) {
                  answer.status = status;
                  return {
                    json(body) {
                      answer.code = body.error.code;
                    },
                  };
                },
              },
              error,
            );
            return answer;
          };
          // Before the race: the phone is told the table is paid (409 table_already_paid).
          assert.deepEqual(answerOf(await startNow().catch((error) => error)), {
            status: 409,
            code: "table_already_paid",
          });
          const fenceKey =
            "OrderingOrderDisposition:" +
            scope.brandReference +
            ":" +
            scope.storeReference +
            ":" +
            orderReference;
          const waiting = async () =>
            (
              await admin.query(
                "SELECT count(*)::int n FROM pg_locks WHERE locktype='advisory' AND NOT granted AND ((classid::bigint<<32)|objid::bigint)=hashtextextended($1,0)",
                [fenceKey],
              )
            ).rows[0].n;
          const until = async (count) => {
            for (let tries = 0; tries < 200; tries += 1) {
              if ((await waiting()) === count) return;
              await new Promise((resolve) => setTimeout(resolve, 25));
            }
            assert.fail("the guest's Start and the close never queued on the bill's fence");
          };
          const deadlocks = async () => {
            await admin.query("SELECT pg_stat_clear_snapshot()");
            return (
              await admin.query(
                "SELECT deadlocks::int n FROM pg_stat_database WHERE datname=current_database()",
              )
            ).rows[0].n;
          };
          const deadlocksBefore = await deadlocks();
          const holder = new Client(context.clientConfig);
          await holder.connect();
          let started, closed;
          try {
            let reached, open;
            const atPlan = new Promise((resolve) => (reached = resolve));
            pause = {
              at: guestRuns + 2,
              reached,
              gate: new Promise((resolve) => (open = resolve)),
            };
            const guestTap = startNow().then(
              (view) => view,
              (error) => error,
            );
            await atPlan;
            await holder.query("BEGIN");
            await holder.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [fenceKey]);
            const staffCloses = () =>
              closing(server, "Finalize").then(
                (result) => result,
                (error) => error,
              );
            let staffClose;
            if (guestFirst) {
              open();
              await until(1);
              staffClose = staffCloses();
            } else {
              staffClose = staffCloses();
              await until(1);
              open();
            }
            await until(2);
            await holder.query("COMMIT");
            [started, closed] = await Promise.all([guestTap, staffClose]);
          } finally {
            pause = null;
            await holder.end();
          }
          // Staff close the table, once; never "try again".
          assert.ok(
            !(closed instanceof Error),
            String(closed?.cause?.code ?? closed?.code ?? closed),
          );
          assert.equal(closed.phase, "Closed");
          assert.ok(started instanceof Error, "a paid table never starts a phone payment");
          // First to the fence, the guest is told the table is paid (409); after the close, that
          // the table is not theirs any more (404: the page shows the receipt).
          assert.deepEqual(
            answerOf(started),
            guestFirst
              ? { status: 409, code: "table_already_paid" }
              : { status: 404, code: "table_not_found" },
            String(started?.code ?? started),
          );
          // A later tap of the closed table is refused the same way.
          assert.deepEqual(answerOf(await startNow().catch((error) => error)), {
            status: 404,
            code: "table_not_found",
          });
          assert.equal(intentsCreated, 0);
          assert.deepEqual(
            await rows(
              "SELECT (SELECT count(*)::int FROM rms_payment.dining_table_settlement WHERE order_id=$1) AS settlements,(SELECT count(*)::int FROM rms_payment.dining_table_online_payment WHERE order_id=$1) AS online,(SELECT count(*)::int FROM rms_dining.dining_closing_operation WHERE session_id=$2 AND action='Finalize') AS closes",
              [orderReference, sessionReference],
            ),
            [{ settlements: 1, online: 0, closes: 1 }],
          );
          // Each backend reports its counts when its transaction ends, at most a second later.
          await new Promise((resolve) => setTimeout(resolve, 1500));
          assert.equal(await deadlocks(), deadlocksBefore);
        }
        if (ending === "Moved") {
          // v15 2026-10-30: the moved table, paid, closes as the Tables page does it — the Order,
          // then the table (its session at the table it moved to).
          await cookAndServeRound1();
          const progress = await createMerchantDiningOrderProgress({
            persistence: persistenceOf(server),
            locale: "en-CA",
            authentication: server.authentication,
          })({ ...as(server), query: { orderReference } });
          const closed = await createMerchantDiningOrderCloseCommand({
            persistence: persistenceOf(server),
            authentication: server.authentication,
            resolveConfiguration: createDiningOrderCloseConfiguration({
              ...ownerScope,
              providerAccountReference: provider,
              environment: "Test",
            }),
            newReference: fresh,
            audit: { retentionPolicyCode: "ORDER_AUDIT", retentionPolicyVersion: 1 },
          })({
            ...as(server),
            command: {
              orderReference,
              operationReference: fresh(),
              expectedOrderVersion: progress.currentOrderVersion,
              expectedClosureVersion: progress.closureVersion,
              reasonCode: "ORDER_COMPLETED",
            },
          });
          assert.equal(closed.status, "Committed");
          const receiptOf = () =>
            settledReceiptFor({
              scope,
              ownerScope,
              transactions: transactions(),
              phone: tablePhone,
              provider,
            });
          // Not before the table closes: the guest is still at an open table.
          assert.equal(await receiptOf(), null);
          assert.equal((await closing(server, "Finalize")).phase, "Closed");
          // Coordinator 2026-10-30: a phone of the table, reloading after it was paid in cash and
          // closed, reads the table's receipt (whoever placed the rounds): every round, before tax,
          // tax, the cash rounding, the total and that it was cash.
          const receipt = await receiptOf();
          const settlement = paid.bill.settlement;
          assert.equal(receipt.settledTableLabel, receipt.tableLabel);
          assert.deepEqual(receipt.payments, [
            {
              partNumber: null,
              method: "Cash",
              tipMinor: settlement.tipMinor,
              roundingMinor: settlement.roundingMinor,
              totalMinor: settlement.totalMinor,
              paidAt: settlement.recordedAt,
            },
          ]);
          assert.equal(receipt.split, false);
          assert.equal(receipt.paidMinor, settlement.totalMinor);
          assert.equal(receipt.roundingMinor, settlement.roundingMinor);
          assert.equal(receipt.tipMinor, settlement.tipMinor);
          assert.equal(
            BigInt(receipt.ordersTotalMinor),
            BigInt(receipt.subtotalMinor) + BigInt(receipt.taxMinor),
          );
          assert.equal(receipt.ordersTotalMinor, settlement.roundsMinor);
          assert.ok(receipt.rounds.length >= 1);
          assert.ok(receipt.rounds.every((round) => round.items.length > 0));
        }
        // ── Append-only, and another Store of the Brand sees none of it.
        await assert.rejects(
          admin.query("UPDATE rms_ordering.order_pay_later_confirmation SET confirmed_at=now()"),
          /append-only/u,
        );
        await assert.rejects(
          admin.query("DELETE FROM rms_ordering.order_pay_later_confirmation"),
          /append-only/u,
        );
        const list = (storeReference) =>
          transactions().run((tx) =>
            createPostgresOrderPayLaterConfirmationStore({
              brandReference: scope.brandReference,
              storeReference,
              quoteVersion: 1,
              sha256,
              authorize: async () => true,
            }).listByOrders({ transaction: tx, orderReferences: [orderReference] }),
          );
        assert.deepEqual(
          (await list(scope.storeReference)).map((entry) => String(entry.orderBatchReference)),
          [R1.batch.orderBatchReference, R2.batch.orderBatchReference],
        );
        assert.deepEqual(await list(id(0x7ff)), []);
      } finally {
        await admin.end();
      }
    },
  );
}
