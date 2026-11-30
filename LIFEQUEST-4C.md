# LIFEQUEST 阶段 4C · QUESTS 任务 / ACHIEVEMENTS 成就 / XP 经验体系

> 五类任务、单事务完成流程、统一经验流水、预设与自定义成就；任务、成就、经验全部读写 Supabase，刷新后与库一致。

## 1. 文件地图

| 层 | 文件 | 职责 |
| --- | --- | --- |
| 任务领域模型 | `src/lib/quests/domain.ts` | 任务类型 / 状态 / 难度枚举、文案、表单与 DTO 类型、经验流水 DTO |
| 成就领域模型 | `src/lib/achievements/domain.ts` | 稀有度枚举、预设成就目录、表单与 DTO 类型 |
| 任务服务端装配 | `src/server/quests/board.ts` | 读取任务与关联目标 / 技能标题，服务端组装看板 DTO |
| 任务服务端动作 | `src/server/quests/actions.ts` | 创建 / 编辑 / 删除 / 放弃任务；完成任务调用数据库 RPC；成就资格重算 |
| 成就服务端装配 | `src/server/achievements/board.ts` | 读取已解锁成就、关联事件与最近经验流水 |
| 成就服务端动作 | `src/server/achievements/actions.ts` | 创建自定义成就、删除自定义成就（预设不可删） |
| 任务前端 | `src/components/features/quests/quest-board.tsx` | 状态筛选、类型分组、完成 / 放弃 / 编辑 / 删除、完成凭证录入 |
| 任务表单 | `src/components/features/quests/quest-form-dialog.tsx` | 新建 / 编辑任务表单 |
| 成就前端 | `src/components/features/achievements/achievement-wall.tsx` | 预设锁定 / 解锁卡片、自定义成就卡、经验流水列表、删除确认 |
| 成就表单 | `src/components/features/achievements/achievement-form-dialog.tsx` | 自定义成就创建表单与事件关联 |
| 数据层 | `supabase/migrations/0007_quests_achievements_xp.sql` | 任务 / 成就补列、取值约束、`complete_quest` 与 `unlock_eligibility_achievements` 函数及授权 |

## 2. 任务属性

| 属性 | 落库字段 |
| --- | --- |
| 任务名称 | `quests.title` |
| 任务描述 | `quests.description` |
| 任务类型 | `quests.type`：`main` 主线 / `side` 支线 / `daily` 日常 / `challenge` 限时挑战 / `boss` 人生 Boss |
| 开始日期 | `quests.start_date` |
| 截止日期 | `quests.due_date` |
| 状态 | `quests.status`：`open` / `in_progress` / `done` / `abandoned` |
| 优先级 | `quests.priority`（1 最高 – 5 最低） |
| 奖励经验 | `quests.xp_reward` |
| 关联目标 | `quests.goal_id` → `goals` |
| 关联技能 | `quests.skill_id` → `skills` |
| 完成凭证 | `quests.evidence` |

## 3. 完成任务的可靠流程

完成动作由数据库函数 `public.complete_quest(p_quest_id, p_evidence)` 在单事务内执行，服务端 Action 仅做登录校验后调用 RPC：

1. **归属校验**：按 `id = p_quest_id and user_id = auth.uid()` 定位任务，查不到抛 `QUEST_NOT_FOUND`。
2. **状态校验**：已放弃任务抛 `QUEST_ABANDONED`；已完成任务直接返回 `already_done = true`，不加经验。
3. **防重复提交**：`select ... for update` 行锁串行化并发请求；第二个请求拿到锁后看到 `done` 状态，不会重复入账。
4. **更新任务状态**：置 `done`、写 `completed_at` 与完成凭证。
5. **写入经验流水**：向 `xp_transactions` 插入一条 `ref_type='quest'` 记录，`xp_delta` 为奖励经验，`balance_after` 为入账后余额快照。
6. **检查成就解锁**：调用 `unlock_eligibility_achievements`，按当前真实统计幂等解锁符合条件的预设成就。
7. **更新统计**：回写 `profiles.persona_xp` 与 `persona_level`（等级 = `floor(经验/100) + 1`，下限 1）。

## 4. 经验体系

- **统一账本**：所有经验变动只落 `xp_transactions`；前端不直接修改档案经验数字，页面余额由服务端装配读取。
- **不可重复刷取**：完成流程以行锁 + `done` 状态判断兜底；已完成任务再次调用返回 `already_done`，`xp = 0`，不新增流水。
- **只读展示**：成就页「最近经验流水」展示最近 20 条入账（类型、数值、余额、时间）。
- **只增不减**：未完成任务不扣经验；休息不触发降级；不设强制连续打卡。代码中没有任何扣减经验或降级路径。

## 5. 成就系统

| 能力 | 实现 |
| --- | --- |
| 预设成就 | 目录见 `src/lib/achievements/domain.ts`，规则与迁移函数一一对应；未解锁预设不落库，前端合并展示为锁定态 |
| 自定义成就 | 用户自建即授予，记录解锁时间；可填写描述、稀有度、图片链接并关联人生事件 |
| 稀有度 | `bronze` 铜 / `silver` 银 / `gold` 金 / `platinum` 白金 |
| 解锁时间 | `achievements.unlocked_at` |
| 成就图片 | `achievements.image_url` |
| 成就描述 | `achievements.description` |
| 关联事件 | `entity_relations`（`source_type='achievement'`, `target_type='life_event'`） |

预设规则：完成 1 / 5 / 10 个任务，建立 1 个目标，建立 1 项技能。成就解锁在任务完成事务内触发；技能 / 目标侧变更后可由 `refreshAchievementsAction` 重算。

## 6. 业务规则与隔离

- **跨用户隔离**：任务 / 成就 / 流水查询与写入均带 `user_id` 过滤；数据库 RLS owner 策略兜底，跨账号读写被拒绝。
- **删除不级联**：删除任务只删自身，历史经验流水保留，不删除关联目标或技能；自定义成就删除时清理其事件关联。
- **不自动掌握技能**：完成任务只加经验、不写技能掌握状态；技能掌握仍只能由用户显式确认（沿用 4B 口径）。

## 7. 验收对照

| 验收点 | 落地情况 |
| --- | --- |
| 完成任务后任务状态更新 | RPC 内 `update quests set status='done', completed_at=now()` |
| 经验值增加一次 | 流水一条 + 档案余额回写；并发 / 重复请求不重复发奖 |
| 符合条件成就解锁 | 事务内调用资格判定函数，幂等插入预设成就 |
| 刷新页面数据一致 | 数据全部来自服务端装配，前端无写死统计；Action 成功后 `router.refresh()` 重渲染 |
| 重复请求不重复奖励 | 行锁 + `done` 状态校验，二次调用返回 `already_done`、`xp=0` |
| 创建 / 修改 / 删除保留 | 服务端动作经 Supabase 落库，RLS owner 策略兜底 |
| 手机端可用 | 任务卡片与成就卡片在小屏纵向堆叠；表单复用弹窗，可查看与编辑 |

## 8. 验证与已知限制

- `tsc --noEmit` 通过；`next build` 生产构建通过（`/app/quests` 111 kB、`/app/achievements` 110 kB 首载）。
- 迁移 0007 已应用远端库；新列、两个 RPC 函数、CHECK 约束、三张表 RLS 启用状态已远端核对。
- 真实登录态端到端链路仍受 Supabase 免费档发信限流与邮箱确认开关阻塞，未在真实会话下端到端实测；本阶段以类型检查、生产构建、远端 schema / RLS 核对作为验证兜底。
