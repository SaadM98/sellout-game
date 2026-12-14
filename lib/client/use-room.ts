"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Action, RoomView } from "../game/types";
import { api, ApiError } from "./api";

const FAST_MS = 1_200;
const HIDDEN_MS = 5_000;
const IDLE_MS = 10_000;
/** A forgotten tab should stop eating the free database quota. */
const IDLE_AFTER_MS = 15 * 60 * 1_000;

export interface RoomState {
  view: RoomView | null;
  missing: boolean;
  error: string;
  busy: boolean;
  act: (action: Action) => Promise<void>;
}

/** False at first, true after `ms`. Used to hold the suspense before a reveal. */
export function useAfter(ms: number): boolean {
  const [done, setDone] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setDone(true), ms);
    return () => clearTimeout(timer);
  }, [ms]);
  return done;
}

/** Seconds left on a server countdown, ticking between polls. */
export function useSecondsLeft(msLeft: number): number {
  const [left, setLeft] = useState(msLeft);
  useEffect(() => {
    const endsAt = Date.now() + msLeft;
    setLeft(msLeft);
    const timer = setInterval(() => setLeft(Math.max(0, endsAt - Date.now())), 250);
    return () => clearInterval(timer);
  }, [msLeft]);
  return Math.ceil(left / 1_000);
}

/** Once the server says the writing time is up, keeps asking it to move on. */
export function useTimeUp(view: RoomView | null, act: RoomState["act"]): void {
  const expired = view?.phase === "prompt" && view.turn?.msLeft === 0;
  const turn = view?.turnIndex ?? 0;
  useEffect(() => {
    if (!expired) return;
    const timer = setInterval(() => void act({ type: "timeup", turn }), 2_000);
    return () => clearInterval(timer);
  }, [expired, turn, act]);
}

/**
 * Keeps a device in step with the room by polling.
 * `token` is `undefined` until the saved session has been read.
 */
export function useRoom(code: string, token: string | null | undefined): RoomState {
  const [view, setView] = useState<RoomView | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const version = useRef(0);
  const activity = useRef({ key: "", at: 0 });

  const accept = useCallback((next: RoomView) => {
    if (next.version < version.current) return;
    version.current = next.version;
    const signature = `${next.phase}:${next.turnIndex}:${next.players.length}`;
    if (signature !== activity.current.key) activity.current = { key: signature, at: Date.now() };
    setView(next);
  }, []);

  useEffect(() => {
    if (token === undefined) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    activity.current = { key: "", at: Date.now() };

    const poll = async () => {
      try {
        accept(await api.view(code, token, controller.signal));
        setError((current) => (current.startsWith("No connection") ? "" : current));
        setMissing(false);
      } catch (caught) {
        if (controller.signal.aborted) return;
        if (caught instanceof ApiError && caught.status === 404) setMissing(true);
        else setError(caught instanceof Error ? caught.message : "Something went wrong");
      }
      if (controller.signal.aborted) return;
      const idle = Date.now() - activity.current.at > IDLE_AFTER_MS;
      timer = setTimeout(poll, idle ? IDLE_MS : document.hidden ? HIDDEN_MS : FAST_MS);
    };

    const wake = () => {
      if (document.hidden) return;
      clearTimeout(timer);
      activity.current = { ...activity.current, at: Date.now() };
      void poll();
    };

    void poll();
    document.addEventListener("visibilitychange", wake);
    return () => {
      controller.abort();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [code, token, accept]);

  const act = useCallback(
    async (action: Action) => {
      if (!token) return;
      // Heckling and dressing up must not freeze the game's own buttons.
      const quiet = action.type === "throw" || action.type === "look";
      if (!quiet) setBusy(true);
      setError("");
      try {
        accept(await api.act(code, token, action));
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Something went wrong");
      } finally {
        if (!quiet) setBusy(false);
      }
    },
    [code, token, accept],
  );

  return { view, missing, error, busy, act };
}
