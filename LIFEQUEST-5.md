# LIFEQUEST 阶段 5 · INSIGHTS 人生洞察 / AI GUIDE 智能向导

> 洞察模块只基于真实库行聚合统计，不写死任何数字；AI 模块在服务端执行，统一 Provider 适配，输出一律为草稿，经用户确认后才通过既有业务动作落库。AI 故障被隔离在本模块内，不影响其他功能。

## 1. 文件地图

| 层 | 文件 | 职责 |
| --- | --- | --- |
| 洞察领域模型 | `src/lib/insights/domain.ts` | 统计 DTO、月度趋势点、回顾摘要类型 |
| 洞察服务端装配 | `src/server/insights/board.ts` | 鉴权后并行读取库行，服务端聚合指标、趋势与回顾 |
| 洞察前端 | `src/components/features/insights/insights-board.tsx` | 指标卡片、目标完成率、技能状态分布、趋势柱图、月度 / 年度回顾、空状态 |
| 洞察路由 | `src/app/app/insights/page.tsx` | SSR 装配，未登录跳转 `/login` |
| AI 领域模型 | `src/lib/ai/domain.ts` | 能力枚举、草稿结构、按能力的结构校验器 |
| AI Provider 适配层 | `src/server/ai/provider.ts` | 环境变量读取、OpenAI 兼容 `/chat/completions` 调用、超时与错误分类、可用性判断 |
| AI 提示词组装 | `src/server/ai/prompts.ts` | 分能力系统提示词、JSON 结构约束、最小上下文拼装 |
| AI 服务端动作 | `src/server/ai/actions.ts` | 鉴权、最小数据读取、调用模型、校验结果、写 `ai_records` 留痕、返回结果或友好错误 |
| AI 前端面板 | `src/components/features/ai-guide/ai-guide-panel.tsx` | 能力切换、输入保留、生成 / 重试、草稿列表与采纳操作、不可用降级 |
| AI 路由 | `src/app/app/ai-guide/page.tsx` | 读取服务端可用性标识并挂载面板 |

## 2. INSIGHTS 统计口径

所有指标由 `getInsightsBoard()` 在服务端聚合，前端只渲染，不推算、不补造数字。

| 指标 | 来源表 / 字段 | 口径 |
| --- | --- | --- |
| 总经验值 | `profiles.persona_xp` | 档案当前累计经验 |
| 当前等级 | `profiles.persona_level` | 档案当前等级 |
| 进行中目标 | `goals.status = active` | 计数 |
| 已完成目标 | `goals.status = achieved` | 计数 |
| 已归档目标 | `goals.status = archived` | 计数 |
| 技能数量 | `skills` | 行数 |
| 技能状态分布 | `skills.state` | 未探索 / 学习中 / 已掌握 / 锁定 四态计数 |
| 成就数量 | `achievements.status = active` | 计数 |
| 任务完成情况 | `quests.status` | 总数 / 已完成 / 进行中（open + in_progress）/ 已放弃 |
| 人生事件数量 | `life_events.status = active` | 行数 |
| 每月成长趋势 | `xp_transactions` + `life_events` | 近 6 个月按 `YYYY-MM` 归拢经验增量与事件数 |
| 技能成长趋势 | `skill_records` | 近 6 个月 gain 减 reset 的技能经验增量 |
| 月度回顾 | 本月经验 / 完成任务 / 记录事件 | 按 `completed_at` / `occurred_at` / `occurred_at` 归属当月 |
| 年度回顾 | 本年经验 / 完成任务 / 记录事件 / 达成目标 | 按年份归属 |

- 无任何业务数据时（目标 / 技能 / 任务 / 事件 / 经验流水均为空），整页展示精心设计的空状态，不显示零值图表。
- 月度回顾中的「达成目标」依赖目标完成时间字段，现有表结构未记录达成时间，暂以 0 呈现；年度回顾统计累计达成目标数。

## 3. AI GUIDE 架构

### 3.1 统一 Provider

- 业务代码只依赖 `invokeAi(messages)` 单一入口；切换厂商只改服务端环境变量，不需要重写业务页面。
- 兼容 OpenAI 风格 `/chat/completions` 协议；请求头携带 `Authorization: Bearer <key>`。
- 环境变量（仅服务端读取，不进入前端 bundle）：

| 变量 | 说明 |
| --- | --- |
| `AI_PROVIDER` | 厂商标识，默认 `openai_compatible` |
| `AI_API_BASE` | 兼容端点地址（去掉结尾斜杠） |
| `AI_API_KEY` | 模型密钥，严禁下发前端、严禁入库 |
| `AI_MODEL_PRIMARY` | 默认模型名 |
| `AI_TIMEOUT_MS` | 单次调用超时毫秒，默认 20000 |

未配置 `AI_API_BASE / AI_API_KEY / AI_MODEL_PRIMARY` 任一值时，`isAiConfigured()` 返回 false：前端展示「AI 助手暂未配置」，生成入口禁用，其他模块不受影响。

### 3.2 四种能力

| 能力 key | 名称 | 发送给模型的最小上下文 | 产出草稿类型 |
| --- | --- | --- | --- |
| `persona_explain` | 个人画像解释 | 昵称、人物称号、价值观、简介 | 画像总结 + 关注点亮点 |
| `goal_breakdown` | 人生目标拆解 | 现有目标标题 / 状态 / 层级 + 用户补充 | 阶段目标草稿 + 配套任务草稿 |
| `skill_advice` | 技能发展建议 | 现有技能名 / 状态 / 等级 + 用户补充 | 技能草稿列表 |
| `guide_digest` | 人生攻略整理 | 近期攻略标题、近期事件标题 + 用户补充 | 攻略草稿（场景 / 总结 / 步骤） |

### 3.3 数据访问授权与最小化

1. 动作先 `auth.getUser()`，未登录直接返回鉴权错误，不读取任何业务数据。
2. 按能力只查询完成该能力所需字段；不发送用户 id、联系方式、账号标识，不附带无关记录。
3. 服务端拼装提示词后才调用模型；模型不可见数据库连接与密钥。

### 3.4 草稿确认流（AI 不直接写库）

- AI 返回内容经 `validateProposal()` 按能力做结构校验：标题 / 描述长度截断与校验、枚举值回退、优先级与经验值区间收敛、数组条数上限。
- 校验通过的内容在前端以「草稿」呈现；用户点击采纳后，才调用既有业务创建动作落库：
  - 目标草稿 → `createGoalAction`
  - 任务草稿 → `createQuestAction`
  - 技能草稿 → `createSkillAction`
  - 攻略草稿 → `createGuideAction`（`publishStatus: draft`）
- AI 动作本身不写入任何业务表；唯一的服务端写入是 `ai_records` 调用留痕（目的、Provider、模型、报文、token、状态）。

## 4. 失败处理

| 故障类别 | 触发条件 | 处理 |
| --- | --- | --- |
| 未配置 / 授权失败 | 缺密钥、401 / 403 | 不可用态提示，生成入口禁用 |
| 超时 | AbortController 中止 | 友好提示「AI 响应超时，请稍后重试」 |
| 限流 | HTTP 429 | 友好提示「AI 服务繁忙（触发限流）」 |
| 余额不足 | HTTP 402 | 友好提示「账户余额不足」 |
| 格式错误 | 非 JSON、缺字段、校验不通过 | 提示「返回内容格式异常，请重试」 |
| 其他网络错误 | 其余异常 | 通用不可用提示 |

- 失败时保留用户已输入的文本，不清空；提供「重试」按钮以相同输入再次请求。
- 失败调用同样写入 `ai_records`，状态为 `error` 并记录原因，便于排查。

## 5. 验收对照

| 验收项 | 落地情况 |
| --- | --- |
| 切换 AI Provider 不需要重写业务页面 | Provider 仅封装在 `src/server/ai/provider.ts`，业务侧只调用 `invokeAi` / `runAiGuideAction` |
| AI 返回内容必须经过结构校验 | `validateProposal()` 按能力校验类型、长度、枚举、区间与数组上限 |
| AI 不能擅自修改用户原有数据 | AI 链路只读业务表，唯一写操作是 `ai_records` 审计记录 |
| AI 不可用时核心功能仍然正常 | 未配置或调用失败均被隔离在 AI 面板；目标 / 技能 / 任务 / 攻略等模块独立可用 |
| 洞察禁止虚假数据 | 统计全部来自真实库行；空数据走空状态，不写死指标 |

## 6. 验证记录

- `npx tsc --noEmit` 通过。
- `npm run build` 通过（19 个路由静态 / 动态生成，无类型与编译错误）。
- 本阶段无新增数据库迁移：`ai_records` 表与 owner RLS 在阶段 1 已建立并沿用。
