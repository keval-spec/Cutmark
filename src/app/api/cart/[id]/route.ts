import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { errors, handle, json } from "@/lib/api";
import { requireUser } from "@/lib/authz";
import type { ProductConfig, ProductParams } from "@/lib/catalog/types";
import { validateConfig } from "@/lib/pricing";

type Ctx = { params: Promise<{ id: string }> };

async function own(userId: string, id: string) {
  const item = await prisma.cartItem.findFirst({ where: { id, userId }, include: { product: true } });
  if (!item) throw errors.notFound("Cart item");
  return item;
}

export async function PATCH(req: Request, ctx: Ctx) {
  return handle(async () => {
    const user = await requireUser();
    const item = await own(user.id, (await ctx.params).id);
    const { quantity } = z.object({ quantity: z.number().int().positive() }).parse(await req.json());
    if (item.csvRows && quantity < item.csvRows) throw errors.badRequest(`This job has ${item.csvRows} CSV rows — quantity can't be lower.`);
    const config = { ...(item.config as unknown as ProductConfig), quantity };
    const issues = validateConfig(item.product.params as unknown as ProductParams, config);
    if (issues.length) throw errors.badRequest(issues[0], issues);
    const updated = await prisma.cartItem.update({
      where: { id: item.id },
      data: { quantity, config: config as unknown as Prisma.InputJsonValue },
    });
    return json({ item: updated });
  });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  return handle(async () => {
    const user = await requireUser();
    const item = await own(user.id, (await ctx.params).id);
    await prisma.cartItem.delete({ where: { id: item.id } });
    return json({ ok: true });
  });
}
