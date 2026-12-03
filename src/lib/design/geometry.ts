/**
 * Print-area constraints (PRD §06): an element's ROTATED bounding box must stay
 * inside its print area. Used live by the designer and re-checked on the server
 * when a design is saved, so unprintable artwork can never be stored.
 */
import type { DesignDocument, DesignElement, PrintArea } from "@/lib/catalog/types";

const EPS = 0.01;

/** Half-extents of the axis-aligned box around a rotated w×h rectangle. */
export function rotatedHalfExtents(w: number, h: number, rotationDeg: number) {
  const r = (rotationDeg * Math.PI) / 180;
  const c = Math.abs(Math.cos(r));
  const s = Math.abs(Math.sin(r));
  return { hw: (w * c + h * s) / 2, hh: (w * s + h * c) / 2 };
}

export function boundsOf(el: Pick<DesignElement, "x" | "y" | "w" | "h" | "rotation">) {
  const { hw, hh } = rotatedHalfExtents(el.w, el.h, el.rotation);
  const cx = el.x + el.w / 2;
  const cy = el.y + el.h / 2;
  return { left: cx - hw, right: cx + hw, top: cy - hh, bottom: cy + hh };
}

export function isInside<T extends Pick<DesignElement, "x" | "y" | "w" | "h" | "rotation">>(el: T, area: PrintArea): boolean {
  const b = boundsOf(el);
  return (
    b.left >= area.x - EPS &&
    b.top >= area.y - EPS &&
    b.right <= area.x + area.w + EPS &&
    b.bottom <= area.y + area.h + EPS
  );
}

/**
 * Smallest change that puts the element inside its area: scale down if it is
 * too big (keeping aspect ratio), then slide it back in.
 */
export function constrainToArea<T extends Pick<DesignElement, "x" | "y" | "w" | "h" | "rotation">>(el: T, area: PrintArea): T {
  let { w, h } = el;
  let { hw, hh } = rotatedHalfExtents(w, h, el.rotation);
  const scale = Math.min(1, area.w / (2 * hw), area.h / (2 * hh));
  if (scale < 1) {
    w *= scale;
    h *= scale;
    ({ hw, hh } = rotatedHalfExtents(w, h, el.rotation));
  }
  let cx = el.x + el.w / 2;
  let cy = el.y + el.h / 2;
  cx = Math.min(Math.max(cx, area.x + hw), area.x + area.w - hw);
  cy = Math.min(Math.max(cy, area.y + hh), area.y + area.h - hh);
  const r = (n: number) => Math.round(n * 100) / 100;
  return { ...el, w: r(w), h: r(h), x: r(cx - w / 2), y: r(cy - h / 2) };
}

/** Problems that make a document unprintable (server-side gate). */
export function validateDocumentBounds(doc: DesignDocument): string[] {
  const problems: string[] = [];
  const areas = new Map(doc.printAreas.map((a) => [a.id, a]));
  for (const a of doc.printAreas) {
    if (a.x < -EPS || a.y < -EPS || a.x + a.w > doc.widthMm + EPS || a.y + a.h > doc.heightMm + EPS) {
      problems.push(`Print area "${a.label}" extends beyond the product.`);
    }
  }
  for (const el of doc.elements) {
    const area = areas.get(el.areaId);
    if (!area) problems.push(`Element ${el.id} is not in a print area.`);
    else if (!isInside(el, area)) problems.push(`Element ${el.id} extends outside the print area.`);
  }
  return problems;
}

/** Area containing the given point, falling back to the first area. */
export function areaAt(doc: DesignDocument, x: number, y: number): PrintArea {
  return (
    doc.printAreas.find((a) => x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h) ?? doc.printAreas[0]
  );
}
