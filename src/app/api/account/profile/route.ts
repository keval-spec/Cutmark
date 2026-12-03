import { prisma } from "@/lib/prisma";
import { handle, json } from "@/lib/api";
import { requireUser } from "@/lib/authz";
import { profileSchema } from "@/lib/validation";

export async function PATCH(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const input = profileSchema.parse(await req.json());
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { name: input.name, company: input.company || null, phone: input.phone || null },
      select: { id: true, name: true, email: true, company: true, phone: true },
    });
    return json({ user: updated });
  });
}
