import { searchAll } from "@/lib/domain/restaurant-service";
import { getSessionUser } from "@/lib/auth";
import { ok, errorResponse } from "@/lib/errors";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const session = await getSessionUser();
    return ok(await searchAll(url.searchParams.get("q") ?? "", session?.id ?? null));
  } catch (e) {
    return errorResponse(e);
  }
}
