import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import {
  MERCHANT_CONTACTS_FILE,
  outageContactsCheck,
  outageContactsErrorLine,
  outageMessages,
  parseMerchantContacts,
  readOutageContacts,
  renderOutageContactSheet,
} from "./pilot-outage-contacts.mjs";

/** WP-2423 batch 71 (DEC-OUTAGE-NOTIFY-ALL-MERCHANTS): BOP tells every merchant when all is down. */
const here = path.dirname(fileURLToPath(import.meta.url));
const tool = path.join(here, "pilot-outage-contacts.mjs");
const run = promisify(execFile);
const SECRET = "s3cret-sentinel-do-not-print";
const NOW = new Date("2026-12-01T15:00:00.000Z");
const roots = [];
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => fs.rm(root, { recursive: true, force: true })));
});

async function runtime({ stores, contacts, ops } = {}) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "outage-contacts-"));
  roots.push(root);
  const directory = path.join(root, ".local", "pilot-x");
  await fs.mkdir(directory, { recursive: true, mode: 0o700 });
  await fs.chmod(directory, 0o700);
  const write = (name, value) =>
    fs.writeFile(
      path.join(directory, name),
      typeof value === "string" ? value : JSON.stringify(value),
      { mode: 0o600 },
    );
  if (stores !== undefined) await write("stores.json", { schemaVersion: 1, stores });
  if (contacts !== undefined) await write(MERCHANT_CONTACTS_FILE, contacts);
  if (ops !== undefined) await write("ops.json", ops);
  // Secret files the real runtime holds beside them: the tool must never open or print them.
  for (const name of ["ops-heartbeat-url", "ops-smtp-password", "api-password", "worker-password"])
    await write(name, `https://hc.example/${SECRET}`);
  return { root, directory };
}

const opsReady = {
  schemaVersion: 1,
  siteLabel: "BOP Toronto",
  heartbeat: { urlFile: "ops-heartbeat-url" },
  email: {
    host: "smtp.example.com",
    port: 587,
    security: "starttls",
    username: "bop",
    passwordFile: "ops-smtp-password",
    from: "alerts@example.com",
    to: ["ops@example.com"],
  },
  support: { phone: "+14165550100" },
};
const merchant = (store, extra = {}) => ({
  store,
  name: `Golden ${store.slice(-3)}`,
  language: "zh-Hans",
  contacts: [{ role: "Owner", name: "Wang Li", phone: "+14165550123" }],
  ...extra,
});

describe("whole-installation outage contact sheet", () => {
  it("lists every merchant this installation serves, in stores.json order, and names the gaps", async () => {
    const { directory } = await runtime({
      stores: ["stores/tea", "stores/hotpot", "stores/dessert"],
      contacts: {
        schemaVersion: 1,
        merchants: [
          merchant("stores/hotpot", {
            language: "en",
            contacts: [
              { role: "Owner", name: "Amy Chan", phone: "+16475550199", text: false },
              { role: "Store Manager", name: "Bo Zhou", phone: "+447700900123" },
            ],
          }),
          merchant("stores/tea", { testOnly: true }),
          merchant("stores/retired"),
        ],
      },
      ops: opsReady,
    });
    const read = await readOutageContacts(directory);
    expect(read.rows.map((row) => row.store)).toEqual([
      "stores/tea",
      "stores/hotpot",
      "stores/dessert",
    ]);
    expect(read.withoutContact).toEqual(["stores/dessert"]);
    expect(read.notServed).toEqual(["stores/retired"]);
    const sheet = renderOutageContactSheet(read, NOW);
    expect(sheet).toContain("BOP support (what merchants call) / BOP 支持电话: +1 416 555 0100");
    expect(sheet).toContain("1. Golden tea  [stores/tea]  TEST merchant / 测试商家");
    expect(sheet).toContain("Owner: Amy Chan  +1 647 555 0199  (call only / 只能打电话)");
    expect(sheet).toContain("Store Manager: Bo Zhou  +447700900123  (text OK / 可发短信)");
    expect(sheet).toContain("3. stores/dessert — NO CONTACT ON FILE");
    expect(sheet).toContain("MISSING: 1 merchant(s) without a contact.");
    expect(sheet).not.toContain("retired");
    // One message block per language the merchants use, with BOP's number filled in.
    expect(sheet).toContain("Messages (中文)");
    expect(sheet).toContain("Messages (English)");
    expect(sheet).toContain("急事打 BOP 支持：+1 416 555 0100");
    expect(sheet).toContain("Printed 2026-12-01T15:00:00.000Z");
    expect(sheet).not.toContain(SECRET);
    expect(sheet).not.toContain("hc.example");
  });

  it("checks launch readiness without printing a name or a number", async () => {
    const contacts = {
      schemaVersion: 1,
      merchants: [merchant("stores/tea"), merchant("stores/hotpot")],
    };
    const ready = await runtime({
      stores: ["stores/tea", "stores/hotpot"],
      contacts,
      ops: opsReady,
    });
    const result = outageContactsCheck(await readOutageContacts(ready.directory));
    expect(result).toEqual({
      ok: true,
      supportPhone: "set",
      heartbeat: "set",
      outboundChannels: 1,
      merchants: 2,
      withoutContact: [],
      notServed: [],
    });
    const text = JSON.stringify(result);
    for (const value of ["Wang", "555", "Golden", SECRET]) expect(text).not.toContain(value);

    const bare = await runtime({
      stores: ["stores/tea", "stores/hotpot"],
      contacts: { schemaVersion: 1, merchants: [merchant("stores/tea")] },
      ops: { schemaVersion: 1 },
    });
    expect(outageContactsCheck(await readOutageContacts(bare.directory))).toMatchObject({
      ok: false,
      supportPhone: "missing",
      heartbeat: "missing",
      outboundChannels: 0,
      withoutContact: ["stores/hotpot"],
    });
  });

  it("accepts a test support number only while every merchant is a TEST merchant", async () => {
    const ops = { ...opsReady, support: { phone: "+14165550100", testOnly: true } };
    const allTest = await runtime({
      stores: ["stores/tea"],
      contacts: { schemaVersion: 1, merchants: [merchant("stores/tea", { testOnly: true })] },
      ops,
    });
    expect(outageContactsCheck(await readOutageContacts(allTest.directory))).toMatchObject({
      ok: true,
      supportPhone: "testOnly",
    });
    const real = await runtime({
      stores: ["stores/tea"],
      contacts: { schemaVersion: 1, merchants: [merchant("stores/tea")] },
      ops,
    });
    expect(outageContactsCheck(await readOutageContacts(real.directory)).ok).toBe(false);
    const sheet = renderOutageContactSheet(await readOutageContacts(real.directory), NOW);
    expect(sheet).toContain("(TEST NUMBER, not the real one / 测试号码)");
  });

  it("treats the installation's own Store as the merchant when it serves no others", async () => {
    const empty = await runtime({ ops: opsReady });
    const missing = await readOutageContacts(empty.directory);
    expect(missing.withoutContact).toEqual(["."]);
    expect(outageContactsCheck(missing).ok).toBe(false);
    const single = await runtime({
      contacts: { schemaVersion: 1, merchants: [merchant(".", { name: "Main St Noodles" })] },
      ops: opsReady,
    });
    const read = await readOutageContacts(single.directory);
    expect(outageContactsCheck(read).ok).toBe(true);
    expect(renderOutageContactSheet(read, NOW)).toContain(
      "1. Main St Noodles  [installation's own Store]",
    );
  });

  it("still prints the contacts when ops.json is unreadable, and says so", async () => {
    const { directory } = await runtime({
      stores: ["stores/tea"],
      contacts: { schemaVersion: 1, merchants: [merchant("stores/tea")] },
      ops: '{"schemaVersion": 1, "support": {"phone": "not a number"}}',
    });
    const read = await readOutageContacts(directory);
    expect(outageContactsCheck(read)).toMatchObject({
      ok: false,
      supportPhone: "unreadable",
      heartbeat: "unreadable",
    });
    const sheet = renderOutageContactSheet(read, NOW);
    expect(sheet).toContain("(ops.json unreadable)");
    expect(sheet).toContain("Owner: Wang Li  +1 416 555 0123");
    expect(sheet).toContain("急事打 BOP 支持：____________");
  });

  it("refuses a malformed contact file by field, never by value", () => {
    const bad = (merchants) => {
      try {
        parseMerchantContacts({ schemaVersion: 1, merchants });
      } catch (error) {
        return [error.message, error.reason];
      }
      return null;
    };
    expect(
      bad([merchant("stores/tea", { contacts: [{ role: "Owner", name: "W", phone: "416-555" }] })]),
    ).toEqual(["PILOT_OUTAGE_CONTACTS_INVALID", "merchants.0.contacts.0.phone"]);
    expect(bad([merchant("stores/tea", { language: "fr" })])).toEqual([
      "PILOT_OUTAGE_CONTACTS_INVALID",
      "merchants.0.language",
    ]);
    expect(bad([merchant("stores/tea", { email: "a@b.c" })])).toEqual([
      "PILOT_OUTAGE_CONTACTS_INVALID",
      "merchants.0",
    ]);
    expect(bad([merchant("stores/tea"), merchant("stores/tea")])).toEqual([
      "PILOT_OUTAGE_CONTACTS_INVALID",
      "merchants.store",
    ]);
    expect(bad([merchant("../x")])).toEqual(["PILOT_OUTAGE_CONTACTS_INVALID", "merchants.0.store"]);
    expect(bad([merchant("stores/tea", { contacts: [] })])?.[1]).toBe("merchants.0.contacts");
    // A JSON syntax error quotes the file's text; the printed line never does.
    let syntax;
    try {
      JSON.parse('{"name": "Wang Li +14165550123" oops}');
    } catch (error) {
      syntax = error;
    }
    expect(outageContactsErrorLine(syntax)).toBe("PILOT_OUTAGE_CONTACTS_UNREADABLE");
    expect(
      outageContactsErrorLine(Object.assign(Error("x"), { code: "EACCES", reason: "Wang" })),
    ).toBe("PILOT_OUTAGE_CONTACTS_UNREADABLE EACCES");
  });

  it("words the messages in plain language with the labels staff see on screen", async () => {
    const zh = outageMessages("zh-Hans", "+14165550100");
    const en = outageMessages("en", "+14165550100");
    for (const text of [...Object.values(zh), ...Object.values(en)]) {
      expect(text).not.toMatch(/[A-Z]{3,}_[A-Z_]+|stores\/|tenant|reference|BFF|API/u);
      expect(text).toContain("+1 416 555 0100");
    }
    expect(zh.start).toContain("改用纸单");
    expect(zh.start).toContain("不要手抄卡号");
    expect(zh.start).toContain("每 30 分钟");
    expect(en.start).toContain("never write down card numbers");
    // While the whole host is down the Store cannot set the pause, so online ordering was never
    // paused and is live again the moment the host is back: the all-clear must not say "do not
    // resume yet" but tell staff how to pause first if the back-entry needs time.
    expect(zh.restored).not.toMatch(/先不要恢复|再恢复网上点单/u);
    expect(en.restored).not.toMatch(/do not resume|then resume online ordering/iu);
    expect(zh.restored).toContain("网上点单也跟着恢复了");
    expect(en.restored).toContain("online ordering is open again");
  });

  it("sends staff in the all-clear only to buttons and screens merchant-web really shows", async () => {
    const zh = outageMessages("zh-Hans", "+14165550100");
    const en = outageMessages("en", "+14165550100");
    const app = path.join(here, "../../apps/merchant-web/src");
    const { zhHans } = await import("../../apps/merchant-web/src/i18n/zh-Hans.ts");
    // Every staff-facing component, without tests: a label counts only when one of them renders
    // it through t("..."), not merely because a key is left in the translation file.
    const sources = [];
    for (const entry of await fs.readdir(app, { recursive: true, withFileTypes: true }))
      if (entry.isFile() && /\.tsx$/u.test(entry.name) && !/\.test\.tsx$/u.test(entry.name))
        sources.push(await fs.readFile(path.join(entry.parentPath, entry.name), "utf8"));
    const rendered = (label) =>
      sources.some((text) => text.includes(`t(${JSON.stringify(label)})`));
    const english = [...en.restored.matchAll(/"([^"]+)"/gu)].map((match) => match[1]);
    const chinese = [...zh.restored.matchAll(/“([^”]+)”/gu)].map((match) => match[1]);
    expect(new Set(english)).toEqual(
      new Set([
        "Orders",
        "Paid during an outage — decide",
        "Pause ordering",
        "Recorded after an outage (taken on paper)",
        "Resume",
      ]),
    );
    for (const label of english) {
      expect(rendered(label), label).toBe(true);
      expect(chinese, label).toContain(zhHans[label]);
    }
    expect(new Set(chinese)).toEqual(new Set(english.map((label) => zhHans[label])));
    // The pause and its Resume are the control on the Orders page (the same one the Orders step
    // already sends staff to), not a label left over from an older screen.
    const control = await fs.readFile(path.join(app, "PauseOrderingControl.tsx"), "utf8");
    const orders = await fs.readFile(path.join(app, "CurrentOrderQueuePage.tsx"), "utf8");
    expect(control).toContain('t("Pause ordering")');
    expect(control).toContain('t("Resume")');
    expect(orders).toContain("<PauseOrderingControl");
    for (const text of [zh.restored, en.restored])
      expect(text).not.toMatch(/Pause service|暂停服务/u);
  });

  it("runs from the repository root on a runtime path and exits non-zero while anything is missing", async () => {
    const { root } = await runtime({
      stores: ["stores/tea"],
      contacts: { schemaVersion: 1, merchants: [merchant("stores/tea")] },
      ops: { schemaVersion: 1, support: { phone: "+14165550100" } },
    });
    const sheet = await run(process.execPath, [tool, "sheet", ".local/pilot-x"], { cwd: root });
    expect(sheet.stdout).toContain("1. Golden tea  [stores/tea]");
    expect(sheet.stdout).not.toContain(SECRET);
    const check = await run(process.execPath, [tool, "check", ".local/pilot-x"], {
      cwd: root,
    }).catch((error) => error);
    expect(check.code).toBe(1);
    expect(JSON.parse(check.stdout)).toMatchObject({ ok: false, heartbeat: "missing" });
    const wrong = await run(process.execPath, [tool, "sheet", "/etc"], { cwd: root }).catch(
      (error) => error,
    );
    expect(wrong.code).toBe(2);
    expect(wrong.stderr.trim()).toBe("PILOT_OUTAGE_CONTACTS_ARGUMENT_INVALID");
  });
});
