import { registerSchema } from "@/lib/domain/validation";
import { registerUser, getProfile } from "@/lib/domain/auth-service";
import { setSessionCookie } from "@/lib/auth";
import { ok, errorResponse } from "@/lib/errors";

export async function POST(req: Request) {
  try {
    const body = registerSchema.parse(await req.json());
    const user = await registerUser(body);
    await setSessionCookie(user);
    return ok({ user: await getProfile(user.id) }, 201);
  } catch (e) {
    return errorResponse(e);
  }
}
