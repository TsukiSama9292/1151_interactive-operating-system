// Vitest：Docker 部署契約（工單 01）— 先紅後綠，驗證設定檔不是只寫好看的
import { expect, test } from "vitest";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(path, "utf8");

test("Dockerfile 是多階段正式版映像，只帶 standalone 執行產物", () => {
  const dockerfile = read("Dockerfile");
  expect(dockerfile).toMatch(/FROM node:24-alpine/);
  expect(dockerfile.match(/^FROM /gm)?.length).toBeGreaterThanOrEqual(2);
  expect(dockerfile).toMatch(/corepack enable/);
  expect(dockerfile).toMatch(/pnpm install --frozen-lockfile/);
  expect(dockerfile).toMatch(/pnpm build/);
  expect(dockerfile).toMatch(/COPY --from=\S+ \/app\/\.next\/standalone/);
  expect(dockerfile).toMatch(/\/app\/\.next\/static/);
  expect(dockerfile).toMatch(/server\.js/);
  expect(dockerfile).toMatch(/EXPOSE 3000/);
});

test("compose 讀 HOST_PORT（預設 48080）對應到容器固定 3000", () => {
  const compose = read("docker-compose.yml");
  expect(compose).toMatch(/\$\{HOST_PORT:-48080\}:3000/);
  expect(compose).toMatch(/restart:/);
});

test("環境檔範例存在，真正的 .env 不進版控", () => {
  expect(read(".env.example")).toMatch(/^HOST_PORT=48080$/m);
  const ignore = read(".gitignore");
  expect(ignore).toMatch(/^\.env$/m);
  expect(ignore).not.toMatch(/^\.env\.example$/m);
});

test("dockerignore 排除本機產物與環境檔", () => {
  const ignore = read(".dockerignore");
  for (const entry of ["node_modules", ".next", "test-results", "playwright-report"]) {
    expect(ignore, `缺少 ${entry}`).toContain(entry);
  }
  // 用整行比對，避免 !.env.example 的子串讓 .env 的排除檢查假通過。
  expect(ignore).toMatch(/^\.env$/m);
  expect(ignore).toMatch(/^\.env\.\*$/m);
  expect(ignore).toMatch(/^!\.env\.example$/m);
});

test("Next 設定啟用 standalone 輸出，且既有設定未消失", () => {
  const config = read("next.config.ts");
  expect(config).toMatch(/output:\s*["']standalone["']/);
  expect(config).toContain("allowedDevOrigins");
  expect(config).toContain("resolveAlias");
});
