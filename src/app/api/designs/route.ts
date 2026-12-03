import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handle, json } from "@/lib/api";
import { requireUser } from "@/lib/authz";
import { designInputSchema, prepareDesign } from "@/lib/design/save";

/** The signed-in customer's saved designs (reuse / reorder). */
export async function GET() {
  return handle(async () => {
    const user = await requireUser();
    const designs = await prisma.design.findMany({
      where: { userId: user.id, isSaved: true },
      orderBy: { updatedAt: "desc" },
      include: { product: { select: { slug: true, name: true } } },
    });
    return json({ designs });
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const input = designInputSchema.parse(await req.json());
    const { data, overflow } = await prepareDesign(user, input);
    const design = await prisma.design.create({
      data: {
        ...data,
        userId: user.id,
        config: data.config as Prisma.InputJsonValue,
        data: data.data ? (data.data as unknown as Prisma.InputJsonValue) : Prisma.JsonNull,
      },
    });
    return json({ design, overflow }, 201);
  });
}
