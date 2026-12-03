import type { Metadata } from "next";
import Link from "next/link";
import { Package, Search } from "lucide-react";
import type { OrderStatus } from "@prisma/client";
import { requireUser } from "@/lib/authz";
import { getCustomerOrders } from "@/lib/orders/queries";
import { OrderRow } from "@/components/orders/order-row";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Orders" };

const FILTERS: { id: string; label: string }[] = [
  { id: "", label: "All" },
  { id: "ACTION", label: "Needs approval" },
  { id: "ARTWORK", label: "Artwork" },
  { id: "PROOF", label: "Proof" },
  { id: "PRODUCTION", label: "Production" },
  { id: "COMPLETED", label: "Completed" },
];

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const user = await requireUser();
  const { status = "", q = "" } = await searchParams;
  const valid = FILTERS.some((f) => f.id === status) ? status : "";
  const orders = await getCustomerOrders(user.id, { status: (valid || undefined) as OrderStatus | "ACTION" | undefined, q: q.trim() || undefined });

  return (
    <div>
      <h1 className="text-3xl font-bold">Orders</h1>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <Link key={f.id} href={`/account/orders${f.id ? `?status=${f.id}` : ""}`} className={cn("rounded-full border px-3.5 py-1.5 text-sm font-semibold", valid === f.id ? "border-ink bg-ink text-white" : "border-border bg-surface hover:border-ink")}>
              {f.label}
            </Link>
          ))}
        </div>
        <form className="relative ml-auto w-full sm:w-64">
          {valid && <input type="hidden" name="status" value={valid} />}
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input name="q" defaultValue={q} placeholder="Order no. or product" className="h-10 w-full rounded-full border border-border bg-surface pl-9 pr-4 text-sm outline-none focus:border-ink" />
        </form>
      </div>
      <div className="mt-6 space-y-3">
        {orders.length === 0 ? (
          <div className="mat flex flex-col items-center rounded-3xl px-6 py-16 text-center">
            <Package className="h-8 w-8 text-accent" />
            <p className="mt-3 font-semibold">{valid || q ? "No orders match" : "No orders yet"}</p>
            <Link href="/products" className={buttonClass("primary", "md", "mt-5")}>Start an order</Link>
          </div>
        ) : (
          orders.map((o) => <OrderRow key={o.id} order={o} />)
        )}
      </div>
    </div>
  );
}
