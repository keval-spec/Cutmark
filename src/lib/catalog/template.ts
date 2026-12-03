import type {
  DesignDocument,
  DesignElement,
  TemplateLayout,
} from "@/lib/catalog/types";

const round = (n: number) => Math.round(n * 100) / 100;

/** pt → mm (1pt = 1/72 in). */
export const PT_TO_MM = 25.4 / 72;

/**
 * Turn a size-independent template (fractions of the trim box) into a concrete
 * design document in millimetres for the configured width × height.
 * `values` overrides placeholder text (used by CSV merge and seeding).
 */
export function instantiateTemplate(
  layout: TemplateLayout,
  widthMm: number,
  heightMm: number,
  values: Record<string, string> = {},
): DesignDocument {
  const printAreas = layout.printAreas.map((a) => ({
    id: a.id,
    label: a.label,
    x: round(a.x * widthMm),
    y: round(a.y * heightMm),
    w: round(a.w * widthMm),
    h: round(a.h * heightMm),
    shape: a.shape,
  }));

  const elements: DesignElement[] = layout.placeholders.map((p) => {
    const h = round(p.h * heightMm);
    // Start at the largest size the box allows; fitting shrinks it later.
    const maxByHeight = h / PT_TO_MM / 1.2;
    return {
      id: `ph-${p.key}`,
      type: "text" as const,
      areaId: p.areaId,
      x: round(p.x * widthMm),
      y: round(p.y * heightMm),
      w: round(p.w * widthMm),
      h,
      rotation: 0,
      text: values[p.key] ?? p.defaultText,
      fontFamily: p.fontFamily,
      fontSizePt: round(Math.min(p.fit.maxPt, Math.max(p.fit.minPt, maxByHeight))),
      fontWeight: p.fontWeight,
      color: p.color,
      align: p.align,
      trackingEm: 0,
      placeholderKey: p.key,
      fit: { ...p.fit },
    };
  });

  return {
    version: 1,
    widthMm,
    heightMm,
    background: layout.background,
    printAreas,
    elements,
  };
}
