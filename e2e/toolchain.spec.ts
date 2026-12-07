import { expect, test } from "@playwright/test";

// 工單 01：驗證 Playwright 能找到並執行測試（首頁煙霧測試）
test("首頁可載入並顯示標題", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("大富翁");
});
