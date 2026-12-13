import { requireUser } from "@/lib/auth";
import { patchProfile, getProfile } from "@/lib/domain/auth-service";
import { profilePatchSchema } from "@/lib/domain/validation";
import { ok, errorResponse } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireUser();
    return ok({ user: await getProfile(user.id) });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const body = profilePatchSchema.parse(await req.json());
    return ok({ user: await patchProfile(user.id, body as unknown as Record<string, unknown>) });
  } catch (e) {
    return errorResponse(e);
  }
}
