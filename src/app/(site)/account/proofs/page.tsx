import type { Metadata } from "next";
import Link from "next/link";
import { FileCheck2, ArrowRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/authz";
import { parseDoc } from "@/lib/orders/queries";
import { LineThumb } from "@/components/checkout/line-thumb";
import { ProofStatusBadge } from "@/components/orders/status";

export const metadata: Metadata = { title: "Proofs" };

const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });

export default async function ProofsPage() {
  const user = await requireUser();
  const items = await prisma.orderItem.findMany({
    where: { order: { userId: user.id, paymentStatus: "PAID" }, proofs: { some: {} } },
    orderBy: { createdAt: "desc" },
    take: 60,
    include: { order: { select: { id: true, number: true } }, proofs: { orderBy: { version: "desc" }, take: 1 } },
  });
  const pending = items.filter((i) => i.proofs[0]?.status === "PENDING");
  const rest = items.filter((i) => i.proofs[0]?.status !== "PENDING");

  const Card = ({ i }: { i: (typeof items)[number] }) => {
    const p = i.proofs[0];
    return (
      <Link href={`/account/orders/${i.order.id}`} className={`group flex flex-col rounded-3xl border bg-surface p-3 transition-all hover:-translate-y-0.5 hover:shadow-md ${p.status === "PENDING" ? "border-accent" : "border-border"}`}>
        <LineThumb doc={parseDoc(p.designSnapshot)} label={p.previewPath ? "Studio proof" : null} id={`pr-${p.id}`} className="aspect-[4/3] w-full" />
        <div className="mt-3 flex items-start justify-between gap-2 px-1">
          <div className="min-w-0">
            <p className="truncate font-semibold">{i.productName}</p>
            <p className="text-xs text-muted"><span className="font-mono">{i.order.number}</span> · v{p.version} · {date.format(p.createdAt)}</p>
          </div>
          <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted group-hover:text-accent" />
        </div>
        <div className="mt-2 px-1"><ProofStatusBadge status={p.status} /></div>
      </Link>
    );
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Proofs</h1>
        <p className="mt-1 text-muted">Every version we send you is kept here. Approving a proof releases it to production.</p>
      </div>
      {pending.length > 0 ? (
        <section>
          <h2 className="mb-3 font-display text-lg font-bold">Needs your approval · {pending.length}</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{pending.map((i) => <Card key={i.id} i={i} />)}</div>
        </section>
      ) : (
        <p className="flex items-center gap-2 rounded-2xl bg-fresh-soft p-4 text-sm text-fresh"><FileCheck2 className="h-4 w-4" /> You&apos;re all caught up — no proofs waiting.</p>
      )}
      {rest.length > 0 && (
        <section>
          <h2 className="mb-3 font-display text-lg font-bold">History</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{rest.map((i) => <Card key={i.id} i={i} />)}</div>
        </section>
      )}
    </div>
  );
}
