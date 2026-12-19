"use client";

import { useState } from "react";
import type { Card } from "../lib/types";
import { cardArt } from "../lib/card-assets";
import { useDialogFocus } from "./useDialogFocus";

interface CardPanelProps {
  card: Card;
  deck: string;
  onApply: () => void;
}

const DECK_UI: Record<string, { badge: string; label: string }> = {
  chance: { badge: "機", label: "機會卡" },
  fate: { badge: "命", label: "命運卡" },
};

/** 固定效果文字：與卡面烘焙文字一致（正值加號、負值減號）。 */
function fixedEffectText(gpu: number): string {
  if (gpu > 0) return `固定效果：+${gpu} GPU`;
  if (gpu < 0) return `固定效果：−${Math.abs(gpu)} GPU`;
  return "固定效果：0 GPU";
}

// 迷因效果卡：卡圖（文字已烘焙，直式 928×1200）＋真實文字並陳，唯一操作是「套用效果」。
// 卡圖載入失敗時只隱藏圖片，文字與按鈕仍完整可用。
const CARD_ART_WIDTH = 928;
const CARD_ART_HEIGHT = 1200;
export default function CardPanel({ card, deck, onApply }: CardPanelProps) {
  const dialog = useDialogFocus();
  const [artFailed, setArtFailed] = useState(false);
  const art = cardArt(card);
  const deckUi = DECK_UI[deck] ?? DECK_UI.fate;
  const badge = deckUi.badge;
  const deckLabel = deckUi.label;

  return (
    <div className="modal">
      <div
        className={`modal-card card-face${deck === "fate" ? " fate" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="card-title"
        ref={dialog}
      >
        <p className="sr-only" role="status" aria-live="polite">
          {`${deckLabel}「${card.title}」。${fixedEffectText(card.effect.gpu)}。${card.explanation}`}
        </p>

        <p className="card-deck">
          <span className="card-badge" aria-hidden="true">{badge}</span>
          {deckLabel}
        </p>
        <h2 id="card-title">{card.title}</h2>

        {art && !artFailed && (
          <div className="card-art">
            {/* 卡牌圖是執行期由 card-assets.json 查找的教材素材，尺寸不固定，用原生 img 保留比例。 */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={art.path}
              alt={art.alt}
              width={CARD_ART_WIDTH}
              height={CARD_ART_HEIGHT}
              loading="eager"
              onError={() => setArtFailed(true)}
            />
            <p className="card-credit">圖：{art.credit}（課堂使用）</p>
          </div>
        )}

        <p className="card-scenario">
          <strong>{fixedEffectText(card.effect.gpu)}</strong>
        </p>
        <p className="card-scenario">{card.explanation}</p>

        <div className="modal-actions">
          <button className="btn primary" type="button" onClick={onApply} autoFocus>
            套用效果
          </button>
        </div>
      </div>
    </div>
  );
}
