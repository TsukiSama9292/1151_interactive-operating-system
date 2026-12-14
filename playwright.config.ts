import { defineConfig, devices } from "@playwright/test";

// 本機 dev 固定 3100；要對容器驗證時用 E2E_BASE_URL=http://127.0.0.1:48080。
const DEV_ORIGIN = "http://127.0.0.1:3100";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  reporter: "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? DEV_ORIGIN,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // 指向容器時不需要本機 dev server；只有測本機模式才啟動它。
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "pnpm dev",
        url: DEV_ORIGIN,
        reuseExistingServer: true,
        timeout: 120_000,
      },
});
