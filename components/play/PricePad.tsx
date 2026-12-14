"use client";

import { useState } from "react";
import { formatPrice, MAX_PRICE } from "@/lib/game/format";
import type { Price } from "@/lib/game/types";

const CHIPS = [1, 10, 100, 1_000, 10_000, 1_000_000];
const chipLabel = (n: number) => (n >= 1_000_000 ? `+$${n / 1_000_000}M` : n >= 1_000 ? `+$${n / 1_000}K` : `+$${n}`);

interface Props {
  title: string;
  locked: Price | null;
  busy: boolean;
  onLock: (value: Price) => void;
}

export function PricePad({ title, locked, busy, onLock }: Props) {
  const [digits, setDigits] = useState(typeof locked === "number" ? String(locked) : "");
  const [editing, setEditing] = useState(false);
  const amount = digits === "" ? null : Number(digits);

  const set = (value: number) => setDigits(String(Math.min(MAX_PRICE, value)));
  const lock = (value: Price) => {
    setEditing(false);
    onLock(value);
  };

  if (locked !== null && !editing) {
    return (
      <div className="stack center" role="status">
        <p>Locked in</p>
        <p className="stamp">{formatPrice(locked)}</p>
        <p>Waiting on the others. Keep a straight face.</p>
        <button type="button" className="btn btn-plain" onClick={() => setEditing(true)}>
          Change it
        </button>
      </div>
    );
  }

  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        if (amount !== null) lock(amount);
      }}
    >
      <label htmlFor="price" className="heading">
        {title}
      </label>
      <input
        id="price"
        className="field field-price"
        inputMode="numeric"
        autoComplete="off"
        placeholder="$0"
        value={amount === null ? "" : formatPrice(amount)}
        onChange={(event) => {
          const next = event.target.value.replace(/\D/g, "");
          if (next === "") setDigits("");
          else set(Number(next));
        }}
      />
      <div className="pad">
        {CHIPS.map((chip) => (
          <button key={chip} type="button" className="btn btn-plain" onClick={() => set((amount ?? 0) + chip)}>
            {chipLabel(chip)}
          </button>
        ))}
        <button type="button" className="btn btn-plain" onClick={() => set((amount ?? 0) * 10)}>
          × 10
        </button>
        <button type="button" className="btn btn-plain" onClick={() => setDigits("")}>
          Clear
        </button>
      </div>
      <button type="submit" className="btn btn-pink btn-big" disabled={busy || amount === null}>
        Lock it in
      </button>
      <button type="button" className="btn btn-yellow" disabled={busy} onClick={() => lock("never")}>
        Not for any money
      </button>
    </form>
  );
}
