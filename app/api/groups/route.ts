import { requireUser } from "@/lib/auth";
import { createGroup, userDisplayName } from "@/lib/domain/group-service";
import { groupCreateSchema } from "@/lib/domain/validation";
import { ok, errorResponse } from "@/lib/errors";

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = groupCreateSchema.parse(await req.json());
    const name = await userDisplayName(user.id);
    return ok(await createGroup(user.id, name, body.restaurantId), 201);
  } catch (e) {
    return errorResponse(e);
  }
}
