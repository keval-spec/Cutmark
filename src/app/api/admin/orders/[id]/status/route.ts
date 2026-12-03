import { OrderStatus } from "@prisma/client";
import { z } from "zod";
import { handle, json } from "@/lib/api";
import { requireAdmin } from "@/lib/authz";
import { moveOrder } from "@/lib/orders/pipeline";

const schema = z.object({ status: z.enum(OrderStatus), note: z.string().max(500).optional() });

/** Move an order one stage along the pipeline (approval gate enforced). */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const admin = await requireAdmin();
    const { status, note } = schema.parse(await req.json());
    const order = await moveOrder((await ctx.params).id, status, admin, note);
    return json({ order });
  });
}
