/**
 * Design document → SVG string.
 *
 * ONE renderer for every surface — storefront art, gallery, proof previews,
 * and (via resvg / pdf) production files — so what the customer approves is
 * exactly what prints (PRD §06, §08).
 *
 * Coordinates are millimetres: the viewBox is the trim box plus bleed.
 * Every element is clipped to its print area, so nothing can print outside it.
 */
import type { DesignDocument, DesignElement, PrintArea } from "@/lib/catalog/types";
import { PT_TO_MM } from "@/lib/catalog/template";
import { getFont, LINE_HEIGHT } from "@/lib/fonts/registry";
import { splitLines } from "@/lib/text/fit";

export interface RenderOptions {
  /** Bleed in mm added around the trim box. Default 0. */
  bleedMm?: number;
  /** Draw trim / safe / print-area guides (proofs, designer). */
  guides?: boolean;
  safeMm?: number;
  /** Rendered width/height attributes (e.g. "100%" for responsive). Default: mm size. */
  width?: string;
  height?: string;
  /** Unique prefix for clipPath ids when several SVGs share a page. */
  idPrefix?: string;
  /** Add a semi-transparent "PROOF" watermark. */
  watermark?: string;
  /** Accessible title. */
  title?: string;
}

const SAFE_HREF = /^(data:image\/(png|jpe?g|webp|svg\+xml);base64,[A-Za-z0-9+/=]+|\/[A-Za-z0-9_\-./]+|https:\/\/[A-Za-z0-9_\-./:%?=&]+)$/;
const HEX = /^#[0-9a-fA-F]{6}$/;

export function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

const n = (v: number) => (Math.round(v * 1000) / 1000).toString();
const color = (c: string | undefined, fallback: string) => (c && HEX.test(c) ? c : fallback);

function areaShape(a: PrintArea, attrs: string): string {
  return a.shape === "ellipse"
    ? `<ellipse cx="${n(a.x + a.w / 2)}" cy="${n(a.y + a.h / 2)}" rx="${n(a.w / 2)}" ry="${n(a.h / 2)}" ${attrs}/>`
    : `<rect x="${n(a.x)}" y="${n(a.y)}" width="${n(a.w)}" height="${n(a.h)}" ${attrs}/>`;
}

function renderElement(el: DesignElement): string {
  const cx = el.x + el.w / 2;
  const cy = el.y + el.h / 2;
  const transform = el.rotation ? ` transform="rotate(${n(el.rotation)} ${n(cx)} ${n(cy)})"` : "";

  if (el.type === "shape") {
    const stroke = el.stroke && el.strokeWidthMm
      ? ` stroke="${color(el.stroke, "#000000")}" stroke-width="${n(el.strokeWidthMm)}"`
      : "";
    const fill = el.fill === "none" ? "none" : color(el.fill, "#000000");
    const shape = el.shape === "ellipse"
      ? `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(el.w / 2)}" ry="${n(el.h / 2)}" fill="${fill}"${stroke}/>`
      : `<rect x="${n(el.x)}" y="${n(el.y)}" width="${n(el.w)}" height="${n(el.h)}" fill="${fill}"${stroke}/>`;
    return `<g${transform}>${shape}</g>`;
  }

  if (el.type === "image") {
    if (!SAFE_HREF.test(el.src)) return "";
    return `<g${transform}><image href="${escapeXml(el.src)}" x="${n(el.x)}" y="${n(el.y)}" width="${n(el.w)}" height="${n(el.h)}" preserveAspectRatio="xMidYMid meet"/></g>`;
  }

  // Text: lines stacked and centred vertically in the box; cap-height centring per line.
  const font = getFont(el.fontFamily);
  const sizeMm = el.fontSizePt * PT_TO_MM;
  const lineH = sizeMm * LINE_HEIGHT;
  const lines = splitLines(el.text).slice(0, el.fit?.maxLines ?? 20);
  const blockTop = el.y + (el.h - lines.length * lineH) / 2;
  const anchor = el.align === "left" ? "start" : el.align === "right" ? "end" : "middle";
  const x = el.align === "left" ? el.x : el.align === "right" ? el.x + el.w : cx;
  const spacing = (el.trackingEm / 1000) * sizeMm;
  const tspans = lines
    .map((line, i) => {
      const baseline = blockTop + i * lineH + lineH / 2 + (font.capRatio * sizeMm) / 2;
      return `<tspan x="${n(x)}" y="${n(baseline)}">${escapeXml(line) || " "}</tspan>`;
    })
    .join("");
  return `<g${transform}><text font-family="${escapeXml(font.family)}" font-size="${n(sizeMm)}" font-weight="${el.fontWeight}" fill="${color(el.color, "#000000")}" text-anchor="${anchor}"${spacing ? ` letter-spacing="${n(spacing)}"` : ""} xml:space="preserve">${tspans}</text></g>`;
}

export function designToSvg(doc: DesignDocument, opts: RenderOptions = {}): string {
  const bleed = opts.bleedMm ?? 0;
  const pid = (opts.idPrefix ?? "d").replace(/[^A-Za-z0-9_-]/g, "");
  const W = doc.widthMm;
  const H = doc.heightMm;
  const vb = `${n(-bleed)} ${n(-bleed)} ${n(W + bleed * 2)} ${n(H + bleed * 2)}`;
  const width = opts.width ?? `${n(W + bleed * 2)}mm`;
  const height = opts.height ?? `${n(H + bleed * 2)}mm`;

  const clips = doc.printAreas
    .map((a) => `<clipPath id="${pid}-clip-${escapeXml(a.id)}">${areaShape(a, "")}</clipPath>`)
    .join("");

  const byArea = doc.printAreas
    .map((a) => {
      const els = doc.elements.filter((e) => e.areaId === a.id).map(renderElement).join("");
      return els ? `<g clip-path="url(#${pid}-clip-${escapeXml(a.id)})">${els}</g>` : "";
    })
    .join("");

  let guides = "";
  if (opts.guides) {
    const safe = opts.safeMm ?? 0;
    guides =
      `<g fill="none" stroke-width="${n(Math.max(W, H) / 400)}" pointer-events="none">` +
      (bleed ? `<rect x="0" y="0" width="${n(W)}" height="${n(H)}" stroke="#FF4A1C"/>` : "") +
      (safe ? `<rect x="${n(safe)}" y="${n(safe)}" width="${n(W - safe * 2)}" height="${n(H - safe * 2)}" stroke="#2F6BFF" stroke-dasharray="${n(Math.max(W, H) / 100)}"/>` : "") +
      doc.printAreas.map((a) => areaShape(a, `stroke="#2BB673" stroke-dasharray="${n(Math.max(W, H) / 150)}"`)).join("") +
      `</g>`;
  }

  const watermark = opts.watermark
    ? `<text x="${n(W / 2)}" y="${n(H / 2)}" font-family="Space Grotesk" font-weight="700" font-size="${n(Math.min(W, H) / 5)}" fill="#0E0F12" fill-opacity="0.08" text-anchor="middle" dominant-baseline="middle" transform="rotate(-30 ${n(W / 2)} ${n(H / 2)})">${escapeXml(opts.watermark)}</text>`
    : "";

  const title = opts.title ? `<title>${escapeXml(opts.title)}</title>` : "";

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${width}" height="${height}" role="img">` +
    title +
    `<defs>${clips}</defs>` +
    `<rect x="${n(-bleed)}" y="${n(-bleed)}" width="${n(W + bleed * 2)}" height="${n(H + bleed * 2)}" fill="${color(doc.background, "#FFFFFF")}"/>` +
    byArea +
    watermark +
    guides +
    `</svg>`
  );
}
