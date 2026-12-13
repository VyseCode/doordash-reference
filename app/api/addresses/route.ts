import { requireUser } from "@/lib/auth";
import { listAddresses, createAddress } from "@/lib/domain/address-service";
import { addressCreateSchema } from "@/lib/domain/validation";
import { ok, errorResponse } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireUser();
    return ok(await listAddresses(user.id));
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = addressCreateSchema.parse(await req.json());
    return ok(await createAddress(user.id, body as unknown as Record<string, unknown>), 201);
  } catch (e) {
    return errorResponse(e);
  }
}
