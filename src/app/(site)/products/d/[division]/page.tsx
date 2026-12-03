import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCatalog, getGallery } from "@/lib/catalog/queries";
import { ProductCard } from "@/components/catalog/product-card";
import { GalleryGrid } from "@/components/catalog/gallery-grid";
import { PageBanner } from "@/components/site/page-banner";
import { SectionHeading } from "@/components/ui/eyebrow";

export const revalidate = 300;

type Props = { params: Promise<{ division: string }> };

export async function generateStaticParams() {
  const { divisions } = await getCatalog();
  return divisions.map((d) => ({ division: d.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { division } = await params;
  const { divisions } = await getCatalog();
  const d = divisions.find((x) => x.slug === division);
  return { title: d?.name ?? "Division", description: d?.description };
}

export default async function DivisionPage({ params }: Props) {
  const { division } = await params;
  const [{ divisions }, gallery] = await Promise.all([getCatalog(), getGallery(division)]);
  const d = divisions.find((x) => x.slug === division);
  if (!d) notFound();

  return (
    <>
      <PageBanner crumbs={[{ href: "/products", label: "Products" }, { label: d.name }]} title={d.name} lead={d.description} />
      <div className="mx-auto max-w-7xl px-4 pt-14 sm:px-6">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {d.products.map((p, i) => <ProductCard key={p.slug} product={p} index={i} />)}
        </div>
        {gallery.length > 0 && (
          <section className="mt-20">
            <SectionHeading eyebrow="Recent jobs" title={`${d.name} we've printed`} />
            <div className="mt-8">
              <GalleryGrid items={gallery} filterable={false} />
            </div>
          </section>
        )}
      </div>
    </>
  );
}
