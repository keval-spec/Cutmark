import type { Metadata } from "next";
import { getCatalog, getGallery } from "@/lib/catalog/queries";
import { GalleryGrid } from "@/components/catalog/gallery-grid";
import { PageBanner } from "@/components/site/page-banner";

export const revalidate = 300;
export const metadata: Metadata = { title: "Work gallery" };

export default async function GalleryPage() {
  const [{ divisions }, items] = await Promise.all([getCatalog(), getGallery()]);
  return (
    <>
      <PageBanner
        crumbs={[{ label: "Gallery" }]}
        title="Real work, by product family"
        lead="Every piece below is rendered by the same engine that produces our proofs and print files — what you approve is what we print."
      />
      <div className="mx-auto max-w-7xl px-4 pt-12 sm:px-6">
        <GalleryGrid items={items} divisions={divisions.map((d) => ({ slug: d.slug, name: d.name }))} />
      </div>
    </>
  );
}
