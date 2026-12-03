import { ActivityType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { errors, handle, json } from "@/lib/api";
import { requireUser } from "@/lib/authz";

/**
 * Reorder: copy a past order's items (same design + configuration) into the
 * cart. Prices are recalculated at today's rates when the cart loads.
 */
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const order = await prisma.order.findFirst({
      where: { id: (await ctx.params).id, userId: user.id },
      include: { items: { include: { product: { select: { active: true } } } } },
    });
    if (!order) throw errors.notFound("Order");
    const usable = order.items.filter((i) => i.product.active && i.designId);
    if (usable.length === 0) throw errors.badRequest("None of these items can be reordered any more.");

    await prisma.$transaction([
      ...usable.map((i) =>
        prisma.cartItem.create({
          data: {
            userId: user.id,
            productId: i.productId,
            designId: i.designId,
            config: i.configSnapshot as Prisma.InputJsonValue,
            quantity: i.quantity,
            csvPath: i.csvPath,
            csvRows: i.csvRows,
            csvMapping: i.csvMapping ?? Prisma.JsonNull,
            reorderOfId: order.id,
          },
        }),
      ),
      prisma.activity.create({ data: { orderId: order.id, actorId: user.id, type: ActivityType.REORDERED, message: `Reordered into cart (${usable.length} item${usable.length > 1 ? "s" : ""})` } }),
    ]);
    return json({ added: usable.length, skipped: order.items.length - usable.length });
  });
}
