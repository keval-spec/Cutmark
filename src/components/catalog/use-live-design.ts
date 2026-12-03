"use client";

import { useMemo } from "react";
import type { DesignDocument, ProductConfig, TemplateLayout } from "@/lib/catalog/types";
import { instantiateTemplate } from "@/lib/catalog/template";
import { fitDocument } from "@/lib/text/fit-document";
import { measureClient, useDesignFonts } from "@/lib/fonts/measure-client";

/**
 * Template rendered at the configured size and fitted in the browser.
 * Until fonts are loaded the server-fitted `fallback` (if the size matches) is used.
 */
export function useLiveDesign(
  layout: TemplateLayout | undefined,
  config: Pick<ProductConfig, "widthMm" | "heightMm">,
  fallback?: DesignDocument | null,
): DesignDocument | null {
  const fontsReady = useDesignFonts();
  return useMemo(() => {
    if (!layout) return null;
    const sameSize = fallback && fallback.widthMm === config.widthMm && fallback.heightMm === config.heightMm;
    if (!fontsReady) return sameSize ? fallback : instantiateTemplate(layout, config.widthMm, config.heightMm);
    return fitDocument(instantiateTemplate(layout, config.widthMm, config.heightMm), measureClient).doc;
  }, [layout, config.widthMm, config.heightMm, fallback, fontsReady]);
}
