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
| `www` | A | `76.76.21.21` | www 子域指向 Vercel（备选：CNAME `cname.vercel-dns.com`） |

> 实测落地：`@` 与 `www` 均为 A 记录指向 `76.76.21.21`（Anycast），功能与 CNAME 等价。解析生效后回到 Vercel Domains 等待状态变为已配置/证书有效；根域会 308 跳转到 `www.lifex.ink`。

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

## 当前状态（部署上线）

**已上线**

- Vercel 项目 `lifequest`（账号 `solyoung-ai`）首次生产部署成功；默认地址 `https://lifequest-theta-eight.vercel.app`。
- 自定义域名 `lifex.ink` / `www.lifex.ink` 已绑定并在浏览器验收通过：首页、登录页正常加载，HTTPS 证书有效；未登录访问 `/app` 被中间件重定向到 `/login`。
- Supabase Auth 已配置：Site URL `https://lifex.ink`；Redirect URLs 允许 `https://lifex.ink/**`、`https://www.lifex.ink/**`。
- DNS：DNSPod 已加 `@` 与 `www` 两条 A 记录 → `76.76.21.21`；权威 NS 已回包。

**已验证（数据库/前端骨架）**

- 19 张表 / RLS / 私有桶 / 角色授权落地；数据库层跨账号隔离 8/8 通过；`next build` 通过。

**待真实环境复测**

- 注册 → 邮箱确认 → 登录 → 引导 → `/app` 全流程；附件私有桶带签名 URL 访问。
- 本地注册受 Supabase 免费档发信限流（`over_email_send_rate_limit`，429）与邮箱确认开关限制，端到端登录需在可正常发信或关闭邮箱确认的环境复测。
- 备注：本机 curl 直连 Vercel 边缘（含默认 vercel.app）存在出口超时，属本地网络链路现象；浏览器经内置浏览器链路访问正常。
