import { requireUser } from "@/lib/auth";
import { getCart, addToCart, clearCart } from "@/lib/domain/cart-service";
import { cartAddSchema } from "@/lib/domain/validation";
import { ok, errorResponse } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireUser();
    return ok(await getCart(user.id));
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = cartAddSchema.parse(await req.json());
    const cart = await addToCart(user.id, { ...body, addedBy: user.name });
    return ok(cart, 201);
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE() {
  try {
    const user = await requireUser();
    return ok(await clearCart(user.id));
  } catch (e) {
    return errorResponse(e);
  }
}
