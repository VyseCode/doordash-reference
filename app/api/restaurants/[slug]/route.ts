import { getRestaurantBySlug } from "@/lib/domain/restaurant-service";
import { getSessionUser } from "@/lib/auth";
import { ok, errorResponse } from "@/lib/errors";

export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await ctx.params;
    const session = await getSessionUser();
    return ok(await getRestaurantBySlug(slug, session?.id ?? null));
  } catch (e) {
    return errorResponse(e);
  }
}
