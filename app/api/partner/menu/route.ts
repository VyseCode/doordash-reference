import { requireRole } from "@/lib/auth";
import { partnerMenu, partnerCreateItem } from "@/lib/domain/partner-service";
import { menuItemCreateSchema } from "@/lib/domain/validation";
import { ok, errorResponse } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireRole("partner");
    return ok(await partnerMenu(user.id));
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireRole("partner");
    const body = menuItemCreateSchema.parse(await req.json());
    return ok(await partnerCreateItem(user.id, body as unknown as Record<string, unknown>), 201);
  } catch (e) {
    return errorResponse(e);
  }
}
