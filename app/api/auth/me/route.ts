import { getSessionUser } from "@/lib/auth";
import { getProfile } from "@/lib/domain/auth-service";
import { ok, errorResponse } from "@/lib/errors";

export async function GET() {
  try {
    const session = await getSessionUser();
    if (!session) return ok({ user: null });
    return ok({ user: await getProfile(session.id) });
  } catch (e) {
    return errorResponse(e);
  }
}
