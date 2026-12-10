import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { createHash, randomBytes } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import pg from "pg";
import { it } from "vitest";
import { appendAuditRecordInTransaction } from "../../bop/audit/src/index.ts";
import { checkStaffPin, findStoreSignInDevice } from "../../bop/identity/src/index.ts";
import { isActiveStoreMember } from "../../bop/membership/src/index.ts";
import { createDiningTable, createQrTableContextService } from "../../rms/dining/src/index.ts";
import { loadOrderPickupContact } from "../../rms/ordering/src/index.ts";
import { createConfiguredDiningQrContext } from "../../../apps/api/src/configured-dining-qr-context.ts";
import { createConfiguredPickupQrContext } from "../../../apps/api/src/configured-pickup-qr-context.ts";
import { decryptFile } from "../../../tooling/environment/pilot-ops-backup.mjs";
import { parseTarHeader } from "../../../tooling/environment/pilot-runtime-archive.mjs";
import {
  MERCHANT_DATA_OPERATOR_ACTOR,
  MerchantDataError,
  exportMerchantData,
  merchantExportRoleName,
  merchantRetireGrants,
  merchantRetireRoleName,
  readMerchantTables,
  retireMerchantData,
} from "../../../tooling/environment/pilot-merchant-data.mjs";
import { withIsolatedDatabase } from "../test-support/isolated-database.mjs";
import { createPilotApiRole } from "../test-support/sole-operator-brand-gate.mjs";

const { Client } = pg;
const id = (n) => "0193d0a0-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const DAY = 86_400_000;
const ms = (value) => new Date(Math.floor(value)).toISOString();
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** One synthetic merchant: Brand, Stores and every kind of fact export and retirement touch. */
function merchantOf(base, code, storeCount) {
  const n = (k) => id(base + k);
  return {
    tenantReference: n(1),
    brandReference: n(2),
    code,
    stores: Array.from({ length: storeCount }, (_, i) => ({ ref: n(3 + i), code: `S${i + 1}` })),
    staff: n(10),
    manager: n(11),
    membership: n(12),
    member: n(13),
    order: n(14),
    phone: `+1416555${String(base).slice(-4).padStart(4, "0")}`,
    n,
  };
}
const A = merchantOf(0x1000, "SYNTHETIC_LEAVE_A", 2);
const B = merchantOf(0x2000, "SYNTHETIC_STAY_B", 1);

/** A sign-in a staff member holds on their own device (a browser session, not a tablet's). */
async function personalSession(admin, { session, actor, now }) {
  const signedIn = ms(now - 2 * 3_600_000);
  await admin.query(
    "INSERT INTO bop_identity.authentication_session (session_id,actor_id,session_selector_hash,csrf_selector_hash,policy_code,status,encrypted_secret,cipher_algorithm,key_reference,encryption_context,authenticated_at,created_at,last_seen_at,idle_expires_at,absolute_expires_at,version) VALUES ($1,$2,$3,$4,'WorkforceStandard','Active',$5,'SYNTHETIC_AES_256_GCM','synthetic','synthetic',$6,$6,$6,$7,$8,1)",
    [
      session,
      actor,
      randomBytes(32),
      randomBytes(32),
      randomBytes(40),
      signedIn,
      ms(now + 3_600_000),
      ms(now + 8 * 3_600_000),
    ],
  );
}

/** A staff member of both merchants: their Membership and Store place at one merchant's Store. */
async function seedMemberAt(admin, m, store, { actor, membership, assignment, now }) {
  const created = ms(now - 30 * DAY);
  await admin.query("SET session_replication_role = replica");
  try {
    await admin.query(
      "INSERT INTO bop_membership.membership (membership_id,actor_id,brand_id,workforce_relationship_reference,lifecycle,effective_from,version,created_at,updated_at) VALUES ($1,$2,$3,$5,'Active',$4,1,$4,$4)",
      [membership, actor, m.brandReference, created, membership],
    );
    await admin.query(
      "INSERT INTO bop_membership.store_assignment (assignment_id,membership_id,actor_id,brand_id,store_id,lifecycle,effective_from,version,created_at,updated_at) VALUES ($1,$2,$3,$4,$5,'Active',$6,1,$6,$6)",
      [assignment, membership, actor, m.brandReference, store.ref, created],
    );
  } finally {
    await admin.query("SET session_replication_role = origin");
  }
}

async function seedMerchant(admin, m, { pausedAt, now }) {
  const created = ms(now - 30 * DAY);
  await admin.query(
    "INSERT INTO bop_tenant.brand (brand_id,code,display_name,default_locale,currency_code,lifecycle,version,created_at,updated_at) VALUES ($1,$2,$2,'zh-CN','CAD','Active',1,$3,$3)",
    [m.brandReference, m.code, created],
  );
  for (const store of m.stores)
    await admin.query(
      "INSERT INTO bop_tenant.store (store_id,brand_id,code,display_name,time_zone,locale,currency_code,lifecycle,version,created_at,updated_at) VALUES ($1,$2,$3,$4,'America/Toronto','zh-CN','CAD','Active',1,$5,$5)",
      [store.ref, m.brandReference, store.code, m.code + " " + store.code, created],
    );
  if (pausedAt !== null)
    await admin.query(
      "INSERT INTO bop_tenant.brand_guest_intake (tenant_id,brand_id,version,state,reason,actor_id,recorded_at,operation_id) VALUES ($1,$2,1,'Paused','TEST: leaving BOP',$3,$4,$5)",
      [m.tenantReference, m.brandReference, MERCHANT_DATA_OPERATOR_ACTOR, ms(pausedAt), m.n(0x90)],
    );
  await admin.query("SET session_replication_role = replica");
  try {
    await admin.query(
      "INSERT INTO bop_membership.membership (membership_id,actor_id,brand_id,workforce_relationship_reference,lifecycle,effective_from,version,created_at,updated_at) VALUES ($1,$2,$3,$5,'Active',$4,1,$4,$4)",
      [m.membership, m.staff, m.brandReference, created, m.n(0x15)],
    );
    await admin.query(
      "INSERT INTO bop_membership.member_profile_version (membership_id,version,brand_id,actor_id,display_name,operation_id,changed_by,changed_at,data_classification) VALUES ($1,1,$2,$3,$4,$5,$6,$7,'PersonalData'),($1,2,$2,$3,$8,$9,$6,$10,'PersonalData')",
      [
        m.membership,
        m.brandReference,
        m.staff,
        "Synthetic Staff " + m.code,
        m.n(0x91),
        m.manager,
        created,
        "合成员工 " + m.code,
        m.n(0x92),
        ms(now - 20 * DAY),
      ],
    );
    for (const [i, store] of m.stores.entries()) {
      const s = (k) => m.n(0x100 * (i + 1) + k);
      await admin.query(
        "INSERT INTO bop_membership.store_assignment (assignment_id,membership_id,actor_id,brand_id,store_id,lifecycle,effective_from,version,created_at,updated_at) VALUES ($1,$2,$3,$4,$5,'Active',$6,1,$6,$6)",
        [s(1), m.membership, m.staff, m.brandReference, store.ref, created],
      );
      store.tablet = randomBytes(32);
      await admin.query(
        "INSERT INTO bop_identity.store_sign_in_device (brand_id,store_id,device_id,device_selector_hash,label,status,registered_by_actor_id,registered_by_session_id,registered_at,version,data_classification) VALUES ($1,$2,$3,$4,'Counter tablet','Active',$5,$6,$7,1,'RestrictedCredential')",
        [m.brandReference, store.ref, s(2), store.tablet, m.manager, s(3), created],
      );
      // A table with its printed code, as staff publish it.
      store.table = s(21);
      await admin.query(
        "INSERT INTO rms_dining.dining_table (table_id,tenant_id,brand_id,store_id,version,table_snapshot,created_at,observed_at) VALUES ($1,$2,$3,$4,1,$5::jsonb,$6,$6)",
        [
          store.table,
          m.tenantReference,
          m.brandReference,
          store.ref,
          JSON.stringify(
            createDiningTable({
              tableReference: store.table,
              tenantReference: m.tenantReference,
              brandReference: m.brandReference,
              storeReference: store.ref,
              stableLabel: "T1",
              areaReference: s(22),
              areaCode: "MAIN",
              capacity: 4,
              accessibilityAttributes: [],
              lifecycle: "Published",
              qrStatus: "Active",
              qrVersion: 1,
              operationalState: "Available",
              blockReasonCode: null,
              activeDiningSessionReference: null,
              aggregateVersion: 1,
              createdAt: created,
              observedAt: created,
            }),
          ),
          created,
        ],
      );
      await admin.query(
        "INSERT INTO bop_identity.staff_pin_credential (brand_id,store_id,actor_id,credential_version,status,kdf_algorithm,kdf_memory_kib,kdf_passes,kdf_parallelism,pepper_version,pin_salt,pin_hash,changed_by_actor_id,changed_at,data_classification) VALUES ($1,$2,$3,1,'Active','argon2id',19456,2,1,1,$4,$5,$3,$6,'RestrictedCredential')",
        [m.brandReference, store.ref, m.staff, randomBytes(16), randomBytes(32), created],
      );
      const signedIn = ms(now - 2 * 3_600_000);
      await admin.query(
        "INSERT INTO bop_identity.authentication_session (session_id,actor_id,session_selector_hash,csrf_selector_hash,policy_code,status,encrypted_secret,cipher_algorithm,key_reference,encryption_context,authenticated_at,created_at,last_seen_at,idle_expires_at,absolute_expires_at,version) VALUES ($1,$2,$3,$4,'WorkforceStandard','Active',$5,'SYNTHETIC_AES_256_GCM','synthetic','synthetic',$6,$6,$6,$7,$8,1)",
        [
          s(4),
          m.staff,
          randomBytes(32),
          randomBytes(32),
          randomBytes(40),
          signedIn,
          ms(now + 3_600_000),
          ms(now + 8 * 3_600_000),
        ],
      );
      await admin.query(
        "INSERT INTO bop_identity.staff_pin_attempt (brand_id,store_id,attempt_id,device_id,actor_id,credential_version,outcome,attempted_at,audit_id,data_classification) VALUES ($1,$2,$3,$4,$5,1,'Verified',$6,$7,'IndirectIdentifier')",
        [m.brandReference, store.ref, s(5), s(2), m.staff, signedIn, s(6)],
      );
      await admin.query(
        "INSERT INTO bop_identity.staff_pin_session (brand_id,store_id,session_id,attempt_id,device_id,actor_id,issued_at,data_classification) VALUES ($1,$2,$3,$4,$5,$6,$7,'IndirectIdentifier')",
        [m.brandReference, store.ref, s(4), s(5), s(2), m.staff, signedIn],
      );
      const invited = ms(now - 2 * DAY);
      await admin.query(
        "INSERT INTO bop_identity.store_staff_invitation (brand_id,store_id,invitation_id,actor_id,membership_id,store_assignment_id,invited_by_actor_id,invitation_kind,environment,issuer,client_id,intent_digest,email_digest,email_hint,status,delivery,send_count,created_at,last_sent_at,expires_at,version,updated_at,data_classification) VALUES ($1,$2,$3,$4,$5,$6,$7,'Staff','internal-test','https://cognito-idp.ca-central-1.amazonaws.com/ca-central-1_Synthetic','Synthetic',$8,$9,'s•••@example.com','Pending','Sent',1,$10,$10,$11,1,$10,'PersonalData')",
        [
          m.brandReference,
          store.ref,
          s(7),
          s(8),
          s(9),
          s(10),
          m.manager,
          "sha256:" + "a".repeat(64),
          "b".repeat(64),
          invited,
          ms(Date.parse(invited) + 7 * DAY),
        ],
      );
      const visit = ms(now - 3_600_000);
      await admin.query(
        "INSERT INTO bop_identity.guest_session (guest_session_id,session_selector_hash,csrf_selector_hash,operation_id,operation_intent_hash,brand_id,store_id,public_store_id,channel,locale,qr_id,qr_revocation_version,dining_state,status,created_at,last_seen_at,idle_expires_at,absolute_expires_at,version) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'Pickup','zh-CN',$12,1,'ContextOnly','Active',$9,$9,$10,$11,1)",
        [
          s(11),
          randomBytes(32),
          randomBytes(32),
          s(12),
          randomBytes(32),
          m.brandReference,
          store.ref,
          s(13),
          visit,
          ms(Date.parse(visit) + 4 * 3_600_000),
          ms(Date.parse(visit) + 24 * 3_600_000),
          s(20),
        ],
      );
      // A pickup order with a contact, as the checkout writes it.
      const recordedAt = ms(now - 3 * DAY);
      const order = i === 0 ? m.order : s(14);
      const details = s(15);
      await admin.query(
        "INSERT INTO rms_ordering.order_header (order_id,brand_id,store_id,business_date,order_number,order_type,source_channel,created_by_actor_id,submitted_by_actor_id,aggregate_version,canonical_phase,closure_status,payment_status,created_at) VALUES ($1,$2,$3,$4,'7','Pickup','Qr',$6,$6,1,'Submitted','Open','NotReported',$5)",
        [
          order,
          m.brandReference,
          store.ref,
          recordedAt.slice(0, 10),
          recordedAt,
          MERCHANT_DATA_OPERATOR_ACTOR,
        ],
      );
      await admin.query(
        "INSERT INTO rms_ordering.order_submission_record (submission_id,brand_id,store_id,order_id,guest_session_id,intent_digest,source_cart_id,source_cart_version,quote_id,created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,1,$8,$9)",
        [
          s(16),
          m.brandReference,
          store.ref,
          order,
          s(11),
          "sha256:" + "d".repeat(64),
          s(17),
          s(18),
          recordedAt,
        ],
      );
      await admin.query(
        "INSERT INTO rms_ordering.checkout_details_record (brand_id,store_id,details_id,details_version,operation_id,guest_session_id,cart_id,snapshot_json,recorded_at) VALUES ($1,$2,$3,1,$4,$5,$6,$7,$8)",
        [
          m.brandReference,
          store.ref,
          details,
          s(19),
          s(11),
          s(17),
          {
            schemaVersion: 1,
            detailsReference: details,
            detailsVersion: 1,
            guestSessionReference: s(11),
            brandReference: m.brandReference,
            storeReference: store.ref,
            cartReference: s(17),
            cartVersion: 1,
            quoteReference: s(18),
            quoteVersion: 2,
            orderType: "Pickup",
            pickupContact: { name: "Synthetic Guest", channel: "Phone", value: m.phone },
            receipt: { choice: "Email", email: `guest.${m.code.toLowerCase()}@example.com` },
            policies: [],
            recordedAt,
          },
          recordedAt,
        ],
      );
      await admin.query(
        "INSERT INTO rms_ordering.order_checkout_details_link (brand_id,store_id,submission_id,order_id,details_id,details_version) VALUES ($1,$2,$3,$4,$5,1)",
        [m.brandReference, store.ref, s(16), order, details],
      );
    }
    // The staff member's own sign-ins on their phone: one bound to this merchant (its Brand
    // chosen), one not yet bound to any merchant.
    for (const [session, bound] of [
      [m.n(0x60), true],
      [m.n(0x61), false],
    ]) {
      await personalSession(admin, { session, actor: m.staff, now });
      if (bound)
        await admin.query(
          "INSERT INTO bop_identity.browser_brand_session_selection (session_id,actor_id,brand_id,selected_at) VALUES ($1,$2,$3,$4)",
          [session, m.staff, m.brandReference, ms(now - 3_600_000)],
        );
    }
    // A member with points, a waiting sign-in code and a member session.
    await admin.query(
      "INSERT INTO rms_loyalty.loyalty_account (account_id,brand_id,status,available_points,points_debt,lifetime_earned_points,aggregate_version,created_at,updated_at,last_activity_at) VALUES ($1,$2,'Active',120,0,120,2,$3,$3,$3)",
      [m.member, m.brandReference, created],
    );
    await admin.query(
      "INSERT INTO rms_loyalty.loyalty_member_contact (account_id,brand_id,phone_lookup_hash,phone_ciphertext,phone_last4,joined_at,data_classification) VALUES ($1,$2,$3,$4,$5,$6,'PersonalData')",
      [m.member, m.brandReference, randomBytes(32), randomBytes(40), m.phone.slice(-4), created],
    );
    await admin.query(
      "INSERT INTO rms_loyalty.loyalty_member_session (session_id,brand_id,account_id,selector_hash,expires_at,created_at) VALUES ($1,$2,$3,$4,$5,$6)",
      [m.n(0x20), m.brandReference, m.member, randomBytes(32), ms(now + DAY), ms(now - DAY)],
    );
    await admin.query(
      "INSERT INTO rms_loyalty.loyalty_phone_challenge (challenge_id,brand_id,phone_lookup_hash,code_hash,attempts,expires_at,created_at) VALUES ($1,$2,$3,$4,0,$5,$6)",
      [m.n(0x21), m.brandReference, randomBytes(32), randomBytes(32), ms(now + 600_000), ms(now)],
    );
    await admin.query(
      "INSERT INTO rms_loyalty.loyalty_points_transaction (transaction_id,brand_id,account_id,type,points,source_type,source_reference,source_store_id,order_id,rule_version,reason_code,idempotency_reference,occurred_at) VALUES ($1,$2,$3,'Earn',120,'Order',$4,$5,$4,1,'ORDER_PAID',$6,$7)",
      [m.n(0x22), m.brandReference, m.member, m.order, m.stores[0].ref, m.n(0x23), created],
    );
  } finally {
    await admin.query("SET session_replication_role = origin");
  }
  // The merchant's own audit trail before it leaves (kept as it is).
  await admin.query("BEGIN");
  await admin.query(
    "SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)",
    [m.brandReference, m.stores[0].ref],
  );
  await appendAuditRecordInTransaction(admin, {
    auditId: m.n(0x30),
    brandId: m.brandReference,
    storeId: m.stores[0].ref,
    actor: { type: "User", reference: m.staff },
    actionCode: "ORDER_ACCEPTED",
    targetType: "Order",
    targetId: m.order,
    reasonCode: "STAFF_ACCEPTED",
    correlationId: m.n(0x31),
    occurredAt: ms(now - 3 * DAY),
    sourceChannel: "MERCHANT_WEB",
    dataClassification: "Restricted",
    retentionPolicyCode: "AUDIT_DEFAULT",
    retentionPolicyVersion: 1,
  });
  await admin.query("COMMIT");
}

/**
 * Every merchant table's rows of one merchant, as a digest per table (owner client, which reads
 * across row security): a merchant that must not change compares equal before and after.
 */
async function fingerprint(admin, tables, m) {
  const stores = m.stores.map((store) => store.ref);
  const result = {};
  for (const table of tables) {
    const where =
      [
        table.brand ? "t.brand_id=$1::uuid" : null,
        table.store ? "t.store_id=ANY($2::uuid[])" : null,
      ]
        .filter(Boolean)
        .join(" OR ") + " OR ($1::uuid IS NULL AND $2::uuid[] IS NULL)";
    const { rows } = await admin.query(
      `SELECT count(*)::int AS n, md5(coalesce(string_agg(t::text, E'\\n' ORDER BY t::text),'')) AS d FROM "${table.schema}"."${table.name}" t WHERE ${where}`,
      [m.brandReference, stores],
    );
    result[table.schema + "." + table.name] = rows[0].n + ":" + rows[0].d;
  }
  const sessions = m.stores.map((_, i) => m.n(0x100 * (i + 1) + 4));
  const { rows } = await admin.query(
    "SELECT md5(string_agg(t::text, E'\\n' ORDER BY t::text)) AS d FROM bop_identity.authentication_session t WHERE session_id=ANY($1::uuid[])",
    [sessions],
  );
  result["bop_identity.authentication_session"] = rows[0].d;
  return result;
}
const changedTables = (before, after) =>
  Object.keys(after)
    .filter((key) => before[key] !== after[key])
    .sort();

/** Reads the decrypted export archive (ustar) into name → bytes. */
async function readArchive(file) {
  const bytes = await readFile(file);
  const entries = new Map();
  for (let offset = 0; offset + 512 <= bytes.length;) {
    const header = parseTarHeader(bytes.subarray(offset, offset + 512));
    if (header === null) break;
    offset += 512;
    entries.set(header.name, bytes.subarray(offset, offset + header.size));
    offset += Math.ceil(header.size / 512) * 512;
  }
  return entries;
}

/**
 * WP-2423 item 13 ② (DEC-MERCHANT-DATA-EXPORT-RETIRE): BOP exports everything of one merchant and
 * retires it, with two merchants in one database. The commands run as their own NOLOGIN NOBYPASSRLS
 * roles (created by the command, as in v15); only seeds and the cross-merchant fingerprints use the
 * owner client. Merchant B never changes; merchant A keeps every order, payment and audit record,
 * and loses its guests' contacts, its members' phones, its staff's names, PINs, tablets, sessions
 * and invitations, and stops taking orders.
 */
it("exports one merchant and retires it, keeping its records and never touching another merchant", async () => {
  await withIsolatedDatabase({ caseId: "wp2423_merchant_data" }, async (context) => {
    const admin = new Client(context.clientConfig);
    const tool = new Client(context.clientConfig);
    await admin.connect();
    await tool.connect();
    const out = await mkdtemp(path.join(tmpdir(), "merchant-export-"));
    try {
      // Before the database clock: audit records are never dated after they are recorded.
      const now = Date.now() - 10 * 60_000;
      const retainedUntil = `${new Date(now).getUTCFullYear() + 7}-12-31`;
      await seedMerchant(admin, A, { pausedAt: now - 2 * DAY, now });
      await seedMerchant(admin, B, { pausedAt: null, now });
      // Someone who works for both merchants (A's second Store and B), signed in on their phone
      // once for each: leaving A ends only the sign-in bound to A, and keeps them at B.
      const both = id(0x3001);
      await seedMemberAt(admin, A, A.stores[1], {
        actor: both,
        membership: id(0x3002),
        assignment: id(0x3003),
        now,
      });
      await seedMemberAt(admin, B, B.stores[0], {
        actor: both,
        membership: id(0x3004),
        assignment: id(0x3005),
        now,
      });
      for (const [session, m, store] of [
        [id(0x3010), A, A.stores[1]],
        [id(0x3011), B, B.stores[0]],
      ]) {
        await personalSession(admin, { session, actor: both, now });
        await admin.query(
          "INSERT INTO bop_identity.browser_session_selection (session_id,actor_id,tenant_id,brand_id,store_id,selected_at) VALUES ($1,$2,$3,$4,$5,$6)",
          [session, both, m.tenantReference, m.brandReference, store.ref, ms(now - 3_600_000)],
        );
      }
      const sessionStatus = async (session) =>
        (
          await admin.query(
            "SELECT status,revocation_reason AS reason FROM bop_identity.authentication_session WHERE session_id=$1",
            [session],
          )
        ).rows[0];
      // A table still open at A's first Store.
      const table = A.n(0x40),
        party = A.n(0x41);
      await admin.query("SET session_replication_role = replica");
      const started = ms(now - 3_600_000);
      const partySnapshot = (phase) => ({
        diningSessionReference: party,
        brandReference: A.brandReference,
        storeReference: A.stores[0].ref,
        tableReference: table,
        tableAssignmentVersion: 1,
        phase,
        version: 1,
        startedByActorReference: A.staff,
        startedAt: started,
        hostParticipantReference: null,
      });
      await admin.query(
        "INSERT INTO rms_dining.dining_session (session_id,tenant_id,brand_id,store_id,table_id,version,phase,session_snapshot,started_at) VALUES ($1,$2,$3,$4,$5,1,'Active',$6,$7)",
        [
          party,
          A.tenantReference,
          A.brandReference,
          A.stores[0].ref,
          table,
          partySnapshot("Active"),
          started,
        ],
      );
      // Batch 81: A's first pickup was accepted and never handed over, and a table at A's second
      // Store has an online refund the payment provider has not answered.
      const digest = "sha256:" + "e".repeat(64);
      await admin.query(
        "INSERT INTO rms_ordering.order_acceptance_record (acceptance_id,operation_id,brand_id,store_id,order_id,order_batch_id,expected_order_version,accepted_order_version,actor_type,actor_id,purpose_code,permission_code,reason_code,workflow_version_id,transition_id,source_digest,accepted_at) VALUES ($1,$2,$3,$4,$5,$6,1,2,'User',$7,'ORDER_ACCEPT','ordering.order.accept','STAFF_ACCEPTED',$8,$9,$10,$11)",
        [
          A.n(0x50),
          A.n(0x51),
          A.brandReference,
          A.stores[0].ref,
          A.order,
          A.n(0x52),
          A.staff,
          A.n(0x53),
          A.n(0x54),
          digest,
          ms(now - 3 * DAY + 60_000),
        ],
      );
      const onlineRefund = A.n(0x55);
      await admin.query(
        "INSERT INTO rms_payment.dining_table_online_refund (online_refund_id,tenant_id,brand_id,store_id,operation_id,intent_digest,settlement_id,online_payment_id,order_id,amount_minor,currency_code,reason_code,approved_by_actor_id,provider_idempotency_key,requested_at,audit_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,500,'CAD','FOOD_ISSUE',$10,$11,$12,$13)",
        [
          onlineRefund,
          A.tenantReference,
          A.brandReference,
          A.stores[1].ref,
          A.n(0x56),
          digest,
          A.n(0x57),
          A.n(0x58),
          A.n(0x214),
          A.manager,
          "synthetic-refund-" + A.code,
          ms(now - DAY),
          A.n(0x59),
        ],
      );
      await admin.query("SET session_replication_role = origin");

      const tables = await readMerchantTables(admin);
      assert.ok(tables.length > 400, "every merchant table is covered: " + tables.length);
      const exportRole = merchantExportRoleName(context.databaseName);
      const retireRole = merchantRetireRoleName(context.databaseName);
      const key = randomBytes(32);
      const merchantA = { tenantReference: A.tenantReference, brandReference: A.brandReference };
      const merchantB = { tenantReference: B.tenantReference, brandReference: B.brandReference };
      let next = 0x5000;
      const nextReference = () => id(next++);
      const common = { client: tool, operator: "TEST Operator", nextReference };
      const B0 = await fingerprint(admin, tables, B);

      // ---- Export A.
      const exported = await exportMerchantData({
        ...common,
        role: exportRole,
        merchant: merchantA,
        key,
        out,
        reason: "TEST: owner asked for their data",
        now: () => now,
        fetchSize: 3,
      });
      assert.equal(exported.status, "Exported");
      const plainManifest = await readFile(exported.manifest);
      assert.equal(sha(plainManifest), exported.manifestSha256);
      const decrypted = path.join(out, "archive.tar");
      await decryptFile(exported.archive, decrypted, key, path.basename(exported.archive, ".enc"));
      const archive = await readArchive(decrypted);
      assert.ok(archive.has("README.txt"));
      assert.deepEqual(Buffer.from(archive.get("manifest.json")), plainManifest);
      const manifest = JSON.parse(plainManifest.toString("utf8"));
      assert.equal(manifest.merchant.brandCode, A.code);
      assert.deepEqual(
        manifest.merchant.stores.map((store) => store.storeReference),
        A.stores.map((store) => store.ref),
      );
      assert.equal(manifest.tables.length, tables.length);
      // The one merchant table without a Brand column is named, with where its versions are.
      assert.ok(
        manifest.notIncluded.some(
          (entry) =>
            entry.what.startsWith("bop_operating_entity.operating_entity ") &&
            entry.why.includes("bop_operating_entity.operating_entity_profile_version"),
        ),
      );
      let all = "";
      for (const entry of manifest.tables) {
        const body = archive.get(entry.file);
        assert.ok(body, "archived: " + entry.file);
        assert.equal(sha(body), entry.sha256, entry.file);
        const lines = body.toString("utf8").split("\n").filter(Boolean);
        assert.equal(lines.length, entry.rows, entry.file);
        all += body.toString("utf8");
      }
      const rowsOf = (name) =>
        archive
          .get(`tables/${name}.jsonl`)
          .toString("utf8")
          .split("\n")
          .filter(Boolean)
          .map((line) => JSON.parse(line));
      // Orders of both Stores, contacts still held, staff, members (last 4 only), audit, Stores.
      assert.deepEqual(rowsOf("rms_ordering.order_header").length, 2);
      assert.ok(all.includes(A.phone), "the guest contacts still held are the merchant's");
      assert.equal(rowsOf("bop_membership.member_profile_version").length, 2);
      assert.equal(rowsOf("rms_loyalty.loyalty_member_contact")[0].phone_last4, A.phone.slice(-4));
      assert.equal("phone_ciphertext" in rowsOf("rms_loyalty.loyalty_member_contact")[0], false);
      assert.equal("pin_hash" in rowsOf("bop_identity.staff_pin_credential")[0], false);
      assert.equal(rowsOf("bop_identity.staff_pin_credential").length, 2);
      assert.equal(rowsOf("platform_audit.audit_record").length, 1);
      assert.equal(rowsOf("bop_tenant.store_reference_projection").length, 2);
      assert.equal(rowsOf("bop_tenant.brand")[0].code, A.code);
      // Nothing of merchant B anywhere in A's archive.
      for (const value of [B.brandReference, B.stores[0].ref, B.code, B.phone, B.order, B.staff])
        assert.equal(all.includes(value), false, "B's " + value + " is not in A's export");
      const exportAudit = await admin.query(
        "SELECT actor_type,actor_reference::text AS actor,after_summary_json AS after_summary FROM platform_audit.audit_record WHERE brand_id=$1 AND action_code='MERCHANT_DATA_EXPORTED'",
        [A.brandReference],
      );
      assert.equal(exportAudit.rows.length, 1);
      assert.equal(exportAudit.rows[0].after_summary.manifestSha256, exported.manifestSha256);
      assert.equal(exportAudit.rows[0].actor, MERCHANT_DATA_OPERATOR_ACTOR);
      // The export role reads only: no write on any merchant table but the audit append.
      const exportWrites = await admin.query(
        "SELECT DISTINCT table_schema||'.'||table_name AS t FROM information_schema.role_table_grants WHERE grantee=$1 AND privilege_type<>'SELECT' ORDER BY 1",
        [exportRole],
      );
      assert.deepEqual(
        exportWrites.rows.map((row) => row.t),
        ["platform_audit.audit_chain_head", "platform_audit.audit_record"],
      );
      assert.deepEqual(await fingerprint(admin, tables, B), B0, "exporting A changes nothing of B");

      // ---- Refusals, in plain words, changing nothing.
      const A1 = await fingerprint(admin, tables, A);
      const retire = (overrides) =>
        retireMerchantData({
          ...common,
          role: retireRole,
          merchant: merchantA,
          exportManifest: exported.manifest,
          reason: "TEST: merchant closed",
          now: () => now,
          ...overrides,
        });
      const refused = async (promise, reason) => {
        await assert.rejects(promise, (error) => {
          assert.ok(error instanceof MerchantDataError, String(error?.stack ?? error));
          assert.equal(error.kind, "Refused");
          assert.equal(error.reason, reason, error.message);
          assert.match(error.message, /\p{Script=Han}/u);
          assert.doesNotMatch(error.message, /[0-9a-f]{8}-[0-9a-f]{4}-7/u);
          return true;
        });
      };
      await refused(retire({}), "open-tables");
      await admin.query("SET session_replication_role = replica");
      await admin.query(
        "UPDATE rms_dining.dining_session SET phase='Closed',session_snapshot=$2 WHERE session_id=$1",
        [party, partySnapshot("Closed")],
      );
      await admin.query("SET session_replication_role = origin");
      // Batch 81: no guest still owed food or money. Read only: the refusal changes nothing.
      await refused(retire({}), "open-orders");
      await admin.query("SET session_replication_role = replica");
      await admin.query(
        "INSERT INTO rms_ordering.order_termination_record (termination_id,operation_id,brand_id,store_id,order_id,order_batch_id,expected_order_version,terminated_order_version,expected_source_checkpoint,previous_phase,phase,actor_type,actor_id,purpose_code,permission_code,reason_code,workflow_version_id,transition_id,source_digest,terminated_at) VALUES ($1,$2,$3,$4,$5,$6,2,3,$7,'Accepted','Cancelled','User',$8,'ORDER_CANCEL','ordering.order.cancel','STAFF_CANCELLED',$9,$10,$11,$12)",
        [
          A.n(0x5a),
          A.n(0x5b),
          A.brandReference,
          A.stores[0].ref,
          A.order,
          A.n(0x52),
          A.n(0x5c),
          A.staff,
          A.n(0x53),
          A.n(0x5d),
          "sha256:" + "f".repeat(64),
          ms(now - 2 * DAY),
        ],
      );
      await admin.query("SET session_replication_role = origin");
      await refused(retire({}), "refunds-in-progress");
      await admin.query("SET session_replication_role = replica");
      await admin.query(
        "INSERT INTO rms_payment.dining_table_online_refund_outcome (online_refund_id,brand_id,store_id,status,amount_minor,provider_observed_at,recorded_at,audit_id) VALUES ($1,$2,$3,'Failed',500,$4,$4,$5)",
        [onlineRefund, A.brandReference, A.stores[1].ref, ms(now - DAY + 60_000), A.n(0x5e)],
      );
      await admin.query("SET session_replication_role = origin");
      // Batch 81 review: each refund a guest still waits for refuses on its own, read only, and
      // stops refusing once it has its result. A.n(0x700…) is this section's.
      const store0 = A.stores[0].ref;
      // Whole seconds: the provider dates a refund to the second.
      const earlier = (offset) => ms(Math.floor((now - DAY) / 1000) * 1000 + offset);
      const replica = async (work) => {
        await admin.query("SET session_replication_role = replica");
        try {
          await work();
        } finally {
          await admin.query("SET session_replication_role = origin");
        }
      };
      const passes = async () => assert.equal((await retire({})).status, "Planned");
      const refundRequest = (k, legs, version) =>
        admin.query(
          "INSERT INTO rms_payment.ordinary_refund_request (tenant_id,brand_id,store_id,order_id,request_id,operation_id,actor_id,audit_id,claim_version,amount_minor,requested_at,record_json) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$12,$9,$10,$11)",
          [
            A.tenantReference,
            A.brandReference,
            store0,
            A.order,
            A.n(k),
            A.n(k + 1),
            A.staff,
            A.n(k + 2),
            500 * legs,
            earlier(0),
            {
              tenantReference: A.tenantReference,
              brandReference: A.brandReference,
              storeReference: store0,
              orderReference: A.order,
              requestReference: A.n(k),
              operationReference: A.n(k + 1),
              actorReference: A.staff,
              auditReference: A.n(k + 2),
              expectedClaimVersion: String(version - 1),
              amountMinor: String(500 * legs),
              currencyCode: "CAD",
              policyVersion: "PILOT_ORDINARY_REFUND_V1",
              allocationVersion: "ORDINARY_REFUND_ALLOCATION_V1",
              requestedAt: earlier(0),
              payments: Array.from({ length: legs }, (_, leg) => ({ leg })),
            },
            version,
          ],
        );
      // One payment of a refund, prepared for the payment provider (k picks its references).
      const providerOperation = (k) => A.n(k + 1);
      const attempt = (k) => A.n(k + 2);
      const refundLeg = (request, k) => {
        const record = {
          tenantReference: A.tenantReference,
          brandReference: A.brandReference,
          storeReference: store0,
          orderReference: A.order,
          requestReference: request,
          operationReference: A.n(k),
          providerOperationReference: providerOperation(k),
          paymentTransactionReference: A.n(k + 3),
          paymentIntentReference: A.n(k + 4),
          paymentAttemptReference: attempt(k),
          firstCaptureReference: A.n(k + 5),
          providerAccountReference: A.n(0x7f0),
          executorReference: A.manager,
          auditReference: A.n(k + 6),
          approvalReference: A.n(0x7f1),
          claimVersion: "1",
          claimsDigest: digest,
          allocationDigest: digest,
          preparedAt: earlier(60_000),
          environment: "Test",
          amountMinor: "500",
          currencyCode: "CAD",
          policyVersion: "PILOT_ORDINARY_REFUND_V1",
          status: "Prepared",
        };
        return admin.query(
          "INSERT INTO rms_payment.ordinary_refund_operation (tenant_id,brand_id,store_id,order_id,request_id,operation_id,provider_operation_id,payment_transaction_id,payment_intent_id,payment_attempt_id,first_capture_id,provider_account_id,executor_id,audit_id,approval_id,claim_version,claims_digest,allocation_digest,prepared_at,environment,amount_minor,record_json) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,1,$16,$16,$17,'Test',500,$18)",
          [
            A.tenantReference,
            A.brandReference,
            store0,
            A.order,
            request,
            A.n(k),
            providerOperation(k),
            A.n(k + 3),
            A.n(k + 4),
            attempt(k),
            A.n(k + 5),
            A.n(0x7f0),
            A.manager,
            A.n(k + 6),
            A.n(0x7f1),
            digest,
            earlier(60_000),
            record,
          ],
        );
      };
      // What the payment provider said about one payment of a refund: a refund result with its
      // status, or only the payment's snapshot (which never settles one refund).
      const providerSaid = (request, k, o, said) => {
        const observation = A.n(o),
          audit = A.n(o + 0x80);
        const context = {
          provider: "Stripe",
          environment: "Test",
          brandReference: A.brandReference,
          storeReference: store0,
          paymentAttemptReference: attempt(k),
          operationReference: providerOperation(k),
        };
        const facts = {
          kind: "RefundObservation",
          context,
          providerRefundReference: "re_synthetic" + o.toString(16),
          providerIntentReference: "pi_synthetic",
          amount: { amountMinor: "500", currencyCode: "CAD" },
          status: said,
          createdAt: earlier(120_000),
          observedAt: earlier(120_000),
          providerRequestDigest: digest,
        };
        const outcome =
          said === "Snapshot"
            ? {
                kind: "Snapshot",
                context,
                providerIntentReference: "pi_synthetic",
                providerTransactionReference: "txn_synthetic",
                paymentMethod: "OnlineCard",
                captureMode: "Automatic",
                status: "Captured",
                requestedAmount: { amountMinor: "500", currencyCode: "CAD" },
                authorizedAmount: { amountMinor: "500", currencyCode: "CAD" },
                capturedAmount: { amountMinor: "500", currencyCode: "CAD" },
                refundedAmount: { amountMinor: "500", currencyCode: "CAD" },
                observedAt: earlier(120_000),
                evidenceDigest: digest,
              }
            : { ...facts, evidenceDigest: "sha256:" + sha(JSON.stringify(facts)) };
        return admin.query(
          "INSERT INTO rms_payment.ordinary_refund_observation (tenant_id,brand_id,store_id,order_id,request_id,operation_id,provider_operation_id,payment_attempt_id,dispatch_id,observation_id,audit_id,provider_request_digest,provider_environment,outcome_kind,recorded_at,record_json) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'Test',$13,$14,$15)",
          [
            A.tenantReference,
            A.brandReference,
            store0,
            A.order,
            request,
            A.n(k),
            providerOperation(k),
            attempt(k),
            A.n(k + 7),
            observation,
            audit,
            digest,
            outcome.kind,
            earlier(180_000),
            {
              tenantReference: A.tenantReference,
              brandReference: A.brandReference,
              storeReference: store0,
              orderReference: A.order,
              requestReference: request,
              operationReference: A.n(k),
              providerOperationReference: providerOperation(k),
              paymentAttemptReference: attempt(k),
              dispatchReference: A.n(k + 7),
              observationReference: observation,
              auditReference: audit,
              providerRequestDigest: digest,
              recordedAt: earlier(180_000),
              outcome,
              state: "NeedsReconciliation",
            },
          ],
        );
      };
      // A refund split over two cards: the first card refunded, the second never prepared.
      const split = A.n(0x700);
      await replica(async () => {
        await refundRequest(0x700, 2, 1);
        await refundLeg(split, 0x710);
        await providerSaid(split, 0x710, 0x790, "succeeded");
      });
      await refused(retire({}), "refunds-in-progress");
      // The second card sent: only the payment's snapshot, then pending, then requires_action.
      await replica(async () => {
        await refundLeg(split, 0x740);
        await providerSaid(split, 0x740, 0x791, "Snapshot");
      });
      await refused(retire({}), "refunds-in-progress");
      for (const [observation, said] of [
        [0x792, "pending"],
        [0x793, "requires_action"],
      ]) {
        await replica(() => providerSaid(split, 0x740, observation, said));
        await refused(retire({}), "refunds-in-progress");
      }
      await replica(() => providerSaid(split, 0x740, 0x794, "succeeded"));
      await passes();
      // A request no one approved or declined: refused until it is declined.
      const undecided = A.n(0x720);
      await replica(() => refundRequest(0x720, 1, 2));
      await refused(retire({}), "refunds-in-progress");
      await replica(() =>
        admin.query(
          "INSERT INTO rms_payment.ordinary_refund_decline (tenant_id,brand_id,store_id,order_id,request_id,decline_id,operation_id,requester_id,decliner_id,reason_code,claim_count,declined_at,decliner_mfa_at,audit_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'ENTERED_IN_ERROR',1,$10,$10,$11)",
          [
            A.tenantReference,
            A.brandReference,
            store0,
            A.order,
            undecided,
            A.n(0x723),
            A.n(0x724),
            A.staff,
            A.manager,
            earlier(240_000),
            A.n(0x725),
          ],
        ),
      );
      await passes();
      // Staff cancelled a paid round. Paid online: owed before Payment opens its compensation
      // case, then while that case has no refund, until the refund is confirmed.
      const cancelled = (c, batch, paymentAttempt, paymentTransaction) =>
        admin.query(
          "INSERT INTO rms_ordering.order_staff_cancellation (cancellation_id,operation_id,brand_id,store_id,order_id,order_batch_id,submission_id,order_type,expected_order_version,cancelled_order_version,expected_source_checkpoint,previous_phase,actor_id,permission_code,reason_code,payment_disposition_id,payment_transaction_id,payment_intent_id,payment_attempt_id,payment_event_id,order_item_ids,kitchen_evidence_digest,source_digest,audit_id,cancelled_at,refund_disposition) VALUES ($1,$2,$3,$4,$5,$6,$7,'DineIn',2,3,$8,'Accepted',$9,'ordering.order.cancel','CUSTOMER_REQUEST',$10,$11,$12,$13,$14,ARRAY[$15]::uuid[],$16,$16,$17,$18,'Refund')",
          [
            A.n(c),
            A.n(c + 1),
            A.brandReference,
            store0,
            A.n(0x7a0),
            batch,
            A.n(c + 2),
            A.n(c + 3),
            A.staff,
            A.n(c + 4),
            paymentTransaction,
            A.n(c + 5),
            paymentAttempt,
            A.n(c + 6),
            A.n(c + 7),
            digest,
            A.n(c + 8),
            earlier(300_000),
          ],
        );
      const onlineAttempt = A.n(0x7b0);
      await replica(() => cancelled(0x7c0, A.n(0x7a1), onlineAttempt, A.n(0x7b1)));
      await refused(retire({}), "refunds-in-progress");
      const compensationCase = A.n(0x7b2);
      await replica(() =>
        admin.query(
          "INSERT INTO rms_payment.payment_compensation_case_history (brand_id,store_id,case_id,version,operation_id,payment_attempt_id,order_id,fence_id,fence_version,audit_id,updated_at,recorded_at,record_json) VALUES ($1,$2,$3,1,$4,$5,$6,$7,1,$8,$9,$9,$10)",
          [
            A.brandReference,
            store0,
            compensationCase,
            A.n(0x7b3),
            onlineAttempt,
            A.n(0x7a0),
            A.n(0x7b4),
            A.n(0x7b5),
            earlier(330_000),
            {
              brandReference: A.brandReference,
              storeReference: store0,
              caseReference: compensationCase,
              version: 1,
              operationReference: A.n(0x7b3),
              paymentAttemptReference: onlineAttempt,
              orderReference: A.n(0x7a0),
            },
          ],
        ),
      );
      await refused(retire({}), "refunds-in-progress");
      await replica(() =>
        admin.query(
          "INSERT INTO rms_payment.payment_compensation_refund (brand_id,store_id,refund_id,case_id,order_id,payment_attempt_id,event_id,audit_id,fence_id,fence_version,amount_minor,recorded_at,record_json) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,1,500,$10,$11)",
          [
            A.brandReference,
            store0,
            A.n(0x7b6),
            compensationCase,
            A.n(0x7a0),
            onlineAttempt,
            A.n(0x7b7),
            A.n(0x7b8),
            A.n(0x7b4),
            earlier(360_000),
            {
              fact: {
                brandReference: A.brandReference,
                storeReference: store0,
                refundReference: A.n(0x7b6),
                compensationCaseReference: compensationCase,
                orderReference: A.n(0x7a0),
                paymentAttemptReference: onlineAttempt,
                eventReference: A.n(0x7b7),
                amount: { amountMinor: "500", currencyCode: "CAD" },
              },
              event: {
                eventId: A.n(0x7b7),
                tenantId: A.brandReference,
                storeId: store0,
                payload: { amountMinor: "500" },
              },
            },
          ],
        ),
      );
      await passes();
      // Paid on the card machine: owed until staff record that refund.
      const machineBatch = A.n(0x7d1),
        machinePayment = A.n(0x7d2),
        machineCancellation = 0x7e0;
      await replica(async () => {
        await admin.query(
          `INSERT INTO rms_payment.card_machine_payment VALUES
           ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,1000,0,1000,'CAD','Test',NULL,'AtCounter',$14,$14,$15,$16,$17)`,
          [
            A.tenantReference,
            A.brandReference,
            store0,
            machinePayment,
            A.n(0x7d3),
            A.n(0x7d4),
            A.n(0x7d5),
            A.n(0x7d6),
            digest,
            A.n(0x7a0),
            machineBatch,
            A.n(0x7d7),
            JSON.stringify({
              preparationReference: A.n(0x7d8),
              orderReference: A.n(0x7a0),
              orderBatchReference: machineBatch,
              submissionReference: A.n(0x7d7),
              sourceCartReference: A.n(0x7d9),
              sourceCartVersion: 1,
              brandReference: A.brandReference,
              storeReference: store0,
              guestSessionReference: A.n(0x7da),
              quoteReference: A.n(0x7db),
              capacityAllocationReference: A.n(0x7dc),
              readiness: "PaymentPending",
              transactionBoundary: "OrderSubmissionPaymentPreparation",
              orderAllocation: { amountMinor: "1000", currencyCode: "CAD" },
              tip: { amountMinor: "0", currencyCode: "CAD" },
              total: { amountMinor: "1000", currencyCode: "CAD" },
              committedAt: earlier(270_000),
              capacityExpiresAt: earlier(270_000 + 30 * 60_000),
              sourceDigest: digest,
            }),
            earlier(280_000),
            A.staff,
            A.n(0x7dd),
            A.n(0x7de),
          ],
        );
        await cancelled(machineCancellation, machineBatch, A.n(0x7d4), machinePayment);
      });
      await refused(retire({}), "refunds-in-progress");
      await replica(() =>
        admin.query(
          "INSERT INTO rms_payment.card_machine_refund (tenant_id,brand_id,store_id,card_machine_refund_id,card_machine_payment_id,order_id,operation_id,intent_digest,source_kind,source_id,amount_minor,currency_code,slip_reference,refunded_at,recorded_at,actor_id,audit_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'StaffCancellation',$9,1000,'CAD',NULL,$10,$10,$11,$12)",
          [
            A.tenantReference,
            A.brandReference,
            store0,
            A.n(0x7ea),
            machinePayment,
            A.n(0x7a0),
            A.n(0x7eb),
            digest,
            A.n(machineCancellation),
            earlier(400_000),
            A.staff,
            A.n(0x7ec),
          ],
        ),
      );
      // An export made before this pause misses what staff did during it (refunds, day close).
      const stale = await exportMerchantData({
        ...common,
        role: exportRole,
        merchant: merchantA,
        key,
        out,
        reason: "TEST: copy taken before the pause",
        now: () => now - 3 * DAY,
      });
      const A2 = await fingerprint(admin, tables, A);
      await refused(retire({ now: () => now - DAY - 3_600_000 }), "paused-too-recently");
      const tampered = path.join(out, "tampered.manifest.json");
      await writeFile(tampered, Buffer.concat([plainManifest, Buffer.from(" ")]));
      await refused(retire({ exportManifest: tampered }), "export-mismatch");
      await refused(retire({ exportManifest: stale.manifest }), "export-stale");
      await refused(retire({ apply: true, confirm: B.code }), "confirm-mismatch");
      await refused(
        retire({ merchant: merchantB, exportManifest: exported.manifest }),
        "not-paused",
      );
      assert.deepEqual(await fingerprint(admin, tables, A), A2, "a refusal changes nothing");
      assert.deepEqual(changedTables(A1, A2), [
        "platform_audit.audit_chain_head",
        "platform_audit.audit_record",
        "rms_dining.dining_session",
        "rms_ordering.order_staff_cancellation",
        "rms_ordering.order_termination_record",
        "rms_payment.card_machine_payment",
        "rms_payment.card_machine_refund",
        "rms_payment.dining_table_online_refund_outcome",
        "rms_payment.ordinary_refund_decline",
        "rms_payment.ordinary_refund_observation",
        "rms_payment.ordinary_refund_operation",
        "rms_payment.ordinary_refund_request",
        "rms_payment.payment_compensation_case_history",
        "rms_payment.payment_compensation_refund",
      ]);

      // ---- Dry run: counts, rolled back.
      const planned = await retire({});
      assert.equal(planned.status, "Planned");
      assert.deepEqual(planned.removed, {
        guestContacts: 2,
        guestVisitsEnded: 2,
        membersLeft: 1,
        memberCodesDeleted: 1,
        staffNamesRemoved: 2,
        membershipsEnded: 2,
        storePlacesEnded: 3,
        pinsCleared: 2,
        tabletsRevoked: 2,
        staffSignInsEnded: 2,
        staffOwnSignInsEnded: 2,
        invitationsWithdrawn: 2,
        storesArchived: 2,
      });
      assert.equal(planned.retentionUntil, retainedUntil);
      assert.deepEqual(await fingerprint(admin, tables, A), A2, "a dry run changes nothing");

      // ---- Retire A.
      // Two operators at once: one retires, the other waits and finds it retired.
      const second = new Client(context.clientConfig);
      await second.connect();
      let results;
      try {
        results = await Promise.all([
          retire({ apply: true, confirm: A.code }),
          retire({ apply: true, confirm: A.code, client: second }),
        ]);
      } finally {
        await second.end();
      }
      assert.deepEqual(results.map((result) => result.status).sort(), [
        "AlreadyRetired",
        "Retired",
      ]);
      const retired = results.find((result) => result.status === "Retired");
      assert.deepEqual(retired.removed, planned.removed);
      const A3 = await fingerprint(admin, tables, A);
      assert.deepEqual(changedTables(A2, A3), [
        "bop_identity.authentication_session",
        "bop_identity.guest_session",
        "bop_identity.staff_pin_credential",
        "bop_identity.store_sign_in_device",
        "bop_identity.store_staff_invitation",
        "bop_membership.member_profile_erasure",
        "bop_membership.member_profile_version",
        "bop_membership.membership",
        "bop_membership.store_assignment",
        "bop_tenant.brand",
        "bop_tenant.store",
        "bop_tenant.store_reference_generation",
        "bop_tenant.store_reference_projection",
        "platform_audit.audit_chain_head",
        "platform_audit.audit_record",
        "rms_loyalty.loyalty_account",
        "rms_loyalty.loyalty_member_contact",
        "rms_loyalty.loyalty_member_session",
        "rms_loyalty.loyalty_phone_challenge",
        "rms_loyalty.loyalty_points_transaction",
        "rms_ordering.checkout_contact_redaction",
        "rms_ordering.checkout_details_record",
      ]);
      // Merchant B: every table exactly as before.
      assert.deepEqual(await fingerprint(admin, tables, B), B0, "retiring A changes nothing of B");

      // Kept: orders, the earlier ledger entry and the earlier audit record, unchanged.
      const kept = await admin.query(
        "SELECT (SELECT count(*)::int FROM rms_ordering.order_header WHERE brand_id=$1) AS orders,(SELECT count(*)::int FROM rms_loyalty.loyalty_points_transaction WHERE brand_id=$1 AND type='Earn') AS earned,(SELECT count(*)::int FROM platform_audit.audit_record WHERE brand_id=$1 AND action_code='ORDER_ACCEPTED') AS audit",
        [A.brandReference],
      );
      assert.deepEqual(kept.rows[0], { orders: 2, earned: 1, audit: 1 });
      // Removed: contacts, member phone, staff names; each with evidence that holds no value.
      const text = async (sql) =>
        (await admin.query(sql, [A.brandReference])).rows.map((row) => JSON.stringify(row)).join();
      const remaining = await text(
        "SELECT snapshot_json FROM rms_ordering.checkout_details_record WHERE brand_id=$1",
      );
      assert.equal(remaining.includes(A.phone), false);
      assert.equal(remaining.includes("@example.com"), false);
      const redactions = await admin.query(
        "SELECT policy_code,removed_by_actor_id::text AS actor FROM rms_ordering.checkout_contact_redaction WHERE brand_id=$1",
        [A.brandReference],
      );
      assert.deepEqual(
        redactions.rows,
        A.stores.map(() => ({
          policy_code: "MERCHANT_RETIRED",
          actor: MERCHANT_DATA_OPERATOR_ACTOR,
        })),
      );
      assert.equal(
        (
          await admin.query("SELECT 1 FROM rms_loyalty.loyalty_member_contact WHERE brand_id=$1", [
            A.brandReference,
          ])
        ).rows.length,
        0,
      );
      const account = await admin.query(
        "SELECT a.status,a.available_points,(SELECT reason_code FROM rms_loyalty.loyalty_points_transaction t WHERE t.account_id=a.account_id AND t.type='Expire') AS expired FROM rms_loyalty.loyalty_account a WHERE brand_id=$1",
        [A.brandReference],
      );
      assert.deepEqual(account.rows, [
        { status: "Closed", available_points: "0", expired: "LEFT_PROGRAM" },
      ]);
      const names = await admin.query(
        "SELECT DISTINCT display_name FROM bop_membership.member_profile_version WHERE brand_id=$1",
        [A.brandReference],
      );
      assert.deepEqual(names.rows, [{ display_name: "已删除的员工" }]);
      const access = await admin.query(
        "SELECT (SELECT array_agg(DISTINCT status) FROM bop_identity.store_sign_in_device WHERE brand_id=$1) AS tablets,(SELECT array_agg(DISTINCT status) FROM bop_identity.staff_pin_credential WHERE brand_id=$1 AND pin_hash IS NULL) AS pins,(SELECT array_agg(DISTINCT status) FROM bop_identity.store_staff_invitation WHERE brand_id=$1) AS invitations,(SELECT array_agg(DISTINCT status) FROM bop_identity.guest_session WHERE brand_id=$1) AS guests,(SELECT array_agg(DISTINCT lifecycle) FROM bop_membership.membership WHERE brand_id=$1) AS memberships,(SELECT lifecycle FROM bop_tenant.brand WHERE brand_id=$1) AS brand,(SELECT array_agg(DISTINCT lifecycle) FROM bop_tenant.store WHERE brand_id=$1) AS stores",
        [A.brandReference],
      );
      assert.deepEqual(access.rows[0], {
        tablets: ["Revoked"],
        pins: ["Reset"],
        invitations: ["Revoked"],
        guests: ["Revoked"],
        memberships: ["Ended"],
        brand: "Archived",
        stores: ["Archived"],
      });
      const retiredAudit = await admin.query(
        "SELECT after_summary_json AS after_summary FROM platform_audit.audit_record WHERE brand_id=$1 AND action_code='MERCHANT_RETIRED'",
        [A.brandReference],
      );
      assert.equal(retiredAudit.rows.length, 1);
      assert.equal(retiredAudit.rows[0].after_summary.retentionUntil, retainedUntil);
      assert.equal(
        retiredAudit.rows[0].after_summary.exportManifestSha256,
        exported.manifestSha256,
      );
      assert.equal(JSON.stringify(retiredAudit.rows[0].after_summary).includes(A.phone), false);

      // The retire role holds exactly the listed privileges.
      const granted = await admin.query(
        "SELECT table_schema||'.'||table_name AS t,privilege_type AS p FROM information_schema.role_table_grants WHERE grantee=$1 UNION SELECT table_schema||'.'||table_name,privilege_type FROM information_schema.column_privileges WHERE grantee=$1 ORDER BY 1,2",
        [retireRole],
      );
      const listed = new Set(
        merchantRetireGrants.flatMap(([t, privileges]) =>
          privileges.split(",").map((p) => t + " " + p),
        ),
      );
      for (const row of granted.rows)
        assert.ok(listed.has(row.t + " " + row.p), "listed: " + row.t + " " + row.p);
      // Erasure evidence and profiles stay append-only, even for the retire role.
      for (const sql of [
        "UPDATE bop_membership.member_profile_version SET display_name='Someone' WHERE brand_id=$1",
        "DELETE FROM bop_membership.member_profile_erasure WHERE brand_id=$1",
        "UPDATE bop_tenant.brand SET lifecycle='Active',version=version+1 WHERE brand_id=$1",
      ]) {
        await tool.query("BEGIN");
        try {
          await tool.query(`SET LOCAL ROLE ${retireRole}`);
          await tool.query("SELECT set_config('bop.brand_id',$1,true)", [A.brandReference]);
          await assert.rejects(
            tool.query(sql, [A.brandReference]),
            /append-only|terminal|permission denied/u,
          );
        } finally {
          await tool.query("ROLLBACK");
        }
      }

      // ---- After leaving: each way in is refused, as the pilot API role, and none lands at B.
      // Sign-ins on staff's own devices: the one bound to A ended; the one bound to B, and one
      // not yet bound to any merchant, are as they were.
      assert.deepEqual(await sessionStatus(A.n(0x60)), {
        status: "Revoked",
        reason: "MembershipDisabled",
      });
      assert.deepEqual(await sessionStatus(id(0x3010)), {
        status: "Revoked",
        reason: "MembershipDisabled",
      });
      assert.deepEqual(await sessionStatus(id(0x3011)), { status: "Active", reason: null });
      assert.deepEqual(await sessionStatus(A.n(0x61)), { status: "Active", reason: null });
      assert.deepEqual(await sessionStatus(B.n(0x60)), { status: "Active", reason: null });
      const api = await createPilotApiRole(admin, context, "wp2423_mdr");
      const asApi = async (work) => {
        await tool.query("BEGIN");
        try {
          await tool.query(`SET LOCAL ROLE ${api}`);
          await tool.query("SET LOCAL statement_timeout='30s'");
          return await work({ query: (sql, values = []) => tool.query(sql, [...values]) });
        } finally {
          await tool.query("ROLLBACK");
        }
      };
      const at = new Date().toISOString();
      // Staff sign-in: no current place at A for anyone; the person who also works at B keeps B.
      for (const [m, store, actor, expected] of [
        [A, A.stores[0], A.staff, false],
        [A, A.stores[1], both, false],
        [B, B.stores[0], both, true],
        [B, B.stores[0], A.staff, false],
      ])
        assert.equal(
          await asApi((tx) =>
            isActiveStoreMember(tx, {
              brandReference: m.brandReference,
              storeReference: store.ref,
              actorReference: actor,
              at,
            }),
          ),
          expected,
          `${m.code} ${store.code}`,
        );
      // Store tablet PIN: A's tablet is revoked and refuses a PIN; B's tablet still works.
      const tablet = (store) =>
        asApi((tx) => findStoreSignInDevice(tx, { selectorHash: store.tablet.toString("hex") }));
      assert.equal((await tablet(A.stores[0])).active, false);
      assert.equal((await tablet(B.stores[0])).active, true);
      assert.deepEqual(
        await asApi((tx) =>
          checkStaffPin(
            tx,
            {
              brandReference: A.brandReference,
              storeReference: A.stores[0].ref,
              deviceReference: A.n(0x102),
              actorReference: A.staff,
              eligible: true,
              pin: "135790",
              at,
              attemptReference: id(0x6001),
              auditReference: id(0x6002),
              lockAuditReference: id(0x6003),
            },
            { hash: () => assert.fail("no PIN is read on a revoked tablet") },
            { retentionPolicyCode: "AUDIT_DEFAULT", retentionPolicyVersion: 1 },
          ),
        ),
        { status: "DeviceInactive" },
      );
      // Table code and pickup code, through Dining's QR check: A's are refused; B's still open.
      const kid = "retire-test";
      const keySet = {
        registryVersion: 1,
        registryEvidenceReference: id(0x6010),
        validUntil: ms(Date.now() + 30 * DAY),
        keys: [
          {
            kid,
            algorithm: "ES256",
            state: "Current",
            publicKeyReference: id(0x6011),
            validFrom: ms(Date.now() - 30 * DAY),
            validUntil: ms(Date.now() + 30 * DAY),
            compromisedAt: null,
          },
        ],
      };
      const scan = async (m, store, channel, binding = { m, store }) => {
        const publicStore = binding.m.n(0x70);
        const payload = {
          schemaVersion: 1,
          qrReference: m.n(channel === "DineIn" ? 0x71 : 0x72),
          publicStoreReference: m.n(0x70),
          publicTableReference: channel === "DineIn" ? m.n(0x73) : null,
          channel,
          locale: "zh-CN",
          issuedAt: ms(Date.now() - 3_600_000),
          expiresAt: ms(Date.now() + 7 * DAY),
          revocationVersion: 1,
        };
        const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
        const qrToken = [
          encode({ alg: "ES256", kid, typ: "BOP-QR" }),
          encode(payload),
          randomBytes(64).toString("base64url"),
        ].join(".");
        const window = { validFrom: ms(Date.now() - DAY), validUntil: ms(Date.now() + 8 * DAY) };
        return asApi(async (transaction) => {
          const options = {
            transaction,
            evaluatedAt: new Date().toISOString(),
            binding: {
              tenantReference: binding.m.tenantReference,
              publicStoreReference: publicStore,
              brandReference: binding.m.brandReference,
              storeReference: binding.store.ref,
              lookupEvidenceReference: binding.m.n(0x74),
              ...window,
            },
            // Synthetic current public-purpose approval: the Store's own state decides.
            authorize: async () => true,
            authorizeRegistration: async () => true,
          };
          const registration = {
            payload: { ...payload, publicStoreReference: publicStore },
            state: "Enabled",
            contextEvidenceReference: binding.m.n(0x75),
            ...window,
          };
          const contexts =
            channel === "DineIn"
              ? createConfiguredDiningQrContext({
                  ...options,
                  registration: { ...registration, tableReference: binding.store.table },
                })
              : createConfiguredPickupQrContext({ ...options, registration });
          const service = createQrTableContextService({
            keys: { load: async () => keySet },
            // The signature is not what is tested here; the Store's own state is.
            verifier: { verify: async () => "Verified" },
            contexts,
            telemetry: { record: () => undefined },
          });
          return (
            await service.resolveQrTableContext({
              qrToken,
              evaluatedAt: new Date().toISOString(),
              purpose: "CustomerEntry",
            })
          ).status;
        });
      };
      for (const channel of ["DineIn", "Pickup"]) {
        assert.equal(await scan(A, A.stores[0], channel), "QrUnavailable", "A " + channel);
        assert.equal(await scan(B, B.stores[0], channel), "Verified", "B " + channel);
        // A's code read against B's Store is never B's.
        assert.equal(
          await scan(A, A.stores[0], channel, { m: B, store: B.stores[0] }),
          "QrUnavailable",
          "A's " + channel + " code at B",
        );
      }
      // Staff (or BOP support) reading a kept order see why its contact is gone.
      assert.deepEqual(
        await asApi((tx) =>
          loadOrderPickupContact(
            tx,
            { brandReference: A.brandReference, storeReference: A.stores[0].ref },
            A.order,
          ),
        ),
        { status: "Removed", removedAt: ms(now), because: "MerchantRetired" },
      );

      // ---- Again: already retired, nothing written.
      const again = await retire({ apply: true, confirm: A.code, now: () => now + 1000 });
      assert.equal(again.status, "AlreadyRetired");
      assert.deepEqual(await fingerprint(admin, tables, A), A3);

      // ---- Kept records can still be exported (e.g. for a CRA review), without the contacts.
      const later = await exportMerchantData({
        ...common,
        role: exportRole,
        merchant: merchantA,
        key,
        out,
        reason: "TEST: records request",
        now: () => now + 2000,
      });
      const laterFile = path.join(out, "later.tar");
      await decryptFile(later.archive, laterFile, key, path.basename(later.archive, ".enc"));
      const laterArchive = await readArchive(laterFile);
      const laterText = [...laterArchive.values()].map((bytes) => bytes.toString("utf8")).join();
      assert.equal(laterText.includes(A.phone), false);
      assert.ok(laterText.includes(A.order));
      assert.deepEqual(await fingerprint(admin, tables, B), B0);
    } finally {
      await rm(out, { recursive: true, force: true });
      await tool.end();
      await admin.end();
    }
  });
});
