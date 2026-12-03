import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getSessionUser, isAdmin } from "@/lib/authz";
import { getOrderDetail } from "@/lib/orders/queries";
import { optionLabels } from "@/lib/orders/views";
import { formatMoney, formatBps } from "@/lib/money";
import { LogoMark } from "@/components/site/logo";
import { PrintButton } from "@/components/orders/print-button";

export const metadata: Metadata = { title: "Tax invoice", robots: { index: false } };

const date = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" });

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  const { id } = await params;
  if (!user) redirect(`/login?next=/invoice/${id}`);
  const order = await getOrderDetail(id, user);
  if (!order?.invoice) notFound();
  const delivery = order.total - (order.subtotal - order.discount);
  const back = isAdmin(user) ? `/admin/orders/${order.id}` : `/account/orders/${order.id}`;

  return (
    <div className="min-h-dvh bg-surface-2 py-8 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-3xl items-center justify-between px-4 print:hidden">
        <Link href={back} className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Back to order</Link>
        <PrintButton />
      </div>
      <article className="mx-auto max-w-3xl bg-surface p-8 shadow-sm sm:p-12 print:max-w-none print:p-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-6 border-b border-border pb-6">
          <div>
            <LogoMark />
            <p className="mt-3 text-xs leading-relaxed text-muted">
              Cutmark Print Studio (demo)<br />Baner Road, Pune 411045, Maharashtra<br />GSTIN 27AAAAA0000A1Z5 (sample)
            </p>
          </div>
          <div className="text-right">
            <h1 className="font-display text-2xl font-bold uppercase tracking-wide">Tax invoice</h1>
            <dl className="mt-2 grid grid-cols-[auto_auto] justify-end gap-x-4 text-sm">
              <dt className="text-muted">Invoice</dt><dd className="font-mono font-semibold">{order.invoice.number}</dd>
              <dt className="text-muted">Date</dt><dd>{date.format(order.invoice.issuedAt)}</dd>
              <dt className="text-muted">Order</dt><dd className="font-mono">{order.number}</dd>
            </dl>
          </div>
        </header>

        <section className="grid gap-6 py-6 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-muted">Billed to</p>
            <p className="mt-1 font-semibold">{order.contact.name}</p>
            {order.contact.company && <p>{order.contact.company}</p>}
            <p>{order.contact.email}</p>
            <p>{order.contact.phone}</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-muted">{order.fulfilment === "PICKUP" ? "Fulfilment" : "Ship to"}</p>
            {order.address ? (
              <p className="mt-1">{order.address.line1}<br />{order.address.city}, {order.address.state} {order.address.pin}</p>
            ) : (
              <p className="mt-1">Studio pickup — Baner, Pune</p>
            )}
            <p className="mt-2 text-xs text-muted">Paid via {order.paymentMethod?.toUpperCase()} · {order.paymentRef} (simulated)</p>
          </div>
        </section>

        <table className="w-full text-sm">
          <thead className="border-y border-border text-left text-xs uppercase tracking-wider text-muted">
            <tr><th className="py-2">Item</th><th className="py-2 pl-3 text-right">Qty</th><th className="py-2 pl-3 text-right">Rate</th><th className="py-2 pl-3 text-right">Amount</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {order.items.map((it) => (
              <tr key={it.id} className="align-top">
                <td className="py-3 pr-4">
                  <p className="font-semibold">{it.productName}</p>
                  <p className="text-xs text-muted">{it.config.widthMm}×{it.config.heightMm} mm · {optionLabels(it).map((o) => o.label).join(" · ")}{it.price.setupFee ? ` · setup ${formatMoney(it.price.setupFee)}` : ""}{it.price.discountPct ? ` · ${it.price.discountPct}% volume discount` : ""}</p>
                </td>
                <td className="whitespace-nowrap py-3 pl-3 text-right tnum">{it.quantity.toLocaleString("en-IN")}</td>
                <td className="whitespace-nowrap py-3 pl-3 text-right font-mono tnum">{formatMoney(it.unitPrice)}</td>
                <td className="whitespace-nowrap py-3 pl-3 text-right font-mono tnum">{formatMoney(it.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="ml-auto mt-6 w-full max-w-xs space-y-1.5 text-sm">
          <div className="flex justify-between"><dt className="text-muted">Subtotal (list)</dt><dd className="font-mono tnum">{formatMoney(order.subtotal)}</dd></div>
          {order.discount > 0 && <div className="flex justify-between"><dt className="text-muted">Volume discount</dt><dd className="font-mono tnum">− {formatMoney(order.discount)}</dd></div>}
          <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd className="font-mono tnum">{delivery ? formatMoney(delivery) : "—"}</dd></div>
          <div className="flex justify-between border-t border-border pt-2 text-base font-bold"><dt>Total (incl. GST)</dt><dd className="font-mono tnum">{formatMoney(order.total)}</dd></div>
          <div className="flex justify-between text-xs text-muted"><dt>Taxable value</dt><dd className="font-mono tnum">{formatMoney(order.total - order.tax)}</dd></div>
          <div className="flex justify-between text-xs text-muted"><dt>CGST {formatBps(order.taxRateBps / 2)}</dt><dd className="font-mono tnum">{formatMoney(Math.floor(order.tax / 2))}</dd></div>
          <div className="flex justify-between text-xs text-muted"><dt>SGST {formatBps(order.taxRateBps / 2)}</dt><dd className="font-mono tnum">{formatMoney(order.tax - Math.floor(order.tax / 2))}</dd></div>
        </dl>

        <footer className="mt-10 border-t border-border pt-4 text-xs text-muted">
          Prices are inclusive of GST. This invoice was generated by a demo application — no real payment was taken and it is not a valid tax document.
        </footer>
      </article>
    </div>
  );
}
