import { afterEach, describe, expect, it } from "vitest";
import { setLanguageForTest } from "./i18n/i18n.js";
import { alertTitle } from "./OperationsAlerts.js";
import { alertAction, alertSummary } from "./operations-alert-words.js";

interface Catalog {
  readonly renderAlert: (
    key: string,
    params: unknown,
    options?: { readonly audience: "Installation" | "Merchant" },
  ) => { title: string; summary: string; action: string };
  readonly ALERT_KEYS: readonly string[];
  readonly clearedAlertTitle: (key: string) => string;
}
// The monitor's own catalog (plain JavaScript without types): this test fails when its wording
// moves away from the Chinese held here.
const catalogFile = new URL("../../../tooling/environment/pilot-alerts.mjs", import.meta.url).href;
const { renderAlert, ALERT_KEYS, clearedAlertTitle } = (await import(
  /* @vite-ignore */ catalogFile
)) as Catalog;

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
/** Every wording each alert can take. */
const VARIANTS: Readonly<Record<string, readonly unknown[]>> = {
  "entry.api": [{ downMs: 3 * MIN }],
  "entry.customer": [{ downMs: 1 * MIN }],
  "entry.merchant": [{ downMs: 2 * 60 * MIN }],
  "supervisor.silent": [{ reportAgeMs: null }, { reportAgeMs: 30_000 }],
  "service.attention": [
    { services: ["api"] },
    { services: ["business-worker:events"] },
    { services: ["business-worker:tableOnlineRefund", "customer", "unknown"] },
    {
      services: [
        "api",
        "kitchen-queue-worker",
        "reconciliation-worker:reconciliation",
        "daily-settlement-worker:dailySettlement",
      ],
    },
    // A merchant's own board, and the root's name for the process the other Stores share.
    { services: ["store-background"] },
    { services: ["store-workers"] },
  ],
  // DEC-WORKER-HEALTH-TRUTH: each kind of job alone, several, all, and one the catalog does not name.
  "service.not_running": [
    { services: ["dining-exception-worker"] },
    { services: ["business-worker"] },
    { services: ["kitchen-queue-worker"] },
    { services: ["reconciliation-worker"] },
    { services: ["daily-settlement-worker"] },
    { services: ["dining-exception-worker", "kitchen-queue-worker"] },
    {
      services: [
        "business-worker",
        "kitchen-queue-worker",
        "reconciliation-worker",
        "daily-settlement-worker",
        "dining-exception-worker",
      ],
    },
    { services: ["unknown"] },
  ],
  // Batch 81: the process the other Stores share, and several services.
  "service.restarted": [{ services: ["store-workers"] }, { services: ["api", "store-workers"] }],
  "service.chores": [
    { services: ["business-worker:contactRetention"] },
    { services: ["business-worker:contactRetention", "business-worker:webhookEvidenceRetention"] },
  ],
  "payment.updates": [
    { count: 1, oldestAgeMs: 5 * MIN },
    { count: 3, oldestAgeMs: 70 * MIN },
  ],
  "updates.retrying": [
    { count: 1, oldestAgeMs: 5 * MIN },
    { count: 3, oldestAgeMs: 5 * MIN },
  ],
  "orders.held_stock": [
    { count: 1, oldestAgeMs: 3 * DAY },
    { count: 2, oldestAgeMs: 30 * 60 * MIN },
  ],
  "pickup.capacity_horizon": [{ coveredMs: 0 }, { coveredMs: 5 * 60 * MIN }],
  // DEC-PAYMENT-START-FAILURE-ALERT (gap G14).
  "payment.starts_failing": [
    { count: 1, oldestAgeMs: 30_000 },
    { count: 3, oldestAgeMs: 7 * MIN },
  ],
  "receipts.template": [
    { reason: "StoreConfigurationUnavailable" },
    { reason: "TemplateNotProven" },
  ],
  "pricing.tax_configuration": [
    { reason: "StoreConfigurationUnavailable" },
    { reason: "TaxConfigurationMismatch" },
  ],
  "orders.workflow": [
    // The title of a row that has cleared, which has no state left.
    {},
    { state: "Orders" },
    { state: "Pickup" },
    { state: "Tables" },
    { state: "PaidOrders" },
    { state: "PaidPickup" },
    { state: "PaidTables" },
    { state: "PickupStore" },
    { state: "TablesStore" },
    { state: "PaidPickupStore" },
    { state: "PaidTablesStore" },
    { state: "FurtherRounds" },
    { state: "PickupNotOffered" },
    { state: "TablesNotOffered" },
  ],
  "orders.unpaid_rounds": [{}],
  "reconciliation.differences": [
    { count: 1, oldestAgeMs: 2 * 60 * MIN },
    { count: 3, oldestAgeMs: 5 * MIN },
  ],
  "settlement.exceptions": [
    { count: 1, oldestAgeMs: MIN },
    { count: 2, oldestAgeMs: MIN },
  ],
  "backup.failed": [
    { stage: "dump", attemptsLeft: 1 },
    { stage: "restore check", attemptsLeft: 2 },
    { stage: "off-site copy", attemptsLeft: 0 },
    { stage: "retention", attemptsLeft: 0 },
    { stage: "backup", attemptsLeft: 0 },
  ],
  "backup.stale": [{ ageMs: null }, { ageMs: 2 * DAY }],
  "backup.restore_check": [{}],
  "backup.offsite": [{}],
  "certificate.expiring": [{ remainingMs: -1 }, { remainingMs: 6 * DAY }],
  "installation.validity": [{ remainingMs: -1 }, { remainingMs: 13 * DAY }],
  "ordering.ending": [
    { remainingMs: -1 },
    { remainingMs: 30_000 },
    { remainingMs: 45 * MIN },
    { remainingMs: 60 * MIN },
    { remainingMs: 23 * 60 * MIN },
  ],
  "disk.low": [
    {
      disks: [
        { name: "runtime", freeBytes: 2 * 1024 ** 3, freePercent: 3 },
        { name: "backups", freeBytes: 5 * 1024 ** 2, freePercent: 1 },
        { name: "database", freeBytes: 3 * 1024 ** 3, freePercent: 4 },
        { name: "offsite", freeBytes: 3 * 1024 ** 3, freePercent: 4 },
      ],
    },
  ],
  "monitor.source": [
    {
      sources: [
        "the service status",
        "payment and settlement status",
        "the backup status",
        "the certificate",
        "the store setup end date",
        "disk space",
        "the receipt template check",
        "the check for orders holding stock",
        "the check for pickup times",
        "the check that orders can be priced",
        "the check of the store's order rules",
        "the check for payment differences",
        "the day-end settlement check",
      ],
    },
  ],
  "channel.delivery": [
    { channels: ["email"], failingMs: 40 * MIN },
    { channels: ["email", "webhook"], failingMs: 40 * MIN },
  ],
  "settlement.not_covered": [{}],
  "settlement.not_run": [
    { count: 1, oldestAgeMs: 13 * 60 * MIN },
    { count: 3, oldestAgeMs: 2 * DAY },
  ],
  "stores.unchecked": [
    { stores: ["t-1"] },
    { stores: Array.from({ length: 30 }, (_, index) => `s-${index}`) },
  ],
  "stores.attention": [
    {
      checksFailing: ["d-3"],
      settlementNotRun: ["h-2", "d-3"],
      setupEnding: ["t-1", "h-2", "d-3"],
    },
    { checksFailing: Array.from({ length: 30 }, (_, index) => `s-${index}`) },
    // Each cause alone, and all together: each says its own step.
    { checksFailing: ["t-1"] },
    { background: ["t-1"] },
    { settlementNotRun: ["t-1"] },
    { setupEnding: ["t-1"] },
    { noSupportNumber: ["t-1"] },
    {
      checksFailing: ["t-1"],
      background: ["t-1"],
      settlementNotRun: ["t-1"],
      setupEnding: ["t-1"],
      noSupportNumber: ["t-1"],
    },
  ],
};
const every = () =>
  Object.entries(VARIANTS).flatMap(([key, list]) =>
    list.flatMap((params) =>
      (["Installation", "Merchant"] as const).map((audience) => ({
        key,
        ...renderAlert(key, params, { audience }),
      })),
    ),
  );
/** Latin words left in a Chinese sentence, other than the brand and the size units. */
const english = (text: string) =>
  (text.match(/[A-Za-z]{2,}/gu) ?? []).filter((word) => !["BOP", "GB", "MB"].includes(word));

afterEach(() => setLanguageForTest("en"));

describe("Owner 2026-11-03: system alerts in the store's language", () => {
  it("v15 bc7e2965: says in Chinese which background jobs are late and what staff do", () => {
    setLanguageForTest("zh-Hans");
    const text = renderAlert(
      "service.not_running",
      { services: ["dining-exception-worker"] },
      { audience: "Merchant" },
    );
    expect(alertTitle(text.title)).toBe("部分后台任务没有在运行");
    expect(alertSummary(text.summary)).toBe(
      "本店部分后台任务没有在运行：积分和桌台异常可能会延迟。已通知 BOP 支持。",
    );
    expect(alertAction(text.action)).toBe(
      "照常营业。结束一桌前，先确认没有未付款或未上的菜。积分稍后到账。BOP 支持正在重启这些任务。",
    );
    const two = renderAlert(
      "service.not_running",
      { services: ["business-worker", "dining-exception-worker"] },
      { audience: "Merchant" },
    );
    expect(alertSummary(two.summary)).toBe(
      "本店部分后台任务没有在运行：订单更新和退款、积分和桌台异常可能会延迟。已通知 BOP 支持。",
    );
    expect(alertAction(two.action)).toContain("客人说已付款的，不要再收一次。");
  });
  it("covers every alert of the monitor's catalog", () => {
    expect(Object.keys(VARIANTS).sort()).toEqual([...ALERT_KEYS].sort());
  });
  it("writes every title, action and summary wording in Chinese, in plain words", () => {
    setLanguageForTest("zh-Hans");
    for (const alert of every()) {
      for (const shown of [
        alertTitle(alert.title),
        alertAction(alert.action),
        alertSummary(alert.summary),
      ]) {
        expect(english(shown), `${alert.key}: ${shown}`).toEqual([]);
        expect(shown).not.toMatch(/试点|运维|容器|\{[a-zA-Z]+\}/u);
      }
    }
  });
  it("carries the values into the Chinese", () => {
    setLanguageForTest("zh-Hans");
    const say = (key: string, params: unknown) => alertSummary(renderAlert(key, params).summary);
    expect(say("entry.api", { downMs: 3 * MIN })).toContain("3 分钟");
    expect(say("entry.api", { downMs: 30_000 })).toContain("不到一分钟");
    expect(say("entry.api", { downMs: 3 * 60 * MIN })).toContain("3 小时");
    expect(say("certificate.expiring", { remainingMs: 6 * DAY })).toContain("还有 6 天到期");
    expect(say("payment.updates", { count: 3, oldestAgeMs: 5 * MIN })).toMatch(/3 条更新.*5 分钟/u);
    expect(say("updates.retrying", { count: 1, oldestAgeMs: 5 * MIN })).toContain("1 条");
    expect(say("backup.failed", { stage: "dump", attemptsLeft: 2 })).toMatch(/导出数据.*2 次/u);
    expect(say("service.attention", { services: ["business-worker:events", "customer"] })).toBe(
      "订单处理（订单更新）、客人点单页和员工页面一直出错，不会自行恢复。",
    );
    expect(
      say("disk.low", { disks: [{ name: "backups", freeBytes: 2 * 1024 ** 3, freePercent: 3 }] }),
    ).toBe("备份文件夹还剩 2.0 GB（3%）。空间用完后，订单和备份都会停止。");
    expect(say("channel.delivery", { channels: ["email", "webhook"], failingMs: 40 * MIN })).toBe(
      "邮件、电话或消息提醒已失败 40 分钟。店主可能收不到问题通知。",
    );
  });
  it("keeps the operating steps in the Chinese", () => {
    setLanguageForTest("zh-Hans");
    const action = (key: string, params: unknown = {}) =>
      alertAction(renderAlert(key, params).action);
    expect(action("payment.updates", { count: 1, oldestAgeMs: 1 })).toContain("不要再收一次");
    expect(action("entry.api")).toContain("纸质点单");
    expect(action("pickup.capacity_horizon", { coveredMs: 0 })).toContain("刷卡机");
    expect(action("pickup.capacity_horizon", { coveredMs: 5 })).toContain("客人暂时不受影响");
    expect(action("orders.held_stock", { count: 1, oldestAgeMs: 1 })).toContain("释放占用的配料");
    // G14: guests' phone payments keep failing to start: card machine or cash, never twice.
    expect(action("payment.starts_failing", { count: 3, oldestAgeMs: 7 * MIN })).toBe(
      "改用刷卡机或现金收款：吃完再付的桌在“桌台”里收款；先付再点的客人改由员工点单。如果一直这样，在“营业时间与点单”里暂停自取。客人手机上显示已付款的，不要再收一次。请联系 BOP 技术支持。客人的手机付款能开始后，这条提醒会自动消失。",
    );
    expect(
      alertSummary(
        renderAlert("payment.starts_failing", { count: 3, oldestAgeMs: 7 * MIN }).summary,
      ),
    ).toBe(
      "有 3 笔手机付款没能开始，第一笔在 7 分钟前，之后没有一笔开始成功。支付服务商没有回应，或者拒绝了本店的付款。客人会被告知现在不能用手机付款；没有扣款。",
    );
    expect(action("backup.restore_check")).toContain("保留之前的备份");
    expect(action("orders.workflow", { state: "Orders" })).toContain("刷卡机");
    expect(action("orders.workflow", { state: "Pickup" })).toContain("暂停自取");
    expect(action("orders.workflow", { state: "Pickup" })).toContain("自动退款");
    expect(action("orders.workflow", { state: "Tables" })).toContain("暂停堂食");
    expect(action("orders.workflow", { state: "PaidOrders" })).toContain("暂停所有服务");
    expect(action("orders.workflow", { state: "PaidPickup" })).toContain("暂停自取");
    expect(action("orders.workflow", { state: "PaidTables" })).toContain("暂停堂食");
    expect(action("orders.workflow", { state: "FurtherRounds" })).toContain("不要再收一次");
    expect(action("orders.workflow", { state: "FurtherRounds" })).toContain(
      "最后一起付（吃完再付）的桌照常",
    );
    for (const state of ["Orders", "Pickup", "Tables", "PaidOrders", "PaidPickup", "PaidTables"]) {
      expect(action("orders.workflow", { state })).toContain("一直到打烊（可以提前恢复）");
      expect(action("orders.workflow", { state })).toContain("不要再收一次");
      expect(action("orders.workflow", { state })).toContain("录入系统");
      expect(action("orders.workflow", { state })).toContain("不要重做");
    }
    const summary = (state: string) =>
      alertSummary(renderAlert("orders.workflow", { state }).summary);
    for (const state of ["Orders", "Pickup", "PaidOrders", "PaidPickup", "PaidPickupStore"]) {
      expect(summary(state)).toContain("付款约 30 分钟后会自动退款");
      expect(summary(state)).toContain("记为损失");
    }
    expect(summary("TablesStore")).not.toContain("自取");
    expect(summary("PaidTablesStore")).not.toContain("自取");
    expect(summary("PickupStore")).not.toContain("堂食");
    expect(summary("PaidPickupStore")).not.toContain("堂食");
    expect(alertTitle(renderAlert("orders.workflow", { state: "PaidPickup" }).title)).toContain(
      "自动退款",
    );
    expect(action("orders.unpaid_rounds")).toContain("付完款就能关闭");
    expect(action("orders.workflow", { state: "PickupNotOffered" })).toContain("开启自取之前");
    expect(action("orders.workflow", { state: "TablesNotOffered" })).toContain("开启堂食之前");
    expect(action("orders.unpaid_rounds")).toContain("重试没有用");
    expect(action("orders.unpaid_rounds")).toContain("别的桌子");
    // The words the table screens use ("每轮先付", "最后一起付", "吃完再付", "追加轮次").
    const workflowWords = [
      ...["Orders", "Pickup", "Tables", "PaidOrders", "PaidPickup", "PaidTables", "FurtherRounds"]
        .flatMap((state) => [action("orders.workflow", { state }), summary(state)])
        .concat(alertTitle(renderAlert("orders.workflow", { state: "FurtherRounds" }).title)),
      action("orders.unpaid_rounds"),
      alertSummary(renderAlert("orders.unpaid_rounds", {}).summary),
    ].join(" ");
    expect(workflowWords).not.toMatch(/按轮付款|最后统一结账|加点/u);
    expect(action("orders.workflow", { state: "FurtherRounds" })).toContain("每轮先付的桌");
    expect(summary("FurtherRounds")).toContain("追加轮次");
    // The card-machine payment goes on the sheet now; the Counter order waits for the fix.
    expect(summary("Pickup")).toContain("马上记在情况记录表上");
    expect(summary("Pickup")).toContain("等 BOP 技术支持确认修好后，再录入“柜台点单”");
    // A merchant's own board: the steps themselves, and what only BOP can do.
    const own = (key: string, params: unknown) =>
      alertAction(renderAlert(key, params, { audience: "Merchant" }).action);
    expect(own("entry.api", { downMs: MIN })).toBe(
      "继续用店里自己的收银机或纸单点单，用刷卡机收款。请 BOP 技术支持检查门店系统。",
    );
    expect(own("entry.customer", { downMs: MIN })).toContain("暂停线上点单");
    expect(own("service.attention", { services: ["store-background"] })).toContain(
      "需要 BOP 技术支持重启",
    );
    // The last day before ordering stops: how long, who to call, and how to keep serving.
    expect(own("ordering.ending", { remainingMs: 23 * 60 * MIN })).toBe(
      "这家店的点单服务还有 23 小时就会停止，除非 BOP 技术支持完成续期。请马上联系 BOP 技术支持。如果停了，继续用店里自己的收银机或纸单点单，用刷卡机收款。",
    );
    expect(own("ordering.ending", { remainingMs: 30_000 })).toContain("还有不到一分钟就会停止");
  });
  it("a cleared order-rules row never reads as all clear, in Chinese either", () => {
    setLanguageForTest("zh-Hans");
    for (const key of ["orders.workflow", "orders.unpaid_rounds"]) {
      const shown = alertTitle(clearedAlertTitle(key));
      expect(english(shown), shown).toEqual([]);
      expect(shown).toContain("在 BOP 技术支持确认修好之前");
    }
  });
  it("WP-2423 (settlement-coverage): a day not compared yet reads plainly in Chinese", () => {
    setLanguageForTest("zh-Hans");
    const shown = renderAlert("settlement.not_run", { count: 1, oldestAgeMs: 13 * 60 * MIN });
    expect(alertTitle(shown.title)).toBe("日结还没有和支付方核对");
    expect(alertSummary(shown.summary)).toBe(
      "有 1 个已结束的营业日还没有和支付方核对（13 小时前结束）。",
    );
    expect(alertAction(shown.action)).toBe(
      "店里不用做什么，线上付款照常收。修好后核对会自动补做；BOP 技术支持能看到这条提醒。",
    );
    expect(
      alertSummary(
        renderAlert("settlement.not_run", { count: 3, oldestAgeMs: 50 * 60 * MIN }).summary,
      ),
    ).toBe("有 3 个已结束的营业日还没有和支付方核对（最早的 2 天前结束）。");
    expect(
      alertSummary(renderAlert("stores.attention", { settlementNotRun: ["tea"] }).summary),
    ).toBe("有已结束的营业日还没有跑日结：tea。");
  });
  it("names the other Stores in the Chinese, as many as fit", () => {
    setLanguageForTest("zh-Hans");
    const say = (params: unknown) => alertSummary(renderAlert("stores.attention", params).summary);
    const unchecked = (stores: readonly string[]) =>
      alertSummary(renderAlert("stores.unchecked", { stores }).summary);
    expect(unchecked(["tea", "hotpot"])).toBe("没有在检查：tea、hotpot。");
    expect(
      say({
        checksFailing: ["hotpot", "dessert"],
        settlementNotRun: [],
        setupEnding: ["tea"],
      }),
    ).toBe("部分检查无法运行：hotpot、dessert。点单服务快到期：tea。");
    expect(say({ background: ["tea"], noSupportNumber: ["tea", "hotpot"] })).toBe(
      "后台工作需要人处理：tea。没有可打的技术支持电话：tea、hotpot。",
    );
    const many = Array.from({ length: 30 }, (_, index) => `s-${index}`);
    const summary = unchecked(many);
    expect(summary).toMatch(/^没有在检查：s-0、.*和另外 \d+ 家。$/u);
    // A Store's own background work, in the merchant's language.
    expect(
      alertSummary(renderAlert("service.attention", { services: ["store-background"] }).summary),
    ).toBe("后台工作一直出错，不会自行恢复。");
  });
  it("says what BOP does about each cause it names, in the Chinese too", () => {
    setLanguageForTest("zh-Hans");
    const action = (params: unknown) => alertAction(renderAlert("stores.attention", params).action);
    expect(action({ setupEnding: ["tea"] })).toBe(
      "BOP 技术支持：安装本身续期后，马上给列出的快到期门店续期（这些门店的老板只在最后一天才会收到提醒）。",
    );
    expect(action({ background: ["tea"], noSupportNumber: ["tea"] })).toBe(
      "BOP 技术支持：重启这里列出的门店的后台工作；在告警设置里填上技术支持电话，这些门店的老板才有电话可打。",
    );
    expect(action({ setupEnding: ["tea"] })).not.toContain("没有运行");
    // A step this version does not know keeps the monitor's own words.
    expect(alertAction("BOP support: do something new.")).toBe("BOP support: do something new.");
  });
  it("shows the monitor's own words when a text matches nothing, never blank", () => {
    setLanguageForTest("zh-Hans");
    expect(alertAction("Some newer instruction.")).toBe("Some newer instruction.");
    expect(alertSummary("Some newer background.")).toBe("Some newer background.");
    expect(alertTitle("Some newer problem")).toBe("Some newer problem");
    // A known sentence with an unknown value keeps the sentence and the value as sent.
    expect(
      alertSummary(
        "It expires in soon. After that, guests cannot order and staff cannot use the store screens.",
      ),
    ).toContain("soon");
  });
  it("reads a merchant's rows in plain words, with no internal names", () => {
    for (const alert of every())
      expect(`${alert.summary} ${alert.action}`).not.toMatch(/store-background|store-workers/u);
  });
  it("shows English word for word while English is chosen", () => {
    for (const alert of every()) {
      expect(alertTitle(alert.title)).toBe(alert.title);
      expect(alertAction(alert.action)).toBe(alert.action);
      expect(alertSummary(alert.summary)).toBe(alert.summary);
    }
  });
});
