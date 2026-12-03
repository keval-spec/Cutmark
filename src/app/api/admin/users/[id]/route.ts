import { Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { errors, handle, json } from "@/lib/api";
import { requireAdmin } from "@/lib/authz";

const schema = z.object({ active: z.boolean().optional(), role: z.enum(Role).optional() });

/** Activate / deactivate accounts or change roles. Admins can't lock themselves out. */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const admin = await requireAdmin();
    const { id } = await ctx.params;
    const input = schema.parse(await req.json());
    if (id === admin.id && (input.active === false || input.role === Role.CUSTOMER)) {
      throw errors.conflict("You can't deactivate or demote your own account.");
    }
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw errors.notFound("User");
    const updated = await prisma.user.update({ where: { id }, data: input, select: { id: true, active: true, role: true } });
    return json({ user: updated });
  });
}
