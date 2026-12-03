# LifeX Phase 02 — Database Expansion & Game Economy Core 交付报告

> 范围：PostgreSQL / Supabase 数据层扩展。所有结论以线上真实库与 0001–0008 历史 migration 逐行核对为准，未按设计文档猜测结构。
> 本轮未改动历史 migration 文件、未删除旧表/旧业务逻辑、未重写认证、未引入新依赖、未部署生产、未提交 git。

## 1. 基线核对（上库前只读确认）

| 项 | 真实现状 |
|---|---|
| 线上库表 | 19 张（`public`），与 Phase 00 审计一致 |
| 既有 RPC | `handle_new_user`、`apply_owner_rls`、`set_updated_at`、`unlock_eligibility_achievements`、`complete_quest` |
| 既有经验流水 | `xp_transactions`，等级公式 `greatest(1, floor(xp/100)+1)`，本轮保留不改 |
| 存量数据 | 1 个自测 `profiles`、2 条 `goals`、3 条 `skills`、引导答案若干；其余业务表为空 |
| 缺失能力 | 无金币/钱包/背包/装备/属性/头像配置/游戏事件表（与审计 D 级清单一致） |

现有 `profiles` 即玩家主档案（对应任务书 `player_profiles`），本轮**不重复建档案表**，在其上扩展关联资产。

## 2. 改动文件清单

### 2.1 新增迁移

| 文件 | 说明 |
|---|---|
| `supabase/migrations/0009_game_economy.sql` | 玩家/头像/属性/装备、钱包/金币流水/奖励规则/等级奖励/事件/完成实例；初始化触发器；`complete_quest` 扩展；RLS 与授权；规则种子 |

### 2.2 新增真实库测试脚本（事务回滚 / 测完级联清理）

| 文件 | 覆盖项 |
|---|---|
| `scripts/db-0009-rls-isolation.mjs` | A/B 双账号 RLS 隔离：读/写/改/删越权拒绝，正向可读本人数据 |
| `scripts/db-0009-quest-reward.mjs` | 任务奖励闭环：EXP → GOLD → 等级 → 事件；重复领奖防重；周期 occurrence 防重与跨周期再领；升级判定 |
| `scripts/db-0009-wallet-concurrency.mjs` | 负余额约束、流水幂等、重复提交只生效一次、跨账号归属拒绝与无残留 |

## 3. 新增表结构（10 张）

### 3.1 玩家角色

| 表 | 关键字段 / 约束 | 说明 |
|---|---|---|
| `avatar_configs` | `user_id` PK→profiles；`avatar_kind`(none/preset/uploaded/generated)、`avatar_key`、`avatar_url`、`avatar_options jsonb` | 头像配置 1:1 |
| `player_stats` | `user_id` PK；`attr_int/attr_str/attr_vit/attr_cha/attr_wis/attr_cre`，各 0–100 默认 5 | 六维属性当前值（列名避开 SQL 类型关键字） |
| `player_stat_logs` | `user_id`、`attribute`(int/str/vit/cha/wis/cre)、`delta`、`balance_after`、`source_type`(quest/goal/skill/achievement/admin/manual)、`source_id`、`note` | 属性变更可追溯流水 |
| `player_equipment` | `user_id`、`slot`(avatar/title/badge/consumable)、`item_def_id`、`item_code`、`item_name`；`unique(user_id,slot)` | 当前装备槽位 |

### 3.2 钱包与经济

| 表 | 关键字段 / 约束 | 说明 |
|---|---|---|
| `game_wallets` | `user_id` PK；`balance`、`total_earned`、`total_spent`，均 `>=0` | 1:1 钱包，GOLD 整数，表级 CHECK 禁止负余额 |
| `gold_transactions` | `user_id`、`amount`(正获取/负消耗)、`transaction_type`(earn/spend/refund/adjust)、`source_type`(quest/goal/achievement/level_reward/shop/refund/admin)、`source_id`、`description`、`balance_after`、`idempotency_key`；`unique(user_id,idempotency_key)` | 金币流水，幂等防重，余额快照落库 |
| `reward_rules` | `code` unique、`trigger_type`(quest_completed/achievement_unlocked/level_up/manual)、`source_kind`、`source_key`、`xp_reward`、`gold_reward`、`is_active` | 奖励规则目录，已认证只读 |
| `level_rewards` | `user_id`、`level`、`gold_reward`、`xp_reward`、`status`(pending/granted/claimed)；`unique(user_id,level)` | 等级奖励记录（发放 RPC 后置） |

### 3.3 事件与完成实例

| 表 | 关键字段 / 约束 | 说明 |
|---|---|---|
| `game_events` | `user_id`、`event_type`(TASK_COMPLETED/XP_GAINED/GOLD_GAINED/LEVEL_UP/ACHIEVEMENT_UNLOCKED/ITEM_REDEEMED/ITEM_EQUIPPED/GOAL_COMPLETED/PLAYER_LEVEL_CHANGED)、`title`、`summary`、`ref_type/ref_id`、`meta jsonb` | 系统活动日志，只追加，不取代 XP/GOLD 业务流水 |
| `quest_completions` | `user_id`、`quest_id`、`occurrence_id`、`evidence`、`completed_at`；`unique(quest_id,occurrence_id) where occurrence_id is not null` | 任务完成实例；周期任务按 occurrence 区分 |

## 4. 数据库函数与 RPC

| 对象 | 安全属性 | 职责 |
|---|---|---|
| `ensure_player_assets(p_user uuid)` | SECURITY DEFINER | 幂等懒创建钱包/头像/属性档；注册触发器与存量回填共用 |
| `apply_gold_transaction(...)` | SECURITY DEFINER，**不授予 authenticated** | 内部记账：归属校验 → 幂等查重 → 行锁钱包 → 余额/累计更新 → 写流水；负余额抛 `INSUFFICIENT_GOLD`。前端无法直接改余额 |
| `handle_new_user()` | SECURITY DEFINER（覆盖既有） | 注册建档后调用 `ensure_player_assets` 初始化游戏资产 |
| `unlock_eligibility_achievements(p_user)` | SECURITY INVOKER（覆盖修复） | 修复旧版 `text[] || 'code'` 被解析为数组拼数组导致的 22P02；改用 `array_append`，规则与 0007 一致 |
| `complete_quest(p_quest_id, p_evidence, p_occurrence_id)` | SECURITY INVOKER | 单事务完成奖励链路（见下）；保留旧返回字段，新增 `gold/gold_balance/leveled_up` |

### 4.1 `complete_quest` 单事务流程

1. 身份校验：`auth.uid()` 为空抛 `AUTH_REQUIRED`；
2. 归属校验 + `for update` 行锁；非本人抛 `QUEST_NOT_FOUND`；
3. 周期任务按 `occurrence_id` 查重；一次性任务按 `status='done'` 防重；命中返回 `already_done` 且不发奖；
4. 已放弃抛 `QUEST_ABANDONED`；
5. 按 `reward_rules` 匹配难度金币（无规则为 0）；
6. 更新任务状态（重复任务回到可再领 `open`，一次性任务置 `done`），写 `quest_completions`；
7. 写 `xp_transactions`，更新档案经验/等级（公式不变）；
8. 绑定技能时累加技能 XP 并写 `skill_records`；
9. 经内部记账函数写金币流水、更新钱包（幂等键绑定任务 + 周期实例）；
10. 调成就资格判定（幂等）；
11. 写 `game_events`：任务完成 / 经验 / 金币 / 升级 / 成就解锁；
12. 任一步失败整个事务回滚。

返回字段兼容旧客户端：`ok / already_done / xp / balance / level / new_unlocked`，新增 `gold / gold_balance / leveled_up`。

## 5. RLS 与权限

- 9 张私人表经既有 `apply_owner_rls` 开启本人读/写/改/删策略；目录表 `reward_rules` 仅已认证可读，不开放写策略。
- RPC 内一律以 `auth.uid()` 校验身份与归属，**不信任客户端传入的 `user_id / balance / reward_amount`**；余额只能由内部 DEFINER 函数维护。
- `apply_gold_transaction` 不授予 `authenticated`；`complete_quest / ensure_player_assets` 授予 `authenticated`。
- Service Role Key 仅留服务端，未进入前端与仓库。

## 6. 真实数据库测试结果

| 脚本 | 结果 | 关键断言 |
|---|---|---|
| RLS 隔离 | **9/9 通过** | B 读不到/写不进/改不了/删不掉 A 的钱包、流水、事件、装备；正向可读本人钱包 |
| 奖励闭环 | **21/21 通过** | EXP 20、GOLD 10 入账；技能 XP 累加；二次完成 `already_done` 不重复发奖；同周期重复防重、跨周期 O2 可再领；+100 升到 Lv.2 并写 `LEVEL_UP` |
| 约束与重复提交 | **11/11 通过** | 负余额钱包/流水/超额扣减均被拒；幂等键只记一条；重复提交金币/经验只生效一次；跨账号 `QUEST_NOT_FOUND` 且无残留 |

测试后核对：业务新表全 0，`reward_rules` 3 条种子；存量档案资产档已兜底补齐；旧表行数与基线一致，无测试残留。

## 7. 回滚说明

0009 为纯增量，回滚不影响 0001–0008。建议顺序：

```sql
-- 1. 收回 RPC 授权并删除新增函数
drop function if exists public.complete_quest(uuid, text, uuid);
drop function if exists public.ensure_player_assets(uuid);
drop function if exists public.apply_gold_transaction(uuid, integer, text, text, uuid, text, text);

-- 2. 删除新增表（级联其索引/约束/触发器）
drop table if exists public.quest_completions, public.game_events, public.level_rewards,
  public.reward_rules, public.gold_transactions, public.game_wallets,
  public.player_equipment, public.player_stat_logs, public.player_stats, public.avatar_configs cascade;

-- 3. 恢复建档触发器为 0003 版本（不含 ensure_player_assets 调用）
--    如需彻底回到历史函数，按 0003 内容重建 handle_new_user；
--    unlock_eligibility_achievements 如需回退，按 0007 内容重建。
```

> 注意：0009 覆盖修复了 `unlock_eligibility_achievements` 的数组拼接 bug；回滚到 0007 旧实现会重新引入该缺陷，建议保留 0009 修复版。

## 8. 数据兼容说明

- 新表/新列均可空或带默认值；未回填存量业务数据；存量账号由迁移内 `ensure_player_assets` 幂等补齐空资产档（余额 0、属性默认 5）。
- 旧 `profiles / quests / skills / achievements / xp_transactions` 字段语义不变；既有一次性任务完成行为保持 `done`；重复任务（`type='daily'`）完成后回到 `open`，周期防重由 `quest_completions` 承担。
- 等级口径唯一：`max(1, floor(total_xp/100)+1)`，未在模块内复制第二套公式；技能本轮只累加 XP，不引入第二套技能等级公式。
- 金币流水与成就/任务仅软关联（`source_type/source_id`），旧实体删除不丢流水。

## 9. 未接入与待产品拍板

| 项 | 现状 | 待决 |
|---|---|---|
| 金币数值 | 规则种子 `gold_reward=0`，机制就位 | 各难度/成就/等级的金币与经验数值口径 |
| 等级奖励发放 | `level_rewards` 表就位，发放/领取 RPC 后置 | 升级自动发奖还是手动领取 |
| 背包/物品/商店 | 本轮未建 `item_defs/inventory/shop_items`（Phase 03 候选） | 物品可堆叠/消耗/丢弃规则、是否第二种货币 |
| Avatar 来源 | 配置表就位，图片来源未定 | 预设图库 / 本地上传 / AI 生成 |
| 双连接并发压测 | pooler 下行锁并行阻塞不稳定，本轮以串行重复提交验收 | 并发安全由 `for update` 行锁 + 幂等唯一键 + 完成实例唯一索引保障；如需并行压测建议直连实例库 |
| 生产静态栈 | `web/` 为 IndexedDB 单机，本轮未改前端 | 云端 RPC 接回前端属后续阶段 |

## 10. 验收对照（任务书第九节）

- 真实库链路：创建玩家 → 创建任务 → 完成任务 → 获得 EXP → 获得 GOLD → 更新等级 → 写入游戏日志，已在 `db-0009-quest-reward.mjs` 真实跑通，无前端 Mock。
- 现有功能路由/旧表未破坏；无新增 TypeScript 编译对象（本轮为 SQL + Node 脚本）。
- 停止于此，等待下一阶段指令；未部署生产、未提交 git。
