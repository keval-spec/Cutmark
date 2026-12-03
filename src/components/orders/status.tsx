import type { OrderStatus, PaymentStatus, ProofStatus } from "@prisma/client";
import { Check, CircleDot } from "lucide-react";
import { Badge, type Tone } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const ORDER_TONE: Record<OrderStatus, Tone> = {
  QUOTE: "neutral",
  ORDER: "info",
  ARTWORK: "warm",
  PROOF: "accent",
  PRODUCTION: "dark",
  COMPLETED: "fresh",
};

export const ORDER_LABEL: Record<OrderStatus, string> = {
  QUOTE: "Quote",
  ORDER: "Order",
  ARTWORK: "Artwork",
  PROOF: "Proof",
  PRODUCTION: "Production",
  COMPLETED: "Completed",
};

const STAGES: OrderStatus[] = ["QUOTE", "ORDER", "ARTWORK", "PROOF", "PRODUCTION", "COMPLETED"];

export function OrderStatusBadge({ status, payment }: { status: OrderStatus; payment?: PaymentStatus }) {
  if (payment === "FAILED") return <Badge tone="hot">Payment failed</Badge>;
  if (status === "QUOTE" && payment === "PENDING") return <Badge tone="neutral">Awaiting payment</Badge>;
  return <Badge tone={ORDER_TONE[status]}>{ORDER_LABEL[status]}</Badge>;
}

const PROOF: Record<ProofStatus, { tone: Tone; label: string }> = {
  PENDING: { tone: "accent", label: "Awaiting your approval" },
  APPROVED: { tone: "fresh", label: "Approved" },
  CHANGES_REQUESTED: { tone: "warm", label: "Changes requested" },
  SUPERSEDED: { tone: "neutral", label: "Superseded" },
};

export function ProofStatusBadge({ status, admin }: { status: ProofStatus; admin?: boolean }) {
  const p = PROOF[status];
  return <Badge tone={p.tone}>{admin && status === "PENDING" ? "Awaiting customer" : p.label}</Badge>;
}

/** QUOTE → … → COMPLETED stepper. */
export function PipelineStepper({ status, className }: { status: OrderStatus; className?: string }) {
  const at = STAGES.indexOf(status);
  return (
    <ol className={cn("grid grid-cols-6 gap-1", className)}>
      {STAGES.map((s, i) => {
        const done = i < at || status === "COMPLETED";
        const current = i === at && status !== "COMPLETED";
        return (
          <li key={s} className="flex flex-col items-center gap-2 text-center">
            <div className="flex w-full items-center">
              <span className={cn("h-0.5 flex-1", i === 0 ? "opacity-0" : i <= at ? "bg-accent" : "bg-border-strong")} />
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold",
                  done && "border-accent bg-accent text-white",
                  current && "border-accent bg-surface text-accent ring-4 ring-accent/15",
                  !done && !current && "border-border-strong bg-surface text-muted",
                )}
              >
                {done ? <Check className="h-4 w-4" /> : current ? <CircleDot className="h-4 w-4" /> : i + 1}
              </span>
              <span className={cn("h-0.5 flex-1", i === STAGES.length - 1 ? "opacity-0" : i < at ? "bg-accent" : "bg-border-strong")} />
            </div>
            <span className={cn("max-w-full break-words text-[8.5px] font-semibold uppercase leading-tight sm:text-xs sm:tracking-wider", current ? "text-accent" : done ? "text-ink" : "text-muted")}>{ORDER_LABEL[s]}</span>
          </li>
        );
      })}
    </ol>
  );
}
