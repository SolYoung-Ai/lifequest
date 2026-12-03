# LifeX Phase 01 — Modern Life Simulation Game UI 交付报告

> 范围：仅前端 UI 框架与组件重构。未改数据库结构、未删旧业务逻辑、未重写认证、未更换依赖、未部署生产。
> 技术栈保持：Vite 6 + React 19 + TypeScript strict + Tailwind 3.4 + IndexedDB（本地单机栈）。

## 1. 设计令牌与双主题

- 色板落到 CSS Variables（RGB 通道），Tailwind 令牌引用变量，深/浅双主题可切换，偏好存入 `localStorage`，默认跟随系统。
- 主色：Charcoal `#171A18` / Warm White `#F4F1E8` / Orange `#E88A43` / Forest `#758B70` / Sand `#B8A88D` / Mist `#D9D7CF` / Gold `#E5C77D`。
- 统一圆角（card 16px / button 10px）、柔和阴影、`cubic-bezier` 缓动；无廉价渐变、无重玻璃拟态、无霓虹发光、无像素描边。
- 动效全部可被 `prefers-reduced-motion` 关闭。

## 2. 改动文件列表

### 2.1 修改

| 文件 | 改动 |
|---|---|
| `web/tailwind.config.ts` | 语义色改 CSS 变量；新增 forest/sand/mist/gold/on-primary；阴影、缓动、关键帧与动效 |
| `web/src/styles/globals.css` | 深/浅主题变量、基础样式、滚动条、空态工具类、reduced-motion 兜底 |
| `web/src/main.tsx` | 挂载 `ThemeProvider` 与 `GameFeedbackProvider` |
| `web/src/lib/navigation.ts` | 四组导航（WORLD / MANAGEMENT / COLLECTION / SYSTEM），占位模块标 `soon` |
| `web/src/components/layout/app-shell.tsx` | 三栏统一外壳：固定左导航、中央内容、右侧玩家面板；移动抽屉 + 底部导航；主题切换；导航可收起 |
| `web/src/components/layout/sidebar.tsx` | 分组导航渲染、当前页高亮、折叠为图标态、Soon 标记 |
| `web/src/components/ui/button.tsx` | 主色按钮文字改用 `on-primary` 适配双主题 |
| `web/src/components/ui/progress.tsx` | 进度条去渐变，改实色 |
| `web/src/modules/home/home-board.tsx` | 重构为游戏主界面（角色卡、资产摘要、任务、目标、日历、技能、成就、动态） |
| `web/src/modules/quests/quest-board.tsx` | 完成任务后接入奖励反馈（EXP 提示、升级弹窗、成就解锁） |
| `web/src/modules/ai/ai-board.tsx` | 主色气泡文字色适配 |
| `web/src/modules/archive/archive-board.tsx` | 主色标签文字色适配 |
| `web/src/modules/onboarding/question-card.tsx` | 选项主色文字色适配 |
| `web/src/modules/onboarding/preview-summary.tsx` | 头像主色文字色适配 |
| `web/index.html` | 主题色、内联 SVG favicon |

### 2.2 新增

| 文件 | 说明 |
|---|---|
| `web/src/lib/theme.tsx` | 主题 Provider / `useTheme` |
| `web/src/components/layout/player-panel.tsx` | 右侧玩家状态面板（角色、状态条、属性、装备、最近成就、近期目标） |
| `web/src/components/game/player-header.tsx` | 玩家头部聚合组件 |
| `web/src/components/game/avatar-display.tsx` | 头像（首字/图片 + 等级角标） |
| `web/src/components/game/level-progress.tsx` | 等级经验条（真实 XP 推导） |
| `web/src/components/game/gold-balance.tsx` | 金币余额（未启用时占位，不造假） |
| `web/src/components/game/stat-bar.tsx` | HP / Energy 通用状态条 |
| `web/src/components/game/player-stats.tsx` | 属性/资产摘要网格 |
| `web/src/components/game/quest-card.tsx` | 任务卡片 |
| `web/src/components/game/goal-card.tsx` | 目标卡片（真实进度） |
| `web/src/components/game/achievement-badge.tsx` | 成就徽章（按稀有度配色、锁定态） |
| `web/src/components/game/equipment-card.tsx` | 装备槽位 |
| `web/src/components/game/inventory-slot.tsx` | 背包格子 |
| `web/src/components/game/calendar-heatmap.tsx` | 人生日历热力图 |
| `web/src/components/game/game-event-feed.tsx` | 游戏动态流 |
| `web/src/components/game/game-reward-toast.tsx` | EXP / GOLD / 成就浮动提示 |
| `web/src/components/game/level-up-dialog.tsx` | 升级弹窗（可跳过） |
| `web/src/components/game/empty-game-state.tsx` | 游戏化空状态 |
| `web/src/components/game/game-feedback.tsx` | 全局奖励反馈通道（Provider + Hook） |
| `web/src/components/game/index.ts` | 组件桶导出 |

## 3. 导航路由映射

| 分组 | 导航项 | 路由 | 状态 |
|---|---|---|---|
| WORLD | 首页 Home | `#/` | 已接入 |
| WORLD | 任务 Quests | `#/quests` | 已接入 |
| WORLD | 人生目标 Life Goals | `#/plan` | 已接入 |
| WORLD | 人生旅程 Journey | `#/archive` | 已接入 |
| WORLD | 人生攻略 Guides | `#/guides` | 已接入 |
| MANAGEMENT | 钱包 Wallet | `#/wallet` | 占位空态（Soon） |
| MANAGEMENT | 背包 Inventory | `#/inventory` | 占位空态（Soon） |
| MANAGEMENT | 商店 Shop | `#/shop` | 占位空态（Soon） |
| MANAGEMENT | 技能 Skills | `#/skills` | 已接入 |
| COLLECTION | 成就 Achievements | `#/achievements` | 已接入 |
| COLLECTION | 玩家档案 Player Profile | `#/profile` | 已接入 |
| COLLECTION | 人生地图 Life Map | `#/insights` | 已接入 |
| SYSTEM | AI 助手 AI Guide | `#/ai` | 已接入 |
| SYSTEM | 设置 Settings | `#/settings` | 已接入 |

## 4. 验收结果

| 检查项 | 结果 |
|---|---|
| TypeScript（`tsc -b`） | 通过，无错误 |
| 生产构建（`vite build`） | 通过，无报错 |
| 浏览器控制台 | 无 error（favicon 404 已消除） |
| 现有路由可达 | 首页 / 任务 / 人生地图 / 设置 / 钱包占位 实测可达 |
| 双主题 | 浅色、深色切换正常，对比清晰 |
| 横向溢出 | 内容区 `min-w-0`，实测设置页 `scrollWidth = innerWidth`，无横向滚动 |
| 现有业务功能 | 任务列表/筛选/空态、设置表单、洞察空态、档案等保持可用 |
| 虚假数据 | 钱包 / HP / Energy / 装备 / 背包 / 商店无真实数据源，均以空态或占位呈现，未伪造数值 |
| 动效 | 完成任务 EXP 提示、升级弹窗、成就徽章反馈；支持 `prefers-reduced-motion` |

## 5. 边界与后续

- 钱包、背包、商店、HP、Energy、装备外观尚无数据模型（对应 Phase 01 之后的经济/物品阶段），当前组件为受控占位，待数据层就位后接入真实值。
- 桌面三栏（左导航 + 中央 + 右栏）在窄视口下折叠为抽屉 + 底部导航；宽屏三栏布局已按 `lg/xl` 断点实现，建议在桌面宽屏复核一次视觉间距。
- 未执行：提交推送、部署生产、数据库改动、依赖升级、认证改动。
