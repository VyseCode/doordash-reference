import { requireUser } from "@/lib/auth";
import { moveFavorite } from "@/lib/domain/favorite-service";
import { favoriteMoveSchema } from "@/lib/domain/validation";
import { ok, errorResponse } from "@/lib/errors";

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = favoriteMoveSchema.parse(await req.json());
    return ok(await moveFavorite(user.id, body));
  } catch (e) {
    return errorResponse(e);
  }
}
