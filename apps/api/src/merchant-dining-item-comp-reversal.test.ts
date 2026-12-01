import { expect, it } from "vitest";
import {
  ItemCompReversalError,
  parseItemCompReversalCommand,
} from "./merchant-dining-item-comp-reversal.js";

const id = (n: number) => "01a0fe00-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const base = {
  orderReference: id(1),
  reductionReferences: [id(3), id(2)],
  reasonCode: "ENTERED_IN_ERROR",
  operationReference: id(9),
};

it("batch 70 (DEC-COMP-REVERSAL): reads which comps to undo and why, never an amount", () => {
  expect(parseItemCompReversalCommand(base)).toEqual({
    orderReference: id(1),
    reductionReferences: [id(2), id(3)],
    reasonCode: "ENTERED_IN_ERROR",
    operationReference: id(9),
  });
  expect(
    parseItemCompReversalCommand({ ...base, reasonCode: "WRONG_DISH_CHOSEN" }).reasonCode,
  ).toBe("WRONG_DISH_CHOSEN");
});

it("batch 70: a reason is required, DISH_REMOVED is never chosen, and nothing else is read", () => {
  for (const command of [
    { ...base, reasonCode: undefined },
    { ...base, reasonCode: "" },
    // Recorded only when a comped dish comes off the bill with its comp.
    { ...base, reasonCode: "DISH_REMOVED" },
    { ...base, reductionReferences: [] },
    { ...base, reductionReferences: [id(2), id(2)] },
    { ...base, reductionReferences: Array.from({ length: 51 }, (_, n) => id(100 + n)) },
    { ...base, restoredMinor: "1412" },
    { ...base, operationReference: "x" },
  ])
    expect(() => parseItemCompReversalCommand(command)).toThrow(
      new ItemCompReversalError("ITEM_COMP_REVERSAL_INPUT_INVALID"),
    );
});
