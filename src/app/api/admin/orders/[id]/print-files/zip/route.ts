import { NextResponse } from "next/server";
import { handle } from "@/lib/api";
import { requireAdmin } from "@/lib/authz";
import { zipOrderFiles } from "@/lib/print/generate";

export const maxDuration = 30;

/** Download every print file of an order as one ZIP. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireAdmin();
    const { name, data, signedUrl } = await zipOrderFiles((await ctx.params).id);
    if (signedUrl) return NextResponse.redirect(signedUrl, 302);
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Length": String(data.length),
        "Content-Disposition": `attachment; filename="${name}"`,
        "Cache-Control": "private, no-store",
      },
    });
  });
}
