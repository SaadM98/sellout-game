/**
 * What one device is allowed to see. Tokens never leave the server, and
 * nobody sees another player's number before the reveal.
 */
import { AWAY_AFTER_MS, isBoss } from "./engine";
import { PLAIN_LOOK } from "./look";
import { DEFAULT_PACKS } from "./prompts";
import type { Actor, Room, RoomView } from "./types";

export function identify(room: Room, token: string | null): Actor | null {
  if (!token) return null;
  if (token === room.hostToken) return { kind: "host" };
  const player = room.players.find((p) => p.token === token);
  return player ? { kind: "player", id: player.id } : null;
}

export function viewFor(room: Room, actor: Actor | null, now: number): RoomView {
  const myId = actor?.kind === "player" ? actor.id : null;
  const answers = room.turn?.answers ?? {};
  const revealed = room.phase === "reveal";

  return {
    code: room.code,
    version: room.version,
    phase: room.phase,
    // Rooms opened before packs existed have none saved.
    settings: { ...room.settings, packs: room.settings.packs ?? [...DEFAULT_PACKS] },
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      score: p.score,
      color: p.color,
      look: p.look ?? PLAIN_LOOK,
      away: now - p.lastSeen >= AWAY_AFTER_MS,
      answered: answers[p.id] !== undefined,
    })),
    me: actor?.kind === "player" ? { id: actor.id, isBoss: isBoss(room, actor) } : null,
    isHost: actor?.kind === "host",
    turnIndex: room.turnIndex,
    totalRounds: room.queue.length,
    turn: room.turn
      ? {
          targetId: room.turn.targetId,
          choices: room.turn.choices,
          msLeft: Math.max(0, (room.turn.deadline ?? 0) - now),
          writerId: room.turn.writerId,
          prompt: room.turn.prompt,
          myAnswer: myId ? (answers[myId] ?? null) : null,
          targetAnswered: room.turn.targetId !== null && answers[room.turn.targetId] !== undefined,
        }
      : null,
    result: revealed ? (room.history.at(-1) ?? null) : null,
    history: room.phase === "final" ? room.history : [],
    usedPrompts: room.history.map((r) => r.prompt),
    throws: actor?.kind === "host" ? (room.throws ?? []) : [],
  };
}
