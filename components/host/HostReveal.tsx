"use client";

import { useEffect } from "react";
import { duckMusic, play } from "@/lib/client/sfx";
import { useAfter } from "@/lib/client/use-room";
import { formatPrice, question } from "@/lib/game/format";
import type { Action, RoomView } from "@/lib/game/types";
import { CoinBurst } from "../CoinRain";
import { Confetti } from "../Confetti";
import { PiggySvg } from "../PiggySvg";
import { playerColor, Scoreboard } from "../Players";

export const DRUMROLL_MS = 2_600;

interface Props {
  view: RoomView;
  busy: boolean;
  act: (action: Action) => void;
}

/** Mount with `key={view.turnIndex}` so each round gets its own drum roll. */
export function HostReveal({ view, busy, act }: Props) {
  const shown = useAfter(DRUMROLL_MS);
  const result = view.result;

  useEffect(() => {
    play(shown ? "boom" : "drum");
    if (shown) play("cash");
    duckMusic(!shown);
    return () => duckMusic(false);
  }, [shown]);

  if (!result) return null;
  const last = view.turnIndex + 1 >= view.totalRounds;
  const winners = result.guesses.filter((g) => g.points > 0);
  const playerOf = (id: string) => view.players.find((p) => p.id === id);
  const colorOf = (id: string) => playerColor(playerOf(id)?.color ?? 0);
  const piggy = (id: string, size: number) => <PiggySvg size={size} color={colorOf(id)} look={playerOf(id)?.look} />;
  const guesses = [...result.guesses].sort((a, b) => b.points - a.points);

  return (
    <div className="reveal">
      {shown && <CoinBurst />}
      {shown && winners.length > 0 && <Confetti />}
      <p className="card prompt-card small-prompt">{question(result.targetName, result.prompt)}</p>

      {!shown ? (
        <div className="suspense">
          <div className="shake">{piggy(result.targetId, 240)}</div>
          <p className="drumroll">{result.targetName} said...</p>
        </div>
      ) : (
        <>
          <div className="verdict-row">
            {piggy(result.targetId, 130)}
            <p className="stamp">{formatPrice(result.price)}</p>
          </div>
          <div className="reveal-columns">
            <ul className="guess-list" aria-label="Guesses">
              {guesses.map((g, i) => (
                <li key={g.playerId} style={{ background: colorOf(g.playerId), animationDelay: `${0.4 + i * 0.18}s` }}>
                  <span className="who">
                    {piggy(g.playerId, 50)}
                    {g.name}
                  </span>
                  <span>{formatPrice(g.guess)}</span>
                  <span className="points">{g.points > 0 ? `+${g.points}` : ""}</span>
                </li>
              ))}
            </ul>
            <Scoreboard players={view.players} />
          </div>
          <p className="verdict slam" role="status">
            {winners.length > 0
              ? `${winners.map((w) => w.name).join(" and ")} nailed it!`
              : `Nobody knows ${result.targetName} at all`}
          </p>
        </>
      )}

      <div className="controls">
        <button type="button" className="btn btn-pink" disabled={busy || !shown} onClick={() => act({ type: "next", turn: view.turnIndex })}>
          {last ? "See who won" : "Next victim"}
        </button>
      </div>
    </div>
  );
}
