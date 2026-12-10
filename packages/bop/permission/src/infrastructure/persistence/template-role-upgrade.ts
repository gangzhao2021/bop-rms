import {
  storePermissionCatalog,
  withLegacyEquivalents,
} from "../../catalog/store-permission-catalog.js";
import type { StoreRoleProvisioningTransaction } from "./store-role-provisioning-store.js";

/**
 * WP-2423 role presets: writing a provisioning plan's template roles at a Store or, for a Brand's
 * roles (DEC-PERM-BRAND-ROLES), with no Store (`storeReference` null). Shared by the Store and the
 * Brand provisioning so both treat an owner's own version of a preset alike: an upgrade never
 * writes a preset over it (only a permission BOP no longer offers comes off, as a recorded
 * version), and a change waiting on a preset is withdrawn and sent back to its author as a draft.
 */
export interface TemplateRole {
  readonly roleReference: string;
  readonly administrationReference: string;
  readonly roleCode: string;
  readonly displayName: string;
  readonly description: string;
  readonly actions: readonly string[];
}
export interface TemplateRoleCounts {
  readonly grantCount: number;
  readonly addedCount: number;
  readonly revokedCount: number;
  readonly customizedRoleCount: number;
  readonly rebasedRoleCount: number;
  readonly retiredFromCustomCount: number;
}
const groupCode = (action: string): string =>
  (
    storePermissionCatalog().find((entry) => entry.code === action)?.module ??
    action.split(".")[0] ??
    action
  )
    .replaceAll("-", "_")
    .toLowerCase();
const highRisk = new Set(
  storePermissionCatalog()
    .filter((entry) => entry.risk === "High")
    .map((entry) => entry.code),
);
/**
 * The template roles of a Store (`$2` its reference) or of a Brand (no Store; `$2` unused, null):
 * the latest version (a change may be waiting on it) and the version staff hold now (latest
 * Active/Deactivated), which may be the owner's own version of the preset.
 */
export function templateRolesSql(level: "Store" | "Brand"): string {
  return `SELECT r.role_id::text role_reference,r.role_code,v.administration_reference::text administration_reference,
   v.version::int version,v.role_type,v.lifecycle,v.display_name,v.description,v.authored_by_reference::text authored_by,
   v.submitted_by_reference::text submitted_by,v.source_policy_version::int source_policy_version,
   e.role_type effective_type,e.lifecycle effective_lifecycle,e.version::int effective_version,
   e.display_name effective_name,e.description effective_description
 FROM bop_permission.role r
 JOIN LATERAL (SELECT * FROM bop_permission.role_administration_version x WHERE x.brand_id=r.brand_id AND x.role_id=r.role_id
   ORDER BY x.version DESC LIMIT 1) v ON true
 LEFT JOIN LATERAL (SELECT * FROM bop_permission.role_administration_version x WHERE x.brand_id=r.brand_id AND x.role_id=r.role_id
   AND x.lifecycle IN ('Active','Deactivated') ORDER BY x.version DESC LIMIT 1) e ON true
 WHERE r.brand_id=$1 AND ${level === "Store" ? "r.store_id=$2" : "r.store_id IS NULL AND $2::uuid IS NULL"} AND r.role_code=ANY($3::text[])`;
}
const waitingLifecycles = new Set(["Draft", "InReview", "Approved"]);
const storeCatalogCodes: ReadonlySet<string> = new Set(
  storePermissionCatalog().map((entry) => entry.code),
);
/**
 * The codes of `selected` the current catalog still offers, with the legacy codes they fully
 * cover (as a role selection is built): what a role keeps when BOP retires a permission.
 */
export function currentCatalogSelection(selected: readonly string[]): readonly string[] {
  return withLegacyEquivalents(selected.filter((code) => storeCatalogCodes.has(code)));
}
/** Reason of the version BOP writes when it takes a permission it no longer offers off a role. */
export const rolePermissionRetiredReason = "ROLE_PERMISSION_RETIRED";

/**
 * Writes `roles` (each existing one found in `existing`, read with `templateRolesSql`) under the
 * caller's policy fence, at the policy version the caller advanced to. Caller owns the transaction.
 */
export async function writeTemplateRoles(
  tx: StoreRoleProvisioningTransaction,
  input: {
    readonly brandReference: string;
    /** Null for a Brand's roles. */
    readonly storeReference: string | null;
    readonly roles: readonly TemplateRole[];
    readonly existing: ReadonlyMap<string, Record<string, unknown>>;
    /** Active definition ids by code; codes outside the plan are added as they are read. */
    readonly permissions: Map<string, string>;
    readonly policyVersion: number;
    readonly at: string;
    readonly effectiveFrom: string;
    readonly operatorReference: string;
    readonly reasonCode: string;
    readonly approval: {
      readonly approvedByReference: string;
      readonly approvalEvidenceReference: string;
    };
    readonly nextReference: () => string;
  },
): Promise<TemplateRoleCounts> {
  const insertGrants = (role: TemplateRole, granted: readonly string[]) =>
    granted.length === 0
      ? Promise.resolve()
      : tx.query(
          `INSERT INTO bop_permission.permission_grant(grant_id,role_id,permission_id,brand_id,store_id,lifecycle,effective_from,effective_until,version,created_at,updated_at)
           SELECT g,$1,p,$2,$3,'Active',$4,NULL,1,$5,$5 FROM unnest($6::uuid[],$7::uuid[]) AS t(g,p)`,
          [
            role.roleReference,
            input.brandReference,
            input.storeReference,
            input.effectiveFrom > input.at ? input.effectiveFrom : input.at,
            input.at,
            granted.map(() => input.nextReference()),
            granted.map((action) => input.permissions.get(action)),
          ],
        );
  let grantCount = 0,
    addedCount = 0,
    revokedCount = 0,
    customizedRoleCount = 0,
    rebasedRoleCount = 0,
    retiredFromCustomCount = 0;
  /** Active definitions for codes outside the plan (a kept or rebuilt selection). */
  const definitionIds = async (codes: readonly string[]) => {
    const missing = codes.filter((code) => !input.permissions.has(code));
    if (missing.length > 0)
      for (const row of (
        await tx.query(
          "SELECT action_code,permission_id::text id FROM bop_permission.permission_definition WHERE lifecycle='Active' AND action_code=ANY($1::text[])",
          [missing],
        )
      ).rows)
        input.permissions.set(String(row.action_code), String(row.id));
  };
  /**
   * A selection rebuilt against the current catalog: codes BOP no longer offers (or never
   * installed) are left out, every kept code gets its current definition, group and risk.
   */
  const rebuild = async (rows: readonly Record<string, unknown>[]) => {
    const kept = currentCatalogSelection(rows.map((item) => String(item.action_code)));
    await definitionIds(kept);
    const usable = kept.filter((code) => input.permissions.has(code));
    return usable.map((code) => ({
      permission: input.permissions.get(code),
      action_code: code,
      group_code: groupCode(code),
      high_risk: highRisk.has(code),
      dependency_actions: [],
    }));
  };
  const selectionsOf = async (administrationReference: string, version: number) =>
    (
      await tx.query(
        `SELECT permission_id::text permission,action_code,group_code,high_risk,dependency_actions
         FROM bop_permission.role_administration_permission WHERE brand_id=$1 AND administration_reference=$2 AND administration_version=$3`,
        [input.brandReference, administrationReference, version],
      )
    ).rows;
  const insertSelections = async (
    role: TemplateRole,
    version: number,
    selections: readonly Record<string, unknown>[],
  ) => {
    if (selections.length > 0)
      await tx.query(
        `INSERT INTO bop_permission.role_administration_permission(selection_reference,brand_id,store_id,administration_reference,administration_version,
           permission_id,action_code,group_code,high_risk,dependency_actions,data_classification)
         SELECT s,$1,$2,$3,$4,p,a,g,h,d,'ConfigurationMetadata'
         FROM unnest($5::uuid[],$6::uuid[],$7::text[],$8::text[],$9::boolean[],$10::jsonb[]) AS t(s,p,a,g,h,d)`,
        [
          input.brandReference,
          input.storeReference,
          role.administrationReference,
          version,
          selections.map(() => input.nextReference()),
          selections.map((item) => item.permission),
          selections.map((item) => item.action_code),
          selections.map((item) => item.group_code),
          selections.map((item) => item.high_risk === true),
          selections.map((item) => JSON.stringify(item.dependency_actions ?? [])),
        ],
      );
  };
  /** A copy of a waiting change's content as another version (withdrawn, or the rebased draft). */
  const copyWaiting = async (
    role: TemplateRole,
    row: Record<string, unknown>,
    version: number,
    copy: {
      readonly lifecycle: "Withdrawn" | "Draft";
      readonly submittedBy: string | null;
      readonly evidence: string | null;
      readonly reasonCode: string;
      readonly sourcePolicyVersion: number;
    },
    selections: readonly Record<string, unknown>[],
  ) => {
    await tx.query(
      `INSERT INTO bop_permission.role_administration_version(administration_reference,role_id,version,brand_id,store_id,role_code,display_name,description,
         role_type,lifecycle,source_policy_version,authored_by_reference,submitted_by_reference,approved_by_reference,decision_evidence_reference,reason_code,changed_at,data_classification)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,'Custom',$9,$10,$11,$12,NULL,$13,$14,$15,'ConfigurationMetadata')`,
      [
        role.administrationReference,
        role.roleReference,
        version,
        input.brandReference,
        input.storeReference,
        role.roleCode,
        row.display_name,
        row.description,
        copy.lifecycle,
        copy.sourcePolicyVersion,
        row.authored_by,
        copy.submittedBy,
        copy.evidence,
        copy.reasonCode,
        input.at,
      ],
    );
    await insertSelections(role, version, selections);
  };
  const decide = async (
    role: TemplateRole,
    version: number,
    decisions: readonly (readonly [string, string])[],
    reasonCode: string,
  ) => {
    for (const [decision, actor] of decisions)
      await tx.query(
        `INSERT INTO bop_permission.role_administration_decision(decision_reference,brand_id,store_id,administration_reference,administration_version,
           decision,actor_reference,reason_code,evidence_reference,occurred_at,data_classification)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'ConfigurationMetadata')`,
        [
          input.nextReference(),
          input.brandReference,
          input.storeReference,
          role.administrationReference,
          version,
          decision,
          actor,
          reasonCode,
          input.approval.approvalEvidenceReference,
          input.at,
        ],
      );
  };
  /**
   * A Store's own version keeps everything it chose, except a permission BOP no longer offers:
   * that one comes off as a recorded new version of the Store's role (same name and description,
   * still the Store's), its grant is revoked, and a change waiting on it is withdrawn and sent back
   * to its author rebuilt the same way. Nothing else of the Store's version changes.
   */
  const retireFromCustom = async (role: TemplateRole, row: Record<string, unknown>) => {
    const held = await selectionsOf(role.administrationReference, Number(row.effective_version));
    const kept = await rebuild(held);
    const keptCodes = new Set(kept.map((item) => item.action_code));
    const retired = held.filter((item) => !keptCodes.has(String(item.action_code)));
    if (retired.length === 0) return;
    let version = Number(row.version) + 1;
    let waiting: readonly Record<string, unknown>[] | null = null;
    if (waitingLifecycles.has(String(row.lifecycle))) {
      waiting = await selectionsOf(role.administrationReference, Number(row.version));
      const evidence = input.nextReference();
      await copyWaiting(
        role,
        row,
        version,
        {
          lifecycle: "Withdrawn",
          submittedBy: row.submitted_by === null ? null : String(row.submitted_by),
          evidence,
          reasonCode: "ROLE_CHANGE_WITHDRAWN_FOR_PRESET_UPDATE",
          sourcePolicyVersion: Number(row.source_policy_version),
        },
        waiting,
      );
      await tx.query(
        `INSERT INTO bop_permission.role_administration_decision(decision_reference,brand_id,store_id,administration_reference,administration_version,
           decision,actor_reference,reason_code,evidence_reference,occurred_at,data_classification)
         VALUES($1,$2,$3,$4,$5,'Withdrawn',$6,'ROLE_CHANGE_WITHDRAWN_FOR_PRESET_UPDATE',$7,$8,'ConfigurationMetadata')`,
        [
          input.nextReference(),
          input.brandReference,
          input.storeReference,
          role.administrationReference,
          version,
          input.operatorReference,
          evidence,
          input.at,
        ],
      );
      rebasedRoleCount += 1;
      version += 1;
    }
    const lifecycle = String(row.effective_lifecycle);
    await tx.query(
      `INSERT INTO bop_permission.role_administration_version(administration_reference,role_id,version,brand_id,store_id,role_code,display_name,description,
         role_type,lifecycle,source_policy_version,authored_by_reference,submitted_by_reference,approved_by_reference,decision_evidence_reference,reason_code,changed_at,data_classification)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,'Custom',$9,$10,$11,$11,$12,$13,$14,$15,'ConfigurationMetadata')`,
      [
        role.administrationReference,
        role.roleReference,
        version,
        input.brandReference,
        input.storeReference,
        role.roleCode,
        row.effective_name,
        row.effective_description,
        lifecycle,
        input.policyVersion,
        input.operatorReference,
        input.approval.approvedByReference,
        input.approval.approvalEvidenceReference,
        rolePermissionRetiredReason,
        input.at,
      ],
    );
    await insertSelections(role, version, kept);
    const decisions: (readonly [string, string])[] = [
      ["Submitted", input.operatorReference],
      ["Approved", input.approval.approvedByReference],
    ];
    if (lifecycle === "Active") decisions.push(["Activated", input.operatorReference]);
    await decide(role, version, decisions, rolePermissionRetiredReason);
    const revoked = await tx.query(
      `UPDATE bop_permission.permission_grant SET lifecycle='Revoked',version=version+1,updated_at=$3
       WHERE role_id=$1 AND brand_id=$2 AND lifecycle='Active' AND permission_id=ANY($4::uuid[]) RETURNING 1`,
      [role.roleReference, input.brandReference, input.at, retired.map((item) => item.permission)],
    );
    revokedCount += revoked.rows.length;
    retiredFromCustomCount += 1;
    if (waiting !== null)
      await copyWaiting(
        role,
        row,
        version + 1,
        {
          lifecycle: "Draft",
          submittedBy: null,
          evidence: null,
          reasonCode: "ROLE_DRAFT_REBASED",
          sourcePolicyVersion: input.policyVersion,
        },
        await rebuild(waiting),
      );
  };
  for (const role of input.roles) {
    const row = input.existing.get(role.roleCode);
    // WP-2423 role presets: a Store's own version of a preset is never written over. Its grants
    // and history stay as they are; the Roles page shows what the preset now has.
    if (row !== undefined && row.effective_type === "Custom") {
      customizedRoleCount += 1;
      await retireFromCustom(role, row);
      continue;
    }
    let version = row === undefined ? 1 : Number(row.version) + 1;
    const lifecycle = row === undefined ? "Active" : String(row.effective_lifecycle);
    // A change waiting on the preset is withdrawn by the platform (its author keeps authorship),
    // the preset is upgraded, and the same content comes back as a fresh draft for its author to
    // check and send again: an approval is never carried over to content nobody approved.
    let rebase: {
      readonly row: Record<string, unknown>;
      readonly selections: readonly Record<string, unknown>[];
    } | null = null;
    if (row !== undefined && waitingLifecycles.has(String(row.lifecycle))) {
      const selections = await selectionsOf(role.administrationReference, Number(row.version));
      const evidence = input.nextReference();
      await copyWaiting(
        role,
        row,
        version,
        {
          lifecycle: "Withdrawn",
          submittedBy: row.submitted_by === null ? null : String(row.submitted_by),
          evidence,
          reasonCode: "ROLE_CHANGE_WITHDRAWN_FOR_PRESET_UPDATE",
          sourcePolicyVersion: Number(row.source_policy_version),
        },
        selections,
      );
      await tx.query(
        `INSERT INTO bop_permission.role_administration_decision(decision_reference,brand_id,store_id,administration_reference,administration_version,
           decision,actor_reference,reason_code,evidence_reference,occurred_at,data_classification)
         VALUES($1,$2,$3,$4,$5,'Withdrawn',$6,'ROLE_CHANGE_WITHDRAWN_FOR_PRESET_UPDATE',$7,$8,'ConfigurationMetadata')`,
        [
          input.nextReference(),
          input.brandReference,
          input.storeReference,
          role.administrationReference,
          version,
          input.operatorReference,
          evidence,
          input.at,
        ],
      );
      rebase = { row, selections };
      rebasedRoleCount += 1;
      version += 1;
    }
    if (row === undefined) {
      await tx.query(
        "INSERT INTO bop_permission.role(role_id,brand_id,store_id,role_code,lifecycle,effective_from,effective_until,version,created_at,updated_at) VALUES($1,$2,$3,$4,'Active',$5,NULL,1,$6,$6)",
        [
          role.roleReference,
          input.brandReference,
          input.storeReference,
          role.roleCode,
          input.effectiveFrom,
          input.at,
        ],
      );
      await insertGrants(role, role.actions);
      addedCount += role.actions.length;
    } else {
      const held = (
        await tx.query(
          `SELECT g.grant_id::text grant_id,d.action_code FROM bop_permission.permission_grant g
           JOIN bop_permission.permission_definition d ON d.permission_id=g.permission_id
           WHERE g.role_id=$1 AND g.brand_id=$2 AND g.lifecycle='Active'`,
          [role.roleReference, input.brandReference],
        )
      ).rows;
      const heldActions = new Set(held.map((item) => String(item.action_code)));
      const added = role.actions.filter((action) => !heldActions.has(action)),
        removed = held.filter((item) => !role.actions.includes(String(item.action_code)));
      await insertGrants(role, added);
      if (removed.length > 0)
        await tx.query(
          "UPDATE bop_permission.permission_grant SET lifecycle='Revoked',version=version+1,updated_at=$2 WHERE grant_id=ANY($1::uuid[]) AND lifecycle='Active'",
          [removed.map((item) => item.grant_id), input.at],
        );
      addedCount += added.length;
      revokedCount += removed.length;
    }
    grantCount += role.actions.length;
    await tx.query(
      `INSERT INTO bop_permission.role_administration_version(administration_reference,role_id,version,brand_id,store_id,role_code,display_name,description,
         role_type,lifecycle,source_policy_version,authored_by_reference,submitted_by_reference,approved_by_reference,decision_evidence_reference,reason_code,changed_at,data_classification)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,'System',$9,$10,$11,$11,$12,$13,$14,$15,'ConfigurationMetadata')`,
      [
        role.administrationReference,
        role.roleReference,
        version,
        input.brandReference,
        input.storeReference,
        role.roleCode,
        role.displayName,
        role.description,
        lifecycle,
        input.policyVersion,
        input.operatorReference,
        input.approval.approvedByReference,
        input.approval.approvalEvidenceReference,
        input.reasonCode,
        input.at,
      ],
    );
    await tx.query(
      `INSERT INTO bop_permission.role_administration_permission(selection_reference,brand_id,store_id,administration_reference,administration_version,
         permission_id,action_code,group_code,high_risk,dependency_actions,data_classification)
       SELECT s,$1,$2,$3,$4,p,a,g,h,'[]'::jsonb,'ConfigurationMetadata'
       FROM unnest($5::uuid[],$6::uuid[],$7::text[],$8::text[],$9::boolean[]) AS t(s,p,a,g,h)`,
      [
        input.brandReference,
        input.storeReference,
        role.administrationReference,
        version,
        role.actions.map(() => input.nextReference()),
        role.actions.map((action) => input.permissions.get(action)),
        role.actions,
        role.actions.map(groupCode),
        role.actions.map((action) => highRisk.has(action)),
      ],
    );
    const decisions: (readonly [string, string])[] = [
      ["Submitted", input.operatorReference],
      ["Approved", input.approval.approvedByReference],
    ];
    if (lifecycle === "Active") decisions.push(["Activated", input.operatorReference]);
    for (const [decision, actor] of decisions)
      await tx.query(
        `INSERT INTO bop_permission.role_administration_decision(decision_reference,brand_id,store_id,administration_reference,administration_version,
           decision,actor_reference,reason_code,evidence_reference,occurred_at,data_classification)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'ConfigurationMetadata')`,
        [
          input.nextReference(),
          input.brandReference,
          input.storeReference,
          role.administrationReference,
          version,
          decision,
          actor,
          input.reasonCode,
          input.approval.approvalEvidenceReference,
          input.at,
        ],
      );
    if (rebase !== null)
      await copyWaiting(
        role,
        rebase.row,
        version + 1,
        {
          lifecycle: "Draft",
          submittedBy: null,
          evidence: null,
          reasonCode: "ROLE_DRAFT_REBASED",
          sourcePolicyVersion: input.policyVersion,
        },
        // Rebuilt against the catalog it now waits on: a permission BOP retired is left out (the
        // editor shows the author what was dropped).
        await rebuild(rebase.selections),
      );
  }
  return Object.freeze({
    grantCount,
    addedCount,
    revokedCount,
    customizedRoleCount,
    rebasedRoleCount,
    retiredFromCustomCount,
  });
}
