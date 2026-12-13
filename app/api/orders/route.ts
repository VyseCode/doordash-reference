import { requireUser } from "@/lib/auth";
import { listOrders, placeOrder } from "@/lib/domain/order-service";
import { checkoutSchema } from "@/lib/domain/validation";
import { ok, errorResponse } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireUser();
    return ok(await listOrders(user.id));
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = checkoutSchema.parse(await req.json());
    const order = await placeOrder(user.id, body);
    return ok(order, 201);
  } catch (e) {
    return errorResponse(e);
  }
}
