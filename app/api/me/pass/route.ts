import { requireUser } from "@/lib/auth";
import { togglePass } from "@/lib/domain/auth-service";
import { passToggleSchema } from "@/lib/domain/validation";
import { ok, errorResponse } from "@/lib/errors";

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = passToggleSchema.parse(await req.json());
    return ok({ user: await togglePass(user.id, body.active) });
  } catch (e) {
    return errorResponse(e);
  }
}
