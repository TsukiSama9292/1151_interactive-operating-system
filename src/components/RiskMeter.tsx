"use client";

interface RiskMeterProps {
  risk: number;
  max: number;
}

// 全桌共用的 AI 風險計量表：數字＋格點，不以顏色單獨傳達危險程度。
export default function RiskMeter({ risk, max }: RiskMeterProps) {
  const safeMax = Math.max(1, max);
  const value = Math.max(0, Math.min(safeMax, risk));
  const warning = value === safeMax - 1;
  return (
    <div className={`risk-meter${warning ? " warning" : ""}${value >= safeMax ? " critical" : ""}`}>
      <span className="risk-label">AI 風險</span>
      <span
        className="risk-pips"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={value}
        aria-label={`全桌 AI 風險 ${value}／${safeMax}`}
      >
        {Array.from({ length: safeMax }, (_, index) => (
          <span key={index} className={`risk-pip${index < value ? " on" : ""}`} aria-hidden="true" />
        ))}
      </span>
      <span className="risk-number">{value}／{safeMax}</span>
      <span className="risk-warning" role="status" aria-live="polite">
        {warning ? "⚠️ 即將觸發合作危機" : ""}
      </span>
    </div>
  );
}
