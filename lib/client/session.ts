/** Remembers who this device is, so a refresh or locked phone keeps its seat. */

export interface Session {
  token: string;
  playerId?: string;
}

export type Role = "host" | "player";

const key = (role: Role, code: string) => `sellout:${role}:${code}`;

export function loadSession(role: Role, code: string): Session | null {
  try {
    const raw = window.localStorage.getItem(key(role, code));
    const parsed = raw ? (JSON.parse(raw) as Partial<Session>) : null;
    return typeof parsed?.token === "string" ? (parsed as Session) : null;
  } catch {
    return null;
  }
}

export function saveSession(role: Role, code: string, session: Session): void {
  try {
    window.localStorage.setItem(key(role, code), JSON.stringify(session));
  } catch {
    // Private browsing: the seat lasts until this tab is closed or refreshed.
  }
}
