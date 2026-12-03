import type { Metadata } from "next";
import Link from "next/link";
import { Receipt } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/authz";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Invoices" };

const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });

export default async function InvoicesPage() {
  const user = await requireUser();
  const invoices = await prisma.invoice.findMany({
    where: { order: { userId: user.id } },
    orderBy: { issuedAt: "desc" },
    include: { order: { select: { id: true, number: true, total: true, tax: true, paymentMethod: true } } },
  });
  return (
    <div>
      <h1 className="text-3xl font-bold">Invoices</h1>
      <p className="mt-1 text-muted">GST tax invoices for every paid order. Open one to print or save as PDF.</p>
      {invoices.length === 0 ? (
        <p className="mat mt-8 rounded-3xl px-6 py-12 text-center text-muted">No invoices yet.</p>
      ) : (
        <div className="mt-8 overflow-hidden rounded-3xl border border-border bg-surface">
          <table className="w-full text-sm">
            <thead className="bg-surface-2 text-left text-xs uppercase tracking-wider text-muted">
              <tr><th className="px-5 py-3">Invoice</th><th className="px-5 py-3">Order</th><th className="hidden px-5 py-3 sm:table-cell">Date</th><th className="hidden px-5 py-3 text-right md:table-cell">GST</th><th className="px-5 py-3 text-right">Total</th><th className="px-5 py-3" /></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-surface-2/60">
                  <td className="px-5 py-3 font-mono font-semibold">{inv.number}</td>
                  <td className="px-5 py-3"><Link href={`/account/orders/${inv.order.id}`} className="font-mono hover:text-accent">{inv.order.number}</Link></td>
                  <td className="hidden px-5 py-3 sm:table-cell">{date.format(inv.issuedAt)}</td>
                  <td className="hidden px-5 py-3 text-right font-mono tnum md:table-cell">{formatMoney(inv.order.tax)}</td>
                  <td className="px-5 py-3 text-right font-mono font-semibold tnum">{formatMoney(inv.order.total)}</td>
                  <td className="px-5 py-3 text-right"><Link href={`/invoice/${inv.order.id}`} className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"><Receipt className="h-3.5 w-3.5" /> View</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
