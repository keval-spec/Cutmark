import Link from "next/link";
import { Search } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/authz";
import { formatMoneyWhole } from "@/lib/money";
import { PatchSwitch, RoleSelect } from "@/components/admin/toggles";

export const metadata = { title: "Customers" };
export const dynamic = "force-dynamic";

const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const admin = await requireAdmin();
  const { q = "" } = await searchParams;
  const users = await prisma.user.findMany({
    where: q.trim() ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { company: { contains: q, mode: "insensitive" } }] } : undefined,
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    take: 200,
    select: { id: true, name: true, email: true, company: true, phone: true, role: true, active: true, createdAt: true, _count: { select: { orders: true, designs: { where: { isSaved: true } } } } },
  });
  const spend = await prisma.order.groupBy({ by: ["userId"], where: { paymentStatus: "PAID" }, _sum: { total: true }, _max: { createdAt: true } });
  const byUser = new Map(spend.map((s) => [s.userId, s]));

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Customers</h1>
          <p className="text-sm text-muted">{users.length} account{users.length === 1 ? "" : "s"} · deactivated accounts can&apos;t sign in</p>
        </div>
        <form className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input name="q" defaultValue={q} placeholder="Name, email or company" className="h-9 w-full rounded-full border border-border bg-surface pl-9 pr-3 text-sm outline-none focus:border-ink" />
        </form>
      </header>
      <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="bg-surface-2 text-left text-[11px] uppercase tracking-wider text-muted">
            <tr><th className="px-4 py-3">Account</th><th className="px-4 py-3">Company</th><th className="px-4 py-3 text-right">Orders</th><th className="px-4 py-3 text-right">Lifetime spend</th><th className="px-4 py-3">Last order</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Active</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {users.map((u) => {
              const s = byUser.get(u.id);
              return (
                <tr key={u.id} className={u.active ? "" : "opacity-60"}>
                  <td className="px-4 py-3"><p className="font-semibold">{u.name}{u.id === admin.id && <span className="ml-1.5 text-xs font-normal text-muted">(you)</span>}</p><p className="text-xs text-muted">{u.email} · since {date.format(u.createdAt)}</p></td>
                  <td className="px-4 py-3">{u.company ?? "—"}<p className="text-xs text-muted">{u.phone}</p></td>
                  <td className="px-4 py-3 text-right tnum">{u._count.orders ? <Link href={`/admin/orders?q=${encodeURIComponent(u.email)}`} className="font-semibold text-accent hover:underline">{u._count.orders}</Link> : 0}</td>
                  <td className="px-4 py-3 text-right font-mono tnum">{formatMoneyWhole(s?._sum.total ?? 0)}</td>
                  <td className="px-4 py-3 text-xs">{s?._max.createdAt ? date.format(s._max.createdAt) : "—"}</td>
                  <td className="px-4 py-3"><RoleSelect id={u.id} role={u.role} self={u.id === admin.id} /></td>
                  <td className="px-4 py-3">{u.id === admin.id ? <span className="text-xs text-muted">—</span> : <PatchSwitch url={`/api/admin/users/${u.id}`} field="active" value={u.active} label={`Active: ${u.name}`} confirmOff={`Deactivate ${u.name}? They won't be able to sign in.`} />}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
