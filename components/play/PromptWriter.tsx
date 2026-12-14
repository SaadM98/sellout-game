"use client";

import { useEffect, useState } from "react";
import { useSecondsLeft } from "@/lib/client/use-room";
import { MAX_PROMPT } from "@/lib/game/engine";
import { pickPrompt } from "@/lib/game/prompts";
import type { PackId, PlayerView } from "@/lib/game/types";
import { PiggySvg } from "../PiggySvg";
import { playerColor } from "../Players";
import { Timer } from "../Timer";

interface Props {
  /** Everyone except the writer. */
  others: PlayerView[];
  choices: string[];
  msLeft: number;
  packs: PackId[];
  used: string[];
  busy: boolean;
  onSend: (text: string, targetId: string) => void;
}

export function PromptWriter({ others, choices, msLeft, packs, used, busy, onSend }: Props) {
  const [text, setText] = useState("");
  const allowSpicy = packs.includes("dark");
  const [spicy, setSpicy] = useState(allowSpicy);
  const [seen, setSeen] = useState<string[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const targetId = choices.length === 1 ? choices[0] : picked;
  const targetName = others.find((p) => p.id === targetId)?.name ?? "they";

  const outOfTime = useSecondsLeft(msLeft) === 0;
  useEffect(() => {
    // Time is up: send what is there. With nothing usable, the game writes one.
    if (!outOfTime || text.trim().length < 3) return;
    onSend(text, targetId ?? choices[Math.floor(Math.random() * choices.length)]);
  }, [outOfTime]);

  const makeOne = () => {
    const next = pickPrompt(spicy ? packs : packs.filter((id) => id !== "dark"), [...used, ...seen]);
    setSeen((list) => [...list, next]);
    setText(next);
  };

  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        if (text.trim() && targetId) onSend(text, targetId);
      }}
    >
      <Timer msLeft={msLeft} />
      <h2 className="heading">Who are you asking?</h2>
      <div className="victims" role="group" aria-label="Who are you asking?">
        {others.map((player) => {
          const open = choices.includes(player.id);
          return (
            <button
              key={player.id}
              type="button"
              className="btn victim"
              style={{ background: playerColor(player.color) }}
              aria-pressed={targetId === player.id}
              disabled={!open}
              onClick={() => setPicked(player.id)}
            >
              <PiggySvg size={56} color={playerColor(player.color)} look={player.look} />
              <span>{player.name}</span>
              {!open && <small>had a turn</small>}
            </button>
          );
        })}
      </div>
      <label htmlFor="dare">How much would {targetName} need to...</label>
      <textarea
        id="dare"
        className="field"
        rows={4}
        maxLength={MAX_PROMPT}
        placeholder="lick a subway pole for ten seconds"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <button type="submit" className="btn btn-pink btn-big" disabled={busy || !targetId || text.trim().length < 3}>
        {targetId ? "Send it" : "Pick someone first"}
      </button>
      <button type="button" className="btn btn-yellow" onClick={makeOne}>
        Make one for me
      </button>
      {allowSpicy && (
        <button type="button" className="btn btn-plain" aria-pressed={spicy} onClick={() => setSpicy((on) => !on)}>
          18+ spice: {spicy ? "on" : "off"}
        </button>
      )}
    </form>
  );
}
