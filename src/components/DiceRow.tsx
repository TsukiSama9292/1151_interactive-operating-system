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
  const reasons: [string, string][] = [];
  if (!canRoll && rollReason) reasons.push(["roll-reason", rollReason]);
  if (!canConfirm && confirmReason) reasons.push(["confirm-reason", confirmReason]);
  if (animating && cameraReason) reasons.push(["camera-reason", cameraReason]);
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
        {moving && <div className="dice" aria-label="骰子點數">{dice}</div>}
        {moving && (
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
        )}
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
          title={!canUndo && undoReason ? undoReason : undefined}
        >
          撤回
        </button>
        {animating && (
          <button className="btn" type="button" onClick={onSkip}>跳過動畫</button>
        )}
      </div>
      {reasons.length > 0 && (
        <div className="action-reasons">
          {reasons.map(([id, reason]) => <p className="action-reason" id={id} key={id}>{reason}</p>)}
        </div>
      )}
      {!canUndo && undoReason && <p className="sr-only" id="undo-reason">{undoReason}</p>}
      {hint && <p className="hint-line">{hint}</p>}
      {skipReason && <p className="hint-line" id="animation-reason" role="status">{skipReason}</p>}
      {cvStatus && <p className="hint-line" role="status" aria-live="polite">{cvStatus}</p>}
    </div>
  );
}
