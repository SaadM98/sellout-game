"use client";

import { useSecondsLeft } from "@/lib/client/use-room";

/** The writing countdown. Turns red for the last ten seconds. */
export function Timer({ msLeft }: { msLeft: number }) {
  const seconds = useSecondsLeft(msLeft);
  return (
    <p className={seconds <= 10 ? "timer timer-low" : "timer"} role="timer" aria-label={`${seconds} seconds left`}>
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </p>
  );
}
