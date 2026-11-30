# LIFEQUEST

**Personal Life Operating System** — 帮助用户认识自己、规划人生、发展技能、完成挑战、记录经历并积累人生经验的个人操作系统。

> **阶段 5 已完成**：INSIGHTS 人生洞察（基于真实库聚合经验 / 等级 / 目标 / 技能 / 成就 / 任务 / 事件统计，近 6 个月成长趋势、技能成长趋势、目标完成情况与月度 / 年度回顾，无数据展示空状态）与 AI GUIDE（统一 Provider 适配层、四类 AI 能力、服务端执行、最小化数据授权、结构校验、草稿确认后落库、故障优雅降级）；阶段 4D 完成 GUIDES 人生攻略与 ARCHIVE 人生存档，阶段 4C 完成 QUESTS / ACHIEVEMENTS / XP 体系，阶段 4B 完成 SKILLS 技能树，阶段 4A 完成 HOME 控制台与 PLAN 四级目标，阶段 3 完成人生初始化引导，阶段 2 落地认证 / 迁移 / RLS / 私有桶，阶段 1 提供前端骨架与设计系统。

## 技术栈

- Next.js 15（App Router）+ React 19 + TypeScript（strict）
- Tailwind CSS 3（设计令牌集中在 `tailwind.config.ts`）
- Lucide Icons
- TipTap（富文本攻略编辑器）；图表 / 流程等依赖在后续阶段按需引入

## 快速启动

```bash
# 安装依赖
npm install

# 本地开发
npm run dev

# 生产构建
npm run build

# 运行构建产物
npm run start
```

环境变量示例见 `.env.example`。本地迁移/校验脚本直连 Postgres 使用 `scripts/` 下工具，不进入前端 bundle。

## 数据库与安全

- 表结构、外键、触发器、RLS 策略、私有桶均通过 `supabase/migrations/` 版本化管理，不在控制台手建。
- 本地隔离测试：`node scripts/rls-isolation-test.mjs`（事务内造 A/B 两账号验证跨账号越权，结束回滚）。
- 前端只持有公开 anon key；Service Role Key 严禁进入前端与仓库。
- 本地联调账号：项目默认开启邮箱确认，注册后需确认邮箱才能登录。开发环境可一键建号并标记已确认：
  `node scripts/dev-bootstrap-user.mjs <email> [password] [name]`，随后在 `/login` 登录联调。该脚本仅本地使用，不进入生产放行路径。

## 部署与域名

本应用为 Next.js 全栈（中间件 / Server Action / SSR），不能使用 GitHub Pages 纯静态托管。生产部署到 Vercel，绑定 `lifex.ink` 与 `www.lifex.ink`，再到 DNSPod 配置解析并等待证书签发；最后把 `https://lifex.ink` 加入 Supabase Auth 允许回调站点。完整步骤见根目录 [`DEPLOY.md`](./DEPLOY.md)。

## 路由清单

| 路由 | 模块 | 说明 |
|---|---|---|
| `/` | 落地页 | 产品介绍与入口 |
| `/login` | 认证 | 登录骨架 |
| `/register` | 认证 | 注册骨架 |
| `/onboarding` | 引导 | 自适应人生问答交互骨架 |
| `/app` | HOME | 人生控制台：真实档案 / 等级经验 / 人生阶段 / 主线目标 / 进行中任务 / 技能 / 成就 / 事件 / 快捷入口 |
| `/app/profile` | PROFILE | 个人档案（占位） |
| `/app/plan` | PLAN | 四级目标：愿景 → 长期 → 里程碑 → 行动，支持创建 / 编辑 / 删除 / 关联与真实进度 |
| `/app/skills` | SKILLS | XYFlow 技能树：节点 / 连线 / 折叠 / 拖拽缩放、详情面板、成长记录、父子与前置关系 |
| `/app/quests` | QUESTS | 五类任务：主线 / 支线 / 日常 / 限时挑战 / 人生 Boss；创建编辑删除、完成凭证、单事务完成流程 |
| `/app/achievements` | ACHIEVEMENTS | 成就墙：预设与自定义成就、稀有度、解锁时间、图片、关联事件；最近经验流水 |
| `/app/guides` | GUIDES | 人生攻略：TipTap 富文本、适用场景 / 核心内容 / 步骤 / 踩坑 / 总结 / 资源、标签分类、草稿与发布、关联目标技能任务成就事件 |
| `/app/archive` | ARCHIVE | 人生存档：时间线事件、分类、发生时间、文字记录、图片附件、关联对象；按年份 / 月份 / 类型筛选 |
| `/app/insights` | INSIGHTS | 人生洞察：真实库聚合指标、目标完成情况、技能状态分布、近 6 个月经验 / 技能成长趋势、月度与年度回顾 |
| `/app/ai-guide` | AI GUIDE | AI 助手：画像解释 / 目标拆解 / 技能建议 / 攻略整理；输出为草稿，确认后经既有动作落库；Provider 按环境变量切换，故障不影响其他模块 |
| `/app/settings` | SETTINGS | 系统设置（占位） |

## 设计系统

**气质关键词**：Minimal / Editorial / Premium / Personal / Intelligent。不使用廉价游戏化元素、大面积渐变、发光、玻璃拟态或彩色卡片堆砌。

### 颜色令牌

| 角色 | 名称 | 色值 |
|---|---|---|
| 背景 | `background` | `#F7F6F2` 暖白 |
| 表面 | `surface` | `#FFFFFF` |
| 主文字 | `ink` | `#20201E` 炭黑 |
| 次要文字 | `muted` | `#858585` |
| 边框 | `line` | `#E6E3DB` 低对比暖灰 |
| 强调 | `accent` | `#D97736` 深橙 |
| 辅助绿 | `sage` | `#748A72` |
| 辅助灰蓝 | `bluegray` | `#9AA7B0` |
| 辅助浅棕 | `brown` | `#B8A48C` |

### 形状与字体

- 圆角：`sm 6 / md 10 / lg 14 / xl 20`（px）
- 字体：系统无衬线栈（含 PingFang SC / 微软雅黑回退）
- 间距、阴影在 `tailwind.config.ts` 内集中定义

### 基础组件

`Button / Card / Dialog / Input / Badge / Progress / EmptyState`，统一位于 `src/components/ui/`；页面与业务组件只组合复用，不在页面内复制重复样式。

## 目录结构（阶段 1）

```
src/
├── app/                  # 路由层（落地、认证、引导、应用内各模块）
├── components/
│   ├── ui/               # 基础可复用组件
│   ├── layout/           # 外壳、侧边栏、顶栏、页头、模块骨架
│   └── features/home/    # 首页各模块组件
├── lib/                  # 工具函数、导航配置、隔离的预览数据
└── app/globals.css       # 全局基础样式与令牌引用
```
