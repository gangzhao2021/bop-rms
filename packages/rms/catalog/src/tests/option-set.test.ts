import { createBrand, createTenantContext } from "@bop/tenant";
import { describe, expect, it } from "vitest";

import { createOptionSetService } from "../application/option-set-service.js";
import type {
  OptionSetOperationRecord,
  OptionSetPorts,
} from "../application/ports/option-set-ports.js";
import { parseProductOptionBinding } from "../domain/product.js";
import {
  parseOptionSetAggregate,
  productOptionBindingRule,
  rebuiltProductOptionBinding,
  validateProductOptionBinding,
  type OptionSetAggregate,
} from "../domain/option-set.js";

const id = (n: number) => `018f5000-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
const ids = {
  actor: id(1),
  brand: id(2),
  set: id(3),
  version: id(4),
  milk: id(5),
  oat: id(6),
  operation: id(7),
  audit: id(8),
  correlation: id(9),
  policy: id(10),
  product: id(11),
  sku: id(12),
  binding: id(13),
} as const;
const at = "2026-08-01T14:00:00.000Z";
function digest(value: string) {
  let state = 2166136261;
  for (const character of value) {
    state ^= character.charCodeAt(0);
    state = Math.imul(state, 16777619);
  }
  return (state >>> 0).toString(16).padStart(8, "0").repeat(8);
}
function context() {
  return createTenantContext(
    {
      actorType: "User",
      actorReference: ids.actor,
      accountKind: "Workforce",
      status: "Active",
      authenticationMethod: "Oidc",
      verificationLevel: "SingleFactor",
      authenticatedAt: at,
      recentMfaAt: null,
    } as never,
    createBrand({
      brandReference: ids.brand,
      code: "CATALOG",
      displayName: "Catalog Brand",
      defaultLocale: "en-CA",
      currencyCode: "CAD",
      lifecycle: "Active",
      version: 1,
      createdAt: at,
      updatedAt: at,
    }),
    null,
    at,
  );
}
function audit(action: OptionSetOperationRecord["action"]) {
  return {
    auditId: ids.audit,
    brandId: ids.brand,
    actor: { type: "User" as const, reference: ids.actor },
    actionCode: `CATALOG_OPTION_SET_${action.toUpperCase()}`,
    targetType: "CatalogOptionSet",
    targetId: ids.set,
    beforeSummary: {},
    afterSummary: {},
    reasonCode: "AUTHORIZED_OPERATION",
    correlationId: ids.correlation,
    occurredAt: at,
    sourceChannel: "API",
    dataClassification: "Internal",
    retentionPolicyCode: "AUDIT_DEFAULT",
    retentionPolicyVersion: 1,
  };
}
function createInput() {
  return {
    internalCode: " milk_choice ",
    defaultLocale: "en-CA",
    localizedNames: { "en-CA": "Milk choice" },
    localizedDescriptions: {},
    displayStyle: "SingleChoice",
    minimumSelection: 1,
    maximumSelection: 1,
    allowRepeatedOption: false,
    perOptionMaximumQuantity: 1,
    maximumTotalQuantity: 1,
    options: [
      {
        stableCode: "whole",
        lifecycle: "Draft",
        localizedNames: { "en-CA": "Whole milk" },
        localizedDescriptions: {},
        sortOrder: 0,
        defaultEligible: true,
        triggeredOptionSetReference: null,
        conflictOptionReferences: [],
      },
      {
        stableCode: "oat",
        lifecycle: "Draft",
        localizedNames: { "en-CA": "Oat milk" },
        localizedDescriptions: {},
        sortOrder: 1,
        defaultEligible: true,
        triggeredOptionSetReference: null,
        conflictOptionReferences: [],
      },
    ],
    operationReference: ids.operation,
    requestedAt: at,
  };
}
function fixture(options: { denied?: boolean; invalidGraph?: boolean } = {}) {
  let aggregate: OptionSetAggregate | null = null;
  const operations = new Map<string, OptionSetOperationRecord>();
  const generated = [ids.set, ids.version, ids.milk, ids.oat];
  const ports: OptionSetPorts = {
    authorization: {
      async authorize(input) {
        if (options.denied) return null;
        return {
          tenantContext: context(),
          permission: {
            effect: "Allow",
            reason: "ROLE_PERMISSION",
            source: "RolePermission",
            action: "catalog.option_set.manage",
            scopeKind: "Brand",
            policySnapshotReference: ids.policy,
            policyVersion: 1,
            audit: { effect: "Allow", reason: "ROLE_PERMISSION", source: "RolePermission" },
          },
          audit: audit(input.action),
        } as never;
      },
    },
    references: {
      generate: () => generated.shift() ?? id(99),
      hashIntent: (value) => digest(value) as never,
      equals: (left, right) => left === right,
    },
    facts: {
      async validateTriggerGraph() {
        return !options.invalidGraph;
      },
    },
    repository: {
      async resolveOperation(reference) {
        return operations.get(reference) ?? null;
      },
      async load(reference) {
        return aggregate?.optionSetReference === reference ? aggregate : null;
      },
      async codeAvailable() {
        return true;
      },
      async create(input) {
        aggregate = input.record.aggregate;
        operations.set(input.record.operationReference, input.record);
        return input.record;
      },
      async commit(input) {
        aggregate = input.record.aggregate;
        operations.set(input.record.operationReference, input.record);
        return input.record;
      },
    },
  };
  return { service: createOptionSetService(ports), current: () => aggregate };
}

describe("Option Set / Option / Product Binding minimum model", () => {
  it("creates one Brand-scoped Draft Option Set and replays the same operation", async () => {
    const state = fixture();
    await expect(state.service.create(createInput())).resolves.toMatchObject({
      status: "Applied",
      aggregate: {
        optionSetReference: ids.set,
        internalCode: "MILK_CHOICE",
        lifecycle: "Draft",
        draft: {
          status: "Draft",
          options: [
            { optionReference: ids.milk, stableCode: "WHOLE" },
            { optionReference: ids.oat, stableCode: "OAT" },
          ],
        },
      },
    });
    await expect(state.service.create(createInput())).resolves.toMatchObject({
      status: "AlreadyApplied",
    });
  });

  it("fails closed on denied authority, changed replay and invalid trigger graph", async () => {
    await expect(fixture({ denied: true }).service.create(createInput())).rejects.toMatchObject({
      code: "CATALOG_PERMISSION_DENIED",
    });
    await expect(
      fixture({ invalidGraph: true }).service.create(createInput()),
    ).rejects.toMatchObject({ code: "CATALOG_UNAVAILABLE" });
    const state = fixture();
    await state.service.create(createInput());
    await expect(
      state.service.create({ ...createInput(), internalCode: "OTHER" }),
    ).rejects.toMatchObject({ code: "CATALOG_IDEMPOTENCY_CONFLICT" });
  });

  it("enforces satisfiable selection bounds and stable Option identities", () => {
    const state = fixture();
    expect(() =>
      parseOptionSetAggregate({
        optionSetReference: ids.set,
        brandReference: ids.brand,
        internalCode: "MILK",
        lifecycle: "Draft",
        aggregateVersion: 1,
        draft: {
          versionReference: ids.version,
          status: "Draft",
          defaultLocale: "en-CA",
          localizedNames: { "en-CA": "Milk" },
          localizedDescriptions: {},
          displayStyle: "MultiChoice",
          minimumSelection: 3,
          maximumSelection: 2,
          allowRepeatedOption: false,
          perOptionMaximumQuantity: 1,
          maximumTotalQuantity: 2,
          options: [],
          createdAt: at,
          updatedAt: at,
        },
        createdAt: at,
        createdByActorReference: ids.actor,
        updatedAt: at,
      }),
    ).toThrowError(expect.objectContaining({ code: "CATALOG_INPUT_INVALID" }));
    expect(state.current()).toBeNull();
  });

  it("validates Product-owned Binding defaults, hard-limit overrides and SKU scope", async () => {
    const state = fixture();
    const created = await state.service.create(createInput());
    const binding = parseProductOptionBinding({
      bindingReference: ids.binding,
      optionSetReference: ids.set,
      optionSetVersionReference: ids.version,
      purpose: "MILK",
      sortOrder: 0,
      enabledOptionReferences: [ids.milk, ids.oat],
      defaultSelections: [{ optionReference: ids.milk, quantity: 1 }],
      minimumSelectionOverride: 1,
      maximumSelectionOverride: 1,
      includedSkuReferences: [ids.sku],
      excludedSkuReferences: [],
      channelCodes: ["DINE_IN"],
      storeOverrideAllowed: false,
    });
    expect(() => validateProductOptionBinding(binding, created.aggregate)).not.toThrow();
    for (const lifecycle of ["Draft", "Active", "Inactive", "Archived"] as const) {
      const changed = parseOptionSetAggregate({
        ...created.aggregate,
        draft: {
          ...created.aggregate.draft,
          options: created.aggregate.draft.options.map((option) =>
            option.optionReference === ids.milk ? { ...option, lifecycle } : option,
          ),
        },
      });
      const validate = () => validateProductOptionBinding(binding, changed);
      // WP-2423 item 16: a default off for now is still listed as the default; archived is gone.
      if (lifecycle === "Archived")
        expect(validate).toThrowError(expect.objectContaining({ code: "CATALOG_INPUT_INVALID" }));
      else expect(validate).not.toThrow();
    }
    const nonDefaultInactive = parseOptionSetAggregate({
      ...created.aggregate,
      draft: {
        ...created.aggregate.draft,
        options: created.aggregate.draft.options.map((option) =>
          option.optionReference === ids.oat ? { ...option, lifecycle: "Inactive" } : option,
        ),
      },
    });
    expect(() => validateProductOptionBinding(binding, nonDefaultInactive)).not.toThrow();
    expect(() =>
      validateProductOptionBinding({ ...binding, maximumSelectionOverride: 2 }, created.aggregate),
    ).toThrowError(expect.objectContaining({ code: "CATALOG_INPUT_INVALID" }));
    expect(() =>
      parseProductOptionBinding({ ...binding, excludedSkuReferences: [ids.sku] }),
    ).toThrowError(expect.objectContaining({ code: "CATALOG_INPUT_INVALID" }));
    expect(() =>
      validateProductOptionBinding(
        { ...binding, enabledOptionReferences: [], defaultSelections: [] },
        created.aggregate,
      ),
    ).toThrowError(expect.objectContaining({ code: "CATALOG_INPUT_INVALID" }));
  });

  it("WP-2423: a dish save's rebuilt binding starts guests with an offered default, or names the rule", async () => {
    const state = fixture();
    const created = await state.service.create(createInput());
    // "Serve": one of Hot (milk) or Iced (oat); only Hot may be the default.
    const serve = (hot: "Active" | "Inactive", icedDefault: boolean) =>
      parseOptionSetAggregate({
        ...created.aggregate,
        draft: {
          ...created.aggregate.draft,
          options: created.aggregate.draft.options.map((option) =>
            option.optionReference === ids.milk
              ? { ...option, lifecycle: hot }
              : { ...option, lifecycle: "Active", defaultEligible: icedDefault },
          ),
        },
      });
    const binding = parseProductOptionBinding({
      bindingReference: ids.binding,
      optionSetReference: ids.set,
      optionSetVersionReference: id(77),
      purpose: "CUSTOMER_CHOICE",
      sortOrder: 0,
      enabledOptionReferences: [ids.oat, ids.milk],
      defaultSelections: [{ optionReference: ids.milk, quantity: 1 }],
      minimumSelectionOverride: null,
      maximumSelectionOverride: null,
      includedSkuReferences: [],
      excludedSkuReferences: [],
      channelCodes: [],
      storeOverrideAllowed: false,
    });
    const offered = rebuiltProductOptionBinding(binding, serve("Active", false));
    expect(offered.optionSetVersionReference).toBe(ids.version);
    expect(offered.defaultSelections).toEqual([{ optionReference: ids.milk, quantity: 1 }]);
    expect(productOptionBindingRule(offered, serve("Active", false))).toBeNull();
    // WP-2423 (cart-unsellable-dishes): Hot off for now and Iced not a default: the dish keeps
    // Hot (it is back tomorrow). A dish save keeps it, and (item 16) List it lists it as well.
    const hotOff = serve("Inactive", false);
    const rebuilt = rebuiltProductOptionBinding(binding, hotOff);
    expect(rebuilt.defaultSelections).toEqual([{ optionReference: ids.milk, quantity: 1 }]);
    expect(productOptionBindingRule(rebuilt, hotOff)).toBeNull();
    expect(productOptionBindingRule(rebuilt, hotOff, "Draft")).toBeNull();
    expect(productOptionBindingRule(rebuilt, hotOff, "Sale")).toBeNull();
    // Archived is gone for good: no mode keeps it as a default.
    const hotArchived = parseOptionSetAggregate({
      ...hotOff,
      draft: {
        ...hotOff.draft,
        options: hotOff.draft.options.map((option) =>
          option.optionReference === ids.milk ? { ...option, lifecycle: "Archived" } : option,
        ),
      },
    });
    expect(
      productOptionBindingRule(
        {
          ...rebuilt,
          enabledOptionReferences: rebuilt.enabledOptionReferences.filter((r) => r === ids.oat),
        },
        hotArchived,
        "Draft",
      ),
    ).toBe("DefaultUnavailable");
    expect(rebuiltProductOptionBinding(binding, hotArchived).defaultSelections).toEqual([]);
    // Selling checks no default rule, only the limits.
    expect(
      productOptionBindingRule({ ...rebuilt, defaultSelections: [] }, hotOff, "Sale"),
    ).toBeNull();
    expect(
      productOptionBindingRule({ ...rebuilt, enabledOptionReferences: [] }, hotOff, "Sale"),
    ).toBe("EnabledBelowMinimum");
    // Ordered by the set alone, a choice turned off moves no default.
    expect(
      rebuiltProductOptionBinding(binding, serve("Inactive", true), { offeredFirst: false })
        .defaultSelections,
    ).toEqual([{ optionReference: ids.milk, quantity: 1 }]);
    // Iced may be the default: the rebuilt binding starts with Iced and fits.
    const icedDefault = serve("Inactive", true);
    const fixed = rebuiltProductOptionBinding(binding, icedDefault);
    expect(fixed.defaultSelections).toEqual([{ optionReference: ids.oat, quantity: 1 }]);
    expect(productOptionBindingRule(fixed, icedDefault)).toBeNull();
  });

  it("rejects self-trigger, dangling conflicts, duplicate codes and markup", () => {
    const base = createInput();
    for (const options of [
      [{ ...base.options[0], triggeredOptionSetReference: ids.set }, base.options[1]],
      [{ ...base.options[0], conflictOptionReferences: [id(90)] }, base.options[1]],
      [base.options[0], { ...base.options[1], stableCode: "whole" }],
      [{ ...base.options[0], localizedNames: { "en-CA": "<b>Milk</b>" } }, base.options[1]],
    ]) {
      expect(() =>
        parseOptionSetAggregate({
          optionSetReference: ids.set,
          brandReference: ids.brand,
          internalCode: "MILK",
          lifecycle: "Draft",
          aggregateVersion: 1,
          draft: {
            versionReference: ids.version,
            status: "Draft",
            defaultLocale: "en-CA",
            localizedNames: { "en-CA": "Milk" },
            localizedDescriptions: {},
            displayStyle: "SingleChoice",
            minimumSelection: 1,
            maximumSelection: 1,
            allowRepeatedOption: false,
            perOptionMaximumQuantity: 1,
            maximumTotalQuantity: 1,
            options: options.map((option, index) => ({
              ...option,
              optionReference: index === 0 ? ids.milk : ids.oat,
              optionSetReference: ids.set,
              brandReference: ids.brand,
              createdAt: at,
              createdByActorReference: ids.actor,
            })),
            createdAt: at,
            updatedAt: at,
          },
          createdAt: at,
          createdByActorReference: ids.actor,
          updatedAt: at,
        }),
      ).toThrowError(expect.objectContaining({ code: "CATALOG_INPUT_INVALID" }));
    }
  });
});
