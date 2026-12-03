import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CheckCircle2, FileCheck2, Printer, Truck, Receipt } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/authz";
import { formatMoney } from "@/lib/money";
import { buttonClass } from "@/components/ui/button";

export const metadata: Metadata = { title: "Order confirmed" };

export default async function SuccessPage({ searchParams }: { searchParams: Promise<{ o?: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const { o } = await searchParams;
  if (!o) notFound();
  const order = await prisma.order.findFirst({
    where: { id: o, userId: user.id, paymentStatus: "PAID" },
    include: { invoice: true, items: { select: { id: true, proofs: { select: { id: true }, take: 1 } } } },
  });
  if (!order) notFound();
  const proofsReady = order.items.every((i) => i.proofs.length > 0);

  const steps = [
    { icon: CheckCircle2, title: "Payment received", sub: `${order.paymentRef} · demo`, done: true },
    { icon: FileCheck2, title: proofsReady ? "Proof ready for you" : "Studio is preparing your proof", sub: proofsReady ? "Approve it to start production" : "Usually within 1 business day", done: proofsReady },
    { icon: Printer, title: "Production", sub: "Starts once you approve", done: false },
    { icon: Truck, title: order.fulfilment === "PICKUP" ? "Pickup at Baner studio" : "Courier delivery", sub: "3–5 days after approval", done: false },
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
      <span className="animate-rise mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-fresh text-white shadow-xl"><CheckCircle2 className="h-10 w-10" /></span>
      <h1 className="mt-6 text-4xl font-bold sm:text-5xl">Order confirmed</h1>
      <p className="mt-3 text-lg text-muted">
        <span className="font-mono font-semibold text-ink">{order.number}</span> · {formatMoney(order.total)} paid
        {order.invoice && <> · invoice <span className="font-mono">{order.invoice.number}</span></>}
      </p>
      <ol className="mx-auto mt-10 max-w-md space-y-3 text-left">
        {steps.map((s) => (
          <li key={s.title} className="flex items-center gap-4 rounded-2xl border border-border bg-surface p-4">
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${s.done ? "bg-fresh-soft text-fresh" : "bg-surface-2 text-muted"}`}><s.icon className="h-5 w-5" /></span>
            <span><span className="block font-semibold">{s.title}</span><span className="text-sm text-muted">{s.sub}</span></span>
          </li>
        ))}
      </ol>
      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <Link href={`/account/orders/${order.id}`} className={buttonClass("primary", "lg")}>{proofsReady ? "Review your proof" : "Track your order"}</Link>
        <Link href={`/invoice/${order.id}`} className={buttonClass("outline", "lg")}><Receipt className="h-4 w-4" /> Invoice</Link>
      </div>
    </div>
  );
}
