/**
 * Print-file generation for an order (PRD §07).
 *
 * - Only runs past the approval gate (every item's latest proof APPROVED).
 * - Renders from the APPROVED proof snapshot, never the editable design, so
 *   what the customer approved is exactly what prints.
 * - Naming: OrderID_ProductType_Date_Output, e.g.
 *     CM-001043_RaceBibs_20261203_Print.pdf
 *     CM-001043_RaceBibs_20261203_Print-300dpi.png
 *     CM-001043_RaceBibs_20261203_AllRows.pdf      (CSV jobs, one page per row)
 *     CM-001043_RaceBibs_20261203_Rows.zip         (CSV jobs, one PDF per row)
 *   Multi-item orders add the line number: CM-001043-2_…
 * - Stored under print-files/<order number>/.
 */
import JSZip from "jszip";
import Papa from "papaparse";
import { ActivityType, PrintFileKind, ProofStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { errors } from "@/lib/api";
import type { SessionUser } from "@/lib/authz";
import { designDocumentSchema, type DesignDocument } from "@/lib/catalog/types";
import { fillPlaceholders, fitDocument } from "@/lib/text/fit-document";
import { measureServer } from "@/lib/fonts/measure-server";
import { isProductionUnlocked } from "@/lib/orders/pipeline";
import { storage, mimeFor } from "@/lib/storage";
import { addDesignPage, createPdf, renderPdf, renderPng, type PrintSpecLite } from "@/lib/print/render";

export function productTypeSlug(name: string) {
  return name
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join("")
    .slice(0, 40);
}

export function datePart(d: Date) {
  return d.toISOString().slice(0, 10).replace(/-/g, "");
}

export function printFileName(orderNumber: string, line: number | null, productName: string, date: Date, output: string, ext: string) {
  const id = line ? `${orderNumber}-${line}` : orderNumber;
  return `${id}_${productTypeSlug(productName)}_${datePart(date)}_${output}.${ext}`;
}

async function readCsvRows(key: string): Promise<Record<string, string>[]> {
  const file = await storage().get("uploads", key);
  if (!file) throw errors.conflict("The CSV for this item is missing from storage.");
  const parsed = Papa.parse<Record<string, string>>(file.data.toString("utf8"), { header: true, skipEmptyLines: "greedy", transformHeader: (h) => h.trim() });
  return parsed.data;
}

export interface GeneratedFile {
  kind: PrintFileKind;
  fileName: string;
  path: string;
  sizeBytes: number;
  rowIndex?: number | null;
}

/** Generate (or regenerate) all print files for an order. */
export async function generatePrintFiles(orderId: string, actor: SessionUser) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: {
        orderBy: { createdAt: "asc" },
        include: {
          product: { select: { printSpec: true } },
          design: { select: { source: true, uploadPath: true, uploadName: true } },
          proofs: { where: { status: ProofStatus.APPROVED }, orderBy: { version: "desc" }, take: 1 },
          printFiles: true,
        },
      },
    },
  });
  if (!order) throw errors.notFound("Order");
  if (!(await isProductionUnlocked(order.id))) {
    throw errors.conflict("Approval gate: print files unlock once every proof is approved.");
  }

  const started = Date.now();
  const multi = order.items.length > 1;
  const date = new Date();
  const store = storage();
  const results: { itemId: string; files: GeneratedFile[]; warnings: string[] }[] = [];

  for (const [i, item] of order.items.entries()) {
    const line = multi ? i + 1 : null;
    const spec = item.product.printSpec as unknown as PrintSpecLite;
    const proof = item.proofs[0];
    const files: GeneratedFile[] = [];
    const warnings: string[] = [];
    const name = (output: string, ext: string) => printFileName(order.number, line, item.productName, date, output, ext);
    const put = async (fileName: string, data: Buffer, kind: PrintFileKind, rowIndex: number | null = null) => {
      const key = `${order.number}/${fileName}`;
      await store.put("print-files", key, data, mimeFor(fileName));
      files.push({ kind, fileName, path: key, sizeBytes: data.length, rowIndex });
    };

    const parsed = designDocumentSchema.safeParse(proof?.designSnapshot);
    const approved: DesignDocument | null = parsed.success && parsed.data.elements.length ? parsed.data : null;

    if (approved && item.csvPath) {
      // Variable data: one fitted page per CSV row.
      const mapping = (item.csvMapping as Record<string, string>) ?? {};
      const rows = (await readCsvRows(item.csvPath)).slice(0, item.csvRows ?? undefined);
      const docs = rows.map((r) => {
        const values = Object.fromEntries(Object.entries(mapping).filter(([, c]) => c).map(([k, c]) => [k, r[c] ?? ""]));
        const fitted = fitDocument(fillPlaceholders(approved, values), measureServer);
        return { doc: fitted.doc, overflow: fitted.overflow.length > 0 };
      });
      const over = docs.map((d, idx) => (d.overflow ? idx + 1 : 0)).filter(Boolean);
      if (over.length) warnings.push(`Rows ${over.slice(0, 10).join(", ")}${over.length > 10 ? "…" : ""} hit the minimum text size — check before printing.`);

      await put(name("AllRows", "pdf"), await renderPdf(docs.map((d) => d.doc), spec, `${order.number} ${item.productName} — all rows`), PrintFileKind.PDF);

      const zip = new JSZip();
      const pad = String(docs.length).length;
      for (const [idx, d] of docs.entries()) {
        const pdf = await createPdf(`${order.number} row ${idx + 1}`);
        await addDesignPage(pdf, d.doc, spec);
        zip.file(name(`Row${String(idx + 1).padStart(Math.max(3, pad), "0")}`, "pdf"), await pdf.save());
      }
      await put(name("Rows", "zip"), await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }), PrintFileKind.ZIP);

      const preview = await renderPng(docs[0]?.doc ?? approved, spec);
      await put(name(`Row001-${preview.dpi}dpi`, "png"), preview.png, PrintFileKind.PNG, 0);
      if (preview.dpi < spec.dpi) warnings.push(`PNG preview reduced to ${preview.dpi} dpi (item is very large).`);
    } else if (approved) {
      await put(name("Print", "pdf"), await renderPdf([approved], spec, `${order.number} ${item.productName}`), PrintFileKind.PDF);
      const png = await renderPng(approved, spec);
      await put(name(`Print-${png.dpi}dpi`, "png"), png.png, PrintFileKind.PNG);
      if (png.dpi < spec.dpi) warnings.push(`PNG reduced to ${png.dpi} dpi (item is very large).`);
    }

    // Customer-supplied artwork (PDF / AI): ship the original file, renamed.
    if (item.design?.source === "UPLOAD" && item.design.uploadPath) {
      const original = await store.get("uploads", item.design.uploadPath);
      if (original) {
        const ext = item.design.uploadPath.split(".").pop() ?? "pdf";
        await put(name("CustomerArtwork", ext), original.data, ext === "png" ? PrintFileKind.PNG : PrintFileKind.PDF);
      } else warnings.push("Customer artwork file is missing from storage.");
    }
    // Studio-prepared proof file (when there is no renderable design).
    if (!approved && proof?.previewPath) {
      const preview = await store.get("proofs", proof.previewPath);
      if (preview) {
        const ext = proof.previewPath.split(".").pop() ?? "pdf";
        await put(name(`ApprovedProof-v${proof.version}`, ext), preview.data, ext === "pdf" ? PrintFileKind.PDF : PrintFileKind.PNG);
      }
    }
    if (!files.length) warnings.push("Nothing to generate for this item.");

    // Replace previous generation (remove stale objects that weren't overwritten).
    const stale = item.printFiles.map((f) => f.path).filter((p) => !files.some((f) => f.path === p));
    if (stale.length) await store.remove("print-files", stale);
    await prisma.$transaction([
      prisma.printFile.deleteMany({ where: { orderItemId: item.id } }),
      prisma.printFile.createMany({ data: files.map((f) => ({ orderItemId: item.id, kind: f.kind, fileName: f.fileName, path: f.path, sizeBytes: f.sizeBytes, rowIndex: f.rowIndex ?? null })) }),
    ]);
    results.push({ itemId: item.id, files, warnings });
  }

  const total = results.reduce((n, r) => n + r.files.length, 0);
  await prisma.activity.create({
    data: {
      orderId: order.id,
      actorId: actor.id,
      type: ActivityType.FILES_GENERATED,
      message: `Generated ${total} print file${total === 1 ? "" : "s"} in ${((Date.now() - started) / 1000).toFixed(1)} s`,
    },
  });
  return { results, ms: Date.now() - started };
}

/** Bundle every print file of an order into one ZIP for download. */
export async function zipOrderFiles(orderId: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { items: { include: { printFiles: true } } } });
  if (!order) throw errors.notFound("Order");
  const files = order.items.flatMap((i) => i.printFiles);
  if (!files.length) throw errors.conflict("Generate the print files first.");
  const zip = new JSZip();
  for (const f of files) {
    const data = await storage().get("print-files", f.path);
    if (data) zip.file(f.fileName, data.data);
  }
  const name = `${order.number}_PrintFiles_${datePart(new Date())}.zip`;
  const data = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
  // Store the bundle so production can serve it via a signed URL (no 4.5 MB response limit).
  const key = `${order.number}/_bundle/${name}`;
  await storage().put("print-files", key, data, "application/zip");
  return { name, data, signedUrl: await storage().signedDownloadUrl("print-files", key, { download: name }) };
}
