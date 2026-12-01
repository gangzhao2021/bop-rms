import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { platformWorkflows } from "./platform-workflows.mjs";
import {
  brandStores,
  classifyStoreFile,
  familyStatus,
  parseUpgradeArguments,
  requireCompatibleSuccessor,
  upgradeFailureLine,
  WorkflowUpgradeError,
} from "./workflow-definition-upgrade.mjs";
import { derivedReference, planWorkflowRelease } from "./workflow-release-install.mjs";

/** WP-2423 / DEC-WORKFLOW-DEFINITION-UPGRADE: the pure parts of the upgrade command. */
const id = (n) => "0190999a-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const operation = "0190999a-1000-7000-8000-000000000001";
const options = {
  tenantReference: id(1),
  brandReference: id(2),
  operatorReference: id(5),
  approvedByReference: id(6),
  approvalEvidenceReference: id(7),
};
const install = (release, workflow = platformWorkflows[release]) =>
  planWorkflowRelease(
    { ...options, release, operationReference: "0190999a-0000-7000-8000-000000000009" },
    workflow,
  );
const withoutReadyPayment = (release) => ({
  ...platformWorkflows[release],
  transitions: platformWorkflows[release].transitions.filter(
    (t) => !(t.currentState === "Ready" && t.action === "CreatePaymentIntent"),
  ),
});
const refusal = (work) => {
  try {
    work();
  } catch (error) {
    return [error.message, error.details];
  }
  return null;
};

describe("arguments", () => {
  const flags = {
    "--env-file": "migrate.env",
    "--confirm-target": "test:bop",
    "--tenant": id(1),
    "--brand": id(2),
    "--operator": id(5),
    "--approved-by": id(6),
    "--approval-evidence": id(7),
    "--operation": operation,
  };
  const args = (mode, overrides = {}) => [
    mode,
    "/runtime",
    ...Object.entries({ ...flags, ...overrides }).flat(),
  ];
  it("takes plan or apply, a runtime directory and every flag once", () => {
    expect(parseUpgradeArguments(args("plan")).mode).toBe("plan");
    expect(parseUpgradeArguments(args("apply")).directory).toBe("/runtime");
    expect(() => parseUpgradeArguments(args("upgrade"))).toThrow(/usage/u);
    expect(() => parseUpgradeArguments(args("plan").slice(0, -2))).toThrow(/usage/u);
    expect(() =>
      parseUpgradeArguments(
        args("plan", { "--operation": "0190999a-0000-4000-8000-000000000009" }),
      ),
    ).toThrow(/usage/u);
  });
  it("refuses an operator approving their own upgrade", () => {
    expect(() => parseUpgradeArguments(args("apply", { "--approved-by": id(5) }))).toThrow(
      "WORKFLOW_UPGRADE_APPROVER_NOT_INDEPENDENT",
    );
  });
});

describe("planning the next version of a family", () => {
  it("extends the same family and supersedes its current release", () => {
    const previous = install(
      "OrderFulfillmentPickup",
      withoutReadyPayment("OrderFulfillmentPickup"),
    );
    const plan = planWorkflowRelease(
      { ...options, release: "OrderFulfillmentPickup", operationReference: operation },
      platformWorkflows.OrderFulfillmentPickup,
      { previous: previous.published, head: previous.release },
    );
    expect(plan.draft.workflowReference).toBe(previous.published.workflowReference);
    expect([plan.draft.versionNumber, plan.published.versionNumber]).toEqual([3, 4]);
    expect(plan.release.sequence).toBe(2);
    expect(plan.release.previousReleaseId).toBe(previous.release.releaseId);
    expect(plan.publishing.at(-1).supersededReleaseId).toBe(previous.release.releaseId);
    expect(plan.publishing.every((m) => m.audit.reasonCode === "UPGRADE_PLATFORM_WORKFLOW")).toBe(
      true,
    );
    // Two families moved by one operation never share a reference.
    const dineIn = install("OrderFulfillmentDineIn");
    const other = planWorkflowRelease(
      { ...options, release: "OrderFulfillmentDineIn", operationReference: operation },
      platformWorkflows.OrderFulfillmentDineIn,
      { previous: dineIn.published, head: dineIn.release },
    );
    expect(other.published.versionReference).not.toBe(plan.published.versionReference);
    expect(other.release.releaseId).not.toBe(plan.release.releaseId);
  });
  it("leaves a first release exactly as before", () => {
    const first = install("OrderFulfillmentPickup");
    expect([first.draft.versionNumber, first.published.versionNumber]).toEqual([1, 2]);
    expect(first.release.previousReleaseId).toBeNull();
    expect(first.publishing.at(-1).supersededReleaseId).toBeNull();
    expect(first.publishing[0].audit.reasonCode).toBe("RELEASE_PLATFORM_WORKFLOW");
  });
});

describe("what may change", () => {
  it("allows added steps and refuses dropping one an order could be waiting on", () => {
    const older = install("OrderFulfillmentPickup", withoutReadyPayment("OrderFulfillmentPickup"));
    const current = install("OrderFulfillmentPickup");
    expect(
      refusal(() =>
        requireCompatibleSuccessor("OrderFulfillmentPickup", older.published, current.published),
      ),
    ).toBeNull();
    expect(
      refusal(() =>
        requireCompatibleSuccessor("OrderFulfillmentPickup", current.published, older.published),
      ),
    ).toEqual([
      "WORKFLOW_UPGRADE_WOULD_STRAND_ORDERS",
      { release: "OrderFulfillmentPickup", steps: ["Ready CreatePaymentIntent"] },
    ]);
  });
  it("refuses an order definition the services cannot bind", () => {
    const current = install("OrderFulfillmentPickup");
    const unbindable = install("OrderFulfillmentPickup", {
      ...platformWorkflows.OrderFulfillmentPickup,
      transitions: [
        ...platformWorkflows.OrderFulfillmentPickup.transitions.map((t) =>
          t.action === "CreatePaymentIntent" ? { ...t, effects: [] } : t,
        ),
      ],
    });
    expect(
      refusal(() =>
        requireCompatibleSuccessor(
          "OrderFulfillmentPickup",
          current.published,
          unbindable.published,
        ),
      ),
    ).toEqual(["WORKFLOW_UPGRADE_BINDING_UNAVAILABLE", { release: "OrderFulfillmentPickup" }]);
  });
});

describe("a family's status", () => {
  const at = new Date().toISOString();
  it("names what the command will do", () => {
    const current = install("OrderFulfillmentPickup");
    const older = install("OrderFulfillmentPickup", withoutReadyPayment("OrderFulfillmentPickup"));
    const family = (definition, operationReference = id(50)) => ({
      definition,
      operationReference,
    });
    expect(familyStatus("OrderFulfillmentPickup", null, operation, at)).toBe("NotInstalled");
    expect(familyStatus("OrderFulfillmentPickup", family(current.published), operation, at)).toBe(
      "UpToDate",
    );
    expect(familyStatus("OrderFulfillmentPickup", family(older.published), operation, at)).toBe(
      "Upgrade",
    );
    // An expired version is published again by the upgrade.
    const expired = { ...current.published, effectiveUntil: at };
    expect(familyStatus("OrderFulfillmentPickup", family(expired), operation, at)).toBe("Upgrade");
    // The same operation finds its own versions: an exact rerun.
    const own = derivedReference(operation, "upgrade:OrderFulfillmentPickup:workflow-published");
    expect(
      familyStatus("OrderFulfillmentPickup", family(current.published, own), operation, at),
    ).toBe("AlreadyApplied");
  });
});

describe("Store files", () => {
  const store = { name: "stores/a", storeReference: id(3) };
  const scope = { tenantReference: id(1), brandReference: id(2), database: "bop" };
  const binding = (version, extra = {}) => ({
    environment: "Pilot",
    database: "bop",
    scope: { tenantReference: id(1), brandReference: id(2), storeReference: id(3) },
    release: "OrderFulfillmentPickup",
    workflow: { purposeCode: "OrderFulfillment", payment: { workflowVersionReference: version } },
    ...extra,
  });
  const family = { target: { versionReference: id(12) }, versions: [id(10), id(12)] };
  const classify = (existing, release = "OrderFulfillmentPickup", f = family) =>
    classifyStoreFile({ existing, release, store }, f, scope);
  it("rewrites a file naming an earlier version of the family and leaves a current one", () => {
    expect(classify(binding(id(10)))).toBe("Rewrite");
    expect(classify(binding(id(12)))).toBe("Unchanged");
    expect(classify(null)).toBe("Absent");
    expect(classify(binding(id(10)), "OrderFulfillmentPickup", null)).toBe("Absent");
  });
  it("leaves anything else for a person to look at", () => {
    expect(() => classify(binding(id(11)))).toThrow("WORKFLOW_UPGRADE_BINDING_CONFLICT");
    expect(() => classify(binding(id(10), { database: "other" }))).toThrow(
      "WORKFLOW_UPGRADE_BINDING_CONFLICT",
    );
    expect(() =>
      classify(
        binding(id(10), {
          scope: { tenantReference: id(1), brandReference: id(2), storeReference: id(4) },
        }),
      ),
    ).toThrow("WORKFLOW_UPGRADE_BINDING_CONFLICT");
    expect(() =>
      classify(binding(id(10), { workflow: { purposeCode: "InternalTestSubmissionInventory" } })),
    ).toThrow("WORKFLOW_UPGRADE_STORE_ON_OTHER_PURPOSE");
  });
});

describe("the Stores of a Brand", () => {
  let directory;
  afterEach(async () => {
    if (directory) await rm(directory, { recursive: true, force: true });
  });
  const profile = (brand, store, database = "bop") =>
    JSON.stringify({
      environment: "Pilot",
      database,
      binding: { tenantReference: id(1), brandReference: brand, storeReference: store },
    });
  it("finds the installation's own Store and the served ones of that Brand only", async () => {
    directory = await mkdtemp(join(tmpdir(), "bop-upgrade-stores-"));
    await writeFile(join(directory, "internal-test-profile.json"), profile(id(2), id(3)));
    await writeFile(
      join(directory, "stores.json"),
      JSON.stringify({ schemaVersion: 1, stores: ["stores/a", "stores/b"] }),
    );
    await mkdir(join(directory, "stores", "a"), { recursive: true });
    await mkdir(join(directory, "stores", "b"), { recursive: true });
    await writeFile(
      join(directory, "stores", "a", "internal-test-profile.json"),
      profile(id(2), id(4)),
    );
    await writeFile(
      join(directory, "stores", "b", "internal-test-profile.json"),
      profile(id(9), id(5)),
    );
    const found = await brandStores(directory, {
      tenantReference: id(1),
      brandReference: id(2),
      database: "bop",
    });
    expect(found.map((s) => [s.name, s.storeReference])).toEqual([
      [".", id(3)],
      ["stores/a", id(4)],
    ]);
    await expect(
      brandStores(directory, { tenantReference: id(1), brandReference: id(2), database: "other" }),
    ).rejects.toThrow("WORKFLOW_UPGRADE_PROFILE_MISMATCH");
    await expect(
      brandStores(directory, { tenantReference: id(1), brandReference: id(8), database: "bop" }),
    ).rejects.toThrow("WORKFLOW_UPGRADE_NO_STORE");
  });
});

it("prints a refusal's code and details, never a cause", () => {
  expect(
    upgradeFailureLine(
      new WorkflowUpgradeError("WORKFLOW_UPGRADE_ORDERS_IN_FLIGHT", {
        stores: [{ store: ".", rounds: 2 }],
      }),
    ),
  ).toBe('WORKFLOW_UPGRADE_ORDERS_IN_FLIGHT {"stores":[{"store":".","rounds":2}]}');
  expect(upgradeFailureLine(new WorkflowUpgradeError("WORKFLOW_UPGRADE_NO_STORE"))).toBe(
    "WORKFLOW_UPGRADE_NO_STORE",
  );
});
