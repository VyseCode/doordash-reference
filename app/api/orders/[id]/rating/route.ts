import { requireUser } from "@/lib/auth";
import { rateOrder } from "@/lib/domain/order-service";
import { ratingSchema } from "@/lib/domain/validation";
import { ok, errorResponse } from "@/lib/errors";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const body = ratingSchema.parse(await req.json());
    return ok(await rateOrder(user.id, id, body.restaurantRating, body.dasherRating));
  } catch (e) {
    return errorResponse(e);
  }
}
