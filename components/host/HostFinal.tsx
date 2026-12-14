"use client";

import { useEffect } from "react";
import { play } from "@/lib/client/sfx";
import { formatPrice } from "@/lib/game/format";
import type { Action, PlayerView, RoomView, RoundResult } from "@/lib/game/types";
import { CoinRain } from "../CoinRain";
import { Confetti } from "../Confetti";
import Piggy3D from "../Piggy3D";
import { PiggySvg } from "../PiggySvg";
import { playerColor, Scoreboard } from "../Players";

interface Props {
  view: RoomView;
  busy: boolean;
  act: (action: Action) => void;
}

const worth = (r: RoundResult) => (r.price === "never" ? Number.POSITIVE_INFINITY : r.price);

interface Award {
  title: string;
  round: RoundResult;
}

function awards(history: RoundResult[]): Award[] {
  if (history.length === 0) return [];
  const byPrice = [...history].sort((a, b) => worth(a) - worth(b));
  const cheapest = byPrice[0];
  const dearest = byPrice[byPrice.length - 1];
  const list: Award[] = [];
  // If even the cheapest answer was "never", nobody sold out.
  if (cheapest.price !== "never") list.push({ title: "Biggest sellout", round: cheapest });
  if (dearest !== cheapest || list.length === 0) list.push({ title: "Hardest to buy", round: dearest });
  return list;
}

function AwardCard({ title, round, players }: Award & { players: PlayerView[] }) {
  const player = players.find((p) => p.id === round.targetId);
  return (
    <li className="card award">
      <h3 className="award-title">{title}</h3>
      <p className="award-who">
        <PiggySvg size={64} color={playerColor(player?.color ?? 0)} look={player?.look} />
        {round.targetName}
      </p>
      <p className="award-dare">would {round.prompt}</p>
      <p className="award-price">{round.price === "never" ? "NEVER" : `for ${formatPrice(round.price)}`}</p>
    </li>
  );
}

export function HostFinal({ view, busy, act }: Props) {
  useEffect(() => {
    play("fanfare");
  }, []);

  const best = Math.max(0, ...view.players.map((p) => p.score));
  const winners = view.players.filter((p) => p.score === best);
  const headline =
    best === 0
      ? "Nobody knows anybody"
      : `${winners.map((w) => w.name).join(" & ")} ${winners.length > 1 ? "win" : "wins"}!`;

  return (
    <div className="final">
      <CoinRain />
      {best > 0 && <Confetti />}
      <h2 className="winner">{headline}</h2>
      <p>{best > 0 ? "Knows everyone's price. Slightly worrying." : "Try again, strangers."}</p>
      <div className="final-columns">
        <Piggy3D mood="party" />
        <Scoreboard players={view.players} />
      </div>
      <ul className="awards">
        {awards(view.history).map((award) => (
          <AwardCard key={award.title} {...award} players={view.players} />
        ))}
      </ul>
      <div className="controls">
        <button type="button" className="btn btn-pink" disabled={busy} onClick={() => act({ type: "again" })}>
          Play again
        </button>
      </div>
    </div>
  );
}
