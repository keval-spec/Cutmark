"use client";

import { useState } from "react";
import Link from "next/link";
import type { GalleryEntry } from "@/lib/catalog/queries";
import { ProductMockup } from "@/components/catalog/product-mockup";
import { cn } from "@/lib/utils";

export function GalleryGrid({
  items,
  divisions,
  filterable = true,
}: {
  items: GalleryEntry[];
  divisions?: { slug: string; name: string }[];
  filterable?: boolean;
}) {
  const [filter, setFilter] = useState<string | null>(null);
  const shown = filter ? items.filter((i) => i.division.slug === filter) : items;
  return (
    <div>
      {filterable && divisions && (
        <div className="mb-8 flex flex-wrap gap-2" role="tablist" aria-label="Filter by product family">
          {[{ slug: null as string | null, name: "All work" }, ...divisions].map((d) => (
            <button
              key={d.slug ?? "all"}
              role="tab"
              aria-selected={filter === d.slug}
              onClick={() => setFilter(d.slug)}
              className={cn(
                "rounded-full border px-4 py-2 text-sm font-semibold transition-colors",
                filter === d.slug ? "border-accent bg-accent text-white" : "border-border-strong bg-surface hover:border-ink",
              )}
            >
              {d.name}
            </button>
          ))}
        </div>
      )}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((g, i) => (
          <figure key={g.id} className="group animate-rise overflow-hidden rounded-3xl border border-border bg-surface" style={{ animationDelay: `${(i % 6) * 50}ms` }}>
            {g.design && (
              <ProductMockup
                doc={g.design}
                productSlug={g.product?.slug}
                className="aspect-[4/3] w-full"
                tilt={i % 3 === 0 ? -3 : i % 3 === 1 ? 2 : -1}
                idPrefix={`gal-${g.id}`}
                dark={i % 5 === 2}
              />
            )}
            <figcaption className="flex items-start justify-between gap-3 p-5">
              <div>
                <p className="font-display font-bold">{g.title}</p>
                <p className="mt-0.5 text-sm text-muted">{g.caption}</p>
              </div>
              {g.product && (
                <Link href={`/products/${g.product.slug}`} className="shrink-0 rounded-full bg-surface-2 px-3 py-1.5 text-xs font-semibold hover:bg-accent hover:text-white">
                  Make one
                </Link>
              )}
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
