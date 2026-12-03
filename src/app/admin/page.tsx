import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, FileWarning, FileDown, Timer, BadgeCheck } from "lucide-react";
import type { OrderStatus } from "@prisma/client";
import { getDashboard } from "@/lib/admin/queries";
import { prisma } from "@/lib/prisma";
import { formatMoneyWhole } from "@/lib/money";
import { DailyBars, HBars } from "@/components/admin/charts";
import { ActivityTimeline } from "@/components/orders/activity-timeline";
import { ORDER_LABEL } from "@/components/orders/status";

export const metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

function Delta({ now, prev }: { now: number; prev: number }) {
  if (!prev) return <span className="text-xs text-muted">vs previous 30 days: —</span>;
  const pct = Math.round(((now - prev) / prev) * 100);
  const up = pct >= 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-semibold ${up ? "text-fresh" : "text-hot"}`}>
      {up ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />} {Math.abs(pct)}% <span className="font-normal text-muted">vs previous 30 days</span>
    </span>
  );
}

const STAGES: OrderStatus[] = ["ORDER", "ARTWORK", "PROOF", "PRODUCTION", "COMPLETED"];

export default async function AdminDashboard() {
  const [d, needsFiles] = await Promise.all([
    getDashboard(),
    prisma.order.count({ where: { archived: false, status: "PRODUCTION", items: { some: { printFiles: { none: {} } } } } }),
  ]);
  const needsProof = (d.byStatus.ORDER ?? 0) + (d.byStatus.ARTWORK ?? 0);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm text-muted">Last 30 days</p>
        <h1 className="text-3xl font-bold">Studio dashboard</h1>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-border bg-surface p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Revenue (incl. GST)</p>
          <p className="mt-2 font-display text-3xl font-bold tnum">{formatMoneyWhole(d.revenue)}</p>
          <Delta now={d.revenue} prev={d.revenuePrev} />
        </div>
        <div className="rounded-2xl border border-border bg-surface p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Paid orders</p>
          <p className="mt-2 font-display text-3xl font-bold tnum">{d.orders}</p>
          <Delta now={d.orders} prev={d.ordersPrev} />
        </div>
        <div className="rounded-2xl border border-border bg-surface p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Average order</p>
          <p className="mt-2 font-display text-3xl font-bold tnum">{formatMoneyWhole(d.aov)}</p>
          <span className="text-xs text-muted">per paid order</span>
        </div>
        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-border bg-surface p-5">
          <div>
            <p className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-muted"><BadgeCheck className="h-3.5 w-3.5" /> 1st-time OK</p>
            <p className="mt-2 font-display text-2xl font-bold tnum">{d.firstTimeApproval == null ? "—" : `${Math.round(d.firstTimeApproval * 100)}%`}</p>
          </div>
          <div>
            <p className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-muted"><Timer className="h-3.5 w-3.5" /> Turnaround</p>
            <p className="mt-2 font-display text-2xl font-bold tnum">{d.turnaroundDays == null ? "—" : `${d.turnaroundDays.toFixed(1)}d`}</p>
          </div>
          <p className="col-span-2 text-xs text-muted">proof decisions (90d) · paid → completed</p>
        </div>
      </div>

      {(needsProof > 0 || needsFiles > 0) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {needsProof > 0 && (
            <Link href="/admin/orders?needs=proof" className="flex items-center gap-3 rounded-2xl border-2 border-warm/40 bg-warm-soft p-4 hover:border-warm">
              <FileWarning className="h-6 w-6 text-warm" />
              <span><span className="block font-bold">{needsProof} job{needsProof > 1 ? "s" : ""} waiting for a proof</span><span className="text-sm text-muted">Uploaded artwork to check, or new orders</span></span>
            </Link>
          )}
          {needsFiles > 0 && (
            <Link href="/admin/orders?needs=files" className="flex items-center gap-3 rounded-2xl border-2 border-accent/40 bg-accent-soft p-4 hover:border-accent">
              <FileDown className="h-6 w-6 text-accent" />
              <span><span className="block font-bold">{needsFiles} approved job{needsFiles > 1 ? "s" : ""} need print files</span><span className="text-sm text-muted">Approval gate cleared — generate PDFs</span></span>
            </Link>
          )}
        </div>
      )}

      <section className="rounded-2xl border border-border bg-surface p-5">
        <h2 className="font-display text-lg font-bold">Daily revenue</h2>
        <p className="mb-6 text-xs text-muted">Paid orders, tax-inclusive · hover a bar for the day&apos;s total</p>
        <DailyBars data={d.byDay} label="Daily revenue, last 30 days" />
      </section>

      <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <section className="rounded-2xl border border-border bg-surface p-5">
          <h2 className="mb-1 font-display text-lg font-bold">Pipeline now</h2>
          <p className="mb-4 text-xs text-muted">Active paid jobs by stage</p>
          <div className="grid grid-cols-5 gap-2">
            {STAGES.map((s) => (
              <Link key={s} href={`/admin/orders?status=${s}`} className="rounded-xl bg-surface-2 p-3 text-center hover:bg-accent-soft">
                <p className="font-display text-2xl font-bold tnum">{d.byStatus[s] ?? 0}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">{ORDER_LABEL[s]}</p>
              </Link>
            ))}
          </div>
          <h2 className="mb-4 mt-8 font-display text-lg font-bold">Revenue by division</h2>
          <HBars data={d.byDivision.map((x) => ({ label: x.name, total: x.total }))} empty="No paid orders in the last 30 days." />
        </section>
        <section className="rounded-2xl border border-border bg-surface p-5">
          <h2 className="mb-4 font-display text-lg font-bold">Latest activity</h2>
          <ActivityTimeline items={d.recent} />
          <div className="mt-4 flex flex-wrap gap-2 text-xs">
            {d.recent.filter((a) => a.order).slice(0, 6).map((a) => (
              <Link key={a.id} href={`/admin/orders/${a.order!.id}`} className="rounded-full bg-surface-2 px-2.5 py-1 font-mono hover:bg-accent-soft">{a.order!.number}</Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
