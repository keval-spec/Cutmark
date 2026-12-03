import { ActivityType } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { errors, handle, json } from "@/lib/api";
import { requireAdmin } from "@/lib/authz";

const schema = z.object({
  archived: z.boolean().optional(),
  note: z.string().trim().min(1).max(1000).optional(),
});

/** Archive / unarchive a job, or add an internal studio note (never shown to customers). */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const admin = await requireAdmin();
    const input = schema.parse(await req.json());
    const order = await prisma.order.findUnique({ where: { id: (await ctx.params).id } });
    if (!order) throw errors.notFound("Order");
    if (input.archived === true && order.status !== "COMPLETED" && order.paymentStatus === "PAID") {
      throw errors.conflict("Only completed (or unpaid) jobs can be archived.");
    }
    const acts = [];
    if (input.archived !== undefined && input.archived !== order.archived) {
      acts.push({ actorId: admin.id, type: ActivityType.ARCHIVED, message: input.archived ? "Job archived" : "Job restored from archive" });
    }
    if (input.note) acts.push({ actorId: admin.id, type: ActivityType.NOTE, message: input.note });
    const updated = await prisma.order.update({
      where: { id: order.id },
      data: { archived: input.archived ?? order.archived, activities: { create: acts } },
    });
    return json({ order: updated });
  });
}
