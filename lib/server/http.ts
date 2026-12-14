import { GameError } from "../game/engine";

const NO_STORE = { "Cache-Control": "no-store" };

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: NO_STORE });
}

/** Game errors are safe to show players. Anything else is logged, not leaked. */
export function errorResponse(error: unknown): Response {
  if (error instanceof GameError) return json({ error: error.message }, error.status);
  console.error("[sellout] unexpected server error", error);
  return json({ error: "Something went wrong. Try again." }, 500);
}
