#!/usr/bin/env node
import { chromium } from "@playwright/test";
const BASE = "http://127.0.0.1:3100";
const browser = await chromium.launch({
  ignoreDefaultArgs: ["--disable-gpu"],
  args: ["--use-angle=vulkan", "--enable-features=Vulkan", "--ignore-gpu-blocklist"],
});
for (const tier of ["high", "medium", "low"]) {
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("PAGEERROR", tier, String(e).slice(0, 150)));
  await page.goto(`${BASE}/?quality=${tier}&perf=1`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole("button", { name: "新遊戲" }).click();
  await page.locator(".board-stage canvas").waitFor({ state: "visible", timeout: 30000 });
  await page.waitForFunction(() => {
    const el = document.querySelector("[data-testid='board-3d']");
    return el !== null && el.getAttribute("data-assets") !== "loading";
  }, null, { timeout: 60000 });
  await page.waitForTimeout(3000);
  console.log(tier, await page.locator(".perf-overlay").textContent());
  await ctx.close();
}
await browser.close();
console.log("MEASURE2 DONE");
