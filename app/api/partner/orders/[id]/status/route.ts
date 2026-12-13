import { requireRole } from "@/lib/auth";
import { partnerSetStatus } from "@/lib/domain/partner-service";
import { partnerStatusSchema } from "@/lib/domain/validation";
import { ok, errorResponse } from "@/lib/errors";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole("partner");
    const { id } = await ctx.params;
    const body = partnerStatusSchema.parse(await req.json());
    return ok(await partnerSetStatus(user.id, id, body.status));
  } catch (e) {
    return errorResponse(e);
  }
}
