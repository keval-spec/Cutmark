"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { ShoppingBag, UserRound, LayoutDashboard } from "lucide-react";
import { useCartCount } from "@/components/site/use-cart-count";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function HeaderActions() {
  const { data: session, status } = useSession();
  const count = useCartCount(status === "authenticated");
  const isAdmin = session?.user?.role === "ADMIN";

  return (
    <div className="ml-auto flex items-center gap-1.5">
      {isAdmin && (
        <Link href="/admin" className={buttonClass("dark", "sm", "hidden sm:inline-flex")}>
          <LayoutDashboard className="h-3.5 w-3.5 text-accent" /> Studio console
        </Link>
      )}
      <Link
        href="/cart"
        aria-label={`Cart${count ? `, ${count} items` : ""}`}
        className="relative flex h-11 w-11 items-center justify-center rounded-full transition-colors hover:bg-surface-2"
      >
        <ShoppingBag className="h-5 w-5" />
        {count > 0 && (
          <span className="animate-tick absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-white">
            {count}
          </span>
        )}
      </Link>
      {status === "authenticated" ? (
        <Link
          href="/account"
          aria-label="Your account"
          className="flex h-11 items-center gap-2 rounded-full border border-border-strong pl-1.5 pr-1.5 text-sm sm:pr-4 font-semibold transition-colors hover:border-ink"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-xs font-bold text-white">
            {(session.user.name ?? "?").slice(0, 1).toUpperCase()}
          </span>
          <span className="hidden sm:inline">Account</span>
        </Link>
      ) : (
        <Link href="/login" className={buttonClass("dark", "md", cn("px-4 sm:px-5", status === "loading" && "opacity-0"))}>
          <UserRound className="h-4 w-4 max-[379px]:hidden" /> Sign in
        </Link>
      )}
    </div>
  );
}
