#!/usr/bin/env node
// 本機開發伺服器入口：固定 3100，並處理同專案的 dev lock。
//
// Next.js 16 的 dev server 以「專案目錄」為單位上鎖（.next/dev/lock），
// 同一個目錄同時只能有一個 next dev，跟埠號無關。直接重跑 next dev 時，
// Next 會先探測埠、自動跳號，最後才讀到 lock 並 exit 1；那個埠號訊息
// 容易讓人誤判成埠衝突。這支腳本先檢查 lock，再決定要重用、重啟或啟動。
//
// 用法：
//   pnpm dev                  啟動（已有健康的 dev server 時直接提示）
//   pnpm dev:restart          停止既有 dev server 後重新啟動
//   pnpm dev:stop             只停止既有 dev server
//   DEV_PORT=3101 pnpm dev    臨時換埠（Playwright 需搭配 E2E_BASE_URL）

import { execFileSync, spawn } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { createServer } from "node:net";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const LOCK_PATH = resolve(ROOT, ".next/dev/lock");
const NEXT_BIN = resolve(ROOT, "node_modules/next/dist/bin/next");
const DEFAULT_PORT = 3100;
const PORT = Number(process.env.DEV_PORT ?? DEFAULT_PORT);
const MODE = process.argv.includes("--restart")
  ? "restart"
  : process.argv.includes("--stop")
    ? "stop"
    : "start";

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

function say(message) {
  console.log(`[dev] ${message}`);
}

function fail(message) {
  console.error(`[dev] ${message}`);
  process.exit(1);
}

function isAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
}

function readLock() {
  if (!existsSync(LOCK_PATH)) return null;
  try {
    const data = JSON.parse(readFileSync(LOCK_PATH, "utf8"));
    return Number.isInteger(data.pid) && data.pid > 0 ? data : null;
  } catch {
    return null;
  }
}

function commandOf(pid) {
  try {
    return readFileSync(`/proc/${pid}/cmdline`, "utf8").replaceAll("\0", " ").trim();
  } catch {
    try {
      return execFileSync("ps", ["-p", String(pid), "-o", "command="], {
        encoding: "utf8",
      }).trim();
    } catch {
      return "";
    }
  }
}

function isProjectDevServer(pid) {
  if (!isAlive(pid)) return false;
  // lock 記的是 next-server 的 PID，不是 next dev CLI 的 PID。
  if (!/next(-server)?/i.test(commandOf(pid))) return false;
  if (process.platform !== "linux") return true;
  try {
    return realpathSync(`/proc/${pid}/cwd`) === realpathSync(ROOT);
  } catch {
    // 讀不到 cwd（權限或核心設定）就不自動殺，交給使用者判斷。
    return false;
  }
}

async function isUp(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(1500) });
    return response.ok;
  } catch {
    return false;
  }
}

function isPortFree(port) {
  return new Promise((done) => {
    const server = createServer();
    server.once("error", () => done(false));
    server.once("listening", () => server.close(() => done(true)));
    server.listen(port, "0.0.0.0");
  });
}

function start() {
  if (!existsSync(NEXT_BIN)) {
    fail("找不到 Next.js；請先執行 pnpm install。");
  }
  say(`啟動 Next.js dev server：http://localhost:${PORT}`);
  const child = spawn(process.execPath, [NEXT_BIN, "dev", "-p", String(PORT)], {
    cwd: ROOT,
    stdio: "inherit",
    env: { ...process.env, PORT: String(PORT) },
  });
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => {
      try {
        child.kill(signal);
      } catch {
        // 子程序已結束
      }
    });
  }
  child.once("error", (error) => {
    fail(`無法啟動 Next.js：${error.message}`);
  });
  child.once("exit", (code, signal) => {
    process.exit(code ?? (signal ? 1 : 0));
  });
}

async function stop() {
  const lock = readLock();
  if (!lock) {
    say("沒有執行中的 dev server。");
    return;
  }
  if (!isAlive(lock.pid)) {
    say(`dev lock 指向的 PID ${lock.pid} 已結束，無需停止。`);
    return;
  }
  if (!isProjectDevServer(lock.pid)) {
    fail(
      `dev lock 指向 PID ${lock.pid}，但無法確認是本專案的 Next dev。` +
        `請先確認該程序，必要時 kill ${lock.pid}，或刪除 ${LOCK_PATH} 後重試。`
    );
  }
  say(`停止 dev server（PID ${lock.pid}）…`);
  try {
    process.kill(lock.pid, "SIGTERM");
  } catch (error) {
    if (error.code !== "ESRCH") throw error;
  }
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (!isAlive(lock.pid)) break;
    await sleep(100);
  }
  if (isAlive(lock.pid)) {
    say(`PID ${lock.pid} 未在 5 秒內結束，改用 SIGKILL。`);
    try {
      process.kill(lock.pid, "SIGKILL");
    } catch {
      // 已結束
    }
    await sleep(200);
  }
  say("已停止。");
}

async function main() {
  if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
    fail(`DEV_PORT 不是合法埠號：${process.env.DEV_PORT}`);
  }

  if (MODE === "stop") {
    await stop();
    return;
  }
  if (MODE === "restart") {
    await stop();
  }

  const lock = readLock();
  if (lock && isAlive(lock.pid)) {
    if (!isProjectDevServer(lock.pid)) {
      fail(
        `dev lock 指向 PID ${lock.pid}，但無法確認是本專案的 Next dev。` +
          `請先確認該程序，必要時 kill ${lock.pid}，或刪除 ${LOCK_PATH} 後重試。`
      );
    }
    const lockPort = Number(lock.port) || PORT;
    const probeUrl = `http://127.0.0.1:${lockPort}`;
    const displayUrl = lock.appUrl ?? `http://localhost:${lockPort}`;
    if (await isUp(probeUrl)) {
      if (lockPort !== PORT) {
        fail(
          `dev server 已在 ${displayUrl}（PID ${lock.pid}），但不是設定的 ${PORT} 埠；` +
            "請執行 pnpm dev:restart 以改用新埠。"
        );
      }
      say(`dev server 已在執行：${displayUrl}（PID ${lock.pid}）。`);
      say("直接開瀏覽器即可；要重新啟動請執行 pnpm dev:restart。");
      return;
    }
    fail(
      `PID ${lock.pid} 仍持有 dev lock，但 ${displayUrl} 沒有回應；` +
        "請執行 pnpm dev:restart。"
    );
  }

  if (lock) {
    say(`忽略殘留的 dev lock（PID ${lock.pid} 已結束）。`);
  }

  if (!(await isPortFree(PORT))) {
    fail(`Port ${PORT} 已被其他程序佔用；請關閉它，或改用 DEV_PORT=3101 pnpm dev。`);
  }

  start();
}

main().catch((error) => {
  fail(error instanceof Error ? error.message : String(error));
});
