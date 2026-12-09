# 大富翁 AI 通識教育 — 專題心智圖（樹狀）

以 Mermaid 12.3 的 **tidy-tree** 版面繪製，呈現「根節點 → 九大面向 → 子項目」的階層樹狀結構。

![大富翁 AI 通識教育專題心智圖](mindmap-tree.png)

## Mermaid 原始碼

```mermaid
---
config:
  theme: base
  layout: tidy-tree
  mindmap:
    colorBy: depth
  themeVariables:
    fontFamily: "Noto Sans CJK TC, Noto Sans TC, sans-serif"
    fontSize: 18px
    useGradient: false
    git0: "#1f3a5f"
    gitBranchLabel0: "#ffffff"
    cScaleLabel0: "#ffffff"
    cScale1: "#2f6f8f"
    cScaleLabel1: "#ffffff"
    cScale2: "#eef5f9"
    cScaleLabel2: "#1f2933"
---
mindmap
  root((大富翁<br/>AI 通識教育))
    專案目標
      為何重要
      核心問題
      解決方式
      預期改變
    教育內容
      AI 基礎
      AI 倫理
      AI 永續
    使用對象
      高中
      大學
      社會人士
    SDGs
      SDG 4<br/>優質教育
      SDG 10<br/>減少不平等
      SDG 12<br/>責任消費與生產
    工具
      ChatGPT<br/>發想與工具尋找
      SceneView<br/>3D AR 引擎
      OpenCode<br/>Vibe Coding
      Mermaid<br/>心智圖繪製
    操作與客戶端
      實體紙張地圖
      電腦網頁
      WebCam
      操作流程
    遊戲內容
      人數
      時長
      玩法
      勝利條件
    系統架構
      前端
      影像辨識
      遊戲邏輯
      資料層
    預期效益
      學習面
      互動面
      社會面
```

## 檔案說明

| 檔案 | 用途 |
| --- | --- |
| `mindmap-tree.mmd` | Mermaid 原始碼，可在支援 tidy-tree 的 Mermaid 12.3+ 環境編輯 |
| `mindmap-tree.png` | 高解析度圖片，已插入 `期末專題企劃書.docx` |
| `mindmap-tree.svg` | 向量版，可放大輸出或再編輯 |

> tidy-tree 版面需要額外註冊 `@mermaid-js/layout-tidy-tree`。若使用的 Mermaid 編輯器沒有支援，畫面會退回預設版面；此時可直接使用本資料夾的 PNG 或 SVG。

## 架構說明

- **根節點**：大富翁 AI 通識教育
- **九大面向**：專案目標、教育內容、使用對象、SDGs、工具、操作與客戶端、遊戲內容、系統架構、預期效益
- **工具**：ChatGPT（意見發想與工具尋找）、SceneView（3D AR 引擎）、OpenCode（Vibe Coding）、Mermaid（心智圖繪製）
- **操作與客戶端**：實體紙張地圖、電腦網頁、WebCam、操作流程

## 系統架構圖

| 檔案 | 用途 |
| --- | --- |
| `architecture.html` | 以 HTML／CSS 繪製的架構圖原稿，可直接用瀏覽器開啟與修改 |
| `architecture.png` | 高解析度輸出圖，已插入 `期末專題企劃書.docx` 的圖 2 |

## 遊戲規則摘要

詳細規則與卡片示例請見企劃書第六節，重點如下：

- **人數**：2～4 人，建議 3～4 人。
- **時長**：約 10～20 分鐘，含規則說明。
- **貨幣**：GPU（1 茶籌 = 1 GPU），每位玩家初始 3 GPU。
- **地圖**：6×6 外圈共 20 格，包含 10 個題目格（3 基礎／4 進階／3 挑戰）、6 個事件格（3 好 3 壞）、GO／機會／命運／監獄四角落。
- **勝利條件**：任一名玩家破產時立即結算，由場上持有最多 GPU 的玩家獲勝。
- **卡片**：機會與命運皆以 AI 相關網路迷因為主題，效果包含 GPU 增減、移動與暫停。

> 心智圖為高階概念整理，遊戲內容分支維持「人數／時長／玩法／勝利條件」的概觀；具體數字與規則以企劃書第六節為準。

## 設計決策

1. 遊戲人數、時長與勝利條件已依企劃書定案。
2. SceneView 用於 Android 的 3D／AR 原型；正式網頁版以 Three.js 程式幾何體簡化疊合（光環、GPU 牌、提示），以相容於電腦瀏覽器與 WebCam。
3. 棋盤辨識以 OpenCV.js 的角點偵測與格位辨識為主，輔以棋子顏色或標記比對；實際的校正與容錯參數在實作階段調整。
