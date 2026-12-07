"use client";

import type { Card } from "../lib/types";
import { useDialogFocus } from "./useDialogFocus";

interface CardPanelProps {
  card: Card;
  deck: string;
  onOk: () => void;
}

export default function CardPanel({ card, deck, onOk }: CardPanelProps) {
  const dialog = useDialogFocus();
  return (
    <div className="modal">
      <div className="modal-card card-face" role="dialog" aria-modal="true" aria-labelledby="card-title" ref={dialog}>
        <p className="quiz-meta">{deck === "chance" ? "機會卡" : "命運卡"}</p>
        <h2 id="card-title">{card.title}</h2>
        <p className="card-meme">{card.meme}</p>
        <p className="card-knowledge">{card.knowledge}</p>
        <div className="modal-actions">
          <button className="btn primary" type="button" onClick={onOk}>知道了</button>
        </div>
      </div>
    </div>
  );
}
