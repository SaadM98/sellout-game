/**
 * Room storage. On Vercel this is Upstash Redis, because serverless
 * instances do not share memory. On your own computer it falls back to
 * memory so `npm run dev` works with no setup.
 */
import { Redis } from "@upstash/redis";
import { GameError } from "../game/engine";
import type { Room } from "../game/types";

const ROOM_TTL_SECONDS = 6 * 60 * 60;

export interface Store {
  get(code: string): Promise<Room | null>;
  /** False when the code is already taken. */
  create(room: Room): Promise<boolean>;
  /** Writes only if the stored version still matches. */
  replace(room: Room, expectedVersion: number): Promise<boolean>;
  /** Counts hits in a time window, for rate limiting. */
  hit(key: string, windowSeconds: number): Promise<number>;
}

interface Counter {
  count: number;
  resetAt: number;
}

export function memoryStore(): Store {
  const rooms = new Map<string, string>();
  const counters = new Map<string, Counter>();
  return {
    async get(code) {
      const raw = rooms.get(code);
      return raw ? (JSON.parse(raw) as Room) : null;
    },
    async create(room) {
      if (rooms.has(room.code)) return false;
      rooms.set(room.code, JSON.stringify(room));
      return true;
    },
    async replace(room, expectedVersion) {
      const raw = rooms.get(room.code);
      if (!raw || (JSON.parse(raw) as Room).version !== expectedVersion) return false;
      rooms.set(room.code, JSON.stringify(room));
      return true;
    },
    async hit(key, windowSeconds) {
      const now = Date.now();
      const current = counters.get(key);
      const next =
        current && current.resetAt > now
          ? { ...current, count: current.count + 1 }
          : { count: 1, resetAt: now + windowSeconds * 1000 };
      counters.set(key, next);
      return next.count;
    },
  };
}

const COMPARE_AND_SET = `
local current = redis.call('GET', KEYS[1])
if not current then return 0 end
if cjson.decode(current).version ~= tonumber(ARGV[1]) then return 0 end
redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3])
return 1
`;

function redisStore(url: string, token: string): Store {
  const redis = new Redis({ url, token, automaticDeserialization: false });
  const roomKey = (code: string) => `sellout:room:${code}`;
  return {
    async get(code) {
      const raw = await redis.get<string>(roomKey(code));
      return raw ? (JSON.parse(raw) as Room) : null;
    },
    async create(room) {
      const result = await redis.set(roomKey(room.code), JSON.stringify(room), {
        nx: true,
        ex: ROOM_TTL_SECONDS,
      });
      return result === "OK";
    },
    async replace(room, expectedVersion) {
      const result = await redis.eval(
        COMPARE_AND_SET,
        [roomKey(room.code)],
        [String(expectedVersion), JSON.stringify(room), String(ROOM_TTL_SECONDS)],
      );
      return Number(result) === 1;
    },
    async hit(key, windowSeconds) {
      const redisKey = `sellout:rate:${key}`;
      const count = Number(await redis.incr(redisKey));
      if (count === 1) await redis.expire(redisKey, windowSeconds);
      return count;
    },
  };
}

// Kept on globalThis so every route shares one store across hot reloads.
const shared = globalThis as typeof globalThis & { selloutStore?: Store };

export function getStore(): Store {
  if (shared.selloutStore) return shared.selloutStore;

  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    shared.selloutStore = redisStore(url, token);
  } else if (process.env.VERCEL) {
    throw new GameError(
      "The game has no database yet. In Vercel, open Storage, add Upstash Redis to this project, then redeploy.",
      503,
    );
  } else {
    shared.selloutStore = memoryStore();
  }
  return shared.selloutStore;
}
