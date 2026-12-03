import { ProofDecisionType } from "@prisma/client";
import { z } from "zod";
import { handle, json } from "@/lib/api";
import { requireUser } from "@/lib/authz";
import { decideProof } from "@/lib/orders/pipeline";

const schema = z.object({
  decision: z.enum([ProofDecisionType.APPROVED, ProofDecisionType.CHANGES_REQUESTED]),
  comment: z.string().max(1000).optional().nullable(),
});

/** Customer approves a proof or requests changes (logged in ProofDecision). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { decision, comment } = schema.parse(await req.json());
    const result = await decideProof((await ctx.params).id, user, decision, comment);
    return json(result);
  });
}
