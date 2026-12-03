"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { LayoutGrid, Package, FileCheck2, Bookmark, Receipt, Settings, LogOut, Bell } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/account", label: "Overview", icon: LayoutGrid, exact: true },
  { href: "/account/orders", label: "Orders", icon: Package },
  { href: "/account/proofs", label: "Proofs", icon: FileCheck2 },
  { href: "/account/designs", label: "Saved designs", icon: Bookmark },
  { href: "/account/invoices", label: "Invoices", icon: Receipt },
  { href: "/account/notifications", label: "Notifications", icon: Bell },
  { href: "/account/settings", label: "Settings", icon: Settings },
];

export function AccountNav({ badges = {} }: { badges?: Record<string, number> }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Account" className="flex gap-1 overflow-x-auto lg:flex-col">
      {ITEMS.map(({ href, label, icon: Icon, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        const badge = badges[href];
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors",
              active ? "bg-ink text-white" : "text-ink/70 hover:bg-surface-2 hover:text-ink",
            )}
          >
            <Icon className={cn("h-4 w-4", active && "text-accent")} />
            {label}
            {badge ? (
              <span className="ml-auto rounded-full bg-accent px-1.5 text-[11px] font-bold text-white">{badge}</span>
            ) : null}
          </Link>
        );
      })}
      <button
        onClick={() => signOut({ callbackUrl: "/" })}
        className="flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-ink/70 transition-colors hover:bg-hot-soft hover:text-hot lg:mt-4"
      >
        <LogOut className="h-4 w-4" /> Sign out
      </button>
    </nav>
  );
}
