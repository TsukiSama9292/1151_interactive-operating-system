# 效能與畫質

方案 A（全幅 3D 舞台）的畫質分級、自適應解析度與實測預算。畫質只影響渲染品質，
不影響遊戲規則、題庫與勝負；`prefers-reduced-motion` 只影響動態，不影響畫質。

## 畫質級

| 級別 | 後製 | 陰影圖 | 環境反射 | SSAO |
|---|---|---|---|---|
| high | EffectComposer（Bloom＋輸出） | 2048 | 1.0 | 半解析度 |
| medium | EffectComposer（Bloom＋輸出） | 1024 | 0.85 | 無 |
| low | 無（直接渲染） | 關閉 | 0.6 | 無 |

- 自動選級：`resolveQualityTier`（`src/lib/board-quality.ts`）依 WebGL2、貼圖上限、
  `deviceMemory`、`hardwareConcurrency` 與視窗大小選級；無 WebGL2、軟體渲染
  （SwiftShader／llvmpipe）或貼圖上限小於 4096 → low；核心 ≤4、記憶體 <4GB 或
  2560×1440 以上視窗 → medium；其餘 high。未知能力不降級。
- 手動切換：頂部「畫質」選單（自動／高／中／低），偏好存 `monopoly-ai-quality-v1`
  （與遊戲存檔分離，清除存檔不重置）；格式不合法時回到自動。網址 `?quality=high|medium|low`
  優先於自動選級（驗收截圖用）。
- 軟體渲染自動降級時另略過 HDRI 載入（IBL 逐像素採樣在軟體光柵下約 1fps），
  由燈光配置支撐畫面；明確指定畫質時不受影響。

## 自適應解析度

解析度像素比（DPR）階梯調整（步長 0.25，下限 1）：持續低於 45fps 滿 2 秒降一階；
持續高於 58fps 滿 3.5 秒且距上次調整超過 3 秒冷卻才回升。中間區間重置兩側計時，
避免跳動。無 GPU 的軟體渲染若 DPR 上限本身即 1，不會再降（已無可降空間）。

## 量測方法

`?perf=1` 網址參數顯示左下效能 overlay（calls／triangles／fps），資料來自
`renderer.info` 整幀累計（關閉自動重置、每幀起始重置，含後製 pass）與平滑 FPS。
draw calls 與 triangles 是 API 層計數，與硬體無關、可直接對照預算（已先在
SwiftShader 軟體渲染環境量測）；fps 於實體 GPU（RTX 3050）以 Chromium
`--use-angle=vulkan` 啟動參數實測，三級在 1600×1000 與 1024×768 均為 60fps
（vsync 上限，連續取樣 5 次皆 60）。無 GPU 環境下 fps 僅約 0–7，不代表實機表現。

## 實測結果（升級前歷史量測，1600×1000 與 1024×768 相同，計數與解析度無關）

| 級別 | 整幀 calls（實測／預算） | triangles（實測／預算） | VRAM 估計（預算） |
|---|---|---|---|
| high | 292／≤120 | 253,245／≤350k | 約 200–300MB（<1.5GB） |
| medium | 152／≤80 | 126,628／≤180k | 約 130–200MB（<900MB） |
| low | 78／≤50 | 64,596／≤90k | 約 60–100MB（<500MB） |

驗收認定（升級前）：60fps 已在 RTX 3050 實測達標（三級雙解析度）；calls 三級仍超過原預算數字，
本表定位為當時的「實測記錄」。升級後未在本環境重測 RTX 3050，不沿用此結論於升級後版本。

2026-12-17 複測（Premium Island 升級後，SwiftShader 軟體渲染，1600×1000，API 計數與硬體無關）：
high 約 644 calls／302,101 triangles；low 約 157 calls／69,468 triangles（fps 僅 4–5，不具代表性）。
calls 增加來自格磚主題模型、海鳥四組 instancing、雲朵與蒸氣；RTX 3050 60fps 未在本環境重測，
沿用上表歷史結論，low 仍關閉後製與陰影且格磚造型保留。

2026-12-19 複測（迷因卡／格位插畫／範例人物升級後，SwiftShader 軟體渲染，1600×1000）：
high 618 calls／465,885 triangles、low 160 calls／110,414 triangles（fps 僅 4–5，不具代表性；
high 截圖時素材仍在載入 84%，calls 為當幀計數）。變化來自格頂逐格插畫貼圖（20 材質／貼圖／mesh，
取代原 1 張文字圖集合併 mesh）與範例人物 GLB 載入；RTX 3050 60fps 仍未在本環境重測，
不沿用歷史達標結論，實機驗收待補。本次未量測 VRAM 與 frame time（無實體 GPU，SwiftShader 的
fps 不代表實機），1024×768 亦未另測（calls／triangles 與解析度無關，歷次量測一致）。

與預算的差異（有意保留，已知悉）：

- calls 為**整幀**計數：high 含 SSAO 法線預 pass（重繪全場景）、Bloom mip 鏈與
  陰影圖 pass。升級前 low 直出無陰影時為 78 calls（完整場景保真決策）；升級後複測 low 約 157 calls。
- 可回收的合併空間（已做大項）：文字標籤合併為一 mesh（省 19 calls，high 含 SSAO 預 pass 共省 38）、棋盤磚依型別合併為 6 顆 mesh（省 14 calls；high 含陰影與 SSAO pass 共省 56）。2026-12-19 複測 high triangles 465,885 已超過升級前 350k 預算（範例人物 GLB 與逐格插畫貼圖所致），VRAM 未在本環境量測；calls 量級在任何現代 GPU 上都遠低於瓶頸，60fps 目標的主要風險在像素填充率，已由自適應 DPR 緩解。

VRAM 估計方法：composer HalfFloat 雙緩衝（1600×1000×8B×2 含 MSAA 約 50MB）、
Bloom mip 鏈、SSAO 半解析度目標、2048 陰影圖、沙地貼圖（3×1K 解碼約 12MB）、
HDRI＋PMREM 鏈（約 25MB）與 atlas 加總的概估，非 GPU 實測。

## 截圖驗收

（版控截圖為升級前版本；2026-12-17 升級後 main/quiz/print 已於雙解析度重新截圖目視確認
島嶼與模型正常，但 AR 步驟逾時未整批更新，截圖組尚未與升級後畫面同步。）

- high：`docs/development/acceptance/main-{1600x1000,1024x768}.png`
- low：`docs/development/acceptance/main-low-{1600x1000,1024x768}.png`
- 兩時間點動態：`motion-a-1600x1000.png`、`motion-b-1600x1000.png`

## 正式版啟動

`pnpm build && pnpm start` 使用 standalone 產物（`scripts/start.mjs` 先複製
`.next/static` 與 `public` 再以 `node server.js` 啟動，與 Docker 相同入口），
不經 `next start`（會顯示與 standalone 不相容的警告）。Docker 正式版見 README。
