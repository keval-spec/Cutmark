import type { ActivityType } from "@prisma/client";
import { CreditCard, FileCheck2, FileWarning, FileUp, Package, ArrowRightLeft, Archive, RotateCcw, MessageSquare, XCircle, FileDown } from "lucide-react";

const ICONS: Record<ActivityType, React.ElementType> = {
  ORDER_CREATED: Package,
  PAYMENT_RECEIVED: CreditCard,
  PAYMENT_FAILED: XCircle,
  STATUS_CHANGED: ArrowRightLeft,
  PROOF_ISSUED: FileUp,
  PROOF_APPROVED: FileCheck2,
  PROOF_CHANGES_REQUESTED: FileWarning,
  FILES_GENERATED: FileDown,
  ARCHIVED: Archive,
  REORDERED: RotateCcw,
  NOTE: MessageSquare,
};

const fmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export function ActivityTimeline({
  items,
}: {
  items: { id: string; type: ActivityType; message: string; createdAt: Date; actor: { name: string; role: string } | null }[];
}) {
  return (
    <ol className="relative space-y-4 before:absolute before:left-[15px] before:top-2 before:h-[calc(100%-16px)] before:w-px before:bg-border">
      {items.map((a) => {
        const Icon = ICONS[a.type];
        return (
          <li key={a.id} className="relative flex gap-3">
            <span className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-surface">
              <Icon className={`h-3.5 w-3.5 ${a.type === "PAYMENT_FAILED" || a.type === "PROOF_CHANGES_REQUESTED" ? "text-warm" : a.type === "PROOF_APPROVED" || a.type === "PAYMENT_RECEIVED" ? "text-fresh" : "text-accent"}`} />
            </span>
            <div className="min-w-0 pt-1">
              <p className="text-sm">{a.message}</p>
              <p className="text-xs text-muted">
                {fmt.format(a.createdAt)} · {a.actor ? `${a.actor.name}${a.actor.role === "ADMIN" ? " (studio)" : ""}` : "System"}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
