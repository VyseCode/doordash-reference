import { requireUser } from "@/lib/auth";
import { toggleFavorite, listFavorites } from "@/lib/domain/favorite-service";
import { favoriteSchema } from "@/lib/domain/validation";
import { ok, errorResponse } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireUser();
    return ok(await listFavorites(user.id));
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = favoriteSchema.parse(await req.json());
    return ok(await toggleFavorite(user.id, body.restaurantId));
  } catch (e) {
    return errorResponse(e);
  }
}
