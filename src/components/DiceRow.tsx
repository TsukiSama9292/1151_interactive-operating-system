"use client";

interface DiceRowProps {
  canRoll: boolean;
  moving: boolean;
  dice: number;
  hint: string;
  cvStatus: string;
  onRoll: () => void;
  onConfirm: () => void;
}

export default function DiceRow({ canRoll, moving, dice, hint, cvStatus, onRoll, onConfirm }: DiceRowProps) {
  return (
    <>
      <div className="dice-row">
        <button className="btn primary" type="button" onClick={onRoll} disabled={!canRoll}>擲骰</button>
        <div className="dice" aria-label="骰子點數">{moving ? dice : "–"}</div>
        <button
          className="btn"
          type="button"
          onClick={onConfirm}
          disabled={!moving}
          aria-label="以目前辨識到的代表物位置確認移動"
        >
          手動確認
        </button>
      </div>
      <p className="hint-line">{hint}</p>
      <p className="hint-line" role="status" aria-live="polite">{cvStatus}</p>
    </>
  );
}
