import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getCatalog } from "@/lib/catalog/queries";
import { ProductCard } from "@/components/catalog/product-card";
import { PageBanner } from "@/components/site/page-banner";

export const revalidate = 300;
export const metadata: Metadata = { title: "All products" };

export default async function ProductsPage() {
  const { divisions } = await getCatalog();
  return (
    <>
      <PageBanner
        crumbs={[{ label: "Products" }]}
        title="The full catalogue"
        lead="Twelve parameter-driven products across six divisions. Pick one, set your size, and watch the price update."
      >
        <div className="mt-6 flex flex-wrap gap-2">
          {divisions.map((d) => (
            <a key={d.slug} href={`#${d.slug}`} className="rounded-full border border-border-strong bg-surface px-4 py-2 text-sm font-semibold hover:border-ink">
              {d.name}
            </a>
          ))}
        </div>
      </PageBanner>
      <div className="mx-auto max-w-7xl space-y-20 px-4 pt-14 sm:px-6">
        {divisions.map((d) => (
          <section key={d.slug} id={d.slug} className="scroll-mt-32">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                  <span className="h-2 w-2 rounded-full" style={{ background: d.accent ?? "var(--accent)" }} /> Division
                </p>
                <h2 className="mt-1 text-3xl font-bold">{d.name}</h2>
                <p className="mt-1 max-w-2xl text-muted">{d.description}</p>
              </div>
              <Link href={`/products/d/${d.slug}`} className="flex items-center gap-1 text-sm font-semibold text-accent hover:underline">
                Division page <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {d.products.map((p, i) => <ProductCard key={p.slug} product={p} index={i} />)}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
