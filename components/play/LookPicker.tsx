"use client";

import { useState } from "react";
import { FACES, GLASSES, HATS } from "@/lib/game/look";
import type { Look } from "@/lib/game/types";
import { PiggySvg } from "../PiggySvg";

const chevron = (d: string) => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const ROWS: ReadonlyArray<{ key: keyof Look; label: string; options: readonly string[] }> = [
  { key: "face", label: "Face", options: FACES },
  { key: "hat", label: "Hat", options: HATS },
  { key: "glasses", label: "Glasses", options: GLASSES },
];

interface Props {
  look: Look;
  color: string;
  onChange: (look: Look) => void;
}

export function LookPicker({ look: saved, color, onChange }: Props) {
  // Kept here too, so quick taps build on each other instead of on the last poll.
  const [look, setLook] = useState(saved);
  const step = (key: keyof Look, by: number, count: number) => {
    const next = { ...look, [key]: (look[key] + by + count) % count };
    setLook(next);
    onChange(next);
  };

  return (
    <section className="card look-picker" aria-label="Dress your piggy">
      <PiggySvg size={120} color={color} look={look} />
      {ROWS.map(({ key, label, options }) => (
        <div key={key} className="look-row">
          <button type="button" className="btn btn-small" aria-label={`Previous ${label.toLowerCase()}`} onClick={() => step(key, -1, options.length)}>
            {chevron("M15 4 L7 12 L15 20")}
          </button>
          <span aria-live="polite">{options[look[key]]}</span>
          <button type="button" className="btn btn-small" aria-label={`Next ${label.toLowerCase()}`} onClick={() => step(key, 1, options.length)}>
            {chevron("M9 4 L17 12 L9 20")}
          </button>
        </div>
      ))}
    </section>
  );
}
