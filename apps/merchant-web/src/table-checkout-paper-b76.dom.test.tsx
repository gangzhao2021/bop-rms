// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { buttonNamed, click, mount, settle, typeInto, until } from "./dom-test-kit.fixture.js";
import { TableCheckout } from "./TableCheckout.js";
import type { StaffDiningTable, StaffDiningTableSession } from "./dining-session-client.js";
import { setLanguageForTest } from "./i18n/i18n.js";

/**
 * Batch 76 (polish, b72 live table-paper-slip-amount and b69 live merged table C): a table paid on
 * paper during an outage is entered from its slip at checkout.
 * - 64: a slip that differs from the bill with no reason reached the confirm step, and only the
 *   server refused it (409 slip_amount_differs);
 * - 62: a refusal of the slip's amount stayed on screen, below Cancel checkout, after the slip was
 *   corrected and the confirm step opened;
 * - 63: the confirm step said "Count the cash first" / "Check the card machine shows Approved
 *   first" for money taken during the outage;
 * - 35: the panel around checkout learns at once that the bill was paid in full.
 */
afterEach(() => setLanguageForTest("en"));

const id = (n: number) => "0190a76b-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const csrf = "A".repeat(43);
const table = {
  tableReference: id(70),
  stableLabel: "T2",
  areaCode: "MAIN",
  capacity: 4,
  lifecycle: "Published",
  operationalState: "Available",
  blockReasonCode: null,
  aggregateVersion: 2,
  currentDiningSessionReference: id(2),
  elapsedMinutes: 30,
  qrCodeValidUntil: "2027-04-12T13:00:00.000Z",
  paymentTiming: "PayLater",
  session: { phase: "Closing", version: 7, orderReference: id(3) },
  staffRoundsAwaitingPayment: [],
} as unknown as StaffDiningTable;
const session = { phase: "Closing", version: 7, orderReference: id(3) } as StaffDiningTableSession;
/** $21.19 owed, tips off (no tip to choose). */
const bill = (paid: boolean) => ({
  diningSessionReference: id(2),
  sessionPhase: "Closing",
  sessionVersion: 7,
  paymentTiming: "PayLater",
  tableLabel: "T2",
  orderReference: id(3),
  rounds: [
    {
      roundNumber: 1,
      orderBatchReference: id(21),
      items: [
        {
          orderItemReference: id(901),
          quantity: 1,
          displayName: "Beef noodles (TEST)",
          subtotalMinor: "1875",
          totalMinor: "2119",
        },
      ],
      subtotalMinor: "1875",
      taxMinor: "244",
      totalMinor: "2119",
      paid,
    },
  ],
  owed: paid
    ? { subtotalMinor: "0", taxMinor: "0", totalMinor: "0" }
    : { subtotalMinor: "1875", taxMinor: "244", totalMinor: "2119" },
  consistent: true,
  tips: { enabled: false, tierPercents: [10, 15, 20] },
  split: null,
  waitingRounds: [],
  writeOff: null,
  onlinePayment: null,
  settlement: paid
    ? {
        method: "CardMachine",
        roundsMinor: "2119",
        tipMinor: "0",
        roundingMinor: "0",
        totalMinor: "2119",
        tenderedMinor: null,
        changeMinor: null,
        recordedAt: new Date().toISOString(),
        recordedAfterOutage: true,
      }
    : null,
});
const answer = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
/** An hour ago, as a datetime-local value on this machine's clock (no Store time zone given). */
function anHourAgo(): string {
  const at = new Date(Date.now() - 60 * 60 * 1000);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${String(at.getFullYear())}-${two(at.getMonth() + 1)}-${two(at.getDate())}T${two(at.getHours())}:${two(at.getMinutes())}`;
}

async function paperCheckout(
  settle_: (body: Record<string, unknown>) => Response,
  onSettled: (message: string, paidInFull: boolean) => void = () => undefined,
) {
  const sent: Record<string, unknown>[] = [];
  const fetcher = vi.fn<typeof fetch>(async (path, init) => {
    if (String(path).endsWith("/merchant/dining/table-bill")) return answer(bill(false));
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    sent.push(body);
    return settle_(body);
  });
  const view = await mount(
    <TableCheckout
      table={table}
      session={session}
      csrf={csrf}
      locked={false}
      canStart
      onChanged={() => undefined}
      onSettled={onSettled}
      fetcher={fetcher}
    />,
  );
  const { container } = view;
  await until(() => container.textContent?.includes("Total with tax") === true);
  const paper = [...container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].find(
    (box) => box.closest("label")?.textContent?.includes("Paid while the system was down"),
  );
  await click(paper);
  await typeInto(container.querySelector('input[type="datetime-local"]'), anHourAgo());
  return { container, sent };
}
const slipField = (container: HTMLElement) =>
  container.querySelector<HTMLInputElement>(".table-checkout__slip-amount input[inputmode]");
const reasonNamed = (container: HTMLElement, name: string) =>
  [...container.querySelectorAll<HTMLInputElement>('input[type="radio"]')].find((radio) =>
    radio.closest("label")?.textContent?.includes(name),
  );
const alerts = (container: HTMLElement) =>
  [...container.querySelectorAll('[role="alert"]')].map((node) => node.textContent ?? "");

describe("b76: a table paid on paper is checked against its slip before it is confirmed", () => {
  it("64: a slip that differs asks why before the confirm step, never only the server", async () => {
    const { container, sent } = await paperCheckout(() =>
      answer({ error: "slip_amount_differs", totalMinor: "2119" }, 409),
    );
    await typeInto(slipField(container), "21.69");
    const pay = buttonNamed(container, "Choose why the slip differs to take payment");
    expect(pay).toBeDefined();
    expect((pay as HTMLButtonElement).disabled).toBe(true);
    await click(pay);
    expect(container.querySelector('[role="alertdialog"]')).toBeNull();
    // Why chosen: the payment can be confirmed.
    await click(reasonNamed(container, "A price changed since the slip was written"));
    const ready = buttonNamed(container, "Paid on card machine · $21.19");
    expect((ready as HTMLButtonElement | undefined)?.disabled).toBe(false);
    // The same amount as the bill needs no reason.
    await typeInto(slipField(container), "21.19");
    expect(buttonNamed(container, "Paid on card machine · $21.19")).toBeDefined();
    expect(sent).toEqual([]);
  });

  it("62: a refused slip amount is said under the slip, and goes once the slip is corrected", async () => {
    const { container, sent } = await paperCheckout((body) =>
      body.slipAmountMinor === "5000"
        ? answer({ error: "slip_amount_invalid" }, 422)
        : answer({ status: "Recorded", bill: bill(true) }),
    );
    await typeInto(slipField(container), "50.00");
    await click(reasonNamed(container, "Charged the wrong amount"));
    await click(buttonNamed(container, "Paid on card machine · $21.19"));
    await click(buttonNamed(container, "Confirm $21.19 paid"));
    await until(() => sent.length === 1 && alerts(container).length > 0);
    const refusal = container.querySelector(".table-checkout__slip-amount [role='alert']");
    expect(refusal?.textContent).toBe(
      "Check the amount copied from the slip: it can't be more than twice the bill, and cash is in 5 cents. Nothing was recorded.",
    );
    // Said once, under the slip it is about (never below Cancel checkout).
    expect(alerts(container)).toHaveLength(1);
    expect(slipField(container)?.getAttribute("aria-invalid")).toBe("true");
    expect(slipField(container)?.getAttribute("aria-describedby")).toContain(refusal?.id);
    // Corrected: the refusal is gone, also on the confirm step.
    await typeInto(slipField(container), "21.19");
    expect(alerts(container)).toEqual([]);
    await click(buttonNamed(container, "Paid on card machine · $21.19"));
    expect(container.querySelector('[role="alertdialog"]')).not.toBeNull();
    expect(container.textContent).not.toContain("Check the amount copied from the slip");
  });

  it("62: opening the confirm step again leaves no earlier refusal on it", async () => {
    const { container, sent } = await paperCheckout(() =>
      answer({ error: "slip_difference_needs_manager", totalMinor: "2119" }, 409),
    );
    await typeInto(slipField(container), "14.19");
    await click(reasonNamed(container, "Charged the wrong amount"));
    await click(buttonNamed(container, "Paid on card machine · $21.19"));
    await click(buttonNamed(container, "Confirm $21.19 paid"));
    await until(() => sent.length === 1 && alerts(container).length > 0);
    expect(container.querySelector(".table-checkout__slip-amount [role='alert']")).not.toBeNull();
    await click(buttonNamed(container, "Paid on card machine · $21.19"));
    expect(container.querySelector('[role="alertdialog"]')).not.toBeNull();
    expect(alerts(container)).toEqual([]);
  });

  it("63: the confirm step of a paper payment asks to check the slip, not the machine or the cash", async () => {
    const { container } = await paperCheckout(() => answer({}, 500));
    await click(buttonNamed(container, "Paid on card machine · $21.19"));
    let dialog = container.querySelector('[role="alertdialog"]');
    expect(dialog?.textContent).toContain(
      "Check the amount and the time against the paper slip first. Once recorded, only a manager can refund it.",
    );
    expect(dialog?.textContent).not.toContain("Check the card machine shows Approved first");
    await click(buttonNamed(container, "Back"));
    const cash = [...container.querySelectorAll<HTMLInputElement>('input[name="table-method"]')][1];
    await click(cash);
    await click(buttonNamed(container, "Cash received · $21.20"));
    dialog = container.querySelector('[role="alertdialog"]');
    expect(dialog?.textContent).toContain("against the paper slip first");
    expect(dialog?.textContent).not.toContain("Count the cash first");
  });

  it("63: in Chinese too", async () => {
    setLanguageForTest("zh-Hans");
    const fetcher = vi.fn<typeof fetch>(async () => answer(bill(false)));
    const { container } = await mount(
      <TableCheckout
        table={table}
        session={session}
        csrf={csrf}
        locked={false}
        canStart
        onChanged={() => undefined}
        fetcher={fetcher}
      />,
    );
    await until(() => container.textContent?.includes("含税合计") === true);
    await click(container.querySelector<HTMLInputElement>('input[type="checkbox"]'));
    await typeInto(container.querySelector('input[type="datetime-local"]'), anHourAgo());
    await typeInto(slipField(container), "21.69");
    expect(buttonNamed(container, "先选纸单金额不同的原因再收款")).toBeDefined();
    await typeInto(slipField(container), "21.19");
    await click(buttonNamed(container, "已用刷卡机付款 · $21.19"));
    expect(container.querySelector('[role="alertdialog"]')?.textContent).toContain(
      "请先对照纸单核对金额和时间。",
    );
  });

  it("35: a whole payment recorded here tells the panel the bill is paid in full", async () => {
    const settled: [string, boolean][] = [];
    const { container } = await paperCheckout(
      () => answer({ status: "Recorded", bill: bill(true) }),
      (message, paidInFull) => settled.push([message, paidInFull]),
    );
    await click(buttonNamed(container, "Paid on card machine · $21.19"));
    await click(buttonNamed(container, "Confirm $21.19 paid"));
    await until(() => settled.length === 1);
    await settle();
    expect(settled[0]?.[1]).toBe(true);
    expect(buttonNamed(container, "Cancel checkout")).toBeUndefined();
  });
});
