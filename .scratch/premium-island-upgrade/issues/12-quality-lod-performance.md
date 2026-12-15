# 12: 品質級、LOD 與效能降級

**What to build:** high／medium／low 三級都有新造型，low 不是退回方塊；三級各自決定模型面數、貼圖解析度、環境動態、後製與陰影。畫質選單可選 auto／high／medium／low，掉幀時自適應解析度，素材載入失敗時個別模型以程序化替代物補位。目標是 RTX 3050 6GB 在 1600×1000 與 1024×768 都跑 60fps。

**Blocked by:** 09（13 款格磚模型與名牌）、10（代表物、骰子與移動動畫）、11（海鳥與環境動態）

**Status:** ready-for-agent

- [ ] high：完整模型、1K 貼圖、完整環境動態、Bloom＋SSAO、2048 陰影。
- [ ] medium：中面數模型、1K 或 512px 貼圖、部分動態、Bloom、1024 陰影。
- [ ] low：低面數模型、512px 貼圖、關閉非必要動態與後製、關閉陰影，但格磚仍有主題造型。
- [ ] 畫質選單可選 auto／high／medium／low，偏好寫入既有畫質 key；清除遊戲存檔不重置畫質。
- [ ] 自適應解析度沿用現有機制：掉幀降 DPR，回升後延遲恢復。
- [ ] 個別 3D 素材載入失敗時以程序化替代物補位，場景不白屏。
- [ ] WebGL 不可用時不崩潰，交由完整 2D 棋盤降級接手。
- [ ] RTX 3050 6GB 在 1600×1000 與 1024×768 的 high／low 實測 60fps；draw calls、triangles、VRAM、frame time 記錄在開發文件。
- [ ] CI 不硬性比對 frame time；截圖驗收 high／low 差異與 low 可玩性。
- [ ] `pnpm test`、`pnpm typecheck`、`pnpm lint` 全綠。
