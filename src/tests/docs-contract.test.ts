// Vitest：文件契約 — 文件寫的指令、數字與限制要和實際可下的指令一致
import { expect, test } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { PIECE_EDGE_MM } from "../lib/printables";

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

test("本機 dev／start 固定 3100，且 lock 防護與文件一致", () => {
  const pkg = JSON.parse(read("package.json")) as {
    scripts: Record<string, string>;
  };
  expect(pkg.scripts.dev).toBe("node scripts/dev.mjs");
  expect(pkg.scripts["dev:restart"]).toBe("node scripts/dev.mjs --restart");
  expect(pkg.scripts["dev:stop"]).toBe("node scripts/dev.mjs --stop");
  expect(pkg.scripts.start).toBe("node scripts/start.mjs");

  // start 走 standalone 入口（與 Docker 相同）：先複製 static／public 再啟動，預設埠 3100。
  const starter = read("scripts/start.mjs");
  expect(starter).toContain(".next/standalone/server.js");
  expect(starter).toContain('cpSync(".next/static"');
  expect(starter).toContain('cpSync("public"');
  expect(starter).toContain('"3100"');

  const wrapper = read("scripts/dev.mjs");
  expect(wrapper).toContain("const DEFAULT_PORT = 3100");
  expect(wrapper).toContain(".next/dev/lock");
  expect(wrapper).toContain("pnpm dev:restart");

  for (const path of [
    "playwright.config.ts",
    "scripts/acceptance-shots.mjs",
    "scripts/cv-demo/run.mjs",
  ]) {
    expect(read(path), `${path} 未指向本機 dev 3100`).toContain("127.0.0.1:3100");
  }

  for (const path of ["README.md", "docs/development/plan.md", "AGENTS.md"]) {
    expect(read(path), `${path} 缺少本機 dev 3100`).toContain("3100");
  }
  expect(read("README.md")).toContain("pnpm run dev:restart");
  expect(read("README.md")).toContain("pnpm start");
});

test("文件標示目前的 384 項測試，且無過期數字與舊限制", () => {
  for (const path of ["README.md", "docs/development/plan.md"]) {
    const text = read(path);
    expect(text, `${path} 缺少目前的 384 項`).toContain("384 項");
    expect(text, `${path} 仍有過期數字`).not.toMatch(/(371|379|380) 項/);
    expect(text, `${path} 缺少目前的 31 情境`).toContain("31 情境");
    expect(text, `${path} 仍有過期情境數`).not.toMatch(/(28|30) 情境/);
    expect(text, `${path} 仍有「真實多標記辨識尚未驗證」的舊說法`).not.toMatch(
      /真實多標記[^\n]*尚未[^\n]*驗證/
    );
  }
});

test("README 如實區分虛擬已驗證與實體尚未完整驗證，且展示腳本跟上存檔版本", () => {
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

  // 展示腳本直接寫入存檔；版本落後時 App 會丟棄存檔，腳本只會逾時而看不出原因。
  const saveKey = read("src/lib/storage.ts").match(/const KEY = "(monopoly-ai-save-v\d+)"/)?.[1];
  expect(saveKey, "storage.ts 找不到主存檔 key").toBeTruthy();
  for (const path of ["scripts/cv-demo/run.mjs", "scripts/acceptance-shots.mjs"]) {
    const used = [...new Set(read(path).match(/monopoly-ai-save-v\d+/g))];
    expect(used, `${path} 的存檔 key 與 storage.ts 不一致`).toEqual([saveKey]);
  }
});

test("玩法、README 與設計文件不再出現退場詞彙", () => {
  const paths = [
    "README.md",
    "docs/gameplay/rules.md",
    "docs/development/plan.md",
    "docs/design/mindmap.md",
  ];
  for (const path of paths) {
    const text = read(path);
    for (const stale of ["啟動辨識", "2D 主棋盤", "工程師", "設計師", "記者"]) {
      expect(text, `${path} 仍有退場詞「${stale}」`).not.toContain(stale);
    }
  }
});

test("文件涵蓋 3D 主視角、小地圖、相機 AR 與列印素材頁", () => {
  const readme = read("README.md");
  const rules = read("docs/gameplay/rules.md");
  for (const text of [readme, rules]) {
    for (const term of ["3D", "小地圖", "2D", "開啟相機", "/print", "30 GPU"]) {
      expect(text, `文件缺少「${term}」說明`).toContain(term);
    }
  }
  expect(rules).toContain(`${PIECE_EDGE_MM} mm 立方體`);
  expect(readme).toContain(`${PIECE_EDGE_MM} mm 立方體`);
  expect(rules).toContain("30×30 mm");
  expect(rules).toContain("ArUco 10～13");
  expect(existsSync("docs/proposal/implementation-conflicts.md")).toBe(true);
});

test("README 的驗收截圖說法可追溯到檔案與產生方式", () => {
  const readme = read("README.md");
  expect(readme).toContain("docs/development/acceptance/");
  for (const tag of ["1600x1000", "1024x768"]) {
    for (const view of ["main", "quiz", "ar", "print"]) {
      const path = `docs/development/acceptance/${view}-${tag}.png`;
      expect(existsSync(path), `缺少驗收截圖 ${path}`).toBe(true);
    }
  }
  expect(read("docs/development/acceptance/README.md")).toContain("origin.y4m");
});

test("素材授權清單涵蓋程式化素材、Three.js、OpenCV.js 與列印素材", () => {
  const licenses = read("docs/legal/asset-licenses.md");
  for (const term of ["Three.js", "OpenCV.js", "printables.ts", "board-layout.svg", "原創"]) {
    expect(licenses, `授權清單缺少「${term}」`).toContain(term);
  }
});

test("開發紀錄寫清容器指令、自訂埠與既有限制", () => {
  const plan = read("docs/development/plan.md");
  expect(plan).toContain("docker compose up --build -d");
  expect(plan).toContain("HOST_PORT=48081");
  expect(plan).toContain("E2E_BASE_URL");
  expect(plan).toContain("pnpm run demo:cv");
  expect(plan).toMatch(/實體印刷棋盤[^\n]*尚未[^\n]*驗證/);
});
