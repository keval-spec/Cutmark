/**
 * Print-ready output from a DesignDocument (PRD §07).
 *
 *  - PDF: true vector output. Shapes are PDF paths and text is converted to
 *    outlines (glyph paths from the same TTFs used for fitting — the prepress
 *    norm, so no font substitution can happen at the printer). Every element
 *    is clipped to its print area. Page = trim + bleed, with TrimBox /
 *    BleedBox set so RIP software knows where to cut.
 *  - PNG: rasterised from the exact SVG the customer approved, at 300 dpi.
 *
 * Geometry mirrors lib/render/design-svg.ts line-for-line (baseline, anchor,
 * tracking) so the PDF matches the proof.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { Resvg } from "@resvg/resvg-js";
import {
  PDFDocument,
  PDFImage,
  PDFPage,
  rgb,
  pushGraphicsState,
  popGraphicsState,
  concatTransformationMatrix,
  moveTo,
  lineTo,
  closePath,
  appendBezierCurve,
  clip,
  endPath,
  fill,
  setFillingRgbColor,
  type PDFOperator,
} from "pdf-lib";
import type { DesignDocument, DesignElement, PrintArea } from "@/lib/catalog/types";
import { PT_TO_MM } from "@/lib/catalog/template";
import { getFont, LINE_HEIGHT, DESIGN_FONTS } from "@/lib/fonts/registry";
import { fontFilePath, loadServerFont, measureServer } from "@/lib/fonts/measure-server";
import { splitLines } from "@/lib/text/fit";
import { designToSvg } from "@/lib/render/design-svg";
import { parseFileUrl, storage } from "@/lib/storage";

export const MM_TO_PT = 72 / 25.4;
/** Hard cap on raster output so huge items stay inside serverless memory. */
const MAX_PNG_SIDE = 8000;

export interface PrintSpecLite {
  bleedMm: number;
  dpi: number;
}

// ─── Image resolution ───────────────────────────────────────────────────────

type ImageBytes = { data: Buffer; mime: string };

/** Load the bytes behind an element's src (our storage or /public). Remote URLs are never fetched. */
export async function loadImage(src: string): Promise<ImageBytes | null> {
  const ref = parseFileUrl(src);
  if (ref) {
    const file = await storage().get(ref.bucket, ref.key);
    return file ? { data: file.data, mime: file.contentType } : null;
  }
  if (src.startsWith("/") && !src.includes("..")) {
    try {
      const data = await fs.readFile(path.join(process.cwd(), "public", src));
      const ext = path.extname(src).toLowerCase();
      const mime = ext === ".svg" ? "image/svg+xml" : ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
      return { data, mime };
    } catch {
      return null;
    }
  }
  const m = /^data:(image\/[a-z+]+);base64,(.+)$/.exec(src);
  return m ? { data: Buffer.from(m[2], "base64"), mime: m[1] } : null;
}

/** Inline every image as a data URI so the renderer never needs network / cookies. */
async function inlineImages(doc: DesignDocument): Promise<DesignDocument> {
  const elements = await Promise.all(
    doc.elements.map(async (el) => {
      if (el.type !== "image" || el.src.startsWith("data:")) return el;
      const img = await loadImage(el.src);
      return img ? { ...el, src: `data:${img.mime};base64,${img.data.toString("base64")}` } : { ...el, src: "" };
    }),
  );
  return { ...doc, elements };
}

/** Rasterise any supported image (png/jpg/webp/svg) to PNG at the size it prints. */
function rasterise(img: ImageBytes, wMm: number, hMm: number, dpi: number): Buffer {
  const wPx = Math.max(1, Math.min(MAX_PNG_SIDE, Math.round((wMm / 25.4) * dpi)));
  const hPx = Math.max(1, Math.min(MAX_PNG_SIDE, Math.round((hMm / 25.4) * dpi)));
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${wPx}" height="${hPx}" viewBox="0 0 ${wPx} ${hPx}">` +
    `<image href="data:${img.mime};base64,${img.data.toString("base64")}" width="${wPx}" height="${hPx}" preserveAspectRatio="xMidYMid meet"/></svg>`;
  return new Resvg(svg, { fitTo: { mode: "original" } }).render().asPng();
}

// ─── PNG ────────────────────────────────────────────────────────────────────

const FONT_FILES = DESIGN_FONTS.flatMap((f) => f.weights.map((w) => fontFilePath(f.family, w)));

export async function renderPng(doc: DesignDocument, spec: PrintSpecLite): Promise<{ png: Buffer; dpi: number; widthPx: number; heightPx: number }> {
  const totalW = doc.widthMm + spec.bleedMm * 2;
  const totalH = doc.heightMm + spec.bleedMm * 2;
  // Keep the requested dpi unless the item is so large it would blow the cap.
  const dpi = Math.min(spec.dpi, Math.floor((MAX_PNG_SIDE * 25.4) / Math.max(totalW, totalH)));
  const svg = designToSvg(await inlineImages(doc), { bleedMm: spec.bleedMm });
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: Math.round((totalW / 25.4) * dpi) },
    font: { fontFiles: FONT_FILES, loadSystemFonts: false, defaultFontFamily: "Inter" },
    shapeRendering: 2,
    textRendering: 1,
  });
  const out = resvg.render();
  return { png: out.asPng(), dpi, widthPx: out.width, heightPx: out.height };
}

// ─── PDF ────────────────────────────────────────────────────────────────────

const K = 0.5522847498; // bezier circle constant

function ellipsePath(cx: number, cy: number, rx: number, ry: number) {
  return [
    moveTo(cx + rx, cy),
    appendBezierCurve(cx + rx, cy + ry * K, cx + rx * K, cy + ry, cx, cy + ry),
    appendBezierCurve(cx - rx * K, cy + ry, cx - rx, cy + ry * K, cx - rx, cy),
    appendBezierCurve(cx - rx, cy - ry * K, cx - rx * K, cy - ry, cx, cy - ry),
    appendBezierCurve(cx + rx * K, cy - ry, cx + rx, cy - ry * K, cx + rx, cy),
    closePath(),
  ];
}

function areaPath(a: PrintArea) {
  return a.shape === "ellipse"
    ? ellipsePath(a.x + a.w / 2, a.y + a.h / 2, a.w / 2, a.h / 2)
    : [moveTo(a.x, a.y), lineTo(a.x + a.w, a.y), lineTo(a.x + a.w, a.y + a.h), lineTo(a.x, a.y + a.h), closePath()];
}

function hexToRgb(hex: string) {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  return m ? rgb(parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255) : rgb(0, 0, 0);
}

function hexParts(hex: string): [number, number, number] {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  return m ? [parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255] : [0, 0, 0];
}

/**
 * Glyph outlines for one line of text, in mm (y-down), starting at `x` on `baseline`.
 * Tracking is added between glyphs (n − 1 gaps), exactly like measureServer.
 */
function textOutline(line: string, family: string, weight: number, sizeMm: number, trackingMm: number, x: number, baseline: number): PDFOperator[] {
  const font = loadServerFont(family, weight);
  const run = font.layout(line);
  const scale = sizeMm / font.unitsPerEm;
  const ops: PDFOperator[] = [];
  let pen = x;
  run.glyphs.forEach((g, i) => {
    const pos = run.positions[i];
    const ox = pen + pos.xOffset * scale;
    const oy = baseline - pos.yOffset * scale;
    const X = (gx: number) => ox + gx * scale;
    const Y = (gy: number) => oy - gy * scale;
    let cx = 0;
    let cy = 0;
    for (const c of g.path.commands) {
      const a = c.args;
      if (c.command === "moveTo") { ops.push(moveTo(X(a[0]), Y(a[1]))); [cx, cy] = [a[0], a[1]]; }
      else if (c.command === "lineTo") { ops.push(lineTo(X(a[0]), Y(a[1]))); [cx, cy] = [a[0], a[1]]; }
      else if (c.command === "bezierCurveTo") { ops.push(appendBezierCurve(X(a[0]), Y(a[1]), X(a[2]), Y(a[3]), X(a[4]), Y(a[5]))); [cx, cy] = [a[4], a[5]]; }
      else if (c.command === "quadraticCurveTo") {
        // Quadratic → cubic: C1 = P0 + 2/3(Q − P0), C2 = P2 + 2/3(Q − P2)
        const [qx, qy, px, py] = a;
        ops.push(appendBezierCurve(X(cx + (2 / 3) * (qx - cx)), Y(cy + (2 / 3) * (qy - cy)), X(px + (2 / 3) * (qx - px)), Y(py + (2 / 3) * (qy - py)), X(px), Y(py)));
        [cx, cy] = [px, py];
      } else if (c.command === "closePath") ops.push(closePath());
    }
    pen += pos.xAdvance * scale + (i < run.glyphs.length - 1 ? trackingMm : 0);
  });
  return ops;
}

function drawElement(page: PDFPage, el: DesignElement, images: Map<string, PDFImage>) {
  const cx = el.x + el.w / 2;
  const cy = el.y + el.h / 2;
  page.pushOperators(pushGraphicsState());
  if (el.rotation) {
    // Rotate about the element centre (y-down space → positive angle is clockwise, like SVG).
    const r = (el.rotation * Math.PI) / 180;
    const c = Math.cos(r);
    const s = Math.sin(r);
    page.pushOperators(concatTransformationMatrix(c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy));
  }

  if (el.type === "shape") {
    const fill = el.fill === "none" ? undefined : hexToRgb(el.fill);
    const border = el.stroke && el.strokeWidthMm ? { borderColor: hexToRgb(el.stroke), borderWidth: el.strokeWidthMm } : {};
    if (el.shape === "ellipse") page.drawEllipse({ x: cx, y: cy, xScale: el.w / 2, yScale: el.h / 2, color: fill, ...border });
    else page.drawRectangle({ x: el.x, y: el.y, width: el.w, height: el.h, color: fill, ...border });
  } else if (el.type === "image") {
    const img = images.get(el.id);
    if (img) {
      // Fit (meet) inside the box, then un-flip so the picture is upright.
      const scale = Math.min(el.w / img.width, el.h / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      const x = el.x + (el.w - w) / 2;
      const y = el.y + (el.h - h) / 2;
      page.pushOperators(concatTransformationMatrix(1, 0, 0, -1, 0, 2 * y + h));
      page.drawImage(img, { x, y, width: w, height: h });
    }
  } else {
    const fontInfo = getFont(el.fontFamily);
    const sizeMm = el.fontSizePt * PT_TO_MM;
    const lineH = sizeMm * LINE_HEIGHT;
    const lines = splitLines(el.text).slice(0, el.fit?.maxLines ?? 20);
    const blockTop = el.y + (el.h - lines.length * lineH) / 2;
    const spacing = (el.trackingEm / 1000) * sizeMm;
    const ops: PDFOperator[] = [];
    lines.forEach((line, i) => {
      if (!line) return;
      const baseline = blockTop + i * lineH + lineH / 2 + (fontInfo.capRatio * sizeMm) / 2;
      const width = measureServer(line, fontInfo.family, el.fontWeight, el.fontSizePt, el.trackingEm);
      const x = el.align === "left" ? el.x : el.align === "right" ? el.x + el.w - width : cx - width / 2;
      ops.push(...textOutline(line, fontInfo.family, el.fontWeight, sizeMm, spacing, x, baseline));
    });
    if (ops.length) page.pushOperators(setFillingRgbColor(...hexParts(el.color)), ...ops, fill());
  }
  page.pushOperators(popGraphicsState());
}

/** Add one page for a design to `pdf`. */
export async function addDesignPage(pdf: PDFDocument, doc: DesignDocument, spec: PrintSpecLite) {
  const b = spec.bleedMm;
  const totalW = doc.widthMm + b * 2;
  const totalH = doc.heightMm + b * 2;
  const page = pdf.addPage([totalW * MM_TO_PT, totalH * MM_TO_PT]);
  page.setBleedBox(0, 0, totalW * MM_TO_PT, totalH * MM_TO_PT);
  page.setTrimBox(b * MM_TO_PT, b * MM_TO_PT, doc.widthMm * MM_TO_PT, doc.heightMm * MM_TO_PT);

  // Work in millimetres with y pointing down and the origin at the trim corner.
  page.pushOperators(pushGraphicsState(), concatTransformationMatrix(MM_TO_PT, 0, 0, -MM_TO_PT, b * MM_TO_PT, (totalH - b) * MM_TO_PT));
  page.drawRectangle({ x: -b, y: -b, width: totalW, height: totalH, color: hexToRgb(doc.background) });

  const images = new Map<string, PDFImage>();
  for (const el of doc.elements) {
    if (el.type !== "image") continue;
    const bytes = await loadImage(el.src);
    if (!bytes) continue;
    const png = bytes.mime === "image/png" ? bytes.data : rasterise(bytes, el.w, el.h, spec.dpi);
    images.set(el.id, await pdf.embedPng(png));
  }

  for (const area of doc.printAreas) {
    const els = doc.elements.filter((e) => e.areaId === area.id);
    if (!els.length) continue;
    page.pushOperators(pushGraphicsState(), ...areaPath(area), clip(), endPath());
    for (const el of els) drawElement(page, el, images);
    page.pushOperators(popGraphicsState());
  }
  page.pushOperators(popGraphicsState());
}

export async function createPdf(title: string) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(title);
  pdf.setCreator("Cutmark print engine");
  pdf.setProducer("Cutmark (pdf-lib)");
  return pdf;
}

export async function renderPdf(docs: DesignDocument[], spec: PrintSpecLite, title: string): Promise<Buffer> {
  const pdf = await createPdf(title);
  for (const d of docs) await addDesignPage(pdf, d, spec);
  return Buffer.from(await pdf.save());
}
