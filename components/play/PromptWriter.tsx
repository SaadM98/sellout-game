"use client";

import { useState } from "react";
import { MAX_PROMPT } from "@/lib/game/engine";
import { pickPrompt } from "@/lib/game/prompts";
import type { PackId, PlayerView } from "@/lib/game/types";
import { PiggySvg } from "../PiggySvg";
import { playerColor } from "../Players";

interface Props {
  /** Everyone except the writer. */
  others: PlayerView[];
  choices: string[];
  packs: PackId[];
  used: string[];
  busy: boolean;
  onSend: (text: string, targetId: string) => void;
}

export function PromptWriter({ others, choices, packs, used, busy, onSend }: Props) {
  const [text, setText] = useState("");
  const allowSpicy = packs.includes("dark");
  const [spicy, setSpicy] = useState(allowSpicy);
  const [seen, setSeen] = useState<string[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const targetId = choices.length === 1 ? choices[0] : picked;
  const targetName = others.find((p) => p.id === targetId)?.name ?? "they";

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
      <button type="button" className="btn btn-yellow" onClick={makeOne}>
        Make one for me
      </button>
      {allowSpicy && (
        <button type="button" className="btn btn-plain" aria-pressed={spicy} onClick={() => setSpicy((on) => !on)}>
          18+ spice: {spicy ? "on" : "off"}
        </button>
      )}
      <button type="submit" className="btn btn-pink btn-big" disabled={busy || !targetId || text.trim().length < 3}>
        {targetId ? "Send it" : "Pick someone first"}
      </button>
    </form>
  );
}
