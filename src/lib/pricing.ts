/**
 * Cutmark pricing engine (PRD §05).
 *
 * Pure functions with no I/O: the SAME code prices live in the browser and
 * authoritatively on the server at checkout, so the customer never sees a
 * different number at the end.
 *
 * All money is integer paise. Prices are TAX-INCLUSIVE (GST); the tax figure
 * is the portion of the total that is tax, not an amount added on top.
 */
import type {
  ProductConfig,
  ProductParams,
  ProductPricing,
} from "@/lib/catalog/types";

export interface Tier {
  minQty: number;
  discountPct: number;
}

export interface TaxSettings {
  taxRateBps: number; // 1800 = 18%
}

export interface PricedProduct {
  params: ProductParams;
  pricing: ProductPricing;
  /** Product-specific tiers. When empty, global tiers apply. */
  tiers: Tier[];
}

export interface PriceQuote {
  areaCm2: number;
  /** Unit price before volume discount. */
  listUnit: number;
  discountPct: number;
  /** Unit price after volume discount. */
  unitPrice: number;
  quantity: number;
  /** listUnit × quantity (+ setup fee) — the "was" price. */
  listTotal: number;
  /** Volume-discount saving on this line. */
  discount: number;
  setupFee: number;
  /** What the customer pays for the line (tax-inclusive). */
  lineTotal: number;
  /** GST portion included in lineTotal. */
  tax: number;
  taxRateBps: number;
  /** Upsell hint: the next tier the customer could reach. */
  nextTier: { minQty: number; discountPct: number; unitPrice: number } | null;
}

export class ConfigError extends Error {
  constructor(public issues: string[]) {
    super(issues.join(" "));
    this.name = "ConfigError";
  }
}

/** Area in cm², rounded to 2 dp so client and server agree exactly. */
export function areaCm2(widthMm: number, heightMm: number): number {
  return Math.round(((widthMm * heightMm) / 100) * 100) / 100;
}

/** Tax portion of a tax-inclusive amount. */
export function inclusiveTax(amount: number, taxRateBps: number): number {
  if (taxRateBps <= 0) return 0;
  return Math.round((amount * taxRateBps) / (10_000 + taxRateBps));
}

/** Highest tier whose floor the quantity reaches (tiers in any order). */
export function tierFor(quantity: number, tiers: Tier[]): Tier | null {
  let best: Tier | null = null;
  for (const t of tiers) {
    if (quantity >= t.minQty && (!best || t.minQty > best.minQty)) best = t;
  }
  return best;
}

function nextTierAfter(quantity: number, tiers: Tier[]): Tier | null {
  let next: Tier | null = null;
  for (const t of tiers) {
    if (t.minQty > quantity && (!next || t.minQty < next.minQty)) next = t;
  }
  return next;
}

/**
 * Check a configuration against the product's parameter schema.
 * Returns a list of human-readable problems (empty = valid).
 */
export function validateConfig(
  params: ProductParams,
  config: ProductConfig,
): string[] {
  const issues: string[] = [];
  const { size, quantity: q } = params;
  const { widthMm: w, heightMm: h } = config;

  if (size.mode === "presets") {
    const match = size.presets.some(
      (p) =>
        (p.widthMm === w && p.heightMm === h) ||
        (p.widthMm === h && p.heightMm === w),
    );
    if (!match) issues.push("Choose one of the available sizes.");
  } else {
    // Orientation may swap the axes, so test against the range both ways.
    const fits = (a: number, b: number) =>
      a >= size.minWidthMm &&
      a <= size.maxWidthMm &&
      b >= size.minHeightMm &&
      b <= size.maxHeightMm;
    if (!fits(w, h) && !fits(h, w)) {
      issues.push(
        `Size must be between ${size.minWidthMm}×${size.minHeightMm} mm and ${size.maxWidthMm}×${size.maxHeightMm} mm.`,
      );
    }
  }
  if (size.square && w !== h) issues.push("Width and height must be equal.");

  if (!params.orientations.includes(config.orientation)) {
    issues.push("That orientation is not available for this product.");
  } else if (config.orientation === "landscape" && w < h) {
    issues.push("Landscape needs width ≥ height.");
  } else if (config.orientation === "portrait" && w > h) {
    issues.push("Portrait needs height ≥ width.");
  }

  for (const group of params.optionGroups) {
    const chosen = config.options[group.id];
    if (!chosen || !group.choices.some((c) => c.id === chosen)) {
      issues.push(`Choose a ${group.label.toLowerCase()}.`);
    }
  }
  for (const key of Object.keys(config.options)) {
    if (!params.optionGroups.some((g) => g.id === key)) {
      issues.push(`Unknown option "${key}".`);
    }
  }

  if (config.quantity < q.min) issues.push(`Minimum quantity is ${q.min}.`);
  if (config.quantity > q.max) issues.push(`Maximum quantity is ${q.max}.`);
  if ((config.quantity - q.min) % q.step !== 0) {
    issues.push(`Quantity must be in steps of ${q.step}.`);
  }
  return issues;
}

/** Unit price before volume discount, for a given configuration. */
export function listUnitPrice(
  product: Pick<PricedProduct, "params" | "pricing">,
  config: ProductConfig,
): number {
  const { pricing, params } = product;
  let multiplier = 1;
  let add = 0;
  for (const group of params.optionGroups) {
    const choice = group.choices.find((c) => c.id === config.options[group.id]);
    if (!choice) continue;
    multiplier *= choice.multiplier ?? 1;
    add += choice.addPerUnit ?? 0;
  }
  const area = areaCm2(config.widthMm, config.heightMm);
  const raw = (pricing.baseUnit + area * pricing.ratePerCm2) * multiplier + add;
  return Math.max(pricing.minUnitPrice, Math.round(raw));
}

/**
 * Price one configured line. Throws ConfigError for invalid configurations,
 * so a tampered request can never be priced.
 */
export function quote(
  product: PricedProduct,
  config: ProductConfig,
  globalTiers: Tier[],
  tax: TaxSettings,
): PriceQuote {
  const issues = validateConfig(product.params, config);
  if (issues.length) throw new ConfigError(issues);

  const tiers = product.tiers.length ? product.tiers : globalTiers;
  const listUnit = listUnitPrice(product, config);
  const tier = tierFor(config.quantity, tiers);
  const discountPct = tier?.discountPct ?? 0;
  const unitPrice = Math.round((listUnit * (100 - discountPct)) / 100);

  const setupFee = product.pricing.setupFee;
  const listTotal = listUnit * config.quantity + setupFee;
  const lineTotal = unitPrice * config.quantity + setupFee;

  const next = nextTierAfter(config.quantity, tiers);
  return {
    areaCm2: areaCm2(config.widthMm, config.heightMm),
    listUnit,
    discountPct,
    unitPrice,
    quantity: config.quantity,
    listTotal,
    discount: listTotal - lineTotal,
    setupFee,
    lineTotal,
    tax: inclusiveTax(lineTotal, tax.taxRateBps),
    taxRateBps: tax.taxRateBps,
    nextTier: next
      ? {
          minQty: next.minQty,
          discountPct: next.discountPct,
          unitPrice: Math.round((listUnit * (100 - next.discountPct)) / 100),
        }
      : null,
  };
}

export interface CartSettings extends TaxSettings {
  deliveryFee: number;
  freeDeliveryOver: number;
}

export interface CartTotals {
  /** Sum of list totals (before volume discounts). */
  subtotal: number;
  discount: number;
  delivery: number;
  /** Final amount payable, tax-inclusive. */
  total: number;
  /** GST portion of total. */
  tax: number;
}

/** Totals for a whole cart / order. Delivery is waived over a threshold or for pickup. */
export function cartTotals(
  lines: Pick<PriceQuote, "listTotal" | "lineTotal">[],
  settings: CartSettings,
  fulfilment: "DELIVERY" | "PICKUP",
): CartTotals {
  const subtotal = lines.reduce((s, l) => s + l.listTotal, 0);
  const goods = lines.reduce((s, l) => s + l.lineTotal, 0);
  const delivery =
    fulfilment === "PICKUP" || lines.length === 0 || goods >= settings.freeDeliveryOver
      ? 0
      : settings.deliveryFee;
  const total = goods + delivery;
  return {
    subtotal,
    discount: subtotal - goods,
    delivery,
    total,
    tax: inclusiveTax(total, settings.taxRateBps),
  };
}
