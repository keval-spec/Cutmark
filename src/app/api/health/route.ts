import { prisma } from "@/lib/prisma";
import { json } from "@/lib/api";

export const dynamic = "force-dynamic";

/**
 * Liveness + database ping. Called once a day by a Vercel cron (see
 * vercel.json) so the free Supabase project never pauses for inactivity.
 * Public, cheap and leaks nothing beyond "ok".
 */
export async function GET() {
  const started = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return json({ status: "ok", db: "ok", ms: Date.now() - started });
  } catch {
    return json({ status: "degraded", db: "unreachable" }, 503);
  }
}
