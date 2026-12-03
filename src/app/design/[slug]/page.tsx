import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/authz";
import { getGlobalTiers, getProductBySlug } from "@/lib/catalog/queries";
import { getSettings } from "@/lib/settings";
import { decodeConfig } from "@/lib/catalog/config-url";
import { validateConfig } from "@/lib/pricing";
import { buildDesign } from "@/lib/catalog/build-design";
import { designDocumentSchema, productConfigSchema, type DesignDocument } from "@/lib/catalog/types";
import { fileUrl, mimeFor } from "@/lib/storage";
import { Designer } from "@/components/designer/designer";

export const metadata: Metadata = { title: "Designer" };

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ c?: string; t?: string; mode?: string; d?: string }>;
};

export default async function DesignPage({ params, searchParams }: Props) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const user = await getSessionUser();
  if (!user) {
    const qs = new URLSearchParams(Object.entries(sp).filter(([, v]) => typeof v === "string") as [string, string][]).toString();
    redirect(`/login?next=${encodeURIComponent(`/design/${slug}${qs ? `?${qs}` : ""}`)}`);
  }

  const [product, globalTiers, settings] = await Promise.all([getProductBySlug(slug), getGlobalTiers(), getSettings()]);
  if (!product) notFound();

  // Editing an existing saved design.
  if (sp.d) {
    const design = await prisma.design.findFirst({ where: { id: sp.d, userId: user.id, productId: product.id } });
    if (!design) notFound();
    const config = productConfigSchema.parse(design.config);
    const parsed = designDocumentSchema.safeParse(design.data);
    const template = product.templates.find((t) => t.id === design.templateId) ?? product.templates[0];
    const doc: DesignDocument = parsed.success
      ? parsed.data
      : buildDesign(template.layout, config.widthMm, config.heightMm);
    return (
      <Designer
        product={product}
        config={config}
        templateId={template?.id ?? null}
        initialDoc={design.source === "UPLOAD" && !parsed.success ? { ...doc, elements: [] } : doc}
        initialMode={design.source === "UPLOAD" ? "upload" : "design"}
        existing={{
          id: design.id,
          name: design.name,
          upload: design.uploadPath
            ? { key: design.uploadPath, fileUrl: fileUrl("uploads", design.uploadPath), contentType: mimeFor(design.uploadPath), name: design.uploadName ?? "artwork" }
            : null,
        }}
        globalTiers={globalTiers}
        taxRateBps={settings.taxRateBps}
      />
    );
  }

  const linked = decodeConfig(sp.c);
  const config = linked && validateConfig(product.params, linked).length === 0 ? linked : product.params.defaultConfig;
  const template = product.templates.find((t) => t.id === sp.t) ?? product.templates[0];
  if (!template) notFound();
  const initialDoc = buildDesign(template.layout, config.widthMm, config.heightMm);

  return (
    <Designer
      product={product}
      config={config}
      templateId={template.id}
      initialDoc={sp.mode === "upload" ? { ...initialDoc, elements: [], background: "#FFFFFF" } : initialDoc}
      initialMode={sp.mode === "upload" ? "upload" : "design"}
      existing={null}
      globalTiers={globalTiers}
      taxRateBps={settings.taxRateBps}
    />
  );
}
