import { arucoMarkers } from "../lib/data";
import type { PieceSpec } from "../lib/player-piece";
import {
  PIECE_EDGE_MM,
  PIECE_NET_HEIGHT_MM,
  PIECE_NET_WIDTH_MM,
  PIECE_TAB_MM,
} from "../lib/printables";

interface PieceNetProps {
  spec: PieceSpec;
}

function markerPattern(markerId: number): number[][] {
  const pattern = arucoMarkers.patterns[String(markerId)];
  if (!pattern) throw new Error(`ArUco marker ${markerId} has no pattern`);
  return pattern;
}

// 六面正方體展開圖：中央頂面（ArUco）、四側面＋底面（顏色＋編號）、四個黏合舌。
export default function PieceNet({ spec }: PieceNetProps) {
  const markerId = arucoMarkers.players[spec.index];
  if (typeof markerId !== "number") throw new Error(`player ${spec.number} has no ArUco marker`);
  const pattern = markerPattern(markerId);
  const e = PIECE_EDGE_MM;
  const t = PIECE_TAB_MM;
  const label = `玩家 ${spec.number}`;

  // 9 條摺線：5 條面與面的交界＋4 條黏合舌根部。
  const folds: [number, number, number, number][] = [
    [e, 0, e * 2, 0],
    [e, e, e * 2, e],
    [e, e * 2, e * 2, e * 2],
    [e, e * 3, e * 2, e * 3],
    [0, e, 0, e * 2],
    [e, e, e, e * 2],
    [e * 2, e, e * 2, e * 2],
    [e * 3, e, e * 3, e * 2],
    [e * 4, e, e * 4, e * 2],
  ];

  return (
    <svg
      viewBox={`-${t + 3} -${t + 3} ${PIECE_NET_WIDTH_MM + 6} ${PIECE_NET_HEIGHT_MM + 6}`}
      width={`${PIECE_NET_WIDTH_MM + 6}mm`}
      height={`${PIECE_NET_HEIGHT_MM + 6}mm`}
      className={`piece-net piece-net--${spec.number}`}
      role="img"
      aria-label={`${label} 代表物展開圖，頂面 ArUco ${markerId}，成品邊長 ${e} mm`}
      data-piece-number={spec.number}
      data-marker-id={markerId}
    >
      <title>{`${label} 代表物 — 沿實線剪下、虛線摺起；頂面 ArUco ${markerId}`}</title>

      {/* 黏合舌：先畫在底層，再讓面覆蓋接邊。 */}
      <g data-net-tabs className="net-tabs">
        <polygon points={`${e},0 ${e * 2},0 ${e * 2 - t / 2},${-t} ${e + t / 2},${-t}`} />
        <polygon points={`0,${e} 0,${e * 2} ${-t},${e * 2 - t / 2} ${-t},${e + t / 2}`} />
        <polygon points={`${e},${e * 3} ${e * 2},${e * 3} ${e * 2 - t / 2},${e * 3 + t} ${e + t / 2},${e * 3 + t}`} />
        <polygon points={`${e * 4},${e} ${e * 4},${e * 2} ${e * 4 + t},${e * 2 - t / 2} ${e * 4 + t},${e + t / 2}`} />
      </g>

      <g data-net-faces className="net-faces">
        {/* 四個側面＋底面（夾在右側） */}
        <rect x={e} y={0} width={e} height={e} className="net-face" />
        <rect x={e} y={e * 2} width={e} height={e} className="net-face" />
        <rect x={0} y={e} width={e} height={e} className="net-face" />
        <rect x={e * 2} y={e} width={e} height={e} className="net-face" />
        <rect x={e * 3} y={e} width={e} height={e} className="net-face" />
        {/* 頂面保持白底，ArUco 需要高對比與安靜區 */}
        <rect x={e} y={e} width={e} height={e} className="net-face--top" />
      </g>

      {/* 「玩家 N」：細體小字（邊長 24% ≈ 2.9mm），寬度約 8mm，完整落在 12mm 面內不溢出。 */}
      <g data-net-labels className="net-labels" fontFamily="var(--font)" fontSize={e * 0.24} fontWeight={300} textAnchor="middle">
        <text x={e * 1.5} y={e / 2} dominantBaseline="central">{label}</text>
        <text x={e * 1.5} y={e * 2.5} dominantBaseline="central">{label}</text>
        <text x={e / 2} y={e * 1.5} dominantBaseline="central" transform={`rotate(-90 ${e / 2} ${e * 1.5})`}>{label}</text>
        <text x={e * 2.5} y={e * 1.5} dominantBaseline="central" transform={`rotate(-90 ${e * 2.5} ${e * 1.5})`}>{label}</text>
        <text x={e * 3.5} y={e * 1.5} dominantBaseline="central" transform={`rotate(-90 ${e * 3.5} ${e * 1.5})`}>{label}</text>
      </g>

      {/* ArUco：頂面中央比例標記（邊長 2/3），四周留安靜區。 */}
      <g data-marker-grid={markerId} transform={`translate(${e + e / 6} ${e + e / 6})`}>
        {pattern.map((row, r) =>
          row.map((bit, c) => (
            <rect
              key={`${r}-${c}`}
              x={(c * ((e * 2) / 3)) / 6}
              y={(r * ((e * 2) / 3)) / 6}
              width={((e * 2) / 3) / 6}
              height={((e * 2) / 3) / 6}
              className={bit ? "net-marker-bit net-marker-bit--on" : "net-marker-bit"}
            />
          ))
        )}
      </g>

      {/* 摺線：白色底線蓋掉剪裁實線，再疊黑色虛線；含四個黏合舌根部。 */}
      <g data-net-folds className="net-folds" fill="none">
        {folds.map(([x1, y1, x2, y2], index) => (
          <g key={index} data-fold={index}>
            <line className="net-fold-base" x1={x1} y1={y1} x2={x2} y2={y2} />
            <line className="net-fold-dash" x1={x1} y1={y1} x2={x2} y2={y2} />
          </g>
        ))}
      </g>
    </svg>
  );
}
