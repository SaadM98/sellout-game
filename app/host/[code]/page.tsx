"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { HostFinal } from "@/components/host/HostFinal";
import { HostLobby } from "@/components/host/HostLobby";
import { HostReveal } from "@/components/host/HostReveal";
import { HostRound } from "@/components/host/HostRound";
import { HostTutorial } from "@/components/host/HostTutorial";
import { loadSession } from "@/lib/client/session";
import { play, unlockAudio } from "@/lib/client/sfx";
import { useRoom } from "@/lib/client/use-room";
import type { RoomView } from "@/lib/game/types";
import "../host.css";

/** A pop when someone joins, a click when someone locks in. */
function useRoomSounds(view: RoomView | null) {
  const previous = useRef({ players: 0, locked: 0 });
  useEffect(() => {
    if (!view) return;
    const players = view.players.length;
    const locked = view.phase === "pricing" ? view.players.filter((p) => p.answered).length : 0;
    if (players > previous.current.players) play("join");
    if (locked > previous.current.locked) play("lock");
    previous.current = { players, locked };
  }, [view]);
}

export default function HostPage() {
  const code = String(useParams<{ code: string }>().code).toUpperCase();
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [sound, setSound] = useState(false);
  const { view, missing, error, busy, act } = useRoom(code, token);
  useRoomSounds(sound ? view : null);

  useEffect(() => {
    setToken(loadSession("host", code)?.token ?? null);
  }, [code]);

  if (missing || token === null) {
    return (
      <main className="host host-empty">
        <h1>{missing ? "That room has closed" : "This screen is not the host"}</h1>
        <p>{missing ? "Rooms disappear after a few hours." : "Only the browser that created the room can run it."}</p>
        <Link className="btn btn-pink" href="/">
          Back to start
        </Link>
      </main>
    );
  }

  const toggleSound = () => {
    unlockAudio();
    setSound((on) => !on);
  };

  return (
    <main className="host">
      <header className="host-bar">
        <span className="logo">Sellout</span>
        <span>
          {view && !["lobby", "tutorial", "final"].includes(view.phase) && `Round ${view.turnIndex + 1} of ${view.totalRounds}`}
        </span>
        <span className="host-bar-end">
          {view && view.phase !== "lobby" && <span>Join: {view.code}</span>}
          <button type="button" className="btn btn-plain btn-small" aria-pressed={sound} onClick={toggleSound}>
            Sound {sound ? "on" : "off"}
          </button>
        </span>
      </header>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {!view && <p className="loading">Waking up the piggy...</p>}
      {view?.phase === "lobby" && <HostLobby view={view} busy={busy} act={act} />}
      {view?.phase === "tutorial" && <HostTutorial busy={busy} act={act} />}
      {(view?.phase === "prompt" || view?.phase === "pricing") && <HostRound view={view} busy={busy} act={act} />}
      {view?.phase === "reveal" && <HostReveal key={view.turnIndex} view={view} busy={busy} act={act} />}
      {view?.phase === "final" && <HostFinal view={view} busy={busy} act={act} />}
    </main>
  );
}
