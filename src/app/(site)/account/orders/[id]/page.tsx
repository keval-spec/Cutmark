import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Receipt, Truck, Store, FileSpreadsheet, AlertTriangle } from "lucide-react";
import { requireUser } from "@/lib/authz";
import { getOrderDetail } from "@/lib/orders/queries";
import { toProofViews, csvView, optionLabels } from "@/lib/orders/views";
import { formatMoney, formatBps } from "@/lib/money";
import { OrderStatusBadge, PipelineStepper } from "@/components/orders/status";
import { ProofViewer } from "@/components/orders/proof-viewer";
import { ActivityTimeline } from "@/components/orders/activity-timeline";
import { ReorderButton } from "@/components/orders/order-actions";
import { buttonClass } from "@/components/ui/button";

export const metadata: Metadata = { title: "Order" };

const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric" });

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const order = await getOrderDetail((await params).id, user);
  if (!order || order.userId !== user.id) notFound();

  return (
    <div className="space-y-6">
      <Link href="/account/orders" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> All orders</Link>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-mono text-3xl font-bold">{order.number}</h1>
            <OrderStatusBadge status={order.status} payment={order.paymentStatus} />
          </div>
          <p className="mt-1 text-sm text-muted">
            Placed {date.format(order.createdAt)} · {formatMoney(order.total)}
            {order.reorderOf && <> · reorder of <Link href={`/account/orders/${order.reorderOf.id}`} className="font-mono underline">{order.reorderOf.number}</Link></>}
          </p>
        </div>
        <div className="flex gap-2">
          {order.invoice && <Link href={`/invoice/${order.id}`} className={buttonClass("outline", "md")}><Receipt className="h-4 w-4" /> Invoice</Link>}
          {order.paymentStatus === "PAID" && <ReorderButton orderId={order.id} />}
        </div>
      </header>

      {order.paymentStatus !== "PAID" && (
        <p className="flex gap-2 rounded-2xl bg-hot-soft p-4 text-sm text-hot">
          <AlertTriangle className="h-4 w-4 shrink-0" /> The demo payment for this order was declined. Add the items to your cart again to retry, or reorder.
        </p>
      )}

      {order.paymentStatus === "PAID" && (
        <div className="rounded-3xl border border-border bg-surface p-5 sm:p-6">
          <PipelineStepper status={order.status} />
        </div>
      )}

      {order.items.map((item) => {
        const proofs = toProofViews(item);
        const opts = optionLabels(item);
        return (
          <section key={item.id} className="rounded-3xl border border-border bg-surface p-5 sm:p-6">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">{item.product.division.name}</p>
                <h2 className="font-display text-xl font-bold">{item.productName}</h2>
                <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                  <span className="rounded-full bg-surface-2 px-2.5 py-1 font-mono tnum">{item.config.widthMm}×{item.config.heightMm} mm</span>
                  <span className="rounded-full bg-surface-2 px-2.5 py-1 tnum">{item.quantity.toLocaleString("en-IN")} pcs</span>
                  {opts.map((o) => <span key={o.group} className="rounded-full bg-surface-2 px-2.5 py-1">{o.label}</span>)}
                  {item.csvRows && <span className="inline-flex items-center gap-1 rounded-full bg-info-soft px-2.5 py-1 text-info"><FileSpreadsheet className="h-3 w-3" /> {item.csvRows} CSV rows</span>}
                  {item.design?.source === "UPLOAD" && <span className="rounded-full bg-warm-soft px-2.5 py-1 text-warm">Uploaded: {item.design.uploadName}</span>}
                </div>
              </div>
              <p className="text-right">
                <span className="block font-mono text-lg font-semibold tnum">{formatMoney(item.lineTotal)}</span>
                <span className="text-xs text-muted tnum">{formatMoney(item.unitPrice)} each</span>
              </p>
            </div>
            {order.paymentStatus === "PAID" && (
              <ProofViewer
                proofs={proofs}
                bleedMm={item.printSpec.bleedMm}
                safeMm={item.printSpec.safeMm}
                canDecide
                csv={csvView(item)}
                idPrefix={`o-${item.id}`}
              />
            )}
          </section>
        );
      })}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-3xl border border-border bg-surface p-6">
          <h2 className="font-display text-lg font-bold">Summary</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd className="font-mono tnum">{formatMoney(order.subtotal)}</dd></div>
            {order.discount > 0 && <div className="flex justify-between text-fresh"><dt>Volume savings</dt><dd className="font-mono tnum">− {formatMoney(order.discount)}</dd></div>}
            <div className="flex justify-between"><dt className="text-muted">{order.fulfilment === "PICKUP" ? "Pickup" : "Delivery"}</dt><dd className="font-mono tnum">{order.total - order.subtotal + order.discount ? formatMoney(order.total - order.subtotal + order.discount) : "Free"}</dd></div>
            <div className="flex justify-between border-t border-border pt-3 font-bold"><dt>Total</dt><dd className="font-mono tnum">{formatMoney(order.total)}</dd></div>
            <div className="flex justify-between text-xs text-muted"><dt>Includes GST ({formatBps(order.taxRateBps)})</dt><dd className="font-mono tnum">{formatMoney(order.tax)}</dd></div>
          </dl>
          <div className="mt-5 border-t border-border pt-4 text-sm">
            <p className="flex items-center gap-2 font-semibold">
              {order.fulfilment === "PICKUP" ? <><Store className="h-4 w-4 text-accent" /> Studio pickup · Baner, Pune</> : <><Truck className="h-4 w-4 text-accent" /> Courier delivery</>}
            </p>
            {order.address && <p className="mt-1 text-muted">{order.address.line1}, {order.address.city}, {order.address.state} {order.address.pin}</p>}
            <p className="mt-2 text-muted">{order.contact.name} · {order.contact.phone}</p>
            {order.paymentRef && <p className="mt-2 font-mono text-xs text-muted">{order.paymentMethod?.toUpperCase()} · {order.paymentRef} (demo)</p>}
            {order.customerNote && <p className="mt-3 rounded-xl bg-surface-2 p-3">“{order.customerNote}”</p>}
          </div>
        </section>
        <section className="rounded-3xl border border-border bg-surface p-6">
          <h2 className="mb-4 font-display text-lg font-bold">Activity</h2>
          <ActivityTimeline items={order.activities.filter((a) => a.type !== "NOTE")} />
        </section>
      </div>
    </div>
  );
}
