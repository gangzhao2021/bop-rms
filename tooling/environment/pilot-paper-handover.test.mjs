import { afterEach, describe, expect, it, vi } from "vitest";
import { createPilotPaperHandover } from "./pilot-paper-handover.mjs";

const brand = "0190fa3a-0000-7000-8000-000000000001",
  store = "0190fa3a-0000-7000-8000-000000000002",
  tenant = "0190fa3a-0000-7000-8000-000000000003";
const resources = (validUntil = "2999-01-01T00:00:00.000Z") => ({
  scope: { brandReference: brand, storeReference: store },
  publicProfile: { binding: { tenantReference: tenant, validUntil } },
  transactions: { run: vi.fn() },
  database: { acquire: vi.fn() },
  now: () => "2026-11-30T20:00:00.000Z",
  credentials: { reference: () => "reference" },
});
const proof = () => ({
  storeOptions: {
    sha256: (value) => "sha256:" + "a".repeat(64) + value.length,
    validateCurrentSource: vi.fn(),
  },
});

afterEach(() => vi.unstubAllEnvs());

describe("WP-2423 batch 70 review (G5): the System finishes paper orders already handed over", () => {
  it("follows the Store's marks with the kitchen's own step, the Store's pickup workstation and Dining's serve", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const compose = vi.fn((options) => options);
    const handOver = vi.fn(() => vi.fn(async () => "Done"));
    const serve = vi.fn((options) => options);
    const loadWorkstation = vi.fn(async () => ({
      deviceReference: "device",
      pickupLocationReference: "counter",
    }));
    const options = createPilotPaperHandover(
      resources(),
      { createProof: vi.fn(() => proof()), loadWorkstation },
      {
        createPaperHandoverFollowThrough: compose,
        createPaperPickupHandOver: handOver,
        createPaperRoundServe: serve,
      },
    );
    expect(options.scope).toEqual({
      brandReference: brand,
      storeReference: store,
      tenantReference: tenant,
    });
    expect(await options.authorize()).toBe(true);
    expect(typeof options.kitchen.validateTicketSource).toBe("function");
    expect(options.serve.audit).toEqual({
      reasonCode: "DINING_ITEM_SERVED",
      retentionPolicyCode: "AUDIT_DEFAULT",
      retentionPolicyVersion: 1,
    });
    // The workstation is read once, when a counter order is first handed over.
    expect(loadWorkstation).not.toHaveBeenCalled();
    expect(await options.handOver({}, { orderType: "Pickup" })).toBe("Done");
    await options.handOver({}, { orderType: "Pickup" });
    expect(loadWorkstation).toHaveBeenCalledTimes(1);
    expect(handOver.mock.calls[0][0].workstation).toEqual({
      deviceReference: "device",
      pickupLocationReference: "counter",
    });
  });

  it("does nothing outside the pilot runtime or past the Store's binding", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const compose = vi.fn((options) => options);
    const options = createPilotPaperHandover(
      resources("2020-01-01T00:00:00.000Z"),
      { createProof: vi.fn(() => proof()), loadWorkstation: vi.fn() },
      {
        createPaperHandoverFollowThrough: compose,
        createPaperPickupHandOver: vi.fn(),
        createPaperRoundServe: vi.fn((o) => o),
      },
    );
    expect(await options.authorize()).toBe(false);
  });
});
