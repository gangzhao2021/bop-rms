import { describe, expect, it, vi } from "vitest";
import { paidNoteText } from "./counter-payment.js";
import { setLanguageForTest } from "./i18n/i18n.js";
import { paperHandoverNotRecordedText } from "./StaffOrderEntryPage.js";
import { createCounterOrderClient } from "./staff-order-entry.js";

const ref = (n: number) => "01a70000-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const at = "2026-11-30T14:00:00.000Z";
const placed = {
  status: "Placed",
  orderReference: ref(2),
  orderBatchReference: ref(3),
  orderNumber: "7",
  orderVersion: 1,
  orderMinor: "2190",
  tipMinor: "0",
  totalMinor: "2190",
  payBy: "2026-11-30T18:00:00.000Z",
  recordedAfterOutage: true,
};
const answer = (body: Record<string, unknown>) =>
  vi.fn(
    async () =>
      new Response(JSON.stringify({ ...placed, ...body }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
  );

describe("a paper order already handed over during the outage (WP-2423 batch 70 review, G5)", () => {
  it("sends the slip's time with the order and reads whether it was recorded", async () => {
    const fetcher = answer({ handover: { status: "Recorded", handedOverAt: at } });
    const client = createCounterOrderClient("csrf", fetcher as unknown as typeof fetch);
    const order = await client.placeOrder({
      operationReference: ref(1),
      lines: [],
      tip: { kind: "None" },
      recordedAfterOutage: true,
      paperHandedOver: { handedOverAt: at },
    });
    const call = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    const sent = JSON.parse(String(call[1].body)) as Record<string, unknown>;
    expect(sent.paperHandedOver).toEqual({ handedOverAt: at });
    expect(order.handover).toBe("Recorded");
    const missed = await createCounterOrderClient(
      "csrf",
      answer({ handoverError: "handover_not_recorded" }) as unknown as typeof fetch,
    ).placeOrder({
      operationReference: ref(1),
      lines: [],
      tip: { kind: "None" },
      recordedAfterOutage: true,
      paperHandedOver: { handedOverAt: at },
    });
    expect(missed.handover).toBe("NotRecorded");
    // A send that did not say so never reads an answer about it.
    await expect(
      createCounterOrderClient(
        "csrf",
        answer({ handover: { status: "Recorded", handedOverAt: at } }) as unknown as typeof fetch,
      ).placeOrder({
        operationReference: ref(1),
        lines: [],
        tip: { kind: "None" },
        recordedAfterOutage: true,
      }),
    ).rejects.toMatchObject({ code: "Unavailable" });
    const plain = await createCounterOrderClient(
      "csrf",
      answer({}) as unknown as typeof fetch,
    ).placeOrder({
      operationReference: ref(1),
      lines: [],
      tip: { kind: "None" },
      recordedAfterOutage: true,
    });
    expect(plain.handover).toBeUndefined();
  });

  it("says plainly that the kitchen and Pickup (or the table) finish it, or that staff finish it by hand", () => {
    const base = { recordedAfterOutage: true, acceptance: "Accepted" as const };
    expect(paidNoteText({ ...base, tableMode: false, handedOver: true })).toBe(
      "Recorded after the outage as already handed over. The kitchen and Pickup finish it by themselves within a minute; nothing to tap.",
    );
    expect(paidNoteText({ ...base, tableMode: true, handedOver: true })).toContain(
      "the table's order finish it by themselves",
    );
    // Not marked: as before.
    expect(paidNoteText({ ...base, tableMode: false })).toContain("mark it ready in Kitchen");
    expect(paperHandoverNotRecordedText(false)).toBe(
      "It could not be marked as already handed over. Finish it by hand: mark it done in Kitchen and handed over in Pickup.",
    );
    setLanguageForTest("zh-Hans");
    try {
      expect(paidNoteText({ ...base, tableMode: false, handedOver: true })).toBe(
        "已按停电/断网时已交给客人补录。厨房和取餐页会在一分钟内自动收尾，不用再点。",
      );
      expect(paperHandoverNotRecordedText(true)).toContain("请手动收尾");
    } finally {
      setLanguageForTest("en");
    }
  });
});
