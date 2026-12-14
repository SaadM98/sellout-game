export type Phase = "lobby" | "tutorial" | "prompt" | "pricing" | "reveal" | "final";

/** Whole dollars, or "never" for "not for any amount of money". */
export type Price = number | "never";

/** How a player's piggy is dressed: indexes into the lists in look.ts. */
export interface Look {
  face: number;
  hat: number;
  glasses: number;
}

export type PackId = "classic" | "work" | "couples" | "bachelorette" | "family" | "dark";

export type ThrowKind = "tomato" | "coin";

export interface Throw {
  /** Counts up, so the big screen can tell which ones are new. */
  n: number;
  kind: ThrowKind;
  playerId: string;
  at: number;
}

export interface Player {
  id: string;
  name: string;
  token: string;
  score: number;
  color: number;
  look?: Look;
  lastSeen: number;
}

export interface Settings {
  packs: PackId[];
  laps: number;
}

export interface Turn {
  /** Null until the writer has chosen who to ask. */
  targetId: string | null;
  /** Who the writer may choose this round. */
  choices: string[];
  /** When the writing time runs out, in server milliseconds. */
  deadline: number;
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
  /** Writer player id for every round, in play order. */
  queue: string[];
  turnIndex: number;
  turn: Turn | null;
  history: RoundResult[];
  /** Everyone who has been put on the block so far, so turns stay fair. */
  picked?: string[];
  /** True once this room has been past the how-to-play slides. */
  taught?: boolean;
  /** The last few tomatoes and coins thrown from phones. */
  throws?: Throw[];
}

export type Actor = { kind: "host" } | { kind: "player"; id: string };

/** `turn` guards against a late or double tap acting on the wrong round. */
export type Action =
  | { type: "settings"; packs: PackId[]; laps: number }
  | { type: "look"; look: Look }
  | { type: "throw"; kind: ThrowKind }
  | { type: "start" }
  | { type: "begin" }
  | { type: "prompt"; turn: number; text: string; targetId: string }
  | { type: "timeup"; turn: number }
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
  look: Look;
  away: boolean;
  answered: boolean;
}

export interface TurnView {
  targetId: string | null;
  choices: string[];
  /** Writing time left, measured by the server so phone clocks do not matter. */
  msLeft: number;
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
  /** Sent to the big screen only. */
  throws: Throw[];
}
