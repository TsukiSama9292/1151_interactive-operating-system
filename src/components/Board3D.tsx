"use client";

import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from "react";
import { createBoardScene, type AssetLoadState, type BoardScene } from "../lib/board-scene";
import { parseQualityTier, type QualityTier } from "../lib/board-quality";
import { CAMERA_DEFAULTS } from "../lib/board-space";
import { prefersReducedMotion } from "../lib/ar-scene";
import { config } from "../lib/data";
import type { GameContext, GameState } from "../lib/types";

const NO_LIT_TILES: number[] = [];
const IDLE_DICE = { value: 1, rolling: false };

// 驗收截圖可用 ?quality=low|medium|high 對照畫質；正式品質級解析歸工單 17。
function qualityFromUrl(): QualityTier | null {
  if (typeof window === "undefined") return null;
  return parseQualityTier(new URLSearchParams(window.location.search).get("quality"));
}

interface Board3DProps {
  board: GameContext["board"];
  players: GameState["players"];
  turnIndex: number;
  walkTile?: number | null;
  litTiles?: number[];
  dice?: { value: number; rolling: boolean };
  /** 跳過動畫訊號：每次跳過／手動選格遞增，場景即時落定骰子與代表物。 */
  snapSignal?: number;
  followIndex?: number | null;
  enabled: boolean;
  /** 建立鏡頭只在整頁第一次掛載時播放；相機 AR 來回切換不重播。 */
  playIntro?: boolean;
  /** 畫質級（後製、陰影、環境反射）；未給時依網址參數，仍無則依渲染器偵測（軟體渲染退 low，其餘 high）。 */
  quality?: QualityTier;
  onIntroEnd?: () => void;
  focusRequest?: { index: number; key: number } | null;
  onSelect: (index: number) => void;
  onReady?: (available: boolean) => void;
  /** AR 疊合模式：透明畫布（相機畫面透出）＋鏡頭由實體棋盤姿態驅動；true 時 Orbit 停用。 */
  arAnchored?: boolean;
}

export interface BoardSceneHandle {
  boardSpace: NonNullable<ReturnType<typeof createBoardScene>>["boardSpace"];
  setArMode: (enabled: boolean) => void;
  setArPose: (
    pos: [number, number, number],
    look: [number, number, number],
    rotation: { r1: [number, number, number]; r2: [number, number, number]; r3: [number, number, number] },
    opts: {
      focalPx?: number;
      videoWidth?: number;
      videoHeight?: number;
      principalPoint?: [number, number];
      canvasWidth?: number;
      canvasHeight?: number;
    }
  ) => void;
}

export default forwardRef<BoardSceneHandle, Board3DProps>(function Board3D(
  {
    board, players, turnIndex, walkTile = null, litTiles = NO_LIT_TILES, dice = IDLE_DICE,
    snapSignal = 0, followIndex = null, enabled, playIntro = true, quality, onIntroEnd, focusRequest = null,
    onSelect, onReady, arAnchored = false,
  }: Board3DProps,
  ref
) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<BoardScene | null>(null);
  const rafRef = useRef(0);
  const introTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onSelectRef = useRef(onSelect);
  const qualityRef = useRef(quality);
  const playIntroRef = useRef(playIntro);
  const onIntroEndRef = useRef(onIntroEnd);
  const arAnchoredRef = useRef(arAnchored);
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">("loading");
  // ?perf=1 顯示效能統計 overlay（開發／預算量測用，一般玩家不顯示）。
  const [perfOn] = useState(() =>
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("perf") === "1");
  const [perfText, setPerfText] = useState("");
  const [assets, setAssets] = useState<AssetLoadState>({ status: "loading", loaded: 0, total: 0, failed: [] });
  const [introPlaying, setIntroPlaying] = useState(() => playIntro && !prefersReducedMotion());

  useEffect(() => {
    playIntroRef.current = playIntro;
    qualityRef.current = quality;
    onIntroEndRef.current = onIntroEnd;
    arAnchoredRef.current = arAnchored;
  }, [playIntro, quality, onIntroEnd, arAnchored]);

  const endIntro = () => {
    if (introTimer.current) clearTimeout(introTimer.current);
    introTimer.current = null;
    setIntroPlaying(false);
  };

  const skipIntro = () => {
    endIntro();
    sceneRef.current?.skipIntro();
    onIntroEndRef.current?.();
  };

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    sceneRef.current?.setArMode(arAnchored);
  }, [arAnchored]);

  useImperativeHandle(ref, () => ({
    get boardSpace() {
      return sceneRef.current?.boardSpace as BoardSceneHandle["boardSpace"];
    },
    setArMode: (enabled: boolean) => sceneRef.current?.setArMode(enabled),
    setArPose: (pos, look, rotation, opts) => sceneRef.current?.setArPose(pos, look, rotation, opts),
  }), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    let disposed = false;
    let scene: BoardScene | null = null;
    let observer: ResizeObserver | null = null;
    let resize: (() => void) | null = null;

    // 建立鏡頭的 2 秒從「頁面載入完成」起算；載入期間先不播，慢網路才不會錯過開場。
    const mount = () => {
      if (disposed) return;
      const box = wrap.getBoundingClientRect();
      scene = createBoardScene(canvas, board, {
        width: box.width || 720,
        height: box.height || 720,
        reducedMotion: prefersReducedMotion(),
        intro: playIntroRef.current,
        quality: qualityRef.current ?? qualityFromUrl() ?? undefined,
        walkStepMs: config.walkStepMs,
        onAssets: setAssets,
        transparent: arAnchoredRef.current,
      });
      if (!scene) {
        setStatus("fallback");
        setAssets({ status: "fallback", loaded: 0, total: 0, failed: [] });
        onReady?.(false);
        return;
      }
      sceneRef.current = scene;
      // AR 模式必須在場景建立後啟用（prop 變化 effect 可能跑在場景建立前）；否則姿態被存著但 render 不走 AR 分支。
      if (arAnchoredRef.current) scene.setArMode(true);
      setStatus("ready");
      onReady?.(true);

      if (playIntroRef.current && !prefersReducedMotion()) {
        introTimer.current = setTimeout(() => {
          introTimer.current = null;
          setIntroPlaying(false);
          onIntroEndRef.current?.();
        }, CAMERA_DEFAULTS.introDurationMs);
      }

      const activeScene = scene;
      const animate = () => {
        if (disposed) return;
        activeScene.setReducedMotion(prefersReducedMotion());
        activeScene.render();
        rafRef.current = requestAnimationFrame(animate);
      };
      rafRef.current = requestAnimationFrame(animate);

      resize = () => {
        const rect = wrap.getBoundingClientRect();
        activeScene.resize(rect.width || 720, rect.height || 720);
      };
      observer = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
      observer?.observe(wrap);
      window.addEventListener("resize", resize);
    };

    if (document.readyState === "complete") mount();
    else window.addEventListener("load", mount, { once: true });

    return () => {
      disposed = true;
      window.removeEventListener("load", mount);
      if (introTimer.current) clearTimeout(introTimer.current);
      introTimer.current = null;
      observer?.disconnect();
      if (resize) window.removeEventListener("resize", resize);
      cancelAnimationFrame(rafRef.current);
      scene?.dispose();
      sceneRef.current = null;
    };
  }, [board, onReady]);

  useEffect(() => {
    sceneRef.current?.update({ players, turnIndex, walkTile, litTiles });
  }, [players, turnIndex, walkTile, litTiles]);

  useEffect(() => {
    if (!focusRequest) return;
    sceneRef.current?.focusTile(focusRequest.index);
  }, [focusRequest]);

  useEffect(() => {
    sceneRef.current?.setDice(dice.value, dice.rolling, config.diceRollMs);
  }, [dice]);

  // 跳過落定必須在 update effect 之後執行：先套用最終格位，再清除可能新建的跳躍。
  useEffect(() => {
    if (snapSignal > 0) sceneRef.current?.skipMotion();
  }, [snapSignal]);

  useEffect(() => {
    if (followIndex === null) sceneRef.current?.restoreView();
    else sceneRef.current?.followTile(followIndex);
  }, [followIndex]);

  useEffect(() => {
    if (!perfOn) return;
    const timer = setInterval(() => {
      const stats = sceneRef.current?.perfStats();
      if (stats) setPerfText(`${stats.calls} calls · ${stats.triangles} tris · ${stats.fps} fps`);
    }, 500);
    return () => clearInterval(timer);
  }, [perfOn]);

  // 品質級變更才套用（含切回自動 undefined）；初次掛載已由建立場景時套用，不重複重建。
  const appliedQualityRef = useRef(quality);
  useEffect(() => {
    if (quality === appliedQualityRef.current) return;
    appliedQualityRef.current = quality;
    sceneRef.current?.setQuality(quality);
  }, [quality]);

  return (
    <div className="board-3d" ref={wrapRef} data-testid="board-3d" data-assets={assets.status}>
      <canvas
        ref={canvasRef}
        className="board-3d-canvas"
        aria-label="3D 棋盤，可用滑鼠旋轉、平移與縮放"
        role="img"
        onClick={(event) => {
          // 建立鏡頭期間點畫布＝跳過，不受移動階段限制。
          if (introPlaying) {
            skipIntro();
            return;
          }
          if (!enabled) return;
          const index = sceneRef.current?.pickTile(event.clientX, event.clientY);
          if (index !== null && index !== undefined) onSelectRef.current(index);
        }}
      />
      {status === "loading" && <p className="board-loading" role="status">載入 3D 棋盤…</p>}
      {status === "fallback" && <p className="board-loading" role="status">此瀏覽器無法使用 3D，已切換 2D 棋盤。</p>}
      {status === "ready" && assets.status === "loading" && (
        <p className="board-assets" role="status">
          載入 3D 素材 {assets.total > 0 ? Math.round((assets.loaded / assets.total) * 100) : 0}%
        </p>
      )}
      {status === "ready" && assets.status === "fallback" && (
        <p className="board-assets is-warning" role="status">部分 3D 素材未載入，已使用替代模型。</p>
      )}
      {perfOn && perfText && (
        <p className="perf-overlay" role="status">{perfText}</p>
      )}
      {status === "ready" && introPlaying && (
        <button className="btn ghost stage-skip" type="button" onClick={skipIntro}>
          跳過開場
        </button>
      )}
    </div>
  );
});
