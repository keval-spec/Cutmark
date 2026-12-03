"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronDown, LayoutGrid, ArrowRight } from "lucide-react";
import type { NavDivision } from "@/lib/catalog/nav";
import { cn } from "@/lib/utils";

/** "All products" mega menu (template's category dropdown). */
export function ProductsMenu({ nav }: { nav: NavDivision[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  // Close on navigation by tracking the path we opened on.
  const [openedAt, setOpenedAt] = useState(pathname);
  if (open && openedAt !== pathname) {
    setOpen(false);
    setOpenedAt(pathname);
  }

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative hidden md:block">
      <button
        onClick={() => {
          setOpen((o) => !o);
          setOpenedAt(pathname);
        }}
        aria-expanded={open}
        aria-haspopup="true"
        className={cn(
          "flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors",
          open ? "border-ink bg-ink text-white" : "border-border-strong hover:border-ink",
        )}
      >
        <LayoutGrid className={cn("h-4 w-4", open ? "text-accent" : "text-accent")} />
        All products
        <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="animate-rise absolute left-0 top-[calc(100%+12px)] z-50 grid w-[min(860px,calc(100vw-3rem))] grid-cols-3 gap-1 rounded-3xl border border-border bg-surface p-3 shadow-2xl">
          {nav.map((d) => (
            <div key={d.slug} className="rounded-2xl p-3 transition-colors hover:bg-bg">
              <Link href={`/products/d/${d.slug}`} className="group flex items-center gap-2 font-display font-bold">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.accent ?? "var(--accent)" }} />
                {d.name}
                <ArrowRight className="h-3.5 w-3.5 -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
              </Link>
              <p className="mt-1 text-xs text-muted">{d.tagline}</p>
              <ul className="mt-2 space-y-1">
                {d.products.map((p) => (
                  <li key={p.slug}>
                    <Link href={`/products/${p.slug}`} className="text-sm text-ink/75 hover:text-accent">
                      {p.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <Link
            href="/products"
            className="col-span-3 mt-1 flex items-center justify-between rounded-2xl bg-ink px-5 py-3 text-sm font-semibold text-white hover:bg-ink-2"
          >
            Browse the full catalogue <ArrowRight className="h-4 w-4 text-accent" />
          </Link>
        </div>
      )}
    </div>
  );
}
