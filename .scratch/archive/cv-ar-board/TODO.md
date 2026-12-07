# 待辦清單 — cv-ar-board

> 追蹤 6 張工單的 TDD／實作、雙代理 code-review＋修復、commit＋auto-push。
> 每完成一項就勾選；全部完成才回報。

## 前置

- [x] 確認遠端 main：0 落後／0 領先，分支 `main`（無需 pull/merge）
- [x] 品質閘門已配置（pre-commit、post-commit）
- [x] Spec 與 6 張工單已建立

## 工單 01 — ArUco 版面與測試夾具

- [x] 01 TDD：先寫測試／驗證夾具（紅燈→綠燈）
- [x] 01 實作：可列印棋盤版面＋棋子貼紙＋合成測試畫面
- [x] 01 全量閘門綠燈（22/22）
- [x] 01 code-review（Standards＋Spec 雙代理）＋修復（棋盤填色、角標裁切、gray 同步、中心斷言）
- [x] 01 commit＋auto-push

## 工單 02 — CV 定位管線

- [x] 02 TDD：先寫測試（合成夾具、多幀一致性、透視、遮擋、光線）
- [x] 02 實作：OpenCV.js 本機載入＋ArUco 偵測＋單應映射＋多幀穩定化管線
- [x] 02 全量閘門綠燈（30/30）
- [x] 02 code-review（Standards＋Spec 雙代理）＋修復（loadOpenCV 快取/逾時、門檻接入、空結果誤判、假綠燈測試）
- [x] 02 commit＋auto-push

## 工單 03 — 雙向整合與手動 fallback

- [x] 03 TDD：先寫測試（事件→狀態轉移、非法轉移、骰子一致性）
- [x] 03 實作：CV 事件接主流程＋手動確認＋滑鼠／鍵盤 fallback
- [x] 03 全量閘門綠燈（37/37）＋E2E 兩路徑零 console 錯誤
- [x] 03 code-review（Standards＋Spec 雙代理）＋修復（鍵盤、CV 例外、同格、aria-live、骰子一致性）
- [x] 03 commit＋auto-push

## 工單 04 — Three.js AR 底座

- [x] 04 TDD：先寫測試（單應對位、透視、letterbox、reduced-motion）
- [x] 04 實作：Three.js r180 本機載入＋影片透明疊合＋RAF 即時渲染＋棋子 3D 光環
- [x] 04 全量閘門綠燈（44/44）＋E2E 兩路徑零 console 錯誤、canvas 與影片對齊
- [x] 04 code-review（Standards＋Spec 雙代理）＋修復（座標空間、跟隨棋子、材質、資源釋放、降級提示）
- [x] 04 commit＋auto-push

## 工單 05 — AR 內容

- [x] 05 TDD：先寫測試（狀態→AR 內容映射、圖示＋文字、特效不阻塞）
- [x] 05 實作：算力站 3D 模型＋格位型別指示＋答題／抽卡特效＋跳過＋reduced-motion
- [x] 05 全量閘門綠燈（49/49）＋E2E 特效文字可見、無 AR 失敗
- [x] 05 code-review（Standards＋Spec 雙代理）＋修復（資料形狀、特效被清、文字可見性、token 化）
- [x] 05 commit＋auto-push

## 工單 06 — 整合驗收與文件同步

- [x] 06 TDD：先寫測試（全流程 E2E、三種降級情境）
- [x] 06 實作：整合驗收＋文件同步＋spec／工單 completed＋歸檔
- [x] 06 全量閘門綠燈（49/49）＋三情境 E2E 零 console 錯誤
- [x] 06 code-review（Standards＋Spec 雙代理）＋修復（E2E 斷言、文件矛盾、破產畫面 bug）
- [x] 06 commit＋auto-push

## 收尾

- [x] 最後一次 code-review＋修復（與 06 合併）
- [x] 回報完成情況（詳細、通俗說明）
