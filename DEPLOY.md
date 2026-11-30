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

---

## 7. 大陆访问问题与境外节点部署（免备案）

### 7.1 现象与根因

- `lifex.ink` 从大陆直连时好时坏、经常超时；实测同网络下 GitHub Pages 5/5 通（0.9–1.3s），Vercel `76.76.21.21` 5/5 全超时，路由在国际出口后被丢包。
- **根因是 Vercel 出口线路被限流，不是域名没备案。** 备案法规只强制「服务器放在大陆境内」；境外机房的网站不备案也能被大陆访问。
- 后端 Supabase（新加坡）本机直连约 1s 可达，暂保留不动；前端迁出 Vercel 即可。

### 7.2 部署形态前提

- 应用为 Next.js 全栈（中间件 + Server Action + SSR），必须有 Node 运行时，不能纯静态托管。
- `next.config.ts` 已开启 `output: "standalone"`，构建产物在 `.next/standalone/`，可在任意境外 Linux 主机或容器内以 `node server.js` 运行。
- 本地已冒烟验证：standalone 进程启动后首页 / 登录页均 200。

### 7.3 已弃用：Zeabur

Zeabur 官方公告：2026/12/1 起共享集群服务暂停、专用服务器按到期日陆续关闭，**2026/12/31 全部停止运营**，且已停止新购服务器与域名。本项目未在 Zeabur 上创建过资源，无需迁移备份；不要再选用该平台。

### 7.4 路线 A（备选探路）：海外托管平台·新加坡节点

> 仅做大陆可达性探路：先拿平台二级域名实测，稳定再谈绑域名；免费档会休眠，不保证生产稳定。均**无香港节点**，仍跨国际骨干，与 Vercel 同一条风险链路。

**首选 Render（新加坡，免费档，公共仓库直连）——已落地探路**

- 前置：本机已装 Render CLI（`brew install render`）；登录用 `render login`（浏览器授权），或在 Dashboard → Account Settings → API Keys 生成 `rnd_` 开头的 API Key，导出 `RENDER_API_KEY` 供非交互调用。CLI 调用需走本机代理（直连 DNS 解析 api.render.com 超时）。
- 已创建服务：
  - 服务 ID `srv-dc6ortp5efls73ad3390`，控制台 https://dashboard.render.com/web/srv-dc6ortp5efls73ad3390
  - 临时地址 `https://lifequest-p20f.onrender.com`；区域 `singapore`；套餐 `free`；运行时 `node`；分支 `main`；自动部署 `commit`。
  - Build Command：`npm install && npm run build`；Start Command：`npm run start`。
  - 运行时变量已在服务 Variables 配置（`NEXT_PUBLIC_SUPABASE_URL`、`NEXT_PUBLIC_SUPABASE_ANON_KEY`、`NEXT_PUBLIC_SITE_URL`）。
- 复现创建（仓库已是 PUBLIC，CLI 直连 GitHub）：

```bash
render services create \
  --name lifequest \
  --type web_service \
  --repo https://github.com/SolYoung-Ai/lifequest.git \
  --branch main \
  --runtime node \
  --region singapore \
  --plan free \
  --build-command "npm install && npm run build" \
  --start-command "npm run start" \
  --auto-deploy \
  --env-var NEXT_PUBLIC_SITE_URL=https://lifex.ink \
  --confirm -o json
```

> 注意：构建命令不能用 `npm ci`。本机生成的 `package-lock.json` 只含 macOS 平台的 sharp 可选二进制，Linux 上 `npm ci` 会因缺 `@img/sharp-linuxmusl-x64` 等可选包严格报错；改用 `npm install` 在构建期补齐即可。`Dockerfile` 的依赖阶段同样已改为 `npm install`。

**探路实测（杭州本机，关闭本机代理直连）**

- 首页 10/10 返回 200，总耗时 0.82–3.44s（连接 0.15–1.16s，TLS 0.30–1.90s）；`/login` 200（1.10s），`/app` 307 跳登录（1.64s）；首页标题与渲染正常。
- 对照：同网络 GitHub Pages 5/5 通（0.9–1.3s），Vercel `76.76.21.21` 5/5 全超时。Render 边缘经 Cloudflare CDN（`216.24.57.16/18`），大陆直连可达，但延迟偏高、有抖动；单地点样本不能代表全国运营商。
- 免费实例 15 分钟无流量休眠、冷启动约 1 分钟；首次访问可能偏慢。

**备选**：Railway（亚太仅新加坡；Free $1/月额度、5–10 分钟休眠，免费档无自定义域名，30 天 $5 试用）；Fly.io（新加坡，无免费档）。

### 7.5 路线 B（推荐）：香港轻量服务器自建（最可控）

选机要点（免备案前提下离大陆最近、回程线路可控）：

- 线路优先 **CN2 / BGP 优质回程**，晚高峰更稳；不要只看标称带宽。
- 腾讯云 HK：入门型 2C2G 虽便宜，但官方明确提示「入门型不保障内地—香港跨境公网质量，可能较大延迟和丢包」；跨境要求高选**锐驰型**（200Mbps 无限流量）。阿里云 HK CN2/BGP 同档可作备选。
- 配置下限 2C2G；Next standalone 进程内存上限在 PM2 配置中设为 512M，2G 内存留有余量。

产物与配置：

- `Dockerfile`：多阶段构建，运行 standalone 产物（容器方式）。
- `deploy/ecosystem.config.cjs`：PM2 进程配置（非容器方式）。
- `deploy/nginx.conf`：Nginx 反代到 `127.0.0.1:3000`。

非容器方式在服务器上：

```bash
git pull
npm install
npm run build
mkdir -p /app/lifequest
cp -r .next/standalone/* /app/lifequest/
cp -r .next/static /app/lifequest/.next/static
cp -r public /app/lifequest/
# 先导出 7.5 环境变量（或写入 /app/lifequest/.env 后由进程加载）
pm2 start deploy/ecosystem.config.cjs
pm2 save && pm2 startup
```

容器方式：

```bash
docker build -t lifequest .
docker run -d --name lifequest -p 3000:3000 --env-file .env.production --restart always lifequest
```

HTTPS：Nginx 段见 `deploy/nginx.conf`，证书用 certbot 申请 Let's Encrypt；或改用 Caddy 自动签发续期。

### 7.6 运行时环境变量（任一平台都要配）

| 变量 | 值 |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://wnfpiztqweamdqvqynzv.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 前端公开 anon key（见本地 `.env.local`，勿提交仓库） |
| `NEXT_PUBLIC_SITE_URL` | `https://lifex.ink` |

> `SUPABASE_DB_PASSWORD` 仅本地迁移脚本使用，不进生产运行时；AI_* 未配置时 AI 模块自动降级，不影响核心功能。

### 7.7 域名与备案说明

- 境外主机（香港 / 海外）绑定自有域名**不强制 ICP 备案**；在 DNSPod 把 `@`、`www` 的 A 记录指向新主机 IP 即可，HTTPS 用 Let's Encrypt / 平台托管证书。
- 若日后迁回大陆境内节点，绑定自有域名才必须完成 ICP 备案。
- 国内 PaaS 的默认/预览域名（厂商已备案）仅适合测试：IGA 预览链 3 小时过期，CloudBase 默认域名带合规提醒中间页并有流量风控，不能作为正式对外入口。
