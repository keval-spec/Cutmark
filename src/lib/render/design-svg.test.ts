import { describe, expect, it } from "vitest";
import { designToSvg, escapeXml } from "@/lib/render/design-svg";
import type { DesignDocument } from "@/lib/catalog/types";

const doc = (elements: DesignDocument["elements"]): DesignDocument => ({
  version: 1,
  widthMm: 100,
  heightMm: 50,
  background: "#FFFFFF",
  printAreas: [{ id: "main", label: "Print", x: 5, y: 5, w: 90, h: 40, shape: "rect" }],
  elements,
});

const text = (t: string) => ({
  id: "t1",
  type: "text" as const,
  areaId: "main",
  x: 10,
  y: 10,
  w: 80,
  h: 20,
  rotation: 0,
  text: t,
  fontFamily: "Oswald",
  fontSizePt: 24,
  fontWeight: 700,
  color: "#112233",
  align: "center" as const,
  trackingEm: 0,
});

describe("designToSvg", () => {
  it("uses a millimetre viewBox including bleed", () => {
    const svg = designToSvg(doc([]), { bleedMm: 3 });
    expect(svg).toContain('viewBox="-3 -3 106 56"');
    expect(svg).toContain('width="106mm"');
  });

  it("clips elements to their print area", () => {
    const svg = designToSvg(doc([text("HELLO")]), { idPrefix: "x" });
    expect(svg).toContain('<clipPath id="x-clip-main">');
    expect(svg).toContain('clip-path="url(#x-clip-main)"');
  });

  it("escapes user text (no markup injection)", () => {
    const svg = designToSvg(doc([text('<script>alert("x")</script>')]));
    expect(svg).not.toContain("<script>");
    expect(svg).toContain("&lt;script&gt;");
  });

  it("drops images with unsafe hrefs", () => {
    const img = { id: "i", type: "image" as const, areaId: "main", x: 0, y: 0, w: 10, h: 10, rotation: 0 };
    expect(designToSvg(doc([{ ...img, src: "javascript:alert(1)" }]))).not.toContain("<image");
    expect(designToSvg(doc([{ ...img, src: "/uploads/logo.png" }]))).toContain("<image");
  });

  it("renders one tspan per explicit line", () => {
    const svg = designToSvg(doc([{ ...text("A\nB"), fit: { mode: "shrink", minPt: 6, maxPt: 30, minTracking: -40, maxLines: 2 } }]));
    expect(svg.match(/<tspan/g)).toHaveLength(2);
  });

  it("falls back to safe colours for invalid input", () => {
    const svg = designToSvg({ ...doc([]), background: "red;stroke:url(evil)" });
    expect(svg).toContain('fill="#FFFFFF"');
  });

  it("escapeXml covers all special characters", () => {
    expect(escapeXml(`<&>"'`)).toBe("&lt;&amp;&gt;&quot;&apos;");
  });
});
