import Link from "next/link";
import { Download } from "lucide-react";
import { getReport } from "@/lib/admin/queries";
import { formatMoneyWhole } from "@/lib/money";
import { HBars } from "@/components/admin/charts";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata = { title: "Reports" };
export const dynamic = "force-dynamic";

const DAY = 86_400_000;
const RANGES = [
  { id: "30", label: "30 days" },
  { id: "90", label: "90 days" },
  { id: "365", label: "12 months" },
];
const iso = (d: Date) => d.toISOString().slice(0, 10);
const monthFmt = new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric" });

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ range?: string; from?: string; to?: string }> }) {
  const sp = await searchParams;
  const valid = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00`) : null);
  const range = RANGES.some((r) => r.id === sp.range) ? sp.range! : "90";
  const toD = valid(sp.to) ?? new Date();
  const fromD = valid(sp.from) ?? new Date(toD.getTime() - Number(range) * DAY);
  const r = await getReport(fromD, new Date(toD.getTime() + DAY - 1));
  const custom = !!(sp.from || sp.to);

  const tiles = [
    { label: "Revenue (incl. GST)", value: formatMoneyWhole(r.totals.revenue) },
    { label: "GST collected", value: formatMoneyWhole(r.totals.tax) },
    { label: "Volume discounts given", value: formatMoneyWhole(r.totals.discount) },
    { label: "Paid orders", value: r.totals.orders.toLocaleString("en-IN") },
    { label: "Units printed", value: r.totals.units.toLocaleString("en-IN") },
    { label: "CSV rows merged", value: r.totals.csvRows.toLocaleString("en-IN") },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Reports</h1>
          <p className="text-sm text-muted">Paid orders · {iso(fromD)} → {iso(toD)}</p>
        </div>
        <Link href={`/api/admin/reports/export?from=${iso(fromD)}&to=${iso(toD)}`} className={buttonClass("primary", "sm")}><Download className="h-3.5 w-3.5" /> Accounting export (CSV)</Link>
      </header>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-surface p-3">
        {RANGES.map((x) => (
          <Link key={x.id} href={`/admin/reports?range=${x.id}`} className={cn("rounded-full border px-3 py-1 text-xs font-semibold", !custom && range === x.id ? "border-ink bg-ink text-white" : "border-border hover:border-ink")}>{x.label}</Link>
        ))}
        <form className="flex flex-wrap items-center gap-2 sm:ml-auto">
          <input type="date" name="from" defaultValue={iso(fromD)} aria-label="From" className="h-8 rounded-lg border border-border bg-bg px-2 text-xs" />
          <span className="text-xs text-muted">to</span>
          <input type="date" name="to" defaultValue={iso(toD)} aria-label="To" className="h-8 rounded-lg border border-border bg-bg px-2 text-xs" />
          <button className={buttonClass("dark", "sm", "h-8")}>Apply</button>
        </form>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-2xl border border-border bg-surface p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{t.label}</p>
            <p className="mt-1.5 font-display text-xl font-bold tnum">{t.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-surface p-5">
          <h2 className="mb-4 font-display text-lg font-bold">Revenue by division</h2>
          <HBars data={r.byDivision.map((x) => ({ label: x.key, total: x.total, sub: `${x.count} lines` }))} />
        </section>
        <section className="rounded-2xl border border-border bg-surface p-5">
          <h2 className="mb-4 font-display text-lg font-bold">Top products</h2>
          <HBars data={r.byProduct.slice(0, 8).map((x) => ({ label: x.key, total: x.total, sub: `${x.count} lines` }))} />
        </section>
        <section className="rounded-2xl border border-border bg-surface p-5">
          <h2 className="mb-4 font-display text-lg font-bold">By month</h2>
          <table className="w-full text-sm">
            <thead className="text-left text-[11px] uppercase tracking-wider text-muted"><tr><th className="pb-2">Month</th><th className="pb-2 text-right">Orders</th><th className="pb-2 text-right">Revenue</th></tr></thead>
            <tbody className="divide-y divide-border">
              {r.byMonth.map((m) => <tr key={m.key}><td className="py-2">{monthFmt.format(new Date(`${m.key}-01T00:00:00`))}</td><td className="py-2 text-right tnum">{m.count}</td><td className="py-2 text-right font-mono tnum">{formatMoneyWhole(m.total)}</td></tr>)}
              {r.byMonth.length === 0 && <tr><td colSpan={3} className="py-6 text-center text-muted">No paid orders in range.</td></tr>}
            </tbody>
          </table>
        </section>
        <section className="rounded-2xl border border-border bg-surface p-5">
          <h2 className="mb-4 font-display text-lg font-bold">Payment & fulfilment</h2>
          <HBars data={r.byMethod.map((x) => ({ label: x.key, total: x.total, sub: `${x.count} orders` }))} />
          <div className="mt-6"><HBars data={r.byFulfilment.map((x) => ({ label: x.key === "PICKUP" ? "Studio pickup" : "Courier delivery", total: x.total, sub: `${x.count} orders` }))} /></div>
          <p className="mt-4 text-xs text-muted">Payments are simulated in this demo; methods reflect what the customer chose.</p>
        </section>
      </div>
    </div>
  );
}
