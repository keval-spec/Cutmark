"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { LayoutDashboard, ListChecks, Columns3, BarChart3, Users, Package, Settings, LogOut, Store } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/orders", label: "Jobs", icon: ListChecks },
  { href: "/admin/pipeline", label: "Pipeline", icon: Columns3 },
  { href: "/admin/reports", label: "Reports", icon: BarChart3 },
  { href: "/admin/customers", label: "Customers", icon: Users },
  { href: "/admin/catalogue", label: "Catalogue", icon: Package },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export function AdminNav({ badges = {} }: { badges?: Record<string, number> }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="flex gap-1 overflow-x-auto lg:flex-col">
      {ITEMS.map(({ href, label, icon: Icon, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn("flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors", active ? "bg-white/10 text-white" : "text-white/60 hover:bg-white/5 hover:text-white")}>
            <Icon className={cn("h-4 w-4", active && "text-accent")} />
            {label}
            {badges[href] ? <span className="ml-auto rounded-full bg-accent px-1.5 text-[11px] font-bold text-white">{badges[href]}</span> : null}
          </Link>
        );
      })}
      <div className="hidden lg:mt-6 lg:block lg:border-t lg:border-white/10 lg:pt-4" />
      <Link href="/" className="flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-white/60 hover:bg-white/5 hover:text-white"><Store className="h-4 w-4" /> Storefront</Link>
      <button onClick={() => signOut({ callbackUrl: "/" })} className="flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-white/60 hover:bg-white/5 hover:text-white"><LogOut className="h-4 w-4" /> Sign out</button>
    </nav>
  );
}
