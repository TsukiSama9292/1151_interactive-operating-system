// Vitest：Docker 文件契約（工單 02）— 文件指令要跟實際可下的指令一致
import { expect, test } from "vitest";
import { readFileSync } from "node:fs";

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

test("文件的測試數量與實際一致，不再殘留過期數字", () => {
  for (const path of ["README.md", "docs/development/plan.md"]) {
    expect(read(path), `${path} 缺少目前的 101 項`).toContain("101 項");
    expect(read(path), `${path} 仍有過期的 87 項`).not.toContain("87 項");
  }
});

test("README 如實標記真實多標記辨識尚未驗證", () => {
  const readme = read("README.md");
  expect(readme).toMatch(/真實多標記[^\n]*尚未[^\n]*驗證/);
  expect(readme).toContain("?fakeCv=1");
});

test("開發紀錄寫清容器指令、自訂埠與既有限制", () => {
  const plan = read("docs/development/plan.md");
  expect(plan).toContain("docker compose up --build -d");
  expect(plan).toContain("HOST_PORT=48081");
  expect(plan).toContain("E2E_BASE_URL");
  expect(plan).toMatch(/真實多標記[^\n]*尚未[^\n]*驗證/);
});
