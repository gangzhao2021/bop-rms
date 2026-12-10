// @vitest-environment jsdom
/**
 * Batch 80 polish (polish backlog items 83 and 81; b78 live, DEMO Store 2, TEST-only data): once
 * staff stop the guest's phone payment, the side panel says what happened once, and the Chinese
 * guidance reads as one paragraph with one wording for "don't prepare yet".
 */
import { useMemo, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { stoppedPhoneRoundGuidance, unpaidGuestRoundGuidance } from "./CurrentOrderQueuePage.js";
import { setLanguageForTest, t } from "./i18n/i18n.js";
import { PhonePaymentStoppedContext, StaffRoundPaymentAction } from "./StaffRoundPaymentAction.js";
import { mount, settle } from "./dom-test-kit.fixture.js";

const id = (n: number) => `01a80000-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
afterEach(() => {
  setLanguageForTest("en");
  document.body.innerHTML = "";
});
const csrf = "A".repeat(43);
const due = (phonePayment: string) => ({
  orderReference: id(1),
  orderBatchReference: id(2),
  orderMinor: "890",
  tipMinor: "0",
  totalMinor: "890",
  cashTotalMinor: "890",
  payBy: new Date(Date.now() + 20 * 60_000).toISOString(),
  enteredByStaff: false,
  cashAllowed: true,
  phonePayment,
});
const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
const stoppedNote =
  "The guest's phone payment is stopped and nothing was charged on it. Take the payment here now; their phone can't pay this round any more.";
const failedNote = "The guest's phone payment for this round didn't go through";

function Page({
  fetcher,
  phonePaymentStopped = false,
}: {
  readonly fetcher: typeof fetch;
  readonly phonePaymentStopped?: boolean;
}) {
  // The Orders page's own record of the rounds stopped here (CurrentOrderQueuePage).
  const [stopped, setStopped] = useState<ReadonlySet<string>>(new Set());
  const value = useMemo(
    () => ({
      stopped,
      onStopped: (reference: string) => setStopped(new Set(stopped).add(reference)),
    }),
    [stopped],
  );
  const read = (url: string) => (signal: AbortSignal) =>
    fetcher(url, { signal }).then(async (response) => (await response.json()) as never);
  return (
    <PhonePaymentStoppedContext.Provider value={value}>
      <StaffRoundPaymentAction
        label="Take payment at the table"
        csrf={csrf}
        fetcher={fetcher}
        orderReference={id(1)}
        orderBatchReference={id(2)}
        amountDueMinor={null}
        loadRoundDue={read("/merchant/orders/round-payment/preview")}
        stopPhonePayment={read("/merchant/orders/round-payment/stop-phone-payment")}
        phonePaymentStopped={phonePaymentStopped}
        recordedAfterOutage={false}
        onRecorded={() => undefined}
      />
    </PhonePaymentStoppedContext.Provider>
  );
}
const button = (container: HTMLElement, text: string) =>
  [...container.querySelectorAll("button")].find((entry) => entry.textContent === text);

describe("83: after Stop the phone payment, the panel says it once", () => {
  it("the take-payment form leaves it to the round's guidance once stopped here", async () => {
    const fetcher = vi.fn<typeof fetch>(async (url) =>
      json(due(String(url).endsWith("/stop-phone-payment") ? "Started" : "Open")),
    );
    const { container } = await mount(<Page fetcher={fetcher} />);
    button(container, "Take payment at the table")?.click();
    await settle();
    button(container, "Stop the phone payment")?.click();
    await settle();
    // The form is ready to take it, without repeating the guidance's facts.
    expect(button(container, "Paid on card machine · $8.90")).toBeTruthy();
    expect(container.textContent).not.toContain(stoppedNote);
    expect(container.textContent).not.toContain(failedNote);
  });

  it("nor after a reload, when only the server's record says it was stopped", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => json(due("Started")));
    const { container } = await mount(<Page fetcher={fetcher} phonePaymentStopped />);
    button(container, "Take payment at the table")?.click();
    await settle();
    expect(button(container, "Paid on card machine · $8.90")).toBeTruthy();
    expect(container.textContent).not.toContain(failedNote);
    expect(container.textContent).not.toContain(stoppedNote);
  });

  it("a phone payment that ended by itself still says so in the form", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => json(due("Started")));
    const { container } = await mount(<Page fetcher={fetcher} />);
    button(container, "Take payment at the table")?.click();
    await settle();
    expect(container.textContent).toContain(failedNote);
  });
});

describe("81: the Chinese guidance", () => {
  it("joins its sentences with no space and says 先不要制作 everywhere", () => {
    setLanguageForTest("zh-Hans");
    for (const text of [
      stoppedPhoneRoundGuidance(true),
      stoppedPhoneRoundGuidance(false),
      unpaidGuestRoundGuidance(true, true),
      unpaidGuestRoundGuidance(false, false),
    ]) {
      expect(text).not.toMatch(/[。！？；] /u);
      expect(text).not.toContain("先不要做");
    }
    expect(stoppedPhoneRoundGuidance(true)).toContain(
      "顾客的手机已不能再付这一轮。如果顾客不付款，请在下方取消。",
    );
    expect(t("Taking payment at the table · don't prepare yet")).toBe("在桌边收款 · 先不要制作");
    // English keeps one space between its sentences.
    setLanguageForTest("en");
    expect(stoppedPhoneRoundGuidance(true)).toContain(
      "can't pay this round any more. If they won't pay, cancel it below.",
    );
  });
});
