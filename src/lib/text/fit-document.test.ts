import { describe, expect, it } from "vitest";
import type { DesignDocument } from "@/lib/catalog/types";
import { fillPlaceholders } from "./fit-document";

const base = {
  version: 1, widthMm: 210, heightMm: 148, background: "#ffffff",
  printAreas: [{ id: "a", x: 0, y: 0, w: 210, h: 148 }],
} as unknown as Omit<DesignDocument, "elements">;

function text(id: string, value: string, placeholderKey?: string) {
  return { id, type: "text", area: "a", x: 10, y: 10, w: 100, h: 20, text: value, font: "Inter", weight: 700, sizePt: 20, color: "#000", align: "center", placeholderKey } as never;
}

describe("fillPlaceholders (CSV merge)", () => {
  it("fills keyed fields per row and leaves unkeyed (studio-fixed) text alone", () => {
    const doc = { ...base, elements: [text("num", "1024", "number"), text("event", "SAHYADRI ENDURO 2026")] } as DesignDocument;
    const rows = [{ number: "7", event: "ROW EVENT A" }, { number: "88", event: "ROW EVENT B" }];
    for (const r of rows) {
      const out = fillPlaceholders(doc, r);
      const [num, event] = out.elements as unknown as { text: string }[];
      expect(num.text).toBe(r.number);
      expect(event.text).toBe("SAHYADRI ENDURO 2026");
    }
  });

  it("keeps the design text when a row has no value for the key", () => {
    const doc = { ...base, elements: [text("num", "1024", "number")] } as DesignDocument;
    expect((fillPlaceholders(doc, {}).elements[0] as unknown as { text: string }).text).toBe("1024");
  });
});
