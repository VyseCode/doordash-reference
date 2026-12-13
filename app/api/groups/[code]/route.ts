import { requireUser } from "@/lib/auth";
import { getGroup } from "@/lib/domain/group-service";
import { ok, errorResponse } from "@/lib/errors";

export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  try {
    await requireUser();
    const { code } = await ctx.params;
    return ok(await getGroup(code));
  } catch (e) {
    return errorResponse(e);
  }
}
