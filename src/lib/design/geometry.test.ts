import { describe, expect, it } from "vitest";
import { boundsOf, constrainToArea, isInside, rotatedHalfExtents, validateDocumentBounds } from "@/lib/design/geometry";
import type { DesignDocument, PrintArea } from "@/lib/catalog/types";

const area: PrintArea = { id: "main", label: "Print", x: 10, y: 10, w: 100, h: 50, shape: "rect" };
const box = (x: number, y: number, w: number, h: number, rotation = 0) => ({ x, y, w, h, rotation });

describe("rotated bounds", () => {
  it("is the box itself at 0°", () => {
    expect(rotatedHalfExtents(40, 20, 0)).toEqual({ hw: 20, hh: 10 });
  });
  it("swaps extents at 90°", () => {
    const { hw, hh } = rotatedHalfExtents(40, 20, 90);
    expect(hw).toBeCloseTo(10);
    expect(hh).toBeCloseTo(20);
  });
  it("grows at 45°", () => {
    const b = boundsOf(box(0, 0, 20, 20, 45));
    expect(b.right - b.left).toBeCloseTo(20 * Math.SQRT2);
  });
});

describe("constrainToArea", () => {
  it("leaves an element that already fits untouched", () => {
    const el = box(20, 20, 30, 10);
    expect(constrainToArea(el, area)).toEqual(el);
  });

  it("slides an element back inside from every edge", () => {
    for (const el of [box(-50, 20, 30, 10), box(200, 20, 30, 10), box(20, -40, 30, 10), box(20, 300, 30, 10)]) {
      expect(isInside(constrainToArea(el, area), area)).toBe(true);
    }
  });

  it("scales down an oversized element, keeping aspect ratio", () => {
    const out = constrainToArea(box(0, 0, 300, 60), area);
    expect(isInside(out, area)).toBe(true);
    expect(out.w / out.h).toBeCloseTo(5, 1);
  });

  it("accounts for rotation (a long bar rotated 90° must fit the height)", () => {
    const out = constrainToArea(box(20, 20, 90, 10, 90), area);
    expect(isInside(out, area)).toBe(true);
    expect(out.w).toBeLessThanOrEqual(50.01);
  });
});

describe("validateDocumentBounds (server gate)", () => {
  const doc = (elements: DesignDocument["elements"]): DesignDocument => ({
    version: 1, widthMm: 120, heightMm: 70, background: "#FFFFFF", printAreas: [area], elements,
  });
  const shape = (x: number, areaId = "main") => ({ id: "s", type: "shape" as const, areaId, x, y: 20, w: 10, h: 10, rotation: 0, shape: "rect" as const, fill: "#000000" });

  it("accepts in-area elements", () => expect(validateDocumentBounds(doc([shape(20)]))).toEqual([]));
  it("rejects out-of-area elements", () => expect(validateDocumentBounds(doc([shape(105)]))).toHaveLength(1));
  it("rejects unknown areas", () => expect(validateDocumentBounds(doc([shape(20, "ghost")]))).toHaveLength(1));
  it("rejects areas outside the product", () =>
    expect(validateDocumentBounds({ ...doc([]), printAreas: [{ ...area, w: 500 }] })).toHaveLength(1));
});
