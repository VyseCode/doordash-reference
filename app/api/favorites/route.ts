import { requireUser } from "@/lib/auth";
import {
  toggleFavorite,
  listFavorites,
  listFavoriteItems,
  listFavoriteCollections,
} from "@/lib/domain/favorite-service";
import { favoriteSchema } from "@/lib/domain/validation";
import { ok, errorResponse } from "@/lib/errors";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const view = new URL(req.url).searchParams.get("view");
    if (view === "items") return ok(await listFavoriteItems(user.id));
    if (view === "collections") return ok(await listFavoriteCollections(user.id));
    return ok(await listFavorites(user.id));
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = favoriteSchema.parse(await req.json());
    return ok(await toggleFavorite(user.id, body));
  } catch (e) {
    return errorResponse(e);
  }
}
