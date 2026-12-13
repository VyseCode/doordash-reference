import { requireUser } from "@/lib/auth";
import { joinGroup, userDisplayName } from "@/lib/domain/group-service";
import { groupJoinSchema } from "@/lib/domain/validation";
import { ok, errorResponse } from "@/lib/errors";

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = groupJoinSchema.parse(await req.json());
    const name = await userDisplayName(user.id);
    return ok(await joinGroup(user.id, name, body.code));
  } catch (e) {
    return errorResponse(e);
  }
}
