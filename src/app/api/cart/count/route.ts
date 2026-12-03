import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/authz";
import { json } from "@/lib/api";

export const dynamic = "force-dynamic";

/** Header badge: number of lines in the signed-in user's cart (0 when signed out). */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return json({ count: 0 });
  const count = await prisma.cartItem.count({ where: { userId: user.id } });
  return json({ count });
}
