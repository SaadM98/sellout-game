import { GameError } from "@/lib/game/engine";
import type { Action } from "@/lib/game/types";
import { errorResponse, json } from "@/lib/server/http";
import { act, joinRoom, readRoom, rejoinRoom } from "@/lib/server/rooms";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 2_000;

interface Context {
  params: Promise<{ code: string }>;
}

async function readBody(request: Request): Promise<Record<string, unknown>> {
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) throw new GameError("Too much text", 413);
  try {
    const body: unknown = JSON.parse(text);
    if (body && typeof body === "object" && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch {
    // Falls through to the error below.
  }
  throw new GameError("Bad request");
}

export async function GET(request: Request, { params }: Context): Promise<Response> {
  try {
    const { code } = await params;
    return json(await readRoom(code, request.headers.get("x-sellout-token")));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, { params }: Context): Promise<Response> {
  try {
    const { code } = await params;
    const body = await readBody(request);
    if (body.type === "join") return json(await joinRoom(code, body.name));
    if (body.type === "rejoin") return json(await rejoinRoom(code, String(body.playerId)));
    // The engine validates every field and rejects unknown action types.
    return json(await act(code, request.headers.get("x-sellout-token"), body as unknown as Action));
  } catch (error) {
    return errorResponse(error);
  }
}
