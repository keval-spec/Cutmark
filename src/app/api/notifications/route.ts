import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handle, json } from "@/lib/api";
import { requireUser } from "@/lib/authz";

/** Mark notifications read (specific ids, or all). */
export async function PATCH(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const { ids } = z.object({ ids: z.array(z.string()).max(200).optional() }).parse(await req.json());
    const res = await prisma.notification.updateMany({
      where: { userId: user.id, readAt: null, ...(ids ? { id: { in: ids } } : {}) },
      data: { readAt: new Date() },
    });
    return json({ updated: res.count });
  });
}
