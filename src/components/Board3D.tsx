"use client";

import { useEffect, useRef, useState } from "react";
import { createBoardScene, type BoardScene } from "../lib/board-scene";
import { prefersReducedMotion } from "../lib/ar-scene";
import type { GameContext, GameState } from "../lib/types";

const NO_LIT_TILES: number[] = [];
const IDLE_DICE = { value: 1, rolling: false };

interface Board3DProps {
  board: GameContext["board"];
  players: GameState["players"];
  turnIndex: number;
  walkTile?: number | null;
  litTiles?: number[];
  dice?: { value: number; rolling: boolean };
  followIndex?: number | null;
  enabled: boolean;
  focusRequest?: { index: number; key: number } | null;
  onSelect: (index: number) => void;
  onReady?: (available: boolean) => void;
}

export default function Board3D({
  board, players, turnIndex, walkTile = null, litTiles = NO_LIT_TILES, dice = IDLE_DICE,
  followIndex = null, enabled, focusRequest = null, onSelect, onReady,
}: Board3DProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<BoardScene | null>(null);
  const rafRef = useRef(0);
  const onSelectRef = useRef(onSelect);
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">("loading");

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const box = wrap.getBoundingClientRect();
    const scene = createBoardScene(canvas, board, {
      width: box.width || 720,
      height: box.height || 720,
      reducedMotion: prefersReducedMotion(),
    });
    if (!scene) {
      setStatus("fallback");
      onReady?.(false);
      return;
    }
    sceneRef.current = scene;
    setStatus("ready");
    onReady?.(true);

    let disposed = false;
    const animate = () => {
      if (disposed) return;
      scene.setReducedMotion(prefersReducedMotion());
      scene.render();
      rafRef.current = requestAnimationFrame(animate);
    };
    rafRef.current = requestAnimationFrame(animate);

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      scene.resize(rect.width || 720, rect.height || 720);
    };
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
    observer?.observe(wrap);
    window.addEventListener("resize", resize);

    return () => {
      disposed = true;
      observer?.disconnect();
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(rafRef.current);
      scene.dispose();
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
    sceneRef.current?.setDice(dice.value, dice.rolling);
  }, [dice]);

  useEffect(() => {
    if (followIndex === null) sceneRef.current?.restoreView();
    else sceneRef.current?.focusTile(followIndex);
  }, [followIndex]);

  return (
    <div className="board-3d" ref={wrapRef} data-testid="board-3d">
      <canvas
        ref={canvasRef}
        className="board-3d-canvas"
        aria-label="3D 棋盤，可用滑鼠旋轉、平移與縮放"
        role="img"
        onClick={(event) => {
          if (!enabled) return;
          const index = sceneRef.current?.pickTile(event.clientX, event.clientY);
          if (index !== null && index !== undefined) onSelectRef.current(index);
        }}
      />
      {status === "loading" && <p className="board-loading" role="status">載入 3D 棋盤…</p>}
      {status === "fallback" && <p className="board-loading" role="status">此瀏覽器無法使用 3D，已切換 2D 棋盤。</p>}
    </div>
  );
}
