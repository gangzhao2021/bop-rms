import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it } from "vitest";
import {
  CurrentOrderLines,
  CurrentOrderQueueRows,
  failedPaymentBatches,
  phoneStoppedBatches,
} from "./CurrentOrderQueuePage.js";
import { parseCurrentOrderDetail, parseCurrentOrderQueue } from "./current-order-queue-client.js";
import { currentOrderDetailFixture, CURRENT_ORDER_REFS } from "./current-order-queue.fixtures.js";
import { setLanguageForTest } from "./i18n/i18n.js";

/**
 * Batch 77 (b76 live, DEMO Store 2 order 22): after staff stopped the guest's phone payment to take
 * the round at the table, the round said "Taking payment at the table" only while the side panel
 * that stopped it stayed open. The in-app language switch and "Open full page" (and a reload or
 * another device) read "Payment failed · don't prepare" again, because only that panel knew. The
 * server now says so in the round's payment due (TEST-only data, parsed by the real client), and
 * every view reads it from there, with no page memory.
 */
afterEach(() => setLanguageForTest("en"));

const id = (n: number) => `01a77000-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
const batch = (n: number, second: Record<string, unknown> = {}) => ({
  orderBatchReference: id(n),
  sequence: n - 89,
  acceptanceStatus: "Accepted",
  canRequestAcceptance: false,
  canCancel: false,
  staffCancellation: null,
  canCancelItems: false,
  paymentDue: null,
  ...second,
});
const failed = (stopped: boolean) => ({
  acceptanceStatus: "NotAccepted",
  paymentDue: {
    status: "Failed",
    cancelsAt: "2026-12-01T23:36:00.000Z",
    ...(stopped ? { phonePaymentStopped: true } : {}),
  },
});
const queue = (second: Record<string, unknown>) =>
  parseCurrentOrderQueue({
    items: [
      {
        orderReference: id(1),
        orderNumber: "22",
        orderType: "DineIn",
        sourceChannel: "Qr",
        submittedAt: "2026-12-01T23:05:00.000Z",
        observedAt: "2026-12-01T23:10:00.000Z",
        initialBatchReference: id(90),
        batches: [batch(90), batch(91, second)],
        canRequestAcceptance: false,
        unfulfillable: null,
        pickupNotCollected: false,
        acceptBy: null,
        awaitingPayment: false,
        currentPhase: "Accepted",
        currentVersion: 3,
      },
    ],
    nextAfterOrderReference: null,
  });
const rows = (second: Record<string, unknown>) =>
  renderToStaticMarkup(
    <CurrentOrderQueueRows
      view={queue(second)}
      timeZone="America/Toronto"
      now={Date.parse("2026-12-01T23:10:00.000Z")}
    />,
  );

it("batch 77: a round whose phone payment staff stopped says so from the server, in every view and language", () => {
  // Before: "Round 2: Payment failed · will be cancelled automatically at 18:36" once the panel
  // that stopped it was gone (language switch, full page, reload, another device).
  const stopped = rows(failed(true));
  expect(stopped).toContain(
    "Round 2: Taking payment at the table · cancelled automatically at 18:36 unless paid",
  );
  expect(stopped).not.toContain("Payment failed");
  expect(stopped).not.toContain("finish paying on their phone");
  setLanguageForTest("zh-Hans");
  const chinese = rows(failed(true));
  expect(chinese).not.toContain("付款失败");
  expect(chinese).not.toContain("Taking payment");
  setLanguageForTest("en");
  // A phone payment that failed by itself still says so.
  expect(rows(failed(false))).toContain(
    "Round 2: Payment failed · will be cancelled automatically at 18:36",
  );
  expect(phoneStoppedBatches(queue(failed(true)))).toEqual(new Set([id(91)]));
  expect(phoneStoppedBatches(queue(failed(false)))).toEqual(new Set());
});

it("batch 77: the round's dish line reads 'Taking payment at the table' from the server's record", () => {
  const detail = currentOrderDetailFixture(CURRENT_ORDER_REFS.awaitingAcceptance);
  if (detail === null) throw new Error("fixture");
  const read = parseCurrentOrderDetail(detail, detail.order.orderReference);
  const round = read.lines.items[0]?.orderBatchReference ?? "";
  const lines = (stopped: boolean) =>
    renderToStaticMarkup(
      <CurrentOrderLines
        lines={read.lines}
        failedPaymentBatches={new Set([round])}
        phoneStoppedBatches={new Set(stopped ? [round] : [])}
      />,
    );
  expect(lines(true)).toContain("Taking payment at the table · don&#x27;t prepare yet");
  expect(lines(true)).not.toContain("Payment failed");
  expect(lines(false)).toContain("Payment failed · don&#x27;t prepare");
  setLanguageForTest("zh-Hans");
  expect(lines(true)).toContain("在桌边收款 · 先不要制作");
  expect(lines(true)).not.toContain("付款失败");
  // The full page and the side panel take both sets from the same read.
  const view = queue(failed(true));
  expect(failedPaymentBatches(view).has(id(91))).toBe(true);
  expect(phoneStoppedBatches(view).has(id(91))).toBe(true);
});

it("batch 77: the stopped mark is read only as true, on a failed round", () => {
  expect(() =>
    queue({
      acceptanceStatus: "NotAccepted",
      paymentDue: {
        status: "Awaiting",
        cancelsAt: "2026-12-01T23:36:00.000Z",
        phonePaymentStopped: true,
      },
    }),
  ).toThrow();
  expect(() =>
    queue({
      acceptanceStatus: "NotAccepted",
      paymentDue: {
        status: "Failed",
        cancelsAt: "2026-12-01T23:36:00.000Z",
        phonePaymentStopped: false,
      },
    }),
  ).toThrow();
});
