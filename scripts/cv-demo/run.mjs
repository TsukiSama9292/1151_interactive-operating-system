#!/usr/bin/env node
// CV 虛擬攝影機 demo — 單一入口，`pnpm run demo:cv`。
//
// 流程：
//   1. 開 App 擲骰，取得點數 D 與 localStorage 存檔（phase = MOVING）。
//   2. 用 Three.js 渲染棋子從目前格位滑到 (目前格位 + D) % 棋盤格數。
//   3. ffmpeg 產生兩段 Y4M：完整移動版與「棋子停在起點」版。
//   4. 起點版餵給假攝影機，取得乾淨的 AR 疊合＋摘要截圖（棋子未動，不會跳事件）。
//   5. 移動版餵給假攝影機，等辨識穩定後由遊戲自動移動並截圖。
//   6. 寫出 JSON；成功 exit 0，失敗 exit 1。瀏覽器階段失敗會保留 failure.png。
//
// 這支腳本不屬於 `pnpm e2e` 或 pre-commit 閘門；需要系統 ffmpeg。
// 預設不覆寫版控中的文件截圖；要更新請加 `--update-docs`。

import { chromium } from "@playwright/test";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import {
  copyFileSync,
  createReadStream,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const ROOT = resolve(HERE, "../..");
const OUT = join(HERE, "out");
const FRAMES = join(OUT, "frames");
const Y4M = join(OUT, "board.y4m");
const ORIGIN_Y4M = join(OUT, "origin.y4m");
const DOCS_SHOTS = join(ROOT, "docs/development/cv-demo");
const BOARD = JSON.parse(readFileSync(join(ROOT, "src/data/board.json"), "utf8"));
const VISION = JSON.parse(readFileSync(join(ROOT, "src/data/vision.json"), "utf8"));

const SAVE_KEY = "monopoly-ai-save-v4";
const BASE_URL = process.env.CV_DEMO_BASE_URL ?? "http://127.0.0.1:3100";
const FPS = 15;
const DURATION = 4;
const FRAME_COUNT = FPS * DURATION;
const MOVE_START = 2;
const MOVE_END = 3;
const ORIGIN_FRAMES = FPS * MOVE_START;
const OTHER_PIECES = [17, 2]; // 玩家 2、3 的展示位置（20 格版：17 在右邊、2 在下邊），避免與移動中的棋子重疊
const PLAYER_PIECES = 1 + OTHER_PIECES.length;
const EXPECTED = {
  markers: VISION.cornerIds.length + PLAYER_PIECES,
  cornerTotal: VISION.cornerIds.length,
  players: PLAYER_PIECES,
};
const EXPECTED_SUMMARY = `棋盤四角 ${EXPECTED.cornerTotal}/${EXPECTED.cornerTotal} · 代表物 ${EXPECTED.players}`;
const SHOT_FRAME = Math.min(FRAME_COUNT - 1, Math.round(MOVE_END * FPS));
// 只影響截圖：假攝影機的裝置名稱是本機檔案的完整路徑，不可留在版控圖片裡；一併隱藏 Next.js 開發圖示。
const SHOT_STYLE = ".camera-device select { color: transparent !important; } nextjs-portal { display: none !important; }";
const UPDATE_DOCS = process.argv.includes("--update-docs");
// 靜態伺服器只開放場景需要的目錄，不把整個 repo（含 .env）曝露在 loopback。
const ALLOWED_ROOTS = [
  join(ROOT, "scripts/cv-demo"),
  join(ROOT, "src/assets"),
  join(ROOT, "node_modules/three"),
];

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json; charset=utf-8",
  ".ico": "image/x-icon",
};

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

let sceneServer = null;
let devServer = null;

function killGroup(child) {
  if (!child) return;
  try {
    process.kill(-child.pid, "SIGTERM");
  } catch {
    // 程序已結束
  }
}

function cleanup() {
  killGroup(devServer);
  devServer = null;
  if (sceneServer) {
    try {
      sceneServer.close();
    } catch {
      // 已關閉
    }
    sceneServer = null;
  }
}

// Ctrl-C 也要收掉自動啟動的 dev server 與靜態伺服器。
process.once("SIGINT", () => {
  cleanup();
  process.exit(130);
});
process.once("SIGTERM", () => {
  cleanup();
  process.exit(143);
});

function preflight() {
  if (!existsSync(join(ROOT, "node_modules/@playwright/test"))) {
    throw new Error("缺少 @playwright/test；請先執行 pnpm install");
  }
  const ffmpeg = spawnSync("ffmpeg", ["-version"], { stdio: "ignore" });
  if (ffmpeg.error || ffmpeg.status !== 0) {
    throw new Error("找不到 ffmpeg；請先安裝 ffmpeg 後重試");
  }
}

async function appIsUp(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(1500) });
    return response.ok;
  } catch {
    return false;
  }
}

async function ensureApp() {
  if (await appIsUp(BASE_URL)) return null;
  if (process.env.CV_DEMO_BASE_URL) {
    throw new Error(`CV_DEMO_BASE_URL 無回應：${BASE_URL}`);
  }
  const child = spawn("pnpm", ["dev"], {
    cwd: ROOT,
    detached: true,
    stdio: ["ignore", "ignore", "inherit"],
  });
  for (let attempt = 0; attempt < 120; attempt += 1) {
    await sleep(500);
    if (await appIsUp(BASE_URL)) return child;
  }
  killGroup(child);
  throw new Error("本機 dev server 60 秒內未啟動；請先執行 pnpm dev 或設定 CV_DEMO_BASE_URL");
}

function startSceneServer() {
  const server = createServer((request, response) => {
    try {
      const url = new URL(request.url ?? "/", "http://127.0.0.1");
      const pathname = decodeURIComponent(url.pathname);
      const filePath = normalize(join(ROOT, pathname));
      // 先 normalize 再比對允許目錄，避免 `..%2f` 逃出白名單。
      const allowed = ALLOWED_ROOTS.some((root) => filePath.startsWith(root + sep));
      if (!allowed || !existsSync(filePath) || !statSync(filePath).isFile()) {
        response.writeHead(404).end("not found");
        return;
      }
      response.writeHead(200, {
        "content-type": MIME[extname(filePath)] ?? "application/octet-stream",
        "cache-control": "no-store",
      });
      createReadStream(filePath).pipe(response);
    } catch (error) {
      response.writeHead(500).end(String(error));
    }
  });
  return new Promise((done) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      done({ server, origin: `http://127.0.0.1:${port}` });
    });
  });
}

async function rollDice(browser) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  try {
    await page.goto(BASE_URL);
    // 「新遊戲」收在右上角的設定選單裡。
    await page.getByRole("button", { name: "設定" }).click();
    await page.getByRole("button", { name: "新遊戲" }).click();
    await page.waitForFunction((key) => localStorage.getItem(key) !== null, SAVE_KEY, { timeout: 15000 });
    // 新局的先手是隨機的；3D 場景裡會移動的是玩家 1 的代表物（標記 10），故固定由玩家 1 先擲骰。
    await page.evaluate((key) => {
      const saved = JSON.parse(localStorage.getItem(key));
      localStorage.setItem(key, JSON.stringify({ ...saved, turnIndex: 0 }));
    }, SAVE_KEY);
    await page.reload();
    await page.getByRole("button", { name: "擲骰" }).click();
    await page.waitForFunction(
      (key) => {
        const raw = localStorage.getItem(key);
        if (!raw) return false;
        try {
          const saved = JSON.parse(raw);
          return saved.phase === "MOVING" && Number.isInteger(saved.dice) && saved.dice >= 1;
        } catch {
          return false;
        }
      },
      SAVE_KEY,
      { timeout: 15000 }
    );
    return JSON.parse(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY));
  } finally {
    await page.close();
  }
}

async function renderFrames(browser, sceneOrigin, { from, target, ringSize }) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });
  try {
    const query = new URLSearchParams({
      from: String(from),
      target: String(target),
      size: String(ringSize),
      others: OTHER_PIECES.join(","),
      duration: String(DURATION),
      moveStart: String(MOVE_START),
      moveEnd: String(MOVE_END),
    });
    await page.goto(`${sceneOrigin}/scripts/cv-demo/scene.html?${query}`);
    await page.waitForFunction(() => window.__ready === true || window.__error, null, {
      timeout: 30000,
    });
    const sceneError = await page.evaluate(() => window.__error);
    if (sceneError) throw new Error(`3D 場景失敗：${sceneError}`);

    for (let frame = 0; frame < FRAME_COUNT; frame += 1) {
      await page.evaluate((time) => window.renderAt(time), frame / FPS);
      await page
        .locator("#scene")
        .screenshot({ path: join(FRAMES, `frame-${String(frame).padStart(3, "0")}.png`) });
    }
  } finally {
    await page.close();
  }
}

function encodeY4M(output, frameCount) {
  return new Promise((done, fail) => {
    const child = spawn("ffmpeg", [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-framerate",
      String(FPS),
      "-i",
      join(FRAMES, "frame-%03d.png"),
      "-frames:v",
      String(frameCount),
      "-pix_fmt",
      "yuv420p",
      "-f",
      "yuv4mpegpipe",
      output,
    ]);
    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", (error) => {
      fail(new Error(`找不到 ffmpeg（${error.message}）；請先安裝 ffmpeg`));
    });
    child.on("close", (code) => {
      if (code === 0) done();
      else fail(new Error(`ffmpeg 失敗（exit ${code}）：${stderr.trim()}`));
    });
  });
}

function launchFakeCamera(videoPath) {
  return chromium.launch({
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      `--use-file-for-fake-video-capture=${videoPath}`,
    ],
  });
}

async function openSavedGame(browser, save) {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1100 } });
  await context.addInitScript(
    ({ key, value }) => localStorage.setItem(key, value),
    { key: SAVE_KEY, value: JSON.stringify(save) }
  );
  const page = await context.newPage();
  const consoleErrors = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text().slice(0, 300));
  });
  page.on("pageerror", (error) => consoleErrors.push(String(error).slice(0, 300)));
  await page.goto(BASE_URL);
  return { context, page, consoleErrors };
}

async function waitForSummary(page) {
  // 等到完整摘要（標記、角標、棋子數）都符合，而不是只看到標記數就放行。
  await page.waitForFunction(
    (expected) =>
      (document.querySelector(".camera-summary")?.textContent ?? "").trim() === expected,
    EXPECTED_SUMMARY,
    { timeout: 60000 }
  );
  return (await page.locator(".camera-summary").textContent())?.trim() ?? "";
}

async function captureArOverlay(save) {
  const browser = await launchFakeCamera(ORIGIN_Y4M);
  try {
    const { context, page, consoleErrors } = await openSavedGame(browser, save);
    try {
      await page.getByRole("button", { name: "開啟相機" }).click();
      // 等「手動確認」真的可按（代表 lastDetection 已更新），且完整摘要連續 400ms 不閃回，
      // 避免截到單幀漏檢的畫面。棋子仍在起點，不會觸發移動。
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
      await page.screenshot({ path: join(OUT, "ar-overlay.png"), style: SHOT_STYLE });
      const summary = (await page.locator(".camera-summary").textContent())?.trim() ?? "";
      // 留一張沒有事件面板遮擋的 AR 疊合畫面。
      const current = JSON.parse(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY));
      return { summary, position: current.players[0].position, consoleErrors };
    } catch (error) {
      try {
        await page.screenshot({ path: join(OUT, "failure.png"), fullPage: true });
      } catch {
        // 頁面已關閉時留不到畫面，保留原始錯誤即可。
      }
      throw error;
    } finally {
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

async function verifyAutoMove(save, target) {
  const browser = await launchFakeCamera(Y4M);
  try {
    const { context, page, consoleErrors } = await openSavedGame(browser, save);
    try {
      await page.getByRole("button", { name: "開啟相機" }).click();
      const summary = await waitForSummary(page);
      await page.waitForFunction(
        ({ key, to }) => {
          const raw = localStorage.getItem(key);
          if (!raw) return false;
          try {
            return JSON.parse(raw).players[0]?.position === to;
          } catch {
            return false;
          }
        },
        { key: SAVE_KEY, to: target },
        { timeout: 60000 }
      );
      await sleep(400);
      await page.screenshot({ path: join(OUT, "after-move.png"), fullPage: true, style: SHOT_STYLE });
      const finalSave = JSON.parse(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY));
      return { summary, finalSave, consoleErrors };
    } catch (error) {
      try {
        await page.screenshot({ path: join(OUT, "failure.png"), fullPage: true });
      } catch {
        // 頁面已關閉時留不到畫面，保留原始錯誤即可。
      }
      throw error;
    } finally {
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

async function main() {
  const startedAt = Date.now();
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(FRAMES, { recursive: true });
  preflight();

  const scene = await startSceneServer();
  sceneServer = scene.server;
  const origin = scene.origin;
  devServer = await ensureApp();
  let browser = null;

  try {
    browser = await chromium.launch();
    const save = await rollDice(browser);
    const dice = save.dice;
    const from = save.players[0].position;
    if (from !== 0) {
      throw new Error(`新遊戲應從格位 0 開始，實際 ${from}；請先清除存檔後重試`);
    }
    const boardSize = save.boardSize ?? BOARD.tiles.length; // 20 格，用於移動取模
    const ringSize = BOARD.size; // 6×6 外圈，scene.js 的 ringCell 需要
    const target = (from + dice) % boardSize;
    console.log(`[1/6] 擲骰：${dice} 點，棋子格位 ${from} → ${target}`);

    await renderFrames(browser, origin, { from, target, ringSize });
    console.log(`[2/6] 3D 畫格：${FRAME_COUNT} 張（${FPS}fps、${DURATION}s、1280×720）`);

    await encodeY4M(Y4M, FRAME_COUNT);
    await encodeY4M(ORIGIN_Y4M, ORIGIN_FRAMES);
    console.log(`[3/6] Y4M：${Y4M}＋起點版 ${ORIGIN_FRAMES} 幀`);

    await browser.close();
    browser = null;

    const ar = await captureArOverlay(save);
    console.log(`[4/6] AR 摘要：${ar.summary}（棋子仍在格位 ${ar.position}）`);

    const moved = await verifyAutoMove(save, target);
    console.log(
      `[5/6] 自動移動：格位 ${from} → ${moved.finalSave.players[0].position}`
    );

    if (ar.position !== from) {
      throw new Error(`起點版不應移動棋子：預期 ${from}，實際 ${ar.position}`);
    }
    if (moved.finalSave.players[0].position !== target) {
      throw new Error(
        `自動移動未落在預期格位：預期 ${target}，實際 ${moved.finalSave.players[0].position}`
      );
    }
    const consoleErrors = [...ar.consoleErrors, ...moved.consoleErrors];
    if (consoleErrors.length > 0) {
      throw new Error(`App console 有錯誤：${consoleErrors.join(" | ")}`);
    }
    // 起點版與移動版都必須看到完整摘要；waitForSummary 已逐字比對，這裡再明確驗收一次。
    for (const [label, summary] of [
      ["起點版", ar.summary],
      ["移動版", moved.summary],
    ]) {
      if (summary !== EXPECTED_SUMMARY) {
        throw new Error(`${label}摘要不符：預期「${EXPECTED_SUMMARY}」，實際「${summary}」`);
      }
    }

    const sceneShot = join(FRAMES, `frame-${String(SHOT_FRAME).padStart(3, "0")}.png`);
    if (UPDATE_DOCS) {
      mkdirSync(DOCS_SHOTS, { recursive: true });
      copyFileSync(sceneShot, join(DOCS_SHOTS, "scene.png"));
      copyFileSync(join(OUT, "ar-overlay.png"), join(DOCS_SHOTS, "ar-overlay.png"));
      copyFileSync(join(OUT, "after-move.png"), join(DOCS_SHOTS, "after-move.png"));
    }

    const report = {
      ok: true,
      dice,
      from,
      to: moved.finalSave.players[0].position,
      summary: moved.summary,
      arSummary: ar.summary,
      detected: {
        markers: EXPECTED.markers,
        corners: `${EXPECTED.cornerTotal}/${EXPECTED.cornerTotal}`,
        players: EXPECTED.players,
      },
      elapsedMs: Date.now() - startedAt,
      screenshots: [
        "scripts/cv-demo/out/frames/frame-" + String(SHOT_FRAME).padStart(3, "0") + ".png",
        "scripts/cv-demo/out/ar-overlay.png",
        "scripts/cv-demo/out/after-move.png",
      ],
      docsUpdated: UPDATE_DOCS,
      outputs: {
        y4m: "scripts/cv-demo/out/board.y4m",
        originY4m: "scripts/cv-demo/out/origin.y4m",
        frames: FRAME_COUNT,
        fps: FPS,
        resolution: "1280x720",
      },
      consoleErrors,
    };
    writeFileSync(join(OUT, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
    console.log(`[6/6] 完成：${JSON.stringify(report)}`);
  } catch (error) {
    mkdirSync(OUT, { recursive: true });
    writeFileSync(
      join(OUT, "result.json"),
      `${JSON.stringify({ ok: false, error: String(error) }, null, 2)}\n`
    );
    throw error;
  } finally {
    if (browser) await browser.close().catch(() => {});
    cleanup();
  }
}

main().catch((error) => {
  // preflight、dev server 或靜態伺服器失敗時，也要留下可診斷的 result.json。
  try {
    mkdirSync(OUT, { recursive: true });
    writeFileSync(
      join(OUT, "result.json"),
      `${JSON.stringify({ ok: false, error: String(error) }, null, 2)}\n`
    );
  } catch {
    // 連結果都寫不出來時，至少保留 console 訊息。
  }
  console.error(`\nCV demo 失敗：${error.message}`);
  process.exit(1);
});
