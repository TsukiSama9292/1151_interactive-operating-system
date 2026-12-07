# 02 — 用 .env 換對外埠與文件同步

**What to build:** 展示者不需要碰任何程式或 compose 設定，只要改環境檔的 `HOST_PORT`，容器就換到新的對外埠；沒設定時仍是 48080，容器內部永遠是 3000。同一張工單把文件同步完成：README 與開發紀錄明確區分「本機開發四件套」（dev／test／e2e／build）與「容器啟動」兩套指令，並保留「真實多標記 ArUco 辨識尚未驗證」的如實註記，不因容器化而暗示功能已完成。完成後任何人照文件操作都能得到一樣的結果。

**Blocked by:** 01 — 正式版容器用預設 48080 啟動

**Status:** completed

- [x] 只修改環境檔的 `HOST_PORT` 就能換對外埠，不需改 compose 或程式
- [x] 未設定 `HOST_PORT` 時仍預設 48080；容器內部固定 3000
- [x] README 與開發紀錄的指令與實際套件腳本、compose 行為一致
- [x] 文件如實標記「真實多標記 ArUco 辨識尚未驗證」，不宣稱容器已驗證
- [x] 以自訂埠啟動後，自訂埠可取得首頁；改回預設值仍可取得首頁
- [x] 既有全量閘門與容器啟動驗證維持綠燈

## Code Review 處置（雙代理 Standards + Spec）

| 發現 | 嚴重度 | 處置 |
|---|---|---|
| README／plan 寫「87 項」但實測已達 90（再新增文件檢查後為 91） | 硬 | 全部文件與 spec 同步為 91；測試增加「不得殘留過期數字」的斷言，避免再次漂移 |
| 工單 02 與待辦仍為 ready-for-agent／未勾，與已完成狀態不符 | 硬 | 狀態改 completed、六項全勾、TODO 同步 |
| `docker-docs.test.ts` 只做字串存在性檢查，無法驗證指令真的存在 | 判斷 | 改為逐一對照 `package.json` 的 scripts，並檢查 `HOST_PORT=48080`、`E2E_BASE_URL` 的具體寫法 |
| `plan.md` 對「本機四件套 vs 容器」的區分比 README 弱化 | 判斷 | 補「本機開發仍用…與容器互不影響」與完整容器章節 |

### 驗證

`pnpm test` 16 檔／91 項、`pnpm typecheck`、`pnpm lint`、`doc-links` 全綠；
實測 `HOST_PORT=48081 docker compose up -d` → 48081 回 200、48080 關閉；改回預設 → 48080 回 200。
