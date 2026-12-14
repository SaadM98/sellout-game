/**
 * Game rules. Every function is pure: it returns a new room, or the same
 * object when there is nothing to change (stale or repeated taps).
 */
import { MAX_PRICE } from "./format";
import { cleanLook, PLAIN_LOOK } from "./look";
import { cleanPacks, DEFAULT_PACKS, pickPrompt } from "./prompts";
import type { Action, Actor, Guess, Price, Player, Room } from "./types";

export const MAX_PLAYERS = 10;
export const MIN_PLAYERS = 2;
export const MAX_NAME = 14;
export const MAX_PROMPT = 200;
export const MAX_LAPS = 3;
export const AWAY_AFTER_MS = 25_000;

/** How long the writer has. */
export const PROMPT_MS = 60_000;
/** The writer's phone sends what they typed at zero; the game only steps in after this. */
export const TIMEUP_GRACE_MS = 1_500;

const CLOSEST_POINTS = 100;
const EXACT_BONUS = 50;
/** One throw per player in this window, so phones cannot flood the room. */
export const THROW_GAP_MS = 1_000;
const THROWS_KEPT = 20;

/** The last round of a game is worth double, so anyone can still win. */
export function isFinalRound(turnIndex: number, totalRounds: number): boolean {
  return totalRounds > 1 && turnIndex === totalRounds - 1;
}

export class GameError extends Error {
  constructor(
    message: string,
    readonly status: number = 400,
  ) {
    super(message);
    this.name = "GameError";
  }
}

export function createRoom(code: string, hostToken: string): Room {
  return {
    code,
    hostToken,
    version: 1,
    phase: "lobby",
    settings: { packs: [...DEFAULT_PACKS], laps: 1 },
    players: [],
    queue: [],
    turnIndex: 0,
    turn: null,
    history: [],
  };
}

export function cleanName(raw: unknown): string {
  if (typeof raw !== "string") throw new GameError("Type a name first");
  const name = raw.replace(/\s+/g, " ").trim().slice(0, MAX_NAME).trim();
  if (!name) throw new GameError("Type a name first");
  return name;
}

export function cleanPrompt(raw: unknown): string {
  if (typeof raw !== "string") throw new GameError("Write a dare first");
  const text = raw
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(\.\.\.|to )\s*/i, "")
    .replace(/[?.\s]+$/, "")
    .slice(0, MAX_PROMPT);
  if (text.length < 3) throw new GameError("Write a dare first");
  return text;
}

export function cleanPrice(raw: unknown): Price {
  if (raw === "never") return "never";
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 0 || raw > MAX_PRICE) {
    throw new GameError("That is not a price");
  }
  return Math.floor(raw);
}

export function addPlayer(
  room: Room,
  player: { id: string; token: string; name: unknown },
  now: number,
): Room {
  const name = cleanName(player.name);
  if (room.players.length >= MAX_PLAYERS) throw new GameError("This room is full", 409);
  if (room.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
    throw new GameError("Someone already has that name", 409);
  }
  const taken = new Set(room.players.map((p) => p.color));
  let color = 0;
  while (taken.has(color)) color += 1;

  const joined: Player = { id: player.id, token: player.token, name, score: 0, color, look: PLAIN_LOOK, lastSeen: now };
  const inGame = room.phase !== "lobby" && room.phase !== "final";
  return {
    ...room,
    players: [...room.players, joined],
    queue: inGame ? [...room.queue, player.id] : room.queue,
  };
}

/** Lets someone who lost their session tap their name and get back in. */
export function reclaimPlayer(room: Room, playerId: string, token: string, now: number): Room {
  const player = room.players.find((p) => p.id === playerId);
  if (!player) throw new GameError("That player is not in this room", 404);
  if (now - player.lastSeen < AWAY_AFTER_MS) {
    throw new GameError(`${player.name} is still connected. Try again in a few seconds.`, 409);
  }
  return {
    ...room,
    players: room.players.map((p) => (p.id === playerId ? { ...p, token, lastSeen: now } : p)),
  };
}

export function touchPlayer(room: Room, playerId: string, now: number): Room {
  return {
    ...room,
    players: room.players.map((p) => (p.id === playerId ? { ...p, lastSeen: now } : p)),
  };
}

/** The first player to join can run the game from their phone. */
export function isBoss(room: Room, actor: Actor): boolean {
  return actor.kind === "host" || room.players[0]?.id === actor.id;
}

function requireBoss(room: Room, actor: Actor): void {
  if (!isBoss(room, actor)) throw new GameError("Only the host can do that", 403);
}

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * The writer chooses, but only among the people who have been on the block the
 * fewest times, so everybody gets a turn.
 */
export function eligibleTargets(room: Room, writerId: string, nextWriterId?: string): string[] {
  const times = (id: string) => (room.picked ?? []).filter((picked) => picked === id).length;
  const fewest = (ids: string[]) => {
    const low = Math.min(...ids.map(times));
    return ids.filter((id) => times(id) === low);
  };
  const everyone = room.players.map((p) => p.id);
  const due = fewest(everyone);
  // With two left, take the next writer now, or they would be left with only themselves.
  if (nextWriterId && nextWriterId !== writerId && due.length === 2 && due.includes(nextWriterId) && !due.includes(writerId)) {
    return [nextWriterId];
  }
  const open = due.filter((id) => id !== writerId);
  return open.length > 0 ? open : fewest(everyone.filter((id) => id !== writerId));
}

function beginTurn(room: Room, turnIndex: number, now: number): Room {
  const writerId = room.queue[turnIndex];
  if (!writerId || room.players.length < MIN_PLAYERS) {
    return { ...room, phase: "final", turn: null };
  }
  const choices = eligibleTargets(room, writerId, room.queue[turnIndex + 1]);
  return {
    ...room,
    phase: "prompt",
    turnIndex,
    turn: { writerId, targetId: null, choices, deadline: now + PROMPT_MS, prompt: null, answers: {} },
  };
}

export function scoreGuesses(price: Price, guesses: ReadonlyArray<Omit<Guess, "points">>): Guess[] {
  if (price === "never") {
    return guesses.map((g) => ({ ...g, points: g.guess === "never" ? CLOSEST_POINTS : 0 }));
  }
  const distances = guesses.map((g) =>
    typeof g.guess === "number" ? Math.abs(g.guess - price) : Number.POSITIVE_INFINITY,
  );
  const best = Math.min(...distances);
  return guesses.map((g, i) => {
    if (distances[i] !== best || !Number.isFinite(best)) return { ...g, points: 0 };
    return { ...g, points: CLOSEST_POINTS + (best === 0 ? EXACT_BONUS : 0) };
  });
}

function reveal(room: Room): Room {
  const turn = room.turn;
  if (!turn || turn.prompt === null) return room;
  const price = turn.targetId === null ? undefined : turn.answers[turn.targetId];
  const target = room.players.find((p) => p.id === turn.targetId);
  if (price === undefined || !target) throw new GameError(`${target?.name ?? "They"} has not named a price yet`, 409);

  const guesses = scoreGuesses(
    price,
    room.players
      .filter((p) => p.id !== turn.targetId)
      .map((p) => ({ playerId: p.id, name: p.name, guess: turn.answers[p.id] ?? null })),
  );
  const times = isFinalRound(room.turnIndex, room.queue.length) ? 2 : 1;
  const scored = guesses.map((g) => ({ ...g, points: g.points * times }));
  const points = new Map(scored.map((g) => [g.playerId, g.points]));
  return {
    ...room,
    phase: "reveal",
    players: room.players.map((p) => ({ ...p, score: p.score + (points.get(p.id) ?? 0) })),
    history: [
      ...room.history,
      { targetId: target.id, targetName: target.name, prompt: turn.prompt, price, guesses: scored },
    ],
  };
}

function revealIfEveryoneAnswered(room: Room): Room {
  if (room.phase !== "pricing" || !room.turn) return room;
  const { answers } = room.turn;
  return room.players.every((p) => answers[p.id] !== undefined) ? reveal(room) : room;
}

function submitPrompt(room: Room, text: string, targetId: unknown): Room {
  if (!room.turn) return room;
  const chosen = room.turn.choices.find((id) => id === targetId);
  if (!chosen) throw new GameError("Pick who you are asking", 409);
  return {
    ...room,
    phase: "pricing",
    picked: [...(room.picked ?? []), chosen],
    turn: { ...room.turn, targetId: chosen, prompt: text },
  };
}

function kick(room: Room, playerId: string, now: number): Room {
  if (!room.players.some((p) => p.id === playerId)) return room;
  const players = room.players.filter((p) => p.id !== playerId);
  // A round already past the writing stage keeps its place in the queue.
  const written = room.phase === "pricing" || room.phase === "reveal";
  const keep = room.turnIndex + (written ? 1 : 0);
  const queue = [...room.queue.slice(0, keep), ...room.queue.slice(keep).filter((id) => id !== playerId)];
  const next: Room = { ...room, players, queue };

  if (room.phase === "lobby" || room.phase === "final") return { ...next, queue: room.queue };
  if (room.phase === "tutorial" && players.length < MIN_PLAYERS) return { ...next, phase: "lobby", queue: [] };
  if (players.length < MIN_PLAYERS) return { ...next, phase: "final", turn: null };
  // The finished round stays on screen; only later turns change.
  if (room.phase === "reveal") return next;
  const turn = room.turn;
  if (!turn) return next;
  // Still writing: start the turn again so the choices are up to date.
  if (room.phase === "prompt") {
    const again = beginTurn(next, room.turnIndex, now);
    // Someone else leaving does not give the writer a fresh minute.
    return again.turn?.writerId === turn.writerId ? { ...again, turn: { ...again.turn, deadline: turn.deadline } } : again;
  }
  // The person on the block left: the same writer chooses somebody else.
  if (turn.targetId === playerId) return beginTurn(next, room.turnIndex, now);

  const answers = Object.fromEntries(Object.entries(turn.answers).filter(([id]) => id !== playerId));
  return revealIfEveryoneAnswered({ ...next, turn: { ...turn, answers } });
}

export function applyAction(
  room: Room,
  actor: Actor,
  action: Action,
  rng: () => number = Math.random,
  now: number = Date.now(),
): Room {
  if ("turn" in action && action.turn !== room.turnIndex) return room;

  switch (action.type) {
    case "settings": {
      requireBoss(room, actor);
      if (room.phase !== "lobby") return room;
      const laps = Math.min(MAX_LAPS, Math.max(1, Math.floor(Number(action.laps)) || 1));
      return { ...room, settings: { packs: cleanPacks(action.packs), laps } };
    }
    case "look": {
      if (actor.kind !== "player" || room.phase !== "lobby") return room;
      const look = cleanLook(action.look);
      return { ...room, players: room.players.map((p) => (p.id === actor.id ? { ...p, look } : p)) };
    }
    case "throw": {
      if (actor.kind !== "player") throw new GameError("Join as a player to throw things", 403);
      if (action.kind !== "tomato" && action.kind !== "coin") throw new GameError("You cannot throw that");
      const throws = room.throws ?? [];
      const mine = [...throws].reverse().find((t) => t.playerId === actor.id);
      if (mine && now - mine.at < THROW_GAP_MS) return room;
      const n = (throws.at(-1)?.n ?? 0) + 1;
      return { ...room, throws: [...throws, { n, kind: action.kind, playerId: actor.id, at: now }].slice(-THROWS_KEPT) };
    }
    case "start": {
      requireBoss(room, actor);
      if (room.phase !== "lobby") return room;
      if (room.players.length < MIN_PLAYERS) {
        throw new GameError(`You need at least ${MIN_PLAYERS} players`, 409);
      }
      const ids = room.players.map((p) => p.id);
      const queue = Array.from({ length: room.settings.laps }, () => shuffle(ids, rng)).flat();
      const ready: Room = { ...room, queue, history: [], picked: [] };
      if (room.taught) return beginTurn(ready, 0, now);
      return { ...ready, phase: "tutorial", turnIndex: 0, turn: null };
    }
    case "begin": {
      requireBoss(room, actor);
      return room.phase === "tutorial" ? beginTurn({ ...room, taught: true }, 0, now) : room;
    }
    case "prompt": {
      if (room.phase !== "prompt" || !room.turn) return room;
      if (actor.kind !== "player" || actor.id !== room.turn.writerId) {
        throw new GameError("It is not your turn to write", 403);
      }
      return submitPrompt(room, cleanPrompt(action.text), action.targetId);
    }
    case "timeup": {
      // Anyone may ask: the server's clock decides whether time really is up.
      if (room.phase !== "prompt" || !room.turn || now < room.turn.deadline + TIMEUP_GRACE_MS) return room;
      const { choices } = room.turn;
      const targetId = choices[Math.floor(rng() * choices.length)];
      const used = room.history.map((r) => r.prompt);
      return submitPrompt(room, cleanPrompt(pickPrompt(room.settings.packs, used, rng)), targetId);
    }
    case "price": {
      if (room.phase !== "pricing" || !room.turn) return room;
      if (actor.kind !== "player") throw new GameError("Join as a player to answer", 403);
      // Locked means locked: the first answer is the answer.
      if (room.turn.answers[actor.id] !== undefined) return room;
      const answers = { ...room.turn.answers, [actor.id]: cleanPrice(action.value) };
      return revealIfEveryoneAnswered({ ...room, turn: { ...room.turn, answers } });
    }
    case "reveal": {
      requireBoss(room, actor);
      return room.phase === "pricing" ? reveal(room) : room;
    }
    case "skip": {
      requireBoss(room, actor);
      if (room.phase !== "prompt" && room.phase !== "pricing") return room;
      return beginTurn(room, room.turnIndex + 1, now);
    }
    case "next": {
      requireBoss(room, actor);
      return room.phase === "reveal" ? beginTurn(room, room.turnIndex + 1, now) : room;
    }
    case "kick": {
      requireBoss(room, actor);
      return kick(room, action.playerId, now);
    }
    case "again": {
      requireBoss(room, actor);
      if (room.phase !== "final") return room;
      return {
        ...room,
        phase: "lobby",
        players: room.players.map((p) => ({ ...p, score: 0 })),
        queue: [],
        turnIndex: 0,
        turn: null,
        history: [],
        picked: [],
      };
    }
    default:
      throw new GameError("Unknown action");
  }
}
