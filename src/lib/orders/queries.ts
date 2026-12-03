import { Prisma, type OrderStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/authz";
import { isAdmin } from "@/lib/authz";
import { designDocumentSchema, type DesignDocument, type ProductConfig, type ProductParams } from "@/lib/catalog/types";
import type { PriceQuote } from "@/lib/pricing";

const detailInclude = {
  user: { select: { id: true, name: true, email: true, company: true } },
  invoice: true,
  reorderOf: { select: { id: true, number: true } },
  items: {
    orderBy: { createdAt: "asc" },
    include: {
      product: { select: { slug: true, params: true, printSpec: true, division: { select: { name: true, slug: true } } } },
      design: { select: { id: true, name: true, source: true, uploadPath: true, uploadName: true, data: true } },
      proofs: {
        orderBy: { version: "desc" },
        include: { decisions: { orderBy: { createdAt: "asc" }, include: { user: { select: { name: true } } } }, createdBy: { select: { name: true } } },
      },
      printFiles: { orderBy: { createdAt: "desc" } },
    },
  },
  activities: { orderBy: { createdAt: "desc" }, include: { actor: { select: { name: true, role: true } } } },
} satisfies Prisma.OrderInclude;

export type OrderDetailRaw = Prisma.OrderGetPayload<{ include: typeof detailInclude }>;

export function parseDoc(v: unknown): DesignDocument | null {
  const p = designDocumentSchema.safeParse(v);
  return p.success ? p.data : null;
}

/** Owner or admin; anyone else gets null (→ 404). */
export async function getOrderDetail(id: string, viewer: SessionUser) {
  const order = await prisma.order.findFirst({
    where: { id, ...(isAdmin(viewer) ? {} : { userId: viewer.id }) },
    include: detailInclude,
  });
  if (!order) return null;
  return {
    ...order,
    contact: order.contact as { name: string; email: string; phone: string; company?: string | null },
    address: order.address as { line1: string; city: string; state: string; pin: string } | null,
    items: order.items.map((it) => ({
      ...it,
      config: it.configSnapshot as unknown as ProductConfig,
      price: it.priceSnapshot as unknown as PriceQuote,
      params: it.product.params as unknown as ProductParams,
      printSpec: it.product.printSpec as unknown as { bleedMm: number; safeMm: number; dpi: number },
      designDoc: parseDoc(it.design?.data),
      proofs: it.proofs.map((p) => ({ ...p, doc: parseDoc(p.designSnapshot) })),
    })),
  };
}

export type OrderDetail = NonNullable<Awaited<ReturnType<typeof getOrderDetail>>>;

export interface OrderListFilter {
  status?: OrderStatus | "ACTION";
  q?: string;
}

/** Customer order list (with thumbnail doc of the first item). */
export async function getCustomerOrders(userId: string, filter: OrderListFilter = {}) {
  const where: Prisma.OrderWhereInput = { userId };
  if (filter.status === "ACTION") where.items = { some: { proofs: { some: { status: "PENDING" } } } };
  else if (filter.status) where.status = filter.status;
  if (filter.q) where.OR = [{ number: { contains: filter.q, mode: "insensitive" } }, { items: { some: { productName: { contains: filter.q, mode: "insensitive" } } } }];

  const orders = await prisma.order.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      invoice: { select: { number: true } },
      items: {
        select: {
          id: true,
          productName: true,
          quantity: true,
          design: { select: { data: true, uploadName: true } },
          proofs: { select: { status: true, designSnapshot: true }, orderBy: { version: "desc" }, take: 1 },
        },
      },
    },
  });
  return orders.map((o) => ({
    ...o,
    pendingProofs: o.items.filter((i) => i.proofs[0]?.status === "PENDING").length,
    thumb: parseDoc(o.items[0]?.proofs[0]?.designSnapshot) ?? parseDoc(o.items[0]?.design?.data),
    thumbLabel: o.items[0]?.design?.uploadName ?? null,
  }));
}

export type CustomerOrderRow = Awaited<ReturnType<typeof getCustomerOrders>>[number];
