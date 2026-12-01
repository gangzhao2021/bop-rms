import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { platformWorkflows } from "./platform-workflows.mjs";

/**
 * WP-2423 item 9 gate. A Brand holds one family per purpose and order type, and the cancellation
 * worker accepts only the repository's current definition, so a release that changes a transition
 * here leaves every Brand on its old version until `workflow-definition-upgrade.mjs`
 * (DEC-WORKFLOW-DEFINITION-UPGRADE) moves it in the same update window as the restart. Changing
 * these therefore means: update the digest below in the same change, and name the upgrade step in
 * that release's rollout (runbook "Changed Workflow definitions"). The tool refuses a change that
 * drops a step an order could be waiting on.
 */
const RELEASED_DEFINITIONS = Object.freeze({
  UnpaidDineInBatchCancellation: "fac79734f54999c6b9bbd3b969b37b4542c047ae4eadf84b37af5c7789264264",
  OrderFulfillmentPickup: "3aa299967b0228ddc3b1d5a21d61e4eb550a7d265d37a5bbb369781ca273fe49",
  OrderFulfillmentDineIn: "3aa299967b0228ddc3b1d5a21d61e4eb550a7d265d37a5bbb369781ca273fe49",
  OrderFulfillmentAdditionalRound:
    "5c46c9df2c6f175f0fb16cfa8af362d2f3d3e8e89af40d2c85fe27d87046fc03",
});
const digest = ({ transitions }) =>
  createHash("sha256").update(JSON.stringify(transitions)).digest("hex");

it("a changed definition is a deliberate release that ships with the upgrade step", () => {
  expect(
    Object.fromEntries(
      Object.entries(platformWorkflows).map(([name, workflow]) => [name, digest(workflow)]),
    ),
    'docs/runbooks/single-store-pilot.md "Changed Workflow definitions": update the digest and run workflow-definition-upgrade in the rollout window.',
  ).toEqual(RELEASED_DEFINITIONS);
});
