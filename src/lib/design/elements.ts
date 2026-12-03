/** Factories for new designer elements, sized relative to the print area. */
import type { ImageElement, PrintArea, ShapeElement, TextElement } from "@/lib/catalog/types";

let counter = 0;
export function elementId(prefix: string): string {
  counter = (counter + 1) % 1e6;
  return `${prefix}-${Date.now().toString(36)}${counter.toString(36)}`;
}

const r = (n: number) => Math.round(n * 100) / 100;

export function newText(area: PrintArea, text = "Your text"): TextElement {
  const w = r(area.w * 0.7);
  const h = r(Math.max(4, area.h * 0.18));
  return {
    id: elementId("txt"),
    type: "text",
    areaId: area.id,
    x: r(area.x + (area.w - w) / 2),
    y: r(area.y + (area.h - h) / 2),
    w,
    h,
    rotation: 0,
    text,
    fontFamily: "Inter",
    fontSizePt: 24,
    fontWeight: 700,
    color: "#0E0F12",
    align: "center",
    trackingEm: 0,
    fit: { mode: "shrink", minPt: 5, maxPt: 72, minTracking: -40, maxLines: 3 },
  };
}

export function newShape(area: PrintArea, shape: "rect" | "ellipse", fill = "#FF4A1C"): ShapeElement {
  const s = r(Math.min(area.w, area.h) * 0.35);
  return {
    id: elementId("shp"),
    type: "shape",
    areaId: area.id,
    x: r(area.x + (area.w - s) / 2),
    y: r(area.y + (area.h - s) / 2),
    w: s,
    h: s,
    rotation: 0,
    shape,
    fill,
  };
}

/** Image placed at its natural aspect ratio, max 60% of the area. */
export function newImage(area: PrintArea, src: string, naturalW: number, naturalH: number): ImageElement {
  const ratio = naturalW > 0 && naturalH > 0 ? naturalW / naturalH : 1;
  let w = area.w * 0.6;
  let h = w / ratio;
  if (h > area.h * 0.6) {
    h = area.h * 0.6;
    w = h * ratio;
  }
  return {
    id: elementId("img"),
    type: "image",
    areaId: area.id,
    x: r(area.x + (area.w - w) / 2),
    y: r(area.y + (area.h - h) / 2),
    w: r(w),
    h: r(h),
    rotation: 0,
    src,
  };
}
