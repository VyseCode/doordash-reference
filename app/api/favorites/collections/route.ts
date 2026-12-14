import { requireUser } from "@/lib/auth";
import { createCollection, renameCollection, deleteCollection, listFavoriteCollections } from "@/lib/domain/favorite-service";
import { collectionCreateSchema, collectionRenameSchema } from "@/lib/domain/validation";
import { ok, errorResponse } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireUser();
    return ok(await listFavoriteCollections(user.id));
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = collectionCreateSchema.parse(await req.json());
    return ok(await createCollection(user.id, body.name), 201);
  } catch (e) {
    return errorResponse(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const body = collectionRenameSchema.parse(await req.json());
    return ok(await renameCollection(user.id, body.from, body.to));
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireUser();
    const name = new URL(req.url).searchParams.get("name") ?? "";
    return ok(await deleteCollection(user.id, name));
  } catch (e) {
    return errorResponse(e);
  }
}
