# 03 — 最終驗證、雙代理 review 與歸檔

**What to build:** 把整個 `cv-virtual-camera` 功能收尾。重跑所有閘門與 demo，
重建容器確認 `48080` 仍可開；請 Standards 與 Spec 兩個代理並行 review，
修完發現後 commit（hooks 全量通過 auto-push），併回 `main`，把 spec 與三張工單
歸檔到 `.scratch/archive/cv-virtual-camera/`，待辦全部勾選並回報。

**Blocked by:** 02 — 需要可執行的 demo 與同步後的文件

**Status:** completed

- [x] `pnpm run test`、`pnpm run e2e`（7 情境）、`pnpm typecheck`、`pnpm lint`、`pnpm build`、`pre-commit run --all-files` 全綠
- [x] `pnpm run demo:cv` exit 0，JSON 的 `to === dice`、`summary` 含 7 個標記
- [x] 重建容器後 `http://127.0.0.1:48080` 可開，且容器上 E2E 7/7
- [x] Standards 與 Spec 雙代理 review 完成，發見皆已修復並重跑檢查
- [x] commit 通過品質閘門並 auto-push，`git status` 乾淨
- [x] spec 與三張工單皆 completed，歸檔到 `.scratch/archive/cv-virtual-camera/`
- [x] 待辦清單全部勾選，回報完成情況（含如實限制）

## Code Review 處置（雙代理 Standards + Spec）

| 發現 | 嚴重度 | 處置 |
|---|---|---|
| 靜態伺服器白名單先比對原始路徑，`..%2f` 可逃出到 repo 根 | 判準 | 先 `normalize` 再比對三個允許目錄；已確認攻擊路徑會落回 404 |
| demo 只看標記數就放行，`detected: null` 仍 exit 0 | 判準 | `waitForSummary` 改逐字比對完整摘要；兩段 session 再驗一次，`detected` 由 `vision.json` 推導 |
| preflight／dev server 失敗不寫 `result.json` | 判準 | 外層 catch 一律 `mkdir` 後寫 `{ ok: false, error }`；preflight 移到清除輸出後 |
| 文件稱 `scene.html` 可直接開，實際 `file://` 不可用 | 判準 | 改為需經靜態伺服器；移除 `size` 可調的宣稱 |
| `.dockerignore` 未排除 `scripts/cv-demo/out`，建置會帶 125MB | 建議 | 加入排除，重建後確認映像正常 |
| 文件 `to === dice` 未說明只在新遊戲成立 | 建議 | 改寫為 `(from + dice) % 棋盤格數` 契約並註明 `from = 0` |
| 文件契約測試未擋「真實多標記尚未驗證」舊說法 | 建議 | 新增 `not.toMatch` 斷言 |
| camera 測試未顯式驗證 `unhandledRejection` | 建議 | 加 listener 與 10ms 等待，明確斷言未被呼叫 |
| 播放被拒時 UI 仍顯示「攝影機已開啟」 | 建議 | 依 spec 保留吞掉 rejection；使用者手勢後播放，暫不擴充 UI（記錄為已知行為） |

## 驗證

- 本機閘門：`pnpm test` 18 檔 101 項、`typecheck`、`lint`、`build`、
  `pnpm e2e` 7/7、doc-links、whitespace、secrets、`pre-commit run --all-files` 全綠。
- review 修正後 `pnpm run demo:cv`：exit 0、`dice: 5`、`from: 0`、`to: 5`、
  `summary: "已辨識 7 個標記 · 角標 4/4 · 棋子 3"`、`consoleErrors: []`、約 14.3 秒。
- 容器：`docker compose up --build -d` 重建成功，`http://127.0.0.1:48080` 回 200；
  `E2E_BASE_URL=http://127.0.0.1:48080 pnpm e2e` 7/7。
- 雙代理最終 review：無硬性發現；上述判準與建議已修復或記錄。
- 歸檔：`.scratch/archive/cv-virtual-camera/`；`feat/cv-virtual-camera` 併回 `main`。
