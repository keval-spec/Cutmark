import Link from "next/link";
import { FileSpreadsheet, Download, Search, ChevronLeft, ChevronRight, Archive } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getJobs, parseJobFilter } from "@/lib/admin/queries";
import { formatMoney } from "@/lib/money";
import { OrderStatusBadge } from "@/components/orders/status";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata = { title: "Jobs" };
export const dynamic = "force-dynamic";

const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });
const STATUSES = ["QUOTE", "ORDER", "ARTWORK", "PROOF", "PRODUCTION", "COMPLETED"] as const;

const PROOF_BADGE = {
  APPROVED: <Badge tone="fresh">Approved</Badge>,
  PENDING: <Badge tone="accent">With customer</Badge>,
  CHANGES_REQUESTED: <Badge tone="warm">Changes</Badge>,
  NONE: <Badge>—</Badge>,
};

export default async function JobsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const f = parseJobFilter(sp);
  const [{ rows, total, pages }, divisions] = await Promise.all([
    getJobs(f),
    prisma.division.findMany({ orderBy: { sortOrder: "asc" }, select: { slug: true, name: true } }),
  ]);
  const qs = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries({ ...sp, ...patch }).filter(([, v]) => v) as [string, string][]);
    return `/admin/orders${p.size ? `?${p}` : ""}`;
  };
  const chip = (label: string, patch: Record<string, string | undefined>, active: boolean) => (
    <Link key={label} href={qs({ ...patch, page: undefined })} className={cn("rounded-full border px-3 py-1 text-xs font-semibold", active ? "border-ink bg-ink text-white" : "border-border bg-surface hover:border-ink")}>{label}</Link>
  );

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Jobs</h1>
          <p className="text-sm text-muted">{total} {f.archived ? "archived " : ""}job{total === 1 ? "" : "s"} match</p>
        </div>
        <div className="flex gap-2">
          <Link href={`/api/admin/reports/export?${new URLSearchParams(Object.entries({ from: sp.from, to: sp.to }).filter(([, v]) => v) as [string, string][])}`} className={buttonClass("outline", "sm")}><Download className="h-3.5 w-3.5" /> Accounting CSV</Link>
          <Link href={qs({ archived: f.archived ? undefined : "1", page: undefined })} className={buttonClass(f.archived ? "dark" : "ghost", "sm")}><Archive className="h-3.5 w-3.5" /> {f.archived ? "Showing archive" : "Archive"}</Link>
        </div>
      </header>

      <div className="space-y-3 rounded-2xl border border-border bg-surface p-4">
        <form className="grid gap-2 sm:grid-cols-[1fr_auto_auto_auto_auto]">
          {Object.entries(sp).filter(([k, v]) => v && !["q", "from", "to", "division", "page"].includes(k)).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          <label className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input name="q" defaultValue={sp.q} placeholder="Order no., customer, company, product" className="h-9 w-full rounded-lg border border-border bg-bg pl-9 pr-3 text-sm outline-none focus:border-ink" />
          </label>
          <select name="division" defaultValue={sp.division ?? ""} aria-label="Division" className="h-9 rounded-lg border border-border bg-bg px-2 text-sm">
            <option value="">All divisions</option>
            {divisions.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}
          </select>
          <input type="date" name="from" defaultValue={sp.from} aria-label="From date" className="h-9 rounded-lg border border-border bg-bg px-2 text-sm" />
          <input type="date" name="to" defaultValue={sp.to} aria-label="To date" className="h-9 rounded-lg border border-border bg-bg px-2 text-sm" />
          <button className={buttonClass("dark", "sm", "h-9 rounded-lg")}>Filter</button>
        </form>
        <div className="flex flex-wrap items-center gap-1.5">
          {chip("All stages", { status: undefined, needs: undefined }, !f.status && !f.needs)}
          {STATUSES.map((s) => chip(s[0] + s.slice(1).toLowerCase(), { status: s, needs: undefined }, f.status === s))}
          <span className="mx-1 h-4 w-px bg-border" />
          {chip("Needs proof", { needs: f.needs === "proof" ? undefined : "proof", status: undefined }, f.needs === "proof")}
          {chip("Needs files", { needs: f.needs === "files" ? undefined : "files", status: undefined }, f.needs === "files")}
          {chip("CSV jobs", { csv: f.csv ? undefined : "1" }, !!f.csv)}
          {chip("Payment failed", { payment: f.payment === "FAILED" ? undefined : "FAILED" }, f.payment === "FAILED")}
          {(sp.q || sp.division || sp.from || sp.to || f.status || f.needs || f.csv || f.payment) && <Link href={f.archived ? "/admin/orders?archived=1" : "/admin/orders"} className="ml-auto text-xs font-semibold text-accent hover:underline">Clear filters</Link>}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="bg-surface-2 text-left text-[11px] uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-3">Job</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Items</th><th className="px-4 py-3">Stage</th><th className="px-4 py-3">Proof</th><th className="px-4 py-3">Files</th><th className="px-4 py-3 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.length === 0 && <tr><td colSpan={7} className="px-4 py-12 text-center text-muted">No jobs match these filters.</td></tr>}
            {rows.map((o) => (
              <tr key={o.id} className="group relative hover:bg-surface-2/60">
                <td className="px-4 py-3">
                  <Link href={`/admin/orders/${o.id}`} className="whitespace-nowrap font-mono font-bold after:absolute after:inset-0 group-hover:text-accent">{o.number}</Link>
                  <p className="text-xs text-muted">{date.format(o.createdAt)} · {o.fulfilment === "PICKUP" ? "Pickup" : "Delivery"}</p>
                </td>
                <td className="px-4 py-3"><p className="font-medium">{o.user.name}</p><p className="text-xs text-muted">{o.user.company}</p></td>
                <td className="max-w-[240px] px-4 py-3">
                  <p className="truncate">{o.items.map((i) => i.productName).join(", ")}</p>
                  <p className="flex items-center gap-1 text-xs text-muted">{o.divisions.join(" · ")}{o.csv && <FileSpreadsheet className="h-3 w-3 text-info" />}</p>
                </td>
                <td className="px-4 py-3"><OrderStatusBadge status={o.status} payment={o.paymentStatus} /></td>
                <td className="px-4 py-3">{PROOF_BADGE[o.proof]}</td>
                <td className="px-4 py-3 text-xs">{o.files ? <span className="font-semibold text-fresh">{o.files} ready</span> : <span className="text-muted">—</span>}</td>
                <td className="px-4 py-3 text-right font-mono font-semibold tnum">{formatMoney(o.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <nav className="flex items-center justify-center gap-2" aria-label="Pagination">
          <Link aria-disabled={f.page === 1} href={qs({ page: String((f.page ?? 1) - 1) })} className={buttonClass("outline", "sm", f.page === 1 ? "pointer-events-none opacity-40" : undefined)}><ChevronLeft className="h-4 w-4" /></Link>
          <span className="text-sm tnum">Page {f.page} of {pages}</span>
          <Link aria-disabled={f.page === pages} href={qs({ page: String((f.page ?? 1) + 1) })} className={buttonClass("outline", "sm", f.page === pages ? "pointer-events-none opacity-40" : undefined)}><ChevronRight className="h-4 w-4" /></Link>
        </nav>
      )}
    </div>
  );
}
