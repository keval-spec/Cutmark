/**
 * Validation for studio-issued proofs. A proof is either a re-rendered design
 * (optionally with text edits by the studio) or an uploaded preview file.
 */
import { z } from "zod";
import { errors } from "@/lib/api";
import { designDocumentSchema, type DesignDocument } from "@/lib/catalog/types";
import { validateDocumentBounds } from "@/lib/design/geometry";
import { fitDocument } from "@/lib/text/fit-document";
import { measureServer } from "@/lib/fonts/measure-server";
import { storage } from "@/lib/storage";

export const issueProofSchema = z
  .object({
    designSnapshot: designDocumentSchema.nullable().optional(),
    previewKey: z.string().max(300).nullable().optional(),
    note: z.string().trim().max(1000).optional().nullable(),
  })
  .refine((v) => !!v.designSnapshot || !!v.previewKey, { message: "Provide artwork or a preview file." });

/**
 * Re-fit text on the server and make sure nothing escapes its print area.
 * Images may only reuse sources that were already in the customer's artwork.
 */
export function checkProofDocument(doc: DesignDocument, allowedImageSrcs: Set<string>): DesignDocument {
  for (const el of doc.elements) {
    if (el.type === "image" && !allowedImageSrcs.has(el.src)) throw errors.badRequest("Proof images must come from the customer's artwork.");
  }
  const fitted = fitDocument(doc, measureServer);
  const bounds = validateDocumentBounds(fitted.doc);
  if (bounds.length) throw errors.badRequest("The proof artwork is outside the print area.", bounds);
  if (fitted.overflow.length) throw errors.badRequest("Some text is too long to fit — shorten it.");
  return fitted.doc;
}

export async function checkPreviewKey(orderId: string, key: string) {
  if (!key.startsWith(`${orderId}/`) || key.includes("..")) throw errors.badRequest("Upload the proof for this order.");
  if (!(await storage().get("proofs", key))) throw errors.badRequest("Proof file not found — upload it again.");
}

export function imageSrcs(doc: DesignDocument | null | undefined): string[] {
  return (doc?.elements ?? []).flatMap((e) => (e.type === "image" ? [e.src] : []));
}
