# DEC-PER-STORE-PAYMENT-KEY — 客人付款用所在门店自己的 Stripe 公钥

状态：**协调者决定（coordinator decision），Owner 可推翻。** 2026-12-10，第 79 批 per-store-stripe-key。
Owner 2026-12-09 睡前交代“有什么问题你可以先帮我决定”；按商用原则（AGENTS.md 商用真实性）作出。
补全 [DEC-MULTI-MERCHANT-ONE-INSTALLATION](./multi-merchant-one-installation.md) 的 A7（Stripe 回调已在第 34 批按门店路由）。

## 问题

一套部署服务多个商家时，客人端在进店前读一次付款配置（`/bff/customer/payment-configuration`，含 Stripe 公钥）。
路由层把这个请求当作“不属于任何门店”，交给安装的第一家店（`pilot-customer-store-routing.mjs` 的 `BEFORE_ANY_STORE`）；
页面加载后只读这一次。客人扫了第二个商家的码，付款页仍用第一家的公钥，而付款意图建在第二家的 Stripe 账户里，卡表单打不开。
手机原来在 A 店、再扫 B 店的码（同一标签页会重新加载，但请求带的仍是 A 店的会话）也是同样结果。

## 决定

1. **每个商家用自己的 Stripe 账户。** 这是加拿大中小餐厅的常见做法：钱直接进商家自己的账户，退款、对账、争议都在商家自己的 Stripe 后台，平台不经手资金。每家店的 `payment.json`（运行目录各一份）已经各有公钥、密钥和 webhook 密钥。
2. **客人端只用所在门店的公钥，从不用别的商家的。**
   - 服务端：付款配置按客人会话所属的门店回答（和付款请求本身同一种路由）。一套部署有几家店时（`stores.json` 列出多家，哪怕现在只起了一家），还没进店或会话找不到门店的浏览器得到 `{"mode":"byStore"}`，不含任何公钥；门店记录读不到时回 503，不退回别的门店。单店安装不变。
   - 客人端：进店成功（新到访、继续原到访、已在这桌）后，从刚进的门店重读一次付款配置；没读到之前和一直读不到时，没有卡表单，付款页写“在线付款暂不可用 / 请询问店员如何付款”，绝不用之前那家店的公钥。门店忙或断网时按 1、3、9 秒再问三次。
   - 只开发、测试构建（从未拿到运行时配置）读不到时仍用构建时的配置，这是构建自己的值，不是哪个商家的。
   - 第 81 批补充：再进同一家店时保留它自己的表单（单店安装即每次进店），见 [DEC-KEEP-OWN-STORE-PAYMENT-FORM](./keep-own-store-payment-form.md)。
3. **Stripe Connect 留给 Owner 以后决定，现有结构两种都支持。** 改用 Connect 时，各店 `payment.json` 写平台的公钥加该店的 `connectedAccount`（服务端已支持 `Stripe-Account` 头）；客人端照样按门店读。若选“直接收款到子账户”（direct charges），客人端还要把 `stripeAccount` 传给 Stripe.js，付款配置回答需加这个字段（一项小改动，届时随 Connect 一起做）。
4. **门店没有公钥：** 试点（Pilot）环境下没有 `payment.json` 的门店起不来、不对外服务；门店的付款组件起不来时，这家店的付款请求回 503，客人端读不到配置，付款页说请问店员，从不落到另一家。v15（内部测试）各店用测试模式或模拟服务商，不需要真实密钥。

## 不做的事

- 不做平台统一收款再分账（需要 Connect 和法务安排，由 Owner 决定）。
- 不把公钥写进前端构建或网址；不在日志、文件里写任何密钥（公钥本来公开，但仍只从各店运行时配置读）。
- 不改已安装旧页面的兼容方式之外的东西：旧页面不认识 `byStore`，会退回构建时配置（试点构建里没有，等于“在线付款暂不可用”），刷新一次即可。

## 检查

- 路由单测 `tooling/environment/pilot-customer-store-routing.test.mjs`：两个商家、各自会话；没会话、会话不明、同一 Tenant 的几家店、只起了第一家，都不给第一家的公钥。
- 受限角色验收 `packages/database/test/customer-store-payments-acceptance.test.mjs`（`vitest.customer-store-payments.config.ts`）：真实 HTTPS 客人入口、两个商家两个 Tenant、两把合成公钥，会话按 NOBYPASSRLS 试点 api 角色查找。
- 客人端单测 `payment-runtime-configuration.test.ts`、`entry-client.test.ts`；浏览器规格 `apps/customer-pwa/e2e/guest-pays-own-store-key.spec.ts`（390/1024/1440，中英文）。

真实 Stripe 账户下的实测仍是外部关口（需要第二个商家的 Stripe 账户）。
