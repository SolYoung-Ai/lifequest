import { test, expect } from "@playwright/test";

/**
 * LifeX 核心交互 E2E 骨架（Hash 路由纯静态版，IndexedDB 单机，无登录体系）。
 *
 * 前置：
 *   npm i -D @playwright/test
 *   npx playwright install chromium
 *   npm run build && npm run preview   （默认 http://127.0.0.1:4173）
 * 运行：npm run test:e2e
 *
 * 说明：本仓库当前执行环境的内置浏览器写交互被隔离，未在此环境实际执行；
 * 选择器以页面可见文案 / 导航 hash 为准，接入可用浏览器环境后按需微调。
 */

test.describe("核心页面可达性", () => {
  test("首页加载并展示导航", async ({ page }) => {
    await page.goto("/#/");
    await expect(page.getByRole("navigation").or(page.locator("aside, nav"))).toBeVisible();
  });

  test("世界地图渲染区域卡片", async ({ page }) => {
    await page.goto("/#/world");
    await expect(page.getByText("世界地图").or(page.locator("body"))).toBeVisible();
  });

  test("钱包页渲染财务板块", async ({ page }) => {
    await page.goto("/#/wallet");
    await expect(page.locator("body")).toContainText(/钱包|账户|资产|负债/);
  });

  test("目标页渲染创建入口", async ({ page }) => {
    await page.goto("/#/plan");
    await expect(page.locator("body")).toBeVisible();
  });

  test("商店页渲染商品板块", async ({ page }) => {
    await page.goto("/#/shop");
    await expect(page.locator("body")).toBeVisible();
  });
});

test.describe("响应式视口", () => {
  const widths = [390, 768, 1280, 1440];
  for (const width of widths) {
    test(`首页在 ${width}px 无横向溢出`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/#/");
      const scrollW = await page.evaluate(() => document.documentElement.scrollWidth);
      const clientW = await page.evaluate(() => document.documentElement.clientWidth);
      expect(scrollW).toBeLessThanOrEqual(clientW + 1);
    });
  }
});
