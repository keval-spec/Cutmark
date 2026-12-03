"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Minus, Plus, Trash2, Pencil, FileSpreadsheet, AlertTriangle, ArrowRight, ShieldCheck, Loader2 } from "lucide-react";
import type { CartView as Cart } from "@/lib/orders/cart";
import { formatMoney, formatBps } from "@/lib/money";
import { LineThumb } from "@/components/checkout/line-thumb";
import { notifyCartChanged } from "@/components/site/use-cart-count";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function CartView({ cart }: { cart: Cart }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const totals = cart.totals.DELIVERY;

  async function call(id: string, init: RequestInit) {
    setBusy(id);
    setError(null);
    const res = await fetch(`/api/cart/${id}`, { ...init, headers: { "Content-Type": "application/json" } });
    if (!res.ok) setError((await res.json().catch(() => null))?.error?.message ?? "Could not update the cart.");
    notifyCartChanged();
    router.refresh();
    setBusy(null);
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
      <div className="space-y-4">
        {error && <p role="alert" className="rounded-2xl bg-hot-soft p-3 text-sm text-hot">{error}</p>}
        {cart.lines.map((l) => {
          const q = l.params.quantity;
          const minQty = Math.max(q.min, l.csv?.rows ?? 0);
          const optionLabels = l.params.optionGroups.map((g) => g.choices.find((c) => c.id === l.config.options[g.id])?.label).filter(Boolean);
          return (
            <article key={l.id} className={cn("flex flex-col gap-4 rounded-3xl border bg-surface p-4 sm:flex-row", l.issues.length ? "border-warm" : "border-border")}>
              <LineThumb doc={l.design?.data ?? null} label={l.design?.uploadName} id={l.id} className="h-32 w-full sm:w-40" />
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">{l.divisionName}</p>
                    <Link href={`/products/${l.productSlug}`} className="font-display text-lg font-bold hover:text-accent">{l.productName}</Link>
                    <p className="truncate text-sm text-muted">{l.design?.name}</p>
                  </div>
                  <p className="font-mono text-lg font-semibold tnum">{l.quote ? formatMoney(l.quote.lineTotal) : "—"}</p>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                  <span className="rounded-full bg-surface-2 px-2.5 py-1 font-mono tnum">{l.config.widthMm}×{l.config.heightMm} mm</span>
                  {optionLabels.map((o) => <span key={o} className="rounded-full bg-surface-2 px-2.5 py-1">{o}</span>)}
                  {l.design?.source === "UPLOAD" && <span className="rounded-full bg-warm-soft px-2.5 py-1 text-warm">Uploaded artwork</span>}
                  {l.csv && <span className="inline-flex items-center gap-1 rounded-full bg-info-soft px-2.5 py-1 text-info"><FileSpreadsheet className="h-3 w-3" /> {l.csv.rows} CSV rows</span>}
                </div>
                {l.issues.length > 0 && (
                  <p className="mt-2 flex gap-1.5 text-xs text-warm"><AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {l.issues.join(" ")}</p>
                )}
                <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 items-center rounded-full border border-border-strong">
                      <button aria-label="Decrease quantity" disabled={!!busy || l.config.quantity - q.step < minQty} onClick={() => call(l.id, { method: "PATCH", body: JSON.stringify({ quantity: l.config.quantity - q.step }) })} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-surface-2 disabled:opacity-30"><Minus className="h-3.5 w-3.5" /></button>
                      <span className="w-14 text-center font-mono text-sm font-semibold tnum">{busy === l.id ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : l.config.quantity.toLocaleString("en-IN")}</span>
                      <button aria-label="Increase quantity" disabled={!!busy || l.config.quantity + q.step > q.max} onClick={() => call(l.id, { method: "PATCH", body: JSON.stringify({ quantity: l.config.quantity + q.step }) })} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-surface-2 disabled:opacity-30"><Plus className="h-3.5 w-3.5" /></button>
                    </div>
                    {l.quote && (
                      <span className="text-xs text-muted tnum">
                        {formatMoney(l.quote.unitPrice)} each
                        {l.quote.discountPct > 0 && <span className="ml-1 font-semibold text-fresh">−{l.quote.discountPct}%</span>}
                      </span>
                    )}
                  </div>
                  <div className="flex gap-1">
                    {l.design && (
                      <Link href={`/design/${l.productSlug}?d=${l.design.id}`} className={buttonClass("ghost", "sm")}><Pencil className="h-3.5 w-3.5" /> Edit design</Link>
                    )}
                    <button disabled={!!busy} onClick={() => call(l.id, { method: "DELETE" })} className={buttonClass("ghost", "sm", "hover:bg-hot-soft hover:text-hot")}><Trash2 className="h-3.5 w-3.5" /> Remove</button>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <aside className="lg:sticky lg:top-32 lg:self-start">
        <div className="rounded-3xl border border-border bg-surface p-6">
          <h2 className="font-display text-xl font-bold">Order summary</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Items ({cart.lines.length})</dt><dd className="font-mono tnum">{formatMoney(totals.subtotal)}</dd></div>
            {totals.discount > 0 && <div className="flex justify-between text-fresh"><dt>Volume savings</dt><dd className="font-mono tnum">− {formatMoney(totals.discount)}</dd></div>}
            <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd className="font-mono tnum">{totals.delivery ? formatMoney(totals.delivery) : "Free"}</dd></div>
            <div className="flex justify-between border-t border-border pt-3 text-base font-bold"><dt>Total</dt><dd className="font-mono tnum">{formatMoney(totals.total)}</dd></div>
            <div className="flex justify-between text-xs text-muted"><dt>Includes GST ({formatBps(cart.settings.taxRateBps)})</dt><dd className="font-mono tnum">{formatMoney(totals.tax)}</dd></div>
          </dl>
          {totals.delivery > 0 && (
            <p className="mt-3 rounded-xl bg-accent-soft/60 p-2.5 text-xs">
              Add <strong>{formatMoney(cart.settings.freeDeliveryOver - (totals.total - totals.delivery))}</strong> more for free delivery — or choose studio pickup at checkout.
            </p>
          )}
          <Link href={cart.hasIssues ? "#" : "/checkout"} aria-disabled={cart.hasIssues} className={buttonClass("primary", "lg", cn("mt-5 w-full", cart.hasIssues && "pointer-events-none opacity-50"))}>
            Checkout <ArrowRight className="h-4 w-4" />
          </Link>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted"><ShieldCheck className="h-3.5 w-3.5 text-fresh" /> Proof approval before anything prints</p>
        </div>
      </aside>
    </div>
  );
}
