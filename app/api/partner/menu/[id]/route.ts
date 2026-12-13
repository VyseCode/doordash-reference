import { requireRole } from "@/lib/auth";
import { partnerPatchItem, partnerDeleteItem } from "@/lib/domain/partner-service";
import { menuItemPatchSchema } from "@/lib/domain/validation";
import { ok, errorResponse } from "@/lib/errors";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole("partner");
    const { id } = await ctx.params;
    const body = menuItemPatchSchema.parse(await req.json());
    return ok(await partnerPatchItem(user.id, id, body as unknown as Record<string, unknown>));
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole("partner");
    const { id } = await ctx.params;
    return ok(await partnerDeleteItem(user.id, id));
  } catch (e) {
    return errorResponse(e);
  }
}
