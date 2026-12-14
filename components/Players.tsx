import type { PlayerView } from "@/lib/game/types";
import { PiggySvg } from "./PiggySvg";

const PLAYER_COLORS = [
  "#FF8FB1",
  "#FFE45C",
  "#8EEA8A",
  "#C9B3FF",
  "#FFB26B",
  "#7FD8FF",
  "#FF9D9D",
  "#B5F2E0",
  "#F4A6FF",
  "#D7E86B",
];

export const playerColor = (color: number) => PLAYER_COLORS[color % PLAYER_COLORS.length];

interface ChipProps {
  player: PlayerView;
  note?: string;
  onRemove?: (player: PlayerView) => void;
}

export function PlayerChip({ player, note, onRemove }: ChipProps) {
  return (
    <span className={`chip${player.away ? " chip-away" : ""}`} style={{ background: playerColor(player.color) }}>
      <PiggySvg size={52} color={playerColor(player.color)} look={player.look} />
      <span className="chip-name">{player.name}</span>
      {(note || player.away) && <span className="chip-note">{note ?? "away"}</span>}
      {onRemove && (
        <button
          type="button"
          className="chip-remove"
          aria-label={`Remove ${player.name}`}
          onClick={() => onRemove(player)}
        >
          ×
        </button>
      )}
    </span>
  );
}

export function Scoreboard({ players }: { players: PlayerView[] }) {
  const ranked = [...players].sort((a, b) => b.score - a.score);
  return (
    <ol className="scoreboard">
      {ranked.map((player) => (
        <li key={player.id} style={{ background: playerColor(player.color) }}>
          <span className="who">
            <PiggySvg size={46} color={playerColor(player.color)} look={player.look} />
            {player.name}
          </span>
          <span>{player.score}</span>
        </li>
      ))}
    </ol>
  );
}
