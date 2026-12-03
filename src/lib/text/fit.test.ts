import { describe, expect, it } from "vitest";
import { fitText, type FitInput, type Measure } from "@/lib/text/fit";
import { measureServer } from "@/lib/fonts/measure-server";
import { PT_TO_MM } from "@/lib/catalog/template";

/** Fake monospace measurer: every glyph is 0.6 em wide. */
const mono: Measure = (text, _f, _w, sizePt, tracking) => {
  const em = sizePt * PT_TO_MM;
  return text.length * 0.6 * em + Math.max(0, text.length - 1) * (tracking / 1000) * em;
};

const base: FitInput = {
  text: "1024",
  family: "Oswald",
  weight: 700,
  boxWidthMm: 100,
  boxHeightMm: 40,
  minPt: 20,
  maxPt: 80,
  minTracking: -40,
  maxLines: 1,
  mode: "shrink",
};

describe("fitText", () => {
  it("uses the max size when it already fits", () => {
    const r = fitText({ ...base, boxHeightMm: 100 }, mono);
    expect(r).toMatchObject({ fontSizePt: 80, trackingEm: 0, overflow: false });
  });

  it("shrinks long text to the largest size that fits the width", () => {
    const r = fitText({ ...base, text: "ABCDEFGHIJKLMNOP" }, mono);
    expect(r.overflow).toBe(false);
    expect(r.fontSizePt).toBeLessThan(80);
    expect(r.fontSizePt).toBeGreaterThanOrEqual(20);
    expect(mono("ABCDEFGHIJKLMNOP", "", 0, r.fontSizePt, 0)).toBeLessThanOrEqual(100);
    // and 0.5pt bigger would not fit
    expect(mono("ABCDEFGHIJKLMNOP", "", 0, r.fontSizePt + 0.5, 0)).toBeGreaterThan(100);
  });

  it("respects the box height (line height 1.15)", () => {
    const r = fitText({ ...base, text: "1", boxHeightMm: 10 }, mono);
    expect(r.fontSizePt * PT_TO_MM * 1.15).toBeLessThanOrEqual(10.001);
  });

  it("tightens tracking once the minimum size is reached", () => {
    // 24 glyphs at 20pt mono ≈ 101.6 mm → needs negative tracking to fit 100 mm
    const r = fitText({ ...base, text: "X".repeat(24) }, mono);
    expect(r.fontSizePt).toBe(20);
    expect(r.trackingEm).toBeLessThan(0);
    expect(r.trackingEm).toBeGreaterThanOrEqual(-40);
    expect(r.overflow).toBe(false);
  });

  it("flags overflow when nothing legal fits", () => {
    const r = fitText({ ...base, text: "X".repeat(80) }, mono);
    expect(r).toMatchObject({ fontSizePt: 20, trackingEm: -40, overflow: true });
  });

  it("limits lines and flags truncation", () => {
    const r = fitText({ ...base, text: "A\nB\nC", maxLines: 2, boxHeightMm: 100 }, mono);
    expect(r.lines).toEqual(["A", "B"]);
    expect(r.overflow).toBe(true);
  });

  it("fixed mode never changes the size", () => {
    const r = fitText({ ...base, mode: "fixed", currentPt: 30, text: "X".repeat(80) }, mono);
    expect(r.fontSizePt).toBe(30);
    expect(r.overflow).toBe(true);
  });

  it("works with real font metrics (fontkit)", () => {
    const narrow = measureServer("1024", "Oswald", 700, 100, 0);
    const wide = measureServer("1024", "Inter", 700, 100, 0);
    expect(narrow).toBeGreaterThan(0);
    expect(narrow).toBeLessThan(wide); // Oswald is a condensed face
    const r = fitText({ ...base, text: "MONSOON 10K · 2026", family: "Space Grotesk" }, measureServer);
    expect(measureServer("MONSOON 10K · 2026", "Space Grotesk", 700, r.fontSizePt, r.trackingEm)).toBeLessThanOrEqual(100.001);
  });
});
