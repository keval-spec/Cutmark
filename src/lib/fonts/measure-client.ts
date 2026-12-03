"use client";

import { useEffect, useState } from "react";
import { DESIGN_FONTS, getFont, nearestWeight } from "@/lib/fonts/registry";
import { PT_TO_MM } from "@/lib/catalog/template";
import type { Measure } from "@/lib/text/fit";

let ctx: CanvasRenderingContext2D | null = null;
const PX = 100;

/** Browser text measurement (canvas), same fonts as the server measurer. */
export const measureClient: Measure = (text, family, weight, sizePt, trackingEm) => {
  if (!text) return 0;
  ctx ??= document.createElement("canvas").getContext("2d");
  if (!ctx) return 0;
  const font = getFont(family);
  ctx.font = `${nearestWeight(font, weight)} ${PX}px "${font.family}"`;
  const em = ctx.measureText(text).width / PX;
  const sizeMm = sizePt * PT_TO_MM;
  const glyphs = Array.from(text).length;
  return em * sizeMm + Math.max(0, glyphs - 1) * (trackingEm / 1000) * sizeMm;
};

let loading: Promise<void> | null = null;

/** Load every design font once (they are small latin-subset WOFF2 files). */
export function loadDesignFonts(): Promise<void> {
  loading ??= Promise.all(
    DESIGN_FONTS.flatMap((f) => f.weights.map((w) => document.fonts.load(`${w} 16px "${f.family}"`))),
  ).then(() => undefined);
  return loading;
}

/** True once design fonts are ready — re-run fitting when it flips. */
export function useDesignFonts(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    loadDesignFonts()
      .catch(() => {})
      .then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);
  return ready;
}
