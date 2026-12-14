"use client";

import { useState } from "react";
import { MAX_PROMPT } from "@/lib/game/engine";
import { pickPrompt } from "@/lib/game/prompts";

interface Props {
  targetName: string;
  allowSpicy: boolean;
  used: string[];
  busy: boolean;
  onSend: (text: string) => void;
}

export function PromptWriter({ targetName, allowSpicy, used, busy, onSend }: Props) {
  const [text, setText] = useState("");
  const [spicy, setSpicy] = useState(allowSpicy);
  const [seen, setSeen] = useState<string[]>([]);

  const makeOne = () => {
    const next = pickPrompt(allowSpicy && spicy, [...used, ...seen]);
    setSeen((list) => [...list, next]);
    setText(next);
  };

  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        if (text.trim()) onSend(text);
      }}
    >
      <h2 className="heading">Put a price on {targetName}</h2>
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
      <button type="submit" className="btn btn-pink btn-big" disabled={busy || text.trim().length < 3}>
        Send it
      </button>
    </form>
  );
}
