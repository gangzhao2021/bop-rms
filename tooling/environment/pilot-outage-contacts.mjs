// WP-2423 batch 71 (DEC-OUTAGE-NOTIFY-ALL-MERCHANTS): what BOP needs in hand when the whole
// installation is down (host, database, network) and every merchant on it is affected. The sheet is
// printed BEFORE an outage (a dead host cannot print it) from the runtime directory:
//
//   node tooling/environment/pilot-outage-contacts.mjs sheet <runtime>   printable contact sheet
//   node tooling/environment/pilot-outage-contacts.mjs check <runtime>   launch check, no PII
//
// <runtime> is `.local/<name>` in the ops container ("$PILOT_RUNTIME_DIRECTORY") and
// `.local/pilot-runtime/<name>` in the checkout on the host: compose.pilot.yaml mounts the host's
// `.local/pilot-runtime` as the container's `/app/.local` (batch 76).
//
// Sources, all read-only: `stores.json` (the merchants this installation serves), the BOP-held
// contact file `<runtime>/merchant-contacts.json` (0600, pilot operator; never in Git) and
// `ops.json` (BOP support phone, whether a heartbeat and outbound channels are set). It never opens
// a password, key, token or URL file, and `check` prints counts and Store directories only.
import console from "node:console";
import path from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";
import { parsePilotOpsConfig } from "./pilot-ops-config.mjs";
import { OPS_CONFIG_FILE, readPrivateJson } from "./pilot-ops-files.mjs";
import { loadServedStoreDirectories } from "./pilot-served-stores.mjs";

export const MERCHANT_CONTACTS_FILE = "merchant-contacts.json";
/** How often BOP updates every merchant while the installation is down. */
export const UPDATE_EVERY_MINUTES = 30;
const LANGUAGES = ["zh-Hans", "en"];
const STORE = /^(?:\.|stores\/[a-z0-9][a-z0-9-]{0,62})$/u;
const PHONE = /^\+[1-9][0-9]{6,14}$/u;
const RUNTIME = /^\.local\/(?:pilot-runtime\/)?([a-z0-9][a-z0-9_-]{0,63})$/u;
const HOST_MOUNT = "pilot-runtime";
const RUNTIME_HINT =
  'Give the runtime directory: in the ops container "$PILOT_RUNTIME_DIRECTORY" (.local/<name>), ' +
  "in the checkout on the host .local/pilot-runtime/<name> (v15: .local/pilot-runtime/pilot-v15).";

/**
 * The runtime path as given (files are read there) and as the ops container sees it
 * (`.local/<name>`, which ops.json defaults such as the backup directory are relative to). Null
 * for anything else, including the host mount `.local/pilot-runtime` itself.
 */
export function outageRuntimeArgument(value) {
  const match = typeof value === "string" ? RUNTIME.exec(value) : null;
  if (match === null || value === `.local/${HOST_MOUNT}`) return null;
  return Object.freeze({ directory: value, containerView: `.local/${match[1]}` });
}

const invalid = (reason) => {
  // The reason names a field, never a value (the file holds people's names and numbers).
  throw Object.assign(Error("PILOT_OUTAGE_CONTACTS_INVALID"), { reason });
};
const exactKeys = (value, required, optional, reason) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return invalid(reason);
  const keys = Object.keys(value);
  if (
    required.some((key) => !Object.hasOwn(value, key)) ||
    keys.some((key) => !required.includes(key) && !optional.includes(key))
  )
    return invalid(reason);
  return value;
};
const plain = (value, max, reason) =>
  typeof value === "string" &&
  value.trim() === value &&
  value.length > 0 &&
  value.length <= max &&
  /^[^\p{Cc}<>]+$/u.test(value)
    ? value
    : invalid(reason);

/** Parses merchant-contacts.json. Null (no file) is an empty list, which `check` reports. */
export function parseMerchantContacts(value) {
  if (value === null) return Object.freeze([]);
  const file = exactKeys(value, ["schemaVersion", "merchants"], [], "keys");
  if (file.schemaVersion !== 1) invalid("schemaVersion");
  if (!Array.isArray(file.merchants) || file.merchants.length > 100) invalid("merchants");
  const merchants = file.merchants.map((entry, index) => {
    const reason = `merchants.${index}`;
    const m = exactKeys(entry, ["store", "name", "language", "contacts"], ["testOnly"], reason);
    if (typeof m.store !== "string" || !STORE.test(m.store)) invalid(`${reason}.store`);
    if (!LANGUAGES.includes(m.language)) invalid(`${reason}.language`);
    if (m.testOnly !== undefined && typeof m.testOnly !== "boolean") invalid(`${reason}.testOnly`);
    if (!Array.isArray(m.contacts) || m.contacts.length < 1 || m.contacts.length > 3)
      invalid(`${reason}.contacts`);
    return Object.freeze({
      store: m.store,
      name: plain(m.name, 60, `${reason}.name`),
      language: m.language,
      testOnly: m.testOnly === true,
      contacts: Object.freeze(
        m.contacts.map((contact, at) => {
          const where = `${reason}.contacts.${at}`;
          const c = exactKeys(contact, ["role", "name", "phone"], ["text"], where);
          if (typeof c.phone !== "string" || !PHONE.test(c.phone)) invalid(`${where}.phone`);
          if (c.text !== undefined && typeof c.text !== "boolean") invalid(`${where}.text`);
          return Object.freeze({
            role: plain(c.role, 30, `${where}.role`),
            name: plain(c.name, 60, `${where}.name`),
            phone: c.phone,
            text: c.text !== false,
          });
        }),
      ),
    });
  });
  if (new Set(merchants.map((m) => m.store)).size !== merchants.length) invalid("merchants.store");
  return Object.freeze(merchants);
}

/** "+14165550123" → "+1 416 555 0123" (North America); other numbers as written. */
export function formatPhone(phone) {
  const nanp = /^\+1(\d{3})(\d{3})(\d{4})$/u.exec(phone);
  return nanp === null ? phone : `+1 ${nanp[1]} ${nanp[2]} ${nanp[3]}`;
}

/**
 * The messages BOP reads out or texts to every merchant, in the merchant's language. Plain words,
 * the on-screen labels staff already know, no internal codes. `{start}`, `{now}` and `{next}` are
 * left as blanks to fill by hand: the sheet is printed before the outage.
 */
export function outageMessages(language, supportPhone) {
  const phone = supportPhone === null ? "____________" : formatPhone(supportPhone);
  if (language === "zh-Hans")
    return Object.freeze({
      start:
        `【BOP 系统故障，____ 起】BOP 点单系统现在所有店都用不了，不是你们店的网络问题，不用重启设备。请马上：` +
        `1. 改用纸单点单，按“停机流程”做，门口挂“请到柜台点单”；` +
        `2. 刷卡机能刷就照常刷（用它自己的流动数据；离线模式只在刷卡机公司给你们开通过时才用），每笔收款写在纸单上，不要手抄卡号；` +
        `3. 所有纸单和刷卡机小票都留好，恢复后要补录。` +
        `我们每 ${UPDATE_EVERY_MINUTES} 分钟发一次进展，恢复时马上通知。急事打 BOP 支持：${phone}`,
      update:
        `【BOP 进展，____】系统还没恢复，我们正在处理。请继续用纸单，留好纸单和刷卡机小票。` +
        `下一次消息在 ____ 前。BOP 支持：${phone}`,
      restored:
        `【BOP 已恢复，____】系统可以用了，网上点单也跟着恢复了（系统停的时候没法暂停），顾客现在就能扫码下单。` +
        `按停机流程第 5 步做：` +
        `1. 打开“订单”，先处理“停电/断网期间付款 — 请处理”的单（15 分钟内）；` +
        `2. 补录要花时间、店里忙不过来的话，先暂停网上点单：在“订单”页点“暂停点单”，选暂停多久` +
        `（所有服务一起停，到时间自动恢复，快到时会提醒）；` +
        `3. 把纸单和刷卡机小票补录进去，勾选“停电/断网后补录（纸质记录）”（3 天内）：` +
        `自取单在“柜台点单”录，堂食单在“桌台”打开那一桌点单；` +
        `暂停过的，补录完在“订单”页点“恢复”。补录有问题打 BOP 支持：${phone}`,
    });
  return Object.freeze({
    start:
      `[BOP outage since ____] The BOP ordering system is down for every store. It is not your ` +
      `store's internet; no need to restart anything. Please now: ` +
      `1. Take orders on paper as in the outage procedure, and put up "Please order at the counter". ` +
      `2. Take cards on the card machine if it works (on its own mobile data; offline mode only if ` +
      `your card company set it up for you); write each payment on the slip; never write down card numbers. ` +
      `3. Keep every paper slip and card machine receipt: they are entered after recovery. ` +
      `We update you every ${UPDATE_EVERY_MINUTES} minutes and as soon as it is back. Urgent: BOP support ${phone}`,
    update:
      `[BOP update ____] Still down; we are working on it. Keep taking orders on paper and keep ` +
      `every slip and card machine receipt. Next update by ____. BOP support ${phone}`,
    restored:
      `[BOP back ____] The system works again, and online ordering is open again with it (it could ` +
      `not be paused while the system was down): guests can order by scan right now. Follow step 5 ` +
      `of the outage procedure: 1. On "Orders", decide "Paid during an outage — decide" first ` +
      `(within 15 minutes). 2. If the back-entry will take time while the store is busy, pause ` +
      `online ordering first: on "Orders" press "Pause ordering" and choose how long (it pauses ` +
      `all services and ends on its own when the time is up, with a warning before). 3. Enter the ` +
      `paper slips and card machine receipts, ticking "Recorded after an outage (taken on paper)" ` +
      `(within 3 days): pickup slips on "Counter order", dine-in slips on "Tables" by opening ` +
      `the table and taking its order. If you paused, press "Resume" on "Orders" when done. Problems entering ` +
      `them: BOP support ${phone}`,
  });
}

async function readOps(runtimeDirectory, containerView) {
  try {
    const ops = parsePilotOpsConfig(
      await readPrivateJson(path.join(runtimeDirectory, OPS_CONFIG_FILE)),
      containerView,
    );
    return {
      siteLabel: ops.siteLabel,
      support: ops.support,
      heartbeat: ops.heartbeat !== null,
      outboundChannels: (ops.email === null ? 0 : 1) + ops.webhooks.length,
      readable: true,
    };
  } catch {
    return {
      siteLabel: null,
      support: null,
      heartbeat: false,
      outboundChannels: 0,
      readable: false,
    };
  }
}

/**
 * Everything the sheet and the check need, read once. Throws PILOT_OUTAGE_CONTACTS_INVALID (with a
 * field reason) for a malformed contact file, and the served-stores code for a malformed stores.json.
 */
export async function readOutageContacts(runtimeDirectory, containerView = runtimeDirectory) {
  const served = await loadServedStoreDirectories(runtimeDirectory);
  const merchants = parseMerchantContacts(
    await readPrivateJson(path.join(runtimeDirectory, MERCHANT_CONTACTS_FILE)),
  );
  const ops = await readOps(runtimeDirectory, containerView);
  const byStore = new Map(merchants.map((m) => [m.store, m]));
  // The installation's own Store (".") is a merchant only when it serves no others, or when BOP
  // listed it; Stores below `stores/` are always merchants.
  const required = served.length === 0 ? ["."] : [...served];
  const order = byStore.has(".") && served.length > 0 ? [".", ...served] : required;
  return {
    ops,
    rows: order.map((store) => ({ store, merchant: byStore.get(store) ?? null })),
    withoutContact: required.filter((store) => !byStore.has(store)),
    notServed: merchants
      .map((m) => m.store)
      .filter((store) => store !== "." && !served.includes(store)),
  };
}

/** Launch check: no names or numbers, only whether each part is in place. */
export function outageContactsCheck({ ops, rows, withoutContact, notServed }) {
  const listed = rows.filter((row) => row.merchant !== null);
  const allTest = listed.length > 0 && listed.every((row) => row.merchant.testOnly);
  const supportPhone = !ops.readable
    ? "unreadable"
    : ops.support === null
      ? "missing"
      : ops.support.testOnly
        ? "testOnly"
        : "set";
  const heartbeat = !ops.readable ? "unreadable" : ops.heartbeat ? "set" : "missing";
  const ok =
    (supportPhone === "set" || (supportPhone === "testOnly" && allTest)) &&
    heartbeat === "set" &&
    withoutContact.length === 0;
  return {
    ok,
    supportPhone,
    heartbeat,
    outboundChannels: ops.outboundChannels,
    merchants: rows.length,
    withoutContact,
    notServed,
  };
}

const LANGUAGE_NAME = { "zh-Hans": "中文", en: "English" };
const line = (width = 78) => "-".repeat(width);

/** The printable sheet (plain text). `now` is when it was printed. */
export function renderOutageContactSheet({ ops, rows, withoutContact }, now) {
  const out = [];
  const support =
    ops.support === null
      ? "NOT SET / 未设置 — staff have no number to call (ops.json support.phone)"
      : `${formatPhone(ops.support.phone)}${ops.support.testOnly ? "  (TEST NUMBER, not the real one / 测试号码)" : ""}`;
  out.push(
    `BOP whole-installation outage sheet / 整套系统故障联络单 — ${ops.siteLabel ?? "(ops.json unreadable)"}`,
    `Printed ${now.toISOString()} (UTC). Keep a paper copy and one on your phone: a dead host cannot print it.`,
    `打印后纸质一份、手机里一份：主机坏了就打印不了。`,
    line(),
    `BOP support (what merchants call) / BOP 支持电话: ${support}`,
    `Outside alert when the whole host is down (heartbeat) / 外部心跳: ${
      ops.heartbeat
        ? "set / 已设置"
        : "NOT SET / 未设置 — nobody is told if the host dies (external gate)"
    }`,
    `Email/phone alert channels / 邮件或短信告警通道: ${ops.outboundChannels}${
      ops.outboundChannels === 0 ? " — none (external gate: accounts not provided)" : ""
    }`,
    `Updates: every ${UPDATE_EVERY_MINUTES} min to every merchant until all clear / 每 ${UPDATE_EVERY_MINUTES} 分钟通知一次，直到恢复。`,
    line(),
  );
  rows.forEach(({ store, merchant }, index) => {
    if (merchant === null) {
      out.push(
        `${index + 1}. ${store} — NO CONTACT ON FILE / 没有联系人 (add it to ${MERCHANT_CONTACTS_FILE})`,
        "",
      );
      return;
    }
    out.push(
      `${index + 1}. ${merchant.name}  [${store === "." ? "installation's own Store" : store}]${
        merchant.testOnly ? "  TEST merchant / 测试商家" : ""
      }  — message in ${LANGUAGE_NAME[merchant.language]}`,
    );
    for (const contact of merchant.contacts)
      out.push(
        `   ${contact.role}: ${contact.name}  ${formatPhone(contact.phone)}${contact.text ? "  (text OK / 可发短信)" : "  (call only / 只能打电话)"}`,
      );
    out.push(
      `   Told at ____  reached Y/N ____   updates ____ ____ ____ ____   all clear ____   back-entry done ____`,
      "",
    );
  });
  if (withoutContact.length > 0)
    out.push(
      `MISSING: ${withoutContact.length} merchant(s) without a contact. Fill ${MERCHANT_CONTACTS_FILE} and print again.`,
      "",
    );
  out.push(line());
  const languages = LANGUAGES.filter(
    (language) =>
      rows.some((row) => row.merchant?.language === language) ||
      (language === "en" && rows.every((row) => row.merchant === null)),
  );
  for (const language of languages) {
    const messages = outageMessages(language, ops.support?.phone ?? null);
    out.push(
      `Messages (${LANGUAGE_NAME[language]}) — fill the blanks with the time / 空格填时间`,
      "",
      `1) Start / 开始:`,
      messages.start,
      "",
      `2) Every ${UPDATE_EVERY_MINUTES} min / 每 ${UPDATE_EVERY_MINUTES} 分钟:`,
      messages.update,
      "",
      `3) All clear / 恢复:`,
      messages.restored,
      "",
      line(),
    );
  }
  return out.join("\n") + "\n";
}

/**
 * Codes and field names only: a JSON syntax error quotes the file's text (names and numbers), so
 * any message that is not one of our codes becomes a fixed code plus the system error code.
 */
export function outageContactsErrorLine(error) {
  const message = error?.message;
  const coded = typeof message === "string" && /^[A-Z][A-Z0-9_]{2,80}$/u.test(message);
  const reason =
    typeof error?.reason === "string" && /^[a-zA-Z0-9_.]{1,80}$/u.test(error.reason)
      ? error.reason
      : null;
  const system =
    typeof error?.code === "string" && /^[A-Z0-9_]{1,40}$/u.test(error.code) ? error.code : null;
  return [coded ? message : "PILOT_OUTAGE_CONTACTS_UNREADABLE", coded ? reason : system]
    .filter(Boolean)
    .join(" ");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, runtime, ...rest] = process.argv.slice(2);
  try {
    const argument = outageRuntimeArgument(runtime);
    if (!["sheet", "check"].includes(command) || rest.length > 0)
      throw Object.assign(Error("PILOT_OUTAGE_CONTACTS_ARGUMENT_INVALID"), { reason: "command" });
    if (argument === null)
      throw Object.assign(Error("PILOT_OUTAGE_CONTACTS_ARGUMENT_INVALID"), {
        reason: "runtime",
        hint: RUNTIME_HINT,
      });
    const read = await readOutageContacts(argument.directory, argument.containerView);
    if (command === "sheet") process.stdout.write(renderOutageContactSheet(read, new Date()));
    else {
      const result = outageContactsCheck(read);
      console.log(JSON.stringify(result));
      process.exitCode = result.ok ? 0 : 1;
    }
  } catch (error) {
    console.error(outageContactsErrorLine(error));
    if (error?.hint === RUNTIME_HINT) console.error(RUNTIME_HINT);
    process.exitCode = 2;
  }
}
