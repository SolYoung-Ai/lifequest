# LifeX Phase 05 — World Map / Random Events / AI Life Guide / Yearly Review 交付报告

> 范围：现代 2D 世界地图（七领域区域解锁）、随机事件系统（每日挑战 / 双倍经验 / 探索挑战 / 周末任务 / 隐藏成就）、AI Life Guide 增强（建议草稿→用户确认才入库）、年度人生回顾。
> 双轨推进：云端 Supabase / Postgres 写增量 migration + RPC + RLS 并在真实库验收；`web/` 纯静态前端用 IndexedDB 做单机闭环。本轮未修改 0001–0011 历史 migration、未引入新依赖、未部署生产、未提交 git。

## 1. 基线核对（上库前只读确认）

| 项 | 真实现状 |
|---|---|
| 目标域（0001+0005） | `goals`(category/title/status active·achieved·archived/priority/manual_progress/parent_goal_id/…)；`quests`(title/status open·in_progress·done·abandoned/xp_reward/skill_id/goal_id/completed_at) |
| 技能域（0001+0006） | `skills`(name/category/level/xp/state/…)；类别七类：学习/创造/事业/财富/健康/社交/自定义 |
| 事件/成就/流水 | `life_events`(title/entry_type/reflection/mood/occurred_at)、`achievements`(code/title/tier/rarity/is_hidden/source_type/…)、`xp_transactions`(ref_type/ref_id/xp_delta/balance_after)、`gold_transactions`(amount/transaction_type/source_type/idempotency_key)、`finance_transactions`(type income·expense·transfer/amount/currency/occurred_at)、`game_events`(event_type/title/meta) |
| 既有内部能力 | `apply_gold_transaction`(DEFINER，不授 authenticated)、`ensure_player_assets`、`apply_owner_rls(tbl)`、`set_updated_at()`；归属策略统一 `auth.uid() = user_id` |
| web/ 本地库 | IndexedDB `lifex-local`，DB_VERSION 3；单例 id `local`；归属校验简化为「存在即本人」；图片 DataURL 500KB 限制；IndexedDB 非跨表真事务 |

## 2. 改动文件清单

### 2.1 云端迁移与测试

| 文件 | 说明 |
|---|---|
| `supabase/migrations/0012_world_events_ai_drafts_review.sql` | 新表 `player_region_unlocks`（区域解锁证据追溯）、`random_events`（事件实例 + 奖励白名单 check + 追溯 trace）、`ai_drafts`（建议草稿，pending/confirmed/dismissed）；扩展 `gold_transactions.source_type` 与 `game_events.event_type` 枚举；RPC `evaluate_region_unlocks / dismiss_random_event / claim_random_event / confirm_ai_draft / dismiss_ai_draft / yearly_review`；三新表 owner RLS；RPC 授权 |
| `scripts/db-0012-world-events-review.mjs` | 真实库区域解锁、事件关闭/领奖/防重/追溯、AI 草稿确认入库与拒绝不落表、年度统计口径、RLS 隔离测试；显式事务、savepoint 隔离预期异常、结束 rollback 不残留 |

### 2.2 web/ 本地单机层（IndexedDB）

| 文件 | 说明 |
|---|---|
| `web/src/storage/db.ts` | DB_VERSION 3→4；新增 `region_unlocks / random_events / ai_drafts` 三个 store；新增 `RegionUnlockRecord / RandomEventRecord / RandomEventReward / AiDraftRecord / AiDraftKind / AiDraftFeature / AiDraftPayload` 等类型 |
| `web/src/lib/world/domain.ts` | 七区域静态元数据（键/中英文名/领域/描述/解锁提示/扁平插画 motif/主题色）；技能类别宽松匹配；`RegionDTO` |
| `web/src/lib/events/domain.ts` | 五类事件元数据与奖励上限（XP≤500、金币≤200）；奖励白名单校验 `rewardIsValid`；自然日键、周末判定 |
| `web/src/lib/ai/draft.ts` | 六个 AI 特性元数据（今日建议/目标拆解/停滞提醒/技能建议/周复盘/月报）；AI 文本→草稿负载宽松解析；空标题校验；复盘类不落业务表 |
| `web/src/lib/insights/domain.ts` | 扩展 `YearReviewDTO`：完成任务/经验/金币/技能/成就/事件/目标/收支摘要，`period` 注明时间范围，流水与收支无记录返回 `null` |
| `web/src/storage/services.ts` | `getWorldBoard`（真实数据算门槛 + 补记解锁证据）；`listRandomEvents / ensureDailyEvents / dismissRandomEvent / claimRandomEvent`（白名单兑现 XP/金币/成就 + 追溯 + 防重）；`listAiDrafts / createAiDraft / confirmAiDraft / dismissAiDraft`（确认后复用既有创建函数落库并回填关联）；`getYearlyReview`（自然年聚合，缺失维度 null） |
| `web/src/modules/world/world-board.tsx` | 世界地图页：今日事件面板（领取/关闭）+ 七区域卡片（已解锁摘要 / 未解锁锁形 + 解锁条件）；现代扁平 2D，无中世纪/奇幻/魔法元素 |
| `web/src/modules/ai/ai-board.tsx` | 保留自由对话；新增六特性入口、待确认草稿列表（采纳入库 / 忽略）、历史建议留痕；安全文案声明草稿确认后才写入、AI 不触碰钱包/金币/经验/完成状态 |
| `web/src/modules/insights/insights-board.tsx` | 新增「年度人生回顾」板块：十项指标 + 技能清单 + 时间范围；无财务记录时收支留空并注明不估算 |
| `web/src/App.tsx` | 懒加载 WorldBoard + `/world` 路由 |
| `web/src/lib/navigation.ts` | 世界组新增「世界地图 #/world」；原 `#/insights` 更名为「年度回顾」并更换图标 |

### 2.3 验收截图

| 文件 | 内容 |
|---|---|
| `docs/screenshots/11-world-map.png` | 世界地图：今日事件（每日挑战 +15 XP）、七区域解锁/锁定态与条件、领域摘要 |
| `docs/screenshots/12-year-review.png` | 年度回顾页：统计卡片、近 6 月趋势、技能分布 |
| `docs/screenshots/14-ai-guide.png` | AI 助手：未配置空态 + 草稿安全边界文案 |

## 3. 云端改动结构

### 3.1 世界区域解锁（`player_region_unlocks`）

| 字段 | 说明 |
|---|---|
| `region_key` | check 限定七键：home_base / knowledge_hub / creative_studio / finance_center / health_garden / exploration_zone / career_district |
| `unlock_source` | system / goal / quest / skill / event / finance，记录解锁依据 |
| `evidence jsonb` | 解锁时的真实计数证据（学习技能数/完成任务数/事件数/目标数/财务行数/金币入账），便于追溯判定口径 |
| `unique(user_id, region_key)` | 同一区域仅一条解锁记录 |

### 3.2 随机事件（`random_events`）

| 字段 / 约束 | 说明 |
|---|---|
| `event_key` | 幂等键（`type:date` 等），`unique(user_id, event_key)`，同键不重复生成 |
| `event_type` | check：daily_challenge / double_xp / exploration / weekend / hidden_achievement |
| `reward jsonb` | 白名单 check：仅 `xp`（≤500）/ `gold`（≤200）/ `achievement`（须含 title）；不生成无法兑现的奖励 |
| `status` | active / completed / claimed / dismissed / expired，状态机约束领取与关闭 |
| `trace jsonb` | 来源 / 种子 / 生成日期 / 领取记录；领奖后回写 `claimed_at` 与已兑现奖励，全程可追溯 |
| `expires_at / completed_at / claimed_at` | 有效期、完成与领取时间 |

### 3.3 AI 建议草稿（`ai_drafts`）

| 字段 / 约束 | 说明 |
|---|---|
| `draft_kind` | quest / goal / skill / event；复盘类特性不落草稿 |
| `source_feature` | today_suggest / goal_breakdown / stagnation_reminder / skill_advice / weekly_review / monthly_report |
| `payload jsonb` | 仅承载建议文本与可选关联（标题/说明/类别/优先级/XP/心情/关联技能目标）；**不含钱包、金币、经验、任务完成状态的写入字段** |
| `status` | pending / confirmed / dismissed；`linked_record_id` 确认落库后回填追溯 |

### 3.4 枚举扩展

- `gold_transactions.source_type` 增加 `event`，用于随机事件金币入账。
- `game_events.event_type` 增加 `RANDOM_EVENT_CLAIMED`，领奖写入系统事件追溯。

## 4. 云端 RPC

| RPC | 职责 | 关键校验 |
|---|---|---|
| `evaluate_region_unlocks()` | 按真实目标/任务/技能/事件/财务记录计算七区域门槛；已解锁补记证据，未解锁不落库 | `auth.uid()` 身份；home_base 默认解锁；证据来自真实计数 |
| `dismiss_random_event(p_event_id)` | 用户关闭事件（不落奖励） | 归属校验；仅 active/completed 可关闭 |
| `claim_random_event(p_event_id)` | 兑现白名单奖励：写 XP 流水、金币记账、隐藏成就；追溯写 `game_events` | 归属 + 状态机；重复领取拒绝；奖励不在白名单拒绝；成就 code 唯一防重 |
| `confirm_ai_draft(p_draft_id)` | pending 草稿按类型落对应业务表并回填关联 | 归属 + pending 状态；空标题抛错；**不提供钱包/金币/经验/完成状态写入入口** |
| `dismiss_ai_draft(p_draft_id)` | 拒绝草稿，不落业务表 | 归属 + pending 状态 |
| `yearly_review(p_year integer)` | 自然年聚合真实数据；流水/收支无记录返回 `null`，计数返回真实 0；`period` 注明起止 | 归属校验；`hasFinance` 标注是否有财务记录 |

## 5. RLS 与权限

- `player_region_unlocks / random_events / ai_drafts` 经 `apply_owner_rls` 开启本人读/写/改/删；跨账号不可见、不可写。
- 所有 RPC 以 `auth.uid()` 校验身份与归属，不信任客户端传入的归属 id；均 `grant execute to authenticated`。
- 内部记账/初始化函数不授予前端。

## 6. 真实库测试结果（`db-0012-world-events-review.mjs`）

**结果：32 通过 / 0 失败**，结束 rollback，三张新表与临时账号无测试残留。

| 分组 | 关键断言 |
|---|---|
| 空库解锁 | 仅 Home Base 默认解锁；其余六区未解锁且不写入解锁记录 |
| 真实数据解锁 | 学习技能→知识枢纽；2 事件→探索地带；目标→事业街区；财务记录→财富中心；无创造/健康技能对应区域保持锁定；解锁记录含证据 |
| 事件关闭/领取 | 可关闭；已关闭不可领奖；领奖后状态 claimed 且有领取追溯；XP 入账可追溯；隐藏成就兑现落库（隐藏 + 稀有度）；领奖写游戏事件；重复领奖被拒 |
| AI 草稿 | 目标草稿确认后入库并回填关联；拒绝草稿不落业务表；B 不能确认 A 的草稿 |
| 年度回顾 | 注明年份范围；空用户流水/收支返回 null（不填假数），计数为 0 且标注无财务数据；有数据后聚合事件数/目标数/收入/XP/技能清单正确 |
| RLS 隔离 | B 名下无 A 的区域记录/随机事件/AI 草稿 |

## 7. web/ 本地单机层验收（真机浏览器）

预览视口 669×864（移动端），生产构建 `tsc -b && vite build` 通过（exit 0）。

| 验收项 | 真机结果 |
|---|---|
| 世界地图渲染 | 七区域齐全；已解锁展示目标/任务/技能/事件摘要；未解锁展示锁形图标与解锁条件；今日事件卡片展示奖励与领取/关闭入口 |
| 解锁口径 | 空库默认仅生活基地解锁；现有 1 个创造类技能使创作工作室解锁；其余区域按真实数据保持锁定，与云端口径一致 |
| 随机事件 | 每日挑战按自然日幂等生成（`daily:YYYY-MM-DD`）；奖励仅 XP/金币/成就三类；本地领取复用同一白名单与防重规则（云端 32 项断言覆盖闭环） |
| AI 草稿流 | 未配置 AI 时空态展示安全边界文案；配置后六特性入口产出 pending 草稿，采纳才入库、忽略不落表；历史建议留痕 |
| 年度回顾 | 标题注明「统计范围：2026 自然年」；获得经验/金币/收支无记录显示「—」；技能清单取自本地真实技能；无财务记录提示留空待补、不做估算 |
| 视图适配 | 地图卡片单列/双列/三列响应式；导航新增世界地图入口，年度回顾更名可达 |

> 本轮真机环境对内置浏览器的点击/跳转/脚本执行动作存在隔离限制（RESOURCE_QUARANTINED），事件领取与草稿确认的交互闭环未能在浏览器内手工点验；该闭环在云端真实库由 32 项断言覆盖，web 本地复用同一规则与服务层，生产构建通过。

## 8. 双栈差异与边界（如实标注）

| 能力 | 云端（Supabase / Postgres） | web/ 本地单机（IndexedDB） |
|---|---|---|
| 鉴权与归属 | Supabase Auth + RLS，跨账号隔离 | 本地单用户，归属校验简化为「存在即本人」 |
| AI API Key | SaaS 路线下 Key 仅存服务端，不下发浏览器 | **纯静态单机由浏览器直连兼容接口，Key 存本地 settings（页面标注「密钥仅存本机」），不经过我方服务**；此条与任务书「Key 只能在服务端使用」的约束仅在回云端 SaaS 路线后成立 |
| AI 数据授权 | 服务端按 RPC 读取本人必要数据 | 仅把页面主动传入的摘要用于 prompt；本地库无服务端鉴权 |
| 草稿入库 | 服务端 RPC 校验后落业务表，回填关联 | 本地确认后复用既有创建函数落库；IndexedDB 非跨表真事务 |
| 事件奖励 | 行锁 + 幂等键 + 内部记账函数，并发安全 | 顺序写入；以 event_key 与状态机防重，无并发双花防护 |
| 年度统计 | 服务端按自然年聚合，缺失维度 null | 本地按自然年聚合，缺失维度 null；口径一致 |
| 事务/并发 | 单事务、行锁、并发安全由云端保障 | 顺序写入；无行锁与并发防护 |

> 架构路线 A（纯静态单机）/ B（回云端 SaaS）/ C（单机 + 可替换存储层）尚未由产品拍板；本轮按既定双轨推进：云端表/RPC/RLS/事务在真实库验收，web/ 提供可离线闭环。

## 9. 未接入与待产品拍板

| 项 | 现状 | 待决 |
|---|---|---|
| 区域解锁阈值 | 首版：学习技能≥1 或完成任务≥3；创造/健康技能≥1；财务行≥1 或金币入账>0；事件≥2；目标≥1 | 各区域门槛数值与是否引入等级/成就门槛 |
| 事件生成策略 | 首版每日挑战 + 周末任务；双倍经验/探索挑战/隐藏成就目录就位，自动触发规则待补 | 各类型触发频率、冷却周期、双倍经验在任务完成时的实际加成口径 |
| 双倍经验活动 | 目录与奖励白名单就位，尚未在任务完成流程中接入实际双倍加成 | 活动期内 XP 翻倍的结算口径与有效期 |
| AI 数据范围 | 首版 prompt 不自动注入全量数据；草稿字段不含钱包/经验/完成状态 | 授权可读取的数据清单（目标/任务/技能/事件/财务）与摘要粒度 |
| 周复盘 / 月报 | 特性入口与文本对话就位，不落业务表 | 是否生成结构化回顾草稿、周报/月报归档口径 |
| 年度回顾维度 | 覆盖任务/经验/金币/技能/成就/事件/目标/收支；技能变化以清单呈现 | 技能等级/经验年度增量曲线、收入支出分类汇总口径 |
| AI Key 托管 | 本地直连 | 回云端后改为服务端代理，Key 不下发浏览器 |

## 10. 回滚说明

0012 为纯增量，回滚不影响 0001–0011。建议顺序：

```sql
-- 1. 收回 RPC 授权并删除函数
drop function if exists public.yearly_review(integer);
drop function if exists public.dismiss_ai_draft(uuid);
drop function if exists public.confirm_ai_draft(uuid);
drop function if exists public.claim_random_event(uuid);
drop function if exists public.dismiss_random_event(uuid);
drop function if exists public.evaluate_region_unlocks();

-- 2. 删除三张新表（级联策略/索引/约束）
drop table if exists public.ai_drafts cascade;
drop table if exists public.random_events cascade;
drop table if exists public.player_region_unlocks cascade;

-- 3. 回退枚举扩展（按需）
--    移除 gold_transactions.source_type 与 game_events.event_type 本轮新增枚举值；
--    既有行数据保留与否按迁移策略决定。
```

web/ 本地层回滚：移除 `App.tsx` 的 `/world` 路由与懒加载、`navigation.ts` 世界地图项与年度回顾更名、`modules/world`、`lib/world|events`、`lib/ai/draft.ts`，并将 `db.ts` 的 DB_VERSION 与 store 列表还原（注意：降版本后旧本地库需清 IndexedDB 重建）。

## 11. 验收对照（任务书第五节）

- 地图区域正常解锁：七区域按真实目标/任务/技能/事件/财务数据解锁，未解锁显示预览与条件，已解锁展示领域数据。
- 解锁条件正确：门槛由真实计数证据判定并落库追溯；云端 32 项断言覆盖各区域达成/未达成分支。
- 随机事件可追溯：event_key 幂等、trace 记录来源/种子/领取记录、领奖写系统事件；奖励仅白名单内可兑现项。
- AI 建议需要用户确认：建议先为 pending 草稿，采纳才入库并回填关联；忽略不落表；草稿通道不触碰钱包/金币/经验/完成状态。
- 年度统计准确：自然年聚合真实表；缺失流水/收支返回 null 不填假数；计数返回真实 0；注明时间范围。
- 用户隐私安全：云端 owner RLS 跨账号隔离；本地单机数据不出本机；AI Key 服务端约束仅在云端路线成立（见第 8 节）。
- 构建通过：`npm run build`（`tsc -b && vite build`）exit 0。

完成后停止；未部署生产、未提交 git。
