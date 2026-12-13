import { requireRole } from "@/lib/auth";
import { partnerStats } from "@/lib/domain/partner-service";
import { ok, errorResponse } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireRole("partner");
    return ok(await partnerStats(user.id));
  } catch (e) {
    return errorResponse(e);
  }
}
