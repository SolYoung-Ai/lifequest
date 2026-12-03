# LifeX Phase 00 — 数据模型与数据库规划

> 配套：`LIFEX_AUDIT.md` 第 7 节（现有表/RLS/RPC 事实）、`LIFEX_ARCHITECTURE.md`（路线 A/B/C）。
> 本文档为规划草案：本阶段不创建/修改任何数据库，不给线上库执行 DDL。

## 1. 设计原则

1. **两套持久化共用同一领域模型**：本地 IndexedDB 记录与云端 Postgres 表在字段语义上一一对应，便于后续切换存储实现。
2. **归属一致**：云端所有私人表 `user_id → profiles(id)` 外键 + RLS 本人策略；本地库单用户无需归属列。
3. **货币与物品走流水/实例，不直接改余额数字**：余额为派生值或经流水校验，与现有 `xp_transactions` 口径一致。
4. **新增表不破坏旧表**：新增列一律可空或带默认值；旧表字段语义保持不变。
5. **枚举入库用 CHECK 约束**（云端）/ 领域层白名单校验（本地），与现有 `status/type/tier` 风格一致。

## 2. 现有模型对照（已实现）

### 2.1 云端 Postgres（旧栈 19 表，摘要）

| 聚合 | 表 |
|---|---|
| 身份档案 | `profiles`, `personal_details`, `user_settings`, `personality_profiles` |
| 引导 | `onboarding_sessions`, `onboarding_answers` |
| 目标 | `goals`, `goal_relations` |
| 技能 | `skills`, `skill_relations`, `skill_records` |
| 成长 | `quests`, `achievements`, `xp_transactions` |
| 内容 | `life_events`, `guides`, `entity_relations`, `attachments`, `ai_records` |

### 2.2 本地 IndexedDB（生产栈 13 store）

`profiles, settings, goals, quests, skills, skill_records, achievements, events, relations, guides, xp_transactions, onboarding, ai_records`。

映射差异：`personal_details`/`personality_profiles` 并入 `profiles`；`goal_relations` 用内嵌数组；`attachments` 用内嵌附件数组。

## 3. 新增数据模型（游戏化闭环）

### 3.1 总览

| 新模型 | 解决的产品能力 | 本地 store | 云端表 | 关联现有表 |
|---|---|---|---|---|
| 头像 Avatar | 角色头像选择/生成/装备 | 并入 `profiles`（建议）或 `avatars` | `avatars` | `profiles` 当前装备头像 |
| 钱包余额 | 金币持有与展示 | `wallets`（单记录） | `wallets` | `profiles` 1:1 |
| 货币流水 | 金币来源/消耗记录 | `currency_transactions` | `currency_transactions` | `profiles`、可关联 quest/shop_item/achievement |
| 物品目录 | 可获得/可装备物品定义 | `item_defs`（内置+自定义） | `item_defs` | 与成就/商店关联 |
| 背包实例 | 用户持有物品与数量/装备态 | `inventory` | `inventory_entries` | `profiles`、`item_defs` |
| 商品目录 | 商店售卖条目 | `shop_items`（内置+自定义） | `shop_items` | `item_defs`（兑换为物品/外观） |
| 购买记录 | 兑换/消耗流水 | `purchases` | `purchases` | `profiles`、`shop_items`、`currency_transactions` |
| 游戏日志 | 独立动态/事件流（区别于经验流水） | `game_logs` | `game_logs` | `profiles`、可关联任意实体 |
| 日历派生 | 按日期看任务/事件/目标 | 不建物理表 | 不建物理表 | 由 `quests`/`life_events`/`goals` 日期列派生 |

### 3.2 Avatar 头像

**现状**：`profiles.avatar_url`（云端）存在但未使用；本地 `ProfileRecord` 无头像字段。

**建议字段**（并入 profile，避免多一次聚合）：

| 字段 | 类型（云端） | 本地类型 | 说明 |
|---|---|---|---|
| `avatar_kind` | text not null default 'none' | string | `none / preset / uploaded / generated` |
| `avatar_key` | text | string \| null | 预设头像标识或生成标识 |
| `avatar_url` | text | string \| null | 上传/生成图片地址或本地对象引用 |
| `avatar_options` | jsonb | object \| null | 配色/表情/发型等可定制项 |

云端可选独立表 `avatars`（多头像收藏 + 当前装备位），首版建议先并入 `profiles`。

### 3.3 钱包 `wallets`（1:1 档案）

| 字段 | 云端类型 | 本地类型 | 约束/说明 |
|---|---|---|---|
| `user_id` | uuid PK → profiles(id) | —（单用户） | 云端归属 |
| `coins` | integer not null default 0 | number | 当前金币余额（派生/经流水校正） |
| `total_earned` | integer not null default 0 | number | 累计获取（不含消耗回退） |
| `total_spent` | integer not null default 0 | number | 累计消耗 |
| `updated_at` | timestamptz | string | 自动维护 |

CHECK：`coins >= 0`、`total_earned >= 0`、`total_spent >= 0`。

### 3.4 货币流水 `currency_transactions`

| 字段 | 云端类型 | 本地类型 | 说明 |
|---|---|---|---|
| `id` | uuid PK | string | |
| `user_id` | uuid FK → profiles | — | |
| `ref_type` | text | string | `quest / achievement / shop / reward / admin / refund` |
| `ref_id` | uuid \| null | string \| null | 关联任务/商品/成就等 |
| `coin_delta` | integer | number | 正获取、负消耗 |
| `balance_after` | integer | number | 变更后余额快照 |
| `reason` | text | string \| null | 展示文案 |
| `detail` | jsonb | object \| null | 扩展上下文 |
| `occurred_at` | timestamptz | string | |
| `status` | text default 'active' | string | |

索引（云端）：`(user_id, occurred_at desc)`、`(ref_type, ref_id)`。

### 3.5 物品目录 `item_defs`

| 字段 | 云端类型 | 本地类型 | 说明 |
|---|---|---|---|
| `id` | uuid PK | string | |
| `code` | text unique | string | 内置物品唯一标识 |
| `name` | text not null | string | |
| `kind` | text | string | `avatar / badge / title / consumable / cosmetic` |
| `description` | text | string \| null | |
| `icon` | text | string \| null | 图标标识 |
| `rarity` | text default 'common' | string | `common / bronze / silver / gold / platinum` |
| `is_system` | boolean default true | boolean | 内置目录不可删 |
| `metadata` | jsonb | object \| null | 属性、配色、叠戴规则等 |

CHECK：`kind`、`rarity` 白名单。

### 3.6 背包实例 `inventory_entries`

| 字段 | 云端类型 | 本地类型 | 说明 |
|---|---|---|---|
| `id` | uuid PK | string | |
| `user_id` | uuid FK → profiles | — | |
| `item_def_id` | uuid FK → item_defs | string | |
| `quantity` | integer not null default 1 | number | 可堆叠数量 |
| `equipped` | boolean not null default false | boolean | 是否装备/展示中 |
| `source_type` | text | string \| null | `quest / achievement / shop / reward` |
| `source_id` | uuid \| null | string \| null | |
| `obtained_at` | timestamptz | string | |
| `status` | text default 'active' | string | |

约束：`quantity >= 0`；同一用户同一物品 `(user_id, item_def_id)` 唯一（可堆叠）；装备态按 `kind` 互斥（如同一时刻仅一个头像/称号），规则放领域层。

索引：`(user_id, status)`、`(item_def_id)`。

### 3.7 商品目录 `shop_items`

| 字段 | 云端类型 | 本地类型 | 说明 |
|---|---|---|---|
| `id` | uuid PK | string | |
| `code` | text unique | string | |
| `title` | text not null | string | |
| `description` | text \| null | string \| null | |
| `price_coins` | integer not null | number | 兑换价格，`>= 0` |
| `grants_item_def_id` | uuid FK → item_defs \| null | string \| null | 兑换所得物品 |
| `grants_kind` | text | string | `item / avatar / title / badge / direct_coins` |
| `icon` | text \| null | string \| null | |
| `visibility` | text default 'active' | string | `active / retired` |
| `sort_order` | integer default 0 | number | 展示排序 |
| `metadata` | jsonb | object \| null | 折扣、限时、限购等 |

### 3.8 购买记录 `purchases`

| 字段 | 云端类型 | 本地类型 | 说明 |
|---|---|---|---|
| `id` | uuid PK | string | |
| `user_id` | uuid FK → profiles | — | |
| `shop_item_id` | uuid FK → shop_items | string | |
| `price_coins` | integer not null | number | 成交时价格快照 |
| `granted_item_def_id` | uuid \| null | string \| null | 实际发放物品 |
| `purchased_at` | timestamptz | string | |
| `status` | text default 'active' | string | |

一次购买 = 一条 `purchases` + 一条负向 `currency_transactions` + 背包入账（云端需在单事务内完成，参考现有 `complete_quest` RPC 模式）。

### 3.9 游戏日志 `game_logs`

区别于 `xp_transactions`（仅经验）与 `life_events`（用户主动写的存档），`game_logs` 记录系统侧动态：升级、解锁成就、购买、获得物品、目标达成等。

| 字段 | 云端类型 | 本地类型 | 说明 |
|---|---|---|---|
| `id` | uuid PK | string | |
| `user_id` | uuid FK → profiles | — | |
| `event_type` | text | string | `level_up / achievement_unlocked / item_gained / purchase / goal_achieved / quest_done / system` |
| `title` | text not null | string | |
| `summary` | text \| null | string \| null | |
| `ref_type` / `ref_id` | text / uuid \| null | string / string \| null | 关联实体 |
| `meta` | jsonb | object \| null | 数值快照（等级、物品名等） |
| `occurred_at` | timestamptz | string | |
| `status` | text default 'active' | string | |

索引：`(user_id, occurred_at desc)`。

### 3.10 日历（派生，不建表）

按日期聚合现有 `quests.due_date/start_date/completed_at`、`life_events.occurred_at`、`goals.target_date/start_date`，在应用层按日/周/月组装，不新增物理存储。

## 4. 与旧表的关系与兼容

| 新模型 | 依赖/引用旧表 | 兼容处理 |
|---|---|---|
| Avatar | `profiles` | 新增可空列，旧档案默认 `none` |
| 钱包 | `profiles` 1:1 | 首次进入懒创建，余额 0 |
| 货币流水 | `quests / achievements / shop_items` | 仅存 `ref_type/ref_id` 软关联，不加强外键，避免旧实体删除导致流水丢失 |
| 物品目录 | 与 `achievements` 奖励外观可选关联 | 成就可解锁预设物品，`achievement` 记录 `source_type/source_id` 已有雏形 |
| 背包 | `item_defs`、`profiles` | 旧用户无背包记录，不回填 |
| 商店 | `item_defs` | 商品下架不删历史 `purchases` |
| 游戏日志 | 各业务实体 | 只追加，不改旧表 |

## 5. 云端 DDL 约定（草案，不在本阶段执行）

- 命名/风格沿用现有迁移：主键 uuid、`user_id` 外键 `on delete cascade`、`created_at/updated_at`、`status`、`set_updated_at` 触发器。
- RLS：新私人表经 `apply_owner_rls` 同款策略；目录类内置数据（`item_defs.is_system`、`shop_items`）对已认证用户只读。
- 事务 RPC（云端路线）：
  - `purchase_shop_item(p_item uuid)`：余额校验 → 行锁 → 扣金币 → 写购买 → 背包入账 → 写货币流水 + 日志，单事务，幂等防重复扣款。
  - 可复用 `complete_quest` 的归属校验 + `for update` + 防重模式。
- 索引补齐（含旧表欠账）：`user_id`、高频过滤列、时间列；`onboarding_answers` 已有唯一索引保持不变。

## 6. 本地库版本与迁移约定

- IndexedDB 当前 `DB_VERSION = 1`。新增 store/字段时升级版本号，在 `onupgradeneeded` 内做增量迁移（建新 store、给既有记录补默认字段），不直接清库。
- 备份 JSON 需带 `schemaVersion` 字段；导入时按版本逐级升级，避免旧备份无法解析。
- 领域枚举（物品稀有度、商品可见态、日志类型）先在 `lib/<域>/domain.ts` 定义白名单，存储层只存值。

## 7. 待产品确认的数据口径

1. 金币获取渠道：仅任务/成就奖励，还是含每日签到、事件奖励？（影响 `currency_transactions.ref_type` 枚举）
2. 物品是否可丢弃/消耗/交易；背包是否有容量上限。
3. 商店货币是否仅金币，还是引入第二种货币（钻石/代币）。
4. Avatar 来源：预设图库、本地上传、还是 AI 生成（生成结果存本地对象还是 URL）。
5. 成就外观奖励是否直接进背包，还是仅展示称号/徽章。
