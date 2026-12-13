import { requireUser } from "@/lib/auth";
import { patchCartLine, removeCartLine } from "@/lib/domain/cart-service";
import { cartLinePatchSchema } from "@/lib/domain/validation";
import { ok, errorResponse } from "@/lib/errors";

export async function PATCH(req: Request, ctx: { params: Promise<{ lineId: string }> }) {
  try {
    const user = await requireUser();
    const { lineId } = await ctx.params;
    const body = cartLinePatchSchema.parse(await req.json());
    return ok(await patchCartLine(user.id, lineId, body.quantity));
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ lineId: string }> }) {
  try {
    const user = await requireUser();
    const { lineId } = await ctx.params;
    return ok(await removeCartLine(user.id, lineId));
  } catch (e) {
    return errorResponse(e);
  }
}
