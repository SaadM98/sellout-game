import type { Action, RoomView } from "../game/types";
import type { Session } from "./session";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", ...init });
  } catch {
    throw new ApiError("No connection. Check your Wi-Fi.", 0);
  }
  const data = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok || !data) {
    throw new ApiError(data?.error ?? "Something went wrong. Try again.", response.status);
  }
  return data;
}

const roomUrl = (code: string) => `/api/rooms/${encodeURIComponent(code)}`;

function post<T>(url: string, body: unknown, token?: string): Promise<T> {
  return request<T>(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { "x-sellout-token": token } : {}) },
    body: JSON.stringify(body),
  });
}

export const api = {
  host: () => post<{ code: string; token: string }>("/api/rooms", {}),
  view: (code: string, token: string | null, signal?: AbortSignal) =>
    request<RoomView>(roomUrl(code), { headers: token ? { "x-sellout-token": token } : {}, signal }),
  join: (code: string, name: string) =>
    post<Session & { code: string }>(roomUrl(code), { type: "join", name }),
  rejoin: (code: string, playerId: string) =>
    post<Session & { code: string }>(roomUrl(code), { type: "rejoin", playerId }),
  act: (code: string, token: string, action: Action) => post<RoomView>(roomUrl(code), action, token),
};
