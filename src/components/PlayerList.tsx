import type { Player, Tile } from "../lib/types";
import { playerArt } from "../lib/art";

interface PlayerListProps {
  players: Player[];
  turnIndex: number;
  active: boolean;
  board?: { tiles: Tile[] };
}

export default function PlayerList({ players, turnIndex, active, board }: PlayerListProps) {
  return (
    <section className="panel">
      <h2>玩家</h2>
      <ul className="players">
        {players.map((player, index) => {
          const isActive = active && index === turnIndex;
          const skip = player.skipTurns ? `・暫停 ${player.skipTurns}` : "";
          const here = board?.tiles[player.position]?.name ?? "";
          const art = playerArt[index];
          return (
            <li className={`player${isActive ? " active" : ""} token-${player.id}`} key={player.id}>
              <span className="pname">
                {art && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="player-avatar" src={art} alt="" aria-hidden="true" />
                )}
                {player.name}{isActive ? "（目前回合）" : ""}
              </span>
              <span className="pgpu">{player.gpu} GPU{skip}</span>
              <span className="pstat">答對 {player.stats.correct}・答錯 {player.stats.wrong}{here ? `・在 ${here}` : ""}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
