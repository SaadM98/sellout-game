"use client";

import { useEffect, useRef, useState } from "react";
import { play } from "@/lib/client/sfx";
import type { ThrowStage } from "@/lib/client/throw-scene";
import type { PlayerView, Throw, ThrowKind } from "@/lib/game/types";

/** Time from leaving the phone's owner to hitting the glass. */
const FLIGHT_MS = 650;
const SHOWN_MS = 2_600;
/** Gap between throws that arrive together, so each one is seen. */
const STAGGER_MS = 170;

export function Ammo({ kind, size }: { kind: ThrowKind; size: number }) {
  const shade = `ammo-${kind}`;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <radialGradient id={shade} cx="0.34" cy="0.3" r="0.8">
          <stop offset="0" stopColor={kind === "tomato" ? "#FFA08F" : "#FFF3A0"} />
          <stop offset="0.55" stopColor={kind === "tomato" ? "#F53B3B" : "#FFC93C"} />
          <stop offset="1" stopColor={kind === "tomato" ? "#A81527" : "#C9810A"} />
        </radialGradient>
      </defs>
      {kind === "tomato" ? (
        <>
          <ellipse cx="24" cy="27" rx="19" ry="17" fill={`url(#${shade})`} stroke="#3A0D24" strokeWidth="3.5" />
          <path d="M24 4 L28 11 L37 9 L31 15 L17 15 L11 9 L20 11 Z" fill="#4FBF4A" stroke="#3A0D24" strokeWidth="3" strokeLinejoin="round" />
          <ellipse cx="15" cy="21" rx="5" ry="3" fill="#fff" opacity="0.7" transform="rotate(-35 15 21)" />
        </>
      ) : (
        <>
          <circle cx="25.5" cy="26" r="19" fill="#C9810A" stroke="#3A0D24" strokeWidth="3.5" />
          <circle cx="23" cy="23" r="19" fill={`url(#${shade})`} stroke="#3A0D24" strokeWidth="3.5" />
          <circle cx="23" cy="23" r="12.5" fill="none" stroke="#FFE45C" strokeWidth="3" />
          <path d="M23 14 V32 M28 18 H21 a3 3 0 0 0 0 6 h4 a3 3 0 0 1 0 6 H18" fill="none" stroke="#3A0D24" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

/** What a tomato leaves on the glass. */
function Splat() {
  return (
    <svg className="splat" width="170" height="170" viewBox="0 0 100 100">
      <path
        d="M50 18c7 0 7 12 13 14s16-9 20-3-7 12-5 18 16 5 15 12-15 4-18 9 6 15 0 18-11-9-17-8-6 15-12 14-3-13-9-16-17 6-20 0 9-11 8-17-17-8-14-14 15-1 19-6-3-17 4-19 9 10 16-2z"
        fill="#F53B3B"
        stroke="#A81527"
        strokeWidth="2.5"
      />
      <circle cx="12" cy="24" r="5" fill="#F53B3B" />
      <circle cx="90" cy="76" r="4" fill="#F53B3B" />
      <circle cx="82" cy="14" r="3" fill="#F53B3B" />
      <ellipse cx="40" cy="38" rx="9" ry="5" fill="#FF8F82" transform="rotate(-30 40 38)" />
      {[
        [46, 52],
        [60, 46],
        [56, 63],
        [39, 62],
      ].map(([x, y]) => (
        <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="2.6" ry="1.8" fill="#FFE45C" />
      ))}
      <path className="drip" d="M34 70q0 16 4 18t4-18z M62 68q0 24 3 26t3-26z" fill="#F53B3B" />
    </svg>
  );
}

interface Flying extends Throw {
  name: string;
}

/** Where a throw lands, as fractions of the screen. Comes from its number, so it needs no randomness. */
const landing = (n: number) => ({ x: (12 + ((n * 61.8) % 76)) / 100, y: (20 + ((n * 38.2) % 56)) / 100 });

/** Draws each new throw once: it flies in, hits, and leaves a mess. */
export function Heckles({ throws, players }: { throws: Throw[]; players: PlayerView[] }) {
  const [flying, setFlying] = useState<Flying[]>([]);
  /** Highest throw already drawn. Null until the first look, so old ones do not replay. */
  const seen = useRef<number | null>(null);
  const layer = useRef<HTMLDivElement>(null);
  const stage = useRef<ThrowStage | null>(null);
  const [threeD, setThreeD] = useState(false);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const host = layer.current;
    if (!host || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let gone = false;
    // Loaded here so phones, which share the Ammo art above, never download the 3D code.
    import("@/lib/client/throw-scene")
      .then(({ createThrowStage }) => {
        if (gone) return;
        stage.current = createThrowStage(host, FLIGHT_MS);
        setThreeD(stage.current !== null);
      })
      .catch((error: unknown) => console.warn("3D throws unavailable, using flat art", error));
    return () => {
      gone = true;
      stage.current?.dispose();
      stage.current = null;
    };
  }, []);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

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

    const later = (ms: number, run: () => void) => {
      const timer = setTimeout(() => {
        timers.current.delete(timer);
        run();
      }, ms);
      timers.current.add(timer);
    };

    fresh.forEach((t, i) => {
      const item = { ...t, name: players.find((p) => p.id === t.playerId)?.name ?? "" };
      later(i * STAGGER_MS, () => {
        const { x, y } = landing(t.n);
        stage.current?.launch(t.kind, x, y);
        setFlying((list) => [...list, item]);
        later(FLIGHT_MS, () => play(t.kind));
        later(SHOWN_MS, () => setFlying((list) => list.filter((other) => other.n !== t.n)));
      });
    });
  }, [throws, players]);

  return (
    <div className="heckles" aria-hidden="true">
      {flying.map((t) => {
        const { x, y } = landing(t.n);
        return (
          <div key={t.n} className={`heckle heckle-${t.kind}`} style={{ left: `${x * 100}%`, top: `${y * 100}%` }}>
            <span className="heckle-hit">
              {t.kind === "tomato" ? <Splat /> : <span className="ting" />}
              {!threeD && (
                <span className="heckle-flat">
                  <Ammo kind={t.kind} size={96} />
                </span>
              )}
            </span>
            <span className="heckle-name">{t.name}</span>
          </div>
        );
      })}
      <div ref={layer} className="heckle-stage" />
    </div>
  );
}
