"use client";

interface DiceRowProps {
  canRoll: boolean;
  moving: boolean;
  dice: number;
  hint: string;
  cvStatus: string;
  canUndo: boolean;
  undoReason: string;
  onRoll: () => void;
  onConfirm: () => void;
  onUndo: () => void;
}

export default function DiceRow({
  canRoll, moving, dice, hint, cvStatus, canUndo, undoReason, onRoll, onConfirm, onUndo,
}: DiceRowProps) {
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
        <div className="undo-wrap">
          <button
            className="btn ghost"
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            aria-describedby={!canUndo && undoReason ? "undo-reason" : undefined}
          >
            撤回
          </button>
          {!canUndo && undoReason && <span className="undo-reason" id="undo-reason">{undoReason}</span>}
        </div>
      </div>
      <p className="hint-line">{hint}</p>
      <p className="hint-line" role="status" aria-live="polite">{cvStatus}</p>
    </>
  );
}
