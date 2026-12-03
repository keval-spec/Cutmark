/**
 * Shapes of the JSON columns on Product / Template / Design.
 *
 * Products are PARAMETER-DRIVEN (PRD §04): one product row describes a range of
 * sizes, option groups (material, finish, shape...) and quantities. Adding a
 * new option or a new division is data, not code.
 *
 * Units: sizes in millimetres, money in paise (integer), tax in basis points.
 */
import { z } from "zod";

// ─── Product parameters ─────────────────────────────────────────────────────

export type Orientation = "portrait" | "landscape" | "square";

export interface SizePreset {
  label: string; // "A6", "50 × 50 mm"
  widthMm: number;
  heightMm: number;
}

export interface SizeParam {
  /** "custom" = free width/height inside the range; "presets" = pick one preset only. */
  mode: "custom" | "presets";
  minWidthMm: number;
  maxWidthMm: number;
  minHeightMm: number;
  maxHeightMm: number;
  presets: SizePreset[];
  /** Keep width = height (round stamps, circular stickers). */
  square?: boolean;
}

export interface OptionChoice {
  id: string;
  label: string;
  description?: string;
  /** Multiplies the base unit price. 1 = no change. */
  multiplier?: number;
  /** Flat paise added per unit after the multiplier (e.g. engraving plate). */
  addPerUnit?: number;
  /** Optional swatch colour for the UI. */
  swatch?: string;
}

export interface OptionGroup {
  id: string; // "material", "finish", "shape"
  label: string;
  choices: OptionChoice[];
  defaultChoice: string;
}

export interface QuantityParam {
  min: number;
  max: number;
  step: number;
  presets: number[];
}

export interface ProductParams {
  size: SizeParam;
  orientations: Orientation[];
  optionGroups: OptionGroup[];
  quantity: QuantityParam;
  defaultConfig: ProductConfig;
}

/**
 * unit price (tax-inclusive) =
 *   max(minUnitPrice, (baseUnit + areaCm² × ratePerCm2) × Π multipliers + Σ addPerUnit)
 * setupFee is charged once per order line.
 */
export interface ProductPricing {
  baseUnit: number; // paise
  ratePerCm2: number; // paise per cm² (may be fractional)
  setupFee: number; // paise, once per line
  minUnitPrice: number; // paise
}

export interface PrintSpec {
  bleedMm: number;
  safeMm: number;
  dpi: number;
}

// ─── Customer configuration ─────────────────────────────────────────────────

export const productConfigSchema = z.object({
  widthMm: z.number().int().positive(),
  heightMm: z.number().int().positive(),
  orientation: z.enum(["portrait", "landscape", "square"]),
  quantity: z.number().int().positive(),
  options: z.record(z.string(), z.string()),
});
export type ProductConfig = z.infer<typeof productConfigSchema>;

// ─── Templates & designs ────────────────────────────────────────────────────

/** Rectangle / ellipse in FRACTIONS (0..1) of the trim size, so a template fits any configured size. */
export interface PrintAreaTemplate {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  shape: "rect" | "ellipse";
}

/** Per-placeholder fitting rules (PRD §04 / §07). */
export interface FitRule {
  mode: "shrink" | "fixed";
  minPt: number;
  maxPt: number;
  /** Most negative letter-spacing allowed while fitting, in 1/1000 em. */
  minTracking: number;
  maxLines: number;
}

export interface PlaceholderTemplate {
  key: string; // "number", "name", "event"
  label: string;
  areaId: string;
  /** Fractions of the trim size. */
  x: number;
  y: number;
  w: number;
  h: number;
  defaultText: string;
  fontFamily: string;
  fontWeight: number;
  color: string;
  align: "left" | "center" | "right";
  fit: FitRule;
  /** Column name to read from during CSV variable-data merge. */
  csvColumn?: string;
}

export interface TemplateLayout {
  background: string;
  printAreas: PrintAreaTemplate[];
  placeholders: PlaceholderTemplate[];
}

/** Elements stored in a Design, in MILLIMETRES relative to the trim box. */
const base = {
  id: z.string(),
  areaId: z.string(),
  x: z.number(),
  y: z.number(),
  w: z.number().positive(),
  h: z.number().positive(),
  rotation: z.number().min(-360).max(360),
};

export const textElementSchema = z.object({
  ...base,
  type: z.literal("text"),
  text: z.string().max(500),
  fontFamily: z.string(),
  fontSizePt: z.number().positive().max(400),
  fontWeight: z.number().int().min(100).max(900),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  align: z.enum(["left", "center", "right"]),
  trackingEm: z.number().min(-200).max(1000), // 1/1000 em
  placeholderKey: z.string().optional(),
  fit: z
    .object({
      mode: z.enum(["shrink", "fixed"]),
      minPt: z.number().positive(),
      maxPt: z.number().positive(),
      minTracking: z.number(),
      maxLines: z.number().int().positive(),
    })
    .optional(),
});

export const imageElementSchema = z.object({
  ...base,
  type: z.literal("image"),
  src: z.string(),
  assetPath: z.string().optional(),
});

export const shapeElementSchema = z.object({
  ...base,
  type: z.literal("shape"),
  shape: z.enum(["rect", "ellipse"]),
  fill: z.string(),
  stroke: z.string().optional(),
  strokeWidthMm: z.number().min(0).optional(),
});

export const designElementSchema = z.discriminatedUnion("type", [
  textElementSchema,
  imageElementSchema,
  shapeElementSchema,
]);

export const designDocumentSchema = z.object({
  version: z.literal(1),
  widthMm: z.number().positive(),
  heightMm: z.number().positive(),
  background: z.string(),
  printAreas: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      x: z.number(),
      y: z.number(),
      w: z.number().positive(),
      h: z.number().positive(),
      shape: z.enum(["rect", "ellipse"]),
    }),
  ),
  elements: z.array(designElementSchema).max(100),
});

export type TextElement = z.infer<typeof textElementSchema>;
export type ImageElement = z.infer<typeof imageElementSchema>;
export type ShapeElement = z.infer<typeof shapeElementSchema>;
export type DesignElement = z.infer<typeof designElementSchema>;
export type DesignDocument = z.infer<typeof designDocumentSchema>;
export type PrintArea = DesignDocument["printAreas"][number];
