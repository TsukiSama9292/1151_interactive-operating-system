"use client";

import type { Card } from "../lib/types";
import { characterArt } from "../lib/art";
import { useDialogFocus } from "./useDialogFocus";

interface CardPanelProps {
  card: Card;
  deck: string;
  onOk: () => void;
}

function effectText(card: Card): string {
  const e = card.effect ?? {};
  const parts: string[] = [];
  if (typeof e.gpu === "number") parts.push(`${e.gpu > 0 ? "+" : ""}${e.gpu} GPU`);
  if (typeof e.move === "number") parts.push(`移動 ${e.move} 格`);
  if (e.skip) parts.push(`暫停 ${e.skip} 回合`);
  if (e.reroll) parts.push("再擲一次");
  return parts.join("・") || "無";
}

export default function CardPanel({ card, deck, onOk }: CardPanelProps) {
  const dialog = useDialogFocus();
  return (
    <div className="modal">
      <div className={`modal-card card-face${deck === "fate" ? " fate" : ""}`} role="dialog" aria-modal="true" aria-labelledby="card-title" ref={dialog}>
        <p className="quiz-meta">{deck === "chance" ? "機會卡" : "命運卡"}</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="card-art" src={characterArt[card.art]} alt={`${card.title} 插圖`} />
        <h2 id="card-title">{card.title}</h2>
        <p className="card-meme">{card.meme}</p>
        <p className="card-effect">效果：{effectText(card)}</p>
        <p className="card-knowledge">{card.knowledge}</p>
        <div className="modal-actions">
          <button className="btn primary" type="button" onClick={onOk}>知道了</button>
        </div>
      </div>
    </div>
  );
}
