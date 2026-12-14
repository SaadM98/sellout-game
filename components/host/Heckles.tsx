"use client";

import { useEffect, useRef, useState } from "react";
import { play } from "@/lib/client/sfx";
import type { PlayerView, Throw, ThrowKind } from "@/lib/game/types";

const FLIGHT_MS = 2_200;

export function Ammo({ kind, size }: { kind: ThrowKind; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      {kind === "tomato" ? (
        <>
          <circle cx="24" cy="27" r="18" fill="#FF5D5D" stroke="#3A0D24" strokeWidth="4" />
          <path d="M24 4 L28 11 L37 9 L31 15 L17 15 L11 9 L20 11 Z" fill="#8EEA8A" stroke="#3A0D24" strokeWidth="3" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <circle cx="24" cy="24" r="19" fill="#FFC93C" stroke="#3A0D24" strokeWidth="4" />
          <circle cx="24" cy="24" r="12" fill="none" stroke="#FFE45C" strokeWidth="4" />
          <path d="M24 15 V33 M29 19 H22 a3 3 0 0 0 0 6 h4 a3 3 0 0 1 0 6 H19" fill="none" stroke="#3A0D24" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

interface Flying extends Throw {
  name: string;
}

/** Draws each new throw once: it flies in, hits, and drips away. */
export function Heckles({ throws, players }: { throws: Throw[]; players: PlayerView[] }) {
  const [flying, setFlying] = useState<Flying[]>([]);
  /** Highest throw already drawn. Null until the first look, so old ones do not replay. */
  const seen = useRef<number | null>(null);

  useEffect(() => {
    const newest = throws.at(-1)?.n ?? 0;
    if (seen.current === null) {
      seen.current = newest;
      return;
    }
    const after = seen.current;
    const fresh = throws.filter((t) => t.n > after);
    if (fresh.length === 0) return;
    seen.current = newest;
    const named = fresh.map((t) => ({ ...t, name: players.find((p) => p.id === t.playerId)?.name ?? "" }));
    setFlying((list) => [...list, ...named]);
    play("splat");
    const ids = new Set(fresh.map((t) => t.n));
    setTimeout(() => setFlying((list) => list.filter((t) => !ids.has(t.n))), FLIGHT_MS);
  }, [throws, players]);

  return (
    <div className="heckles" aria-hidden="true">
      {flying.map((t) => (
        <div
          key={t.n}
          className={`heckle heckle-${t.kind}`}
          // Where it lands comes from the throw number, so it needs no randomness.
          style={{ left: `${8 + ((t.n * 61.8) % 80)}%`, top: `${14 + ((t.n * 38.2) % 62)}%` }}
        >
          <span className="heckle-flight">
            {t.kind === "tomato" && <span className="splat" />}
            <span className="heckle-ammo">
              <Ammo kind={t.kind} size={76} />
            </span>
          </span>
          <span className="heckle-name">{t.name}</span>
        </div>
      ))}
    </div>
  );
}
