# LifeX Phase 06 · DEPLOYMENT REPORT（部署与发布检查报告）

> 日期：2026-12-03。仓库：`SolYoung-Ai/lifex`，分支 `main`。
> 重要前置：当前生产实际形态与仓库内旧 `DEPLOY.md` 描述**不一致**（见第 7 节）。

## 1. 生产部署现状（实测）

| 项 | 实测结果 |
|---|---|
| 线上地址 | `https://lifex.ink`，HTTP/2 **200**，`server: GitHub.com` |
| 托管方式 | **GitHub Pages**（非 Vercel、非 Render），边缘节点 japaneast / nrt |
| 重定向 | `https://www.lifex.ink` → 301 `https://lifex.ink/` |
| HTTPS | 已启用；`strict-transport-security: max-age=31556952`（HSTS 开启） |
| 线上产物 | `assets/index-C-CN15Cd.js`（旧构建）；本地最新构建 `index-CmB9tyqu.js`，**本轮改动尚未上线** |
| 触发方式 | `.github/workflows/deploy-pages.yml`：push 到 `main` → Ubuntu Node 22 → `npm ci` → `npm run build` → 上传 `web/dist` 到 Pages |
| 后端 | 生产静态站**不调用 Supabase**；Next 全栈栈 `src/` 未上生产 |

## 2. 环境变量核对

### 2.1 本地 / 未入库
| 变量 | 位置 | 是否入库 | 用途 |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `.env.production.local` / `.env.local` | 否 | 云端项目 URL（静态生产不用） |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 同上 | 否 | 前端公开 anon key（静态生产不用） |
| `NEXT_PUBLIC_SITE_URL` | 同上 | 否 | 站点回调地址 |
| `SUPABASE_DB_PASSWORD` | `.env.local` | 否 | 本地迁移/QA 直连密码 |
| `SUPABASE_SERVICE_ROLE_KEY` | `.env.example` 注释项 | 否 | 服务端专用，禁止进前端 |
| `AI_API_KEY` 等 | `.env.example` 注释项；静态版由用户本机设置页填入 | 否 | AI 调用 |

- 仓库仅跟踪 `.env.example`；真实 env 未被 git 跟踪（已核对 `git ls-files | grep env` 仅 `.env.example`）。
- 静态构建产物 `web/dist/assets` 内未检出 Supabase URL / service role / 密钥。

### 2.2 Vercel 环境变量
- **当前生产不使用 Vercel**，故不存在 Vercel 项目环境变量配置项。
- 若未来回切 Next 全栈 SaaS，需在托管平台配置上表全部变量；`SUPABASE_SERVICE_ROLE_KEY` 仅服务端环境，不得标记为公开。

## 3. Supabase / Auth 回调核对

| 项 | 现状 |
|---|---|
| 项目 URL | `https://wnfpiztqweamdqvqynzv.supabase.co` |
| Auth Site URL / Redirect URLs | 旧 `DEPLOY.md` 记录为 `https://lifex.ink/**`、`https://www.lifex.ink/**`；**本轮未在 Supabase 控制台复核**（静态生产不依赖 Auth） |
| 邮箱验证 | **未关闭**；本轮未以关闭邮箱验证方式绕过登录问题 |
| 静态版账号体系 | 无注册/登录/会话；不存在 Auth 回调链路 |

## 4. 数据库迁移状态

- `supabase/migrations/` 共 **12 个 SQL**（0001–0012），已应用到真实库。
- 0009–0012 迁移文件当前为**未跟踪**状态（`??`），需在发布前纳入版本控制并核对线上库版本一致。
- 本轮 QA 仅执行只读查询与事务内回滚测试；**未对生产库运行未经验证的破坏性 SQL**。

## 5. 备份与恢复方案

### 5.1 云端 Supabase
- 仓库内**无自定义数据库备份 / 导出 / 恢复脚本**（`scripts/` 下无 backup/restore/dump）。
- 数据保护依赖 Supabase 平台自动备份策略；**备份保留期、可恢复点、恢复演练本轮均未验证**。
- 风险：若误删/损坏，恢复 RTO/RPO 不明。建议：上线 SaaS 前确认 Pro 备份保留期，做一次恢复演练，补一份定期导出脚本。

### 5.2 静态单机版
- `web/src/storage/backup.ts`：`exportData()` 导出全量 IndexedDB 为 JSON；`importData()` 导入恢复。
- 入口：设置页「数据备份」→ 导出 JSON / 导入 JSON，文件名 `lifex-backup-YYYY-MM-DD.json`。
- 限制：备份文件存用户本地，无云端同步；导入前无二次确认/版本兼容校验（见 KNOWN ISSUE）。

## 6. 构建与发布检查清单

| 检查项 | 状态 | 说明 |
|---|---|---|
| 静态构建 `npm run build` | ✅ 通过 | `tsc -b && vite build` exit 0，1.24s；无错误 |
| Vitest 单测 | ✅ 32 例全绿 | `npm run test` |
| 产物分包 | ✅ 无超 600KB 警告 chunk | 最大 react-vendor gzip 67.82KB |
| 域名解析 | ✅ 根域 + www 跳转正常 | GitHub Pages 边缘 |
| HTTPS / HSTS | ✅ 已开启 | 见第 1 节 |
| 迁移版本一致 | ⚠️ 待核对 | 0009–0012 未入库跟踪，需核对线上库应用记录 |
| 备份恢复 | ❌ 未验证 | 云端无脚本/演练；本地导出可用 |
| E2E | ❌ 未执行 | Playwright 骨架就位，未装浏览器 |
| 未提交改动 | ⚠️ 存在 | 29 modified + 36 untracked，本轮未 commit/push |

## 7. 文档滞后说明（必须修正）

仓库根 `DEPLOY.md` 仍描述**旧方案**：
- 标题「部署与域名绑定手册（Vercel）」，声称 Next.js 全栈不能用 GitHub Pages 纯静态托管；
- 含 Vercel 导入 / CLI、Vercel 自定义域名、DNSPod A 记录 `76.76.21.21`、Supabase Auth 回调配置等步骤。

**实际现状**：生产为 GitHub Pages 静态站（`web/`，单机 IndexedDB，无后端/Auth）。两份信息冲突，发布前必须二选一更新：
- 维持静态路线：重写 `DEPLOY.md` 为 GitHub Pages 流程（push main → Actions 构建 `web/dist` → Pages），删除 Vercel/Auth 回调章节；
- 回切全栈路线：在对应平台落地 Next 服务端、补齐环境变量与 Auth 回调，并重新验证 `next build`。

## 8. 当前部署状态与上线风险

- **当前线上版本**：旧静态构建，可访问；**不含本轮代码与测试改动**。
- **本轮未提交、未推送、未部署**。
- 阻断上线（多用户 SaaS）：账号链路未端到端验证；财务一致性缺陷；E2E 缺失；部署文档与现状冲突；云端备份恢复未验证。
- 静态单机形态：构建通过、本地闭环可用，但需先补全局错误边界、明示本地存储与 AI Key 直连风险，并更新部署文档后再对外。

## 9. 发布前待办（建议顺序）

1. 决策架构路线（静态单机 / 回全栈 SaaS），据此更新 `DEPLOY.md`。
2. 纳入 0009–0012 迁移与本轮源码/测试到版本控制，核对线上库版本。
3. 补齐 Playwright 依赖与浏览器，跑通核心流程 E2E。
4. 修复 KNOWN ISSUE 阻断项（错误边界、财务余额联动、头像提示）。
5. 确认 Supabase 备份保留期并做一次恢复演练。
6. 部署前在分支预发构建 → 四宽度真机核对 → 推送 main 触发 Pages → 线上冒烟。
