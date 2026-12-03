"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import type { NavDivision } from "@/lib/catalog/nav";
import { Logo } from "@/components/site/logo";

export function MobileNav({ nav, links }: { nav: NavDivision[]; links: { href: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [openedAt, setOpenedAt] = useState(pathname);
  if (open && openedAt !== pathname) {
    setOpen(false);
    setOpenedAt(pathname);
  }

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button
        className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-surface-2 lg:hidden"
        aria-label="Open menu"
        onClick={() => {
          setOpen(true);
          setOpenedAt(pathname);
        }}
      >
        <Menu className="h-5 w-5" />
      </button>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-ink/50 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="animate-rise absolute inset-y-0 left-0 flex w-[86%] max-w-sm flex-col overflow-y-auto bg-surface p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <Logo />
              <button onClick={() => setOpen(false)} aria-label="Close menu" className="rounded-full p-2 hover:bg-surface-2">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-6 text-xs font-semibold uppercase tracking-wider text-muted">Products</p>
            <ul className="mt-2 space-y-1">
              {nav.map((d) => (
                <li key={d.slug}>
                  <Link href={`/products/d/${d.slug}`} className="flex items-center gap-3 rounded-xl px-3 py-2.5 font-semibold hover:bg-bg">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.accent ?? "var(--accent)" }} />
                    {d.name}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-xs font-semibold uppercase tracking-wider text-muted">Explore</p>
            <ul className="mt-2 space-y-1">
              {[{ href: "/products", label: "All products" }, ...links].map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="block rounded-xl px-3 py-2.5 font-medium hover:bg-bg">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
