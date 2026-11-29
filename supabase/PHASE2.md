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

> 表结构只通过迁移文件版本化管理；不在控制台手动补建不可追踪的结构。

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

| 测试项 | 预期 | 当前状态 |
|---|---|---|
| 用户 A 不能读取用户 B 的档案 | RLS 拦截 | 待线上联调验证 |
| 用户 A 不能读取用户 B 的技能 | RLS 拦截 | 待线上联调验证 |
| 用户 A 不能读取用户 B 的任务 | RLS 拦截 | 待线上联调验证 |
| 用户 A 不能读取用户 B 的攻略 | RLS 拦截 | 待线上联调验证 |
| 用户 A 不能访问用户 B 的附件 | 私有桶 + 策略 | 待线上联调验证 |
| 前端不持有 Service Role Key | 代码审计已确认 | ✅ 代码层面无此引用 |
| 构建 / 类型检查 | 通过 | ✅ `next build` 通过 |

**阻塞说明**：跨账号越权测试必须在真实 Supabase 项目上执行（注册两个账号、互查对方数据）。当前环境未提供项目 URL 与 anon key，也未安装 Supabase CLI / 本地 Docker，因此无法产出线上安全测试结果。按阶段要求，**在完成真实数据安全测试前，不进入下一阶段（业务页面落地）**。
