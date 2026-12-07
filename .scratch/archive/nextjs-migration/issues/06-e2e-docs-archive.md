# 06 — E2E、文件同步與歸檔

- Status: completed
- Feature: `nextjs-migration`
- 對應 User Stories: 1、2、6、7

## 範圍

- 以 Playwright 重寫並取代舊 CDP 腳本，保留五情境：假 CV 全流程、手動滑鼠／鍵盤、無 WebGL、減少動態效果、破產結算；失敗時非零退出。
- 移除舊 `prototype/`（確認功能已全部搬移後）。
- 更新 README 與 `docs/development/`、`docs/gameplay/` 的路徑、指令與工具鏈說明；研究文件維持「僅背景」註記。
- spec 與全部工單 `Status: completed`，歸檔到 `.scratch/archive/nextjs-migration/`。

## 驗收條件

- `pnpm test`、`pnpm e2e`、typecheck、lint、`pre-commit run --all-files` 全綠；commit 後 auto-push 成功。
- 文件連結檢查通過；README 指令與實際套件腳本一致。
- 歸檔後含 spec 與六張工單；舊 `prototype/` 已移除。

## 測試決策

- E2E 斷言不可只檢查元素存在，需包含流程推進與零 console 錯誤。
- 本張完成才會把 spec 翻為 completed 並歸檔。

## 阻塞關係

- 阻塞：03、04、05。
- 被阻塞：無（最後一張）。

## Code Review 處置（雙代理 Standards + Spec）

| 發現 | 處置 |
|---|---|
| Playwright 以 `127.0.0.1` 連 dev server 時 HMR 被跨來源政策擋下，React 無法 hydrate（E2E 全失敗） | 查證 `node_modules/next/dist/docs/app/api-reference/config/next-config-js/allowedDevOrigins.md` 後，在 `next.config.ts` 加 `allowedDevOrigins: ["127.0.0.1"]`；六情境全綠 |
| `getByRole("button", { name: "格位 1" })` 嚴格模式誤匹配格位 16／13／19／10 | 所有目標格位改 `exact: true` |
| 假 CV 在 `rollDice` 後立刻讀 `stateRef` 仍為舊 phase，迴圈直接結束 | `advance()` 同步寫入 `stateRef`，非同步辨識不再落後一拍 |
| `prototype/` 移除後，文件仍指向舊路徑與 `node --test` | `docs/development/plan.md`、`docs/gameplay/rules.md`、`docs/research/research-design.md`、`README.md` 全數改為 `src/data/`、`src/assets/`、`pnpm dev`、Vitest／Playwright，並補已知限制 |
| `next dev` 會在根 `AGENTS.md` 追加 agent rules 造成 working tree 不乾淨 | 把 Next.js 的兩個 managed block 放進 `.opencode/prompts/AGENTS.md`，讓生成腳本一併輸出；`next dev` 不再重寫 |
| 文件曾寫「真實多標記辨識由 Playwright 瀏覽器端驗證」，但 E2E 實際用 `?fakeCv=1` | 如實改為「尚未在瀏覽器端驗證，需日後以實體鏡頭確認」；README／plan 同步修正 |
| spec 要求「離線／無 WebGL／無鏡頭降級情境都要有測試」 | 補離線情境；無鏡頭情境改為明確模擬權限拒絕並驗證中文指引 |
| `toolchain.spec.ts` 只檢查 h1 存在，不符「不可只檢查元素存在」 | 補零 console 錯誤監聽與擲骰流程斷言 |
| 假 CV 情境的「換手」斷言在擲骰前即為真 | 改為明確斷言「玩家2（目前回合）」出現 |

### 驗證

`pnpm test` 14 檔／82 項、`pnpm e2e` 6 情境、`pnpm typecheck`、`pnpm lint`、`pnpm build`、
`bash scripts/check-doc-links.sh`、`pre-commit run --all-files` 全綠；`prototype/` 已移除；
spec 與六張工單皆為 completed，準備歸檔。
