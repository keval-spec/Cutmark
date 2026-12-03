"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { CatalogDivision } from "@/lib/catalog/queries";
import type { ProductConfig } from "@/lib/catalog/types";
import type { Tier } from "@/lib/pricing";
import { encodeConfig } from "@/lib/catalog/config-url";
import { ProductConfigurator, PricePanel } from "@/components/catalog/product-configurator";
import { ProductMockup } from "@/components/catalog/product-mockup";
import { useLiveDesign } from "@/components/catalog/use-live-design";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** The public instant-price calculator (PRD §03, §12). */
export function HomeCalculator({
  divisions,
  globalTiers,
  taxRateBps,
}: {
  divisions: CatalogDivision[];
  globalTiers: Tier[];
  taxRateBps: number;
}) {
  const all = divisions.flatMap((d) => d.products);
  const [slug, setSlug] = useState(all[0]?.slug);
  const product = all.find((p) => p.slug === slug) ?? all[0];
  const [configs, setConfigs] = useState<Record<string, ProductConfig>>({});
  const config = configs[product.slug] ?? product.params.defaultConfig;
  const setConfig = (c: ProductConfig) => setConfigs((m) => ({ ...m, [product.slug]: c }));
  const doc = useLiveDesign(product.templates[0]?.layout, config, product.art);
  const activeDivision = divisions.find((d) => d.products.some((p) => p.slug === product.slug));

  return (
    <div className="overflow-hidden rounded-[32px] border border-border bg-surface">
      <div className="flex gap-2 overflow-x-auto border-b border-border p-3" role="tablist" aria-label="Product family">
        {divisions.map((d) => (
          <button
            key={d.slug}
            role="tab"
            aria-selected={activeDivision?.slug === d.slug}
            onClick={() => setSlug(d.products[0].slug)}
            className={cn(
              "shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors",
              activeDivision?.slug === d.slug ? "bg-ink text-white" : "text-muted hover:bg-surface-2 hover:text-ink",
            )}
          >
            {d.name}
          </button>
        ))}
      </div>
      <div className="grid gap-8 p-5 sm:p-8 lg:grid-cols-[1.1fr_1fr]">
        <div>
          {activeDivision && activeDivision.products.length > 1 && (
            <div className="mb-6 flex flex-wrap gap-2">
              {activeDivision.products.map((p) => (
                <button
                  key={p.slug}
                  onClick={() => setSlug(p.slug)}
                  className={cn(
                    "rounded-xl border px-3 py-2 text-sm font-semibold transition-colors",
                    p.slug === product.slug ? "border-accent bg-accent-soft text-accent" : "border-border hover:border-ink",
                  )}
                >
                  {p.name}
                </button>
              ))}
            </div>
          )}
          <ProductConfigurator compact product={product} globalTiers={globalTiers} taxRateBps={taxRateBps} config={config} onChange={setConfig} />
        </div>
        <div className="flex flex-col gap-4">
          {doc && (
            <ProductMockup doc={doc} productSlug={product.slug} className="aspect-[16/10] w-full rounded-3xl" idPrefix="calc" fill={0.66} />
          )}
          <PricePanel dark product={product} globalTiers={globalTiers} taxRateBps={taxRateBps} config={config} onChange={setConfig}>
            <Link href={`/products/${product.slug}?c=${encodeConfig(config)}`} className={buttonClass("primary", "lg", "mt-5 w-full")}>
              Continue with this setup <ArrowRight className="h-4 w-4" />
            </Link>
          </PricePanel>
        </div>
      </div>
    </div>
  );
}
