import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright 配置（E2E 骨架）。依赖 @playwright/test 未在本轮安装，
 * 接入可用浏览器环境后：npm i -D @playwright/test && npx playwright install chromium。
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "on-first-retry",
  },
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --port 4173 --strictPort",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: true,
    timeout: 120000,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
