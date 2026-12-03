import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { errors, handle, json } from "@/lib/api";
import { requireAdmin } from "@/lib/authz";
import type { ProductPricing } from "@/lib/catalog/types";

const paise = z.number().int().min(0).max(10_000_000);
const schema = z.object({
  active: z.boolean().optional(),
  featured: z.boolean().optional(),
  pricing: z
    .object({
      baseUnit: paise,
      ratePerCm2: z.number().min(0).max(100_000),
      setupFee: paise,
      minUnitPrice: paise,
    })
    .optional(),
  tiers: z
    .array(z.object({ minQty: z.number().int().min(2).max(1_000_000), discountPct: z.number().int().min(1).max(80) }))
    .max(8)
    .refine((t) => new Set(t.map((x) => x.minQty)).size === t.length, "Tier quantities must be unique.")
    .optional(),
});

/** Edit pricing, volume tiers and visibility. Existing orders keep their price snapshots. */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireAdmin();
    const { id } = await ctx.params;
    const input = schema.parse(await req.json());
    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) throw errors.notFound("Product");

    const pricing = input.pricing ? ({ ...(product.pricing as unknown as ProductPricing), ...input.pricing } as unknown as Prisma.InputJsonValue) : undefined;
    await prisma.$transaction([
      prisma.product.update({ where: { id }, data: { active: input.active, featured: input.featured, pricing } }),
      ...(input.tiers
        ? [
            prisma.volumeTier.deleteMany({ where: { productId: id } }),
            prisma.volumeTier.createMany({ data: input.tiers.map((t) => ({ productId: id, ...t })) }),
          ]
        : []),
    ]);
    return json({ ok: true });
  });
}
