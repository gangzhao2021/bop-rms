import { expect, it } from "vitest";
import { operationsAlertAudienceOf } from "./pilot-merchant-composition.mjs";

const demoBrand = "00000000-0000-7000-8000-000000000002";
const merchantBrand = "01a1a99d-6ae2-752f-92f9-7d383960644e";
const config = (environment, brandReference) => ({ environment, scope: { brandReference } });

it("DEC-MERCHANT-OPENING-COMMAND rule 4: the runtime root shows installation alerts only to BOP's own TEST Store", () => {
  expect(
    operationsAlertAudienceOf("/app/.local/pilot-v15", config("InternalTest", demoBrand)),
  ).toBe("Installation");
  // A merchant's Store placed at the root, a real installation's Store, or no proof at all: its
  // staff read the merchant board, never backups, disks, channels or other merchants' Stores.
  for (const value of [
    config("InternalTest", merchantBrand),
    config("Pilot", demoBrand),
    config("Pilot", merchantBrand),
    config("InternalTest", "00000000-0000-7000-8000-00000000000"),
    config("InternalTest", undefined),
    { environment: "InternalTest" },
    undefined,
  ])
    expect(operationsAlertAudienceOf("/app/.local/pilot-v15", value)).toBe("Merchant");
  // A Store below stores/ stays a merchant, its Brand whatever it is.
  expect(
    operationsAlertAudienceOf(
      "/app/.local/pilot-v15/stores/tea",
      config("InternalTest", demoBrand),
    ),
  ).toBe("Merchant");
});
