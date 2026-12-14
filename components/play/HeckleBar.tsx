"use client";

import { useState } from "react";
import { THROW_GAP_MS } from "@/lib/game/engine";
import type { Action, ThrowKind } from "@/lib/game/types";
import { Ammo } from "../host/Heckles";

/** Throw things at the big screen. */
export function HeckleBar({ act }: { act: (action: Action) => void }) {
  const [cooling, setCooling] = useState(false);

  const throwIt = (kind: ThrowKind) => {
    setCooling(true);
    setTimeout(() => setCooling(false), THROW_GAP_MS);
    navigator.vibrate?.(30);
    act({ type: "throw", kind });
  };

  return (
    <div className="heckle-bar" role="group" aria-label="Heckle the big screen">
      {(["tomato", "coin"] as const).map((kind) => (
        <button key={kind} type="button" className="btn" disabled={cooling} onClick={() => throwIt(kind)}>
          <Ammo kind={kind} size={34} />
          <span>Throw {kind}</span>
        </button>
      ))}
    </div>
  );
}
