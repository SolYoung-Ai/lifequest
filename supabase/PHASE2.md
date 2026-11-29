# LIFEQUEST 阶段 2 — Supabase 集成、认证与隐私隔离

> 本阶段交付：数据库迁移、RLS 策略、认证流程、环境变量说明。
> 线上真实联调与跨账号越权测试需要可用的 Supabase 项目凭据，当前环境未提供，相关项见文末「待验证清单」。

## 1. 数据库 ER 关系图

```
auth.users 1 ──── 1 profiles
                    ├── 1 : 1 personal_details
                    ├── 1 : 1 user_settings
                    ├── 1 : N onboarding_sessions 1 : N onboarding_answers
                    ├── 1 : N personality_profiles
                    ├── 1 : N goals ──< goals (parent_goal_id 自关联)
                    │         └── N : N goals（goal_relations）
                    ├── 1 : N skills ──< skills（parent_skill_id 自关联）
                    │         ├── N : N skills（skill_relations）
                    │         └── 1 : N skill_records
                    ├── 1 : N quests ──N : 1 skills（可空）/ goals（可空）
                    ├── 1 : N achievements
                    ├── 1 : N life_events
                    ├── 1 : N entity_relations
                    ├── 1 : N xp_transactions
                    ├── 1 : N attachments
                    └── 1 : N ai_records

guides: created_by ──> profiles.id；system_template 对所有已认证用户可读，private 仅本人
```

### 表清单与归属字段

| 表 | 归属主键 / 外键 | 说明 |
|---|---|---|
| `profiles` | `id` → auth.users.id | 档案，1:1 |
| `personal_details` | `user_id` → profiles.id | 个人详情，1:1 |
| `onboarding_sessions` | `user_id` → profiles.id | 引导会话 |
| `onboarding_answers` | `session_id` → sessions.id，`user_id` → profiles.id | 引导答案 |
| `personality_profiles` | `user_id` → profiles.id | 性格画像 |
| `goals` | `user_id`；`parent_goal_id` 自关联 | 人生目标 |
| `goal_relations` | `user_id`；双向 goal 外键 | 目标关系 |
| `skills` | `user_id`；`parent_skill_id` 自关联 | 技能节点 |
| `skill_relations` | `user_id`；双向 skill 外键 | 技能关系 |
| `skill_records` | `user_id`；`skill_id` → skills.id | 技能变动记录 |
| `quests` | `user_id`；`skill_id`/`goal_id` 可空外键 | 任务 |
| `achievements` | `user_id`；多态 `source_type/source_id` | 成就 |
| `life_events` | `user_id` | 人生存档事件 |
| `guides` | `created_by` → profiles.id；`slug` 唯一 | 攻略 |
| `entity_relations` | `user_id`；多态来源/目标 | 通用实体关系 |
| `xp_transactions` | `user_id`；多态 ref | 经验流水 |
| `user_settings` | `user_id` 1:1 → profiles.id | 设置 |
| `attachments` | `user_id`；多态 owner | 附件记录 |
| `ai_records` | `user_id` | AI 调用留痕 |

每张业务表均含：`id`（uuid PK）、`created_at`、`updated_at`、`status`；关键关系均建外键约束。

## 2. 迁移文件

- `supabase/migrations/0001_core_schema.sql`
  - 建表、自关联与交叉外键
  - `updated_at` 自动维护触发器
  - 新用户注册自动创建 `profiles` 与 `user_settings`
  - 全部 RLS 策略
  - 私有附件桶 `attachments` 及访问策略
- `supabase/migrations/0002_rls_grants.sql`
  - 为 `authenticated` 角色授予 public 表 DML 与序列权限，并设置后续表默认授权
  - 说明：RLS 负责行级归属过滤，角色表级 GRANT 是放行前置；`anon` 不授予私人表 DML
- `supabase/migrations/0003_signup_trigger_definer.sql`
  - 建档触发器 `handle_new_user` 改为 `SECURITY DEFINER`，避免 GoTrue 受限角色插入
    `profiles/user_settings` 时被 RLS 拦截，修复注册时报 “Database error saving new user”

> 表结构只通过迁移文件版本化管理；不在控制台手动补建不可追踪的结构。

### 本地迁移与校验脚本（不进入前端 bundle）

| 脚本 | 作用 |
|---|---|
| `scripts/db-check.mjs` | 校验 pooler 连通性与数据库版本 |
| `scripts/apply-migration.mjs <file.sql>` | 应用指定迁移文件 |
| `scripts/db-inspect.mjs` / `scripts/db-verify.mjs` | 列出表、RLS 开关、策略数量、私有桶 |
| `scripts/rls-isolation-test.mjs` | 事务内构造 A/B 两账号做跨账号越权隔离测试，结束回滚不留数据 |

## 3. RLS 与隐私隔离

### 私人表（本人读写）
`profiles / personal_details / onboarding_sessions / onboarding_answers / personality_profiles / goals / goal_relations / skills / skill_relations / skill_records / quests / achievements / life_events / entity_relations / xp_transactions / attachments / ai_records / user_settings`

- 通用策略：`auth.uid() = user_id` 方可 select / insert / update / delete。
- `profiles` 以 `auth.uid() = id` 判断归属（主键即用户 id）。

### 攻略表 `guides`
- `private`：仅 `created_by = auth.uid()` 可读写。
- `system_template`：所有已认证用户可读，仅服务端/管理员可写。

### Storage
- 桶 `attachments` 设为 **私有**（`public = false`）。
- 对象策略：仅所有者可读 / 写 / 更新 / 删除；访问通过带签名 URL 的短时授权。

### 服务端兜底
- Server Action / Route Handler 写入前再次校验当前用户与资源归属。
- 数据库错误直接向上返回明确提示，不吞错。

## 4. 认证流程

```
注册 /register
  └─ signupAction → supabase.auth.signUp（邮箱/密码/昵称）
       └─ 触发器自动建 profiles + user_settings → 跳 /onboarding

登录 /login
  └─ loginAction → signInWithPassword → 会话 Cookie → 中间件校验 → /app

退出 /app/settings
  └─ logoutAction → signOut → 清除会话 → /login

重置密码 /reset-password
  └─ resetPasswordAction → resetPasswordForEmail（回调地址见环境变量）

引导门禁
  中间件 middleware.ts：
    未登录访问 /app/*        → /login
    已登录但未完成引导       → /onboarding
    已完成引导访问登录/注册/引导 → /app
```

- 会话持久化：`@supabase/ssr` 基于 Cookie，服务端与浏览器客户端分离。
- 防重复提交：表单 `useTransition` + 按钮 loading 禁用；写入失败返回明确错误文案。

## 5. 环境变量说明

| 变量 | 用途 | 暴露范围 |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 项目地址 | 前端可读（公开） |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 匿名公钥 | 前端可读（公开，受 RLS 约束） |
| `NEXT_PUBLIC_SITE_URL` | 密码重置回调等站点地址 | 前端可读 |
| `SUPABASE_SERVICE_ROLE_KEY` | 服务端提权操作 | **严禁**进入前端、**严禁**提交仓库、**严禁**作为普通前端请求密钥 |

`.env.example` 已列出占位；`.env.local` 在 `.gitignore` 中，不会被提交。

## 6. 安全测试状态

### 已完成（数据库层 RLS 隔离）

通过 `scripts/rls-isolation-test.mjs` 在事务内构造账号 A/B，播种 A 的目标/技能/任务/档案，切换为 B 的认证身份后逐项校验，**8/8 通过**，结束回滚不污染线上库：

| 测试项 | 预期 | 结果 |
|---|---|---|
| B 能读到自己的档案（正向对照） | 可见 | ✅ count=1 |
| B 读不到 A 的档案 | RLS 拦截 | ✅ count=0 |
| B 读不到 A 的目标 | RLS 拦截 | ✅ count=0 |
| B 读不到 A 的技能 | RLS 拦截 | ✅ count=0 |
| B 读不到 A 的任务 | RLS 拦截 | ✅ count=0 |
| B 不能把数据写到 A 名下 | 写入策略拒绝 | ✅ 被拒绝 |
| B 改不了 A 的目标 | 更新策略拦截 | ✅ rows=0 |
| B 删不掉 A 的目标 | 删除策略拦截 | ✅ rows=0 |

### 本地端到端联调（已走通）

本地 `next dev` + 内置浏览器实测：

| 环节 | 预期 | 结果 |
|---|---|---|
| 未登录访问 `/app/*` | 重定向 `/login` | ✅ 守卫生效 |
| 注册 | 建 auth 用户 + 触发器建档/设置 | ✅ 账号与 `profiles` 落库 |
| 无会话提交引导 | 返回明确错误、不吞错 | ✅ 提示“登录状态已失效” |
| 登录 | 写会话 Cookie | ✅ 进入引导门禁 |
| 未完成引导访问 `/app` | 重定向 `/onboarding` | ✅ 守卫生效 |
| 完成引导 | 会话→答案→档案状态落库 | ✅ 1 条会话 + 3 条答案，档案 `onboarding_completed=true` |
| 退出登录 | 清除会话回 `/login` | ✅ 已验证 |

### 仍待线上联调

| 测试项 | 预期 | 当前状态 |
|---|---|---|
| 双账号经 REST/API 互查对方攻略 | RLS 拦截 | 策略已落地，待真实会话联调 |
| 私有桶附件跨账号访问 | 桶私有 + 对象策略 | 策略已落地，待带签名 URL 联调 |

### 代码审计与构建

| 测试项 | 预期 | 结果 |
|---|---|---|
| 前端不持有 Service Role Key | 代码审计已确认 | ✅ `src/` 内无 service_role/secret 引用 |
| 构建 / 类型检查 | 通过 | ✅ `next build` 通过（18 页 + 中间件） |

## 7. 域名与上线部署（待办）

- 规划域名：`lifex.ink`（apex）+ `www.lifex.ink`。
- 本应用为 Next.js 全栈（中间件 / Server Action / SSR），**不能部署到 GitHub Pages 纯静态托管**，需要支持 Node SSR 的托管目标。
- 上线链路：① 把应用部署到托管平台并拿到平台默认访问地址；② 在托管平台绑定自定义域名 `lifex.ink`；③ 在 DNSPod 配置解析（apex 用 A 记录、www 用 CNAME 指向托管回源地址）；④ 平台签发/绑定证书；⑤ Supabase Auth 后台把 `https://lifex.ink` 加入允许的回调站点。
- 生产环境变量需在托管平台配置：`NEXT_PUBLIC_SUPABASE_URL`、`NEXT_PUBLIC_SUPABASE_ANON_KEY`、`NEXT_PUBLIC_SITE_URL=https://lifex.ink`；`SUPABASE_DB_PASSWORD` 仅本地迁移使用，不进入部署环境。

**浏览器实测补充**
- 中间件守卫已在本地浏览器验证：未登录访问 `/app` 被重定向到 `/login`。
- 本地注册被 Supabase 免费档发信限流（`over_email_send_rate_limit`，429）与邮箱确认开关拦截，暂未跑通真实「注册→确认→登录→引导→主页」链路；需在可正常发信的环境，或临时关闭邮箱确认后复测。

**遗留说明**：数据库层越权隔离已验证通过；端到端双账号 REST 联调与附件签名 URL 访问，需在浏览器真实登录流程中补充。引导落库（会话→答案→档案）目前为顺序写入，未包数据库事务，后续可改为 RPC 事务函数以保证一致性。部署与域名绑定步骤见根目录 `DEPLOY.md`。
