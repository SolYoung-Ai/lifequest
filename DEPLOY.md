# LIFEQUEST 部署与域名绑定手册（Vercel）

> 应用为 Next.js 全栈（中间件 / Server Action / SSR），**不能**用 GitHub Pages 纯静态托管。
> 生产域名：`lifex.ink`（含 `www.lifex.ink`），DNS 托管在 DNSPod。
> 代码已确认 Vercel 就绪：`next build` 通过，`src/` 无 Node 专用依赖（`pg`/脚本仅本地迁移用，不进运行时）。

## 1. 部署到 Vercel

### 方式一：控制台导入（推荐）

1. 打开 https://vercel.com/new ，用 GitHub 账号登录。
2. 导入仓库 `SolYoung-Ai/lifequest`。
3. Framework Preset 自动识别为 **Next.js**；Build Command 默认 `next build`，Output 目录留空即可。
4. 在 Environment Variables 填入第 5 节变量后点击 Deploy。

### 方式二：Vercel CLI

```bash
npm i -g vercel
vercel login        # 浏览器授权
vercel --prod       # 首次按提示关联项目
```

## 2. 在 Vercel 绑定自定义域名

进入 Project → **Settings → Domains**，依次添加：

- `lifex.ink`
- `www.lifex.ink`

Vercel 会自动签发 TLS 证书（通常几分钟）。

## 3. DNSPod 解析记录

在 DNSPod 为 `lifex.ink` 添加以下记录（Vercel 标准指引；以 Vercel Domains 页面给出的目标为准）：

| 主机记录 | 记录类型 | 记录值 | 说明 |
|---|---|---|---|
| `@` | A | `76.76.21.21` | 根域指向 Vercel |
| `www` | CNAME | `cname.vercel-dns.com` | www 子域指向 Vercel |

> 当前 `lifex.ink` 仅有 NS 记录，A/CNAME 为空；解析生效后回到 Vercel Domains 等待状态变为已配置/证书有效。

## 4. Supabase Auth 回调配置

进入 Supabase 项目 → Authentication → URL Configuration：

- **Site URL**：`https://lifex.ink`
- **Redirect URLs** 允许列表：
  - `https://lifex.ink/**`
  - `https://www.lifex.ink/**`

## 5. 生产环境变量（Vercel 项目环境变量，不进仓库）

| 变量 | 值 |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://wnfpiztqweamdqvqynzv.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 前端公开 anon / publishable key（见本地 `.env.local`） |
| `NEXT_PUBLIC_SITE_URL` | `https://lifex.ink` |

> `SUPABASE_SERVICE_ROLE_KEY` 仅可在受信任服务端环境使用，禁止写入前端、禁止提交仓库。

## 6. 上线验收

1. 访问 `https://lifex.ink` 与 `https://www.lifex.ink`，页面正常加载且证书有效。
2. 未登录访问 `/app` 应跳转到 `/login`（中间件守卫）。
3. 注册 → 邮箱确认 → 登录 → 引导 → `/app` 全流程可用。
4. 在浏览器网络面板确认前端 bundle 不含 Service Role Key。

## 当前状态（阶段 2 收尾）

- 已验证：19 张表 / RLS / 私有桶 / 角色授权落地；数据库层跨账号隔离 8/8 通过；`next build` 通过；未登录访问 `/app` 被守卫重定向到 `/login`。
- 待真实环境联调：注册→邮箱确认→登录→引导→主页；附件私有桶带签名 URL 访问。
- 本地注册受 Supabase 免费档发信限流（`over_email_send_rate_limit`，429）与邮箱确认开关限制，端到端登录需在可正常发信或关闭邮箱确认的环境复测。
