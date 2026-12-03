import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { CustomerOrderRow } from "@/lib/orders/queries";
import { formatMoney } from "@/lib/money";
import { LineThumb } from "@/components/checkout/line-thumb";
import { OrderStatusBadge } from "@/components/orders/status";
import { Badge } from "@/components/ui/badge";

const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });

export function OrderRow({ order }: { order: CustomerOrderRow }) {
  const names = order.items.map((i) => i.productName);
  return (
    <Link href={`/account/orders/${order.id}`} className="group flex items-center gap-4 rounded-2xl border border-border bg-surface p-3 transition-all hover:-translate-y-0.5 hover:border-ink hover:shadow-md sm:p-4">
      <LineThumb doc={order.thumb} label={order.thumbLabel} id={`row-${order.id}`} className="h-16 w-16 rounded-xl p-1.5 sm:h-20 sm:w-20" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono font-bold">{order.number}</span>
          <OrderStatusBadge status={order.status} payment={order.paymentStatus} />
          {order.pendingProofs > 0 && <Badge tone="accent" className="animate-pulse">Proof needs approval</Badge>}
        </div>
        <p className="mt-1 truncate text-sm">{names[0]}{names.length > 1 && <span className="text-muted"> + {names.length - 1} more</span>}</p>
        <p className="text-xs text-muted">{date.format(order.createdAt)}</p>
      </div>
      <p className="hidden font-mono font-semibold tnum sm:block">{formatMoney(order.total)}</p>
      <ChevronRight className="h-5 w-5 text-muted transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
