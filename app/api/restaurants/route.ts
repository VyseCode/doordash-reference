import { listRestaurants } from "@/lib/domain/restaurant-service";
import { getSessionUser } from "@/lib/auth";
import { ok, errorResponse } from "@/lib/errors";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const session = await getSessionUser();
    const result = await listRestaurants({
      cuisine: url.searchParams.get("cuisine") ?? undefined,
      category: url.searchParams.get("category") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
      openNow: url.searchParams.get("openNow") === "1",
      offersOnly: url.searchParams.get("offers") === "1",
      sort: url.searchParams.get("sort") ?? undefined,
      page: Number(url.searchParams.get("page") ?? 1),
      limit: Number(url.searchParams.get("limit") ?? 24),
      userId: session?.id ?? null,
    });
    return ok(result.data, 200, result.meta);
  } catch (e) {
    return errorResponse(e);
  }
}
