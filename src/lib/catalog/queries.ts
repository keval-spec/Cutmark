/**
 * Catalogue reads for storefront pages. Returns plain, serialisable objects
 * (JSON columns cast to their TypeScript shapes) safe to pass to client components.
 */
import { prisma } from "@/lib/prisma";
import type {
  DesignDocument,
  PrintSpec,
  ProductParams,
  ProductPricing,
  TemplateLayout,
} from "@/lib/catalog/types";
import { quote, type Tier } from "@/lib/pricing";
import { getSettings } from "@/lib/settings";
import { buildDesign } from "@/lib/catalog/build-design";

export interface ClientTemplate {
  id: string;
  name: string;
  layout: TemplateLayout;
}

export interface ClientProduct {
  id: string;
  slug: string;
  name: string;
  summary: string;
  description: string;
  params: ProductParams;
  pricing: ProductPricing;
  printSpec: PrintSpec;
  tiers: Tier[];
  supportsCsv: boolean;
  featured: boolean;
  division: { slug: string; name: string; accent: string | null };
  templates: ClientTemplate[];
}

export interface ProductCard extends ClientProduct {
  /** Default-config unit price, tax-inclusive, after volume discount. */
  fromUnit: number;
  fromQty: number;
  art: DesignDocument | null;
}

const productInclude = {
  division: { select: { slug: true, name: true, accent: true } },
  volumeTiers: { select: { minQty: true, discountPct: true }, orderBy: { minQty: "asc" as const } },
  templates: { where: { active: true }, orderBy: { sortOrder: "asc" as const }, select: { id: true, name: true, layout: true } },
};

type ProductRow = Awaited<ReturnType<typeof prisma.product.findFirstOrThrow<{ include: typeof productInclude }>>>;

function toClient(p: ProductRow): ClientProduct {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    summary: p.summary,
    description: p.description,
    params: p.params as unknown as ProductParams,
    pricing: p.pricing as unknown as ProductPricing,
    printSpec: p.printSpec as unknown as PrintSpec,
    tiers: p.volumeTiers,
    supportsCsv: p.supportsCsv,
    featured: p.featured,
    division: p.division,
    templates: p.templates.map((t) => ({ id: t.id, name: t.name, layout: t.layout as unknown as TemplateLayout })),
  };
}

export async function getGlobalTiers(): Promise<Tier[]> {
  return prisma.volumeTier.findMany({
    where: { productId: null },
    select: { minQty: true, discountPct: true },
    orderBy: { minQty: "asc" },
  });
}

/** Default template rendered at the default size — used as product artwork. */
export function defaultArt(p: ClientProduct): DesignDocument | null {
  const t = p.templates[0];
  if (!t) return null;
  const c = p.params.defaultConfig;
  return buildDesign(t.layout, c.widthMm, c.heightMm);
}

function toCard(p: ClientProduct, globalTiers: Tier[], taxRateBps: number): ProductCard {
  const q = quote(
    { params: p.params, pricing: p.pricing, tiers: p.tiers },
    p.params.defaultConfig,
    globalTiers,
    { taxRateBps },
  );
  return { ...p, fromUnit: q.unitPrice, fromQty: q.quantity, art: defaultArt(p) };
}

export async function getCatalog() {
  const [divisions, globalTiers, settings] = await Promise.all([
    prisma.division.findMany({
      where: { active: true },
      orderBy: { sortOrder: "asc" },
      include: {
        products: { where: { active: true }, orderBy: { sortOrder: "asc" }, include: productInclude },
      },
    }),
    getGlobalTiers(),
    getSettings(),
  ]);
  return {
    globalTiers,
    taxRateBps: settings.taxRateBps,
    divisions: divisions.map((d) => ({
      id: d.id,
      slug: d.slug,
      name: d.name,
      tagline: d.tagline,
      description: d.description,
      accent: d.accent,
      products: d.products.map((p) => toCard(toClient(p), globalTiers, settings.taxRateBps)),
    })),
  };
}

export type CatalogDivision = Awaited<ReturnType<typeof getCatalog>>["divisions"][number];

export async function getProductBySlug(slug: string) {
  const p = await prisma.product.findFirst({ where: { slug, active: true }, include: productInclude });
  return p ? toClient(p) : null;
}

export async function getGallery(divisionSlug?: string, take?: number) {
  const items = await prisma.galleryItem.findMany({
    where: divisionSlug ? { division: { slug: divisionSlug } } : undefined,
    include: {
      division: { select: { slug: true, name: true } },
      product: { select: { slug: true, name: true } },
    },
    orderBy: [{ division: { sortOrder: "asc" } }, { sortOrder: "asc" }],
    take,
  });
  return items.map((g) => ({
    id: g.id,
    title: g.title,
    caption: g.caption,
    image: g.image,
    design: g.design as unknown as DesignDocument | null,
    division: g.division,
    product: g.product,
  }));
}

export type GalleryEntry = Awaited<ReturnType<typeof getGallery>>[number];
