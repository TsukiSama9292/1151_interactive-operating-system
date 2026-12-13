"use client";

import type { Card } from "../lib/types";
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

// 抽卡面板：卡面、效果與知識補充三段清楚分層，關閉後才交給核心結算。
export default function CardPanel({ card, deck, onOk }: CardPanelProps) {
  const dialog = useDialogFocus();
  return (
    <div className="modal">
      <div className={`modal-card card-face${deck === "fate" ? " fate" : ""}`} role="dialog" aria-modal="true" aria-labelledby="card-title" ref={dialog}>
        <p className="card-deck">{deck === "chance" ? "機會卡" : "命運卡"}</p>
        <h2 id="card-title">{card.title}</h2>
        <p className="card-meme">「{card.meme}」</p>
        <p className="card-effect">效果：{effectText(card)}</p>
        <div className="card-knowledge">
          <h3>知識補充</h3>
          <p>{card.knowledge}</p>
        </div>
        <div className="modal-actions">
          <button className="btn primary" type="button" onClick={onOk}>知道了</button>
        </div>
      </div>
    </div>
  );
}
