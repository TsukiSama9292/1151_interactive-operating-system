# Components — React 元件與模組所有權

本專案是 **Next.js App Router ＋ TypeScript** 的 React 專案；沒有自造框架。

## 職責劃分

| 位置 | 職責 |
|---|---|
| `src/app/` | 頁面、layout、全域樣式；需要攝影機／localStorage 的頁面標 `'use client'` |
| `src/components/` | React 元件（棋盤、骰子、題目面板、卡片面板、AR canvas） |
| `src/lib/` | 純函式：core 狀態機、flow 事件整合、vision、ar-render／ar-scene／ar-content、undo 快照、storage |
| `src/data/` | JSON 資料唯一來源，用 import 讀取 |
| `src/tests/` | Vitest 單元與 Testing Library 元件測試 |
| `e2e/` | Playwright 端到端測試 |

## Extraction Rules

- 同樣的 UI 模式出現兩次才抽共用元件；不預先抽象。
- 跨模組只透過 `src/lib/` 的狀態與 `src/data/` 的資料互動；
  視覺／AR 模組不得直接改遊戲狀態，只能回事件資料給上層。
- 新增模組前先檢查既有模組是否已涵蓋；功能重疊是 code-review 的退回理由。

## 渲染規則

- 狀態變更 → React 重新 render；不做散落各處的手動 DOM patch。
- 需要使用 `window`／`document`／`navigator.mediaDevices` 的模組只能在 client 端載入。
- 動畫（骰子、翻卡、AR）不阻塞狀態機；特效可跳過、不影響結算。
- SSR 時不得讀取 localStorage 或呼叫 getUserMedia。
