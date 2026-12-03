import { handle, json, errors } from "@/lib/api";
import { requireUser } from "@/lib/authz";
import { rateLimit } from "@/lib/rate-limit";
import { checkoutSchema, placeOrder } from "@/lib/orders/checkout";

/** Place an order from the cart and run the (simulated) payment. */
export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    if (!rateLimit(`checkout:${user.id}`, 10, 10 * 60_000).ok) throw errors.rateLimited();
    const input = checkoutSchema.parse(await req.json());
    const { order, result } = await placeOrder(user, input);
    if (!result.ok) {
      return json({ error: { code: result.code, message: result.message }, orderId: order.id, number: order.number }, 402);
    }
    return json({ orderId: order.id, number: order.number, reference: result.reference }, 201);
  });
}
