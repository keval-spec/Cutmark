import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, FileCheck2, Package, Bookmark, Wallet } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/authz";
import { getCustomerOrders } from "@/lib/orders/queries";
import { formatMoneyWhole } from "@/lib/money";
import { OrderRow } from "@/components/orders/order-row";
import { buttonClass } from "@/components/ui/button";

export const metadata: Metadata = { title: "My account" };

export default async function AccountHome() {
  const user = await requireUser();
  const [orders, savedDesigns, spend, active] = await Promise.all([
    getCustomerOrders(user.id),
    prisma.design.count({ where: { userId: user.id, isSaved: true } }),
    prisma.order.aggregate({ where: { userId: user.id, paymentStatus: "PAID" }, _sum: { total: true } }),
    prisma.order.count({ where: { userId: user.id, paymentStatus: "PAID", status: { not: "COMPLETED" } } }),
  ]);
  const needsAction = orders.filter((o) => o.pendingProofs > 0);
  const stats = [
    { label: "Active orders", value: String(active), icon: Package, href: "/account/orders" },
    { label: "Proofs to review", value: String(needsAction.reduce((n, o) => n + o.pendingProofs, 0)), icon: FileCheck2, href: "/account/proofs", hot: needsAction.length > 0 },
    { label: "Saved designs", value: String(savedDesigns), icon: Bookmark, href: "/account/designs" },
    { label: "Total spent", value: formatMoneyWhole(spend._sum.total ?? 0), icon: Wallet, href: "/account/invoices" },
  ];

  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm text-muted">Welcome back</p>
        <h1 className="text-3xl font-bold sm:text-4xl">{(user.name ?? "Your").split(" ")[0]}&apos;s print desk</h1>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className={`rounded-2xl border p-4 transition-all hover:-translate-y-0.5 hover:shadow-md ${s.hot ? "border-accent bg-accent-soft/40" : "border-border bg-surface"}`}>
            <s.icon className="h-5 w-5 text-accent" />
            <p className="mt-3 font-display text-2xl font-bold tnum">{s.value}</p>
            <p className="text-xs text-muted">{s.label}</p>
          </Link>
        ))}
      </div>

      {needsAction.length > 0 && (
        <section className="rounded-3xl bg-ink p-6 text-white">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold"><FileCheck2 className="h-5 w-5 text-accent" /> Waiting for your approval</h2>
          <p className="mt-1 text-sm text-white/60">Production starts the moment you approve.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {needsAction.slice(0, 4).map((o) => (
              <Link key={o.id} href={`/account/orders/${o.id}`} className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20">
                <span className="font-mono">{o.number}</span> · {o.items[0]?.productName} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="mb-4 flex items-end justify-between">
          <h2 className="font-display text-xl font-bold">Recent orders</h2>
          <Link href="/account/orders" className="text-sm font-semibold text-accent hover:underline">View all</Link>
        </div>
        {orders.length ? (
          <div className="space-y-3">{orders.slice(0, 5).map((o) => <OrderRow key={o.id} order={o} />)}</div>
        ) : (
          <div className="mat rounded-3xl px-6 py-12 text-center">
            <p className="font-semibold">Your first order is a few clicks away.</p>
            <Link href="/products" className={buttonClass("primary", "md", "mt-4")}>Browse products</Link>
          </div>
        )}
      </section>
    </div>
  );
}
