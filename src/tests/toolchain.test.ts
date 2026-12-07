// 工單 01：工具鏈該有的東西都在（Vitest）
import { readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

const pkg = JSON.parse(readFileSync("package.json", "utf8"));

describe("Next.js 工具鏈", () => {
  it("用 pnpm 管理，且安裝 Next.js／React", () => {
    expect(pkg.packageManager).toMatch(/^pnpm@/);
    expect(pkg.dependencies.next).toBeTruthy();
    expect(pkg.dependencies.react).toBeTruthy();
    expect(pkg.dependencies["react-dom"]).toBeTruthy();
    expect(existsSync("pnpm-lock.yaml")).toBe(true);
  });

  it("測試三件套與 TypeScript 都在", () => {
    expect(pkg.devDependencies.vitest).toBeTruthy();
    expect(pkg.devDependencies["@testing-library/react"]).toBeTruthy();
    expect(pkg.devDependencies["@playwright/test"]).toBeTruthy();
    expect(pkg.devDependencies.typescript).toBeTruthy();
  });

  it("必要腳本都有定義", () => {
    for (const script of ["dev", "build", "lint", "typecheck", "test", "e2e"]) {
      expect(pkg.scripts[script]).toBeTruthy();
    }
  });

  it("src 骨架與設計 token 存在", () => {
    for (const dir of ["src/app", "src/lib", "src/components", "src/data", "src/tests", "e2e"]) {
      expect(existsSync(dir)).toBe(true);
    }
    expect(existsSync("src/styles/tokens.css")).toBe(true);
  });
});
