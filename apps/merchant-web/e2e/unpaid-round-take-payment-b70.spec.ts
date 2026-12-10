import { expect, test, type Route } from "@playwright/test";
import { expectNoInternalText } from "./internal-text-guard";

/**
 * WP-2423 batch 70 (DEC-UNPAID-ROUND-STAFF-PAYMENT, runbook gap G13). At a pay-first table a guest
 * placed a round from their phone and didn't pay it there (the phone payment couldn't start, or
 * they'd rather pay staff). Staff take that same round on the card machine (or in cash) from the
 * order: the amount with the tip the guest chose, a warning when the guest started paying on the
 * phone, and once recorded the round is paid and in the kitchen. Nothing is cancelled or typed in
 * again. Synthetic HTTP fixtures exercise the built page; the server rules run in the database
 * acceptance (unpaid-round-staff-payment).
 */
for (const lang of ["en", "zh-Hans"] as const)
  test(`@production staff take a guest's unpaid round on the card machine from Orders (${lang})`, async ({
    page,
  }) => {
    const zh = lang === "zh-Hans";
    if (zh)
      await page.addInitScript(() => {
        window.localStorage.setItem("bop.merchant.language", "zh-Hans");
      });
    const id = (n: number) => "0190b70a-0000-7000-8000-" + n.toString(16).padStart(12, "0");
    const scope = {
      brandLabel: "Synthetic Brand",
      storeLabel: "Synthetic Store",
      storeReference: id(99),
    };
    const headers = { "cache-control": "no-store" };
    await page.route("**/merchant/session", (route) =>
      route.fulfill({
        headers,
        json: {
          authenticated: true,
          csrf: "a".repeat(43),
          workspace: {
            screenId: "HOME-OVERVIEW",
            selectedScope: { ...scope, timeZone: "America/Toronto" },
            authorizedStores: [scope],
            businessDate: "2026-11-30",
            storeStatus: "Open",
            freshness: "Current",
            dashboardAvailability: "UnavailableUntilWP1905",
            navigation: [
              {
                screenId: "OPS-ORDER-QUEUE",
                label: "Orders",
                href: "/operations/orders",
                permission: "ordering.operate",
              },
            ],
          },
        },
      }),
    );
    const cancelsAt = new Date(Date.now() + 25 * 60_000).toISOString();
    let paid = false;
    const posts: { url: string; body: unknown }[] = [];
    const order = () => ({
      orderReference: id(1),
      orderNumber: "12",
      orderType: "DineIn",
      sourceChannel: "Qr",
      submittedAt: new Date(Date.now() - 5 * 60_000).toISOString(),
      observedAt: new Date().toISOString(),
      initialBatchReference: id(2),
      canRecordCardMachinePayment: true,
      canViewPayments: false,
      batches: [
        {
          orderBatchReference: id(2),
          sequence: 1,
          acceptanceStatus: paid ? "Accepted" : "NotAccepted",
          canRequestAcceptance: false,
          canCancel: false,
          staffCancellation: null,
          canCancelItems: false,
          canCancelUnpaid: !paid,
          paymentDue: paid ? null : { status: "Awaiting", cancelsAt },
        },
      ],
      canRequestAcceptance: false,
      currentPhase: paid ? "Accepted" : "Submitted",
      currentVersion: paid ? 2 : 1,
      unfulfillable: null,
      pickupNotCollected: false,
      acceptBy: null,
      awaitingPayment: !paid,
    });
    await page.route("**/merchant/orders?*", (route) => route.fallback());
    await page.route("**/merchant/orders", (route) =>
      route.fulfill({ headers, json: { items: [order()], nextAfterOrderReference: null } }),
    );
    // Batch 72 (v15 b70 live): opening the form only reads (the guest has the card form open on
    // their phone); staff choose "Stop the phone payment". The first stop can't end it yet (the
    // card provider isn't answering); "Check again" a minute later finds it stopped.
    const roundPayment = (url: "preview" | "stop") => (route: Route) => {
      expect(route.request().headers()["x-bop-csrf"]).toBe("a".repeat(43));
      posts.push({ url, body: route.request().postDataJSON() });
      const stops = posts.filter((post) => post.url === "stop").length;
      return route.fulfill({
        headers,
        json: {
          orderReference: id(1),
          orderBatchReference: id(2),
          orderMinor: "2486",
          tipMinor: "373",
          totalMinor: "2859",
          cashTotalMinor: "2860",
          payBy: cancelsAt,
          enteredByStaff: false,
          cashAllowed: true,
          phonePayment: stops < 2 ? "Open" : "Started",
        },
      });
    };
    await page.route("**/merchant/orders/round-payment/preview", roundPayment("preview"));
    await page.route("**/merchant/orders/round-payment/stop-phone-payment", roundPayment("stop"));
    await page.route("**/merchant/orders/card-machine-payment", (route) => {
      expect(route.request().headers()["x-bop-csrf"]).toBe("a".repeat(43));
      posts.push({ url: "record", body: route.request().postDataJSON() });
      paid = true;
      return route.fulfill({
        headers,
        json: {
          status: "Recorded",
          orderReference: id(1),
          orderBatchReference: id(2),
          amountMinor: "2859",
          recordingReason: "AtCounter",
          takenAt: new Date().toISOString(),
          recordedAt: new Date().toISOString(),
          acceptance: "Accepted",
        },
      });
    });
    await page.goto("/operations/orders");
    const round = page.getByRole("region", { name: zh ? "第 1 轮" : "Round 1", exact: true });
    const number = page.getByRole("heading", { name: "12", exact: true });
    await expect(number).toBeVisible();
    if (!(await round.isVisible())) await number.click();
    // What to do, in staff words: take it here, never cancel and retype it.
    await expect(
      page.getByText(
        zh
          ? "如果顾客想直接付给你，或手机无法开始付款，请在下方用刷卡机或现金收款，不用重新录入。"
          : "If they'd rather pay you, or their phone can't start the payment, take it below on the card machine or in cash; nothing is entered again.",
        { exact: false },
      ),
    ).toBeVisible();
    await expect(page.getByText(zh ? "为桌台点单" : "take the order for the table")).toHaveCount(0);
    await page
      .getByRole("button", { name: zh ? "在桌边收款" : "Take payment at the table" })
      .click();
    // Opening it changed nothing on the guest's phone: staff are told the guest has it open and
    // stop it themselves only if they take the payment here. Cancel sends nothing more.
    const onPhone = page.getByText(
      zh
        ? "顾客的手机上正开着这一轮的付款。如果顾客想直接付给你，请先停止手机付款，避免这一轮被付两次。"
        : "The guest has this round's payment open on their phone. If they'd rather pay you here, stop the phone payment first so the round can't be paid twice.",
      { exact: false },
    );
    await expect(onPhone).toBeVisible();
    await expect(page.getByRole("button", { name: /\$28\.59/u })).toHaveCount(0);
    await expect(page.getByText(zh ? "被拒" : "declined", { exact: false })).toHaveCount(0);
    for (const width of [1440, 1024, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await expect(
        page.getByRole("button", { name: zh ? "停止手机付款" : "Stop the phone payment" }),
      ).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      await page.screenshot({
        path: `test-results/orders-guest-round-phone-on-phone-${lang}-${width}.png`,
        fullPage: true,
      });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("button", { name: zh ? "取消" : "Cancel", exact: true }).click();
    expect(posts.map((post) => post.url)).toEqual(["preview"]);
    await page
      .getByRole("button", { name: zh ? "在桌边收款" : "Take payment at the table" })
      .click();
    await expect(onPhone).toBeVisible();
    await page
      .getByRole("button", { name: zh ? "停止手机付款" : "Stop the phone payment" })
      .click();
    // Nothing to charge while the phone payment may still go through, and the way out if the
    // card service stays down.
    await expect(
      page.getByText(
        zh
          ? "顾客这一轮的手机付款可能还会成功，所以先不要刷卡，也不要收现金。"
          : "The guest's phone payment for this round may still go through, so don't charge the card machine or take cash yet.",
        { exact: false },
      ),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /\$28\.59/u })).toHaveCount(0);
    for (const width of [1440, 1024, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      await page.screenshot({
        path: `test-results/orders-guest-round-phone-open-${lang}-${width}.png`,
        fullPage: true,
      });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("button", { name: zh ? "再次检查" : "Check again" }).click();
    await expect(
      page.getByText(
        zh
          ? "含顾客在手机上选的小费 $3.73。"
          : "Includes the $3.73 tip the guest chose on their phone.",
      ),
    ).toBeVisible();
    // Batch 80 (item 83): the round's guidance says it was stopped; the form does not repeat it.
    await expect(
      page.getByText(
        zh
          ? "先不要制作：顾客的手机付款已停止，改在桌边收款，手机上没有扣款。"
          : "Don't prepare it yet: the guest's phone payment was stopped so it can be taken at the table, and nothing was charged on it.",
        { exact: false },
      ),
    ).toBeVisible();
    await expect(
      page.getByText(
        zh
          ? "顾客的手机付款已停止，没有扣款。"
          : "The guest's phone payment is stopped and nothing was charged on it.",
        { exact: false },
      ),
    ).toHaveCount(0);
    const record = page.getByRole("button", {
      name: zh ? /\$28\.59/u : "Paid on card machine · $28.59",
    });
    await expect(record).toBeVisible();
    await expectNoInternalText(page);
    for (const width of [1440, 1024, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await expect(record).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      await page.screenshot({
        path: `test-results/orders-guest-round-take-payment-${lang}-${width}.png`,
        fullPage: true,
      });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page
      .getByLabel(zh ? "签购单参考号（可选）" : "Slip reference (optional)")
      .fill("AUTH 4410");
    await record.click();
    // The order reads again as paid and accepted: nothing due, nothing to take or cancel.
    await expect(
      round.getByText(zh ? /未付款/u : /Not paid · cancelled automatically/u),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: zh ? "在桌边收款" : "Take payment at the table" }),
    ).toHaveCount(0);
    expect(posts).toEqual([
      { url: "preview", body: { orderReference: id(1), orderBatchReference: id(2) } },
      { url: "preview", body: { orderReference: id(1), orderBatchReference: id(2) } },
      { url: "stop", body: { orderReference: id(1), orderBatchReference: id(2) } },
      { url: "stop", body: { orderReference: id(1), orderBatchReference: id(2) } },
      {
        url: "record",
        body: {
          operationReference: expect.stringMatching(/^[0-9a-f-]{36}$/u),
          orderReference: id(1),
          orderBatchReference: id(2),
          expectedTotalMinor: "2859",
          slipReference: "AUTH 4410",
          takenAt: null,
        },
      },
    ]);
    await expectNoInternalText(page);
  });
