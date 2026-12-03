/**
 * Production pipeline (PRD §08, §11):
 *   QUOTE → ORDER → ARTWORK → PROOF → PRODUCTION → COMPLETED
 *
 * Rules
 * - Proofs are versioned per order item (v1, v2 …); issuing a new version
 *   supersedes the previous one. Every decision is logged in ProofDecision.
 * - APPROVAL GATE: an order can only enter PRODUCTION (and print files can
 *   only be generated) when the latest proof of EVERY item is APPROVED.
 * - Designer / PNG / SVG artwork gets proof v1 automatically after payment;
 *   PDF / AI uploads wait in ARTWORK for the studio to prepare the proof.
 */
import {
  ActivityType,
  OrderStatus,
  Prisma,
  ProofDecisionType,
  ProofStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { errors } from "@/lib/api";
import type { SessionUser } from "@/lib/authz";
import type { DesignDocument } from "@/lib/catalog/types";
import { designDocumentSchema } from "@/lib/catalog/types";
import { notify, notifyAdmins } from "@/lib/notify";

export const PIPELINE: OrderStatus[] = [
  OrderStatus.QUOTE,
  OrderStatus.ORDER,
  OrderStatus.ARTWORK,
  OrderStatus.PROOF,
  OrderStatus.PRODUCTION,
  OrderStatus.COMPLETED,
];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  QUOTE: "Quote",
  ORDER: "Order",
  ARTWORK: "Artwork",
  PROOF: "Proof",
  PRODUCTION: "Production",
  COMPLETED: "Completed",
};

type Tx = Prisma.TransactionClient;

/** Latest proof per item, plus whether the whole order clears the approval gate. */
export async function proofState(orderId: string, db: Tx | typeof prisma = prisma) {
  const items = await db.orderItem.findMany({
    where: { orderId },
    select: { id: true, productName: true, proofs: { orderBy: { version: "desc" }, take: 1 } },
  });
  const latest = items.map((i) => ({ itemId: i.id, productName: i.productName, proof: i.proofs[0] ?? null }));
  return {
    items: latest,
    allHaveProofs: latest.every((l) => l.proof),
    allApproved: latest.length > 0 && latest.every((l) => l.proof?.status === ProofStatus.APPROVED),
  };
}

/** True when print files may be generated / downloaded. */
export async function isProductionUnlocked(orderId: string) {
  return (await proofState(orderId)).allApproved;
}

async function setStatus(tx: Tx, orderId: string, from: OrderStatus, to: OrderStatus, actorId: string | null, note?: string) {
  if (from === to) return;
  await tx.order.update({
    where: { id: orderId },
    data: {
      status: to,
      completedAt: to === OrderStatus.COMPLETED ? new Date() : undefined,
      activities: {
        create: {
          actorId,
          type: ActivityType.STATUS_CHANGED,
          message: `Moved to ${to}${note ? ` — ${note}` : ""}`,
          meta: { from, to },
        },
      },
    },
  });
}

/** Called once payment succeeds. */
export async function afterPayment(orderId: string) {
  const order = await prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { items: { include: { design: true } } },
  });
  await prisma.$transaction((tx) => setStatus(tx, order.id, order.status, OrderStatus.ARTWORK, null, "artwork received"));

  let waitingForStudio = 0;
  for (const item of order.items) {
    const parsed = designDocumentSchema.safeParse(item.design?.data);
    const hasRenderable = parsed.success && parsed.data.elements.length > 0;
    if (hasRenderable) {
      await issueProof(item.id, null, {
        designSnapshot: parsed.data,
        note: item.csvRows
          ? `Automatic proof from your design. Showing your template — each of the ${item.csvRows} CSV rows is fitted the same way.`
          : "Automatic proof generated from your design.",
        silent: true,
      });
    } else {
      waitingForStudio++;
    }
  }

  const state = await proofState(order.id);
  if (state.allHaveProofs) {
    await notify(order.userId, {
      type: "PROOF_READY",
      title: `Proof ready for ${order.number}`,
      body: "Review your proof and approve it — or request changes. Nothing prints until you approve.",
      link: `/account/orders/${order.id}`,
    });
  } else if (waitingForStudio) {
    await notifyAdmins({
      type: "ARTWORK_CHECK",
      title: `${order.number}: artwork needs a proof`,
      body: `${waitingForStudio} uploaded file(s) need a studio-prepared proof.`,
      link: `/admin/orders/${order.id}`,
    });
  }
}

/** Issue the next proof version for an order item. */
export async function issueProof(
  orderItemId: string,
  actor: SessionUser | null,
  input: { designSnapshot?: DesignDocument | null; previewPath?: string | null; note?: string | null; silent?: boolean },
) {
  const item = await prisma.orderItem.findUnique({
    where: { id: orderItemId },
    include: { order: true, proofs: { orderBy: { version: "desc" }, take: 1 } },
  });
  if (!item) throw errors.notFound("Order item");
  const order = item.order;
  if (order.paymentStatus !== "PAID") throw errors.conflict("Proofs can only be issued for paid orders.");
  if (order.status === OrderStatus.COMPLETED) throw errors.conflict("This order is already completed.");
  if (order.status === OrderStatus.PRODUCTION) throw errors.conflict("This job is in production — move it back to Proof before issuing a new version.");
  if (!input.designSnapshot && !input.previewPath) throw errors.badRequest("A proof needs artwork or a preview file.");

  const version = (item.proofs[0]?.version ?? 0) + 1;
  const proof = await prisma.$transaction(async (tx) => {
    await tx.proof.updateMany({
      where: { orderItemId, status: { in: [ProofStatus.PENDING, ProofStatus.CHANGES_REQUESTED, ProofStatus.APPROVED] } },
      data: { status: ProofStatus.SUPERSEDED },
    });
    const created = await tx.proof.create({
      data: {
        orderItemId,
        version,
        status: ProofStatus.PENDING,
        designSnapshot: input.designSnapshot ? (input.designSnapshot as unknown as Prisma.InputJsonValue) : Prisma.JsonNull,
        previewPath: input.previewPath ?? null,
        note: input.note ?? null,
        createdById: actor?.id ?? null,
      },
    });
    await tx.activity.create({
      data: { orderId: order.id, actorId: actor?.id ?? null, type: ActivityType.PROOF_ISSUED, message: `Proof v${version} issued for ${item.productName}` },
    });
    const state = await proofState(order.id, tx);
    if (state.allHaveProofs) await setStatus(tx, order.id, order.status, OrderStatus.PROOF, actor?.id ?? null);
    return created;
  });

  if (!input.silent) {
    await notify(order.userId, {
      type: "PROOF_READY",
      title: `Proof v${version} ready for ${order.number}`,
      body: `${item.productName}: please review and approve, or request changes.`,
      link: `/account/orders/${order.id}`,
    });
  }
  return proof;
}

/** Customer approves or requests changes on the LATEST pending proof. */
export async function decideProof(
  proofId: string,
  user: SessionUser,
  decision: ProofDecisionType,
  comment?: string | null,
) {
  const proof = await prisma.proof.findUnique({
    where: { id: proofId },
    include: { orderItem: { include: { order: true, proofs: { select: { version: true }, orderBy: { version: "desc" }, take: 1 } } } },
  });
  // 404 for other customers' proofs so ids can't be probed.
  if (!proof || proof.orderItem.order.userId !== user.id) throw errors.notFound("Proof");
  if (proof.version !== proof.orderItem.proofs[0]?.version) throw errors.conflict("A newer proof version exists — review that one.");
  if (proof.status !== ProofStatus.PENDING) throw errors.conflict("This proof has already been decided.");
  if (decision === ProofDecisionType.CHANGES_REQUESTED && !comment?.trim()) {
    throw errors.badRequest("Tell us what to change.");
  }

  const order = proof.orderItem.order;
  const result = await prisma.$transaction(async (tx) => {
    await tx.proof.update({
      where: { id: proof.id },
      data: { status: decision === ProofDecisionType.APPROVED ? ProofStatus.APPROVED : ProofStatus.CHANGES_REQUESTED },
    });
    await tx.proofDecision.create({ data: { proofId: proof.id, userId: user.id, decision, comment: comment?.trim() || null } });
    await tx.activity.create({
      data: {
        orderId: order.id,
        actorId: user.id,
        type: decision === ProofDecisionType.APPROVED ? ActivityType.PROOF_APPROVED : ActivityType.PROOF_CHANGES_REQUESTED,
        message:
          decision === ProofDecisionType.APPROVED
            ? `Proof v${proof.version} approved (${proof.orderItem.productName})`
            : `Changes requested on v${proof.version}: “${comment?.trim()}”`,
      },
    });
    const state = await proofState(order.id, tx);
    // Approval gate: everything approved → files unlock, job enters production.
    if (state.allApproved && order.status === OrderStatus.PROOF) {
      await setStatus(tx, order.id, order.status, OrderStatus.PRODUCTION, user.id, "all proofs approved, files unlocked");
      return { unlocked: true };
    }
    return { unlocked: false };
  });

  if (decision === ProofDecisionType.APPROVED) {
    await notifyAdmins({
      type: result.unlocked ? "READY_FOR_PRODUCTION" : "PROOF_APPROVED",
      title: result.unlocked ? `${order.number} is ready for production` : `${order.number}: proof v${proof.version} approved`,
      body: result.unlocked ? "All proofs approved — print files are unlocked." : `${proof.orderItem.productName} approved.`,
      link: `/admin/orders/${order.id}`,
    });
    if (result.unlocked) {
      await notify(order.userId, {
        type: "IN_PRODUCTION",
        title: `${order.number} is in production`,
        body: "Thanks for approving — your job is now on the press.",
        link: `/account/orders/${order.id}`,
      });
    }
  } else {
    await notifyAdmins({
      type: "CHANGES_REQUESTED",
      title: `${order.number}: changes requested`,
      body: `v${proof.version} of ${proof.orderItem.productName}: “${comment?.trim()}”`,
      link: `/admin/orders/${order.id}`,
    });
  }
  return result;
}

/**
 * Admin moves an order along the pipeline. Forward moves are one stage at a
 * time; PRODUCTION requires the approval gate; one-step backward moves are
 * allowed with a reason (e.g. reopen artwork).
 */
export async function moveOrder(orderId: string, to: OrderStatus, actor: SessionUser, note?: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw errors.notFound("Order");
  const from = order.status;
  const fi = PIPELINE.indexOf(from);
  const ti = PIPELINE.indexOf(to);
  if (fi === ti) return order;
  if (order.paymentStatus !== "PAID") throw errors.conflict("Unpaid orders can't move through production.");
  if (ti < PIPELINE.indexOf(OrderStatus.ORDER)) throw errors.conflict("Paid orders can't go back to quote.");
  if (Math.abs(ti - fi) !== 1) throw errors.conflict(`Move one stage at a time (${from} → ${PIPELINE[fi + (ti > fi ? 1 : -1)]}).`);
  if (ti < fi && !note?.trim()) throw errors.badRequest("Give a reason when moving a job backwards.");
  if (to === OrderStatus.PROOF && !(await proofState(order.id)).allHaveProofs) {
    throw errors.conflict("Issue a proof for every item first.");
  }
  if (to === OrderStatus.PRODUCTION && !(await isProductionUnlocked(order.id))) {
    throw errors.conflict("Approval gate: every item needs an approved proof before production.");
  }

  await prisma.$transaction((tx) => setStatus(tx, order.id, from, to, actor.id, note?.trim()));
  if (to === OrderStatus.COMPLETED) {
    await notify(order.userId, {
      type: "COMPLETED",
      title: `${order.number} is complete`,
      body: order.fulfilment === "PICKUP" ? "Your order is ready for pickup at our Baner studio." : "Your order is finished and on its way.",
      link: `/account/orders/${order.id}`,
    });
  }
  return prisma.order.findUniqueOrThrow({ where: { id: order.id } });
}
