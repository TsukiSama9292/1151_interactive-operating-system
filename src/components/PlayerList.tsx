import type { Player, Tile } from "../lib/types";
import { playerNumber } from "../lib/ui";
import GpuChip from "./GpuChip";

interface PlayerListProps {
  players: Player[];
  turnIndex: number;
  active: boolean;
  board?: { tiles: Tile[] };
  bank: number;
  gpuTotal: number;
  showDetails: boolean;
  onToggleDetails: () => void;
}

// 玩家列預設精簡：只留編號、名稱與 GPU；答對／答錯、所在格與銀行收進「詳情」。
export default function PlayerList({
  players, turnIndex, active, board, bank, gpuTotal, showDetails, onToggleDetails,
}: PlayerListProps) {
  return (
    <section className="player-hud" aria-label="玩家狀態">
      <div className="player-hud-row">
        <ul className="players">
        {players.map((player, index) => {
          const isActive = active && index === turnIndex;
          const skip = player.skipTurns ? `・暫停 ${player.skipTurns}` : "";
          const here = board?.tiles[player.position]?.name ?? "";
          return (
            <li
              className={`player player-${player.id}${isActive ? " active" : ""}`}
              key={player.id}
              aria-current={isActive ? "true" : undefined}
            >
              <span className={`piece-dot piece-${player.id}`} aria-hidden="true">
                {playerNumber(player.id)}
              </span>
              <span className="pname">
                {player.name}
                {showDetails && isActive && <span className="turn-tag">目前回合</span>}
              </span>
              <span className="pgpu"><GpuChip />{player.gpu} GPU{skip}</span>
              {showDetails && (
                <span className="pstat">答對 {player.stats.correct}・答錯 {player.stats.wrong}{here ? `・在 ${here}` : ""}</span>
              )}
            </li>
          );
        })}
        </ul>
        <button
          className="btn ghost hud-details-toggle"
          type="button"
          aria-expanded={showDetails}
          aria-label={showDetails ? "收合玩家詳情" : "顯示玩家詳情"}
          onClick={onToggleDetails}
        >
          {showDetails ? "收合" : "詳情"}
        </button>
      </div>
      {showDetails && (
        <p className="bank-line">銀行 <GpuChip /> {bank}／{gpuTotal} GPU</p>
      )}
    </section>
  );
}
