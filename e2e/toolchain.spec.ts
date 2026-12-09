import { expect, test, type Page } from "@playwright/test";

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

// 工單 01／06：驗證 Playwright 能載入並推進流程，不只是檢查元素存在。
test("首頁工具鏈：標題、擲骰與存檔流程", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("大富翁");

  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const roll = page.getByRole("button", { name: "擲骰" });
  await expect(roll).toBeEnabled();
  await roll.click();
  await expect(roll).toBeDisabled();
  expect(await page.evaluate(() => !!localStorage.getItem("monopoly-ai-save-v2"))).toBe(true);
  expect(errors).toEqual([]);
});
