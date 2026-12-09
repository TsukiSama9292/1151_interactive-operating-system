// Vitest：文件契約 — 文件寫的指令、數字與限制要和實際可下的指令一致
import { expect, test } from "vitest";
import { existsSync, readFileSync } from "node:fs";

const read = (path: string) => readFileSync(path, "utf8");
const scripts = JSON.parse(read("package.json")).scripts as Record<string, string>;

test("README 同時寫清本機四件套與容器啟動指令", () => {
  const readme = read("README.md");
  for (const name of ["dev", "test", "e2e", "build"]) {
    expect(scripts[name], `package.json 缺少 ${name} 腳本`).toBeTruthy();
    expect(readme, `README 缺少 pnpm run ${name}`).toContain(`pnpm run ${name}`);
  }
  expect(readme).toContain("docker compose up --build -d");
  expect(readme).toMatch(/HOST_PORT=48080/);
  expect(readme).toContain("E2E_BASE_URL=http://127.0.0.1:48080");
});

test("文件標示目前的 118 項測試，且無過期數字與舊限制", () => {
  for (const path of ["README.md", "docs/development/plan.md"]) {
    const text = read(path);
    expect(text, `${path} 缺少目前的 118 項`).toContain("118 項");
    expect(text, `${path} 仍有過期數字`).not.toContain("101 項");
    expect(text, `${path} 缺少目前的 11 情境`).toContain("11 情境");
    expect(text, `${path} 仍有過期情境數`).not.toContain("9 情境");
    expect(text, `${path} 仍有「真實多標記辨識尚未驗證」的舊說法`).not.toMatch(
      /真實多標記[^\n]*尚未[^\n]*驗證/
    );
  }
});

test("README 如實區分虛擬已驗證與實體尚未驗證", () => {
  const readme = read("README.md");
  expect(scripts["demo:cv"], "package.json 缺少 demo:cv 腳本").toBe(
    "node scripts/cv-demo/run.mjs"
  );
  expect(existsSync("scripts/cv-demo/run.mjs"), "demo 入口不存在").toBe(true);
  expect(existsSync("docs/development/cv-virtual-camera.md"), "虛擬攝影機文件不存在").toBe(
    true
  );
  expect(readme).toContain("pnpm run demo:cv");
  expect(readme).toContain("docs/development/cv-virtual-camera.md");
  expect(readme).toMatch(/實體印刷棋盤[^\n]*尚未[^\n]*驗證/);
  expect(readme).toContain("?fakeCv=1");
});

test("開發紀錄寫清容器指令、自訂埠與既有限制", () => {
  const plan = read("docs/development/plan.md");
  expect(plan).toContain("docker compose up --build -d");
  expect(plan).toContain("HOST_PORT=48081");
  expect(plan).toContain("E2E_BASE_URL");
  expect(plan).toContain("pnpm run demo:cv");
  expect(plan).toMatch(/實體印刷棋盤[^\n]*尚未[^\n]*驗證/);
});
