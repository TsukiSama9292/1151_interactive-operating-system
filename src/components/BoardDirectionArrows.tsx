// 起點下方的小箭頭覆蓋層：只在起點格正下方一點點劃一個向左箭頭（沿底邊往左走的第一步）。
// 純裝飾（完整方向在規則文字與 aria-label），故 aria-hidden；座標來自 board-map.ts。
import { BOARD_MAP, boardDirectionArrows } from "../lib/board-map";

export default function BoardDirectionArrows({ className }: { className?: string }) {
  const [bx0, by0, bx1, by1] = BOARD_MAP.boardRect;
  const bw = bx1 - bx0;
  const bh = by1 - by0;
  return (
    <svg
      className={className}
      viewBox={`0 0 ${bw} ${bh}`}
      preserveAspectRatio="none"
      data-direction-arrows="true"
      aria-hidden="true"
      focusable="false"
    >
      {boardDirectionArrows().map((arrow) => (
        <g
          key={`${arrow.from}-${arrow.to}-start`}
          transform={`translate(${arrow.x} ${arrow.y})`}
          data-direction-from={arrow.from}
          data-direction-to={arrow.to}
          data-direction-start="true"
        >
          {/* 白色光暈底線確保在地圖邊緣與留白上都看得清楚，上面再畫深色小箭頭。 */}
          <path d="M 85 0 L -85 0 M -45 -40 L -85 0 L -45 40" className="dir-start-arrow-halo" />
          <path d="M 85 0 L -85 0 M -45 -40 L -85 0 L -45 40" className="dir-start-arrow" />
        </g>
      ))}
    </svg>
  );
}
