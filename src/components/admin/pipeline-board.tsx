"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { OrderStatus } from "@prisma/client";
import { ChevronLeft, ChevronRight, FileSpreadsheet, Loader2, Store, FileDown, AlertTriangle } from "lucide-react";
import type { PipelineCard } from "@/lib/admin/queries";
import { formatMoneyWhole } from "@/lib/money";
import { LineThumb } from "@/components/checkout/line-thumb";
import { ORDER_LABEL } from "@/components/orders/status";
import { cn } from "@/lib/utils";

const COLUMNS: OrderStatus[] = ["ORDER", "ARTWORK", "PROOF", "PRODUCTION", "COMPLETED"];
const HINT: Record<string, string> = {
  ORDER: "Paid — check artwork",
  ARTWORK: "Preparing proof",
  PROOF: "With customer",
  PRODUCTION: "Approved · printing",
  COMPLETED: "Last 14 days",
};

function age(d: Date | string | null) {
  if (!d) return "";
  const h = (Date.now() - new Date(d).getTime()) / 3_600_000;
  return h < 24 ? `${Math.max(1, Math.round(h))}h` : `${Math.round(h / 24)}d`;
}

export function PipelineBoard({ cards: initial }: { cards: PipelineCard[] }) {
  const router = useRouter();
  const [cards, setCards] = useState(initial);
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<OrderStatus | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function move(card: PipelineCard, to: OrderStatus) {
    if (card.status === to) return;
    const back = COLUMNS.indexOf(to) < COLUMNS.indexOf(card.status);
    let note: string | undefined;
    if (back) {
      note = prompt(`Reason for moving ${card.number} back to ${ORDER_LABEL[to]}?`) ?? undefined;
      if (!note?.trim()) return;
    }
    setBusy(card.id);
    setError(null);
    const prev = cards;
    setCards((cs) => cs.map((c) => (c.id === card.id ? { ...c, status: to } : c)));
    const res = await fetch(`/api/admin/orders/${card.id}/status`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: to, note }) });
    if (!res.ok) {
      setCards(prev);
      setError(`${card.number}: ${(await res.json().catch(() => null))?.error?.message ?? "Move failed."}`);
    } else router.refresh();
    setBusy(null);
  }

  return (
    <div>
      {error && <p role="alert" className="mb-4 flex items-center gap-2 rounded-xl bg-hot-soft p-3 text-sm text-hot"><AlertTriangle className="h-4 w-4" /> {error}</p>}
      <div className="grid auto-cols-[minmax(250px,1fr)] grid-flow-col gap-3 overflow-x-auto pb-4">
        {COLUMNS.map((col) => {
          const list = cards.filter((c) => c.status === col);
          return (
            <section
              key={col}
              onDragOver={(e) => { e.preventDefault(); setOver(col); }}
              onDragLeave={() => setOver((o) => (o === col ? null : o))}
              onDrop={(e) => { e.preventDefault(); setOver(null); const c = cards.find((x) => x.id === dragId); if (c) move(c, col); }}
              className={cn("flex min-h-[60vh] flex-col rounded-2xl border-2 bg-surface-2/60 p-2 transition-colors", over === col ? "border-accent bg-accent-soft/40" : "border-transparent")}
            >
              <header className="flex items-baseline justify-between px-2 py-2">
                <h2 className="font-display font-bold">{ORDER_LABEL[col]} <span className="ml-1 font-mono text-sm text-muted">{list.length}</span></h2>
                <span className="text-[11px] text-muted">{HINT[col]}</span>
              </header>
              <div className="space-y-2">
                {list.map((c) => {
                  const i = COLUMNS.indexOf(c.status);
                  const waiting = c.proof.some((p) => p?.status === "CHANGES_REQUESTED");
                  const needsFiles = c.status === "PRODUCTION" && c.files === 0;
                  return (
                    <article
                      key={c.id}
                      draggable
                      onDragStart={() => setDragId(c.id)}
                      onDragEnd={() => setDragId(null)}
                      className={cn("group cursor-grab rounded-xl border bg-surface p-3 shadow-sm transition-shadow hover:shadow-md active:cursor-grabbing", dragId === c.id && "opacity-50", waiting ? "border-warm" : needsFiles ? "border-accent" : "border-border")}
                    >
                      <div className="flex gap-3">
                        <LineThumb doc={c.thumb} id={`pb-${c.id}`} className="h-14 w-14 rounded-lg p-1" />
                        <div className="min-w-0 flex-1">
                          <Link href={`/admin/orders/${c.id}`} className="font-mono text-sm font-bold hover:text-accent">{c.number}</Link>
                          <p className="truncate text-xs">{c.customer}</p>
                          <p className="truncate text-xs text-muted">{c.items.map((x) => `${x.name} ×${x.qty}`).join(", ")}</p>
                        </div>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                        <span className="rounded bg-surface-2 px-1.5 py-0.5 font-mono">{formatMoneyWhole(c.total)}</span>
                        <span className="rounded bg-surface-2 px-1.5 py-0.5">{age(c.paidAt)}</span>
                        {c.items.some((x) => x.csvRows) && <span className="inline-flex items-center gap-0.5 rounded bg-info-soft px-1.5 py-0.5 text-info"><FileSpreadsheet className="h-3 w-3" /> CSV</span>}
                        {c.fulfilment === "PICKUP" && <span className="inline-flex items-center gap-0.5 rounded bg-surface-2 px-1.5 py-0.5"><Store className="h-3 w-3" /> Pickup</span>}
                        {c.proof.map((p, k) => p && <span key={k} className={cn("rounded px-1.5 py-0.5", p.status === "APPROVED" ? "bg-fresh-soft text-fresh" : p.status === "CHANGES_REQUESTED" ? "bg-warm-soft text-warm" : p.status === "PENDING" ? "bg-accent-soft text-accent" : "bg-surface-2")}>v{p.version} {p.status === "APPROVED" ? "✓" : p.status === "CHANGES_REQUESTED" ? "changes" : p.status === "PENDING" ? "sent" : ""}</span>)}
                        {needsFiles && <span className="inline-flex items-center gap-0.5 rounded bg-accent px-1.5 py-0.5 text-white"><FileDown className="h-3 w-3" /> files</span>}
                      </div>
                      <div className="mt-2 flex justify-between opacity-60 transition-opacity group-hover:opacity-100">
                        <button type="button" aria-label={`Move ${c.number} back`} disabled={i === 0 || !!busy} onClick={() => move(c, COLUMNS[i - 1])} className="rounded p-1 hover:bg-surface-2 disabled:invisible"><ChevronLeft className="h-4 w-4" /></button>
                        {busy === c.id && <Loader2 className="h-4 w-4 animate-spin text-accent" />}
                        <button type="button" aria-label={`Move ${c.number} forward`} disabled={i === COLUMNS.length - 1 || !!busy} onClick={() => move(c, COLUMNS[i + 1])} className="rounded p-1 hover:bg-surface-2 disabled:invisible"><ChevronRight className="h-4 w-4" /></button>
                      </div>
                    </article>
                  );
                })}
                {list.length === 0 && <p className="px-2 py-6 text-center text-xs text-muted">Nothing here</p>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
