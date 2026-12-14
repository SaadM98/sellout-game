/**
 * Game rules. Every function is pure: it returns a new room, or the same
 * object when there is nothing to change (stale or repeated taps).
 */
import { MAX_PRICE } from "./format";
import type { Action, Actor, Guess, Price, Player, Room } from "./types";

export const MAX_PLAYERS = 10;
export const MIN_PLAYERS = 2;
export const MAX_NAME = 14;
export const MAX_PROMPT = 200;
export const MAX_LAPS = 3;
export const AWAY_AFTER_MS = 25_000;

const CLOSEST_POINTS = 100;
const EXACT_BONUS = 50;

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
    settings: { spicy: true, laps: 1 },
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

  const joined: Player = { id: player.id, token: player.token, name, score: 0, color, lastSeen: now };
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

/** The writer is the next player after the target, so writing rotates fairly. */
function writerFor(players: readonly Player[], targetId: string): string {
  const index = players.findIndex((p) => p.id === targetId);
  return players[(index + 1) % players.length].id;
}

function beginTurn(room: Room, turnIndex: number): Room {
  const targetId = room.queue[turnIndex];
  if (!targetId || room.players.length < MIN_PLAYERS) {
    return { ...room, phase: "final", turn: null };
  }
  return {
    ...room,
    phase: "prompt",
    turnIndex,
    turn: { targetId, writerId: writerFor(room.players, targetId), prompt: null, answers: {} },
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
  const price = turn.answers[turn.targetId];
  const target = room.players.find((p) => p.id === turn.targetId);
  if (price === undefined || !target) throw new GameError(`${target?.name ?? "They"} has not named a price yet`, 409);

  const guesses = scoreGuesses(
    price,
    room.players
      .filter((p) => p.id !== turn.targetId)
      .map((p) => ({ playerId: p.id, name: p.name, guess: turn.answers[p.id] ?? null })),
  );
  const points = new Map(guesses.map((g) => [g.playerId, g.points]));
  return {
    ...room,
    phase: "reveal",
    players: room.players.map((p) => ({ ...p, score: p.score + (points.get(p.id) ?? 0) })),
    history: [
      ...room.history,
      { targetId: target.id, targetName: target.name, prompt: turn.prompt, price, guesses },
    ],
  };
}

function revealIfEveryoneAnswered(room: Room): Room {
  if (room.phase !== "pricing" || !room.turn) return room;
  const { answers } = room.turn;
  return room.players.every((p) => answers[p.id] !== undefined) ? reveal(room) : room;
}

function submitPrompt(room: Room, text: string): Room {
  if (!room.turn) return room;
  return { ...room, phase: "pricing", turn: { ...room.turn, prompt: text } };
}

function kick(room: Room, playerId: string): Room {
  if (!room.players.some((p) => p.id === playerId)) return room;
  const players = room.players.filter((p) => p.id !== playerId);
  const played = room.queue.slice(0, room.turnIndex);
  const upcoming = room.queue.slice(room.turnIndex).filter((id) => id !== playerId);
  const next: Room = { ...room, players, queue: [...played, ...upcoming] };

  if (room.phase === "lobby" || room.phase === "final") return { ...next, queue: room.queue };
  if (room.phase === "tutorial" && players.length < MIN_PLAYERS) return { ...next, phase: "lobby", queue: [] };
  if (players.length < MIN_PLAYERS) return { ...next, phase: "final", turn: null };
  if (room.phase === "reveal") {
    // The finished round stays on screen; only later turns change.
    return { ...next, queue: [...room.queue.slice(0, room.turnIndex + 1), ...room.queue.slice(room.turnIndex + 1).filter((id) => id !== playerId)] };
  }
  const turn = room.turn;
  if (!turn) return next;
  if (turn.targetId === playerId) return beginTurn(next, room.turnIndex);

  const answers = Object.fromEntries(Object.entries(turn.answers).filter(([id]) => id !== playerId));
  const writerId = turn.writerId === playerId ? writerFor(players, turn.targetId) : turn.writerId;
  return revealIfEveryoneAnswered({ ...next, turn: { ...turn, answers, writerId } });
}

export function applyAction(
  room: Room,
  actor: Actor,
  action: Action,
  rng: () => number = Math.random,
): Room {
  if ("turn" in action && action.turn !== room.turnIndex) return room;

  switch (action.type) {
    case "settings": {
      requireBoss(room, actor);
      if (room.phase !== "lobby") return room;
      const laps = Math.min(MAX_LAPS, Math.max(1, Math.floor(Number(action.laps)) || 1));
      return { ...room, settings: { spicy: Boolean(action.spicy), laps } };
    }
    case "start": {
      requireBoss(room, actor);
      if (room.phase !== "lobby") return room;
      if (room.players.length < MIN_PLAYERS) {
        throw new GameError(`You need at least ${MIN_PLAYERS} players`, 409);
      }
      const ids = room.players.map((p) => p.id);
      const queue = Array.from({ length: room.settings.laps }, () => shuffle(ids, rng)).flat();
      const ready: Room = { ...room, queue, history: [] };
      if (room.taught) return beginTurn(ready, 0);
      return { ...ready, phase: "tutorial", turnIndex: 0, turn: null };
    }
    case "begin": {
      requireBoss(room, actor);
      return room.phase === "tutorial" ? beginTurn({ ...room, taught: true }, 0) : room;
    }
    case "prompt": {
      if (room.phase !== "prompt" || !room.turn) return room;
      if (actor.kind !== "player" || actor.id !== room.turn.writerId) {
        throw new GameError("It is not your turn to write", 403);
      }
      return submitPrompt(room, cleanPrompt(action.text));
    }
    case "price": {
      if (room.phase !== "pricing" || !room.turn) return room;
      if (actor.kind !== "player") throw new GameError("Join as a player to answer", 403);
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
      return beginTurn(room, room.turnIndex + 1);
    }
    case "next": {
      requireBoss(room, actor);
      return room.phase === "reveal" ? beginTurn(room, room.turnIndex + 1) : room;
    }
    case "kick": {
      requireBoss(room, actor);
      return kick(room, action.playerId);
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
      };
    }
    default:
      throw new GameError("Unknown action");
  }
}
