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
}

// 四位玩家卡：顏色＋編號、GPU、答對／答錯同屏可見；目前回合以 aria-current 標記。
export default function PlayerList({ players, turnIndex, active, board, bank, gpuTotal }: PlayerListProps) {
  return (
    <section className="player-hud" aria-label="玩家狀態">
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
              <span className="pname">{player.name}{isActive && <span className="turn-tag">目前回合</span>}</span>
              <span className="pgpu"><GpuChip />{player.gpu} GPU{skip}</span>
              <span className="pstat">答對 {player.stats.correct}・答錯 {player.stats.wrong}{here ? `・在 ${here}` : ""}</span>
            </li>
          );
        })}
      </ul>
      <p className="bank-line">銀行 <GpuChip /> {bank}／{gpuTotal} GPU</p>
    </section>
  );
}
