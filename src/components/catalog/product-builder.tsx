"use client";

import { useState } from "react";
import Link from "next/link";
import { Brush, Upload, FileSpreadsheet, Ruler, ShieldCheck, Layers } from "lucide-react";
import type { ClientProduct } from "@/lib/catalog/queries";
import type { DesignDocument, ProductConfig } from "@/lib/catalog/types";
import type { Tier } from "@/lib/pricing";
import { validateConfig } from "@/lib/pricing";
import { encodeConfig } from "@/lib/catalog/config-url";
import { ProductConfigurator, PricePanel, useQuote } from "@/components/catalog/product-configurator";
import { formatMoney } from "@/lib/money";
import { ProductMockup } from "@/components/catalog/product-mockup";
import { useLiveDesign } from "@/components/catalog/use-live-design";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function ProductBuilder({
  product,
  globalTiers,
  taxRateBps,
  initialArt,
  initialConfig,
}: {
  product: ClientProduct;
  globalTiers: Tier[];
  taxRateBps: number;
  initialArt: DesignDocument | null;
  initialConfig?: ProductConfig | null;
}) {
  const [config, setConfig] = useState<ProductConfig>(initialConfig ?? product.params.defaultConfig);
  const [templateIdx, setTemplateIdx] = useState(0);
  const template = product.templates[templateIdx];
  const doc = useLiveDesign(template?.layout, config, templateIdx === 0 ? initialArt : null);
  const valid = validateConfig(product.params, config).length === 0;
  const c = encodeConfig(config);
  const designHref = `/design/${product.slug}?c=${c}${template ? `&t=${template.id}` : ""}`;
  const { quote: live } = useQuote(product, config, globalTiers, taxRateBps);

  return (
    <div className="grid gap-10 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
      {/* Preview */}
      <div className="lg:sticky lg:top-32 lg:self-start">
        <div className="cropmarks overflow-hidden rounded-[28px]">
          {doc && <ProductMockup doc={doc} productSlug={product.slug} className="aspect-[5/4] w-full" fill={0.7} idPrefix="pb" />}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-sm text-muted">
            <Ruler className="h-4 w-4" />
            <span className="font-mono tnum">{config.widthMm} × {config.heightMm} mm</span>
            <span className="text-border-strong">·</span>
            live preview
          </p>
          {product.templates.length > 1 && (
            <div className="flex gap-1.5" role="tablist" aria-label="Templates">
              {product.templates.map((t, i) => (
                <button
                  key={t.id}
                  role="tab"
                  aria-selected={i === templateIdx}
                  onClick={() => setTemplateIdx(i)}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
                    i === templateIdx ? "bg-ink text-white" : "bg-surface-2 text-muted hover:text-ink",
                  )}
                >
                  {t.name}
                </button>
              ))}
            </div>
          )}
        </div>
        <ul className="mt-6 grid grid-cols-3 gap-2 sm:gap-3">
          {[
            { icon: ShieldCheck, t: "Proof before print", d: "Approve a versioned proof first." },
            { icon: Layers, t: `${product.printSpec.bleedMm} mm bleed · ${product.printSpec.dpi} dpi`, d: "Production-ready output." },
            { icon: Ruler, t: "Any size in range", d: "No fixed SKUs — just your size." },
          ].map(({ icon: Icon, t, d }) => (
            <li key={t} className="rounded-2xl border border-border bg-surface p-3 sm:p-4">
              <Icon className="h-5 w-5 text-accent" />
              <p className="mt-2 text-xs font-semibold sm:text-sm">{t}</p>
              <p className="hidden text-xs text-muted sm:block">{d}</p>
            </li>
          ))}
        </ul>
      </div>

      {/* Configure */}
      <div>
        <ProductConfigurator product={product} globalTiers={globalTiers} taxRateBps={taxRateBps} config={config} onChange={setConfig} />
        <div className="mt-8">
          <PricePanel product={product} globalTiers={globalTiers} taxRateBps={taxRateBps} config={config} onChange={setConfig}>
            <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
              <Link
                href={valid ? designHref : "#"}
                aria-disabled={!valid}
                className={buttonClass("primary", "lg", cn("w-full", !valid && "pointer-events-none opacity-50"))}
              >
                <Brush className="h-4 w-4" /> Design online
              </Link>
              <Link
                href={valid ? `${designHref}&mode=upload` : "#"}
                aria-disabled={!valid}
                className={buttonClass("outline", "lg", cn("w-full", !valid && "pointer-events-none opacity-50"))}
              >
                <Upload className="h-4 w-4" /> Upload artwork
              </Link>
            </div>
            {product.supportsCsv && (
              <p className="mt-4 flex gap-2 rounded-2xl bg-info-soft p-3 text-xs text-info">
                <FileSpreadsheet className="h-4 w-4 shrink-0" />
                <span>
                  <strong>Variable data ready.</strong> Upload a CSV in the designer and we generate one fitted file per row —
                  numbers, names and categories.
                </span>
              </p>
            )}
          </PricePanel>
        </div>
      </div>
      {/* Mobile sticky price bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <div>
            <p className="text-[11px] text-muted">{config.quantity.toLocaleString("en-IN")} pcs · GST incl.</p>
            <p key={live?.lineTotal} className="animate-tick font-display text-xl font-bold tnum">{live ? formatMoney(live.lineTotal) : "—"}</p>
          </div>
          <Link href={valid ? designHref : "#"} aria-disabled={!valid} className={buttonClass("primary", "md", cn(!valid && "pointer-events-none opacity-50"))}>
            <Brush className="h-4 w-4" /> Design online
          </Link>
        </div>
      </div>
    </div>
  );
}
