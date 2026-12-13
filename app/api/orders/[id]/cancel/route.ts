import { requireUser } from "@/lib/auth";
import { cancelOrder } from "@/lib/domain/order-service";
import { ok, errorResponse } from "@/lib/errors";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    let reason = "";
    try {
      const body = (await req.json()) as { reason?: string };
      reason = typeof body.reason === "string" ? body.reason.slice(0, 200) : "";
    } catch { /* empty body ok */ }
    return ok(await cancelOrder(user.id, id, reason));
  } catch (e) {
    return errorResponse(e);
  }
}
