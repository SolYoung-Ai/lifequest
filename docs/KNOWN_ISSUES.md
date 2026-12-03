# LifeX Phase 06 · KNOWN ISSUES（已知问题与限制）

> 日期：2026-12-03。分级：**阻断**（阻塞发布）/ **高**（上线前应修）/ **中**（计划内处理）/ **低**（体验或后续优化）。
> 本清单如实记录，不做粉饰；"证据"指可复核的代码位置或测试脚本。

## 一、阻断 / 高优先级

### K1【阻断·SaaS】财务账户余额不随流水联动，转账无双边记账
- **模块**：钱包 / 财务（云端 `finance_accounts/finance_transactions`；本地 `web/src/storage/services.ts`、`web/src/lib/wallet/`）。
- **现象**：`finance_accounts.balance` 为开户/编辑时录入的静态值；新增/删除/编辑收支与转账流水后，**不回写账户余额**。`transfer` 类型流水可落库，但无目标账户字段、无双边记账；本地 `monthlySummary` 只计 income/expense，transfer 不计入收支净额。
- **影响**：账户余额与真实流水可能不一致；转账后两边账户都不增减；净资产对账户余额的依赖存在口径偏差。
- **建议**：明确财务口径后，在服务端/RPC 收口：收支按账户联动余额，转账做双边借记/贷记并记录转出/转入账户；本地层同步规则。产品需先拍板余额计算口径。

### K2【高】无全局 React ErrorBoundary —— ✅ 本轮已修复
- **模块**：`web/src/components/error-boundary.tsx`、`web/src/main.tsx`。
- **原现象**：仅有路由级 Suspense fallback，无全局错误边界；任一组件运行时抛错可能整页白屏。
- **修复**：根挂载处包裹 `ErrorBoundary`，捕获子树渲染异常，提供「重试 / 返回首页」兜底；错误信息在控制台留痕，不接远端上报。
- **验证**：`npm run build` exit 0；Vitest 37 例全绿。
- **遗留**：未接错误上报/监控；边界内仍依赖用户手动重试。

### K3【高·测试】E2E 未执行，真机核心交互未闭环
- **模块**：`web/e2e/`、`web/playwright.config.ts`。
- **现象**：Playwright 骨架（config + `core-flows.spec.ts` + README）就位，但**未安装 `@playwright/test` 与浏览器二进制，本轮未跑任何 E2E**；内置浏览器写交互/导航被环境隔离（RESOURCE_QUARANTINED），真机点按（事件领取、草稿确认、兑换、导入备份）与四宽度截图均未完成。
- **影响**：关键交互只经过纯函数单测与 DB 层断言，未在真实浏览器链路验证。
- **建议**：安装依赖与浏览器，在可交互环境跑通核心流程；补齐 390/768/1280/1440 截图核对。

### K4【高·安全】两个 RPC 的入参与会话归属校验不足 —— 🟡 加固脚本已落库，待上生产
- **模块**：Supabase RPC（详见 `SECURITY_REPORT.md` 第 6.2 节 S1/S2）。
- **原现象**：`ensure_player_assets(p_user uuid)` 为 security definer 且授 authenticated，函数内未校验 `auth.uid() = p_user`，可为他人补空档位；`unlock_eligibility_achievements(p_user)` 为 invoker，归属一致性依赖调用方与 RLS。
- **已落地**：`supabase/migrations/0013_security_hardening.sql`——
  - `unlock_eligibility_achievements` 重建并补 `auth.uid() is distinct from p_user` 校验，跨账号调用抛 42501；
  - `ensure_player_assets` 收回 authenticated 的 EXECUTE 授权，仅触发器/内部 definer RPC/库主调用。
- **待办**：该 migration **尚未 apply 到生产库**；需在可验证环境跑通回归（重点：建档触发器、`complete_quest` 内部成就解锁不被校验阻断）后，再随发布上库。
- **影响**：低危越权面（不能改写已有数据），但不符合最小权限。

## 二、中优先级

### K5【中·安全】表级直写授权偏宽（含 TRUNCATE）—— 🟡 已评估，暂不收口
- **现象**：information_schema 显示 authenticated 持有 **164 条**表级特权（INSERT/UPDATE/DELETE/TRUNCATE）；行级由 RLS 兜底，TRUNCATE 实测被数据库拒绝。
- **评估结论**：核对 `0002_rls_grants.sql`，仅显式授予 `select/insert/update/delete`，**未显式 grant TRUNCATE**；TRUNCATE 既已被数据库拒绝，无需额外收回。表级 DML 是 Next 服务端 supabase-js 直写所依赖，本轮维持，避免破坏既有 SaaS 写入路径。
- **后续建议**：回切全栈并把写入收敛到受控 RPC / Server Action 后，再收回非必要表级直写。

### K6【中】多币种不做汇率折算
- **现象**：按币种独立展示与汇总，无汇率服务，跨币种净资产不可比。
- **说明**：当前为设计口径；若产品要求合并净资产，需接入汇率源与折算策略。

### K7【中】财务写入无幂等键 / 并发事务收口
- **现象**：云端财务表无幂等键；重复提交、并发编辑依赖前端与单用户场景，未做服务端防重与行锁（游戏金币侧已有行锁与幂等键，财务侧未对齐）。
- **建议**：财务写路径补幂等键与事务/行锁。

### K8【中】无自动重试、无断网监听 —— 🟡 部分修复
- **已修复**：`AppShell` 接入 `online/offline` 监听，离线时顶部显示提示条（数据仅存本机、联网功能暂不可用）。
- **仍未做**：表单与 AI 失败仅给文案提示，**无自动重试**；关键写操作的手动/自动重试机制待补。
- **说明**：单机本地库不依赖网络，AI 请求除外；AI 已有 20s 超时与错误分类降级。

### K9【中】长列表无虚拟滚动
- **现象**：列表直接渲染全量数据，无虚拟滚动；当前数据量小，大数据量性能未压测。
- **建议**：数据量增长后引入虚拟列表。

### K10【中】部署文档与实际形态冲突
- **现象**：根 `DEPLOY.md` 仍写 Vercel + Next 全栈 + Supabase Auth 回调 + DNSPod A 记录；实际生产为 GitHub Pages 静态站（`web/`，无后端/Auth）。
- **建议**：发布前按最终架构路线重写文档（见 `DEPLOYMENT_REPORT.md` 第 7 节）。

### K11【中】云端备份无脚本、无恢复演练
- **现象**：仓库无 DB 备份/导出/恢复脚本；依赖 Supabase 平台自动备份，保留期与可恢复点未验证，未做恢复演练。
- **建议**：确认平台备份策略，补定期导出脚本并演练一次恢复；明确 RTO/RPO。

### K12【中】静态版 AI Key 浏览器直连第三方
- **现象**：单机版 AI Key 由用户在本机设置页填入，浏览器直连 OpenAI 兼容接口，不经我方服务端；"Key 仅服务端使用"的约束只在回切云端 SaaS 路线时成立。
- **风险**：Key 暴露在用户浏览器侧；需在设置页明确告知。
- **建议**：明示风险；若需保护 Key，回切服务端代理调用。

## 三、低优先级 / 后续优化

### K13【低】奖励规则金币数值口径未定
- **现象**：云端 `reward_rules` 现状 `quest_easy` gold=5，`quest_normal/hard`=0；`xp_reward` 全 0。等级/金币数值需产品确认。
- **建议**：产品拍板难度—奖励曲线后统一配置。

### K14【低】头像图片校验静默失败 —— ✅ 本轮已修复
- **位置**：`web/src/modules/profile/profile-board.tsx`。
- **原现象**：非 `image/*` 或超过 500KB 时直接 `return`，无错误提示。
- **修复**：分别提示"仅支持图片文件"与"图片不能超过 500KB，请压缩后再上传"，错误以 `text-down` 展示。

### K15【低】本地备份导入缺二次确认 / 版本兼容校验 —— ✅ 本轮已修复
- **位置**：`web/src/storage/backup.ts`、`web/src/modules/settings/settings-board.tsx`。
- **原现象**：导入 JSON 直接覆盖 IndexedDB；无确认、无版本号校验，损坏/旧版本文件可能覆盖现有数据。
- **修复**：
  - 导出包带 `meta { app, formatVersion, exportedAt }` + `data` 结构；`parseBackup` 校验对象类型、归属应用、各表字段为数组，兼容旧版纯表结构格式。
  - 导入前 `confirm()` 二次确认；失败按错误信息分级提示（错误色/成功色）。
  - 新增 `backup.test.ts` 5 例覆盖新格式/旧格式/非对象/非 LifeX/损坏字段。
- **遗留**：导入仍为整库覆盖、无逐表合并；无备份文件版本升级迁移逻辑（当前 formatVersion=1）。

### K16【低·环境限制】本轮真机验证受隔离限制
- **现象**：内置浏览器写交互/导航/evaluate 被 RESOURCE_QUARANTINED 隔离；本轮闭环由云端真实库断言 + 本地同规则复用 + 构建 exit 0 背书，未在可交互浏览器复现全部点按流程。
- **建议**：在具备浏览器自动化的环境补齐 E2E 与真机截图。

## 四、明确未做 / 未改动的事项

- 未关闭邮箱验证以绕过登录问题；未对生产库运行未经验证的破坏性 SQL。
- 本轮未 commit、未推送、未部署；线上仍为旧构建。
- 未新增功能（本阶段为 QA / 发布评审阶段）。
- Tauri 桌面打包（任务 #67）长期后置，不在本轮范围。
