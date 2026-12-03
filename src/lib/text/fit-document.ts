import type { DesignDocument } from "@/lib/catalog/types";
import { fitText, type Measure } from "@/lib/text/fit";

export interface FitReport {
  doc: DesignDocument;
  /** Element ids whose text could not be fitted legally. */
  overflow: string[];
}

/**
 * Apply each text element's fit rule (shrink / tracking / min-max) and return a
 * new document with fitted sizes. Elements without a rule are left alone.
 */
export function fitDocument(doc: DesignDocument, measure: Measure): FitReport {
  const overflow: string[] = [];
  const elements = doc.elements.map((el) => {
    if (el.type !== "text" || !el.fit) return el;
    const r = fitText(
      {
        text: el.text,
        family: el.fontFamily,
        weight: el.fontWeight,
        boxWidthMm: el.w,
        boxHeightMm: el.h,
        minPt: el.fit.minPt,
        maxPt: el.fit.maxPt,
        minTracking: el.fit.minTracking,
        maxLines: el.fit.maxLines,
        mode: el.fit.mode,
        currentPt: el.fontSizePt,
      },
      measure,
    );
    if (r.overflow) overflow.push(el.id);
    return { ...el, fontSizePt: r.fontSizePt, trackingEm: r.trackingEm };
  });
  return { doc: { ...doc, elements }, overflow };
}

/** Replace placeholder texts (CSV row / gallery sample) then fit. */
export function fillPlaceholders(
  doc: DesignDocument,
  values: Record<string, string>,
): DesignDocument {
  return {
    ...doc,
    elements: doc.elements.map((el) =>
      el.type === "text" && el.placeholderKey && values[el.placeholderKey] != null
        ? { ...el, text: values[el.placeholderKey] }
        : el,
    ),
  };
}
