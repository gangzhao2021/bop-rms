// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LanguageRoot, type CustomerLanguage } from "../i18n/i18n.js";
import { setCustomerCsrfCredential } from "../session/customer-transaction-context.js";
import { RetryCardPanel } from "./RetryCardPanel.js";
import { createSessionPaymentClient } from "./session-payment-client.js";
import { paymentStartFailureState } from "./SessionPaymentPage.js";

// WP-2423 batch 70 (DEC-UNPAID-ROUND-STAFF-PAYMENT, review): staff took the round's payment at the
// table while the guest's phone was still on the payment page. Paying, or trying another card, is
// refused by the server (`payment_paid_at_store`); the guest is told in plain words that staff
// already took payment and their phone wasn't charged, never "payment unavailable".

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const session = "01909993-0000-7000-8000-000000000001";
const refused = () =>
  Response.json(
    {
      schemaVersion: 1,
      error: {
        code: "payment_paid_at_store",
        messageKey: "customer.payment.paid_at_store",
      },
    },
    { status: 409 },
  );

let container: HTMLDivElement, root: Root;
beforeEach(() => {
  setCustomerCsrfCredential("a".repeat(43));
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  setCustomerCsrfCredential(null);
  vi.unstubAllGlobals();
});

const settle = async () => {
  for (let i = 0; i < 5; i += 1) await act(async () => await Promise.resolve());
};

it.each([
  [
    "en",
    "This round was paid with staff at your table, so there’s nothing to pay here. Your phone wasn’t charged.",
  ],
  ["zh-Hans", "这一轮已由店员在桌边收款，这里不用再付。您的手机没有扣款。"],
] as const)(
  "another card for a round staff already took says so plainly (%s)",
  async (language: CustomerLanguage, text) => {
    const fetch = vi.fn().mockResolvedValue(refused());
    vi.stubGlobal("fetch", fetch);
    await act(async () =>
      root.render(
        <LanguageRoot initial={language}>
          {() => (
            <RetryCardPanel
              checkoutSessionReference={session}
              total={{ amountMinor: "845", currency: "CAD" }}
              configuration={{
                mode: "stripe",
                publishableKey: "pk_test_SYNTHETIC",
                returnUrl: "https://example.test/checkout/result",
              }}
              online
              onSettled={() => undefined}
            />
          )}
        </LanguageRoot>,
      ),
    );
    const tryAnother = [...container.querySelectorAll("button")][0] as HTMLButtonElement;
    await act(async () => tryAnother.click());
    await settle();
    expect(fetch).toHaveBeenCalledTimes(1);
    const alert = container.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain(text);
    expect(container.textContent).not.toMatch(/paid_at_store|payment_|unavailable/iu);
  },
);

it("paying a round staff already took is refused as paid at the table, card offered or not", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(refused()));
  const error = await createSessionPaymentClient()
    .create(session, "01909993-0000-7000-8000-000000000002", "0")
    .catch((caught: unknown) => caught);
  expect(error).toMatchObject({ code: "paid_at_store" });
  // Staff can record the round only while no phone payment can take money, so this is safe to
  // say even after the card form was offered in this tab.
  expect(paymentStartFailureState(error, false)).toBe("paid_at_store");
  expect(paymentStartFailureState(error, true)).toBe("paid_at_store");
});
