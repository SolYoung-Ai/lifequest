# THE BEGINNING · 人生初始化系统（阶段 3）

> 面向新用户的沉浸式初始化：多步骤问答 → 条件分支追问 → 六维行为偏好画像 → 预览态生成档案/技能/方向/目标建议 → 用户确认后才正式落库。
>
> 本阶段题库、分支规则、计分映射与建议生成全部为**确定性规则模块**（前端与服务端共用），不依赖外部 AI；AI 追问仅保留抽象位。AI 不可用时，基础问答与规则建议照常完成。

## 1. 模块与文件地图

| 层 | 文件 | 职责 |
| --- | --- | --- |
| 共享纯逻辑 | `src/lib/onboarding/types.ts` | 类型定义：维度、题目、分支、答案、画像、草稿、进度 |
| 共享纯逻辑 | `src/lib/onboarding/questions.ts` | 固定题库：22 道核心题 + 8 道分支追问题 |
| 共享纯逻辑 | `src/lib/onboarding/branches.ts` | 条件分支规则与命中解析 |
| 共享纯逻辑 | `src/lib/onboarding/scoring.ts` | 六维计分、标签、行为画像报告 |
| 共享纯逻辑 | `src/lib/onboarding/engine.ts` | 题目序列拼装、草稿（档案/技能/方向/目标建议）生成 |
| 服务端 | `src/server/onboarding/_session.ts` | 登录态校验、进行中会话读取/创建 |
| 服务端 | `src/server/onboarding/progress-actions.ts` | 进度恢复、单题答案保存、跳过 |
| 服务端 | `src/server/onboarding/preview-actions.ts` | 规则化生成预览草稿并写回会话快照 |
| 服务端 | `src/server/onboarding/commit-actions.ts` | 确认落库、重复建档校验、重新初始化 |
| 前端 | `src/components/onboarding/question-card.tsx` | 单题渲染（单选 / 多选 / 文本） |
| 前端 | `src/components/onboarding/preview-summary.tsx` | 档案与画像预览卡片 |
| 前端 | `src/components/onboarding/onboarding-flow.tsx` | 主流程容器：进度恢复、导航、持久化、预览、确认 |
| 前端 | `src/app/onboarding/page.tsx` | 页面入口，仅渲染流程容器 |
| 数据层 | `supabase/migrations/0004_onboarding_beginning.sql` | 会话草稿快照、分支标识、答案唯一索引 |

## 2. 问答流程图

```text
进入 /onboarding
   │
   ├─ 读取 getOnboardingProgressAction
   │      ├─ onboarding_completed = true  → 跳转 /app
   │      └─ 否则恢复 answers / step，继续上次进度
   │
   ▼
[核心题序列 22 题，逐题展示，每题一题一屏]
   │  单选/多选：选择即自动保存
   │  文本题：离开本题前落库；留空视为跳过
   │  每题可「上一题 / 下一题 / 跳过」
   │
   ├─ work_status 命中分支规则 → 在核心题之后追加 2 道追问题
   │
   ▼
最后一题 → generatePreviewAction（规则化生成草稿）
   │  草稿写入 onboarding_sessions.draft_snapshot（预览态，不落业务档案）
   ▼
[预览页] 基础档案 · 六维画像 · 技能建议 · 方向建议 · 目标建议
   │
   ├─ 返回修改  → 回到问答，可回改答案后重新生成预览
   ├─ 生成失败  → 底部错误提示，可重试，已填答案不丢失
   └─ 确认并创建 → confirmOnboardingAction
          │  ① 重复建档校验（onboarding_completed）
          │  ② profiles 更新
          │  ③ personal_details upsert
          │  ④ personality_profiles 写入
          │  ⑤ skills 初始建议（level 1 / novice）
          │  ⑥ goals 初始建议（category=initial, active）
          │  ⑦ 会话关闭为 completed
          ▼
       跳转 /app
```

## 3. 题库配置清单

### 3.1 核心题（22 题，11 个维度）

| # | question_key | 维度 | 类型 | 可跳过 | 计分维度 |
| --- | --- | --- | --- | --- | --- |
| 1 | `stage` | 人生阶段 | 单选 | 否 | — |
| 2 | `name` | 基础身份 | 文本 | 是 | — |
| 3 | `gender` | 基础身份 | 单选 | 是 | — |
| 4 | `location` | 基础身份 | 文本 | 是 | — |
| 5 | `work_status` | 职业与状态 | 单选 | 否 | 分支主触发题 |
| 6 | `trait_autonomy` | 行为偏好 | 单选 | 否 | autonomy |
| 7 | `trait_plan` | 行为偏好 | 单选 | 否 | planning |
| 8 | `trait_explore` | 行为偏好 | 单选 | 否 | exploration |
| 9 | `trait_decision` | 行为偏好 | 单选 | 否 | decision |
| 10 | `trait_learning` | 行为偏好 | 单选 | 否 | learning |
| 11 | `trait_drive` | 行为偏好 | 单选 | 否 | drive |
| 12 | `skills` | 能力与技能 | 多选 | 否 | — |
| 13 | `skill_level` | 能力与技能 | 单选 | 是 | — |
| 14 | `interests` | 兴趣方向 | 多选 | 否 | — |
| 15 | `values` | 人生价值观 | 单选 | 否 | — |
| 16 | `balance` | 生活状态 | 单选 | 是 | — |
| 17 | `energy_drain` | 生活状态 | 单选 | 是 | — |
| 18 | `future_vision` | 未来目标 | 文本 | 是 | — |
| 19 | `time_budget` | 时间资源 | 单选 | 否 | — |
| 20 | `money_budget` | 时间资源 | 单选 | 是 | — |
| 21 | `growth_style` | 成长方式 | 单选 | 否 | — |
| 22 | `accountability` | 成长方式 | 单选 | 否 | — |

### 3.2 分支追问题（8 题，命中规则后追加，不进入核心序列）

| 分支 | question_key | 提示语 | 类型 |
| --- | --- | --- | --- |
| 学生 | `student_major` | 你的专业或主要学习方向是？ | 文本 |
| 学生 | `student_goal` | 学业上近期最想达成的目标？ | 文本 |
| 在职 | `employed_role` | 你的岗位或所在行业是？ | 文本 |
| 在职 | `employed_goal` | 职场上近期最想推进的一件事？ | 文本 |
| 自由职业 | `freelance_source` | 目前业务或客户主要来自哪里？ | 文本 |
| 自由职业 | `freelance_goal` | 自由职业阶段最想解决的问题？ | 文本 |
| 转型 | `transition_target` | 你想转入的方向是？ | 文本 |
| 转型 | `transition_concern` | 过渡期最担心的是什么？ | 文本 |

## 4. 分支规则

主触发题：`work_status`（单选）。规则固定、可追溯；AI 不参与生成分支题目。

| 触发选项值 | 分支标识 | 追加追问（顺序） |
| --- | --- | --- |
| `student`（在校学习） | `student` | `student_major` → `student_goal` |
| `fulltime`（全职在职） | `employed` | `employed_role` → `employed_goal` |
| `freelance`（自由职业 / 接单） | `freelancer` | `freelance_source` → `freelance_goal` |
| `transition`（过渡期休整） | `transition` | `transition_target` → `transition_concern` |
| `founder` / `job_hunting` | 无 | 不追加追问 |

- 解析函数：`resolveFollowUpKeys(answers)`、`resolveBranch(answers)`（`src/lib/onboarding/branches.ts`）。
- 追加题目排在核心题之后，去重并保持规则内顺序。

## 5. 六维行为偏好画像

六个维度：自主 `autonomy`、计划 `planning`、探索 `exploration`、决策 `decision`、学习 `learning`、驱动 `drive`。

### 5.1 题目—选项计分映射

| 维度 | 题目 | 选项值（增量） |
| --- | --- | --- |
| autonomy | `trait_autonomy` | self_directed **+2** / self_with_advice **+1** / follow_path **−1** / follow_arranged **−2** |
| planning | `trait_plan` | planned **+2** / loose_plan **+1** / ad_hoc **−1** / disrupted **−2** |
| exploration | `trait_explore` | try_many **+2** / dig_interest **+1** / deepen_familiar **−1** / avoid_new **−2** |
| decision | `trait_decision` | decisive **+2** / consult **0** / research **+1** / avoid **−1** |
| learning | `trait_learning` | learn_by_doing **+2** / learn_theory **+1** / copy_experience **0** / need_push **−1** |
| drive | `trait_drive` | intrinsic **+2** / external_reward **+1** / responsibility **0** / need_pressure **−1** |

### 5.2 归一化与产出

- 单题增量区间 `[-2, +2]`；维度原始分累加后映射到 `0~100`，中点 50：
  `score = clamp(50 + raw / 2 × 50, 0, 100)`。
- 分数仅代表本次问答中的**自我描述倾向**，用于匹配任务与学习方式，**不构成科学人格测量**。
- 报告由固定规则生成：`summary`（倾向概述）、`strengths`（潜在优势）、`exploration`（待探索方向）、`taskPreference`（任务偏好）、`learningPreference`（学习偏好）。
- 禁止 AI 编造分数；分数只能来自上述固定题目与选项的计分增量。

## 6. 数据保存、恢复与回改

| 需求 | 实现 |
| --- | --- |
| 每题答完自动保存 | 单选/多选选择即调用 `saveAnswerAction`；文本题离开本题前落库 |
| 刷新后恢复进度 | `getOnboardingProgressAction` 读取最近会话与全部答案，按 `onboarding_step` 恢复位置 |
| 退出可继续 | 会话保持 `in_progress`；退出弹窗仅提示，不写完成态；再次进入恢复 |
| 回改答案 | 答案表唯一索引 `(session_id, question_key)`，保存为 upsert，覆盖旧值 |
| 跳过非必要题 | `skipAnswerAction` 写入 `{skipped: true}`；跳过不阻塞后续题目与草稿生成 |
| 归属本人账户 | 所有读写经服务端动作取 `auth.getUser()`，RLS 校验 `auth.uid() = user_id` |
| 重新初始化 | `resetOnboardingAction` 将当前进行中会话置 `abandoned`；历史答案保留，下次进入新建会话 |

## 7. 档案生成与落库边界

- **预览态**：`generatePreviewAction` 用规则引擎生成草稿，存入 `onboarding_sessions.draft_snapshot`；此时不写 `profiles / personal_details / personality_profiles / skills / goals`。
- **确认落库**：`confirmOnboardingAction(draft)` 按固定顺序写入，任一步失败即返回错误，不把半截数据当作完成态。
- **防重复建档**：落库前检查 `profiles.onboarding_completed`；已完成则拒绝再次创建初始档案。
- **不替用户定目标**：目标仅为建议草稿，确认后才创建为 `active` 初始目标，之后可随时调整。

## 8. 异常与兜底

| 场景 | 处理 |
| --- | --- |
| AI 不可用 | 题库、分支、计分、建议全部为本地规则模块，基础问答与建议不依赖外部模型 |
| AI / 生成失败 | `generatePreviewAction` 返回 `{ok:false,error}`；预览页展示错误文案，可重新生成；已填答案保存在会话，不随生成失败丢失 |
| 答案保存失败 | 服务端动作返回错误，前端在底部提示；不打断填写流程 |
| 重复建档 | 确认前校验，拒绝二次创建初始档案 |
| 未登录 | 服务端动作返回登录失效提示；中间件在路由层把未登录访问导向 `/login` |

## 9. 验收测试对照

纯逻辑断言（esbuild 打包后在 Node 运行，当前 **34 项全部通过**）覆盖：

| 验收场景 | 用例与结果 |
| --- | --- |
| 学生分支 | `work_status=student` → 追加 `student_major`、`student_goal`，分支标识 `student` ✅ |
| 在职分支 | `work_status=fulltime` → 追加 `employed_role`、`employed_goal`，标识 `employed` ✅ |
| 自由职业分支 | `work_status=freelance` → 追加 `freelance_source`、`freelance_goal`，标识 `freelancer` ✅ |
| 转型分支 | `work_status=transition` → 追加 `transition_target`、`transition_concern`，标识 `transition` ✅ |
| 无分支 | `job_hunting` → 不追加追问，分支 `null` ✅ |
| 跳过题目 | 全部跳过仍可生成草稿，优势建议不为空 ✅ |
| 六维得分 | 未作答各维 50，区间均在 0~100 ✅ |
| 计分方向 | 高自主选项 `autonomy` 高于低自主选项 ✅ |
| 草稿字段 | 含称呼、画像、技能建议、方向建议、目标建议 ✅ |
| 选项映射 | 选项值正确还原为文案 ✅ |
| 序列顺序 | 核心题顺序保持，追加题排在其后 ✅ |
| 报告完整 | 报告含 summary / strengths / exploration / taskPreference / learningPreference ✅ |
| 目标上限 | 初始目标建议不超过 3 条 ✅ |

端到端链路（注册 → 邮箱确认 → 登录 → 引导 → 主页）受 Supabase 免费档发信限流与邮箱确认开关阻塞，尚未在真实登录会话下实测落库动作；构建与类型检查通过，纯规则逻辑断言通过。

## 10. 已知限制

- 跨表落库为顺序写入，未包跨表事务（Supabase JS SDK 限制）；失败补偿依赖逐步报错返回。
- AI 追问位仅抽象预留，未接入外部模型；后续接入时须遵守固定主题、长度与安全规则，不得生成不可控题目。
- 本地脚本直连数据库所需 `SUPABASE_DB_PASSWORD` 不进入仓库；迁移已在远端库核验生效。
