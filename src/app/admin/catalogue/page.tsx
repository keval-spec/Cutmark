import Link from "next/link";
import { ExternalLink, FileSpreadsheet } from "lucide-react";
import { prisma } from "@/lib/prisma";
import type { ProductParams, ProductPricing, TemplateLayout } from "@/lib/catalog/types";
import { quote } from "@/lib/pricing";
import { getGlobalTiers } from "@/lib/catalog/queries";
import { getSettings } from "@/lib/settings";
import { instantiateTemplate } from "@/lib/catalog/template";
import { formatMoney } from "@/lib/money";
import { DesignArt } from "@/components/catalog/design-art";
import { PricingEditor } from "@/components/admin/pricing-editor";
import { PatchSwitch } from "@/components/admin/toggles";

export const metadata = { title: "Catalogue" };
export const dynamic = "force-dynamic";

export default async function CataloguePage() {
  const [divisions, globalTiers, settings] = await Promise.all([
    prisma.division.findMany({
      orderBy: { sortOrder: "asc" },
      include: {
        products: {
          orderBy: { sortOrder: "asc" },
          include: { volumeTiers: { orderBy: { minQty: "asc" } }, templates: { orderBy: { sortOrder: "asc" } }, _count: { select: { orderItems: true } } },
        },
      },
    }),
    getGlobalTiers(),
    getSettings(),
  ]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold">Catalogue</h1>
        <p className="text-sm text-muted">Six divisions, parameter-driven products. Price changes apply to new quotes immediately — existing orders keep their price snapshots.</p>
        <p className="mt-2 text-xs text-muted">Global volume tiers: {globalTiers.map((t) => `${t.minQty}+ → ${t.discountPct}%`).join(" · ")}</p>
      </header>
      {divisions.map((d) => (
        <section key={d.id} className="space-y-3">
          <h2 className="font-display text-xl font-bold">{d.name} <span className="text-sm font-normal text-muted">· {d.tagline}</span></h2>
          <div className="grid gap-4 xl:grid-cols-2">
            {d.products.map((p) => {
              const params = p.params as unknown as ProductParams;
              const pricing = p.pricing as unknown as ProductPricing;
              let sample = "—";
              try {
                const q = quote({ params, pricing, tiers: p.volumeTiers }, params.defaultConfig, globalTiers, { taxRateBps: settings.taxRateBps });
                sample = `${params.defaultConfig.quantity} × ${params.defaultConfig.widthMm}×${params.defaultConfig.heightMm} mm = ${formatMoney(q.lineTotal)}`;
              } catch {}
              return (
                <article key={p.id} className={`space-y-4 rounded-2xl border bg-surface p-5 ${p.active ? "border-border" : "border-dashed border-border-strong opacity-70"}`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <Link href={`/products/${p.slug}`} target="_blank" className="inline-flex items-center gap-1 font-display text-lg font-bold hover:text-accent">{p.name} <ExternalLink className="h-3.5 w-3.5" /></Link>
                      <p className="text-xs text-muted">
                        {params.size.minWidthMm}–{params.size.maxWidthMm} × {params.size.minHeightMm}–{params.size.maxHeightMm} mm · qty {params.quantity.min}–{params.quantity.max.toLocaleString("en-IN")} · {p._count.orderItems} order lines
                        {p.supportsCsv && <span className="ml-1.5 inline-flex items-center gap-0.5 text-info"><FileSpreadsheet className="h-3 w-3" /> CSV</span>}
                      </p>
                    </div>
                    <div className="flex items-center gap-4 text-xs">
                      <label className="flex items-center gap-2">Featured <PatchSwitch url={`/api/admin/products/${p.id}`} field="featured" value={p.featured} label={`Featured: ${p.name}`} /></label>
                      <label className="flex items-center gap-2">Live <PatchSwitch url={`/api/admin/products/${p.id}`} field="active" value={p.active} label={`Active: ${p.name}`} confirmOff={`Hide ${p.name} from the storefront? Items in carts will be blocked at checkout.`} /></label>
                    </div>
                  </div>
                  <PricingEditor productId={p.id} pricing={pricing} tiers={p.volumeTiers.map((t) => ({ minQty: t.minQty, discountPct: t.discountPct }))} sample={sample} />
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">Templates</span>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {p.templates.map((t) => (
                        <div key={t.id} className="flex items-center gap-2 rounded-xl border border-border bg-bg p-2">
                          <DesignArt doc={instantiateTemplate(t.layout as unknown as TemplateLayout, params.defaultConfig.widthMm, params.defaultConfig.heightMm)} idPrefix={`ct-${t.id}`} className="h-10 w-14 rounded" />
                          <span className="text-xs font-semibold">{t.name}</span>
                          <PatchSwitch url={`/api/admin/templates/${t.id}`} field="active" value={t.active} label={`Template ${t.name}`} />
                        </div>
                      ))}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
