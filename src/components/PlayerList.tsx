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

export default function PlayerList({ players, turnIndex, active, board, bank, gpuTotal }: PlayerListProps) {
  return (
    <section className="panel">
      <h2>玩家</h2>
      <ul className="players">
        {players.map((player, index) => {
          const isActive = active && index === turnIndex;
          const skip = player.skipTurns ? `・暫停 ${player.skipTurns}` : "";
          const here = board?.tiles[player.position]?.name ?? "";
          return (
            <li className={`player${isActive ? " active" : ""}`} key={player.id}>
              <span className="pname">
                <span className={`piece-dot piece-${player.id}`} aria-hidden="true">
                  {playerNumber(player.id)}
                </span>
                {player.name}{isActive ? "（目前回合）" : ""}
              </span>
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
