import { loginSchema } from "@/lib/domain/validation";
import { loginUser, getProfile } from "@/lib/domain/auth-service";
import { setSessionCookie } from "@/lib/auth";
import { ok, errorResponse } from "@/lib/errors";

export async function POST(req: Request) {
  try {
    const body = loginSchema.parse(await req.json());
    const user = await loginUser(body.email, body.password);
    await setSessionCookie(user);
    return ok({ user: await getProfile(user.id) });
  } catch (e) {
    return errorResponse(e);
  }
}
