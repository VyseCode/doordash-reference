import { requireRole } from "@/lib/auth";
import { dasherOrders } from "@/lib/domain/dasher-service";
import { ok, errorResponse } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireRole("dasher");
    return ok(await dasherOrders(user.id));
  } catch (e) {
    return errorResponse(e);
  }
}
