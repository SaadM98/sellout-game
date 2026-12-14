/** The ways a piggy can be dressed. A player's look is an index into each list. */
import type { Look } from "./types";

export const FACES = ["Happy", "Smug", "Shocked", "Crying"] as const;
export const HATS = ["No hat", "Party", "Crown", "Top hat", "Cap"] as const;
export const GLASSES = ["No glasses", "Shades", "Round", "Hearts", "Monocle"] as const;

export const PLAIN_LOOK: Look = { face: 0, hat: 0, glasses: 0 };

/** Turns anything a phone sends into a look that exists. */
export function cleanLook(raw: unknown): Look {
  const look = (raw ?? {}) as Partial<Record<keyof Look, unknown>>;
  const pick = (value: unknown, options: readonly string[]) =>
    Number.isInteger(value) && (value as number) >= 0 && (value as number) < options.length ? (value as number) : 0;
  return { face: pick(look.face, FACES), hat: pick(look.hat, HATS), glasses: pick(look.glasses, GLASSES) };
}
