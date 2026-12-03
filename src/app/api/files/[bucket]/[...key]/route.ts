import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { errors, handle } from "@/lib/api";
import { getSessionUser, isAdmin } from "@/lib/authz";
import { BUCKETS, mimeFor, storage, type Bucket } from "@/lib/storage";

type Ctx = { params: Promise<{ bucket: string; key: string[] }> };

/**
 * Permission-checked file download.
 *  uploads/<userId>/...      → that user or an admin
 *  proofs/<orderId>/...      → the order's customer or an admin
 *  print-files/...           → admins only (customers never see production files)
 */
export async function GET(_req: Request, ctx: Ctx) {
  return handle(async () => {
    const { bucket, key: parts } = await ctx.params;
    if (!BUCKETS.includes(bucket as Bucket)) throw errors.notFound("File");
    const key = parts.map(decodeURIComponent).join("/");
    if (key.includes("..")) throw errors.notFound("File");

    const user = await getSessionUser();
    if (!user) throw errors.unauthenticated();
    const owner = parts[0];
    if (!isAdmin(user)) {
      if (bucket === "print-files") throw errors.notFound("File");
      if (bucket === "uploads" && owner !== user.id) throw errors.notFound("File");
      if (bucket === "proofs") {
        const order = await prisma.order.findFirst({ where: { id: owner, userId: user.id }, select: { id: true } });
        if (!order) throw errors.notFound("File");
      }
    }

    // Production (Supabase): hand the browser a 60-second signed URL instead of
    // proxying bytes through the function (Vercel caps responses at 4.5 MB).
    const name0 = key.split("/").pop() ?? "file";
    const signed = await storage().signedDownloadUrl(bucket as Bucket, key, { download: bucket === "print-files" ? name0 : undefined });
    if (signed) return NextResponse.redirect(signed, { status: 302, headers: { "Cache-Control": "private, no-store" } });

    const file = await storage().get(bucket as Bucket, key);
    if (!file) throw errors.notFound("File");
    const name = key.split("/").pop() ?? "file";
    return new NextResponse(new Uint8Array(file.data), {
      headers: {
        "Content-Type": file.contentType || mimeFor(key),
        "Content-Length": String(file.data.length),
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
        // Uploaded SVGs must never run script if opened directly.
        "Content-Security-Policy": "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox",
        "Content-Disposition": `${bucket === "print-files" ? "attachment" : "inline"}; filename="${name.replace(/"/g, "")}"`,
      },
    });
  });
}
