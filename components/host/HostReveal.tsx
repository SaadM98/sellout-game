"use client";

import { useEffect } from "react";
import { play } from "@/lib/client/sfx";
import { useAfter } from "@/lib/client/use-room";
import { formatPrice, question } from "@/lib/game/format";
import type { Action, RoomView } from "@/lib/game/types";
import { Confetti } from "../Confetti";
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
    play(shown ? "cash" : "drum");
  }, [shown]);

  if (!result) return null;
  const last = view.turnIndex + 1 >= view.totalRounds;
  const winners = result.guesses.filter((g) => g.points > 0);
  const colorOf = (id: string) => playerColor(view.players.find((p) => p.id === id)?.color ?? 0);
  const guesses = [...result.guesses].sort((a, b) => b.points - a.points);

  return (
    <div className="reveal">
      {shown && winners.length > 0 && <Confetti />}
      <p className="card prompt-card small-prompt">{question(result.targetName, result.prompt)}</p>

      {!shown ? (
        <p className="drumroll">{result.targetName} said...</p>
      ) : (
        <>
          <p className="stamp">{formatPrice(result.price)}</p>
          <div className="reveal-columns">
            <ul className="guess-list" aria-label="Guesses">
              {guesses.map((g, i) => (
                <li key={g.playerId} style={{ background: colorOf(g.playerId), animationDelay: `${0.4 + i * 0.18}s` }}>
                  <span>{g.name}</span>
                  <span>{formatPrice(g.guess)}</span>
                  <span className="points">{g.points > 0 ? `+${g.points}` : ""}</span>
                </li>
              ))}
            </ul>
            <Scoreboard players={view.players} />
          </div>
          <p className="verdict">
            {winners.length > 0
              ? `${winners.map((w) => w.name).join(" and ")} ${winners.length > 1 ? "know" : "knows"} ${result.targetName} a little too well`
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
