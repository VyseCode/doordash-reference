import { requireUser } from "@/lib/auth";
import { markAllRead } from "@/lib/domain/notification-service";
import { ok, errorResponse } from "@/lib/errors";

export async function POST() {
  try {
    const user = await requireUser();
    return ok(await markAllRead(user.id));
  } catch (e) {
    return errorResponse(e);
  }
}
