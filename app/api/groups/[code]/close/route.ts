import { requireUser } from "@/lib/auth";
import { closeGroup } from "@/lib/domain/group-service";
import { ok, errorResponse } from "@/lib/errors";

export async function POST(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  try {
    const user = await requireUser();
    const { code } = await ctx.params;
    return ok(await closeGroup(user.id, code));
  } catch (e) {
    return errorResponse(e);
  }
}
