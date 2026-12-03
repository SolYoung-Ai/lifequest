# LifeX Phase 00 — 现有项目审计报告

> 审计对象：GitHub `SolYoung-Ai/lifex`，分支 `main`，生产 `https://lifex.ink/`。
> 审计口径：以**实际代码、数据库迁移 SQL、服务端动作、前端页面接入**为准，不以 README 为准。
> 本阶段仅审计与规划，未修改任何业务代码、数据库、依赖或生产配置。

## 1. 分级定义

| 级别 | 含义 |
|---|---|
| **A** | 已完整实现：代码存在，数据链路闭环，可真实读写/验收。 |
| **B** | 有代码但不完整：主链路在，缺子能力、编辑入口、边界处理或容错。 |
| **C** | 只有 UI：页面/组件存在，无真实数据接入或落库动作。 |
| **D** | 完全没有：仓库内无对应实现（无表、无服务、无组件）。 |

## 2. 最关键结论（先读）

仓库当前是**双栈并存**状态，这是后续所有决策的前提：

| 栈 | 位置 | 技术形态 | 是否当前生产运行 |
|---|---|---|---|
| **生产静态栈（基线）** | `web/` | Vite 6 + React 19 + TS strict + Tailwind 3，纯静态、浏览器 IndexedDB 本地存储、hash 路由、无认证 | **是**，`lifex.ink` 由 GitHub Pages 发布 `web/dist` |
| **旧云端 SaaS 栈（遗留）** | `src/`、`supabase/`、根 `package.json` | Next.js 15 App Router + Supabase Auth + PostgreSQL + RLS + Storage + Server Actions + XYFlow + TipTap | **否**，代码保留待归档，未接入当前生产 |

- 任务书技术栈约束写的是「保留 Next.js 15 / Supabase Auth / PostgreSQL / RLS / Storage / Server Actions / XYFlow」，**这些只存在于旧栈 `src/`**；生产 `web/` 已经剥离了上述全部后端能力。
- 两套栈的领域规则（等级口径、成就规则、任务类型枚举、目标层级等）已在 `web/src/lib` 与 `src/lib` 两侧平行复刻，业务规则基本一致。
- 当前生产是**本地单机、无登录、数据存浏览器**；旧栈是**多用户云端、私有数据、RLS 隔离**。两条路线的产品形态不同，需在蓝图阶段明确取舍（见 `LIFEX_ARCHITECTURE.md`）。

## 3. 目录结构审计

### 3.1 生产静态栈 `web/`

```
web/
├── index.html
├── package.json / vite.config.ts / tailwind.config.ts / tsconfig.json
├── public/CNAME                    # GitHub Pages 自定义域绑定
├── src/
│   ├── App.tsx                    # hash 路由 + 引导守卫 + 懒加载
│   ├── main.tsx
│   ├── lib/                       # 纯领域规则（无后端依赖，可复用）
│   │   ├── router.ts  xp.ts  format.ts  utils.ts  navigation.ts
│   │   ├── onboarding/  quests/  plan/  skills/  achievements/
│   │   ├── archive/  guides/  insights/  ai/
│   ├── storage/
│   │   ├── db.ts                  # IndexedDB 封装 + 13 个 store + 记录类型
│   │   ├── services.ts            # 本地业务服务层（CRUD / 完成任务 / 成就解锁 / 聚合）
│   │   └── backup.ts              # JSON 导出 / 导入
│   ├── components/
│   │   ├── layout/ (app-shell, sidebar)
│   │   └── ui/ (badge, button, card, dialog, empty-state, input, progress)
│   ├── modules/                    # 11 个业务模块 + onboarding 子组件
│   └── styles/globals.css
```

### 3.2 旧云端栈根目录

```
src/
├── app/                           # Next App Router
│   ├── login/ register/ reset-password/ onboarding/
│   ├── app/                       # 受保护控制台（11 个页面）
│   ├── layout.tsx  error.tsx  loading.tsx  not-found.tsx  globals.css
├── components/
│   ├── layout/  ui/  onboarding/
│   └── features/<域>/             # 各业务功能组件 + 表单弹窗
├── lib/<域>/domain.ts  +  onboarding/  ai/  xp.ts  upload.ts  navigation.ts
├── server/
│   ├── supabase/ (browser, server, storage)
│   ├── auth/  quests/  plan/  skills/  achievements/
│   ├── guides/  archive/  insights/  home/  ai/  onboarding/
├── middleware.ts                  # 路由守卫：未登录/未完成引导重定向
supabase/migrations/0001…0008.sql
scripts/                           # 本地 DB 校验 / 隔离测试 / 迁移脚本（非产品测试）
deploy/ (ecosystem.config.cjs, nginx.conf)  Dockerfile  # 旧 SSR 容器部署遗留
```

## 4. 依赖审计

### 4.1 生产栈 `web/package.json`

| 类别 | 依赖 | 版本 |
|---|---|---|
| 框架 | react / react-dom | ^19.0.0 |
| 构建 | vite / @vitejs/plugin-react | ^6.0.0 / ^4.3.4 |
| 语言 | typescript | ^5.7.3 |
| 样式 | tailwindcss / postcss / autoprefixer | ^3.4.17 / ^4.49 / ^10.4.20 |
| 图标 | lucide-react | ^0.469.0 |
| **缺失** | 无 Supabase、无 Next、无 XYFlow、无 TipTap、无路由库（自写 hash 路由） | — |

### 4.2 旧栈根 `package.json`

| 类别 | 依赖 | 版本 |
|---|---|---|
| 框架 | next / react / react-dom | ^15.1.6 / ^19.0.0 |
| 后端 | @supabase/ssr / @supabase/supabase-js | ^0.12.7 / ^2.119.2 |
| 富文本 | @tiptap/react, starter-kit, image, link | ^3.35.1 |
| 流程图 | @xyflow/react | ^13.0.3 |
| 图标 | lucide-react | ^0.469.0 |
| 样式 | tailwindcss / postcss / autoprefixer | ^3.4.17 |
| 工具 | pg（本地脚本直连） | ^8.23.1 |

> 风险：根 `package-lock.json` 仅记录了 macOS 平台可选二进制，Linux 构建需 `npm install`（Dockerfile 已注明 `npm ci` 会因 sharp 可选包报错）。

## 5. 路由审计

### 5.1 生产栈 `web/`（hash 路由，`App.tsx`）

| 路由 | 模块 | 数据接入 |
|---|---|---|
| `#/` | HomeBoard 首页仪表台 | 接 `getHomeBoard` |
| `#/profile` | ProfileBoard 档案 | 接 `getProfile / updateProfile` |
| `#/plan` | PlanBoard 目标 | 接 `getGoalBoard` + 目标弹窗 |
| `#/skills` | SkillsBoard 技能 | 接 `getSkillBoard` + 技能弹窗 |
| `#/quests` | QuestBoard 任务 | 接 `getQuestBoard` + 任务弹窗 |
| `#/achievements` | AchievementsBoard 成就 | 接 `getAchievementBoard` |
| `#/guides` | GuidesBoard 攻略 | 接 `getGuideBoard` + 攻略弹窗 |
| `#/archive` | ArchiveBoard 存档 | 接 `getArchiveBoard` + 事件弹窗 |
| `#/insights` | InsightsBoard 洞察 | 接 `getInsightsBoard` |
| `#/ai` | AiBoard AI 助手 | 接本地 AI 客户端 |
| `#/settings` | SettingsBoard 设置 | AI 配置 + JSON 备份 |
| `#/onboarding` | OnboardingFlow 引导 | 接进度/草稿/确认/跳过 |
| 其他 | ModulePlaceholder 占位 | 无（仅未匹配路由兜底） |

### 5.2 旧栈 `src/app`（文件路由 + middleware 守卫）

| 路由 | 页面 | 服务端数据 |
|---|---|---|
| `/login` `/register` `/reset-password` | 认证页 | auth actions |
| `/onboarding` | 引导流程 | onboarding actions |
| `/app` | 首页 | `loadHomeData` |
| `/app/plan` `/app/skills` `/app/quests` `/app/achievements` | 目标/技能/任务/成就 | 对应 board |
| `/app/guides` `/app/archive` `/app/insights` | 攻略/存档/洞察 | 对应 board |
| `/app/ai-guide` | AI 助手 | `isAiConfigured` + 面板 |
| `/app/profile` | 档案 | **无 board，纯壳** |
| `/app/settings` | 设置 | 仅退出按钮 |

## 6. 认证流程审计（仅旧栈有）

| 环节 | 实现 | 级别 | 说明 |
|---|---|---|---|
| 注册 | `signupAction`：`supabase.auth.signUp`，支持邮箱确认 | A | 未返回会话时标记 `needsConfirmation`；建档由数据库触发器完成 |
| 登录 | `loginAction`：`signInWithPassword`，写会话 Cookie | A | 错误码映射中文提示 |
| 退出 | `logoutAction`：`signOut` | A | 前端 `logout-button` 接入 |
| 重发确认邮件 | `resendConfirmationAction` | A | 注册页未收到链接时可触发 |
| 发送密码重置邮件 | `resetPasswordAction`：`resetPasswordForEmail`，回调 `/login` | B | **缺后半段**：邮件落地后的「设置新密码」更新动作页面不存在 |
| 路由守卫 | `middleware.ts`：未登录 `/app/*`→`/login`；已登录未引导→`/onboarding`；已引导访问认证页→`/app` | A | 未配置 Supabase 环境变量时不阻断本地骨架 |
| 生产栈认证 | 无 | D | `web/` 为本地单机，无登录/注册/会话概念 |

## 7. 数据库与迁移审计（仅旧栈有，8 个迁移）

### 7.1 表清单（`public` schema，19 张）

| 表 | 用途 | 关键列 / 约束 |
|---|---|---|
| `profiles` | 玩家档案（主键即 `auth.users.id`） | `display_name, persona_title, persona_level, persona_xp, avatar_url, bio, birth_date, life_vision, values(jsonb), onboarding_completed, onboarding_step` |
| `personal_details` | 档案扩展（1:1） | `gender, location, occupation, education, interests(jsonb), about, contact`，`unique(user_id)` |
| `onboarding_sessions` | 引导会话 | `status, draft_snapshot(jsonb), branch, started_at, completed_at` |
| `onboarding_answers` | 引导答案 | `session_id, question_key, answer_value(jsonb)`；`(session_id,question_key)` 唯一索引 |
| `personality_profiles` | 行为画像 | `mbti, traits(jsonb), summary, generated_by, version` |
| `goals` | 人生目标（四级层级） | `category(vision/long_term/milestone/action), horizon, target_date, priority(1-5), status(active/achieved/archived), parent_goal_id, start_date, success_criteria, manual_progress(0-100)` |
| `goal_relations` | 目标关联 | `goal_id, related_goal_id, relation` |
| `skills` | 技能 | `name, category, level(>=1), xp(>=0), mastery, state(exploring/learning/mastered/locked), parent_skill_id, position(jsonb), learning_goal, unlock_condition` |
| `skill_relations` | 技能前置/协同 | `source_skill_id, target_skill_id, relation` |
| `skill_records` | 技能成长记录 | `skill_id, change_type(gain/review/reset), amount, note, recorded_at` |
| `quests` | 任务 | `title, type(main/side/daily/challenge/boss), status(open/in_progress/done/abandoned), difficulty(easy/normal/hard), priority(1-5), xp_reward, skill_id, goal_id, recurrence_rule(jsonb), due_date, start_date, completed_at, evidence` |
| `achievements` | 成就 | `code, title, description, icon, tier(bronze/silver/gold/platinum), source_type, source_id, image_url, condition(jsonb), is_custom, unlocked_at` |
| `life_events` | 人生事件/存档 | `title, entry_type(journal/event/experience/lesson), content(jsonb), reflection, mood, tags(jsonb), occurred_at` |
| `guides` | 攻略 | `slug(unique), title, category, tags, content(jsonb), cover_url, visibility(private/system_template), scenario, core_content(jsonb), steps(jsonb), pitfalls, summary, resources(jsonb), publish_status(draft/published), created_by` |
| `entity_relations` | 通用实体关联 | `source_type, source_id, target_type, target_id, relation` |
| `xp_transactions` | 经验流水 | `ref_type, ref_id, xp_delta, balance_after, detail(jsonb), occurred_at` |
| `user_settings` | 用户设置（1:1） | `preferences(jsonb), theme, privacy(jsonb)` |
| `attachments` | 附件登记 | `owner_type(profile/life_event/guide), owner_id, storage_path, media_type, caption` |
| `ai_records` | AI 调用留痕 | `purpose, provider, model, messages(jsonb), tokens_used, status` |

### 7.2 RLS 与授权

- 除 `guides` 外所有私人表：启用 RLS，`owner_read/insert/update/delete` 四策略，归属 `auth.uid() = user_id`（`profiles` 用 `id` 判断）。
- `guides`：私有仅本人；`system_template` 对所有已认证用户只读。
- 表级授权（0002）：`authenticated` 持 public schema 与表 DML；`anon` 不授予私人表任何 DML。默认权限已配置新表自动授权。
- Storage：私有桶 `attachments`，`owner` 本人读写删策略；读取由服务端签短时签名 URL。

### 7.3 RPC 函数与事务

| 函数 | 安全属性 | 职责 |
|---|---|---|
| `handle_new_user()` | SECURITY DEFINER（0003 修复） | 注册后自动建档 `profiles` + `user_settings`；绕过行策略只做必要建档 |
| `apply_owner_rls(tbl)` | 辅助函数 | 批量生成本人 CRUD 策略 |
| `set_updated_at()` | 触发器函数 | 自动维护 `updated_at` |
| `unlock_eligibility_achievements(p_user)` | SECURITY INVOKER | 幂等解锁 5 个预设成就：完成 1/5/10 任务、建 1 目标、建 1 技能 |
| `complete_quest(p_quest_id, p_evidence)` | SECURITY INVOKER | 单事务：归属校验 → `for update` 行锁 → 防重复领奖 → 状态校验 → 更新任务 → 写 XP 流水 → 更新档案经验/等级 → 成就解锁 |

**等级口径**：`max(1, floor(xp/100) + 1)`，TS（`lib/xp.ts`）与 SQL（0007）一致。经验只增不减；休息/未完成不降级；不设连续打卡。

### 7.4 数据库薄弱点

- **索引不足**：全库仅 1 个唯一索引（`onboarding_answers`）。`user_id`、外键列、`status`、`occurred_at` 等高频过滤/关联列无二级索引；当前小数据量无碍，规模化后需补。
- 无数据库层面的「金币/钱包/背包/商店」表（见第 9 节）。
- 旧栈库内是否仍有真实用户数据需在 Supabase 控制台另行核对（本审计未连接线上库）。

### 7.5 生产栈本地存储 `web/`（IndexedDB，13 个 store）

`profiles, settings, goals, quests, skills, skill_records, achievements, events, relations, guides, xp_transactions, onboarding, ai_records`。
- 对应旧栈表的**子集**：无独立 `personal_details`（并入 `profiles` 记录）、无 `personality_profiles`（并入 `profiles.traits`）、无 `goal_relations`（用 `linkedQuestIds/linkedSkillIds` 数组内嵌）、无 `attachments` 表（附件以 `{id,url,caption}` 数组内嵌）。
- 无外键、无 RLS、无事务/行锁（单机单用户，靠服务层顺序调用保证一致性）。

## 8. 关键业务链路审计

### 8.1 任务完成 → 经验 → 成就（两侧均闭环）

**旧栈（RPC 事务）**：`completeQuestAction` → `rpc complete_quest` → 归属/防重/行锁 → 任务置 `done` → 写 `xp_transactions` → 更新 `profiles.persona_xp/persona_level` → 调 `unlock_eligibility_achievements`。已完成重复调用返回 `already_done`，不加经验。

**生产栈（本地服务层）**：`completeQuest`（`services.ts`）→ 状态/防重校验 → 任务置 `done` → 写本地 `xp_transactions` → 更新 `profiles` 经验等级 → `unlockEligibleAchievements`。规则与旧栈一致；无并发行锁（单机无并发风险）。

### 8.2 各域服务端/本地动作覆盖

| 域 | 旧栈 Server Actions / Board | 生产栈本地 Services |
|---|---|---|
| 档案 | 仅 onboarding 落库；无独立编辑动作 | `getProfile / updateProfile` |
| 目标 | create / update / delete / board | 同 |
| 任务 | create / update / delete / complete / abandon / refreshAchievements / board | 同（本地复刻） |
| 技能 | create / update / delete / addRecord / setState / setPosition / board | 同（位置/状态/记录） |
| 成就 | createCustom / delete / board / 最近流水 | board / createCustom |
| 攻略 | create / update / delete / board | 同 |
| 存档事件 | create / update / delete / board | 同 |
| 洞察 | `getInsightsBoard` 真实聚合 | `getInsightsBoard` 本地聚合 |
| 首页 | `loadHomeData` | `getHomeBoard` |
| AI | `runAiGuideAction`（服务端代理 + 留痕） | `chatCompletion` 浏览器直连 + `recordAiCall` |
| 引导 | progress / saveAnswer / skip / preview / confirm / reset | 同（本地） |
| 备份 | 无前端备份 | `exportData / importData` JSON |

### 8.3 AI 链路

- **旧栈**：服务端 `provider.ts` 读环境变量（`AI_PROVIDER/AI_API_BASE/AI_API_KEY/AI_MODEL_PRIMARY`），OpenAI 兼容 `/chat/completions`；鉴权后取最小上下文；模型输出仅作草稿，不直接落库，用户确认后走既有业务动作；`ai_records` 留痕；超时/限流/余额/鉴权/格式/网络统一分类容错。
- **生产栈**：浏览器直连 OpenAI 兼容接口，配置（Base URL / Model / Key）存本地 IndexedDB `settings`；无服务端代理与留痕入库（仅本地 `ai_records`）。**已知风险：浏览器直连模型 API 普遍受 CORS 限制**；Key 明文存本地。

## 9. 功能实现度分级总表

> 「生产栈」指当前 `web/` 线上版本；「旧栈」指 `src/` 云端遗留代码。

| 功能 | 生产栈 `web/` | 旧栈 `src/` | 备注 |
|---|---|---|---|
| 注册 | D | A | 旧栈邮箱注册 + 可选确认 |
| 登录 | D | A | 密码登录 + 会话 Cookie |
| 退出登录 | D | A | 旧栈退出按钮接入 |
| 密码重置 | D | B | 旧栈仅发重置邮件，缺设置新密码落地页 |
| 玩家档案 | B | B | 生产可编辑昵称/称号/价值观/简介；位置/职业/性别/兴趣/愿景字段缺编辑入口；旧栈档案页为壳 |
| 等级与 EXP | A | A | 口径两侧一致，流水落库 |
| 任务 CRUD | A | A | 创建/编辑/删除/放弃 |
| 任务完成奖励 | A | A | 防重 + 流水 + 等级 + 成就 |
| 技能成长 | B | A | 生产 CRUD/记录/状态齐全，但技能树为普通嵌套列表，无 XYFlow 画布交互 |
| 成就解锁 | A | A | 5 预设规则幂等 + 自定义成就 |
| 人生目标 | A | A | 四级层级 CRUD + 进度 |
| 人生事件 | A | A | 存档时间线 CRUD + 标签/心情/反思 |
| 游戏日志 / 动态 feed | B | B | 仅 XP 流水在首页展示；无独立日志/动态流模块 |
| AI Guide | B | A | 生产浏览器直连（CORS 风险）；旧栈服务端代理 + 留痕 + 四能力草稿确认 |
| Avatar 角色头像 | D | D | 无头像组件、无上传/选择；旧栈表有 `avatar_url` 字段但未使用 |
| 金币 / 钱包 | D | D | 全仓无经济货币模型 |
| 背包 / 物品 | D | D | 无物品持有模型 |
| 商店 / 兑换 | D | D | 无商品、价格、兑换/消耗模型 |
| 攻略 Guides | B | A | 生产普通表单 CRUD；旧栈 TipTap 富文本编辑器 |
| 洞察 Insights | A | A | 真实聚合（经验/事件/技能成长 6 个月趋势、月度/年度回顾） |
| 引导 Onboarding | A | A | 自适应问答 + 草稿预览 + 确认落库 + 跳过 |
| 数据备份 | A | D | 生产 JSON 导入导出；旧栈无前端备份 |
| 附件上传 | C | A | 生产附件仅存 URL 字符串；旧栈 Supabase Storage 私有桶 + 签名 URL + 级联清理 |
| 自动化测试 | D | D | 无项目级 `*.test/*.*spec`；仅有 DB 校验/隔离脚本 |

## 10. 现有可保留清单（重构时不应重写）

### 10.1 可直接复用的纯领域规则（`web/src/lib`，无后端耦合）

- `xp.ts`：等级/经验口径。
- `quests / plan / skills / achievements / archive / guides / insights / onboarding / ai` 各 `domain.ts`：枚举、类型、DTO、校验、标签映射。
- `onboarding/`：题库 `questions`、分支 `branches`、评分 `scoring`、引擎 `engine`、类型 `types`。
- `format.ts / utils.ts / navigation.ts`：格式化与通用工具。

### 10.2 可复用的 UI 基座（`web/src/components/ui`）

`badge / button / card / dialog / empty-state / input / progress`，黑底荧光绿令牌（`web/tailwind.config.ts`：`bg #0d0d0f`、`primary #2bd576/#3ddc84`、`up/down` 涨跌色）。

### 10.3 可复用的旧栈后端资产（若回云端路线）

- 8 个迁移 SQL 与表/RLS/授权/RPC 事务设计。
- 服务端分层：`server/supabase` 客户端、各域 `actions`（鉴权 + 归属校验 + 入参校验）、各域 `board`（服务端装配 DTO）。
- 旧栈 AI provider 适配层与错误分类、Prompt 装配、草稿确认流。
- Storage 私有桶策略与签名 URL、附件级联清理逻辑。

## 11. 缺失与不完整清单（按优先级）

### 11.1 产品目标要求但当前缺失（D）

1. **Avatar 角色系统**：头像选择/生成/上传、档案头像展示位。
2. **经济系统**：金币/钱包余额、获取与消耗流水。
3. **背包/物品**：物品持有、分类、归属。
4. **商店/兑换**：商品定义、价格、用货币兑换物品/成就外观。
5. **多用户云端账户体系**（生产栈）：注册/登录/密码找回/跨设备同步。

### 11.2 有代码但不完整（B/C）

1. 档案字段编辑入口不全（位置、职业、性别、兴趣、人生愿景、生日等）。
2. 技能树缺画布级交互（节点拖拽、连线、缩放）。
3. 攻略缺富文本编辑器（现为普通表单）。
4. AI 直连 CORS 受限、无服务端代理、Key 本地明文。
5. 无独立游戏日志/动态流；首页仅展示最近经验流水。
6. 附件无真实上传与对象存储。
7. 密码重置缺「设置新密码」后半段（旧栈）。
8. 无项目级自动化测试与回归保障。

## 12. QA 与部署现状

| 项 | 现状 |
|---|---|
| 自动化测试 | 无单元/组件/E2E 测试文件；`scripts/` 为本地数据库校验、RLS 隔离测试、迁移调试脚本，不属于产品测试套件 |
| 类型/构建门禁 | 生产栈 `npm run build = tsc -b && vite build`；旧栈 `next build` + ESLint |
| 生产部署 | GitHub Actions（`.github/workflows/deploy-pages.yml`）：`web/` 安装依赖 → 构建 → 上传 `web/dist` → 发布 GitHub Pages；自定义域 `lifex.ink`，HTTPS 由 Let's Encrypt 签发 |
| 旧部署遗留 | 根 `Dockerfile`、`deploy/ecosystem.config.cjs`、`deploy/nginx.conf` 为旧 SSR 容器方案，当前生产未使用 |
| 环境变量 | 旧栈 `.env.example`：Supabase URL/anonKey、站点 URL、DB 密码、AI 服务端变量；Service Role Key 明令禁止进前端/仓库。生产栈 AI 配置存本地 IndexedDB，不经过环境变量 |

## 13. 审计局限与待补核对项

1. 未连接线上 Supabase 库：旧栈是否仍存有真实用户/业务数据，需在控制台核对表行数与附件对象。
2. 未对生产线上浏览器实际渲染做逐页走查（本审计以代码与构建产物为准）。
3. 旧栈 TipTap / XYFlow 组件的完整交互细节未逐行复核，分级以服务端接入与依赖存在性为准。
4. 后续蓝图中涉及「是否回到云端多用户」的决策，需产品负责人确认后再定数据模型方向（见架构文档）。
