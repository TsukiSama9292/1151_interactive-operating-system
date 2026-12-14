#!/usr/bin/env node
// 本機正式啟動：使用 standalone 產物（與 Docker 相同入口），啟動前先複製
// .next/static 與 public 進產物目錄（standalone 預設不含這兩者），避免警告與素材 404。
import { spawn } from "node:child_process";
import { cpSync, existsSync } from "node:fs";

const standalone = ".next/standalone";
if (!existsSync(`${standalone}/server.js`) || !existsSync(".next/static")) {
  console.error("找不到建置產物（.next/standalone/server.js 或 .next/static），請先執行 pnpm build");
  process.exit(1);
}
cpSync(".next/static", `${standalone}/.next/static`, { recursive: true });
cpSync("public", `${standalone}/public`, { recursive: true });

const child = spawn(process.execPath, ["server.js"], {
  cwd: standalone,
  stdio: "inherit",
  env: { ...process.env, PORT: process.env.PORT ?? "3100" },
});
child.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
