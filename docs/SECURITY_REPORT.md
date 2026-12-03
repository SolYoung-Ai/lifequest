# LifeX Phase 06 · SECURITY REPORT（安全报告）

> 测试方式：Supabase Postgres 只读扫描 + A/B 双账号隔离实测（事务内断言、结束 rollback、零残留）。
> 扫描脚本：`scripts/db-0013-qa-security-scan.mjs`；隔离/越权实测：`scripts/db-0013-qa-suite.mjs`。
> 日期：2026-12-03。

## 1. 总体结论

| 维度 | 评级 | 说明 |
|---|---|---|
| 行级安全（RLS） | ✅ 良好 | 41/41 用户表开启 RLS，全部含 `auth.uid()` owner 策略 |
| 跨用户隔离 | ✅ 实测通过 | 18 张业务表跨账号读/写/改/删均被拦截 |
| 存储权限 | ✅ 良好 | 私有附件桶，owner 四向策略，签名 URL 短时有效 |
| 密钥管理 | ✅ 良好 | 无 service role / AI Key 入库；静态 bundle 无后端引用 |
| 服务端鉴权 | ✅ 模式正确 | 业务 Server Action 先 `auth.getUser()`，再查归属 |
| RPC 授权 | ⚠️ 待收紧 | 2 处函数授权/校验面需收口（第 6 节） |
| 表级直写 | ⚠️ 偏宽 | authenticated 持有 164 条表级特权（含 TRUNCATE），行级由 RLS 兜底，建议显式收回非必要直写 |

## 2. RLS 现状（只读扫描）

- **RLS_DISABLED: none** —— 41 张表全部启用 Row Level Security。
- **NO_OWNER_POLICY: none** —— 每张表都存在引用 `auth.uid()` 的归属策略。
- 归属列：`profiles` 主键为 `id`；其余私人表归属列为 `user_id`。
- 关键约束索引：
  - `achievements_user_code_uidx`：`(user_id, code)` 部分唯一索引，防重复解锁。
  - `gold_transactions`：`(user_id, idempotency_key)` 唯一，防重复入账。
  - `quest_completions`：`(quest_id, occurrence_id)` 唯一（occurrence_id 非空），周期任务防重。
  - 金额列 `numeric(18,2)`，`transactions.amount` CHECK ≥ 0；`game_wallets.balance` integer CHECK ≥ 0。

## 3. 跨用户隔离实测（A/B 双账号）

| 攻击场景 | 结果 | 证据 |
|---|---|---|
| B 读取 A 的 18 张业务表 | ✅ 拦截 | 全部返回 0 行 |
| B 向 A 名下插入财务账户 | ✅ 拒绝 | RLS 42501 权限拒绝 |
| B 更新 A 的目标 | ✅ 拦截 | rowCount=0 |
| B 删除 A 的人生事件 | ✅ 拦截 | rowCount=0 |
| B 兑换 A 名下商品/他人物品 | ✅ 拒绝 | `ITEM_NOT_FOUND` |
| B 完成 A 的任务 | ✅ 拒绝 | `QUEST_NOT_FOUND` |
| authenticated `TRUNCATE` 私人表 | ✅ 拒绝 | 实测被数据库权限拦截 |

> 说明：测试在事务 + savepoint 内隔离预期异常，结束整体 rollback；事后核对 `auth.users` 与业务表残留均为 0。

## 4. 图片 / 附件上传与读取

| 项 | 现状 |
|---|---|
| 存储桶 | `attachments`，`public=false` 私有桶 |
| 读策略 | `auth.uid() = owner` 仅本人可读 |
| 写策略 | insert with check `auth.uid() = owner` |
| 更新 / 删除 | 均按 `auth.uid() = owner` 校验 |
| 上传校验 | 前端类型白名单 + 大小限制；服务端 `src/lib/upload.ts` 兜底类型/MIME 与大小（云端 5MB） |
| 读取方式 | 服务端签发短时签名 URL，不下发永久公开地址 |
| 本地头像 | 静态版头像为 DataURL 存本机，类型前缀 `image/`、限 500KB；超限/非图片本轮已补明确错误提示（见 KNOWN ISSUE K14） |

## 5. 密钥与敏感信息泄漏检查

| 检查项 | 结果 |
|---|---|
| 仓库跟踪的 env | 仅 `.env.example`；`.env.local` / `.env.production.local` 未入库 |
| service role key | 未出现在前端源码与构建产物 |
| AI 服务端 Key | 云端 `src/server/ai/provider.ts` 仅服务端读 env，不下发浏览器 |
| 静态 bundle | `web/dist/assets` 内无 `supabase.co` / service role / 密钥引用（单机不连后端） |
| 数据库直连密码 | 仅本地 `.env.local` 的 `SUPABASE_DB_PASSWORD`，不进仓库、不进产物 |
| 本地 AI Key | 静态版由用户在设置页本机填入、浏览器直连第三方接口；**不经我方服务端**，风险口径见 KNOWN ISSUE #5 |

## 6. RPC / 函数授权清单

### 6.1 已授予 `authenticated` 的业务函数（13 个）
`claim_random_event(uuid)`、`complete_quest(uuid, text, uuid)`、`confirm_ai_draft(uuid)`、`dismiss_ai_draft(uuid)`、`dismiss_random_event(uuid)`、`ensure_player_assets(uuid)`（0013 待收回）、`evaluate_region_unlocks()`、`record_custom_achievement(text,text,text,text,text,uuid,boolean)`、`redeem_shop_item(uuid,text)`、`save_avatar(...)`、`toggle_favorite_achievement(uuid)`、`unlock_eligibility_achievements(uuid)`、`yearly_review(integer)`。

### 6.2 待收紧项（加固脚本 `0013_security_hardening.sql`，尚未 apply 生产库）

| # | 函数 | 类型 | 问题 | 处置状态 | 风险 |
|---|---|---|---|---|---|
| S1 | `ensure_player_assets(p_user uuid)` | security definer | 原授 authenticated；函数内未校验 `auth.uid() = p_user`，可为他人补空档位，不能改写已有数据 | 🟡 0013 已**收回 authenticated EXECUTE**，仅触发器/内部 definer RPC/库主调用；未在函数内加校验（避免破坏建档触发器与存量兜底） | 低 |
| S2 | `unlock_eligibility_achievements(p_user)` | security invoker | 原靠 RLS 拒绝插入他人行；入参 user 与会话一致性依赖调用方 | 🟡 0013 已重建并补 `auth.uid() is distinct from p_user` 校验，跨账号抛 42501 | 低 |
| S3 | 内部 `apply_gold_transaction` | security definer | 未授 authenticated（正确，仅 RPC 内部调用） | ✅ 维持现状，勿对外授权 | — |
| S4 | 表级直写 164 条（含 INSERT/UPDATE/DELETE/TRUNCATE） | grant | 行级由 RLS 兜底；核对 0002 未显式授予 TRUNCATE，TRUNCATE 实测已被拒 | 🟡 暂不收口：表级 DML 是 Next 服务端直写依赖；待写入收敛到受控 RPC 后再收回非必要直写 | 中低 |

## 7. Server Action 鉴权（代码检查级）

- 业务 actions（achievements / ai / archive / guides / plan / quests / skills）均先调用 `auth.getUser()`，未登录或会话失效返回错误；更新/删除前再查询记录归属。
- `src/server/auth/actions.ts` 为注册/登录动作本身，不前置 `getUser()`（合理）。
- **未在真实 HTTP 层复现登录过期、越权提交**；鉴权结论基于代码走查 + DB 层 RLS 实测。

## 8. 安全遗留与未测项

1. 账号生命周期（注册/登录/会话过期/重登）未做端到端安全验证。
2. 静态单机版无鉴权模型：IndexedDB 数据本机隔离，不存在跨用户越权，但也无访问控制——任何使用该浏览器的人可读本机数据。
3. 无速率限制/暴力破解校验的实测记录（云端 Auth 依赖 Supabase 平台策略）。
4. 输入校验在服务端收口情况：部分写路径仍经 Server Action 直写表，建议逐步收敛到受控 RPC。
5. 本轮未对生产库运行任何破坏性 SQL；未关闭邮箱验证以绕过登录。

## 9. 安全发布建议

- 发布多用户 SaaS 前必须：修 S1/S2 归属校验、收回 S4 非必要表级授权与 TRUNCATE、补齐账号链路端到端鉴权测试。
- 静态单机版对外发布需在设置页明示：数据仅存本机、无云端同步、AI Key 在浏览器直连第三方。
