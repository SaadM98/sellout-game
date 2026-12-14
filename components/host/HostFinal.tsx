"use client";

import { useEffect } from "react";
import { play } from "@/lib/client/sfx";
import { formatPrice } from "@/lib/game/format";
import type { Action, RoomView, RoundResult } from "@/lib/game/types";
import { CoinRain } from "../CoinRain";
import { Confetti } from "../Confetti";
import Piggy3D from "../Piggy3D";
import { Scoreboard } from "../Players";

interface Props {
  view: RoomView;
  busy: boolean;
  act: (action: Action) => void;
}

const worth = (r: RoundResult) => (r.price === "never" ? Number.POSITIVE_INFINITY : r.price);

function awards(history: RoundResult[]): string[] {
  if (history.length === 0) return [];
  const byPrice = [...history].sort((a, b) => worth(a) - worth(b));
  const cheapest = byPrice[0];
  const dearest = byPrice[byPrice.length - 1];
  const lines = [
    `Biggest sellout: ${cheapest.targetName}, who would ${cheapest.prompt} for ${formatPrice(cheapest.price)}`,
  ];
  if (dearest !== cheapest) {
    lines.push(`Hardest to buy: ${dearest.targetName}, at ${formatPrice(dearest.price)} to ${dearest.prompt}`);
  }
  return lines;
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
        <div>
          <Scoreboard players={view.players} />
          <ul className="awards">
            {awards(view.history).map((line) => (
              <li key={line} className="card">
                {line}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="controls">
        <button type="button" className="btn btn-pink" disabled={busy} onClick={() => act({ type: "again" })}>
          Play again
        </button>
      </div>
    </div>
  );
}
