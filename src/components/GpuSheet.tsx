import { config } from "../lib/data";
import {
  GPU_SHEET_COLUMNS,
  GPU_SHEET_COUNT,
  GPU_SHEET_HEIGHT_MM,
  GPU_SHEET_ROWS,
  GPU_SHEET_WIDTH_MM,
  gpuChipBoxes,
  type GpuChipBox,
} from "../lib/printables";

interface GpuSheetProps {
  count?: number;
}

// 列印版晶片：白底金框＋虛線剪裁外框；輪廓與畫面 GpuChip 相同（金框、12 腳、GPU 字樣），
// 白底是為了省墨與剪裁對位。
function Chip({ box }: { box: GpuChipBox }) {
  const s = box.size;
  // 以 30mm 為基準等比換算，日後改晶片尺寸不會讓腳位與文字跑位。
  const u = s / 30;
  const pad = 1.5 * u;
  const body = s - pad * 2;
  const pins: [number, number, number, number][] = [];
  for (const p of [11.5 * u, 16.5 * u, 21.5 * u]) {
    pins.push([p, 3.5 * u, p, 7 * u]);
    pins.push([p, 23 * u, p, 26.5 * u]);
    pins.push([3.5 * u, p, 7 * u, p]);
    pins.push([23 * u, p, 26.5 * u, p]);
  }

  return (
    <g data-gpu-index={box.index} transform={`translate(${box.x} ${box.y})`}>
      {/* 虛線是剪裁線；實體紙片成品 30mm 見方。 */}
      <rect className="gpu-cut" width={s} height={s} />
      <rect className="gpu-body" x={pad} y={pad} width={body} height={body} rx={3.2 * u} />
      <rect className="gpu-tint" x={8.5 * u} y={8.5 * u} width={13 * u} height={13 * u} rx={2 * u} />
      <g className="gpu-pins" strokeLinecap="round">
        {pins.map(([x1, y1, x2, y2], index) => (
          <line key={index} x1={x1} y1={y1} x2={x2} y2={y2} />
        ))}
      </g>
      <text
        className="gpu-label"
        x={s / 2}
        y={s / 2 + 2.1 * u}
        textAnchor="middle"
        fontFamily="var(--font)"
        fontSize={6.2 * u}
        fontWeight={700}
      >
        GPU
      </text>
      <text
        className="gpu-serial"
        x={s - 3.5 * u}
        y={s - 3.5 * u}
        textAnchor="end"
        fontFamily="var(--font)"
        fontSize={3.2 * u}
      >
        {box.index}
      </text>
    </g>
  );
}

// 列印素材：30 張 GPU 紙片，A4 直式 5 欄 × 6 列。
export default function GpuSheet({ count = GPU_SHEET_COUNT }: GpuSheetProps) {
  const total = Math.max(0, Math.min(count, GPU_SHEET_COUNT));
  const chips = gpuChipBoxes()
    .slice(0, total)
    .map((box) => <Chip key={box.index} box={box} />);

  return (
    <svg
      viewBox={`0 0 ${GPU_SHEET_WIDTH_MM} ${GPU_SHEET_HEIGHT_MM}`}
      width={`${GPU_SHEET_WIDTH_MM}mm`}
      height={`${GPU_SHEET_HEIGHT_MM}mm`}
      className="gpu-sheet"
      role="img"
      aria-label={`GPU 紙片整版，共 ${GPU_SHEET_COUNT} 張，1 張 = 1 GPU`}
      data-gpu-sheet={GPU_SHEET_COUNT}
    >
      <title>{`GPU 紙片 — 共 ${GPU_SHEET_COUNT} 張，${GPU_SHEET_COLUMNS}×${GPU_SHEET_ROWS} 排列，1 張 = 1 GPU`}</title>
      <rect className="gpu-sheet-paper" width={GPU_SHEET_WIDTH_MM} height={GPU_SHEET_HEIGHT_MM} />
      <text
        className="gpu-sheet-title"
        x={GPU_SHEET_WIDTH_MM / 2}
        y={9}
        textAnchor="middle"
        fontFamily="var(--font)"
        fontSize={6}
        fontWeight={700}
      >
        GPU 紙片（1 張 = 1 GPU・全場 {config.gpuTotal} 張）
      </text>
      <text
        className="gpu-sheet-note"
        x={GPU_SHEET_WIDTH_MM / 2}
        y={14.5}
        textAnchor="middle"
        fontFamily="var(--font)"
        fontSize={3.6}
      >
        沿虛線剪下；建議 200 g/m² 卡紙或護貝後重複使用
      </text>
      {chips}
    </svg>
  );
}
