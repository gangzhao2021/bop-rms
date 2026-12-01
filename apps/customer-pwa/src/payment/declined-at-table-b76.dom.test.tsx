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
import { SessionPaymentResultPage } from "./SessionPaymentResultPage.js";

// Batch 76 (polish 58, v15 b72 live, B72T A round 3): a guest at a table whose card was declined
// read "Try another card or ask staff to pay at the counter" (zh 或到柜台请店员收款). Staff take
// payment at the table, so a dine-in guest is told that; a pickup customer still pays at the
// counter.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const id = (n: number) => "0198b076-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const declined = () =>
  Response.json(
    {
      schemaVersion: 1,
      payment: {
        checkoutSessionReference: id(1),
        paymentIntentReference: id(2),
        orderReference: id(3),
        status: "Failed",
        total: { amountMinor: "845", currency: "CAD" },
        payBy: new Date(Date.now() + 10 * 60_000).toISOString(),
        failure: "Declined",
      },
    },
    { headers: { "cache-control": "no-store" } },
  );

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
  vi.unstubAllGlobals();
});

async function declinedText(language: CustomerLanguage, store: CustomerStoreContext) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(() => Promise.resolve(declined())),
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
  return container.textContent ?? "";
}

it.each([
  ["en", "Try another card or ask staff to take payment at your table."],
  ["zh-Hans", "请换一张卡，或让店员在桌边收款。"],
] as const)(
  "a declined card at a table names the table, never the counter (%s)",
  async (language, said) => {
    const text = await declinedText(language, {
      storeName: "DEMO Store 2 (TEST)",
      serviceMode: "DineIn",
    });
    expect(text).toContain(said);
    expect(text).not.toMatch(/counter|柜台/u);
  },
);

it("a declined pickup payment still says to pay at the counter", async () => {
  const text = await declinedText("en", {
    storeName: "DEMO Store 2 (TEST)",
    serviceMode: "Pickup",
  });
  expect(text).toContain("Try another card or ask staff to pay at the counter.");
});
