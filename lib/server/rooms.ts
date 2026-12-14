import { randomInt, randomUUID } from "node:crypto";
import {
  addPlayer,
  applyAction,
  createRoom,
  GameError,
  reclaimPlayer,
  touchPlayer,
} from "../game/engine";
import type { Action, Room, RoomView } from "../game/types";
import { identify, viewFor } from "../game/view";
import { getStore, type Store } from "./store";

/** No I or O, so a code read off a TV is never confused with 1 or 0. */
const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const CODE_LENGTH = 4;
const WRITE_ATTEMPTS = 10;
const HEARTBEAT_MS = 10_000;
const CREATE_LIMIT_PER_HOUR = 30;

export interface Credentials {
  code: string;
  token: string;
  playerId?: string;
}

function makeCode(): string {
  return Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join("");
}

export function normalizeCode(raw: string): string {
  const code = raw.trim().toUpperCase();
  if (code.length !== CODE_LENGTH || [...code].some((c) => !CODE_LETTERS.includes(c))) {
    throw new GameError("Room not found", 404);
  }
  return code;
}

export async function hostRoom(clientKey: string, store: Store = getStore()): Promise<Credentials> {
  if ((await store.hit(`create:${clientKey}`, 3600)) > CREATE_LIMIT_PER_HOUR) {
    throw new GameError("Too many new rooms from here. Try again later.", 429);
  }
  const hostToken = randomUUID();
  for (let attempt = 0; attempt < WRITE_ATTEMPTS; attempt += 1) {
    const room = createRoom(makeCode(), hostToken);
    if (await store.create(room)) return { code: room.code, token: hostToken };
  }
  throw new GameError("Could not make a room. Try again.", 503);
}

async function loadRoom(code: string, store: Store): Promise<Room> {
  const room = await store.get(normalizeCode(code));
  if (!room) throw new GameError("Room not found", 404);
  return room;
}

/** Read, change, and write back; retry if another phone wrote first. */
async function updateRoom(code: string, change: (room: Room) => Room, store: Store): Promise<Room> {
  for (let attempt = 0; attempt < WRITE_ATTEMPTS; attempt += 1) {
    const room = await loadRoom(code, store);
    const changed = change(room);
    if (changed === room) return room;
    const saved = { ...changed, version: room.version + 1 };
    if (await store.replace(saved, room.version)) return saved;
    await new Promise((resolve) => setTimeout(resolve, 15 + randomInt(40 * (attempt + 1))));
  }
  throw new GameError("The room is busy. Tap again.", 409);
}

export async function readRoom(
  code: string,
  token: string | null,
  store: Store = getStore(),
): Promise<RoomView> {
  let room = await loadRoom(code, store);
  const actor = identify(room, token);
  const now = Date.now();

  if (actor?.kind === "player") {
    const me = room.players.find((p) => p.id === actor.id);
    if (me && now - me.lastSeen >= HEARTBEAT_MS) {
      room = await updateRoom(code, (current) => touchPlayer(current, actor.id, now), store);
    }
  }
  return viewFor(room, actor, now);
}

export async function joinRoom(
  code: string,
  name: unknown,
  store: Store = getStore(),
): Promise<Credentials> {
  const id = randomUUID();
  const token = randomUUID();
  const room = await updateRoom(code, (current) => addPlayer(current, { id, token, name }, Date.now()), store);
  return { code: room.code, token, playerId: id };
}

export async function rejoinRoom(
  code: string,
  playerId: string,
  store: Store = getStore(),
): Promise<Credentials> {
  const token = randomUUID();
  const room = await updateRoom(code, (current) => reclaimPlayer(current, playerId, token, Date.now()), store);
  return { code: room.code, token, playerId };
}

export async function act(
  code: string,
  token: string | null,
  action: Action,
  store: Store = getStore(),
): Promise<RoomView> {
  const room = await updateRoom(
    code,
    (current) => {
      const actor = identify(current, token);
      if (!actor) throw new GameError("You are not in this room", 401);
      return applyAction(current, actor, action);
    },
    store,
  );
  return viewFor(room, identify(room, token), Date.now());
}
