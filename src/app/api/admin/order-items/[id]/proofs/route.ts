import { prisma } from "@/lib/prisma";
import { errors, handle, json } from "@/lib/api";
import { requireAdmin } from "@/lib/authz";
import { designDocumentSchema } from "@/lib/catalog/types";
import { issueProof } from "@/lib/orders/pipeline";
import { checkPreviewKey, checkProofDocument, imageSrcs, issueProofSchema } from "@/lib/orders/proof-input";

/** Studio issues the next proof version (v2, v3 …) for an order item. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const admin = await requireAdmin();
    const input = issueProofSchema.parse(await req.json());
    const item = await prisma.orderItem.findUnique({
      where: { id: (await ctx.params).id },
      include: { design: true, proofs: { orderBy: { version: "desc" }, take: 1 } },
    });
    if (!item) throw errors.notFound("Order item");

    let snapshot = null;
    if (input.designSnapshot) {
      const original = designDocumentSchema.safeParse(item.design?.data);
      const latest = designDocumentSchema.safeParse(item.proofs[0]?.designSnapshot);
      const allowed = new Set([...imageSrcs(original.success ? original.data : null), ...imageSrcs(latest.success ? latest.data : null)]);
      snapshot = checkProofDocument(input.designSnapshot, allowed);
    }
    if (input.previewKey) await checkPreviewKey(item.orderId, input.previewKey);


    const proof = await issueProof(item.id, admin, {
      designSnapshot: snapshot,
      previewPath: input.previewKey ?? null,
      note: input.note ?? null,
    });
    return json({ proof }, 201);
  });
}
