# LifeX Phase 03 — Wallet / Inventory / Shop 交付报告

> 范围：现实财富管理（Wallet）、个人装备与订阅（Inventory）、金币商店与兑换（Shop）。
> 三系统互相关联，但**现实货币与游戏 GOLD 严格分账**：现实财务走 `finance_*` 表 / 本地财务 store，游戏金币走 Phase 02 的 `game_wallets / gold_transactions`，两套余额口径不混用。
> 本轮未修改 0001–0009 历史 migration、未重写认证、未引入新依赖、未部署生产、未提交 git。

## 1. 基线核对（上库前只读确认）

| 项 | 真实现状 |
|---|---|
| 既有游戏经济 | Phase 02 已落地 `game_wallets / gold_transactions / game_events / achievements / profiles`，兑换链路复用 `apply_gold_transaction` 记账与 `ITEM_REDEEMED` 事件类型 |
| 既有 RPC | `complete_quest`、`apply_gold_transaction`、`ensure_player_assets`、`handle_new_user`、`unlock_eligibility_achievements` |
| 既有 RLS 模板 | `apply_owner_rls(tbl)` 提供本人 owner_read/insert/update/delete 四策略 |
| 缺失能力 | 无现实财务账户/流水/资产/负债表；无装备背包表；无订阅表；无愿望商品与兑换记录表；无商店兑换 RPC |

## 2. 改动文件清单

### 2.1 云端迁移与测试

| 文件 | 说明 |
|---|---|
| `supabase/migrations/0010_wallet_inventory_shop.sql` | 8 张新表 + 索引 + 更新时间触发器；`redeem_shop_item` 兑换 RPC；八表 owner RLS；RPC 授权 |
| `scripts/db-0010-redeem-flow.mjs` | 真实库兑换闭环 + RLS 隔离 + 约束测试；显式事务、savepoint 隔离预期异常、结束 rollback 不残留 |

### 2.2 web/ 本地单机层（IndexedDB）

| 文件 | 说明 |
|---|---|
| `web/src/storage/db.ts` | DB_VERSION 1→2；新增 10 个 store；补齐财务/物品/订阅/商品/兑换/钱包/流水记录 interface |
| `web/src/storage/services.ts` | 财务四表 CRUD、物品 CRUD（含槽位冲突校验）、订阅 CRUD、本地金币钱包懒初始化、`getWalletBoard / getShopBoard / redeemShopItem` 本地闭环 |
| `web/src/lib/wallet/domain.ts` | 财务枚举、两位小数规整、按币种汇总净资产（挂账户资产防重复计算）、近 6 月收支趋势、表单类型 |
| `web/src/lib/inventory/domain.ts` | 物品/订阅枚举与标签、品质配色、槽位冲突判定、到期天数、类型 re-export |
| `web/src/lib/shop/domain.ts` | 商店分类、解锁条件判定、兑换错误码与中文文案、商品/兑换 DTO |
| `web/src/modules/wallet/` | `wallet-board` + 账户/流水/资产/负债四个 dialog |
| `web/src/modules/inventory/` | `inventory-board`（网格/列表、筛选、搜索、详情）+ 装备 dialog + 订阅 dialog |
| `web/src/modules/shop/` | `shop-board`（市场/愿望清单/兑换历史）+ 商品 dialog + 兑换确认弹窗 |
| `web/src/App.tsx` | 三板块懒加载 + `/wallet /inventory /shop` 路由 |
| `web/src/lib/navigation.ts` | 钱包/背包/商店三项移除 `soon`，接入侧栏与抽屉导航 |
| `web/src/components/ui/empty-state.tsx` | 补 `className` 透传 |

### 2.3 验收截图

| 文件 | 内容 |
|---|---|
| `docs/screenshots/04-wallet-empty.png` | 移动端深色主题钱包空态（总览/月度趋势/四分区） |
| `docs/screenshots/05-inventory-empty.png` | 背包空态（装备背包/订阅追踪、搜索、分类、网格/列表切换） |
| `docs/screenshots/06-shop-empty.png` | 商店空态（GOLD 余额、市场/愿望清单/兑换历史） |

## 3. 云端表结构（8 张）

### 3.1 现实财务

| 表 | 关键字段 / 约束 | 说明 |
|---|---|---|
| `finance_accounts` | `user_id`→profiles；`type`(cash/bank/payment/investment/custom)、`currency`、`balance numeric(18,2)`、`institution`、`note`、`status`(active/archived) | 资金账户：现金/银行卡/支付/投资/自定义 |
| `finance_transactions` | `account_id`→accounts **on delete set null**；`type`(income/expense/transfer)、`category`、`amount numeric(18,2) check >=0`、`currency`、`counterparty`、`note`、`occurred_at` | 收入/支出/转账流水；删除账户不级联删流水，仅解绑 |
| `finance_assets` | `category`(property/vehicle/collectible/investment/electronics/other/custom)、`amount numeric(18,2)`、`currency`、`valuation_date`、`source_account_id`→accounts **on delete set null**、`note` | 资产估值；挂账户资产不计入净资产避免与账户余额重复计算 |
| `finance_liabilities` | `category`(loan/credit/credit_card/borrow/mortgage/other/custom)、`amount numeric(18,2)`、`currency`、`due_date`、`note` | 负债 |

> 财务金额一律 `NUMERIC(18,2)`，禁止浮点；游戏 GOLD 仍为 `integer`。多币种独立记账，未接入汇率服务前不做跨币种折算。

### 3.2 背包与订阅

| 表 | 关键字段 / 约束 | 说明 |
|---|---|---|
| `inventory_items` | `category`(electronics/photo/ai_tool/software/learning/lifestyle/custom)、`quality`(common/uncommon/rare/epic/legendary)、`image_url`、`purchase_price / current_value numeric(18,2)`、`purchase_date / warranty_expires / subscription_expires`、`slot`(main_device/creative_tool/ai_tool/software/accessory/none)、`status`(owned/equipped/sold/retired)、`note`、`metadata jsonb` | 装备背包；品质由用户选择，不按价格自动判定 |
| `subscriptions` | `service_name`、`category`(gpt/claude/adobe/software/other)、`start_date`、`expiry_date`、`period`(monthly/yearly/one_time)、`amount numeric(18,2)`、`currency`、`auto_renew boolean`、`remind_at`、`note`、`status`(active/cancelled/expired) | 订阅记录与到期提醒；**只记录提醒，不执行真实支付** |

### 3.3 商店与兑换

| 表 | 关键字段 / 约束 | 说明 |
|---|---|---|
| `shop_items` | `name`、`image_url`、`description`、`category`、`gold_price integer check >=0`、`unlock_condition jsonb`(required_level / required_achievement)、`redeem_limit integer null`（null 不限）、`is_listed boolean`、`is_custom boolean`、`status`(active/retired) | 愿望商品：咖啡/书籍/相机/旅行/游戏/自由时间等，可用户自建 |
| `redemptions` | `shop_item_id`→shop_items on delete cascade、`gold_spent integer`、`status`(granted/revoked)、`idempotency_key`、`redeemed_at`；`unique(user_id, idempotency_key)` | 兑换记录；幂等键防重复兑换 |

## 4. 兑换 RPC：单事务流程

`redeem_shop_item(p_item uuid, p_idempotency_key text)`，`SECURITY INVOKER`，授予 `authenticated`。整个流程在单个数据库事务内，任一步失败整体回滚，**失败不产生任何扣款**：

1. 身份校验：`auth.uid()` 为空抛 `AUTH_REQUIRED`；幂等键为空抛 `MISSING_IDEMPOTENCY_KEY`；
2. **幂等**：同账号同键已兑换则直接返回 `already_redeemed`，不重复扣款；
3. **归属校验 + 行锁**：`shop_items ... for update`；非本人抛 `ITEM_NOT_FOUND`；
4. **上架校验**：未上架或非 active 抛 `ITEM_NOT_LISTED`；
5. **解锁条件**：`required_level` 对照 `profiles.persona_level`；`required_achievement` 对照 `achievements.code`；不满足抛 `CONDITION_NOT_MET`；条件为空视为满足；
6. **次数限制**：统计本人 granted 记录数；达 `redeem_limit` 抛 `LIMIT_REACHED`（null 不限）；
7. **余额校验 + 钱包行锁**：`game_wallets ... for update`；余额不足抛 `INSUFFICIENT_GOLD`；
8. 写 `redemptions` 兑换记录；
9. 复用 Phase 02 `apply_gold_transaction` 扣 GOLD（`spend / source_type='shop'`，负余额由记账函数双保险拒绝）；
10. 写 `game_events`（`ITEM_REDEEMED`，meta 记录金币与余额快照）；
11. 返回 `ok / already_redeemed / redemption_id / gold_spent / gold_balance`。

> 并发安全：商品行锁 + 钱包行锁 + 幂等唯一键 + 兑换记录唯一约束；前端不得在调用 RPC 前自行扣减余额。

## 5. RLS 与权限

- 8 张私人表经 `apply_owner_rls` 开启本人读/写/改/删策略；跨账号不可见、不可写。
- RPC 内一律以 `auth.uid()` 校验身份与归属，不信任客户端传入的 `user_id / gold_price / balance`；金币余额只能由内部 DEFINER 记账函数维护。
- `redeem_shop_item` 授予 `authenticated`；内部记账函数 `apply_gold_transaction` 不授予前端。

## 6. 真实库测试结果（`db-0010-redeem-flow.mjs`）

**结果：24 通过 / 0 失败**，结束 rollback，业务新表无测试残留。

| 分组 | 关键断言 |
|---|---|
| 首次兑换闭环 | 扣款 20、余额 80 落库；支出流水 1 条；兑换事件 1 条；兑换记录 1 条 |
| 幂等防重 | 同幂等键重复兑换返回 `already=true`；余额与流水不变 |
| 次数限制 | 不限次商品可第二次兑换；限次商品第二次被拒 `LIMIT_REACHED`，余额不变 |
| 余额不足 | `INSUFFICIENT_GOLD`，无兑换记录、不扣款 |
| 上架/条件/归属 | 未上架 `ITEM_NOT_LISTED`；等级不足 `CONDITION_NOT_MET`；他人商品 `ITEM_NOT_FOUND` |
| RLS 隔离 | A 读不到 B 的财务账户/物品/订阅；A 不能插入 B 名下账户（42501） |
| 金额口径 | `NUMERIC(18,2)` 存取 `1234.56` 不丢精度 |

## 7. web/ 本地单机层验收（真机浏览器）

预览视口 669×864（移动端），生产构建 `tsc -b && vite build` 通过，三板块 chunk 独立产出；控制台无 error。

| 验收项 | 真机结果 |
|---|---|
| 钱包新增账户 | 落库净资产 1,200.50 CNY；账户/资产/负债分组展示；金额两位小数 |
| 支出流水 | 分类「餐饮」、12 月净额 −200.00；搜索/类型/时间筛选就位；备注、对方、日期可记 |
| 账户删除 | 确认弹窗二次确认；删除后关联流水**保留并解绑**（`accountId=null`），对齐云端 `on delete set null` |
| 装备新增 | 名称/分类/槽位/状态/五档品质/购买价/估值/购买·保修·订阅日期/备注；品质手动选择 |
| 装备详情/删除 | 详情弹窗展示品质、状态、价格与日期；删除二次确认后背包回到空态 |
| 订阅记录 | 服务名/分类/周期/开始·到期日期/费用/币种/自动续费/下次提醒；文案明确不执行真实支付 |
| 商品新增 | 名称/图片/描述/分类/GOLD 价格/次数上限/解锁等级/解锁成就 code/上架开关 |
| 余额不足拦截 | 余额 0 时兑换按钮禁用并提示「金币不足」，不可提交 |
| 成功兑换 | 校验通过后扣款 10 GOLD（100→90）；写兑换记录、`spend/shop` 金币流水（balanceAfter 90）、`shop_redemption` 本地事件；兑换历史 +1 |
| 本地库落库核对 | `redemptions` 1 条 granted、`gold_transactions` 1 条 −10、`events` 1 条 shop_redemption，幂等键齐全 |
| 视图适配 | 三页面移动端单列布局；网格/列表视图切换；抽屉导航可达三模块 |

## 8. 双栈差异与边界（如实标注）

| 能力 | 云端（Supabase / Postgres） | web/ 本地单机（IndexedDB） |
|---|---|---|
| 鉴权与归属 | Supabase Auth + RLS，跨账号隔离 | 本地单用户，归属校验简化为「存在即本人」 |
| 兑换事务 | 单数据库事务、商品/钱包行锁、并发双花防护 | 顺序写入；真事务/行锁/并发安全由云端 RPC 保障；页面不在调用前改余额 |
| 金额类型 | `NUMERIC(18,2)` | JS number + `round2` 两位小数规整，展示层两位小数 |
| 图片存储 | 待接对象存储 | 本地 DataURL（500KB 限制），不进云端对象存储 |
| 汇率换算 | 未接入 | 多币种独立汇总，不做跨币种折算 |
| 转账双账户 | 云端 `source_account_id` 建模 | 本地流水单账户口径，转账作为记录类型，不自动改写账户余额 |

> 架构路线 A（纯静态单机）/ B（回云端 SaaS）/ C（单机 + 可替换存储层）尚未由产品拍板；本轮按既定双轨推进：云端表/RPC/RLS/事务在真实库验收，web/ 提供可离线闭环。

## 9. 未接入与待产品拍板

| 项 | 现状 | 待决 |
|---|---|---|
| 汇率服务 | 多币种独立展示，无折算 | 是否接入汇率源与折算口径 |
| 金币获取渠道 | 本地钱包可懒初始化；获取规则沿用 Phase 02 规则表 | 各行为产出 GOLD 的数值与渠道 |
| 物品规则 | 装备 CRUD + 槽位冲突校验就位 | 堆叠/消耗/丢弃/交易规则、背包容量上限 |
| 订阅提醒 | 记录与到期日/提醒时间就位 | 到期通知推送渠道（本地通知 / 邮件 / 站内） |
| 商品解锁 | 等级 + 成就 code 条件判定就位 | 成就 code 目录与商品条件编排 |
| 图片对象存储 | 本地 DataURL | 云端 Storage 上传与 CDN 接入 |

## 10. 回滚说明

0010 为纯增量，回滚不影响 0001–0009。建议顺序：

```sql
-- 1. 收回 RPC 授权并删除兑换函数
drop function if exists public.redeem_shop_item(uuid, text);

-- 2. 删除新增表（级联索引/约束/触发器）
drop table if exists public.redemptions, public.shop_items, public.subscriptions,
  public.inventory_items, public.finance_liabilities, public.finance_assets,
  public.finance_transactions, public.finance_accounts cascade;
```

web/ 本地层回滚：移除 `App.tsx` 三路由与懒加载、`navigation.ts` 三项、`modules/wallet|inventory|shop`、`lib/wallet|inventory|shop`，并将 `db.ts` 的 DB_VERSION 与 store 列表还原（注意：降版本后旧本地库需清 IndexedDB 重建）。

## 11. 验收对照（任务书第七节）

- 真实新增 / 编辑 / 删除：钱包账户、流水、资产、负债；装备；订阅；商品，均在本地库真实落库与删除。
- 真实图片上传：装备/商品表单支持图片选择，本地 DataURL 落库。
- 真实财务流水：收入/支出/转账记录、月度收支净额、按币种净资产汇总。
- 真实装备管理：分类/品质/槽位/状态/价格/估值/日期，槽位冲突保存时拦截。
- 真实金币兑换：归属/上架/条件/次数/余额校验 → 记录 → 扣款 → 流水 → 事件，失败不扣款。
- 兑换并发安全：云端行锁 + 幂等唯一键 + 事务回滚（本地层顺序写入，见第 8 节）。
- RLS 正确：八表本人策略，跨账号读写拒绝（24 项断言覆盖）。
- 不存在虚假统计：净资产/月度趋势/兑换计数均由真实记录聚合，空态显式提示无数据。
- 移动端适配：三页面单列响应式，669 视口验收通过。
- 生产构建通过：`npm run build`（`tsc -b && vite build`）exit 0。

完成后停止；未部署生产、未提交 git。
