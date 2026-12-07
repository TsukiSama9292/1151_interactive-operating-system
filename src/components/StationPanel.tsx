"use client";

import type { Player, StationPending } from "../lib/types";
import { useDialogFocus } from "./useDialogFocus";

interface StationPanelProps {
  pending: NonNullable<StationPending>;
  players: Player[];
  current: Player;
  onAction: (action: "buy" | "pay" | "decline") => void;
}

export default function StationPanel({ pending, players, current, onAction }: StationPanelProps) {
  const { tile, ownerId, canBuy, canPay, toll } = pending;
  const dialog = useDialogFocus();
  const owner = players.find((player) => player.id === ownerId) ?? null;

  let info: string;
  if (!owner) info = `價格 ${tile.price} GPU（你有 ${current.gpu} GPU）`;
  else if (owner.id === current.id) info = "這是你的算力站，安心通過。";
  else info = `${tile.name} 屬於 ${owner.name}，過路費 ${toll} GPU（你有 ${current.gpu} GPU）`;

  const showBuy = !owner && canBuy;
  const showPay = !!owner && owner.id !== current.id && canPay;
  const shortOnToll = !!owner && owner.id !== current.id && current.gpu < toll;

  return (
    <div className="modal">
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="station-title" ref={dialog}>
        <h2 id="station-title">{tile.name}</h2>
        <p className="card-knowledge">{info}</p>
        <div className="modal-actions">
          {showBuy && <button className="btn primary" type="button" onClick={() => onAction("buy")}>購買</button>}
          {showPay && <button className="btn primary" type="button" onClick={() => onAction("pay")}>支付 {toll} GPU</button>}
          {shortOnToll && <button className="btn primary" type="button" onClick={() => onAction("pay")}>現金不足，仍須支付（需 {toll}）</button>}
          <button className="btn ghost" type="button" disabled={shortOnToll} onClick={() => onAction("decline")}>
            {shortOnToll ? "現金不足，不得放棄" : !owner && !canBuy ? "現金不足，放棄" : owner?.id === current.id ? "繼續" : "放棄"}
          </button>
        </div>
      </div>
    </div>
  );
}
