import { requireUser } from "@/lib/auth";
import { patchAddress, deleteAddress } from "@/lib/domain/address-service";
import { addressPatchSchema } from "@/lib/domain/validation";
import { ok, errorResponse } from "@/lib/errors";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const body = addressPatchSchema.parse(await req.json());
    return ok(await patchAddress(user.id, id, body as unknown as Record<string, unknown>));
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    return ok(await deleteAddress(user.id, id));
  } catch (e) {
    return errorResponse(e);
  }
}
