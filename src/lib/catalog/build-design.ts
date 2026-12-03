/** Server-side: template → fitted design document using real font metrics. */
import type { DesignDocument, TemplateLayout } from "@/lib/catalog/types";
import { instantiateTemplate } from "@/lib/catalog/template";
import { fillPlaceholders, fitDocument } from "@/lib/text/fit-document";
import { measureServer } from "@/lib/fonts/measure-server";

export function buildDesign(
  layout: TemplateLayout,
  widthMm: number,
  heightMm: number,
  values: Record<string, string> = {},
  overrides: { background?: string; colors?: Record<string, string> } = {},
): DesignDocument {
  let doc = fillPlaceholders(instantiateTemplate(layout, widthMm, heightMm), values);
  if (overrides.background) doc = { ...doc, background: overrides.background };
  if (overrides.colors) {
    const colors = overrides.colors;
    doc = {
      ...doc,
      elements: doc.elements.map((el) =>
        el.type === "text" && el.placeholderKey && colors[el.placeholderKey]
          ? { ...el, color: colors[el.placeholderKey] }
          : el,
      ),
    };
  }
  return fitDocument(doc, measureServer).doc;
}
