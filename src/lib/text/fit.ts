/**
 * Per-placeholder text fitting (PRD §04 / §07): shrink-to-fit, then tighten
 * tracking, bounded by min / max font size, so variable content always fits
 * its box. Pure and measurement-agnostic: the browser passes a canvas-based
 * measurer, the server a fontkit-based one, both reading the same font files.
 */
import { LINE_HEIGHT } from "@/lib/fonts/registry";
import { PT_TO_MM } from "@/lib/catalog/template";

/** Width in mm of `text` set at `sizePt` with `trackingEm` (1/1000 em). */
export type Measure = (
  text: string,
  family: string,
  weight: number,
  sizePt: number,
  trackingEm: number,
) => number;

export interface FitInput {
  text: string;
  family: string;
  weight: number;
  boxWidthMm: number;
  boxHeightMm: number;
  minPt: number;
  maxPt: number;
  /** Most negative tracking allowed (1/1000 em), e.g. -40. */
  minTracking: number;
  maxLines: number;
  mode: "shrink" | "fixed";
  /** Used as-is in "fixed" mode. */
  currentPt?: number;
}

export interface FitResult {
  fontSizePt: number;
  trackingEm: number;
  lines: string[];
  /** True when even min size + tightest tracking cannot fit — flag for review. */
  overflow: boolean;
}

/** Explicit line breaks only — predictable for CSV merge and print. */
export function splitLines(text: string): string[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  return lines.length ? lines : [""];
}

function fits(
  input: FitInput,
  lines: string[],
  sizePt: number,
  tracking: number,
  measure: Measure,
): boolean {
  const heightMm = lines.length * sizePt * PT_TO_MM * LINE_HEIGHT;
  if (heightMm > input.boxHeightMm + 1e-6) return false;
  return lines.every(
    (l) => measure(l, input.family, input.weight, sizePt, tracking) <= input.boxWidthMm + 1e-6,
  );
}

export function fitText(input: FitInput, measure: Measure): FitResult {
  const all = splitLines(input.text);
  const lines = all.slice(0, Math.max(1, input.maxLines));
  const truncated = all.length > lines.length;

  if (input.mode === "fixed") {
    const size = input.currentPt ?? input.maxPt;
    return {
      fontSizePt: size,
      trackingEm: 0,
      lines,
      overflow: truncated || !fits(input, lines, size, 0, measure),
    };
  }

  // 1) Largest size in [minPt, maxPt] that fits — binary search to 0.25 pt.
  let lo = input.minPt;
  let hi = input.maxPt;
  if (fits(input, lines, hi, 0, measure)) {
    return { fontSizePt: hi, trackingEm: 0, lines, overflow: truncated };
  }
  if (fits(input, lines, lo, 0, measure)) {
    while (hi - lo > 0.25) {
      const mid = (lo + hi) / 2;
      if (fits(input, lines, mid, 0, measure)) lo = mid;
      else hi = mid;
    }
    return { fontSizePt: Math.floor(lo * 4) / 4, trackingEm: 0, lines, overflow: truncated };
  }

  // 2) At minimum size, tighten tracking step by step.
  for (let t = -5; t >= input.minTracking; t -= 5) {
    if (fits(input, lines, input.minPt, t, measure)) {
      return { fontSizePt: input.minPt, trackingEm: t, lines, overflow: truncated };
    }
  }

  // 3) Still too long: keep the tightest legal setting and flag it.
  return {
    fontSizePt: input.minPt,
    trackingEm: input.minTracking,
    lines,
    overflow: true,
  };
}
