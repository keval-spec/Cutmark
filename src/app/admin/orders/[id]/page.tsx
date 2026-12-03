import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Receipt, FileSpreadsheet, FileText, Mail, Phone, Truck, Store } from "lucide-react";
import { requireAdmin } from "@/lib/authz";
import { getOrderDetail } from "@/lib/orders/queries";
import { proofState } from "@/lib/orders/pipeline";
import { toProofViews, csvView, optionLabels } from "@/lib/orders/views";
import { formatMoney, formatBps } from "@/lib/money";
import { OrderStatusBadge, PipelineStepper } from "@/components/orders/status";
import { ProofViewer } from "@/components/orders/proof-viewer";
import { ActivityTimeline } from "@/components/orders/activity-timeline";
import { StageControl, IssueProofPanel, PrintFilesPanel, NotesArchive } from "@/components/admin/order-controls";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";

export const dynamic = "force-dynamic";


const dt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return { title: `Job ${(await params).id.slice(-6)}` };
}

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const order = await getOrderDetail((await params).id, admin);
  if (!order) notFound();
  const gate = await proofState(order.id);
  const paid = order.paymentStatus === "PAID";
  const canIssue = paid && ["ORDER", "ARTWORK", "PROOF"].includes(order.status);
  const files = order.items.flatMap((it) =>
    it.printFiles.map((f) => ({ id: f.id, fileName: f.fileName, kind: f.kind, sizeBytes: f.sizeBytes, url: `/api/files/print-files/${f.path}`, item: it.productName })),
  );

  return (
    <div className="space-y-6">
      <Link href="/admin/orders" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Jobs</Link>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-3xl font-bold">{order.number}</h1>
            <OrderStatusBadge status={order.status} payment={order.paymentStatus} />
            {order.archived && <Badge tone="dark">Archived</Badge>}
            {order.reorderOf && <Link href={`/admin/orders/${order.reorderOf.id}`}><Badge tone="info">Reorder of {order.reorderOf.number}</Badge></Link>}
          </div>
          <p className="mt-1 text-sm text-muted">Placed {dt.format(order.createdAt)} · {formatMoney(order.total)} incl. GST</p>
        </div>
        {order.invoice && <Link href={`/invoice/${order.id}`} className={buttonClass("outline", "sm")}><Receipt className="h-3.5 w-3.5" /> {order.invoice.number}</Link>}
      </header>

      {paid && <div className="rounded-2xl border border-border bg-surface p-5"><PipelineStepper status={order.status} /></div>}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          {order.items.map((item, idx) => {
            const proofs = toProofViews(item);
            const latest = item.proofs[0];
            const lastRequest = latest?.status === "CHANGES_REQUESTED" ? latest.decisions.at(-1)?.comment ?? null : null;
            const baseDoc = latest?.doc ?? item.designDoc;
            const showIssue = canIssue && latest?.status !== "APPROVED" && latest?.status !== "PENDING";
            return (
              <section key={item.id} className="space-y-5 rounded-2xl border border-border bg-surface p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 [overflow-wrap:anywhere]">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">Line {idx + 1} · {item.product.division.name}</p>
                    <h2 className="font-display text-xl font-bold">{item.productName}</h2>
                    <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                      <span className="rounded-full bg-surface-2 px-2.5 py-1 font-mono tnum">{item.config.widthMm}×{item.config.heightMm} mm</span>
                      <span className="rounded-full bg-surface-2 px-2.5 py-1 tnum">{item.quantity.toLocaleString("en-IN")} pcs</span>
                      {optionLabels(item).map((o) => <span key={o.group} className="rounded-full bg-surface-2 px-2.5 py-1">{o.group}: {o.label}</span>)}
                      <span className="rounded-full bg-surface-2 px-2.5 py-1">Bleed {item.printSpec.bleedMm} mm · {item.printSpec.dpi} dpi</span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-3 text-xs">
                      {item.csvPath && <a href={`/api/files/uploads/${item.csvPath}`} className="inline-flex items-center gap-1 font-semibold text-info hover:underline"><FileSpreadsheet className="h-3.5 w-3.5" /> CSV · {item.csvRows} rows</a>}
                      {item.design?.uploadPath && <a href={`/api/files/uploads/${item.design.uploadPath}`} className="inline-flex items-center gap-1 font-semibold text-warm hover:underline"><FileText className="h-3.5 w-3.5" /> Customer artwork · {item.design.uploadName}</a>}
                    </div>
                  </div>
                  <p className="text-right"><span className="block font-mono text-lg font-semibold tnum">{formatMoney(item.lineTotal)}</span><span className="text-xs text-muted tnum">{formatMoney(item.unitPrice)} each{item.price.discountPct ? ` · −${item.price.discountPct}%` : ""}</span></p>
                </div>
                {paid && <ProofViewer proofs={proofs} bleedMm={item.printSpec.bleedMm} safeMm={item.printSpec.safeMm} canDecide={false} admin csv={csvView(item)} idPrefix={`a-${item.id}`} />}
                {showIssue && (
                  <IssueProofPanel orderId={order.id} itemId={item.id} baseDoc={baseDoc && baseDoc.elements.length ? baseDoc : null} nextVersion={(latest?.version ?? 0) + 1} bleedMm={item.printSpec.bleedMm} safeMm={item.printSpec.safeMm} lastRequest={lastRequest} csvMapping={item.csvPath ? ((item.csvMapping as Record<string, string>) ?? {}) : null} originalKeys={Object.fromEntries((item.designDoc?.elements ?? []).flatMap((e) => (e.type === "text" && e.placeholderKey ? [[e.id, e.placeholderKey]] : [])))} />
                )}
              </section>
            );
          })}
        </div>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="mb-3 font-display font-bold">Stage</h2>
            <StageControl orderId={order.id} status={order.status} paid={paid} unlocked={gate.allApproved} allHaveProofs={gate.allHaveProofs} />
          </section>
          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="mb-3 font-display font-bold">Print files</h2>
            <PrintFilesPanel orderId={order.id} unlocked={gate.allApproved && paid} files={files} />
          </section>
          <section className="space-y-2 rounded-2xl border border-border bg-surface p-5 text-sm">
            <h2 className="mb-1 font-display font-bold">Customer</h2>
            <p className="font-semibold">{order.contact.name}{order.contact.company && <span className="font-normal text-muted"> · {order.contact.company}</span>}</p>
            <a href={`mailto:${order.contact.email}`} className="flex items-center gap-2 text-muted hover:text-ink"><Mail className="h-3.5 w-3.5" /> {order.contact.email}</a>
            <p className="flex items-center gap-2 text-muted"><Phone className="h-3.5 w-3.5" /> {order.contact.phone}</p>
            <p className="flex items-start gap-2 text-muted">
              {order.fulfilment === "PICKUP" ? <><Store className="mt-0.5 h-3.5 w-3.5" /> Studio pickup</> : <><Truck className="mt-0.5 h-3.5 w-3.5" /> {order.address ? `${order.address.line1}, ${order.address.city} ${order.address.pin}` : "Delivery"}</>}
            </p>
            {order.customerNote && <p className="rounded-xl bg-surface-2 p-3">“{order.customerNote}”</p>}
            <dl className="mt-3 space-y-1 border-t border-border pt-3 text-xs">
              <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd className="font-mono tnum">{formatMoney(order.subtotal)}</dd></div>
              {order.discount > 0 && <div className="flex justify-between"><dt className="text-muted">Discount</dt><dd className="font-mono tnum">− {formatMoney(order.discount)}</dd></div>}
              <div className="flex justify-between font-semibold"><dt>Total</dt><dd className="font-mono tnum">{formatMoney(order.total)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">GST {formatBps(order.taxRateBps)}</dt><dd className="font-mono tnum">{formatMoney(order.tax)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Payment</dt><dd className="font-mono">{order.paymentMethod?.toUpperCase() ?? "—"} {order.paymentRef ?? ""}</dd></div>
            </dl>
          </section>
          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="mb-3 font-display font-bold">Notes</h2>
            <NotesArchive orderId={order.id} archived={order.archived} canArchive={order.status === "COMPLETED" || !paid} />
          </section>
          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="mb-4 font-display font-bold">Activity</h2>
            <ActivityTimeline items={order.activities} />
          </section>
        </aside>
      </div>
    </div>
  );
}
