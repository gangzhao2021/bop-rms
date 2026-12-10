import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type Route } from "@playwright/test";
import { expectNoInternalText } from "./internal-text-guard";

// WP-2423 item 19 (DEC-BRAND-ROLE-EDITING): a Brand Owner edits the Recipe Developer Brand preset
// from the Roles page (told it applies at every store), sends it, approves it alone and turns it
// on; a Store Owner reads the same Brand role with no editing buttons and is told only the Brand
// Owner changes it; a BOP update to the Brand's version offers to keep the brand's version. The
// routes model the BFF contract; every screen is checked at 1440/1024/390, in English and Chinese,
// with axe and for internal text.
const headers = { "cache-control": "no-store" };
const csrf = "b".repeat(43);
const shots = "/tmp/brand-role-editing-shots";
const id = (n: number) => "0190b2fa-0000-7000-8000-" + n.toString(16).padStart(12, "0");
const scope = {
  brandLabel: "Synthetic Noodle Brand",
  storeLabel: "Synthetic Noodle Store",
  storeReference: id(99),
  timeZone: "America/Toronto",
};
const developer = id(11),
  floor = id(12);
const now = () => new Date().toISOString().replace(/\.\d+Z$/u, ".000Z");
const catalog = [
  ["merchant.access", "Signing in to the back office", "Use the merchant back office"],
  ["recipe.read", "Recipes", "View recipes"],
  ["recipe.update", "Recipes", "Write and revise recipe drafts"],
  ["inventory.item.history.read", "Supply items", "View the history of a supply item"],
  ["ordering.order.read", "Orders and bills", "View orders"],
].map(([action, group, description]) => ({
  action,
  group,
  description,
  highRisk: false,
  warning: null,
  riskRank: null,
}));

async function session(page: Page) {
  await page.route("**/merchant/session", (route) =>
    route.fulfill({
      headers,
      json: {
        authenticated: true,
        csrf,
        workspace: {
          screenId: "HOME-OVERVIEW",
          selectedScope: scope,
          authorizedStores: [scope],
          businessDate: "2026-12-10",
          storeStatus: "Open",
          freshness: "Current",
          dashboardAvailability: "UnavailableUntilWP1905",
          navigation: [
            {
              screenId: "HOME-OVERVIEW",
              label: "Overview",
              href: "/app",
              permission: "merchant.access",
            },
            {
              screenId: "IAM-ROLE-LIST",
              label: "Roles",
              href: "/app/organization/roles",
              permission: "identity.role.read",
            },
          ],
        },
      },
    }),
  );
  let validUntil: string | null = null;
  await page.route("**/merchant/identity/step-up", (route) => {
    if (route.request().method() === "GET") return route.fulfill({ headers, json: { validUntil } });
    const at = Date.now();
    validUntil = new Date(at + 15 * 60_000).toISOString();
    return route.fulfill({
      headers,
      json: { status: "Verified", verifiedAt: new Date(at).toISOString(), validUntil },
    });
  });
}

type Role = Record<string, unknown> & { roleReference: string; version: number };
/**
 * A Brand's Recipe Developer preset and a Store role, as the role pages read and change them for a
 * Brand Owner (`brandOwner`) or a Store Owner (Brand roles read-only).
 */
function brand(options: {
  readonly brandOwner: boolean;
  readonly presetUpdated?: boolean;
  /** Batch 80: a DEMO-like history of BOP updates, long enough to wrap at 390. */
  readonly longHistory?: boolean;
}) {
  const held = ["merchant.access", "recipe.read", "recipe.update"];
  const roles: Role[] = [
    {
      roleReference: developer,
      name: "Recipe Developer",
      description: "Write and revise recipe drafts",
      scope: "Brand",
      version: 2,
      kind: "Preset",
      locked: false,
      state: "InUse",
      memberCount: 2,
      waitingAssignments: 0,
      permissions: held,
      retiredByBop: 0,
      presetUpdate: null,
      change: null,
      lastOutcome: null,
      operations: options.brandOwner ? ["Revise", "Duplicate"] : [],
      history: [{ decision: "Activated", by: "BOP", at: now() }],
    },
    {
      roleReference: floor,
      name: "Front of House",
      description: "Orders, tables and payments",
      scope: "Store",
      version: 3,
      kind: "Preset",
      locked: false,
      state: "InUse",
      memberCount: 3,
      waitingAssignments: 0,
      permissions: ["merchant.access", "ordering.order.read"],
      retiredByBop: 0,
      presetUpdate: null,
      change: null,
      lastOutcome: null,
      operations: ["Revise", "Duplicate"],
      history: [],
    },
  ];
  if (options.longHistory)
    (roles[0] as Role).history = Array.from({ length: 12 }, (_, index) => ({
      decision: ["Activated", "Approved", "Submitted"][index % 3],
      by: "BOP",
      at: new Date(Date.parse("2026-10-07T22:04:00.000Z") + index * 86_400_000).toISOString(),
    }));
  if (options.presetUpdated)
    Object.assign(roles[0] as Role, {
      name: "Recipe Writer",
      kind: "YourVersion",
      operations: ["Revise", "RestoreDefault", "Duplicate"],
      presetUpdate: { added: ["inventory.item.history.read"], removed: [] },
    });
  const commands: Record<string, unknown>[] = [];
  const declines: Record<string, unknown>[] = [];
  const find = (reference: unknown) => roles.find((role) => role.roleReference === reference);
  const change = (status: string, permissions: string[], extra: Record<string, unknown> = {}) => ({
    status,
    name: "Recipe Writer",
    description: "Write and revise recipe drafts",
    permissions,
    added: permissions.filter((a) => !held.includes(a)),
    removed: held.filter((a) => !permissions.includes(a)),
    restore: false,
    rebased: false,
    droppedByBop: 0,
    by: "You",
    at: now(),
    approvedAlone: false,
    approval:
      status === "InReview"
        ? {
            mine: true,
            soleOperator: { status: "Effective", otherApprovers: [], verifiedUntil: null },
            needsHolderOf: [],
          }
        : null,
    ...extra,
  });
  const apply = (input: Record<string, unknown>) => {
    commands.push(input);
    const role = find(input.roleReference) as Role;
    role.version += 1;
    const draft = input.draft as { actions: string[] } | null;
    const pending = (role.change as { permissions: string[] } | null)?.permissions ?? [];
    switch (input.operation) {
      case "Revise":
        role.change = change("Draft", draft?.actions ?? []);
        role.operations = ["SaveDraft", "Submit", "Withdraw"];
        break;
      case "Submit":
        role.change = change("InReview", pending);
        role.operations = ["ApproveAlone", "Withdraw"];
        break;
      case "ApproveAlone":
        role.change = change("Approved", pending, { approvedAlone: true });
        role.operations = ["Activate", "Withdraw"];
        break;
      case "Activate":
        Object.assign(role, {
          name: "Recipe Writer",
          permissions: pending,
          kind: "YourVersion",
          change: null,
          operations: ["Revise", "RestoreDefault", "Duplicate"],
        });
        break;
    }
    return role.roleReference;
  };
  const view = (screenId: string, list: Role[]) => ({
    screenId,
    sourceAsOf: now(),
    freshness: "Fresh",
    completeness: "Complete",
    roles: list,
    mayManage: true,
    catalog,
  });
  return {
    commands,
    declines,
    async install(page: Page) {
      await page.route("**/merchant/organization/roles/offer-decline", (route: Route) => {
        const input = route.request().postDataJSON() as Record<string, unknown>;
        declines.push(input);
        const role = find(input.roleReference) as Role;
        role.presetUpdate = null;
        role.version += 1;
        return route.fulfill({
          headers,
          json: { roleReference: role.roleReference, status: "Recorded" },
        });
      });
      await page.route("**/merchant/organization/roles/query", (route: Route) => {
        const reference = (route.request().postDataJSON() as { roleReference: string | null })
          .roleReference;
        return route.fulfill({
          headers,
          json:
            reference === null
              ? view("IAM-ROLE-LIST", roles)
              : view("IAM-ROLE-EDITOR", [find(reference) as Role]),
        });
      });
      await page.route("**/merchant/organization/roles/command", (route: Route) => {
        const reference = apply(route.request().postDataJSON() as Record<string, unknown>);
        return route.fulfill({
          headers,
          json: { roleReference: reference, version: 1, status: "Draft" },
        });
      });
    },
  };
}

async function checkScreen(page: Page, name: string) {
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), {
        message: `${name} fits ${width}px`,
      })
      .toBe(true);
    await page.screenshot({ path: `${shots}/${name}-${width}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(axe.violations.map((item) => `${item.id}: ${item.nodes[0]?.target}`)).toEqual([]);
  await expectNoInternalText(page);
  const text = await page.locator("body").innerText();
  expect(text).not.toMatch(/\b[a-z]+(\.[a-z_]+){1,}\b/u);
  expect(text).not.toMatch(/version \d/u);
}

test("@production a Brand Owner edits a Brand preset for every store, approves it alone and turns it on", async ({
  page,
}) => {
  await session(page);
  const state = brand({ brandOwner: true });
  await state.install(page);
  await page.goto("/app/organization/roles");
  const row = page.locator("li.role-row").filter({ hasText: "Recipe Developer" });
  await expect(row).toContainText("All stores in the brand");
  await checkScreen(page, "brand-list");
  await row.getByRole("link", { name: "View" }).click();
  await expect(
    page.getByText("Brand role: changes apply at every store in the brand."),
  ).toBeVisible();
  await checkScreen(page, "brand-role");
  await page.getByRole("button", { name: "Edit this preset" }).click();
  await expect(
    page.getByText("Brand role: changes apply at every store in the brand."),
  ).toBeVisible();
  await page.getByLabel("Role name").fill("Recipe Writer");
  await page.getByLabel("View the history of a supply item").check();
  await checkScreen(page, "brand-edit");
  await page.getByRole("button", { name: "Save change" }).click();
  await page.getByRole("button", { name: "Send for approval" }).click();
  await expect(page.getByRole("heading", { name: "Change waiting for approval" })).toBeVisible();
  await page.getByRole("button", { name: "Verify to approve on your own" }).click();
  const dialog = page.getByRole("dialog", { name: "Confirm it is you" });
  await dialog.getByLabel("Six-digit code").fill("123456");
  await dialog.getByRole("button", { name: "Verify" }).click();
  await expect(dialog).toBeHidden();
  await page.getByLabel("I checked this role change and approve on my own").check();
  await page.getByRole("button", { name: "Approve on my own and turn on" }).click();
  await expect(page.getByText("Your version of a standard role").first()).toBeVisible();
  expect(state.commands.map((item) => [item.operation, item.roleReference])).toEqual([
    ["Revise", developer],
    ["Submit", developer],
    ["ApproveAlone", developer],
    ["Activate", developer],
  ]);
  expect((state.commands[0]?.draft as { actions: string[] }).actions).toContain(
    "inventory.item.history.read",
  );
});

test("@production a Store Owner reads a Brand role with no editing buttons, in English and Chinese", async ({
  page,
}) => {
  await session(page);
  await brand({ brandOwner: false }).install(page);
  await page.goto("/app/organization/roles/" + developer);
  await expect(page.getByText("Brand role: only the Brand Owner can change it.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit this preset" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Make a copy" })).toHaveCount(0);
  await expect(page.getByText(/Give them another role first/u)).toHaveCount(0);
  await checkScreen(page, "store-owner-brand-role");
  await page.addInitScript(() => localStorage.setItem("bop.merchant.language", "zh-Hans"));
  await page.reload();
  await expect(page.getByText("品牌角色：只有品牌所有者可以修改。")).toBeVisible();
  await checkScreen(page, "store-owner-brand-role-zh");
});

test("@production a BOP update to the Brand's version is the brand's to keep, in Chinese", async ({
  page,
}) => {
  await session(page);
  const state = brand({ brandOwner: true, presetUpdated: true });
  await state.install(page);
  await page.addInitScript(() => localStorage.setItem("bop.merchant.language", "zh-Hans"));
  await page.goto("/app/organization/roles/" + developer);
  await expect(page.getByText("品牌角色：改动对品牌下所有门店生效。")).toBeVisible();
  const keep = page.getByRole("button", { name: "保持品牌版本，不加" });
  await expect(keep).toBeVisible();
  await checkScreen(page, "brand-preset-update-zh");
  await keep.click();
  await expect(keep).toHaveCount(0);
  expect(state.declines).toEqual([
    expect.objectContaining({
      roleReference: developer,
      kind: "Add",
      actions: ["inventory.item.history.read"],
    }),
  ]);
});

// Batch 80 (v15 b79 live, shots 05/09/10): "Back to roles" sat right on the next heading, the
// History lines started at a second left edge, and the list's "All stores in the brand" was set
// in darker body text beside the small grey role kind. Measured at 1440/1024/390, en and zh-Hans.
test("@production b80: a role's page keeps one left edge and a gap under Back to roles; the list's facts share one style", async ({
  page,
}) => {
  await session(page);
  await brand({ brandOwner: false, longHistory: true }).install(page);
  for (const language of ["en", "zh-Hans"]) {
    if (language === "zh-Hans")
      await page.addInitScript(() => localStorage.setItem("bop.merchant.language", "zh-Hans"));
    await page.goto("/app/organization/roles");
    // The preset's name is shown in the page's language; the row is found by its link.
    const row = page
      .locator("li.role-row")
      .filter({ has: page.locator(`a[href="/app/organization/roles/${developer}"]`) });
    await expect(row.locator(".role-kind")).toHaveCount(2);
    for (const width of [1440, 1024, 390]) {
      await page.setViewportSize({ width, height: 900 });
      const [kind, scope] = await row.locator(".role-kind").evaluateAll((nodes) =>
        nodes.map((node) => {
          const style = getComputedStyle(node);
          return [style.fontSize, style.color, style.fontWeight].join(" ");
        }),
      );
      expect(scope, `scope style ${language} ${width}`).toBe(kind);
    }
    await page.goto("/app/organization/roles/" + developer);
    await expect(page.locator(".role-history li")).toHaveCount(12);
    for (const width of [1440, 1024, 390]) {
      await page.setViewportSize({ width, height: 900 });
      const measured = await page.evaluate(() => {
        const back = document.querySelector(".role-back a") as HTMLElement;
        const headings = [...document.querySelectorAll("main h2, main h3")];
        const next = headings.find(
          (heading) =>
            back.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING &&
            heading.getBoundingClientRect().height > 0,
        ) as HTMLElement;
        const history = document.querySelector(".role-history") as HTMLElement;
        const historyHeading = history.closest("section")?.querySelector("h2") as HTMLElement;
        const backBox = back.getBoundingClientRect();
        return {
          gap: next.getBoundingClientRect().top - backBox.bottom,
          backHeight: backBox.height,
          backLeft: backBox.left,
          nextLeft: next.getBoundingClientRect().left,
          headingLeft: historyHeading.getBoundingClientRect().left,
          lineLefts: [...history.querySelectorAll("li")].map(
            (item) => item.getBoundingClientRect().left,
          ),
          bullets: getComputedStyle(history).listStyleType,
        };
      });
      const where = `${language} ${width}`;
      expect(measured.gap, `gap under Back to roles ${where}`).toBeGreaterThanOrEqual(16);
      expect(measured.backHeight, `Back to roles tap height ${where}`).toBeGreaterThanOrEqual(44);
      expect(Math.abs(measured.backLeft - measured.nextLeft), where).toBeLessThanOrEqual(1);
      for (const left of measured.lineLefts)
        expect(
          Math.abs(left - measured.headingLeft),
          `History line edge ${where}`,
        ).toBeLessThanOrEqual(1);
      expect(measured.bullets).toBe("none");
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
        .toBe(true);
      await page.screenshot({
        path: `test-results/b80-role-detail-${language}-${width}.png`,
        fullPage: true,
      });
    }
  }
});
