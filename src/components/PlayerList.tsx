import type { Player } from "../lib/types";

interface PlayerListProps {
  players: Player[];
  turnIndex: number;
  active: boolean;
}

export default function PlayerList({ players, turnIndex, active }: PlayerListProps) {
  return (
    <section className="panel">
      <h2>玩家</h2>
      <ul className="players">
        {players.map((player, index) => {
          const isActive = active && index === turnIndex;
          const stations = player.stations.length ? `・算力站 ×${player.stations.length}` : "";
          const skip = player.skipTurns ? `・暫停 ${player.skipTurns}` : "";
          return (
            <li className={`player${isActive ? " active" : ""} token-${player.id}`} key={player.id}>
              <span className="pname">{player.name}{isActive ? "（目前回合）" : ""}</span>
              <span className="pgpu">{player.gpu} GPU{stations}{skip}</span>
              <span className="pstat">答對 {player.stats.correct}・答錯 {player.stats.wrong}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
