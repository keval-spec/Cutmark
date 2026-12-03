import Link from "next/link";
import { ArrowUpRight, FileSpreadsheet } from "lucide-react";
import type { ProductCard as Card } from "@/lib/catalog/queries";
import { ProductMockup } from "@/components/catalog/product-mockup";
import { formatMoney } from "@/lib/money";

export function ProductCard({ product, index = 0 }: { product: Card; index?: number }) {
  return (
    <Link
      href={`/products/${product.slug}`}
      className="group cropmarks flex flex-col rounded-3xl border border-border bg-surface p-2.5 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_24px_50px_-28px_rgba(14,15,18,.45)]"
    >
      {product.art && (
        <ProductMockup
          doc={product.art}
          productSlug={product.slug}
          className="aspect-[4/3] w-full rounded-[18px]"
          tilt={index % 2 ? 3 : -3}
          idPrefix={`pc-${product.slug}`}
        />
      )}
      <div className="flex flex-1 flex-col p-3 pt-4">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">{product.division.name}</span>
          {product.supportsCsv && (
            <span className="inline-flex items-center gap-1 rounded-full bg-info-soft px-2 py-0.5 text-[10px] font-bold text-info">
              <FileSpreadsheet className="h-3 w-3" /> CSV
            </span>
          )}
        </div>
        <h3 className="mt-1.5 flex items-start justify-between gap-2 font-display text-lg font-bold leading-snug">
          {product.name}
          <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-muted transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent" />
        </h3>
        <p className="mt-1 text-sm text-muted">{product.summary}</p>
        <p className="mt-auto pt-4 text-sm">
          <span className="font-mono font-semibold text-accent tnum">{formatMoney(product.fromUnit)}</span>
          <span className="text-muted"> each · {product.fromQty.toLocaleString("en-IN")} pcs</span>
        </p>
      </div>
    </Link>
  );
}
