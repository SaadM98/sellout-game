import { errorResponse, json } from "@/lib/server/http";
import { hostRoom } from "@/lib/server/rooms";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  try {
    const clientKey = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    return json(await hostRoom(clientKey));
  } catch (error) {
    return errorResponse(error);
  }
}
