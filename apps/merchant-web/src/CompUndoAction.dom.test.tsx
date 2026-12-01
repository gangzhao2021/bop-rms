// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { parseCurrentOrderDetail } from "./current-order-queue-client.js";
import { CompRecordsNote } from "./CurrentOrderQueuePage.js";
import { buttonNamed, click, mount, settle } from "./dom-test-kit.fixture.js";
import { setLanguageForTest } from "./i18n/i18n.js";

/**
 * Batch 70 (DEC-COMP-REVERSAL, runbook G15): a comp made by mistake is undone by a manager on the
 * Orders page, with a reason, PIN-confirmed by the server; the comp stays listed, marked undone,
 * and the money it took off goes back on the bill. Nothing is deleted.
 */
afterEach(() => {
  setLanguageForTest("en");
  document.body.replaceChildren();
});

const id = (n: number) => `01909968-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
const money = (amountMinor: string) => ({ amountMinor, currencyCode: "CAD" });
const line = (n: number, name: string, subtotal: string, tax: string, total: string) => ({
  orderItemReference: id(200 + n),
  orderBatchReference: id(91),
  name,
  options: [],
  quantity: 1,
  customerNote: null,
  unitPrice: money(subtotal),
  subtotal: money(subtotal),
  discount: money("0"),
  tax: money(tax),
  fee: money("0"),
  total: money(total),
  canCancel: false,
  cancellation: null,
});
const detailWith = (batch: Record<string, unknown>) =>
  parseCurrentOrderDetail(
    {
      screenId: "OPS-ORDER-DETAIL",
      pickupContact: null,
      order: {
        orderReference: id(1),
        orderNumber: "1",
        orderType: "DineIn",
        sourceChannel: "Qr",
        submittedAt: "2026-11-16T05:32:48.000Z",
        observedAt: "2026-11-16T05:39:00.000Z",
        initialBatchReference: id(91),
        batches: [
          {
            orderBatchReference: id(91),
            sequence: 1,
            acceptanceStatus: "Accepted",
            canRequestAcceptance: false,
            canCancel: false,
            staffCancellation: null,
            canCancelItems: false,
            unpaidRemovableItems: [],
            unpaidRemovedItems: [],
            compableItems: [],
            compedItems: [],
            ...batch,
          },
        ],
        canRequestAcceptance: false,
        unfulfillable: null,
        pickupNotCollected: false,
        acceptBy: null,
        awaitingPayment: false,
        currentPhase: "InProgress",
        currentVersion: 7,
      },
      lines: {
        items: [line(1, "Mapo tofu", "1250", "163", "1413")],
        totals: {
          subtotal: money("1250"),
          discount: money("0"),
          tax: money("163"),
          fee: money("0"),
          total: money("1413"),
        },
      },
    },
    id(1),
  );
const comp = (reversible: boolean) => ({
  orderItemReference: id(201),
  kind: "Comp",
  percent: null,
  amountMinor: "1413",
  reasonCode: "QUALITY",
  decidedAt: "2026-11-16T05:35:00.000Z",
  byLabel: "Li",
  compedQuantity: 1,
  lineQuantity: 1,
  reductionReference: id(301),
  reversible,
});

it("offers Undo comp only where the server says this reader may, and sends only which comp and why", async () => {
  const sent: { url: string; body: Record<string, unknown> }[] = [];
  let settled = 0;
  const fetcher = (async (url: string, init?: RequestInit) => {
    sent.push({ url, body: JSON.parse(String(init?.body)) as Record<string, unknown> });
    return new Response(JSON.stringify({ status: "Reversed", reversals: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
  const undo = { csrf: "a".repeat(43), fetcher, onSettled: () => (settled += 1) };
  const server = await mount(
    <CompRecordsNote
      detail={detailWith({ compedItems: [comp(false)] })}
      timeZone="UTC"
      undo={undo}
    />,
  );
  expect(buttonNamed(server.container, "Undo comp")).toBeUndefined();
  document.body.replaceChildren();
  const { container } = await mount(
    <CompRecordsNote
      detail={detailWith({ compedItems: [comp(true)] })}
      timeZone="UTC"
      undo={undo}
    />,
  );
  await click(buttonNamed(container, "Undo comp"));
  expect(container.textContent).toContain(
    "Mapo tofu: $14.13 goes back on the bill. The comp stays on the record, marked undone.",
  );
  const confirm = buttonNamed(container, /Undo · bill goes up \$14\.13/u) as HTMLButtonElement;
  // A reason is required.
  expect(confirm.disabled).toBe(true);
  await click(container.querySelector("input[type=radio]"));
  expect(confirm.disabled).toBe(false);
  await click(confirm);
  await settle(5);
  expect(sent).toHaveLength(1);
  expect(sent[0]?.url).toBe("/merchant/orders/comp-items/reverse");
  expect(Object.keys(sent[0]?.body ?? {}).sort()).toEqual([
    "operationReference",
    "orderReference",
    "reasonCode",
    "reductionReferences",
  ]);
  expect(sent[0]?.body).toMatchObject({
    orderReference: id(1),
    reductionReferences: [id(301)],
    reasonCode: "ENTERED_IN_ERROR",
  });
  expect(settled).toBe(1);
});

it("lists a comp undone with who, why and the money back, in zh-Hans too", async () => {
  const undone = {
    compReversals: [
      {
        orderItemReference: id(201),
        kind: "Comp",
        percent: null,
        compedQuantity: 1,
        lineQuantity: 1,
        amountMinor: "1413",
        reasonCode: "QUALITY",
        reversalReasonCode: "DISH_REMOVED",
        reversedAt: "2026-11-16T05:38:00.000Z",
        byLabel: "Li",
      },
    ],
  };
  const { container } = await mount(<CompRecordsNote detail={detailWith(undone)} timeZone="UTC" />);
  expect(container.textContent).toContain(
    "Mapo tofu · Comped · Food quality · Undone · Dish taken off the bill · by Li, 05:38",
  );
  // Batch 76 (b70 live): its dish left the bill with the comp, so nothing went back on the bill.
  expect(container.textContent).not.toContain("+$14.13");
  document.body.replaceChildren();
  setLanguageForTest("zh-Hans");
  const zh = await mount(<CompRecordsNote detail={detailWith(undone)} timeZone="UTC" />);
  expect(zh.container.textContent).toContain("已撤销 · 菜已从账单取消 · 由 Li 经办");
});

it("refuses a server reply naming a comp undone with a field it doesn't know", () => {
  expect(() => detailWith({ compedItems: [{ ...comp(true), reversible: "yes" }] })).toThrow();
});
