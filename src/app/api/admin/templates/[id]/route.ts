import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { errors, handle, json } from "@/lib/api";
import { requireAdmin } from "@/lib/authz";

/** Show / hide a template in the designer. At least one template per product stays active. */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireAdmin();
    const { id } = await ctx.params;
    const { active } = z.object({ active: z.boolean() }).parse(await req.json());
    const template = await prisma.template.findUnique({ where: { id } });
    if (!template) throw errors.notFound("Template");
    if (!active) {
      const others = await prisma.template.count({ where: { productId: template.productId, active: true, id: { not: id } } });
      if (others === 0) throw errors.conflict("Each product needs at least one active template.");
    }
    return json({ template: await prisma.template.update({ where: { id }, data: { active } }) });
  });
}
