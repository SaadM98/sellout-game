"use client";

import { useState } from "react";
import { MAX_NAME } from "@/lib/game/engine";
import type { RoomView } from "@/lib/game/types";
import { PiggySvg } from "../PiggySvg";
import { playerColor } from "../Players";

interface Props {
  view: RoomView;
  busy: boolean;
  onJoin: (name: string) => void;
  onRejoin: (playerId: string) => void;
}

export function JoinScreen({ view, busy, onJoin, onRejoin }: Props) {
  const [name, setName] = useState("");
  const away = view.players.filter((p) => p.away);

  return (
    <div className="stack center">
      <PiggySvg size={120} />
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          if (name.trim()) onJoin(name);
        }}
      >
        <label htmlFor="name" className="heading">
          What do they call you?
        </label>
        <input
          id="name"
          className="field field-name"
          value={name}
          maxLength={MAX_NAME}
          autoComplete="off"
          enterKeyHint="go"
          onChange={(event) => setName(event.target.value)}
        />
        <button type="submit" className="btn btn-green btn-big" disabled={busy || !name.trim()}>
          Join the room
        </button>
      </form>

      {away.length > 0 && (
        <div className="stack">
          <p>Got disconnected? Tap your name.</p>
          {away.map((player) => (
            <button
              key={player.id}
              type="button"
              className="btn"
              style={{ background: playerColor(player.color) }}
              disabled={busy}
              onClick={() => onRejoin(player.id)}
            >
              {player.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
