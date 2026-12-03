import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { errors, handle, json } from "@/lib/api";
import { requireAdmin } from "@/lib/authz";
import { rateLimit } from "@/lib/rate-limit";
import { seedDemo } from "@/lib/demo/seed";
import { getSettings } from "@/lib/settings";

export const maxDuration = 60;

/** Wipe and reseed the demo data set (only while demo mode is on). */
export async function POST() {
  return handle(async () => {
    const admin = await requireAdmin();
    if (!(await getSettings()).demoMode) throw errors.forbidden("Demo reset is disabled.");
    if (!rateLimit(`demo-reset:${admin.id}`, 3, 10 * 60_000).ok) throw errors.rateLimited();
    const result = await seedDemo(prisma);
    revalidatePath("/", "layout");
    return json({ ok: true, ...result });
  });
}
