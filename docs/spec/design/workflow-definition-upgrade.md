# DEC-WORKFLOW-DEFINITION-UPGRADE — 改了工作流定义，门店在一个更新窗口里升级

状态：协调人按“技术选择自己定”定下（2026-12-01，第 71 批），Owner 可以推翻。

## 问题

取餐、堂食、加单和“未付轮次取消”四个平台工作流（`platform-workflows.mjs`）每个品牌只有一族。仓库里只有安装工具（`workflow-release-install`），没有把品牌移到新定义的步骤（运行手册原“No upgrade tool yet”）。一旦某次发布改了定义：

- 新的取消任务只接受新定义，旧族一直被拒，未付轮次取消不了；
- 门店服务按启动时读到的绑定文件接单和放行；开发者手工写入新版本到门店重启之间，自取付款单接不了，约 30 分钟后自动退款；
- 为此 `platform-workflows.test.mjs` 把定义冻结，产品规则改不了。

## 决定

**新增操作员命令 `workflow-definition-upgrade.mjs plan|apply`**（与续期、安装相同的“先看计划，再在更新窗口里执行”方式）。

- 对品牌的每一族：定义与仓库相同且有效 → `UpToDate`，不写；不同、已撤回或已过期 → 在同一族里写下一组 Draft + Published 版本，并在 Publishing 里发一个新版本替代当前版本（`supersededReleaseId`）。历史只追加，不改。审批人必须是另一个人（`--approved-by`），审计原因 `UPGRADE_PLATFORM_WORKFLOW`。
- 同一事务里持有品牌的工作流围栏（下单、付款开始、接单、放行都要等它），最后用每家门店的范围解析并校验新版本，不通过就整体回滚。
- 数据库提交后，改写本安装服务的该品牌每家门店（根目录和 `stores.json`）的绑定文件：原子替换、0600；旧文件硬链接保存在 `workflow-upgrade-<时间>/`，附 `record.json`（谁批准、从哪个版本到哪个版本、前后 SHA-256），`workflow-upgrade-log.jsonl` 记一行。
- `apply` 只在计划更新窗口（`maintenance start`）内运行；运行手册要求先停 `pilot` 服务、执行、马上 `up -d`，所以没有“新版本已生效、服务还拿着旧绑定”的空档。
- 幂等：同一 `--operation` 重跑找到自己写的版本（`AlreadyApplied`），补完没写完的文件；新的 operation 发现已是最新，什么都不写。新的 operation 15 分钟内有效。

**在途订单：迁移到新版本，不保留旧版本。** 解析器每族只认一个当前版本，订单也不绑定版本：接单、放行、出餐、取消每一步都按当时的当前版本（和服务的绑定文件）判断。所以重启后已付、已接、在做的订单和开着的桌都按新定义继续。为此命令拒绝（什么都不写）：

- `WORKFLOW_UPGRADE_WOULD_STRAND_ORDERS`：新定义少了旧定义有的某一步（状态 + 动作），停在那个状态的订单再也走不动。要改发布，不能强推。
- `WORKFLOW_UPGRADE_BINDING_UNAVAILABLE`：新的订单定义服务绑定不了。
- `WORKFLOW_UPGRADE_ORDERS_IN_FLIGHT`：唯一按旧版本判断的一步是客人开始付款——它核对的是下单时记录的版本。所以最近 48 小时内按旧族下的轮次，只要还没被接单、关闭或取消，就逐店列出数量并拒绝。店里暂停点单、把等待中的接掉或关掉，再运行。48 小时之前的轮次付款窗口早已关闭，不会再开始付款。
- 门店文件指向别的门店、数据库、用途或不属于这一族的版本（`STORE_ON_OTHER_PURPOSE`、`BINDING_CONFLICT`），品牌有两族（`DUPLICATE_FAMILIES`）：人工查看。

没有选“保留旧版本给在途订单”：要让解析器同时认两个版本，改动在钱的路径上，且旧版本要一直维护；而在途的只有等付款的那一小段，窗口前暂停点单几分钟就能清空。

**读取跨域的说明。** 在途检查是一次只读的运维查询，跨 Inventory（提交校验记录）和 Ordering（接单、终止、轮次取消记录）；每家门店分别设门店范围读取（这些表都按门店 RLS），所以授权或策略缺失会报错，不会算成 0。与 `pilot-order-progress-catch-up` 一样只用于运维命令，不进产品路径。

**冻结测试改为发布关卡。** `platform-workflows.test.mjs` 仍记录各定义的摘要：改定义时在同一提交里更新摘要，并在该次发布的上线步骤里写明运行本命令。

## 断网、主机、服务商或设备故障时

- 这是计划更新窗口里的操作，不在营业高峰做。窗口内顾客看到“系统更新中”，员工按停机流程用纸单、刷卡机。
- 命令被拒或数据库连不上：什么都没变，门店仍按旧定义运行（旧镜像可回滚：`docker tag bop-rms-pilot:pre-<sha> bop-rms-pilot:local`）；新镜像已部署而升级没做时，Home 出现“订单规则”提醒，员工按 [Order Workflow alerts](../../runbooks/single-store-pilot.md#order-workflow-alerts-wp-2423-item-9) 暂停、转纸单，BOP 在下一个窗口（有自取付款单时就是马上）执行本命令。
- 数据库已提交、文件没写完（中断、磁盘问题）：重跑同一命令补完；记录目录里保留旧文件。

## 验收

- `packages/database/test/workflow-definition-upgrade-acceptance.test.mjs`（`vitest.workflow-release.config.ts`）：两家门店、一家别的品牌；计划不写任何东西；窗口外拒绝；执行后每族 +2 版本 +4 发布步骤，两家门店文件改写、旧文件和记录保留；在受限 NOBYPASSRLS pilot api 角色（完整渲染的 pilot ACL）下，每店解析新版本，新绑定接单通过、新增的一步可用、旧绑定被拒（`ExpectedVersionChanged`），监控的订单规则检查新文件通过、旧文件报警；重跑 `AlreadyApplied` 补回文件且不写库；新 operation 全部 `UpToDate`。拒绝用例：少一步、在途轮次（只算 48 小时内、只算本族、受限角色按门店读出 1/0）、文件冲突、其他用途、无门店，均不写库。去掉在途与少一步的检查时该用例失败。
- `tooling/environment/workflow-definition-upgrade.test.mjs`：参数、同族续写的计划（版本号、发布序号、替代、多族不撞引用、首次安装不变）、兼容性、族状态、门店文件分类、门店发现、拒绝输出。
