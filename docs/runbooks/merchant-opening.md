# 开一个商家

BOP 这边开一个商家（一个 Tenant、一个品牌、第一家门店和它的 Owner）用一条命令：先 `plan`，再 `run`。规则见 [DEC-MERCHANT-OPENING-COMMAND](../spec/design/merchant-opening-command.md)（协调人决定，Owner 可推翻）。

**什么算正常：** `plan` 打印 `"status": "Planned"` 和 16 个步骤；`run` 打印 `"status": "Opened"`，或者停在 `Waiting`（等 Owner）、`Stopped`（被拒绝或出错）。每次停下都可以再跑同一条 `run`，已完成的步骤不会重做。

**现在能开的只有 TEST 商家**（InternalTest 安装，两个名字都带“not production”）。真实商家的命令会检查输入，然后拒绝，见[真实商家](#真实商家)。

## 准备

- 一次只开一个商家，并且先取得部署锁（和 v15 其他运维操作一样）。
- `run` 指的是在 pilot 容器里执行，下面每条命令都以它开头：

```bash
PILOT_UID=$(id -u) PILOT_GID=$(id -g) PILOT_RUNTIME_DIRECTORY=.local/pilot-v15 PILOT_OFFSITE_DIR=$HOME/bop-rms-pilot-offsite docker compose -f compose.pilot.yaml run --rm --no-deps -T -e NODE_ENV=development pilot node --import ./tooling/environment/register-workspace-typescript.mjs tooling/environment/merchant-opening.mjs
```

- 路径按容器看到的写：`.local/...` 在宿主机上是 `.local/pilot-runtime/...`。相对路径都从仓库根目录（容器里是 `/app`）算。
- 两个角色目录（v15 上是 `.local/store-roles-v15`、`.local/brand-roles-v15`）里要有 `trust.json`；TEST 商家还要有测试私钥 `approver-test-only.pem`。这个商家的角色计划和签名写在 `<角色目录>/<名字>/`。

## 1. 计划（只检查，不改数据库）

```bash
<run> plan /app/.local/pilot-v15 --name noodle --database bop_rms_pilot_v15 --migration-env .local/migrate-v14/migrate-v15.env --confirm-target InternalTest:bop_rms_pilot_v15 --brand-code NOODLE --brand-name "Noodle House - not production" --store-code MAIN --store-name "Noodle House Main - not production" --time-zone America/Toronto --locale en-CA --store-roles .local/store-roles-v15 --brand-roles .local/brand-roles-v15 --reason "TEST merchant opening" --approved-by Owner --approval "<批准的原话>"
```

- `--name` 是门店目录名 `stores/<名字>`，也是 Owner 的 TEST 登录名 `owner-<名字>`。
- 时区和后面填的地址留在安大略省：税项只从同省的安装门店复制。
- TEST 商家可以不给 `--owner`、`--operator`、`--operation`、`--approval-evidence`，命令自己生成；`--approver` 不给时取角色信任文件登记的批准人。
- 它把输入记进 `/app/.local/pilot-v15/merchant-openings/<名字>/opening.json`，打印商家的 Tenant、品牌、门店编号和 16 个步骤。同样的内容再跑一次答 `AlreadyPlanned`；内容不同就拒绝（`opening-differs`），用原来的内容或换一个名字。

## 2. 执行

先看一遍要执行什么（不执行、不记录）：

```bash
<run> run /app/.local/pilot-v15 --name noodle --dry-run
```

然后执行：

```bash
<run> run /app/.local/pilot-v15 --name noodle
```

它按顺序执行下面的步骤，每步都用原来的工具，每完成一步在 `merchant-openings/<名字>/progress.jsonl` 追加一行：

1. 开商家：Tenant、品牌、第一家门店、Owner、一个税类、一份空菜单（`pilot-internal-test-store-open.mjs merchant`）。
2. 门店角色：准备、测试批准人签名、生效（`store-role-provisioning.mjs`）。
3. 品牌角色：准备、测试批准人签名、生效（`brand-role-provisioning.mjs`）。
4. 第一份门店配置：先演练（`--dry-run`），再写入（`setup`）。
5. 默认库存地点（`stock-site`）。
6. 门店运行目录（`directory`）：列入 `stores.json`，运行中的服务约 5–10 秒后接上这家店，不用重启（[DEC-STORE-HOT-RELOAD](../spec/design/store-hot-reload.md)）。
7. 4 个流程：未付款的堂食轮次取消、自取订单、堂食订单、堂食加单（`workflow-release-install.mjs`，每次用新的操作编号）。
8. 税项（`tax`）：要等 Owner 先保存门店地址，第一次跑到这里通常会停下，见下一节。

## 3. 停在“等 Owner”（Waiting，退出码 2）

`MERCHANT_OPENING_WAITING (store-address-not-set-in-store-setup)` 说明前面都做完了，在等 Owner：

1. Owner 在 `/internal-test/staff` 用 `owner-<名字>` 登录，打开门店设置（`/app/organization/stores/<门店编号>/setup`，“开好你的店”这一页）。
2. 填好名称、地址、电话、营业名称和 GST/HST 号、订单类型、营业时间、最后点单、备餐时间、小费，按 **“保存我的资料”**。这时还没有税率，所以不要验证码。
3. 再跑同一条 `run`。税项写好后打印 `"status": "Opened"`。

## 4. 之后由 Owner 在产品里做

- 门店设置页**刷新一下**，读“你要批准的内容”，勾选，按 **“发布我的门店设置”**，输入 `stores/<名字>/internal-test-staff-totp.json` 里的验证码。中途停了，按页面上的“继续”。
- 菜单、桌码、开桌、日结：同 [single-store-pilot.md 的“Opening a TEST merchant”第 8–10 步](./single-store-pilot.md#opening-a-test-merchant-on-the-internal-test-installation)。

## 停下了怎么办（Stopped，退出码 1）

命令打印 `MERCHANT_OPENING_STOPPED (<代码>): <说明>`。按代码处理后，再跑同一条 `run`：

| 代码                                                                                                                                                                                                                                                        | 意思                                                                             | 怎么办                                                                                                                        |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `step-failed`、`unexpected-error`、`database-unreachable`、`database-check-failed`、`FAILED`、`E…`（如 `ECONNREFUSED`、`ETIMEDOUT`）、SQLSTATE（如 `57P01`）、`…_COMMIT_FAILED`、`AUDIT_PERSISTENCE_FAILED`、`WORKFLOW_DEFINITION_UNAVAILABLE Dependency …` | 这一步没完成，也没给拒绝原因，多半是数据库、网络或容器的问题                     | 看 postgres 日志和容器状态，恢复后重跑                                                                                        |
| `name-in-use`                                                                                                                                                                                                                                               | `stores/<名字>` 已经是另一家门店的目录                                           | 换一个名字重新 `plan`                                                                                                         |
| `STORE_ROLE_PROVISIONING_APPROVAL_UNAVAILABLE`（品牌角色也用这个代码）                                                                                                                                                                                      | 签名不被接受，最常见是测试签名超过 24 小时才去生效                               | 把 `<角色目录>/<名字>/approval.json` 改名保留（例如 `approval-expired-1.json`），重跑，命令会重新签                           |
| `STORE_ROLE_PROVISIONING_*`（其他）、`ROLE_ASSIGNMENT_*`、`PERMISSION_*`、`TENANT_CONTEXT_*`、`ROLE_ADMIN_VERSION_CONFLICT`                                                                                                                                 | 角色计划被拒                                                                     | 同 single-store-pilot.md 的角色一节                                                                                           |
| `WORKFLOW_RELEASE_*`、`WORKFLOW_DEFINITION_UNAVAILABLE <规则>`（如 `FamilyAlreadyExists`）、`PUBLISHING_*_DENIED`、`PUBLISHING_*_INVALID`                                                                                                                   | 流程发布被拒（同 single-store-pilot.md 的 Workflows 一节，规则名的意思也在那里） | 按那里的说明处理                                                                                                              |
| `input-refused`                                                                                                                                                                                                                                             | 角色或流程工具拒绝了一个参数，什么都没写                                         | 多半是记下的输入不合规则（例如批准人和操作人是同一人）；`run --dry-run` 列出这一步的完整命令，改正输入后换一个名字重新 `plan` |
| 其他小写代码                                                                                                                                                                                                                                                | 原工具的拒绝，什么都没写                                                         | 查原工具的说明（`pilot-internal-test-store-open.mjs` 顶部注释），修正后重跑                                                   |

被拒和故障按每个原工具实际打印的代码分开列在 `merchant-opening.mjs` 里（`REFUSAL_CODES`、`OUTAGE_CODES`），测试逐个扫描这些工具和它们调用的 Domain 代码，新代码没归类测试就不过。只有连不上、中途断开、提交失败和意外错误算故障；Domain 的拒绝代码一律算被拒。

网络、云主机或数据库中途出故障：已完成的步骤都记了下来，恢复后重跑即可；命令写进度时如果正好崩溃，`progress.jsonl` 最后一行可能只写了一半：重跑时这一行被跳过，那一步重做（每步都能认出自己上次的结果），半行原样保留；这家店在第 6 步之前还没有对外，在 Owner 发布门店设置之前也没有客人。

## 真实商家

在非 InternalTest 的安装上，`plan` 必须给出：

- `--owner`：真实 Owner 自己平台账户的成员编号；
- `--operator`：开店操作人；
- `--approver`：独立批准人（B2），必须是角色信任文件登记的那位，不能是操作人或 Owner；
- `--approval-evidence`：批准人签字的批准记录编号。

缺任何一项，命令列出缺什么并拒绝（`real-identity-missing`），什么都不改。测试身份、带“not production”或 TEST 的名字、角色目录里的测试私钥都会被拒绝。全部合格后仍然拒绝（`real-opening-waits-on-external-gates`）：真实开店要等平台登录（Cognito）、独立批准人签名（B2）和商家自己的 Stripe 账户，这些是外部关口，见 WP-2423。

## 安装根目录放谁

安装根目录的门店会看到安装级告警（备份、磁盘、通知渠道、别家门店的名字）。只有 BOP 自己的 TEST 门店（InternalTest，合成的 DEMO 品牌）按安装级显示；放在根目录的其他门店一律按商家显示，只看自己的问题。商家永远放在 `stores/<名字>/`。
