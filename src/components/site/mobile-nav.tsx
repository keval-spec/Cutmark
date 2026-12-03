"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { Menu, X, ChevronRight, ShoppingBag, UserRound, Package, FileCheck2, LayoutDashboard, LogOut, UserPlus } from "lucide-react";
import type { NavDivision } from "@/lib/catalog/nav";
import { Logo } from "@/components/site/logo";
import { useCartCount } from "@/components/site/use-cart-count";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function MobileNav({ nav, links }: { nav: NavDivision[]; links: { href: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [openedAt, setOpenedAt] = useState(pathname);
  const { data: session, status } = useSession();
  const signedIn = status === "authenticated";
  const count = useCartCount(signedIn);
  const closeRef = useRef<HTMLButtonElement>(null);

  // Close when the route changes (a link inside the drawer was followed).
  if (open && openedAt !== pathname) {
    setOpen(false);
    setOpenedAt(pathname);
  }

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // "/", "/products" and "/account" are parents of other entries, so they only match exactly.
  const EXACT = ["/", "/products", "/account"];
  const active = (href: string) => (EXACT.includes(href) ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
  const row = (href: string) =>
    cn(
      "flex min-h-12 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold transition-colors",
      active(href) ? "bg-accent-soft text-ink" : "hover:bg-bg",
    );

  return (
    <>
      <button
        type="button"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border-strong bg-surface text-ink shadow-sm transition-colors hover:border-ink active:scale-95 lg:hidden"
        aria-label="Open menu"
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => {
          setOpen(true);
          setOpenedAt(pathname);
        }}
      >
        <Menu className="h-6 w-6" strokeWidth={2.25} />
      </button>

      {/* Portalled to <body>: the header's backdrop-blur makes it the containing
          block for fixed children, which would trap the drawer inside the bar. */}
      {open && createPortal(
        <div id="mobile-menu" className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-ink/50 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="animate-rise absolute inset-y-0 left-0 flex w-full flex-col bg-surface shadow-2xl sm:w-[400px]">
            {/* Top bar */}
            <div className="flex h-[72px] shrink-0 items-center justify-between border-b border-border px-4 sm:px-5">
              <Logo />
              <button
                ref={closeRef}
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-border-strong transition-colors hover:border-ink"
              >
                <X className="h-6 w-6" strokeWidth={2.25} />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-4" aria-label="Mobile">
              {/* Quick actions */}
              <div className="grid grid-cols-2 gap-2 px-1">
                <Link href="/products" className={buttonClass("primary", "md", "h-12 w-full")}>
                  Start an order
                </Link>
                <Link href="/cart" className={buttonClass("outline", "md", "h-12 w-full")}>
                  <ShoppingBag className="h-4 w-4 shrink-0" /> Cart
                  {count > 0 && (
                    <span className="ml-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[11px] font-bold text-white">{count}</span>
                  )}
                </Link>
              </div>

              <p className="mb-1 mt-6 px-3 text-xs font-semibold uppercase tracking-wider text-muted">Products</p>
              <ul className="grid gap-0.5">
                {nav.map((d) => {
                  const href = `/products/d/${d.slug}`;
                  return (
                    <li key={d.slug}>
                      <Link href={href} className={row(href)} aria-current={active(href) ? "page" : undefined}>
                        <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: d.accent ?? "var(--accent)" }} />
                        <span className="min-w-0 flex-1 truncate">{d.name}</span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
                      </Link>
                    </li>
                  );
                })}
              </ul>

              <p className="mb-1 mt-6 px-3 text-xs font-semibold uppercase tracking-wider text-muted">Explore</p>
              <ul className="grid gap-0.5">
                {[{ href: "/products", label: "All products" }, ...links].map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className={cn(row(l.href), "font-medium")} aria-current={active(l.href) ? "page" : undefined}>
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>

              {signedIn && (
                <>
                  <p className="mb-1 mt-6 px-3 text-xs font-semibold uppercase tracking-wider text-muted">Your account</p>
                  <ul className="grid gap-0.5">
                    {session.user.role === "ADMIN" && (
                      <li>
                        <Link href="/admin" className={row("/admin")}>
                          <LayoutDashboard className="h-5 w-5 text-accent" /> Studio console
                        </Link>
                      </li>
                    )}
                    <li>
                      <Link href="/account" className={row("/account")} aria-current={active("/account") ? "page" : undefined}>
                        <UserRound className="h-5 w-5 text-muted" /> Overview
                      </Link>
                    </li>
                    <li>
                      <Link href="/account/orders" className={row("/account/orders")}>
                        <Package className="h-5 w-5 text-muted" /> Orders
                      </Link>
                    </li>
                    <li>
                      <Link href="/account/proofs" className={row("/account/proofs")}>
                        <FileCheck2 className="h-5 w-5 text-muted" /> Proofs
                      </Link>
                    </li>
                  </ul>
                </>
              )}
            </nav>

            {/* Footer: who's signed in / sign-in actions */}
            <div className="shrink-0 border-t border-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-5">
              {signedIn ? (
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-white">
                    {(session.user.name ?? "?").slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{session.user.name}</p>
                    <p className="truncate text-xs text-muted">{session.user.email}</p>
                  </div>
                  <button type="button" onClick={() => signOut({ callbackUrl: "/" })} className={buttonClass("outline", "md", "h-11 shrink-0 px-4")}>
                    <LogOut className="h-4 w-4 shrink-0" /> Sign out
                  </button>
                </div>
              ) : status === "unauthenticated" ? (
                <div className="grid grid-cols-2 gap-2">
                  <Link href="/login" className={buttonClass("dark", "md", "h-12 w-full")}>
                    <UserRound className="h-4 w-4 shrink-0" /> Sign in
                  </Link>
                  <Link href="/register" className={buttonClass("outline", "md", "h-12 w-full")}>
                    <UserPlus className="h-4 w-4 shrink-0" /> Create account
                  </Link>
                </div>
              ) : null}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
