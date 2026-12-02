// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { StaffRoundPaymentAction } from "./StaffRoundPaymentAction.js";
import { createCounterOrderClient, parseRoundPaymentDue } from "./staff-order-entry.js";
import { unpaidGuestRoundGuidance } from "./CurrentOrderQueuePage.js";
import { guestRoundPaymentNotice } from "./DiningSessionWorkspace.js";
import { mount, settle } from "./dom-test-kit.fixture.js";

// WP-2423 batch 70 (DEC-UNPAID-ROUND-STAFF-PAYMENT, runbook gap G13): a guest's round at a
// pay-first table that nobody paid for is taken on the card machine or in cash from the order,
// never cancelled and typed in again.

const csrf = "A".repeat(43);
const order = "0198a7c0-0000-7000-8000-000000000001";
const batch = "0198a7c0-0000-7000-8000-000000000002";
afterEach(() => {
  document.body.innerHTML = "";
});

const due = (extra: Record<string, unknown> = {}) => ({
  orderReference: order,
  orderBatchReference: batch,
  orderMinor: "735",
  tipMinor: "110",
  totalMinor: "845",
  cashTotalMinor: "845",
  payBy: new Date(Date.now() + 20 * 60_000).toISOString(),
  enteredByStaff: false,
  cashAllowed: true,
  phonePayment: "None",
  ...extra,
});
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

function server(preview: Record<string, unknown> | Record<string, unknown>[], answers: Response[]) {
  const bodies: { url: string; body: Record<string, unknown> }[] = [];
  const previews = Array.isArray(preview) ? [...preview] : [preview];
  const fetcher = vi.fn<typeof fetch>(async (url, init) => {
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    bodies.push({ url: String(url), body });
    if (
      String(url).endsWith("/merchant/orders/round-payment/preview") ||
      String(url).endsWith("/merchant/orders/round-payment/stop-phone-payment")
    )
      return json(previews.length > 1 ? previews.shift() : previews[0]);
    expect(String(url)).toBe("/merchant/orders/card-machine-payment");
    return answers.shift() ?? json({}, 503);
  });
  return { fetcher, bodies };
}
const button = (container: HTMLElement, text: string) =>
  [...container.querySelectorAll("button")].find((entry) =>
    entry.textContent?.includes(text),
  ) as HTMLButtonElement;
const radio = (container: HTMLElement, name: string) =>
  [...container.querySelectorAll("label")]
    .find((label) => label.textContent?.trim() === name)
    ?.querySelector("input") as HTMLInputElement;
const type = (input: HTMLInputElement, value: string) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
};
const paid = (extra: Record<string, unknown> = {}) =>
  json({
    status: "Recorded",
    orderReference: order,
    orderBatchReference: batch,
    amountMinor: "845",
    recordingReason: "AtCounter",
    takenAt: "2026-11-30T20:00:00.000Z",
    recordedAt: "2026-11-30T20:00:00.000Z",
    acceptance: "Accepted",
    ...extra,
  });
const action = (fetcher: typeof fetch, onRecorded = vi.fn()) => (
  <StaffRoundPaymentAction
    label="Take payment at the table"
    csrf={csrf}
    fetcher={fetcher}
    orderReference={order}
    orderBatchReference={batch}
    amountDueMinor={null}
    loadRoundDue={(signal) =>
      createCounterOrderClient(csrf, fetcher).previewRoundPayment(order, batch, signal)
    }
    stopPhonePayment={(signal) =>
      createCounterOrderClient(csrf, fetcher).stopRoundPhonePayment(order, batch, signal)
    }
    payBy={new Date(Date.now() + 20 * 60_000).toISOString()}
    recordedAfterOutage={false}
    timeZone="America/Toronto"
    onRecorded={onRecorded}
  />
);

describe("taking a guest's unpaid round at the table", () => {
  it("reads the amount with the guest's tip and records it on the card machine", async () => {
    const onRecorded = vi.fn();
    const { fetcher, bodies } = server(due(), [paid()]);
    const { container } = await mount(action(fetcher, onRecorded));
    button(container, "Take payment at the table").click();
    await settle();
    expect(bodies[0]).toEqual({
      url: "/merchant/orders/round-payment/preview",
      body: { orderReference: order, orderBatchReference: batch },
    });
    expect(container.textContent).toContain("Charge $8.45 on the card machine first");
    expect(container.textContent).toContain(
      "Includes the $1.10 tip the guest chose on their phone.",
    );
    // How the guest pays: the card machine, or cash at the table.
    expect(radio(container, "Card machine").checked).toBe(true);
    expect(radio(container, "Cash")).toBeTruthy();
    button(container, "Paid on card machine · $8.45").click();
    await settle();
    expect(bodies[1]?.body).toMatchObject({
      orderReference: order,
      orderBatchReference: batch,
      expectedTotalMinor: "845",
      slipReference: null,
      takenAt: null,
    });
    expect(bodies[1]?.body).not.toHaveProperty("tenderedMinor");
    expect(container.textContent).toContain("Paid and sent to the kitchen.");
    expect(onRecorded).toHaveBeenCalledTimes(1);
  });

  it("takes it in cash, rounded to 5 cents, with the change", async () => {
    const { fetcher, bodies } = server(
      due({ totalMinor: "843", tipMinor: "108", cashTotalMinor: "845" }),
      [
        paid({
          amountMinor: "843",
          cash: {
            cashTotalMinor: "845",
            roundingMinor: "2",
            tenderedMinor: "1000",
            changeMinor: "155",
          },
        }),
      ],
    );
    const { container } = await mount(action(fetcher));
    button(container, "Take payment at the table").click();
    await settle();
    radio(container, "Cash").click();
    await settle();
    expect(container.textContent).toContain(
      "Take $8.45 in cash (rounded to 5 cents), count it, then record it here. The kitchen starts this round once it is recorded.",
    );
    type(container.querySelector('input[inputmode="decimal"]') as HTMLInputElement, "10.00");
    await settle();
    button(container, "Cash received · $8.45").click();
    await settle();
    expect(bodies[1]?.body).toMatchObject({ expectedTotalMinor: "843", tenderedMinor: "1000" });
    expect(container.textContent).toContain("Give $1.55 change.");
  });

  // Batch 72 (v15 b70 live): opening the form stopped the guest's phone payment by itself; staff
  // who then pressed Cancel left the guest unable to pay on the phone and Orders saying the card
  // was declined. Opening now only reads; staff stop the phone payment themselves.
  it("opening it leaves the guest's phone payment alone; staff stop it themselves before charging", async () => {
    const { fetcher, bodies } = server(
      [due({ phonePayment: "Open" }), due({ phonePayment: "Open" })],
      [],
    );
    const { container } = await mount(action(fetcher));
    button(container, "Take payment at the table").click();
    await settle();
    expect(container.textContent).toContain(
      "The guest has this round's payment open on their phone. If they'd rather pay you here, stop the phone payment first so the round can't be paid twice.",
    );
    expect(container.textContent).not.toContain("declined");
    expect(button(container, "Paid on card machine")).toBeUndefined();
    expect(radio(container, "Cash")).toBeUndefined();
    expect(button(container, "Stop the phone payment")).toBeTruthy();
    // Staff close it again: nothing but the read was sent, so the guest can still pay on the phone.
    button(container, "Cancel").click();
    await settle();
    expect(bodies.map((entry) => entry.url)).toEqual(["/merchant/orders/round-payment/preview"]);
    button(container, "Take payment at the table").click();
    await settle();
    expect(bodies.map((entry) => entry.url)).toEqual([
      "/merchant/orders/round-payment/preview",
      "/merchant/orders/round-payment/preview",
    ]);
    expect(button(container, "Stop the phone payment")).toBeTruthy();
  });

  it("stops the phone payment only when staff ask, and waits while it may still go through", async () => {
    const { fetcher, bodies } = server(
      [
        due({ phonePayment: "Open" }),
        due({ phonePayment: "Open" }),
        due({ phonePayment: "Started" }),
      ],
      [paid()],
    );
    const { container } = await mount(action(fetcher));
    button(container, "Take payment at the table").click();
    await settle();
    button(container, "Stop the phone payment").click();
    await settle();
    // The card provider couldn't stop it yet: still no charge, and the way out.
    expect(container.textContent).toContain(
      "The guest's phone payment for this round may still go through, so don't charge the card machine or take cash yet.",
    );
    expect(container.textContent).toContain(
      "a manager cancels the round after checking with the guest, then you enter it for the table and charge it on the card machine",
    );
    expect(button(container, "Paid on card machine")).toBeUndefined();
    expect(radio(container, "Cash")).toBeUndefined();
    // A minute later: asked again, it is stopped, so staff take it.
    button(container, "Check again").click();
    await settle();
    expect(bodies.map((entry) => entry.url)).toEqual([
      "/merchant/orders/round-payment/preview",
      "/merchant/orders/round-payment/stop-phone-payment",
      "/merchant/orders/round-payment/stop-phone-payment",
    ]);
    expect(container.textContent).toContain(
      "The guest's phone payment is stopped and nothing was charged on it. Take the payment here now; their phone can't pay this round any more.",
    );
    button(container, "Paid on card machine · $8.45").click();
    await settle();
    expect(container.textContent).toContain("Paid and sent to the kitchen.");
  });

  it("warns that the guest started paying on the phone, and says when the phone's payment won", async () => {
    const { fetcher } = server(due({ phonePayment: "Started" }), [
      json({ error: "paid_online" }, 409),
    ]);
    const { container } = await mount(action(fetcher));
    button(container, "Take payment at the table").click();
    await settle();
    expect(container.textContent).toContain(
      "The guest's phone payment for this round didn't go through, and nothing was charged on it. Tell them you're taking it here; once it's recorded, their phone can't pay this round.",
    );
    expect(container.textContent).not.toContain("declined");
    button(container, "Paid on card machine · $8.45").click();
    await settle();
    expect(container.textContent).toContain(
      "The guest just paid for this round on their phone, so nothing was recorded here. If you charged the card machine for it, refund that charge on the machine.",
    );
  });

  it("refuses while the phone payment is still going through, nothing recorded", async () => {
    const { fetcher } = server(due({ phonePayment: "Started" }), [
      json({ error: "phone_payment_open" }, 409),
    ]);
    const { container } = await mount(action(fetcher));
    button(container, "Take payment at the table").click();
    await settle();
    button(container, "Paid on card machine · $8.45").click();
    await settle();
    expect(container.textContent).toContain(
      "The guest's phone payment for this round is still going through, so nothing was recorded.",
    );
  });

  it("does not offer a charge once the guest paid on their phone", async () => {
    const { fetcher, bodies } = server(due({ phonePayment: "Paid" }), []);
    const { container } = await mount(action(fetcher));
    button(container, "Take payment at the table").click();
    await settle();
    expect(container.textContent).toContain(
      "The guest already paid for this round on their phone. Don't charge it.",
    );
    expect(button(container, "Paid on card machine")).toBeUndefined();
    expect(bodies).toHaveLength(1);
  });
});

describe("what staff read", () => {
  it("reads only a well-formed amount", () => {
    expect(parseRoundPaymentDue(due()).totalMinor).toBe("845");
    expect(parseRoundPaymentDue(due({ phonePayment: "Open" })).phonePayment).toBe("Open");
    for (const bad of [
      due({ totalMinor: "8.45" }),
      due({ phonePayment: "Maybe" }),
      due({ cashAllowed: "yes" }),
      { ...due(), extra: 1 },
    ])
      expect(() => parseRoundPaymentDue(bad)).toThrow();
  });

  it("Orders tells staff to take it on the card machine or in cash, never to cancel and retype it", () => {
    for (const canCancel of [true, false]) {
      const text = unpaidGuestRoundGuidance(canCancel, true);
      expect(text).toContain(
        "If they'd rather pay you, or their phone can't start the payment, take it below on the card machine or in cash; nothing is entered again.",
      );
      expect(text).not.toContain("take the order for the table");
    }
    expect(unpaidGuestRoundGuidance(false, false)).toContain(
      "a staff member who takes orders can take it on this order, on the card machine or in cash.",
    );
  });

  it("Tables says the same", () => {
    const payBy = "2027-03-01T13:30:00.000Z";
    const notice = guestRoundPaymentNotice(
      {
        guestRoundsAwaitingPayment: [
          { orderReference: order, orderBatchReference: batch, roundNumber: 1, payBy },
        ],
      } as never,
      Date.parse(payBy) - 30 * 60_000,
      "America/Toronto",
    );
    expect(notice?.text).toContain(
      "take it on the card machine or in cash on the table's order; nothing is entered again.",
    );
    expect(notice?.text).not.toContain("take the order for the table");
  });
});
