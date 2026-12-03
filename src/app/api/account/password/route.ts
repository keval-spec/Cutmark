import { prisma } from "@/lib/prisma";
import { errors, handle, json } from "@/lib/api";
import { requireUser } from "@/lib/authz";
import { hashPassword, verifyPassword } from "@/lib/password";
import { changePasswordSchema } from "@/lib/validation";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    if (!rateLimit(`pw:${user.id}`, 5, 10 * 60_000).ok) throw errors.rateLimited();
    const input = changePasswordSchema.parse(await req.json());
    const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { passwordHash: true } });
    if (!(await verifyPassword(input.currentPassword, row.passwordHash))) {
      throw errors.badRequest("Your current password is incorrect.");
    }
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(input.newPassword) } });
    return json({ ok: true });
  });
}
