// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LanguageRoot } from "../i18n/i18n.js";
import { reopensAtMidnight } from "../store/store-hours-text.js";
import {
  EntryContextPage,
  EntryContextView,
  midnightRecheckDelaysMs,
  midnightRecheckLimit,
} from "./EntryContextPage.js";
import type {
  CustomerEntryClient,
  CustomerEntryEstablishedContext,
  CustomerEntryScreenState,
} from "./types.js";

// Batch 80 (polish 85, v15 b78 live, DEMO Store 2 B79C A): DEMO Store 2 is open 00:00–23:59:59
// every day. Opening a table link right at 23:59:59 read "Closed now · Opens tomorrow at
// 12:00 a.m. Open 24 hours today." with "Check again", and stayed closed until the guest tapped it.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

const allDay = [{ startLocalTime: "00:00:00", endLocalTime: "23:59:59", endsNextDay: false }];
const midnight = { localDate: "2026-12-11", startLocalTime: "00:00:00" };
const closedAtMidnight = (
  end = "23:59:59",
): Extract<CustomerEntryScreenState, { kind: "NotAccepting" }> => ({
  kind: "NotAccepting",
  storeDisplayName: "DEMO Store 2 – not production",
  paused: false,
  todayHours: [{ start: "00:00:00", end, endsNextDay: false }],
  todayKind: null,
  nextOpening: midnight,
  localDate: "2026-12-10",
});
const open: CustomerEntryScreenState = {
  kind: "Established",
  context: {
    brandDisplayName: "Internal test brand",
    storeDisplayName: "DEMO Store 2 – not production",
    publicStoreReference: "0198b080-0000-7000-8000-0000000000d2",
    publicTableReference: "0198b080-0000-7000-8000-0000000000a1",
    channel: "DineIn",
    operatingState: "Open",
    availableServiceModes: ["DineIn"],
    locale: "en-CA",
    contextExpiresAt: "2026-12-11T06:00:00.000Z",
    csrfToken: "A".repeat(43),
  } satisfies CustomerEntryEstablishedContext,
};

it("a day open 00:00–23:59:59 (or 00:00–23:59) closed until midnight reopens within a minute", () => {
  expect(reopensAtMidnight(allDay, midnight, "2026-12-10")).toBe(true);
  expect(
    reopensAtMidnight(
      [{ startLocalTime: "00:00:00", endLocalTime: "23:59:00", endsNextDay: false }],
      midnight,
      "2026-12-10",
    ),
  ).toBe(true);
  // Not a 24-hour day, a later opening, or another day: a real closing.
  expect(
    reopensAtMidnight(
      [{ startLocalTime: "11:00:00", endLocalTime: "23:59:59", endsNextDay: false }],
      midnight,
      "2026-12-10",
    ),
  ).toBe(false);
  expect(
    reopensAtMidnight(
      allDay,
      { localDate: "2026-12-11", startLocalTime: "11:00:00" },
      "2026-12-10",
    ),
  ).toBe(false);
  expect(reopensAtMidnight(allDay, { ...midnight, localDate: "2026-12-12" }, "2026-12-10")).toBe(
    false,
  );
  expect(reopensAtMidnight(allDay, null, "2026-12-10")).toBe(false);
});

it("the closed page never says 'Open 24 hours today' beside 'Closed now'", () => {
  for (const language of ["en", "zh-Hans"] as const) {
    const text = renderToStaticMarkup(
      <LanguageRoot initial={language}>
        {() => (
          <MemoryRouter>
            <EntryContextView
              headingRef={{ current: null }}
              onContinue={() => undefined}
              onRetry={() => undefined}
              state={closedAtMidnight()}
            />
          </MemoryRouter>
        )}
      </LanguageRoot>,
    );
    expect(text).toMatch(/Closed now|现在不营业|已打烊|休息中/u);
    expect(text).not.toMatch(/Open 24 hours|24 小时营业/u);
  }
});

async function scan(client: CustomerEntryClient) {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise(() => undefined)),
  );
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(
      <LanguageRoot initial="en">
        {() => (
          <MemoryRouter initialEntries={["/"]}>
            <EntryContextPage storeProfile={null} client={client} />
          </MemoryRouter>
        )}
      </LanguageRoot>,
    );
  });
  for (let i = 0; i < 3; i++) await act(async () => await Promise.resolve());
  return container;
}
const settle = async () => {
  for (let i = 0; i < 3; i++) await act(async () => await Promise.resolve());
};

it.each(["23:59:59", "23:59:00"])(
  "at the midnight gap (hours end %s) the page checks again by itself and the table opens",
  async (end) => {
    const retry = vi.fn(async (): Promise<CustomerEntryScreenState> => open);
    const page = await scan({
      hasEntry: true,
      start: vi.fn(async () => closedAtMidnight(end)),
      retry,
    });
    expect(page.textContent).not.toContain("Closed now");
    expect(page.textContent).toContain("Checking this location");
    // The 1 s gap of 23:59:59 is over by the first check, about 2 s after the scan.
    await act(async () => {
      vi.advanceTimersByTime(1_999);
    });
    await settle();
    expect(retry).not.toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(1);
    });
    await settle();
    expect(retry).toHaveBeenCalledTimes(1);
    expect(page.textContent).not.toContain("Checking this location");
    expect(page.textContent).not.toContain("Closed now");
  },
);

it("a 24-hour Store still closed after its checks shows the closed page, without the 24-hour line", async () => {
  const retry = vi.fn(async (): Promise<CustomerEntryScreenState> => closedAtMidnight());
  const page = await scan({
    hasEntry: true,
    start: vi.fn(async () => closedAtMidnight()),
    retry,
  });
  const at: number[] = [];
  retry.mockImplementation(async () => {
    at.push(Date.now() - scannedAt);
    return closedAtMidnight();
  });
  const scannedAt = Date.now();
  // Ten minutes, a second at a time: the checks back off and then stop.
  for (let second = 0; second < 600; second++) {
    await act(async () => {
      vi.advanceTimersByTime(1_000);
    });
    await settle();
    if (at.length < midnightRecheckLimit) expect(page.textContent).not.toContain("Closed now");
  }
  expect(retry).toHaveBeenCalledTimes(midnightRecheckLimit);
  // Every check is a full entry on the Store's guest-entry budget: no more per phone in ten
  // minutes than the table page's own entry re-checks (6), the first about 2 s after the scan
  // and the last past the 60 s gap of 23:59.
  expect(midnightRecheckLimit).toBeLessThanOrEqual(6);
  expect(at[0]).toBe(2_000);
  expect(at.at(-1)).toBeGreaterThan(60_000);
  for (const [i, ms] of at.slice(1).entries())
    expect(ms - (at[i] ?? 0)).toBeGreaterThanOrEqual(2_000);
  expect(at.at(-1)).toBe(midnightRecheckDelaysMs.reduce((sum, ms) => sum + ms, 0));
  expect(page.textContent).toContain("Closed now");
  expect(page.textContent).toContain("Opens tomorrow at");
  expect(page.textContent).not.toContain("Open 24 hours");
});
