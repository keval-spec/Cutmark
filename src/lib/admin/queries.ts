/**
 * Admin console data (PRD §10–12): job lists, dashboard KPIs, reports and the
 * accounting export. All money in paise.
 */
import { Prisma, type OrderStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { parseDoc } from "@/lib/orders/queries";

export const PAGE_SIZE = 25;
const DAY = 86_400_000;

export interface JobFilter {
  status?: OrderStatus;
  division?: string;
  q?: string;
  from?: Date;
  to?: Date;
  archived?: boolean;
  payment?: "PAID" | "PENDING" | "FAILED";
  csv?: boolean;
  needs?: "proof" | "files";
  page?: number;
}

export function parseJobFilter(sp: Record<string, string | undefined>): JobFilter {
  const date = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00`) : undefined);
  const to = date(sp.to);
  return {
    status: sp.status && ["QUOTE", "ORDER", "ARTWORK", "PROOF", "PRODUCTION", "COMPLETED"].includes(sp.status) ? (sp.status as OrderStatus) : undefined,
    division: sp.division || undefined,
    q: sp.q?.trim() || undefined,
    from: date(sp.from),
    to: to ? new Date(to.getTime() + DAY - 1) : undefined,
    archived: sp.archived === "1",
    payment: sp.payment && ["PAID", "PENDING", "FAILED"].includes(sp.payment) ? (sp.payment as JobFilter["payment"]) : undefined,
    csv: sp.csv === "1",
    needs: sp.needs === "proof" || sp.needs === "files" ? sp.needs : undefined,
    page: Math.max(1, Number(sp.page) || 1),
  };
}

export function jobWhere(f: JobFilter): Prisma.OrderWhereInput {
  const and: Prisma.OrderWhereInput[] = [{ archived: f.archived ?? false }];
  if (f.status) and.push({ status: f.status });
  if (f.payment) and.push({ paymentStatus: f.payment });
  if (f.division) and.push({ items: { some: { product: { division: { slug: f.division } } } } });
  if (f.from || f.to) and.push({ createdAt: { gte: f.from, lte: f.to } });
  if (f.csv) and.push({ items: { some: { csvPath: { not: null } } } });
  if (f.needs === "proof") and.push({ status: { in: ["ORDER", "ARTWORK"] }, paymentStatus: "PAID" });
  if (f.needs === "files") and.push({ status: "PRODUCTION", items: { some: { printFiles: { none: {} } } } });
  if (f.q) {
    and.push({
      OR: [
        { number: { contains: f.q, mode: "insensitive" } },
        { user: { name: { contains: f.q, mode: "insensitive" } } },
        { user: { email: { contains: f.q, mode: "insensitive" } } },
        { user: { company: { contains: f.q, mode: "insensitive" } } },
        { items: { some: { productName: { contains: f.q, mode: "insensitive" } } } },
      ],
    });
  }
  return { AND: and };
}

export async function getJobs(f: JobFilter) {
  const where = jobWhere(f);
  const [total, rows] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: ((f.page ?? 1) - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        user: { select: { name: true, company: true } },
        items: {
          select: {
            id: true,
            productName: true,
            quantity: true,
            csvRows: true,
            product: { select: { division: { select: { name: true, slug: true } } } },
            proofs: { select: { status: true, version: true }, orderBy: { version: "desc" }, take: 1 },
            _count: { select: { printFiles: true } },
          },
        },
      },
    }),
  ]);
  return {
    total,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    rows: rows.map((o) => ({
      ...o,
      divisions: [...new Set(o.items.map((i) => i.product.division.name))],
      proof: o.items.every((i) => i.proofs[0]?.status === "APPROVED")
        ? ("APPROVED" as const)
        : o.items.some((i) => i.proofs[0]?.status === "CHANGES_REQUESTED")
          ? ("CHANGES_REQUESTED" as const)
          : o.items.some((i) => i.proofs[0]?.status === "PENDING")
            ? ("PENDING" as const)
            : ("NONE" as const),
      files: o.items.reduce((n, i) => n + i._count.printFiles, 0),
      csv: o.items.some((i) => i.csvRows),
    })),
  };
}

export type JobRow = Awaited<ReturnType<typeof getJobs>>["rows"][number];

/** Kanban board: active (non-archived, paid) jobs grouped by stage. */
export async function getPipeline() {
  const orders = await prisma.order.findMany({
    where: { archived: false, paymentStatus: "PAID", OR: [{ status: { not: "COMPLETED" } }, { completedAt: { gte: new Date(Date.now() - 14 * DAY) } }] },
    orderBy: { createdAt: "asc" },
    include: {
      user: { select: { name: true, company: true } },
      items: {
        select: {
          productName: true,
          quantity: true,
          csvRows: true,
          design: { select: { data: true } },
          proofs: { select: { status: true, version: true, designSnapshot: true }, orderBy: { version: "desc" }, take: 1 },
          _count: { select: { printFiles: true } },
        },
      },
    },
  });
  return orders.map((o) => ({
    id: o.id,
    number: o.number,
    status: o.status,
    total: o.total,
    createdAt: o.createdAt,
    paidAt: o.paidAt,
    customer: o.user.company || o.user.name,
    fulfilment: o.fulfilment,
    items: o.items.map((i) => ({ name: i.productName, qty: i.quantity, csvRows: i.csvRows })),
    proof: o.items.map((i) => i.proofs[0] ? { status: i.proofs[0].status, version: i.proofs[0].version } : null),
    files: o.items.reduce((n, i) => n + i._count.printFiles, 0),
    thumb: parseDoc(o.items[0]?.proofs[0]?.designSnapshot) ?? parseDoc(o.items[0]?.design?.data),
  }));
}

export type PipelineCard = Awaited<ReturnType<typeof getPipeline>>[number];

// ─── Dashboard & reports ────────────────────────────────────────────────────

function dayKey(d: Date) {
  return d.toISOString().slice(0, 10);
}

export async function getDashboard() {
  const now = new Date();
  const since = new Date(now.getTime() - 30 * DAY);
  const prevSince = new Date(now.getTime() - 60 * DAY);

  const [paid30, paidPrev, statusCounts, recent, decisions, completed, items30] = await Promise.all([
    prisma.order.findMany({ where: { paymentStatus: "PAID", paidAt: { gte: since } }, select: { total: true, paidAt: true } }),
    prisma.order.aggregate({ where: { paymentStatus: "PAID", paidAt: { gte: prevSince, lt: since } }, _sum: { total: true }, _count: true }),
    prisma.order.groupBy({ by: ["status"], where: { archived: false, paymentStatus: "PAID" }, _count: true }),
    prisma.activity.findMany({ orderBy: { createdAt: "desc" }, take: 12, include: { actor: { select: { name: true, role: true } }, order: { select: { id: true, number: true } } } }),
    prisma.proofDecision.groupBy({ by: ["decision"], where: { createdAt: { gte: new Date(now.getTime() - 90 * DAY) } }, _count: true }),
    prisma.order.findMany({ where: { completedAt: { gte: new Date(now.getTime() - 90 * DAY) }, paidAt: { not: null } }, select: { paidAt: true, completedAt: true } }),
    prisma.orderItem.findMany({
      where: { order: { paymentStatus: "PAID", paidAt: { gte: since } } },
      select: { lineTotal: true, product: { select: { division: { select: { name: true, slug: true } } } } },
    }),
  ]);

  const revenue = paid30.reduce((n, o) => n + o.total, 0);
  const byDay = new Map<string, number>();
  for (let i = 29; i >= 0; i--) byDay.set(dayKey(new Date(now.getTime() - i * DAY)), 0);
  for (const o of paid30) {
    const k = dayKey(o.paidAt!);
    if (byDay.has(k)) byDay.set(k, byDay.get(k)! + o.total);
  }
  const byDivision = new Map<string, { name: string; slug: string; total: number }>();
  for (const it of items30) {
    const d = it.product.division;
    const cur = byDivision.get(d.slug) ?? { name: d.name, slug: d.slug, total: 0 };
    cur.total += it.lineTotal;
    byDivision.set(d.slug, cur);
  }
  const approved = decisions.find((d) => d.decision === "APPROVED")?._count ?? 0;
  const changes = decisions.find((d) => d.decision === "CHANGES_REQUESTED")?._count ?? 0;
  const turnaround = completed.length
    ? completed.reduce((n, o) => n + (o.completedAt!.getTime() - o.paidAt!.getTime()), 0) / completed.length / DAY
    : null;

  return {
    revenue,
    revenuePrev: paidPrev._sum.total ?? 0,
    orders: paid30.length,
    ordersPrev: paidPrev._count,
    aov: paid30.length ? Math.round(revenue / paid30.length) : 0,
    byStatus: Object.fromEntries(statusCounts.map((s) => [s.status, s._count])) as Partial<Record<OrderStatus, number>>,
    byDay: [...byDay.entries()].map(([day, total]) => ({ day, total })),
    byDivision: [...byDivision.values()].sort((a, b) => b.total - a.total),
    firstTimeApproval: approved + changes ? approved / (approved + changes) : null,
    turnaroundDays: turnaround,
    recent,
  };
}

export async function getReport(from: Date, to: Date) {
  const where: Prisma.OrderWhereInput = { paymentStatus: "PAID", paidAt: { gte: from, lte: to } };
  const [orders, items] = await Promise.all([
    prisma.order.findMany({ where, select: { total: true, tax: true, discount: true, subtotal: true, paidAt: true, paymentMethod: true, fulfilment: true } }),
    prisma.orderItem.findMany({
      where: { order: where },
      select: { lineTotal: true, quantity: true, productName: true, csvRows: true, product: { select: { slug: true, division: { select: { name: true } } } } },
    }),
  ]);
  const sum = <T,>(arr: T[], f: (x: T) => number) => arr.reduce((n, x) => n + f(x), 0);
  const group = <T,>(arr: T[], key: (x: T) => string, val: (x: T) => number) => {
    const m = new Map<string, { key: string; total: number; count: number }>();
    for (const x of arr) {
      const k = key(x);
      const cur = m.get(k) ?? { key: k, total: 0, count: 0 };
      cur.total += val(x);
      cur.count += 1;
      m.set(k, cur);
    }
    return [...m.values()].sort((a, b) => b.total - a.total);
  };
  const monthKey = (d: Date) => d.toISOString().slice(0, 7);
  return {
    totals: {
      revenue: sum(orders, (o) => o.total),
      tax: sum(orders, (o) => o.tax),
      discount: sum(orders, (o) => o.discount),
      orders: orders.length,
      units: sum(items, (i) => i.quantity),
      csvRows: sum(items, (i) => i.csvRows ?? 0),
    },
    byDivision: group(items, (i) => i.product.division.name, (i) => i.lineTotal),
    byProduct: group(items, (i) => i.productName, (i) => i.lineTotal),
    byMonth: group(orders, (o) => monthKey(o.paidAt!), (o) => o.total).sort((a, b) => a.key.localeCompare(b.key)),
    byMethod: group(orders, (o) => (o.paymentMethod ?? "—").toUpperCase(), (o) => o.total),
    byFulfilment: group(orders, (o) => o.fulfilment, (o) => o.total),
  };
}

const csvCell = (v: string | number | null | undefined) => {
  const s = v == null ? "" : String(v);
  // Neutralise spreadsheet formula injection and quote when needed.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** Accounting export: one row per paid order with GST split (tax-inclusive prices). */
export async function accountingCsv(from: Date, to: Date) {
  const orders = await prisma.order.findMany({
    where: { paymentStatus: "PAID", paidAt: { gte: from, lte: to } },
    orderBy: { paidAt: "asc" },
    include: { invoice: true, user: { select: { name: true, email: true, company: true } }, items: { select: { productName: true, quantity: true } } },
  });
  const rupees = (p: number) => (p / 100).toFixed(2);
  const header = ["invoice_no", "invoice_date", "order_no", "customer", "company", "email", "items", "list_subtotal", "discount", "delivery", "taxable_value", "cgst", "sgst", "total_incl_gst", "payment_method", "payment_ref", "status", "fulfilment"];
  const lines = orders.map((o) => {
    const delivery = o.total - (o.subtotal - o.discount);
    const cgst = Math.floor(o.tax / 2);
    return [
      o.invoice?.number,
      o.invoice?.issuedAt.toISOString().slice(0, 10),
      o.number,
      o.user.name,
      o.user.company,
      o.user.email,
      o.items.map((i) => `${i.productName} x${i.quantity}`).join("; "),
      rupees(o.subtotal),
      rupees(o.discount),
      rupees(delivery),
      rupees(o.total - o.tax),
      rupees(cgst),
      rupees(o.tax - cgst),
      rupees(o.total),
      o.paymentMethod,
      o.paymentRef,
      o.status,
      o.fulfilment,
    ].map(csvCell).join(",");
  });
  return [header.join(","), ...lines].join("\n") + "\n";
}
