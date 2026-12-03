import { createId } from "@/lib/id";
import { z } from "zod";
import { errors, handle, json } from "@/lib/api";
import { isAdmin, requireUser } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { fileUrl, safeFileName, storage } from "@/lib/storage";
import { resolveContentType, UPLOAD_RULES } from "@/lib/storage/rules";

const schema = z.object({
  purpose: z.enum(["logo", "artwork", "csv", "proof"]),
  /** Required for purpose "proof" (admin only). */
  orderId: z.string().max(40).optional(),
  filename: z.string().min(1).max(200),
  contentType: z.string().max(100),
  size: z.number().int().positive(),
});

/**
 * Issue a short-lived upload URL. The browser then PUTs the file directly to
 * storage. Every key is namespaced by user id, so ownership is checkable later.
 */
export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    if (!rateLimit(`upload:${user.id}`, 30, 10 * 60_000).ok) throw errors.rateLimited();
    const input = schema.parse(await req.json());
    const rule = UPLOAD_RULES[input.purpose];
    const contentType = resolveContentType(input.purpose, input.filename, input.contentType);
    if (!contentType) {
      throw errors.badRequest(`${rule.label}: unsupported file type. Allowed: ${[...new Set(Object.values(rule.types))].join(", ")}.`);
    }
    if (input.size > rule.maxBytes) {
      throw errors.badRequest(`${rule.label}: file is too large (max ${Math.round(rule.maxBytes / 1024 / 1024)} MB).`);
    }
    if (input.purpose === "proof") {
      // Proof previews live in the proofs bucket under the order id, so the
      // order's customer (and admins) can view them.
      if (!isAdmin(user)) throw errors.forbidden();
      const order = input.orderId ? await prisma.order.findUnique({ where: { id: input.orderId }, select: { id: true } }) : null;
      if (!order) throw errors.badRequest("Unknown order.");
      const key = `${order.id}/${createId()}-${safeFileName(input.filename)}`;
      const target = await storage().uploadTarget("proofs", key, contentType, rule.maxBytes);
      return json({ ...target, key, fileUrl: fileUrl("proofs", key), contentType });
    }
    const key = `${user.id}/${input.purpose}/${createId()}-${safeFileName(input.filename)}`;
    const target = await storage().uploadTarget("uploads", key, contentType, rule.maxBytes);
    return json({ ...target, key, fileUrl: fileUrl("uploads", key), contentType });
  });
}
