import { requireUser } from "@/lib/auth";
import { listNotifications } from "@/lib/domain/notification-service";
import { ok, errorResponse } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireUser();
    return ok(await listNotifications(user.id));
  } catch (e) {
    return errorResponse(e);
  }
}
