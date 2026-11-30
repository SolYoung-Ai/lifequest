# LIFEQUEST 阶段 4A · HOME 控制台 + PLAN 四级目标

> HOME 看板与 PLAN 规划模块全部读写 Supabase 真实数据；首页不写死任何个人信息或统计数字。
> 目标进度由关联的真实业务数据（子目标、关联任务）或用户在库中明确确认的进度计算，前端不伪造百分比。

## 1. 文件地图

| 层 | 文件 | 职责 |
| --- | --- | --- |
| 领域模型 | `src/lib/plan/domain.ts` | 层级 / 状态 / 优先级枚举、文案、DTO 类型 |
| 服务端 PLAN | `src/server/plan/board.ts` | 读取目标 / 任务 / 技能 / 关系，服务端计算进度并装配看板 |
| 服务端 PLAN | `src/server/plan/actions.ts` | 创建 / 编辑 / 删除目标，入参校验、父子与循环校验、关系同步与清理 |
| 服务端 HOME | `src/server/home/load.ts` | 读取档案、基础信息、人生阶段、主线目标、任务、技能、成就、事件 |
| 前端 PLAN | `src/components/features/plan/plan-board.tsx` | 四级分组树、目标卡片、进度展示、新建 / 编辑 / 删除入口 |
| 前端 PLAN | `src/components/features/plan/goal-form-dialog.tsx` | 目标表单：层级、父级、时间、优先级、状态、完成条件、关联任务与技能、确认进度 |
| 前端 HOME | `src/components/features/home/` | 档案卡、快捷记录、主线目标、任务、技能、成就、人生事件时间线 |
| 数据层 | `supabase/migrations/0005_plan_goals.sql` | goals 补充开始时间、完成条件、确认进度；层级 / 状态 / 优先级 / 进度约束 |

## 2. PLAN 四级目标结构

| 层级 `category` | 文案 | 说明 |
| --- | --- | --- |
| `vision` | LIFE VISION | 人生愿景，顶层 |
| `long_term` | 长期目标 | 由愿景拆解 |
| `milestone` | 阶段里程碑 | 由长期目标拆解 |
| `action` | 行动计划 | 可执行动作，关联具体任务与技能 |

- 父子关系复用 `goals.parent_goal_id` 自引用；父级层级序号必须高于子级，禁止把自身或后代设为父级。
- 关联任务复用 `quests.goal_id`；关联技能复用通用表 `entity_relations`（`source_type='goal'`、`target_type='skill'`、`relation='develops'`）。

## 3. 字段与操作支持

| 需求 | 落地方式 |
| --- | --- |
| 创建 / 编辑 / 删除目标 | `createGoalAction` / `updateGoalAction` / `deleteGoalAction` |
| 开始时间 / 截止时间 | `goals.start_date` / `goals.target_date`（`date`），校验开始 ≤ 截止 |
| 优先级 | `goals.priority`，1 最高 ~ 5 最低，DB 约束 1–5 |
| 状态 | `active` / `achieved` / `archived`，DB 枚举约束 |
| 完成条件 | `goals.success_criteria` 文本 |
| 父级目标 | `goals.parent_goal_id`，归属与层级校验 |
| 关联任务 | 勾选任务 → 写 `quests.goal_id`；取消勾选 → 解除关联 |
| 关联技能 | `entity_relations` 重建式同步 |
| 进度展示 | 见下节口径，服务端计算后下发 |

## 4. 进度计算口径（确定性、可追溯）

服务端 `board.ts` 按下列顺序计算每个目标的 `progress`（0–100），不读取前端伪造值：

1. 状态为 `achieved` → 直接记 100%；
2. 存在子目标 → 取各子目标进度的平均值（递归）；
3. 无子目标但有关联任务 → 已完成（`done`）任务数 / 关联任务总数；
4. 既无子目标也无关联任务 → 仅使用用户在库中明确填写的 `manual_progress`；
5. 其余兜底 0。

`manual_progress` 是用户主动确认并落库的进度值，只在没有可追溯业务数据时作为兜底依据。

## 5. 删除时的关系处理

`deleteGoalAction` 在删除行前依次清理：

1. `entity_relations` 中本目标作为源 / 目标的技能关系；
2. `goal_relations` 中本目标作为目标 / 关联目标的关系；
3. 解除关联任务：`quests.goal_id` 置空；
4. 子目标脱离父级：`goals.parent_goal_id` 置空（外键 `on delete set null` 兜底）；
5. 最后删除目标行。

## 6. RLS 与归属

- 所有私人表沿用阶段 2 策略：`auth.uid() = user_id`（profiles 用 `auth.uid() = id`）。
- 服务端动作先 `auth.getUser()` 校验登录态，写入时强制 `user_id = 当前用户`，并在查询 / 更新 / 删除时带 `user_id` 过滤；RLS 在数据库层再次兜底，跨账号读写被拒绝。
- 0005 迁移未新增表，也未放开任何表级或行级权限。

## 7. 验收对照

| 验收项 | 实现位置 | 状态 |
| --- | --- | --- |
| 创建目标后刷新页面仍然存在 | 动作插入 `goals`；RSC 刷新重新读库 | ✅ |
| 修改目标后首页同步更新 | 更新落库；HOME 主线目标复用同一看板读库，`router.refresh()` 后重渲染 | ✅ |
| 删除目标后正确处理相关关系 | 见第 5 节，关系 / 任务 / 子目标逐一清理 | ✅ |
| 目标数据遵循 RLS | 登录态校验 + `user_id` 归属 + 数据库 RLS 策略 | ✅ |
| 首页不写死个人信息与统计 | HOME 全部来自 `loadHomeData`；废弃 `src/lib/preview.ts` 已移除 | ✅ |
| 进度依据真实业务数据 / 明确确认 | 见第 4 节口径 | ✅ |

## 8. 已知限制

- 真实「注册 → 邮箱确认 → 登录 → 引导 → 主页」端到端链路仍受 Supabase 免费档发信限流（429）与邮箱确认开关影响，未在真实登录会话下端到端实测；本阶段以类型检查、生产构建、远端 schema/RLS 核对作为验证。
- 任务创建 / 技能养成 / 成就解锁 / 事件记录的录入入口属于后续模块，HOME 仅提供跳转入口；当前空态以 EmptyState 展示。
