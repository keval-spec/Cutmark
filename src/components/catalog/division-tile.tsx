import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { CatalogDivision } from "@/lib/catalog/queries";
import { ProductMockup } from "@/components/catalog/product-mockup";
import { formatMoney } from "@/lib/money";

/** Equal-weight division tile for the product hub (PRD §12). */
export function DivisionTile({ division, index }: { division: CatalogDivision; index: number }) {
  const lead = division.products[0];
  const from = Math.min(...division.products.map((p) => p.fromUnit));
  return (
    <Link
      href={`/products/d/${division.slug}`}
      className="group cropmarks relative flex flex-col overflow-hidden rounded-3xl border border-border bg-surface transition-all duration-300 hover:-translate-y-1 hover:border-ink/30 hover:shadow-[0_24px_50px_-28px_rgba(14,15,18,.45)]"
    >
      {lead?.art && (
        <ProductMockup
          doc={lead.art}
          productSlug={lead.slug}
          className="aspect-[16/10] w-full"
          tilt={index % 2 ? 4 : -4}
          idPrefix={`dt-${division.slug}`}
          fill={0.66}
        />
      )}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs text-muted">0{index + 1}</span>
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: division.accent ?? "var(--accent)" }} />
        </div>
        <h3 className="mt-2 font-display text-xl font-bold">{division.name}</h3>
        <p className="mt-1 text-sm text-muted">{division.tagline}</p>
        <div className="mt-auto flex items-end justify-between pt-5">
          <p className="text-xs text-muted">
            {division.products.length} products · from{" "}
            <span className="font-mono font-semibold text-ink tnum">{formatMoney(from)}</span>
          </p>
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-2 transition-colors group-hover:bg-accent group-hover:text-white">
            <ArrowRight className="h-4 w-4" />
          </span>
        </div>
      </div>
    </Link>
  );
}
