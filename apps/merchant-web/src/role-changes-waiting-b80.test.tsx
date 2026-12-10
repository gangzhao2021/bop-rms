import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { setLanguageForTest } from "./i18n/i18n.js";
import { RoleChangesSection } from "./RefundApprovalsPage.js";
import { parseRoleChangesWaiting } from "./role-administration-pages.js";
import { roleWaitingFixture } from "./role-administration-pages.fixtures.js";

/**
 * Batch 80 (v15 b79 live, owner-tea, TEST-only roles): on Approvals a description-only change to a
 * Brand role read "adds 0, removes 0" without saying it applies at every Store, and in Chinese the
 * link that opens the role read 未解决 ("unresolved").
 */
afterEach(() => setLanguageForTest("en"));

const base = roleWaitingFixture.changes[0];
const brandDescriptionOnly = {
  ...base,
  name: "Recipe Developer",
  scope: "Brand",
  added: 0,
  removed: 0,
  nameChanged: false,
  descriptionChanged: true,
  action: "ApproveAlone",
};
const row = (change: Record<string, unknown>) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <RoleChangesSection
        read={{
          state: "Ready",
          changes: parseRoleChangesWaiting({ ...roleWaitingFixture, changes: [change] }),
        }}
        onRetry={() => undefined}
      />
    </MemoryRouter>,
  )
    .replace(/<[^>]+>/gu, "")
    .replace(/\s+/gu, " ");

describe("b80: a waiting role change says what it alters and where", () => {
  it("names a description-only change to a Brand role, never 'adds 0, removes 0'", () => {
    const text = row(brandDescriptionOnly);
    expect(text).toContain(
      "Recipe Developer (all Stores of the Brand) · description changed · sent by you",
    );
    expect(text).not.toContain("adds 0");
    expect(text).toContain("View");
    setLanguageForTest("zh-Hans");
    const zh = row(brandDescriptionOnly);
    expect(zh).toContain("（品牌下所有门店） · 描述已更改 ·");
    expect(zh).toContain("查看");
    expect(zh).not.toContain("未解决");
  });

  it("lists permission counts with a rename, and a Store role without the Brand note", () => {
    expect(
      row({
        ...base,
        scope: "Store",
        added: 2,
        removed: 1,
        nameChanged: true,
        descriptionChanged: false,
      }),
    ).toContain("Front of House · adds 2, removes 1, name changed · sent by Ana");
    setLanguageForTest("zh-Hans");
    expect(
      row({
        ...base,
        scope: "Store",
        added: 2,
        removed: 1,
        nameChanged: true,
        descriptionChanged: true,
      }),
    ).toContain("增加 2 项、去掉 1 项、名称已更改、描述已更改");
  });

  it("reads an older server that says only the counts", () => {
    expect(row(base)).toContain("Front of House · adds 2, removes 1 · sent by Ana");
    expect(() =>
      parseRoleChangesWaiting({
        ...roleWaitingFixture,
        changes: [{ ...brandDescriptionOnly, scope: "Everywhere" }],
      }),
    ).toThrow("ROLE_ADMIN_PAGE_INVALID");
    expect(() =>
      parseRoleChangesWaiting({
        ...roleWaitingFixture,
        changes: [{ ...base, scope: "Brand" }],
      }),
    ).toThrow("ROLE_ADMIN_PAGE_INVALID");
  });
});
