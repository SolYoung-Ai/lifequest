# LIFEQUEST 部署与域名绑定手册

> 应用为 Next.js 全栈（中间件 / Server Action / SSR），**不能**用 GitHub Pages 纯静态托管，需部署到支持 Node SSR 的平台。
> 生产域名：`lifex.ink`（含 `www.lifex.ink`），DNS 托管在 DNSPod。

## 1. 部署到 SSR 托管平台

### 方案 A：IGA Pages（本机已装 `iga` CLI）

```bash
# 1. 登录火山引擎账号（首次需要授权）
iga login

# 2. 在项目根目录构建并部署
iga pages deploy --name lifequest

# 3. 查看部署预览地址
iga pages preview
```

### 方案 B：Vercel（备选）

导入 GitHub 仓库 `SolYoung-Ai/lifequest`，框架自动识别 Next.js；构建命令 `next build`，输出目录默认。

## 2. 在托管平台绑定自定义域名

部署成功后，在托管平台的域名设置中添加：

- `lifex.ink`
- `www.lifex.ink`

等待平台签发 TLS 证书（通常几分钟到几十分钟）。

## 3. DNSPod 解析记录（域名解析控制台）

拿到托管平台分配的目标主机名（CNAME）或 IP（A 记录）后，在 DNSPod 为 `lifex.ink` 添加：

| 主机记录 | 记录类型 | 记录值 | 说明 |
|---|---|---|---|
| `@` | CNAME（或 A） | `<托管平台目标主机名>`（或 `<托管 IP>`） | 根域指向站点 |
| `www` | CNAME | `<托管平台目标主机名>` | www 子域指向站点 |

> 当前 `lifex.ink` 仅有 NS 记录，A/CNAME 为空，待目标地址确定后按上表填写。

## 4. Supabase Auth 回调配置

进入 Supabase 项目 → Authentication → URL Configuration：

- **Site URL**：`https://lifex.ink`
- **Redirect URLs** 允许列表：
  - `https://lifex.ink/**`
  - `https://www.lifex.ink/**`

## 5. 生产环境变量（在托管平台配置，不进仓库）

| 变量 | 值 |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 项目地址 `https://wnfpiztqweamdqvqynzv.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 前端公开 anon / publishable key |
| `NEXT_PUBLIC_SITE_URL` | `https://lifex.ink` |

> `SUPABASE_SERVICE_ROLE_KEY` 仅可在受信任服务端环境使用，禁止写入前端、禁止提交仓库。

## 6. 上线验收

1. 访问 `https://lifex.ink` 与 `https://www.lifex.ink`，页面正常加载且证书有效。
2. 未登录访问 `/app` 应跳转到 `/login`（中间件守卫）。
3. 注册 → 登录 → 引导 → `/app` 全流程可用。
4. 生产环境变量在托管平台控制台复查，确认无 Service Role Key 出现在前端 bundle。

## 当前状态（阶段 2 收尾）

- 已验证：19 张表 / RLS / 私有桶 / 角色授权落地；数据库层跨账号隔离 8/8 通过；`next build` 通过；未登录访问 `/app` 被守卫重定向到 `/login`。
- 待真实环境联调：注册→邮箱确认→登录→引导→主页；附件私有桶带签名 URL 访问。
- 本地注册受 Supabase 免费档发信限流（`over_email_send_rate_limit`）与邮箱确认开关限制，端到端登录需在可正常发信或关闭邮箱确认的环境复测。
