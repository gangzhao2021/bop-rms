import assert from "node:assert/strict";
import pg from "pg";
import { it, vi } from "vitest";
import { kdsOperatorProfileAllows } from "../../../apps/api/src/merchant-kds-operator-profile.ts";
import { createMerchantWorkforcePermissionSource } from "../../../apps/api/src/merchant-workforce-authority-source.ts";
import {
  createMerchantRoleAdministration,
  MerchantRoleAdministrationError,
} from "../../../apps/api/src/merchant-role-administration.ts";
import { createInternalRefundWorkforceContext } from "../../../tooling/environment/pilot-refund-workforce.mjs";
import { createIdentityActor } from "../../bop/identity/src/index.ts";
import {
  createPostgresCurrentMembershipSource,
  resolveActiveMembership,
} from "../../bop/membership/src/index.ts";
import {
  brandRoleTemplateActions,
  createPostgresCurrentPermissionPolicySource,
} from "../../bop/permission/src/index.ts";
import { createBrand, createStore, createTenantContext } from "../../bop/tenant/src/index.ts";
import { withIsolatedDatabase } from "../test-support/isolated-database.mjs";
import {
  createPilotApiRole,
  dbNow,
  seedSoleOperatorSetting,
  seedStepUp,
} from "../test-support/sole-operator-brand-gate.mjs";
import {
  openSyntheticBrandRoles,
  openSyntheticStoreRoles,
  upgradeSyntheticBrandRoles,
} from "../test-support/store-role-provisioning.mjs";

// Only the browser-session lookup is a test double: the cookie names which synthetic staff member
// is signed in at which Store (and, for Brand actions, that person's Brand). Organization,
// Membership, roles, permissions, MFA and the role pages are the real code over real rows, run as a
// restricted NOBYPASSRLS role holding exactly the rendered pilot API grants.
const signedIn = vi.hoisted(() => ({ scopeFor: null, brandScopeFor: null }));
vi.mock("../../../apps/api/src/merchant-store-scope.ts", () => ({
  createMerchantStoreScope: () => async (tx, cookie, action) =>
    signedIn.scopeFor(tx, cookie, action),
}));
vi.mock("../../../apps/api/src/merchant-brand-scope.ts", () => ({
  createMerchantBrandScope: () => async (tx, cookie) => signedIn.brandScopeFor(tx, cookie),
}));

const { Client } = pg;
const id = (n) => "0190a7f1-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const [tenant, brandA, storeA1, storeA2, brandB, storeB1, ana, olive, lee, bob] = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
].map(id);
const operator = id(20),
  approver = id(21);
let references = 0xd000;
const fresh = () =>
  Date.now()
    .toString(16)
    .padStart(12, "0")
    .replace(/^(.{8})(.{4})$/u, "$1-$2") +
  "-7000-8000-" +
  (references++).toString(16).padStart(12, "0");

/**
 * WP-2423 item 19 (DEC-BRAND-ROLE-EDITING): a Brand Owner edits the Brand's roles from the Roles
 * page — the Recipe Developer preset becomes the Brand's own version (approved alone while the
 * Brand runs alone, at the Brand gate), applies at every Store of the Brand, and survives a BOP
 * Brand role upgrade; once a second Brand Owner joins, the two-person rule is back. A Store Owner
 * (every role power at the Store) reads the Brand's roles but can never change, approve or decline
 * anything on them. Another merchant's Brand Owner never reads or touches this Brand's roles, and
 * the restricted role never shows one Brand's rows to the other.
 */
it("brand roles: edited by the Brand Owner at Brand scope, read-only to Store roles, isolated per merchant", async () => {
  await withIsolatedDatabase({ caseId: "wp2423_brand_roles" }, async (context) => {
    const admin = new Client(context.clientConfig);
    await admin.connect();
    try {
      let sequence = 0x1000;
      const next = () => id(++sequence);
      const role = await createPilotApiRole(admin, context, "wp2423_bre");
      const base = Date.parse(await dbNow(admin));
      const from = new Date(base - 3 * 3600_000).toISOString();
      const brandFacts = {},
        storeFacts = {};
      for (const [brand, code, stores] of [
        [brandA, "NOODLE", [storeA1, storeA2]],
        [brandB, "DUMPLING", [storeB1]],
      ]) {
        await admin.query(
          "INSERT INTO bop_tenant.brand VALUES ($1,$2,$3,'en-CA','CAD','Active',1,$4,$4)",
          [brand, code, code + " Brand", from],
        );
        brandFacts[brand] = createBrand({
          brandReference: brand,
          code,
          displayName: code + " Brand",
          defaultLocale: "en-CA",
          currencyCode: "CAD",
          lifecycle: "Active",
          version: 1,
          createdAt: from,
          updatedAt: from,
        });
        for (const [index, store] of stores.entries()) {
          const storeCode = code + "_" + (index + 1);
          await admin.query(
            "INSERT INTO bop_tenant.store VALUES ($1,$2,$3,$3,'America/Toronto','en-CA','CAD','Active',1,$4,$4)",
            [store, brand, storeCode, from],
          );
          storeFacts[store] = createStore({
            storeReference: store,
            brandReference: brand,
            code: storeCode,
            displayName: storeCode,
            timeZone: "America/Toronto",
            locale: "en-CA",
            currencyCode: "CAD",
            lifecycle: "Active",
            version: 1,
            createdAt: from,
            updatedAt: from,
          });
        }
      }
      // Brand A: Ana owns the Brand (both Stores), Olive owns Store 1 only, Lee works at Store 1.
      // Brand B (another merchant): Bob owns it.
      const people = {
        [ana]: { name: "Ana", brand: brandA, stores: [storeA1, storeA2] },
        [olive]: { name: "Olive", brand: brandA, stores: [storeA1] },
        [lee]: { name: "Lee", brand: brandA, stores: [storeA1] },
        [bob]: { name: "Bob", brand: brandB, stores: [storeB1] },
      };
      const members = new Map();
      for (const [actor, person] of Object.entries(people)) {
        const membership = next();
        const assignments = {};
        await admin.query(
          "INSERT INTO bop_membership.membership(membership_id,actor_id,brand_id,workforce_relationship_reference,lifecycle,effective_from,effective_until,version,created_at,updated_at) VALUES($1,$2,$3,$4,'Active',$5,NULL,1,$5,$5)",
          [membership, actor, person.brand, next(), from],
        );
        for (const store of person.stores) {
          assignments[store] = next();
          await admin.query(
            "INSERT INTO bop_membership.store_assignment(assignment_id,membership_id,actor_id,brand_id,store_id,lifecycle,effective_from,effective_until,version,created_at,updated_at) VALUES($1,$2,$3,$4,$5,'Active',$6,NULL,1,$6,$6)",
            [assignments[store], membership, actor, person.brand, store, from],
          );
        }
        await admin.query(
          "INSERT INTO bop_membership.member_profile_version (membership_id,version,brand_id,actor_id,display_name,operation_id,changed_by,changed_at,data_classification) VALUES ($1,1,$2,$3,$4,$5,$3,$6,'PersonalData')",
          [membership, person.brand, actor, person.name, next(), from],
        );
        await admin.query(
          "INSERT INTO bop_identity.workforce_mfa_status (actor_id,status,provider_evidence_id,verified_at,reset_at,version) VALUES ($1,'TotpVerified',$2,$3,NULL,1)",
          [actor, next(), new Date(base - 2 * 3600_000).toISOString()],
        );
        members.set(actor, { membership, assignments });
      }
      const storeOwner = (actor, store) => ({
        actorReference: actor,
        membershipReference: members.get(actor).membership,
        storeAssignmentReference: members.get(actor).assignments[store],
      });
      const opening = { tenant, operator, approver, at: from, next };
      await openSyntheticStoreRoles(admin, {
        ...opening,
        brand: brandA,
        store: storeA1,
        owner: storeOwner(olive, storeA1),
      });
      await openSyntheticStoreRoles(admin, { ...opening, brand: brandA, store: storeA2 });
      await openSyntheticStoreRoles(admin, { ...opening, brand: brandB, store: storeB1 });
      for (const [brand, actor] of [
        [brandA, ana],
        [brandB, bob],
      ])
        await openSyntheticBrandRoles(admin, {
          ...opening,
          brand,
          owner: { actorReference: actor, membershipReference: members.get(actor).membership },
        });
      const brandRoleId = async (brand, code) =>
        (
          await admin.query(
            "SELECT role_id::text id FROM bop_permission.role WHERE brand_id=$1 AND store_id IS NULL AND role_code=$2",
            [brand, code],
          )
        ).rows[0].id;
      const developer = await brandRoleId(brandA, "recipe_developer"),
        reviewer = await brandRoleId(brandA, "recipe_reviewer"),
        brandOwnerRole = await brandRoleId(brandA, "brand_owner"),
        developerB = await brandRoleId(brandB, "recipe_developer");

      // ── The role pages composed as the pilot composes them, run as the restricted API role.
      const transactions = {
        async run(work) {
          const client = new Client(context.clientConfig);
          await client.connect();
          try {
            await client.query("BEGIN");
            await client.query("SET LOCAL ROLE " + role);
            await client.query("SET LOCAL lock_timeout='20s'");
            await client.query("SET LOCAL statement_timeout='30s'");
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
      };
      const currentActor = async (_tx, reference, authenticatedAt) =>
        createIdentityActor({
          actorType: "User",
          actorReference: reference,
          accountKind: "Workforce",
          status: "Active",
          authenticationMethod: "Oidc",
          verificationLevel: "SingleFactor",
          authenticatedAt,
          recentMfaAt: null,
        });
      const cookies = {
        ana: [ana, storeA1],
        anaA2: [ana, storeA2],
        olive: [olive, storeA1],
        lee: [lee, storeA1],
        bob: [bob, storeB1],
      };
      const sessionOf = (cookie) => id(0x800 + Object.keys(cookies).indexOf(cookie));
      signedIn.scopeFor = async (tx, cookie, action) => {
        const [actorReference, store] = cookies[cookie];
        const brand = people[actorReference].brand;
        const actor = await currentActor(tx, actorReference, from);
        const decide = async (requested) => {
          try {
            const at = new Date().toISOString();
            return (
              await createMerchantWorkforcePermissionSource({
                resolveContext: async () => ({
                  tenantReference: tenant,
                  context: createTenantContext(actor, brandFacts[brand], storeFacts[store], at),
                }),
              })(tx, {
                tenantReference: tenant,
                brandReference: brand,
                storeReference: store,
                actorReference,
                observedAt: at,
                permissionCode: requested,
              })
            ).decision;
          } catch {
            return null;
          }
        };
        return {
          selected: { tenantReference: tenant },
          context: createTenantContext(
            actor,
            brandFacts[brand],
            storeFacts[store],
            new Date().toISOString(),
          ),
          store: storeFacts[store],
          actorReference,
          sessionReference: sessionOf(cookie),
          allowed: async () => (await decide(action))?.effect === "Allow",
          authorizeAction: decide,
          authorizeActions: async (actions) => {
            if (actions.length < 1 || actions.length > 15)
              throw new Error("STORE_SERVICE_PERMISSION_DENIED");
            return new Map(
              await Promise.all(actions.map(async (item) => [item, await decide(item)])),
            );
          },
          kdsOperatorProfileAllows: (requested) =>
            kdsOperatorProfileAllows({ policy: { code: "WorkforceStandard" } }, requested),
        };
      };
      // The Brand scope as merchant-brand-scope.ts decides it: the person's Brand Membership and
      // Brand-level roles only (no Store assignment), so a Store grant never answers for it.
      signedIn.brandScopeFor = async (tx, cookie) => {
        const [actorReference, store] = cookies[cookie];
        const brand = people[actorReference].brand;
        return {
          authorizeAction: async (action) => {
            try {
              const at = new Date().toISOString();
              const actor = await currentActor(tx, actorReference, from);
              const memberships = createPostgresCurrentMembershipSource(
                tx,
                createTenantContext(actor, brandFacts[brand], storeFacts[store], at),
              );
              const membership = resolveActiveMembership(
                await memberships.findMemberships(actorReference, brand),
                actorReference,
                brand,
                at,
              );
              const decision = await createPostgresCurrentPermissionPolicySource(tx).authorize({
                tenantContext: createTenantContext(actor, brandFacts[brand], null, at),
                membership,
                storeAssignment: null,
                action,
              });
              return decision.scopeKind === "Brand" ? decision : null;
            } catch {
              return null;
            }
          },
        };
      };
      const roles = createMerchantRoleAdministration({
        persistence: { transactions, now: () => new Date().toISOString() },
        authentication: {
          authorize: async (input) => ({ sessionReference: sessionOf(input.sessionCookie) }),
        },
        references: { next: fresh },
        soleOperator: {
          resolveContext: (tx, scope) =>
            createInternalRefundWorkforceContext({
              expected: {
                tenantReference: tenant,
                brandReference: String(scope.context.brand.brandReference),
                storeReference: String(scope.store.storeReference),
              },
              persistence: { currentActor },
              sessionActorReference: String(scope.actorReference),
              sessionContext: async () => scope.context,
              current: async (t) => t === tx && (await scope.allowed()),
              permissions: ["identity.role.approve"],
            }),
        },
      });
      const as = (who) => ({ sessionCookie: who, csrf: "synthetic-csrf" });
      const detail = async (who, roleReference) =>
        (await roles.detail({ ...as(who), roleReference })).roles[0];
      const send = async (who, operation, roleReference, extra = {}) => {
        const current =
          extra.expectedVersion !== undefined
            ? { version: extra.expectedVersion }
            : await detail(who, roleReference);
        return roles.command({
          ...as(who),
          body: {
            operation,
            roleReference,
            expectedVersion: current.version,
            operationReference: extra.operationReference ?? fresh(),
            reasonCode: "ROLE_ADMIN_CHANGE",
            draft: extra.draft ?? null,
            ...(operation === "ApproveAlone" ? { confirmed: true } : {}),
          },
        });
      };
      const refused = (code) => (error) => {
        assert.ok(error instanceof MerchantRoleAdministrationError, String(error));
        assert.equal(error.code, code);
        return true;
      };
      const asApi = async (brand, store, work) => {
        const client = new Client(context.clientConfig);
        await client.connect();
        try {
          await client.query("BEGIN");
          await client.query("SET LOCAL ROLE " + role);
          await client.query(
            "SELECT set_config('bop.brand_id',$1,true),set_config('bop.store_id',$2,true)",
            [brand, store],
          );
          return await work(client);
        } finally {
          await client.query("ROLLBACK").catch(() => undefined);
          await client.end();
        }
      };
      const brandGrants = (roleReference) =>
        asApi(brandA, storeA2, async (client) =>
          (
            await client.query(
              `SELECT d.action_code FROM bop_permission.permission_grant g JOIN bop_permission.permission_definition d ON d.permission_id=g.permission_id
               WHERE g.role_id=$1 AND g.lifecycle='Active' AND g.store_id IS NULL ORDER BY d.action_code COLLATE "C"`,
              [roleReference],
            )
          ).rows.map((row) => row.action_code),
        );

      // ── (a) The Roles page: Ana may change the Brand's presets (not her own Brand Owner role);
      // Olive owns Store 1 and holds every role power there, yet the Brand's roles are read-only.
      const developerActions = (await detail("ana", developer)).permissions;
      assert.deepEqual(
        developerActions,
        [...brandRoleTemplateActions("recipe-developer")]
          .filter((code) => developerActions.includes(code))
          .sort(),
      );
      let item = await detail("ana", developer);
      assert.equal(item.scope, "Brand");
      assert.deepEqual(item.operations, ["Revise", "Deactivate", "Duplicate"]);
      assert.deepEqual((await detail("ana", brandOwnerRole)).operations, ["Duplicate"]);
      const oliveList = (await roles.list(as("olive"))).roles;
      assert.ok(oliveList.some((row) => row.scope === "Brand"));
      for (const row of oliveList.filter((entry) => entry.scope === "Brand"))
        assert.deepEqual([row.name, row.operations], [row.name, []]);
      const storeRole = oliveList.find(
        (row) => row.scope === "Store" && row.kind === "Preset" && !row.locked,
      );
      assert.ok(storeRole.operations.includes("Revise"));

      // Olive (Store Owner) is refused every change to a Brand role; nothing is written.
      const draft = {
        displayName: "Recipe Writer",
        description: "Writes recipes and reads their stock history",
        actions: [...developerActions, "inventory.item.history.read"].sort(),
      };
      await assert.rejects(
        send("olive", "Revise", developer, { draft }),
        refused("PermissionDenied"),
      );
      await assert.rejects(
        send("olive", "Duplicate", developer, { draft: { ...draft, displayName: "Copy" } }),
        refused("PermissionDenied"),
      );
      assert.equal((await detail("ana", developer)).change, null);

      // ── (b) Ana changes Recipe Developer; staff keep the old one while it waits. Her name check
      // covers the Brand's roles and this Store's (a Store role's name is taken too).
      await assert.rejects(
        send("ana", "Revise", developer, {
          draft: { ...draft, displayName: storeRole.name },
        }),
        refused("NameTaken"),
      );
      await send("ana", "Revise", developer, { draft });
      item = await detail("ana", developer);
      assert.deepEqual(
        [item.name, item.change.status, item.change.added],
        ["Recipe Developer", "Draft", ["inventory.item.history.read"]],
      );
      await send("ana", "Submit", developer);
      // Olive cannot approve or decline a Brand role's change; it never waits for her.
      await assert.rejects(send("olive", "Approve", developer), refused("PermissionDenied"));
      await assert.rejects(send("olive", "Reject", developer), refused("PermissionDenied"));
      assert.deepEqual((await roles.waiting(as("olive"))).changes, []);

      // ── (c) Sole operator at the Brand gate: off, then On with a fresh second factor. Olive's
      // Store-level approval power does not count against Ana (she cannot approve Brand roles).
      await assert.rejects(
        send("ana", "ApproveAlone", developer),
        refused("SoleOperatorNotInEffect"),
      );
      await seedSoleOperatorSetting(admin, {
        id,
        n: 0x2000,
        tenantReference: tenant,
        brandReference: brandA,
        actorReference: ana,
        state: "On",
        version: 1,
      });
      await seedStepUp(admin, {
        id,
        n: 0x2100,
        brandReference: brandA,
        storeReference: storeA1,
        actorReference: ana,
        ageMs: 60_000,
      });
      assert.deepEqual(
        (await roles.waiting(as("ana"))).changes.map((change) => [change.name, change.action]),
        [["Recipe Developer", "ApproveAlone"]],
      );
      await send("ana", "ApproveAlone", developer);
      await send("ana", "Activate", developer);
      item = await detail("ana", developer);
      assert.deepEqual([item.kind, item.name, item.change], ["YourVersion", "Recipe Writer", null]);
      assert.ok((await brandGrants(developer)).includes("inventory.item.history.read"));
      // It applies at every Store of the Brand.
      assert.equal((await detail("anaA2", developer)).name, "Recipe Writer");
      const marks = await admin.query(
        "SELECT store_id::text store,actor_id::text actor FROM bop_permission.role_administration_sole_operator_approval",
      );
      assert.deepEqual(marks.rows, [{ store: null, actor: ana }]);
      const audits = await admin.query(
        "SELECT action_code,store_id::text store,actor_reference::text actor FROM platform_audit.audit_record WHERE target_id=$1 AND action_code LIKE 'ROLE_ADMIN_%' ORDER BY occurred_at,action_code",
        [developer],
      );
      assert.deepEqual(
        audits.rows.map((row) => [row.action_code, row.store, row.actor]),
        [
          ["ROLE_ADMIN_REVISE", null, ana],
          ["ROLE_ADMIN_SUBMIT", null, ana],
          ["ROLE_ADMIN_APPROVEALONE", null, ana],
          ["ROLE_ADMIN_ACTIVATE", null, ana],
        ],
      );

      // ── (d) A BOP Brand role upgrade keeps the Brand's own version (it used to refuse the whole
      // upgrade once a Brand preset was no longer BOP's).
      const upgraded = await upgradeSyntheticBrandRoles(admin, { ...opening, brand: brandA });
      assert.equal(upgraded.status, "Applied");
      assert.equal(upgraded.customizedRoleCount, 1);
      item = await detail("ana", developer);
      assert.deepEqual([item.kind, item.name], ["YourVersion", "Recipe Writer"]);
      assert.ok((await brandGrants(developer)).includes("inventory.item.history.read"));

      // ── (e) A BOP preset update offered on the Brand's own version; "keep mine" is the Brand's.
      const template = (await detail("ana", reviewer)).permissions;
      const olderPreset = template.filter((code) => code !== "catalog.allergen.read");
      {
        // The preset as an earlier catalog had it (test set-up: a System version as BOP writes one).
        const head = (
          await admin.query(
            "SELECT * FROM bop_permission.role_administration_version WHERE role_id=$1 ORDER BY version DESC LIMIT 1",
            [reviewer],
          )
        ).rows[0];
        const version = Number(head.version) + 1;
        await admin.query(
          `INSERT INTO bop_permission.role_administration_version(administration_reference,role_id,version,brand_id,store_id,role_code,display_name,description,
             role_type,lifecycle,source_policy_version,authored_by_reference,submitted_by_reference,approved_by_reference,decision_evidence_reference,reason_code,changed_at,data_classification)
           VALUES($1,$2,$3,$4,NULL,$5,$6,$7,'System','Active',$8,$9,$9,$10,$11,'BRAND_ROLE_TEMPLATE_UPGRADE',now(),'ConfigurationMetadata')`,
          [
            head.administration_reference,
            reviewer,
            version,
            brandA,
            head.role_code,
            head.display_name,
            head.description,
            head.source_policy_version,
            operator,
            approver,
            next(),
          ],
        );
        for (const row of (
          await admin.query(
            "SELECT action_code,permission_id::text id FROM bop_permission.permission_definition WHERE action_code=ANY($1::text[])",
            [olderPreset],
          )
        ).rows)
          await admin.query(
            `INSERT INTO bop_permission.role_administration_permission(selection_reference,brand_id,store_id,administration_reference,administration_version,
               permission_id,action_code,group_code,high_risk,dependency_actions,data_classification)
             VALUES($1,$2,NULL,$3,$4,$5,$6,$7,false,'[]','ConfigurationMetadata')`,
            [
              next(),
              brandA,
              head.administration_reference,
              version,
              row.id,
              row.action_code,
              row.action_code.split(".")[0],
            ],
          );
      }
      // Lee becomes a second Brand Owner: the two-person rule is back at the Brand gate.
      await admin.query(
        "INSERT INTO bop_permission.role_assignment VALUES ($1,$2,$3,NULL,$4,$5,NULL,'Active',$6,NULL,1,$6,$6)",
        [next(), brandOwnerRole, members.get(lee).membership, lee, brandA, from],
      );
      await send("ana", "Revise", reviewer, {
        draft: {
          displayName: "Tasting Panel",
          description: "Reviews recipes before they are published",
          actions: olderPreset,
        },
      });
      await send("ana", "Submit", reviewer);
      await assert.rejects(
        send("ana", "ApproveAlone", reviewer),
        refused("SoleOperatorNotInEffect"),
      );
      item = await detail("ana", reviewer);
      assert.deepEqual(item.change.approval.soleOperator.otherApprovers, [{ displayName: "Lee" }]);
      assert.deepEqual(
        (await roles.waiting(as("lee"))).changes.map((change) => [change.name, change.action]),
        [["Recipe Reviewer", "Approve"]],
      );
      await assert.rejects(send("olive", "Approve", reviewer), refused("PermissionDenied"));
      await send("lee", "Approve", reviewer);
      await assert.rejects(send("olive", "Activate", reviewer), refused("PermissionDenied"));
      await send("ana", "Activate", reviewer);
      item = await detail("ana", reviewer);
      assert.deepEqual(
        [item.kind, item.name, item.presetUpdate],
        ["YourVersion", "Tasting Panel", { added: ["catalog.allergen.read"], removed: [] }],
      );
      // Olive never sees the offer and cannot decline it.
      assert.equal((await detail("olive", reviewer)).presetUpdate, null);
      const keepMine = {
        roleReference: reviewer,
        expectedVersion: item.version,
        operationReference: fresh(),
        kind: "Add",
        actions: ["catalog.allergen.read"],
      };
      await assert.rejects(
        roles.declineOffer({ ...as("olive"), body: { ...keepMine, operationReference: fresh() } }),
        refused("PermissionDenied"),
      );
      assert.equal((await roles.declineOffer({ ...as("ana"), body: keepMine })).status, "Recorded");
      // Declined for the Brand: not offered again at either Store.
      assert.equal((await detail("ana", reviewer)).presetUpdate, null);
      assert.equal((await detail("anaA2", reviewer)).presetUpdate, null);
      const declines = await admin.query(
        "SELECT brand_id::text brand,store_id::text store,actor_id::text actor FROM bop_permission.role_preset_offer_decision",
      );
      assert.deepEqual(declines.rows, [{ brand: brandA, store: null, actor: ana }]);
      await assert.rejects(
        admin.query("UPDATE bop_permission.role_preset_offer_decision SET decision='Declined'"),
        (error) => error.code === "55000",
      );

      // ── (f) Another merchant: Bob owns Brand B. He never reads or changes Brand A's roles, and
      // Brand A's changes never reach his Brand; he edits his own Brand's roles.
      await assert.rejects(detail("bob", developer), refused("NotFound"));
      await assert.rejects(
        send("bob", "Revise", developer, { expectedVersion: item.version, draft }),
        refused("NotFound"),
      );
      const bobList = (await roles.list(as("bob"))).roles;
      assert.ok(!bobList.some((row) => row.roleReference === developer));
      assert.ok(!bobList.some((row) => ["Recipe Writer", "Tasting Panel"].includes(row.name)));
      const bobDeveloper = bobList.find((row) => row.roleReference === developerB);
      assert.deepEqual(
        [bobDeveloper.name, bobDeveloper.operations],
        ["Recipe Developer", ["Revise", "Deactivate", "Duplicate"]],
      );
      assert.deepEqual((await roles.waiting(as("bob"))).changes, []);
      // Ana, signed in at Brand A, never reaches Brand B's role either.
      await assert.rejects(detail("ana", developerB), refused("NotFound"));
      // Row security as the restricted role: Brand B's scope reads none of Brand A's rows.
      const leaked = await asApi(
        brandB,
        storeB1,
        async (client) =>
          (
            await client.query(
              `SELECT (SELECT count(*)::int FROM bop_permission.role_preset_offer_decision) declines,
                    (SELECT count(*)::int FROM bop_permission.role_administration_version WHERE brand_id=$1) versions,
                    (SELECT count(*)::int FROM bop_permission.role_administration_sole_operator_approval) marks`,
              [brandA],
            )
          ).rows[0],
      );
      assert.deepEqual(leaked, { declines: 0, versions: 0, marks: 0 });
      // And the restricted role cannot write a Brand A row from Brand B's scope.
      const reviewerAdministration = (
        await admin.query(
          "SELECT administration_reference::text ref FROM bop_permission.role_administration_version WHERE role_id=$1 AND version=1",
          [reviewer],
        )
      ).rows[0].ref;
      await assert.rejects(
        asApi(brandB, storeB1, (client) =>
          client.query(
            `INSERT INTO bop_permission.role_preset_offer_decision(decision_id,brand_id,store_id,role_id,administration_reference,preset_version,
               catalog_version,offer_kind,action_code,decision,actor_id,operation_reference,decided_at,audit_id,data_classification)
             SELECT $1,brand_id,NULL,role_id,administration_reference,preset_version,catalog_version,'Remove',action_code,'Declined',actor_id,$2,now(),$3,'ConfigurationMetadata'
             FROM (VALUES ($4::uuid,$5::uuid,$6::uuid,1::bigint,1,'recipe.read',$7::uuid)) AS t(brand_id,role_id,administration_reference,preset_version,catalog_version,action_code,actor_id)`,
            [fresh(), fresh(), fresh(), brandA, reviewer, reviewerAdministration, bob],
          ),
        ),
        (error) => error.code === "42501",
      );

      // ── (g) Batch 80 (v15 b79 live): a change to the description alone says so on Approvals,
      // and that it is a Brand role, never just "adds 0, removes 0".
      await send("ana", "Revise", reviewer, {
        draft: {
          displayName: "Tasting Panel",
          description: "Tastes every new recipe before it is published",
          actions: olderPreset,
        },
      });
      await send("ana", "Submit", reviewer);
      assert.deepEqual(
        (await roles.waiting(as("lee"))).changes.map((change) => [
          change.name,
          change.action,
          change.scope,
          change.added,
          change.removed,
          change.nameChanged,
          change.descriptionChanged,
        ]),
        [["Tasting Panel", "Approve", "Brand", 0, 0, false, true]],
      );
    } finally {
      await admin.end().catch(() => undefined);
    }
  });
});
