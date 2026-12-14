export type Phase = "lobby" | "tutorial" | "prompt" | "pricing" | "reveal" | "final";

/** Whole dollars, or "never" for "not for any amount of money". */
export type Price = number | "never";

export interface Player {
  id: string;
  name: string;
  token: string;
  score: number;
  color: number;
  lastSeen: number;
}

export interface Settings {
  spicy: boolean;
  laps: number;
}

export interface Turn {
  targetId: string;
  writerId: string;
  prompt: string | null;
  answers: Record<string, Price>;
}

export interface Guess {
  playerId: string;
  name: string;
  guess: Price | null;
  points: number;
}

export interface RoundResult {
  targetId: string;
  targetName: string;
  prompt: string;
  price: Price;
  guesses: Guess[];
}

export interface Room {
  code: string;
  hostToken: string;
  version: number;
  phase: Phase;
  settings: Settings;
  players: Player[];
  /** Target player id for every round, in play order. */
  queue: string[];
  turnIndex: number;
  turn: Turn | null;
  history: RoundResult[];
  /** True once this room has been past the how-to-play slides. */
  taught?: boolean;
}

export type Actor = { kind: "host" } | { kind: "player"; id: string };

/** `turn` guards against a late or double tap acting on the wrong round. */
export type Action =
  | { type: "settings"; spicy: boolean; laps: number }
  | { type: "start" }
  | { type: "begin" }
  | { type: "prompt"; turn: number; text: string }
  | { type: "price"; turn: number; value: Price }
  | { type: "reveal"; turn: number }
  | { type: "skip"; turn: number }
  | { type: "next"; turn: number }
  | { type: "kick"; playerId: string }
  | { type: "again" };

export interface PlayerView {
  id: string;
  name: string;
  score: number;
  color: number;
  away: boolean;
  answered: boolean;
}

export interface TurnView {
  targetId: string;
  writerId: string;
  prompt: string | null;
  myAnswer: Price | null;
  targetAnswered: boolean;
}

export interface RoomView {
  code: string;
  version: number;
  phase: Phase;
  settings: Settings;
  players: PlayerView[];
  me: { id: string; isBoss: boolean } | null;
  isHost: boolean;
  turnIndex: number;
  totalRounds: number;
  turn: TurnView | null;
  /** Present only once the round has been revealed. */
  result: RoundResult | null;
  /** Present only on the final screen. */
  history: RoundResult[];
  usedPrompts: string[];
}
