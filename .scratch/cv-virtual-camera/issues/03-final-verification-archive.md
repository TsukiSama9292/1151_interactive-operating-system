# 03 — 最終驗證、雙代理 review 與歸檔

**What to build:** 把整個 `cv-virtual-camera` 功能收尾。重跑所有閘門與 demo，
重建容器確認 `48080` 仍可開；請 Standards 與 Spec 兩個代理並行 review，
修完發現後 commit（hooks 全量通過 auto-push），併回 `main`，把 spec 與三張工單
歸檔到 `.scratch/archive/cv-virtual-camera/`，待辦全部勾選並回報。

**Blocked by:** 02 — 需要可執行的 demo 與同步後的文件

**Status:** ready-for-agent

- [ ] `pnpm run test`、`pnpm run e2e`（7 情境）、`pnpm typecheck`、`pnpm lint`、`pnpm build`、`pre-commit run --all-files` 全綠
- [ ] `pnpm run demo:cv` exit 0，JSON 的 `to === dice`、`summary` 含 7 個標記
- [ ] 重建容器後 `http://127.0.0.1:48080` 可開，且容器上 E2E 7/7
- [ ] Standards 與 Spec 雙代理 review 完成，發見皆已修復並重跑檢查
- [ ] commit 通過品質閘門並 auto-push，`git status` 乾淨
- [ ] spec 與三張工單皆 completed，歸檔到 `.scratch/archive/cv-virtual-camera/`
- [ ] 待辦清單全部勾選，回報完成情況（含如實限制）

## Code Review 處置（雙代理 Standards + Spec）

（實作後補）

### 驗證

（實作後補）
