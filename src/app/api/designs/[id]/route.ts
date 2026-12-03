import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { errors, handle, json } from "@/lib/api";
import { assertOwnerOrAdmin, requireUser } from "@/lib/authz";
import { designInputSchema, prepareDesign } from "@/lib/design/save";

type Ctx = { params: Promise<{ id: string }> };

async function load(id: string) {
  const design = await prisma.design.findUnique({ where: { id } });
  if (!design) throw errors.notFound("Design");
  return design;
}

export async function GET(_req: Request, ctx: Ctx) {
  return handle(async () => {
    const user = await requireUser();
    const design = await load((await ctx.params).id);
    assertOwnerOrAdmin(user, design.userId, "Design");
    return json({ design });
  });
}

export async function PATCH(req: Request, ctx: Ctx) {
  return handle(async () => {
    const user = await requireUser();
    const existing = await load((await ctx.params).id);
    if (existing.userId !== user.id) throw errors.notFound("Design");
    const input = designInputSchema.parse(await req.json());
    const { data, overflow } = await prepareDesign(user, input);
    const design = await prisma.design.update({
      where: { id: existing.id },
      data: {
        ...data,
        config: data.config as Prisma.InputJsonValue,
        data: data.data ? (data.data as unknown as Prisma.InputJsonValue) : Prisma.JsonNull,
      },
    });
    return json({ design, overflow });
  });
}

/** "Delete" from the saved list; the row stays because orders may reference it. */
export async function DELETE(_req: Request, ctx: Ctx) {
  return handle(async () => {
    const user = await requireUser();
    const existing = await load((await ctx.params).id);
    if (existing.userId !== user.id) throw errors.notFound("Design");
    await prisma.design.update({ where: { id: existing.id }, data: { isSaved: false } });
    return json({ ok: true });
  });
}
