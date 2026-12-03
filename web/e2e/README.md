# E2E 测试说明（骨架，待浏览器环境执行）

## 现状

- 单元测试：`vitest run` 已在本轮跑通（32 个纯逻辑用例，见 `src/**/*.test.ts`）。
- 数据库业务测试：仓库根 `scripts/db-0009-*.mjs`、`db-0010-*.mjs`、`db-0011-*.mjs`、`db-0012-*.mjs`、`db-0013-qa-suite.mjs`，直连真实 Supabase 库断言，结束 rollback 不留残留。
- E2E：`e2e/core-flows.spec.ts` 为骨架，**本轮未安装 `@playwright/test`、未下载浏览器二进制、未实际执行**。原因：当前执行环境内置浏览器的写交互/导航被隔离（RESOURCE_QUARANTINED），且纯静态单机版无登录后端，E2E 主要覆盖页面可达、关键元素渲染与视口无横向溢出。

## 接入步骤（在具备图形浏览器的环境）

```bash
cd web
npm i -D @playwright/test
npx playwright install chromium
npm run build
npm run test:e2e
```

## 覆盖范围（骨架声明）

- 首页 / 世界地图 / 钱包 / 目标 / 商店 页面可达与关键文案渲染。
- 视口 390 / 768 / 1280 / 1440 px 首页无横向滚动溢出。
- 后续可补：创建目标→创建任务→完成任务→获得 XP/GOLD→兑换商品 的完整单机闭环（操作 IndexedDB）。
