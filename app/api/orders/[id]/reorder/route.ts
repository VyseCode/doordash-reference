import { requireUser } from "@/lib/auth";
import { reorder } from "@/lib/domain/order-service";
import { ok, errorResponse } from "@/lib/errors";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    return ok(await reorder(user.id, id));
  } catch (e) {
    return errorResponse(e);
  }
}
