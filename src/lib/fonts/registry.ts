/**
 * Fonts available in the designer and in print output.
 *
 * The browser loads latin-subset variable WOFF2 files (small, fast); the
 * server measures and renders with static TTFs of the SAME families, so text
 * fitting and print files match what the customer saw.
 */
export interface DesignFont {
  family: string;
  /** Static TTF files available for server rendering, by weight. */
  weights: number[];
  /** File stem in /public/fonts: `${stem}-${weight}.ttf` and `${stem}.woff2`. */
  stem: string;
  /** capHeight / unitsPerEm — used to centre lines optically. */
  capRatio: number;
  category: "sans" | "display" | "serif";
}

export const DESIGN_FONTS: DesignFont[] = [
  { family: "Inter", stem: "Inter", weights: [400, 500, 700], capRatio: 0.7275, category: "sans" },
  { family: "Space Grotesk", stem: "SpaceGrotesk", weights: [500, 700], capRatio: 0.7, category: "sans" },
  { family: "Oswald", stem: "Oswald", weights: [500, 700], capRatio: 0.81, category: "display" },
  { family: "Playfair Display", stem: "PlayfairDisplay", weights: [400, 700], capRatio: 0.708, category: "serif" },
];

export const DEFAULT_FONT = DESIGN_FONTS[0];

export function getFont(family: string): DesignFont {
  return DESIGN_FONTS.find((f) => f.family === family) ?? DEFAULT_FONT;
}

/** Closest weight we actually ship for this family. */
export function nearestWeight(font: DesignFont, weight: number): number {
  return font.weights.reduce((best, w) =>
    Math.abs(w - weight) < Math.abs(best - weight) ? w : best,
  );
}

/** Line height as a multiple of font size, shared by fitting and rendering. */
export const LINE_HEIGHT = 1.15;
