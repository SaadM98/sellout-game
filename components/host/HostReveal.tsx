"use client";

import { useEffect, useState } from "react";
import { duckMusic, play } from "@/lib/client/sfx";
import { useAfter } from "@/lib/client/use-room";
import { formatPrice, question } from "@/lib/game/format";
import type { Action, Price, RoomView } from "@/lib/game/types";
import { CoinBurst } from "../CoinRain";
import { Confetti } from "../Confetti";
import { PiggySvg } from "../PiggySvg";
import { playerColor, Scoreboard } from "../Players";

export const DRUMROLL_MS = 2_600;
const COUNT_MS = 1_200;

/** The price spins up from zero and slows as it lands. */
function CountUp({ price }: { price: Price }) {
  const [shown, setShown] = useState<Price>(price === "never" ? "never" : 0);

  useEffect(() => {
    if (price === "never" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(price);
      return;
    }
    const started = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - started) / COUNT_MS);
      setShown(Math.round(price * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    // A hidden tab pauses animation frames, so make sure it still lands.
    const landing = setTimeout(() => setShown(price), COUNT_MS + 100);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(landing);
    };
  }, [price]);

  return <p className="stamp">{formatPrice(shown)}</p>;
}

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
    duckMusic(!shown);
    const cash = shown ? setTimeout(() => play("cash"), COUNT_MS) : undefined;
    return () => {
      clearTimeout(cash);
      duckMusic(false);
    };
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
            <CountUp price={result.price} />
          </div>
          <div className="reveal-columns">
            <ul className="guess-list" aria-label="Guesses">
              {guesses.map((g, i) => (
                <li key={g.playerId} style={{ background: colorOf(g.playerId), animationDelay: `${1.3 + i * 0.18}s` }}>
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
