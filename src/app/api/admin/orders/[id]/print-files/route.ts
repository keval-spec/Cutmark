import { handle, json } from "@/lib/api";
import { requireAdmin } from "@/lib/authz";
import { generatePrintFiles } from "@/lib/print/generate";

// CSV jobs render one page per row — give the function room (Vercel Hobby max is 60 s).
export const maxDuration = 60;

/** Generate print-ready files (approval gate enforced inside). */
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const admin = await requireAdmin();
    return json(await generatePrintFiles((await ctx.params).id, admin), 201);
  });
}
