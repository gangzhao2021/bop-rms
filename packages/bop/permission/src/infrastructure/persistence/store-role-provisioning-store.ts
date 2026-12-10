import { appendAuditRecordInTransaction, appendPlatformAuditRecordInTransaction } from "@bop/audit";
import {
  storePermissionCatalogVersion,
  storeRoleTemplateCodes,
  storeRoleTemplateProfiles,
  type StoreRoleTemplateCode,
} from "../../catalog/store-permission-catalog.js";
import {
  parseStoreRoleProvisioningPlan,
  storeRoleProvisioningPlanDigest,
  StoreRoleProvisioningError,
  verifyStoreRoleProvisioningApproval,
  type StoreRoleProvisioningApproval,
} from "../../contracts/store-role-provisioning.js";
import { permissionCatalogDigest } from "./permission-catalog-synchronizer.js";
import {
  templateRolesSql as storeTemplateRolesSql,
  writeTemplateRoles,
} from "./template-role-upgrade.js";

export interface StoreRoleProvisioningTransaction {
  query(
    sql: string,
    values: readonly unknown[],
  ): Promise<{ readonly rows: readonly Record<string, unknown>[] }>;
}
export interface StoreRoleProvisioningOptions {
  readonly clock: { now(): string };
  /** Reads the signed approval and the current approver trust; called again before COMMIT. */
  readonly readApprovalMaterial: () => Promise<{
    readonly approval: unknown;
    readonly trust: unknown;
  }>;
  /** Tenant owner's public confirmation that the Store belongs to the Brand and can be opened. */
  readonly storeScope: {
    confirm(
      tx: StoreRoleProvisioningTransaction,
      scope: { readonly brandReference: string; readonly storeReference: string },
    ): Promise<boolean>;
  };
  /** Membership owner's public confirmation that the initial Owner is an Active Store member. */
  readonly memberScope: {
    confirm(
      tx: StoreRoleProvisioningTransaction,
      scope: {
        readonly brandReference: string;
        readonly storeReference: string;
        readonly actorReference: string;
        readonly membershipReference: string;
        readonly storeAssignmentReference: string;
        readonly at: string;
      },
    ): Promise<boolean>;
  };
  readonly nextReference: () => string;
}
export interface StoreRoleProvisioningResult {
  readonly status: "Applied" | "AlreadyApplied";
  readonly planDigest: string;
  readonly catalogVersion: number;
  readonly roleCount: number;
  readonly grantCount: number;
  readonly addedCount: number;
  readonly revokedCount: number;
  readonly policyVersion: number;
  /** WP-2423 role presets: presets this Store keeps its own version of (left untouched). */
  readonly customizedRoleCount?: number;
  /** Presets that had a change waiting: withdrawn, upgraded, and sent back to its author. */
  readonly rebasedRoleCount?: number;
  /**
   * A Store's own versions of presets that held a permission BOP no longer offers: each gets a
   * recorded new version without it (its grant revoked), shown on the Roles page.
   */
  readonly retiredFromCustomCount?: number;
}
export { currentCatalogSelection, rolePermissionRetiredReason } from "./template-role-upgrade.js";

const conflict = (): never => {
  throw new StoreRoleProvisioningError("STORE_ROLE_PROVISIONING_CONFLICT");
};
const scopeSql =
  "SELECT set_config('bop.tenant_id',$1,true),set_config('bop.brand_id',$2,true),set_config('bop.store_id',$3,true)";
const templateRolesSql = storeTemplateRolesSql("Store");

/**
 * Owner-repository read for the release tool: the Store's latest provisioned catalog version and its
 * existing template roles, so an upgrade plan keeps their references.
 */
export async function readStoreTemplateRoles(
  tx: StoreRoleProvisioningTransaction,
  scope: {
    readonly tenantReference: string;
    readonly brandReference: string;
    readonly storeReference: string;
  },
): Promise<{
  readonly latestCatalogVersion: number | null;
  readonly roles: Partial<
    Record<
      StoreRoleTemplateCode,
      { readonly roleReference: string; readonly administrationReference: string }
    >
  >;
}> {
  await tx.query(scopeSql, [scope.tenantReference, scope.brandReference, scope.storeReference]);
  const latest = (
    await tx.query(
      "SELECT max(catalog_version)::int v FROM bop_permission.store_role_provisioning WHERE brand_id=$1 AND store_id=$2",
      [scope.brandReference, scope.storeReference],
    )
  ).rows[0]?.v;
  const rows = (
    await tx.query(templateRolesSql, [
      scope.brandReference,
      scope.storeReference,
      storeRoleTemplateCodes.map((template) => storeRoleTemplateProfiles[template].roleCode),
    ])
  ).rows;
  const roles: Partial<
    Record<StoreRoleTemplateCode, { roleReference: string; administrationReference: string }>
  > = {};
  for (const template of storeRoleTemplateCodes) {
    const row = rows.find(
      (item) => item.role_code === storeRoleTemplateProfiles[template].roleCode,
    );
    if (row)
      roles[template] = {
        roleReference: String(row.role_reference),
        administrationReference: String(row.administration_reference),
      };
  }
  return { latestCatalogVersion: typeof latest === "number" ? latest : null, roles };
}

/**
 * WP-2423 / DEC-PERM-CATALOG: opens a Store's template System roles (optionally assigning the initial
 * Owner) or upgrades them to a newer installed catalog version, under a verified signed plan.
 * Caller owns BEGIN/COMMIT on a transaction of the provisioning principal.
 */
export async function provisionStoreRoles(
  tx: StoreRoleProvisioningTransaction,
  rawPlan: unknown,
  options: StoreRoleProvisioningOptions,
): Promise<StoreRoleProvisioningResult> {
  const plan = parseStoreRoleProvisioningPlan(rawPlan),
    planDigest = storeRoleProvisioningPlanDigest(plan);
  const verify = async (): Promise<StoreRoleProvisioningApproval> => {
    const material = await options.readApprovalMaterial();
    return verifyStoreRoleProvisioningApproval({
      plan,
      approval: material.approval,
      trust: material.trust,
      now: options.clock.now(),
    });
  };
  const approval = await verify();
  const setScope = () =>
    tx.query(scopeSql, [plan.tenantReference, plan.brandReference, plan.storeReference]);
  await setScope();
  await tx.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
    "bop_permission.store_role_provisioning:" + plan.storeReference,
  ]);
  const history = (
    await tx.query(
      `SELECT operation_id::text operation,catalog_version::int catalog_version,plan_digest,role_count,grant_count,policy_version
       FROM bop_permission.store_role_provisioning WHERE brand_id=$1 AND store_id=$2 ORDER BY catalog_version`,
      [plan.brandReference, plan.storeReference],
    )
  ).rows;
  const same = history.find((row) => row.operation === plan.operationReference);
  if (same !== undefined) {
    if (same.plan_digest !== planDigest) return conflict();
    return Object.freeze({
      status: "AlreadyApplied",
      planDigest,
      catalogVersion: plan.catalogVersion,
      roleCount: Number(same.role_count),
      grantCount: Number(same.grant_count),
      addedCount: 0,
      revokedCount: 0,
      policyVersion: Number(same.policy_version),
      customizedRoleCount: 0,
      rebasedRoleCount: 0,
      retiredFromCustomCount: 0,
    });
  }
  const latest = history.at(-1)?.catalog_version ?? null;
  if (latest !== plan.previousCatalogVersion) return conflict();
  if (
    (await options.storeScope.confirm(tx, {
      brandReference: plan.brandReference,
      storeReference: plan.storeReference,
    })) !== true
  )
    return conflict();
  const at = options.clock.now();
  if (
    plan.ownerAssignment !== null &&
    (await options.memberScope.confirm(tx, {
      brandReference: plan.brandReference,
      storeReference: plan.storeReference,
      actorReference: plan.ownerAssignment.actorReference,
      membershipReference: plan.ownerAssignment.membershipReference,
      storeAssignmentReference: plan.ownerAssignment.storeAssignmentReference,
      at,
    })) !== true
  )
    return conflict();
  await setScope();
  const revision = (
    await tx.query(
      "SELECT catalog_digest FROM bop_permission.permission_catalog_revision WHERE catalog_version=$1",
      [plan.catalogVersion],
    )
  ).rows[0];
  if (
    plan.catalogVersion !== storePermissionCatalogVersion ||
    plan.catalogDigest !== permissionCatalogDigest() ||
    revision?.catalog_digest !== plan.catalogDigest
  )
    throw new StoreRoleProvisioningError("STORE_ROLE_PROVISIONING_CATALOG_MISMATCH");
  await tx.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
    "PermissionPolicyFence:" + plan.brandReference,
  ]);
  const actions = [...new Set(plan.roles.flatMap((role) => role.actions))];
  const permissions = new Map(
    (
      await tx.query(
        "SELECT action_code,permission_id::text id FROM bop_permission.permission_definition WHERE lifecycle='Active' AND action_code=ANY($1::text[])",
        [actions],
      )
    ).rows.map((row) => [String(row.action_code), String(row.id)]),
  );
  if (permissions.size !== actions.length)
    throw new StoreRoleProvisioningError("STORE_ROLE_PROVISIONING_CATALOG_MISMATCH");
  const existing = new Map(
    (
      await tx.query(templateRolesSql, [
        plan.brandReference,
        plan.storeReference,
        plan.roles.map((role) => role.roleCode),
      ])
    ).rows.map((row) => [String(row.role_code), row]),
  );
  // An opening finds no template role; an upgrade keeps each existing System role's identity.
  for (const role of plan.roles) {
    const row = existing.get(role.roleCode);
    if (
      row !== undefined &&
      (plan.previousCatalogVersion === null ||
        row.role_reference !== role.roleReference ||
        row.administration_reference !== role.administrationReference ||
        !["Active", "Deactivated"].includes(String(row.effective_lifecycle)))
    )
      return conflict();
  }

  const state = (
    await tx.query(
      "SELECT snapshot_id::text snapshot,version::text version FROM bop_permission.policy_state WHERE brand_id=$1",
      [plan.brandReference],
    )
  ).rows[0];
  const snapshot = options.nextReference();
  let policyVersion = 1;
  if (state === undefined)
    await tx.query(
      "INSERT INTO bop_permission.policy_state(brand_id,snapshot_id,version,updated_at) VALUES($1,$2,1,$3)",
      [plan.brandReference, snapshot, at],
    );
  else {
    policyVersion = Number(state.version) + 1;
    const updated = await tx.query(
      "UPDATE bop_permission.policy_state SET snapshot_id=$2,version=$3,updated_at=$4 WHERE brand_id=$1 AND snapshot_id=$5 AND version=$6 RETURNING 1",
      [plan.brandReference, snapshot, policyVersion, at, state.snapshot, state.version],
    );
    if (updated.rows.length !== 1) return conflict();
  }

  const {
    grantCount,
    addedCount,
    revokedCount,
    customizedRoleCount,
    rebasedRoleCount,
    retiredFromCustomCount,
  } = await writeTemplateRoles(tx, {
    brandReference: plan.brandReference,
    storeReference: plan.storeReference,
    roles: plan.roles,
    existing,
    permissions,
    policyVersion,
    at,
    effectiveFrom: plan.effectiveFrom,
    operatorReference: plan.operatorReference,
    reasonCode: plan.reasonCode,
    approval,
    nextReference: options.nextReference,
  });
  if (plan.ownerAssignment !== null) {
    const owner = plan.roles.find((role) => role.template === "owner");
    if (!owner) return conflict();
    // Platform assigns an Owner only while the Store has none.
    const held = await tx.query(
      "SELECT 1 FROM bop_permission.role_assignment WHERE role_id=$1 AND brand_id=$2 AND lifecycle='Active'",
      [owner.roleReference, plan.brandReference],
    );
    if (held.rows.length > 0) return conflict();
    await tx.query(
      `INSERT INTO bop_permission.role_assignment(assignment_id,role_id,membership_id,store_assignment_id,actor_id,brand_id,store_id,lifecycle,
         effective_from,effective_until,version,created_at,updated_at)
       VALUES($1,$2,$3,$4,$5,$6,$7,'Active',$8,NULL,1,$9,$9)`,
      [
        plan.ownerAssignment.assignmentReference,
        owner.roleReference,
        plan.ownerAssignment.membershipReference,
        plan.ownerAssignment.storeAssignmentReference,
        plan.ownerAssignment.actorReference,
        plan.brandReference,
        plan.storeReference,
        plan.effectiveFrom > at ? plan.effectiveFrom : at,
        at,
      ],
    );
  }

  const auditId = options.nextReference();
  const action =
    plan.previousCatalogVersion === null ? "STORE_ROLES_PROVISIONED" : "STORE_ROLES_UPGRADED";
  await appendAuditRecordInTransaction(tx, {
    auditId,
    brandId: plan.brandReference,
    storeId: plan.storeReference,
    actor: { type: "User", reference: plan.operatorReference },
    actionCode: action,
    targetType: "StoreRoleProvisioning",
    targetId: plan.operationReference,
    afterSummary: {
      planDigest,
      catalogVersion: plan.catalogVersion,
      previousCatalogVersion: plan.previousCatalogVersion,
      roles: plan.roles.map((role) => role.roleCode),
      grantCount,
      addedCount,
      revokedCount,
      customizedRoleCount,
      rebasedRoleCount,
      retiredFromCustomCount,
      ownerAssigned: plan.ownerAssignment !== null,
      approvedBy: approval.approvedByReference,
      approvalEvidence: approval.approvalEvidenceReference,
    },
    reasonCode: plan.reasonCode,
    correlationId: plan.operationReference,
    occurredAt: at,
    sourceChannel: "DEPLOYMENT",
    dataClassification: "Internal",
    retentionPolicyCode: "AUDIT_SECURITY",
    retentionPolicyVersion: 1,
  });
  await tx.query(
    "SELECT set_config('bop.platform_actor_id',$1,true),set_config('bop.platform_purpose',$2,true)",
    [plan.operatorReference, plan.purposeCode],
  );
  await appendPlatformAuditRecordInTransaction(tx, {
    auditReference: options.nextReference(),
    actorReference: plan.operatorReference,
    purposeCode: plan.purposeCode,
    actionCode: action,
    targetType: "StoreRoleProvisioning",
    targetReference: plan.operationReference,
    operationReference: plan.operationReference,
    intentDigest: planDigest,
    occurredAt: at,
    reasonCode: plan.reasonCode,
    retentionPolicyCode: "CONFIGURATION_AUDIT",
    retentionPolicyVersion: 1,
  });
  // A revocation or expiry observed while writing refuses the whole provisioning.
  const current = await verify();
  if (current.approvalEvidenceReference !== approval.approvalEvidenceReference) return conflict();
  await tx.query(
    `INSERT INTO bop_permission.store_role_provisioning(operation_id,tenant_id,brand_id,store_id,catalog_version,plan_digest,role_count,grant_count,
       operator_id,approved_by,approval_evidence_id,approval_key_id,policy_version,audit_id,applied_at,data_classification,
       previous_catalog_version,owner_assignment_id)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'ConfigurationMetadata',$16,$17)`,
    [
      plan.operationReference,
      plan.tenantReference,
      plan.brandReference,
      plan.storeReference,
      plan.catalogVersion,
      planDigest,
      plan.roles.length,
      grantCount,
      plan.operatorReference,
      approval.approvedByReference,
      approval.approvalEvidenceReference,
      approval.keyReference,
      policyVersion,
      auditId,
      at,
      plan.previousCatalogVersion,
      plan.ownerAssignment?.assignmentReference ?? null,
    ],
  );
  return Object.freeze({
    status: "Applied",
    planDigest,
    catalogVersion: plan.catalogVersion,
    roleCount: plan.roles.length,
    grantCount,
    addedCount,
    revokedCount,
    policyVersion,
    customizedRoleCount,
    rebasedRoleCount,
    retiredFromCustomCount,
  });
}
