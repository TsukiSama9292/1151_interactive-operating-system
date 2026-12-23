// Playwright E2E：列印素材頁（工單 10）
import { expect, test } from "@playwright/test";

test("列印素材頁：主畫面可進入，四張展開圖與 30 張 GPU 完整呈現", async ({ page }) => {
  await page.goto("/");
  const settings = page.getByRole("button", { name: "設定" });
  await expect(settings).toBeVisible();
  await settings.click();
  const link = page.getByRole("link", { name: "列印素材" });
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/\/print$/);
  await expect(page.getByRole("heading", { level: 1, name: "列印素材" })).toBeVisible();

  const nets = page.locator("svg[data-piece-number]");
  await expect(nets).toHaveCount(4);
  const markerIds = await nets.evaluateAll((elements) =>
    elements.map((element) => element.getAttribute("data-marker-id"))
  );
  expect(markerIds).toEqual(["10", "11", "12", "13"]);
  await expect(page.locator("[data-gpu-index]")).toHaveCount(30);
  await expect(page.getByRole("link", { name: "回到遊戲" })).toHaveAttribute("href", "/");
});

test("列印素材頁在 1024×768 不橫向溢出，列印媒體只留素材", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/print");

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  const sheetsFit = await page.locator("svg[data-piece-number], svg[data-gpu-sheet]").evaluateAll((elements) =>
    elements.every((element) => {
      const rect = element.getBoundingClientRect();
      const parent = element.parentElement?.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && !!parent && rect.width <= parent.width + 1;
    })
  );
  expect(sheetsFit).toBe(true);

  // 30 張晶片都必須在整版 viewBox 內，避免右欄被裁掉。
  const chipsFit = await page.locator("svg[data-gpu-sheet]").evaluate((svg) => {
    const sheet = svg.getBoundingClientRect();
    return Array.from(svg.querySelectorAll("[data-gpu-index]")).every((chip) => {
      const rect = chip.getBoundingClientRect();
      return (
        rect.left >= sheet.left - 1 &&
        rect.right <= sheet.right + 1 &&
        rect.top >= sheet.top - 1 &&
        rect.bottom <= sheet.bottom + 1
      );
    });
  });
  expect(chipsFit).toBe(true);

  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".print-actions")).toBeHidden();
  await expect(page.locator("svg[data-piece-number]").first()).toBeVisible();
  await expect(page.locator("svg[data-gpu-sheet]")).toBeVisible();

  // 省紙排版：四張展開圖同頁（彼此不換頁），整區結束才換頁；棋盤地圖、展開圖、GPU 紙片共 3 頁。
  const nets = page.locator(".print-sheet-grid > .print-sheet");
  await expect(nets).toHaveCount(4);
  for (const net of await nets.all()) {
    await expect(net).toHaveCSS("break-after", "auto");
  }
  await expect(page.locator(".print-section:has(> .print-sheet-grid)")).toHaveCSS("break-after", "page");
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)).toHaveLength(3);
});
