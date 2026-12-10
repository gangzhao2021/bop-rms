// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LanguageRoot, type CustomerLanguage } from "../i18n/i18n.js";
import {
  setCheckoutSessionReference,
  setCustomerCsrfCredential,
} from "../session/customer-transaction-context.js";
import type { CustomerStoreContext } from "../journey/CustomerPage.js";
import {
  internalSimulationOrigin,
  loadRuntimePaymentConfiguration,
  resetRuntimePaymentConfiguration,
} from "./payment-runtime-configuration.js";
import { SessionPaymentResultPage } from "./SessionPaymentResultPage.js";

// Batch 80 polish (v15 b78/b79 live): the payment result page says a decline once (88), and a
// payment the guest can still finish has one solid action with "Pay" as the current step (94).

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const id = (n: number) => "0198b080-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const answer = (status: "Failed" | "Pending" | "Succeeded", failure: string | null) =>
  Response.json(
    {
      schemaVersion: 1,
      payment: {
        checkoutSessionReference: id(1),
        paymentIntentReference: id(2),
        orderReference: id(3),
        status,
        total: { amountMinor: "777", currency: "CAD" },
        payBy: new Date(Date.now() + 10 * 60_000).toISOString(),
        failure,
      },
    },
    { headers: { "cache-control": "no-store" } },
  );
const pickup: CustomerStoreContext = { storeName: "DEMO Store 2 (TEST)", serviceMode: "Pickup" };
const table: CustomerStoreContext = { storeName: "DEMO Store 2 (TEST)", serviceMode: "DineIn" };

let container: HTMLDivElement, root: Root;
beforeEach(() => {
  setCustomerCsrfCredential("a".repeat(43));
  setCheckoutSessionReference(id(1));
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  setCheckoutSessionReference(null);
  setCustomerCsrfCredential(null);
  resetRuntimePaymentConfiguration();
  vi.unstubAllGlobals();
});

async function show(
  language: CustomerLanguage,
  store: CustomerStoreContext,
  read: () => Response,
): Promise<HTMLDivElement> {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(() => Promise.resolve(read())),
  );
  await act(async () =>
    root.render(
      <LanguageRoot initial={language}>
        {() => (
          <MemoryRouter initialEntries={["/checkout/result"]}>
            <SessionPaymentResultPage store={store} />
          </MemoryRouter>
        )}
      </LanguageRoot>,
    ),
  );
  for (let i = 0; i < 10; i += 1) await act(async () => await Promise.resolve());
  return container;
}

const currentStep = (page: HTMLElement) =>
  page.querySelector('.checkout-progress [aria-current="step"]')?.textContent;

it.each([
  ["en", pickup, "Your card was declined", "Try another card or ask staff to pay at the counter."],
  [
    "en",
    table,
    "Your card was declined",
    "Try another card or ask staff to take payment at your table.",
  ],
  ["zh-Hans", pickup, "您的银行卡被拒", "请换一张卡，或到柜台请店员收款。"],
  ["zh-Hans", table, "您的银行卡被拒", "请换一张卡，或让店员在桌边收款。"],
] as const)(
  "polish 88: a declined card is said once ($0, $1.serviceMode)",
  async (language, store, declined, next) => {
    const page = await show(language, store, () => answer("Failed", "Declined"));
    expect((page.textContent ?? "").split(declined).length - 1).toBe(1);
    expect(page.querySelector(".payment-result-page__intro")?.textContent).toContain(declined);
    expect(page.querySelector(".payment-result-page__message")?.textContent).toBe(next);
  },
);

it("polish 94: a payment still to finish has one solid action and 'Pay' is the current step", async () => {
  await loadRuntimePaymentConfiguration({
    location: { origin: internalSimulationOrigin, hostname: "127.0.0.1" },
    fetcher: () =>
      Promise.resolve(
        Response.json({ schemaVersion: 1, mode: "simulation", internalTestEntry: true }),
      ),
  });
  const page = await show("en", pickup, () => answer("Pending", null));
  expect(page.querySelector("h2")?.textContent).toBe("Payment not confirmed yet");
  expect(page.querySelector(".payment-result-page__retry")?.textContent).toBe("Finish paying");
  const check = [...page.querySelectorAll("button")].find(
    (button) => button.textContent === "Check payment status",
  );
  expect(check?.className).toContain("payment-result-page__refresh--secondary");
  expect(currentStep(page)).toBe("Pay");
});

it("polish 94: a declined card with another to try is still at 'Pay'; a paid one is 'Done'", async () => {
  expect(currentStep(await show("en", pickup, () => answer("Failed", "Declined")))).toBe("Pay");
  act(() => root.unmount());
  root = createRoot(container);
  const paid = await show("en", pickup, () => answer("Succeeded", null));
  expect(currentStep(paid)).toBe("Done");
  // With nothing to finish, checking the status stays the page's solid action.
  expect(paid.querySelector(".payment-result-page__refresh--secondary")).toBeNull();
});

it("polish 94 review: a payment that hasn't started is still at 'Pay', never 'Done'", async () => {
  for (const language of ["en", "zh-Hans"] as const) {
    const page = await show(language, pickup, () =>
      Response.json(
        {
          schemaVersion: 1,
          payment: {
            checkoutSessionReference: id(1),
            paymentIntentReference: null,
            orderReference: null,
            status: "Pending",
            total: null,
            payBy: null,
            failure: null,
          },
        },
        { headers: { "cache-control": "no-store" } },
      ),
    );
    expect(page.querySelector("h2")?.textContent).toBe(
      language === "en" ? "Your payment hasn’t started" : "付款还没有开始",
    );
    expect(currentStep(page)).toBe(language === "en" ? "Pay" : "付款");
    act(() => root.unmount());
    root = createRoot(container);
  }
});
