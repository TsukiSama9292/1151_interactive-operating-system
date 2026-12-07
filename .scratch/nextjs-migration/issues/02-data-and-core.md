# 02 — 資料與核心邏輯移植

- Status: open
- Feature: `nextjs-migration`
- 對應 User Stories: 2、3、5

## 範圍

- 把既有 `prototype/data/*.json`（config、board、questions、cards、vision、fixture、aruco-markers）搬到 `src/data/`，改由 TypeScript import 讀取。
- 把核心純函式搬到 `src/lib/`：狀態機（core）、事件整合（flow）、CV 管線（vision）、AR 對位與內容規格（ar-render、ar-content）、存檔（storage）。
- 既有 49 項 `node --test` 全改成 Vitest；opencv.js 在 Vitest 環境的載入方式需調整並驗證。
- 維持「數值集中 JSON、core 不碰 DOM／相機、localStorage 版本 key、不存個資」的契約。

## 驗收條件

- `pnpm test` 49 項以上全綠（移植後測試数量不減少）。
- JSON 內容與既有資料一致（題目、卡片、棋盤、設定、ArUco 花樣）。
- TypeScript 通過 typecheck；`src/lib/` 不 import React／DOM。

## 測試決策

- 先紅後綠：確認 Vitest 版測試確實執行而非略過。
- opencv.js 由 pnpm 套件提供（工單 04 驗證 ArUco）；本工單先用既有載入方式讓測試通過亦可，但需標註待驗證項。

## 阻塞關係

- 阻塞：01。
- 被阻塞：03、04、05。
