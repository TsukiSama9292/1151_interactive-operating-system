#!/usr/bin/env node
// 驗收截圖產生器 — 1600×1000 與 1024×768 各四張。
//
// 前置：
//   1. `pnpm dev`（或設定 E2E_BASE_URL）
//   2. `pnpm run demo:cv` 先產生 scripts/cv-demo/out/origin.y4m（相機 AR 用）
//
// 執行：`pnpm run acceptance:shots`
// 產出：docs/development/acceptance/{main,quiz,ar,print}-{1600x1000,1024x768}.png
//
// 這支腳本不屬於 `pnpm e2e` 或 pre-commit 閘門：它需要 dev server、ffmpeg
// 產生的假攝影機影片，而且會覆寫版控中的驗收截圖。

import { chromium } from "@playwright/test";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const GPU_TOTAL = JSON.parse(readFileSync("src/data/config.json", "utf8")).gpuTotal;

const BASE = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3100";
const OUT = "docs/development/acceptance";
const KEY = "monopoly-ai-save-v4";
const CAMERA_FILE = join(process.cwd(), "scripts/cv-demo/out/origin.y4m");
const EXPECTED_SUMMARY = "棋盤四角 4/4 · 代表物 3";
// 只影響截圖：假攝影機的裝置名稱是本機檔案的完整路徑，不可留在版控圖片裡；一併隱藏 Next.js 開發圖示。
const SHOT_STYLE = ".camera-device select { color: transparent !important; } nextjs-portal { display: none !important; }";
const VIEWPORTS = [
  { width: 1600, height: 1000, tag: "1600x1000" },
  { width: 1024, height: 768, tag: "1024x768" },
];

function player(id, name, gpu, position) {
  return {
    id,
    name,
    gpu,
    position,
    skipTurns: 0,
    stats: { correct: 0, wrong: 0, topics: {}, wrongIds: [], attempts: [], wagers: { double: 0, correct: 0, wrong: 0 } },
  };
}

// 與 e2e/game-flow.spec.ts 的 seedState 相同形狀：rngSeed 42／rngIndex 14
// 讓第一次擲骰固定為 1，代表物自動走到格 1（題目・基礎）。
function seedState(phase, dice) {
  const players = [
    player("p1", "玩家 1", 3, 0),
    player("p2", "玩家 2", 3, 0),
    player("p3", "玩家 3", 3, 0),
  ];
  return {
    phase,
    players,
    bank: GPU_TOTAL - players.reduce((sum, item) => sum + item.gpu, 0),
    turnIndex: 0,
    turnSeq: 0,
    dice,
    rngSeed: 42,
    rngIndex: 14,
    usedQuestions: [],
    deckState: { chance: [], fate: [] },
    pending: null,
    banner: null,
    log: [],
    winnerIds: [],
    boardSize: 20,
    savedAt: Date.now(),
  };
}

// 驗收圖代表實機 GPU 的預設畫質（high）：無 GPU 環境下未指定畫質會自動降級，
// 故 main/quiz 明確帶 ?quality=high；等待時間需涵蓋 HDRI 的 PMREM 轉換（閒置執行）。
const HIGH_URL = `${BASE}/?quality=high`;

async function seed(page, state, url = BASE) {
  await page.goto(url);
  await page.evaluate(({ key, value }) => localStorage.setItem(key, value), {
    key: KEY,
    value: JSON.stringify(state),
  });
  await page.reload();
}

async function shot(page, name) {
  await page.screenshot({ path: join(OUT, `${name}.png`), style: SHOT_STYLE });
}

async function waitAssetsSettled(page) {
  await page.waitForFunction(() => {
    const stage = document.querySelector("[data-testid='board-3d']");
    return stage !== null && stage.getAttribute("data-assets") !== "loading";
  }, null, { timeout: 60000 });
}

async function mainView(page, tag) {
  await page.goto(HIGH_URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  // 「新遊戲」收在右上角的設定選單裡。
  await page.getByRole("button", { name: "設定" }).click();
  await page.getByRole("button", { name: "新遊戲" }).click();
  await page.locator(".board-stage canvas").waitFor({ state: "visible", timeout: 20000 });
  await waitAssetsSettled(page);
  await page.waitForTimeout(800);
  await shot(page, `main-${tag}`);
}

async function quizView(page, tag) {
  await seed(page, seedState("WAIT_ROLL", 0), HIGH_URL);
  await waitAssetsSettled(page);
  await page.getByRole("button", { name: "擲骰" }).click();
  await page.getByRole("dialog").waitFor({ state: "visible", timeout: 20000 });
  await page.waitForTimeout(2500);
  await shot(page, `quiz-${tag}`);
}

async function printView(page, tag) {
  await page.goto(`${BASE}/print`);
  await page.getByRole("heading", { level: 1, name: "列印素材" }).waitFor({ timeout: 20000 });
  await page.waitForTimeout(400);
  await shot(page, `print-${tag}`);
}

async function captureAr(page, tag) {
  await seed(page, seedState("MOVING", 5));
  await page.getByRole("button", { name: "開啟相機" }).click();
  // 等「手動確認」真的可按（代表 lastDetection 已更新），且完整摘要連續 400ms
  // 不閃回，避免截到單幀漏檢的畫面。
  await page.waitForFunction(
    ({ expected, hold }) => {
      const text = (document.querySelector(".camera-summary")?.textContent ?? "").trim();
      const button = [...document.querySelectorAll("button")].find(
        (item) => item.textContent?.trim() === "手動確認"
      );
      const ready =
        text === expected && button instanceof HTMLButtonElement && !button.disabled;
      const state = (window.__arShotState ??= { since: 0 });
      if (!ready) {
        state.since = 0;
        return false;
      }
      if (!state.since) state.since = performance.now();
      return performance.now() - state.since >= hold;
    },
    { expected: EXPECTED_SUMMARY, hold: 400 },
    { timeout: 60000 }
  );
  await shot(page, `ar-${tag}`);
}

async function main() {
  if (!existsSync(CAMERA_FILE)) {
    throw new Error(`缺少假攝影機影片 ${CAMERA_FILE}；請先執行 pnpm run demo:cv`);
  }
  const response = await fetch(BASE).catch(() => null);
  if (!response?.ok) {
    throw new Error(`dev server 無回應：${BASE}；請先執行 pnpm dev`);
  }
  mkdirSync(OUT, { recursive: true });

  const browser = await chromium.launch();
  try {
    for (const { width, height, tag } of VIEWPORTS) {
      const context = await browser.newContext({ viewport: { width, height } });
      const page = await context.newPage();
      await mainView(page, tag);
      await quizView(page, tag);
      await printView(page, tag);
      await context.close();
      console.log(`[shots] ${tag} main/quiz/print`);
    }
  } finally {
    await browser.close();
  }

  const cameraBrowser = await chromium.launch({
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      `--use-file-for-fake-video-capture=${CAMERA_FILE}`,
    ],
  });
  try {
    for (const { width, height, tag } of VIEWPORTS) {
      const context = await cameraBrowser.newContext({ viewport: { width, height } });
      const page = await context.newPage();
      await captureAr(page, tag);
      await context.close();
      console.log(`[shots] ${tag} camera AR`);
    }
  } finally {
    await cameraBrowser.close();
  }
}

main().catch((error) => {
  console.error(`驗收截圖失敗：${error.message}`);
  process.exit(1);
});
