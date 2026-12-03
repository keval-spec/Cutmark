import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/authz";
import { redirect } from "next/navigation";
import { AdminNav } from "@/components/admin/admin-nav";
import { LogoMark } from "@/components/site/logo";

export const metadata: Metadata = { title: { default: "Studio console", template: "%s · Cutmark studio" }, robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin().catch(() => null);
  if (!admin) redirect("/login?next=/admin");
  const [needsProof, needsFiles] = await Promise.all([
    prisma.order.count({ where: { archived: false, paymentStatus: "PAID", status: { in: ["ORDER", "ARTWORK"] } } }),
    prisma.order.count({ where: { archived: false, status: "PRODUCTION", items: { some: { printFiles: { none: {} } } } } }),
  ]);
  return (
    <div className="min-h-dvh bg-bg lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="bg-ink p-4 text-white lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto">
        <Link href="/admin" className="mb-6 flex items-center gap-2.5 px-2 py-1">
          <LogoMark />
          <span className="leading-tight">
            <span className="block font-display text-base font-bold">Cutmark</span>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-accent">Studio console</span>
          </span>
        </Link>
        <AdminNav badges={{ "/admin/orders": needsProof + needsFiles }} />
        <p className="mt-6 hidden px-2 text-xs text-white/40 lg:block">Signed in as {admin.name}</p>
      </aside>
      <main className="min-w-0 p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}
