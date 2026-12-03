/** Server-only by nature: reads TTFs from disk with node:fs (never bundled for the browser). */
import fs from "node:fs";
import path from "node:path";
import * as fontkit from "fontkit";
import { getFont, nearestWeight } from "@/lib/fonts/registry";
import { PT_TO_MM } from "@/lib/catalog/template";
import type { Measure } from "@/lib/text/fit";

/** Absolute path to a shipped TTF (also used by the PNG/PDF engines). */
export function fontFilePath(family: string, weight: number): string {
  const font = getFont(family);
  return path.join(process.cwd(), "public", "fonts", `${font.stem}-${nearestWeight(font, weight)}.ttf`);
}

export type PathCommand = { command: "moveTo" | "lineTo" | "quadraticCurveTo" | "bezierCurveTo" | "closePath"; args: number[] };
export type FontkitFont = {
  unitsPerEm: number;
  layout(text: string): {
    advanceWidth: number;
    glyphs: { path: { commands: PathCommand[] } }[];
    positions: { xAdvance: number; yAdvance: number; xOffset: number; yOffset: number }[];
  };
};
const cache = new Map<string, FontkitFont>();

/** The parsed font used for measuring — also the source of glyph outlines for PDF output. */
export function loadServerFont(family: string, weight: number): FontkitFont {
  return load(family, weight);
}

function load(family: string, weight: number): FontkitFont {
  const file = fontFilePath(family, weight);
  let font = cache.get(file);
  if (!font) {
    font = fontkit.create(fs.readFileSync(file)) as unknown as FontkitFont;
    cache.set(file, font);
  }
  return font;
}

/** Server-side text measurement in millimetres, using the real font outlines. */
export const measureServer: Measure = (text, family, weight, sizePt, trackingEm) => {
  if (!text) return 0;
  const font = load(family, weight);
  const run = font.layout(text);
  const sizeMm = sizePt * PT_TO_MM;
  const advance = (run.advanceWidth / font.unitsPerEm) * sizeMm;
  // Tracking is applied between glyphs (n - 1 gaps), matching SVG/canvas letter-spacing visually.
  const gaps = Math.max(0, run.glyphs.length - 1);
  return advance + gaps * (trackingEm / 1000) * sizeMm;
};
