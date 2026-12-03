import { handle, json, errors } from "@/lib/api";
import { requireUser } from "@/lib/authz";
import { rateLimit } from "@/lib/rate-limit";
import { chargeOrder, paymentSchema } from "@/lib/orders/checkout";

/** Retry payment for an order whose demo payment was declined. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    if (!rateLimit(`pay:${user.id}`, 10, 10 * 60_000).ok) throw errors.rateLimited();
    const payment = paymentSchema.parse(await req.json());
    const { id } = await ctx.params;
    const result = await chargeOrder(user, id, payment);
    if (!result.ok) return json({ error: { code: result.code, message: result.message }, orderId: id }, 402);
    return json({ orderId: id, reference: result.reference });
  });
}
