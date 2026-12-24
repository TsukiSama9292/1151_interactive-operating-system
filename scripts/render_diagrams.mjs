// 把 docs/design 的心智圖、架構圖與兩種玩法圖（HTML＋CSS）輸出成 PNG，並同步企劃書用圖。
// 用法：node scripts/render_diagrams.mjs（需先 pnpm exec playwright install chromium）
// 加 --wide <資料夾>：另外輸出簡報用的橫式圖到指定資料夾。
import { copyFileSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const design = join(root, "docs/design");
const wideAt = process.argv.indexOf("--wide");
const wideDir = wideAt > 0 ? process.argv[wideAt + 1] : null;
if (wideAt > 0 && !wideDir) throw new Error("--wide 需要指定輸出資料夾");

const jobs = [
  { html: "mindmap.html", png: join(design, "mindmap.png"), asset: "image1.png" },
  { html: "architecture.html", png: join(design, "architecture.png"), asset: "image2.png" },
  // 只給企劃書用，沒有橫式版本，也不另外留一份 PNG 在 docs/design。
  { html: "modes.html", png: join(root, "docs/proposal/assets/image4.png"), portraitOnly: true },
];

const browser = await chromium.launch();
async function render(html, png, query = "") {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1400 }, deviceScaleFactor: 2 });
  await page.goto(pathToFileURL(join(design, html)).href + query);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(100);
  // 文字被裁切就停止，避免輸出缺字的圖。
  const clipped = await page.evaluate(() =>
    [...document.querySelectorAll(".leaf, .branch, .card, .chip")]
      .filter((el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)
      .map((el) => el.textContent.trim()));
  if (clipped.length > 0) throw new Error(`${html}${query} 文字超出外框：${clipped.join("、")}`);
  await page.locator(".canvas").screenshot({ path: png });
  await page.close();
  console.log(`已產出：${png}`);
}
try {
  for (const job of jobs) {
    await render(job.html, job.png);
    if (job.asset) copyFileSync(job.png, join(root, "docs/proposal/assets", job.asset));
    if (wideDir && !job.portraitOnly) {
      mkdirSync(wideDir, { recursive: true });
      await render(job.html, join(wideDir, job.html.replace(".html", ".png")), "?wide");
    }
  }
} finally {
  await browser.close();
}
