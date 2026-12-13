"use client";

interface DiceRowProps {
  canRoll: boolean;
  rollReason: string;
  moving: boolean;
  animating: boolean;
  skipReason: string;
  dice: number;
  hint: string;
  cvStatus: string;
  canUndo: boolean;
  undoReason: string;
  canConfirm: boolean;
  confirmReason: string;
  cameraOn: boolean;
  cameraReason: string;
  onRoll: () => void;
  onConfirm: () => void;
  onUndo: () => void;
  onSkip: () => void;
  onCamera: () => void;
}

// 行動列：主要行動（擲骰／確認移動）依階段只有一個 primary；
// 其餘按鈕禁用時把原因文字接在旁邊，讓玩家知道「為什麼不能按」。
export default function DiceRow({
  canRoll, rollReason, moving, animating, skipReason, dice, hint, cvStatus,
  canUndo, undoReason, canConfirm, confirmReason, cameraOn, cameraReason,
  onRoll, onConfirm, onUndo, onSkip, onCamera,
}: DiceRowProps) {
  return (
    <div className="action-zone">
      <div className="action-bar" role="group" aria-label="回合行動">
        <button
          className={`btn${canRoll ? " primary" : ""}`}
          type="button"
          onClick={onRoll}
          disabled={!canRoll}
          aria-describedby={!canRoll && rollReason ? "roll-reason" : undefined}
        >
          擲骰
        </button>
        <div className="dice" aria-label="骰子點數">{moving ? dice : "–"}</div>
        <button
          className={`btn${canConfirm ? " primary" : ""}`}
          type="button"
          onClick={onConfirm}
          disabled={!canConfirm}
          aria-describedby={!canConfirm && confirmReason ? "confirm-reason" : undefined}
          aria-label="以目前辨識到的代表物位置確認移動"
        >
          手動確認
        </button>
        <button
          className="btn"
          type="button"
          aria-pressed={cameraOn}
          disabled={animating}
          aria-describedby={animating && cameraReason ? "camera-reason" : undefined}
          onClick={onCamera}
        >
          {cameraOn ? "關閉相機" : "開啟相機"}
        </button>
        <button
          className="btn ghost"
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          aria-describedby={!canUndo && undoReason ? "undo-reason" : undefined}
        >
          撤回
        </button>
        {animating && (
          <button className="btn" type="button" onClick={onSkip}>跳過動畫</button>
        )}
      </div>
      <div className="action-reasons">
        {!canRoll && rollReason && <p className="action-reason" id="roll-reason">{rollReason}</p>}
        {!canConfirm && confirmReason && <p className="action-reason" id="confirm-reason">{confirmReason}</p>}
        {!canUndo && undoReason && <p className="action-reason" id="undo-reason">{undoReason}</p>}
        {animating && cameraReason && <p className="action-reason" id="camera-reason">{cameraReason}</p>}
      </div>
      <p className="hint-line">{hint}</p>
      {skipReason && <p className="hint-line" id="animation-reason" role="status">{skipReason}</p>}
      {cvStatus && <p className="hint-line" role="status" aria-live="polite">{cvStatus}</p>}
    </div>
  );
}
