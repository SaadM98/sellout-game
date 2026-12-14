/**
 * Room storage. On Vercel this is Supabase (see supabase/schema.sql), because
 * serverless instances do not share memory. On your own computer it falls back
 * to memory so `npm run dev` works with no setup.
 */
import { createClient, type PostgrestError } from "@supabase/supabase-js";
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

/** The role and project inside an older-style (JWT) Supabase key. */
function jwtClaims(key: string): { role?: string; ref?: string } | null {
  const parts = key.split(".");
  if (parts.length !== 3) return null;
  try {
    return JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

/**
 * Spots the usual wrong-key mistakes before Supabase refuses them, without
 * ever repeating the key back.
 */
export function keyProblem(url: string, key: string): string | null {
  const use = "Use the secret key, which starts sb_secret_.";
  if (key.startsWith("sb_publishable_")) return `SUPABASE_SECRET_KEY holds the publishable key. ${use}`;
  if (key.startsWith("sb_secret_")) {
    return /^sb_secret_[\w-]+$/.test(key)
      ? null
      : "SUPABASE_SECRET_KEY was not copied in full. Copy it with the copy button in Supabase.";
  }
  const claims = jwtClaims(key);
  if (!claims) return `SUPABASE_SECRET_KEY is not a Supabase API key. ${use}`;
  if (claims.role !== "service_role") return `SUPABASE_SECRET_KEY holds the anon key. ${use}`;
  const project = /^https:\/\/([a-z0-9]+)\.supabase\.co/.exec(url)?.[1];
  if (project && claims.ref && claims.ref !== project) {
    return "SUPABASE_SECRET_KEY and SUPABASE_URL are from two different Supabase projects.";
  }
  return null;
}

/** Turns setup mistakes into messages that say what to fix. */
function databaseError(error: PostgrestError): Error {
  console.error(`Supabase error ${error.code || "(no code)"}: ${error.message}`);
  if (error.code === "PGRST205" || error.code === "PGRST202" || error.code === "42P01") {
    return new GameError("The database is not set up. Run supabase/schema.sql in Supabase.", 503);
  }
  if (error.code === "42501") {
    return new GameError("The key is not allowed to use the game's tables. Run supabase/schema.sql again.", 503);
  }
  if (/api key|jwt/i.test(error.message)) {
    return new GameError(
      "Supabase does not recognise the key. Copy the secret key again, from the same project as SUPABASE_URL.",
      503,
    );
  }
  return new Error(`Database request failed (${error.code}): ${error.message}`);
}

function supabaseStore(url: string, key: string): Store {
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const rooms = () => db.from("sellout_rooms");
  const now = () => new Date().toISOString();
  const expiry = () => new Date(Date.now() + ROOM_TTL_SECONDS * 1000).toISOString();

  return {
    async get(code) {
      const { data, error } = await rooms().select("data").eq("code", code).gt("expires_at", now()).maybeSingle();
      if (error) throw databaseError(error);
      return data ? (data.data as Room) : null;
    },
    async create(room) {
      // Old rooms are swept whenever a new one opens.
      const swept = await rooms().delete().lt("expires_at", now());
      if (swept.error) throw databaseError(swept.error);
      const { error } = await rooms().insert({
        code: room.code,
        version: room.version,
        data: room,
        expires_at: expiry(),
      });
      if (!error) return true;
      if (error.code === "23505") return false;
      throw databaseError(error);
    },
    async replace(room, expectedVersion) {
      const { data, error } = await rooms()
        .update({ version: room.version, data: room, expires_at: expiry() })
        .eq("code", room.code)
        .eq("version", expectedVersion)
        .select("code");
      if (error) throw databaseError(error);
      return data.length === 1;
    },
    async hit(bucket, windowSeconds) {
      const { data, error } = await db.rpc("sellout_hit", {
        p_bucket: bucket,
        p_window_seconds: windowSeconds,
      });
      if (error) throw databaseError(error);
      return Number(data);
    },
  };
}

// Kept on globalThis so every route shares one store across hot reloads.
const shared = globalThis as typeof globalThis & { selloutStore?: Store };

export function getStore(): Store {
  if (shared.selloutStore) return shared.selloutStore;

  // `||` so that an empty line copied from .env.example counts as unset.
  // Pasted values often arrive with spaces or quotes around them.
  const clean = (value = "") => value.trim().replace(/^["']|["']$/g, "");
  const url = clean(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = clean(process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (url && key) {
    const problem = keyProblem(url, key);
    if (problem) throw new GameError(problem, 503);
    shared.selloutStore = supabaseStore(url.replace(/\/(rest\/v1\/?)?$/, ""), key);
  } else if (process.env.VERCEL) {
    throw new GameError(
      "The game has no database yet. Add SUPABASE_URL and SUPABASE_SECRET_KEY in Vercel, then redeploy.",
      503,
    );
  } else {
    shared.selloutStore = memoryStore();
  }
  return shared.selloutStore;
}
