import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getGlobalTiers, getProductBySlug, defaultArt } from "@/lib/catalog/queries";
import { getSettings } from "@/lib/settings";
import { decodeConfig } from "@/lib/catalog/config-url";
import { validateConfig } from "@/lib/pricing";
import { ProductBuilder } from "@/components/catalog/product-builder";
import { PageBanner } from "@/components/site/page-banner";
import { Badge } from "@/components/ui/badge";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ c?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  return { title: p?.name ?? "Product", description: p?.summary };
}

export default async function ProductPage({ params, searchParams }: Props) {
  const [{ slug }, { c }] = await Promise.all([params, searchParams]);
  const [product, globalTiers, settings] = await Promise.all([getProductBySlug(slug), getGlobalTiers(), getSettings()]);
  if (!product) notFound();

  // Deep-linked config (from the home calculator / reorder) — ignored if invalid.
  const linked = decodeConfig(c);
  const initialConfig = linked && validateConfig(product.params, linked).length === 0 ? linked : null;
  const { printSpec, params: pp } = product;

  return (
    <>
      <PageBanner
        crumbs={[
          { href: "/products", label: "Products" },
          { href: `/products/d/${product.division.slug}`, label: product.division.name },
          { label: product.name },
        ]}
        title={product.name}
        lead={product.summary}
      >
        <div className="mt-4 flex flex-wrap gap-2">
          {product.supportsCsv && <Badge tone="info">CSV variable data</Badge>}
          <Badge tone="dark">{pp.size.mode === "custom" ? "Custom sizes" : `${pp.size.presets.length} standard sizes`}</Badge>
          <Badge>{pp.optionGroups.map((g) => g.label).join(" · ")}</Badge>
        </div>
      </PageBanner>
      <div className="mx-auto max-w-7xl px-4 pt-12 sm:px-6">
        <ProductBuilder
          product={product}
          globalTiers={globalTiers}
          taxRateBps={settings.taxRateBps}
          initialArt={defaultArt(product)}
          initialConfig={initialConfig}
        />

        <section className="mt-20 grid gap-10 border-t border-border pt-12 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <h2 className="text-2xl font-bold">About this product</h2>
            <p className="mt-3 text-muted">{product.description}</p>
            <h3 className="mt-8 text-lg font-bold">Materials & options</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {pp.optionGroups.map((g) => (
                <div key={g.id} className="rounded-2xl border border-border bg-surface p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">{g.label}</p>
                  <ul className="mt-2 space-y-1.5 text-sm">
                    {g.choices.map((ch) => (
                      <li key={ch.id}>
                        <span className="font-medium">{ch.label}</span>
                        {ch.description && <span className="text-muted"> — {ch.description}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
          <div>
            <h2 className="text-2xl font-bold">Print specification</h2>
            <dl className="mt-4 divide-y divide-border rounded-2xl border border-border bg-surface text-sm">
              {[
                ["Size range", pp.size.mode === "custom" ? `${pp.size.minWidthMm}–${pp.size.maxWidthMm} × ${pp.size.minHeightMm}–${pp.size.maxHeightMm} mm` : pp.size.presets.map((s) => s.label).join(", ")],
                ["Bleed", `${printSpec.bleedMm} mm`],
                ["Safe margin", `${printSpec.safeMm} mm`],
                ["Resolution", `${printSpec.dpi} dpi`],
                ["Quantity", `${pp.quantity.min.toLocaleString("en-IN")} – ${pp.quantity.max.toLocaleString("en-IN")}`],
                ["Artwork", "Design online, or upload PDF · SVG · AI · PNG"],
                ["Output", "Print-ready PDF + PNG per order"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-6 px-4 py-3">
                  <dt className="text-muted">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </div>
    </>
  );
}
