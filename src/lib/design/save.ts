/**
 * Server-side design validation + normalisation. The client is never trusted:
 * configuration, print areas, element bounds, image sources and text fitting
 * are all re-checked / recomputed here before anything is stored.
 */
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { errors } from "@/lib/api";
import type { SessionUser } from "@/lib/authz";
import {
  designDocumentSchema,
  productConfigSchema,
  type DesignDocument,
  type ProductParams,
  type TemplateLayout,
} from "@/lib/catalog/types";
import { validateConfig } from "@/lib/pricing";
import { instantiateTemplate } from "@/lib/catalog/template";
import { validateDocumentBounds } from "@/lib/design/geometry";
import { fitDocument } from "@/lib/text/fit-document";
import { measureServer } from "@/lib/fonts/measure-server";
import { fileUrl, parseFileUrl, storage } from "@/lib/storage";

export const designInputSchema = z.object({
  productId: z.string().min(1),
  templateId: z.string().min(1).nullable().optional(),
  name: z.string().trim().min(1).max(120),
  config: productConfigSchema,
  source: z.enum(["DESIGNER", "UPLOAD"]).default("DESIGNER"),
  data: designDocumentSchema.nullable().optional(),
  uploadKey: z.string().max(300).nullable().optional(),
  uploadName: z.string().max(200).nullable().optional(),
  isSaved: z.boolean().default(true),
});
export type DesignInput = z.infer<typeof designInputSchema>;

const near = (a: number, b: number) => Math.abs(a - b) < 0.05;

export async function prepareDesign(user: SessionUser, input: DesignInput) {
  const product = await prisma.product.findFirst({
    where: { id: input.productId, active: true },
    include: { templates: { where: { active: true }, orderBy: { sortOrder: "asc" } } },
  });
  if (!product) throw errors.badRequest("That product is not available.");

  const params = product.params as unknown as ProductParams;
  const issues = validateConfig(params, input.config);
  if (issues.length) throw errors.badRequest("Invalid configuration.", issues);

  const template = input.templateId
    ? product.templates.find((t) => t.id === input.templateId)
    : product.templates[0];
  if (input.templateId && !template) throw errors.badRequest("Unknown template.");

  const { widthMm, heightMm } = input.config;
  const expectedAreas = template
    ? instantiateTemplate(template.layout as unknown as TemplateLayout, widthMm, heightMm).printAreas
    : [];

  let uploadKey: string | null = null;
  if (input.source === "UPLOAD") {
    if (!input.uploadKey?.startsWith(`${user.id}/artwork/`)) throw errors.badRequest("Upload your artwork first.");
    if (!(await storage().get("uploads", input.uploadKey))) throw errors.badRequest("Uploaded file not found — please upload again.");
    uploadKey = input.uploadKey;
  }

  let doc: DesignDocument | null = input.data ?? null;
  let overflow: string[] = [];
  if (input.source === "DESIGNER" && !doc) throw errors.badRequest("Design data is missing.");

  if (doc) {
    if (!near(doc.widthMm, widthMm) || !near(doc.heightMm, heightMm)) {
      throw errors.badRequest("Design size does not match the configured size.");
    }
    // Print areas come from the template, never from the client.
    if (template) {
      const same =
        doc.printAreas.length === expectedAreas.length &&
        doc.printAreas.every((a, i) => {
          const e = expectedAreas[i];
          return a.id === e.id && near(a.x, e.x) && near(a.y, e.y) && near(a.w, e.w) && near(a.h, e.h) && a.shape === e.shape;
        });
      if (!same) throw errors.badRequest("Print areas do not match the product template.");
      doc = { ...doc, printAreas: expectedAreas };
    }
    const bounds = validateDocumentBounds(doc);
    if (bounds.length) throw errors.badRequest("Some artwork is outside the printable area.", bounds);

    for (const el of doc.elements) {
      if (el.type !== "image") continue;
      const ref = parseFileUrl(el.src);
      const ownUpload = ref?.bucket === "uploads" && ref.key.startsWith(`${user.id}/`);
      const ownArtwork = uploadKey && el.src === fileUrl("uploads", uploadKey);
      if (!ownUpload && !ownArtwork) throw errors.badRequest("Images must be uploaded to your account first.");
    }

    const fitted = fitDocument(doc, measureServer);
    doc = fitted.doc;
    overflow = fitted.overflow;
  }

  return {
    product,
    template: template ?? null,
    overflow,
    data: {
      productId: product.id,
      templateId: template?.id ?? null,
      name: input.name,
      config: input.config,
      data: doc,
      source: input.source,
      uploadPath: uploadKey,
      uploadName: uploadKey ? (input.uploadName ?? uploadKey.split("/").pop() ?? null) : null,
      isSaved: input.isSaved,
    },
  };
}
