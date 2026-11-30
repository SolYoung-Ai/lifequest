# LIFEQUEST 阶段 6 · QA 与发布收口报告

> 本阶段不新增功能，目标是发现问题、修复阻塞项并核验系统状态。报告严格区分「已验证通过」「代码走查通过」「未在本会话实测」三类结论；未完成项不标记为已完成，未使用静态假数据通过验收。

## 1. 已完成并核验的功能

| 模块 | 能力 | 核验方式 |
| --- | --- | --- |
| 认证 | 注册（返回 `needsConfirmation`）、密码登录、退出登录、密码重置入口 | 代码走查：`src/server/auth/actions.ts`；动作均先鉴权 |
| 引导问答 | 问答交互、进度续接（会话 + 答案落库）、提交后写入档案 / 细节 / 性格 / 初始技能与目标 | 代码走查：`src/server/onboarding/*`、`_session.ts` 续接最近进行中会话 |
| 控制台 HOME | 真实档案、等级经验、主线目标、进行中任务、技能、成就、最近事件 | 代码走查：`src/server/home/load.ts`，无写死指标 |
| PLAN 人生规划 | 四级目标 CRUD、父子层级与成环校验、真实进度口径、关联任务 / 技能 | 代码走查：`src/server/plan/actions.ts`、`board.ts` |
| SKILLS 技能树 | 节点 / 连线 / 成长记录 / 父子与前置关系 / 状态切换 | 代码走查：`src/server/skills/*` |
| QUESTS 任务 | 五类任务 CRUD、完成凭证、单事务完成流程、防重复领奖 | 代码走查：`complete_quest` RPC（行锁 `FOR UPDATE` + `already_done` 守卫） |
| ACHIEVEMENTS 成就 | 预设 / 自定义成就、条件解锁判定、防重复插入 | 代码走查：`unlock_eligibility_achievements`（`not exists` 守卫） |
| GUIDES 攻略 | TipTap 富文本、结构化板块、草稿 / 发布、关联对象、私有附件签名链接 | 代码走查：`src/server/guides/*` |
| ARCHIVE 存档 | 时间线事件、分类、附件记录、关联对象、年月 / 类型筛选 | 代码走查：`src/server/archive/*` |
| INSIGHTS 洞察 | 经验 / 等级 / 目标 / 技能 / 成就 / 任务 / 事件真实聚合，近 6 个月趋势、技能成长、目标完成率、月度 / 年度回顾、空状态 | 代码走查：`src/server/insights/board.ts`；无假数据分支 |
| AI GUIDE | 统一 Provider 适配、四类能力、服务端执行、最小化数据授权、返回结构校验、草稿确认后落库、失败降级与调用留痕 | 代码走查：`src/server/ai/*`、`src/lib/ai/domain.ts` |
| 通用安全 | 业务表 owner RLS、私有附件桶、服务端动作归属校验、全局错误边界 | 代码走查：迁移 0001、各动作归属判断、`src/app/error.tsx` |

## 2. 尚未完成 / 占位的功能（不计入已完成）

| 项 | 现状 |
| --- | --- |
| 个人档案编辑页 | `/app/profile` 仍为占位骨架，无资料修改动作与表单 |
| 系统设置 | 仅提供退出登录；偏好、外观、隐私、数据导出未实现 |
| 浏览器端到端联调 | 注册 → 登录 → 引导 → 各模块完整链路未在真实浏览器跑通（受邮箱确认阻塞，见已知问题 1） |
| 自动化测试套件 | 仓库未配置 Vitest / Jest / Playwright，无单元、集成或 E2E 用例 |
| 错误监控上报 | 未接入 Sentry / 日志监控等第三方异常上报 |
| 数据库备份策略 | 仓库内无备份脚本；依赖 Supabase 平台默认备份能力，未做显式策略配置 |

## 3. 数据库结构概览

迁移文件：`supabase/migrations/0001` ~ `0008`，本阶段（阶段 5、6）无新增迁移。

| 分组 | 表 | 归属 / 关键口径 |
| --- | --- | --- |
| 身份与档案 | `profiles`（主键即 auth.users.id）、`personal_details`、`user_settings` | 档案按 `id` 归属；其余按 `user_id` |
| 引导 | `onboarding_sessions`、`onboarding_answers`、`personality_profiles` | 会话 / 答案 / 性格结果 |
| 目标 | `goals`、`goal_relations` | 层级 `vision/long_term/milestone/action`；父子外键 `on delete set null` |
| 技能 | `skills`、`skill_relations`、`skill_records` | 父子 `set null`；关系与记录级联清理 |
| 任务与成就 | `quests`、`achievements` | 任务关联目标 / 技能 `set null`；成就按用户隔离 |
| 记录与关系 | `life_events`、`entity_relations`、`xp_transactions` | 事件 / 通用关系 / 经验流水 |
| 附件与 AI | `attachments`、`ai_records` | 附件元数据；AI 调用留痕 |
| 存储 | 私有桶 `attachments`（`public=false`） | 策略限定 `bucket_id` + `auth.uid() = owner` |

外键与删除行为：归属用户删除时业务数据级联删除；父目标 / 父技能删除时子记录脱离父级保留；任务删除不清空经验流水。

## 4. 部署信息

- 部署形态：Next.js 15 全栈（中间件 / Server Action / SSR），不可用纯静态托管；目标平台 Vercel。
- 生产域名：`lifex.ink`、`www.lifex.ink`（DNS 在 DNSPod，解析以 Vercel Domains 指引为准）。
- 本会话未从当前环境实测生产域名可达性与 HTTPS 证书状态，发布前需在 Vercel 控制台与浏览器侧复核。
- Supabase Auth 回调：密码重置 `redirectTo` 取 `NEXT_PUBLIC_SITE_URL`；生产需在 Supabase Auth → URL 配置中加入 `https://lifex.ink/login`。

## 5. 环境变量清单

| 变量 | 暴露范围 | 说明 |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | 前端可读 | Supabase 项目地址 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 前端可读 | 公开 anon / publishable key |
| `NEXT_PUBLIC_SITE_URL` | 前端可读 | 站点对外地址，用于认证回调 |
| `SUPABASE_DB_PASSWORD` | 仅服务端 / 本地脚本 | pooler 直连密码，严禁入库 |
| `SUPABASE_SERVICE_ROLE_KEY` | 仅服务端（预留） | 当前代码未使用，禁止进前端 |
| `AI_PROVIDER` | 仅服务端 | 默认 `openai_compatible` |
| `AI_API_BASE` | 仅服务端 | 兼容端点地址 |
| `AI_API_KEY` | 仅服务端 | 模型密钥，不下发前端 |
| `AI_MODEL_PRIMARY` | 仅服务端 | 默认模型 |
| `AI_TIMEOUT_MS` | 仅服务端 | 单次调用超时，默认 20000ms |

## 6. 测试结果

### 6.1 代码检查（本会话执行）

| 检查项 | 命令 | 结果 |
| --- | --- | --- |
| TypeScript 类型检查 | `npx tsc --noEmit` | 通过，0 错误 |
| ESLint | `next lint`（`next/core-web-vitals`） | 0 warning / 0 error |
| 生产构建 | `next build` | 通过，19 个路由生成成功，无编译错误 |
| 调试残留 | 全仓扫描 `console.log/debug/warn`、`@ts-ignore`、`TODO/FIXME` | 无残留 |

### 6.2 数据库与隔离测试

| 检查项 | 结果 | 说明 |
| --- | --- | --- |
| 外键 / 级联 | 代码与迁移走查通过 | 归属级联、父子 set null、关联 set null 口径与动作实现一致 |
| RLS owner 隔离 | 历史阶段 2 已通过事务内 A/B 账号越权读 / 写 / 改 / 删校验；本会话复跑受 pooler 连接重置 / 超时阻塞，未取得新的实时证据 | 策略定义见 0001 `apply_owner_rls` 与 profiles / guides / storage 专项策略 |
| 重复提交 | 后端 RPC 行锁 + `already_done` 守卫；前端动作按钮在 pending 期间禁用 | 代码走查通过 |
| 事务 | `complete_quest` 在 PL/pgSQL 单事务内完成状态更新 → 流水 → 档案经验 → 成就解锁 | 迁移 0007 走查通过 |
| 数据完整性 | 枚举 CHECK 约束、日期格式、优先级 / 经验区间、关联归属均在动作层校验 | 代码走查通过 |
| Storage 权限 | 私有桶 + owner 策略；读取走服务端短时签名链接 | 迁移 0001 + `storage.ts` 走查通过 |

### 6.3 异常与视觉

| 场景 | 现状 |
| --- | --- |
| 断网 / DB 不可用 | 服务端装配返回 null 时页面跳登录；其余动作返回明确中文错误；全局错误边界提供重载入口 |
| AI 超时 / 限流 / 余额不足 / 格式错误 | 分类为友好提示，输入保留、可重试；未配置 key 时模块整体降级，不影响其他功能 |
| 空数据 | 各看板与洞察页有空状态 / 空列表兜底，不展示零值假图表 |
| 错误输入 | 动作层校验返回中文错误，不落库 |
| 刷新页面 | 数据由服务端重新装配，前端状态不依赖内存持久化 |
| 登录过期 | 中间件与动作双重鉴权，过期后导向登录 |
| 上传失败 | 编辑器捕获异常并提示「图片上传失败，请稍后重试」 |
| 桌面 / 平板 / 手机 | 栅格使用 `md/lg` 断点，侧边栏移动端抽屉；本会话为无头环境，未做真实多端浏览器目视 |

## 7. 已知问题

1. **注册 → 登录闭环被邮箱确认阻塞**：Supabase 项目开启了 Confirm Email，注册落库但未确认邮箱，密码登录返回 `email_not_confirmed`。代码侧已补「重发确认邮件」动作与认证错误码中文化（注册页可见重发按钮）；但**永久关闭该确认仍是平台级配置**，anon key / DB 密码 / 应用代码均无法修改，需在 Dashboard 关闭 Confirm Email，或提供 PAT 经 Management API 设置 `mailer_autoconfirm: true`。本地联调可用 `scripts/dev-bootstrap-user.mjs` / `db-confirm-user.mjs` 标记账号已确认。
2. ~~附件删除残留 Storage 对象~~ **已修复**（commit `748bbc7`）：删除 / 编辑事件、攻略时，先取旧路径再重建记录，并级联回收私有桶内附件与旧封面对象；存储删除失败仅记服务端日志、不阻断主流程。孤儿文件定时巡检仍未做。
3. ~~上传缺少客户端大小 / 类型硬校验~~ **已修复**（commit `748bbc7`）：`uploadAttachment` 前置校验类型白名单（JPG / PNG / WebP / GIF）与 5MB 上限，校验失败抛出中文提示，三个编辑器入口（事件图片、攻略封面、富文本插图）均透出错误信息。受「浏览器直传 Storage」架构限制，服务端动作拿不到文件字节，无法做服务端字节级二次校验；桶 RLS 仅允许已登录 owner 写入。
4. ~~经验等级口径表述不一致~~ **已修复**（commit `748bbc7`）：新增 `src/lib/xp.ts` 的 `levelFromXp`，技能成长记录改用统一公式 `max(1, floor(xp/100)+1)`，与 0007 RPC SQL `greatest(1, floor(xp/100)+1)` 对齐。
5. **月度回顾的「达成目标」暂记 0**：`goals` 表未记录达成时间，无法按月归属；年度回顾统计累计达成数。
6. **AI 未配置时不可用**：属预期降级；补齐 `AI_API_BASE / AI_API_KEY / AI_MODEL_PRIMARY` 后启用。
7. **无自动化测试与监控**：缺少单测 / E2E 回归网，缺少生产异常上报通道。
8. **Pooler 偶发连接重置**：本地脚本经 pooler 访问 Postgres 时偶发 `ECONNRESET` / `terminated unexpectedly`，重试可恢复；应用层 fetch 目前未做自动重试。

## 8. 后续迭代建议

1. 补齐个人档案编辑页（昵称、称号、价值观、人生愿景、细节资料）与设置偏好 / 数据导出。
2. 引入测试体系：Vitest 覆盖领域校验与聚合口径；Playwright 覆盖注册 → 引导 → 目标 / 任务 / 技能主链路，使用隔离测试账号。
3. 接入错误监控（如 Sentry 或日志平台），服务端动作与全局错误边界上报上下文，不在前端暴露堆栈。
4. 附件清理：业务对象删除时级联回收 Storage 对象（已完成）；剩余待办——增加定时孤儿文件巡检。
5. 上传前置校验：限制图片类型与大小（单图 ≤ 5MB），超限即时提示（已完成）。
6. 统一等级公式口径（已完成）；目标表补 `achieved_at` 列以支持月度目标达成统计（待办）。
7. CI 流水线提交前运行 `tsc --noEmit`、`next lint`、`next build`。
8. 生产发布前复核：Vercel 环境变量、域名证书、Supabase 回调白名单、数据库备份与恢复演练。
