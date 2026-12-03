import { describe, expect, it } from "vitest";
import {
  areaCm2,
  cartTotals,
  ConfigError,
  inclusiveTax,
  listUnitPrice,
  quote,
  tierFor,
  validateConfig,
  type PricedProduct,
} from "@/lib/pricing";
import { DIVISIONS, GLOBAL_TIERS } from "@/lib/demo/catalog-data";
import type { ProductConfig } from "@/lib/catalog/types";

const TAX = { taxRateBps: 1800 };

function product(slug: string): PricedProduct {
  for (const d of DIVISIONS) {
    const p = d.products.find((x) => x.slug === slug);
    if (p) return { params: p.params, pricing: p.pricing, tiers: p.tiers ?? [] };
  }
  throw new Error(`no product ${slug}`);
}

const stickers = product("custom-vinyl-stickers");
const stamp = product("self-inking-stamp");
const board = product("mtb-handlebar-board");

const stickerCfg = (over: Partial<ProductConfig> = {}): ProductConfig => ({
  ...stickers.params.defaultConfig,
  ...over,
  options: { ...stickers.params.defaultConfig.options, ...(over.options ?? {}) },
});

describe("helpers", () => {
  it("computes area in cm²", () => {
    expect(areaCm2(75, 75)).toBe(56.25);
    expect(areaCm2(210, 148)).toBe(310.8);
  });

  it("extracts the GST portion of an inclusive amount", () => {
    // ₹118 incl. 18% GST contains ₹18 of tax
    expect(inclusiveTax(11800, 1800)).toBe(1800);
    expect(inclusiveTax(11800, 0)).toBe(0);
  });

  it("picks the highest tier reached regardless of order", () => {
    const tiers = [...GLOBAL_TIERS].reverse();
    expect(tierFor(99, tiers)).toBeNull();
    expect(tierFor(100, tiers)?.discountPct).toBe(10);
    expect(tierFor(499, tiers)?.discountPct).toBe(15);
    expect(tierFor(5000, tiers)?.discountPct).toBe(25);
  });
});

describe("every seeded product's default config is valid and priceable", () => {
  for (const d of DIVISIONS) {
    for (const p of d.products) {
      it(p.slug, () => {
        const priced = { params: p.params, pricing: p.pricing, tiers: p.tiers ?? [] };
        expect(validateConfig(p.params, p.params.defaultConfig)).toEqual([]);
        const q = quote(priced, p.params.defaultConfig, GLOBAL_TIERS, TAX);
        expect(q.lineTotal).toBeGreaterThan(0);
        expect(Number.isInteger(q.lineTotal)).toBe(true);
      });
    }
  }
});

describe("unit price", () => {
  it("is base + area × rate for the default material", () => {
    // 600 + 56.25 × 30 = 2287.5 → 2288 paise
    expect(listUnitPrice(stickers, stickerCfg())).toBe(2288);
  });

  it("applies option multipliers", () => {
    const holo = listUnitPrice(stickers, stickerCfg({ options: { material: "holographic" } }));
    expect(holo).toBe(Math.round(2287.5 * 1.6));
  });

  it("stacks multipliers across groups", () => {
    const p = listUnitPrice(
      stickers,
      stickerCfg({ options: { material: "clear", shape: "diecut" } }),
    );
    expect(p).toBe(Math.round(2287.5 * 1.15 * 1.2));
  });

  it("adds flat per-unit extras after multipliers", () => {
    const slots = listUnitPrice(board, {
      ...board.params.defaultConfig,
      options: { material: "correx", mounting: "slots" },
    });
    const plain = listUnitPrice(board, board.params.defaultConfig);
    expect(slots - plain).toBe(1000);
  });

  it("never drops below the minimum unit price", () => {
    const tiny = listUnitPrice(stickers, stickerCfg({ widthMm: 25, heightMm: 25, orientation: "square" }));
    expect(tiny).toBe(stickers.pricing.minUnitPrice);
  });
});

describe("volume discounts", () => {
  it("gives no discount below the 100-unit floor", () => {
    const q = quote(stickers, stickerCfg({ quantity: 75 }), GLOBAL_TIERS, TAX);
    expect(q.discountPct).toBe(0);
    expect(q.discount).toBe(0);
    expect(q.nextTier).toMatchObject({ minQty: 100, discountPct: 10 });
  });

  it("applies 10% from exactly 100 units", () => {
    const q = quote(stickers, stickerCfg({ quantity: 100 }), GLOBAL_TIERS, TAX);
    expect(q.discountPct).toBe(10);
    expect(q.unitPrice).toBe(Math.round(2288 * 0.9));
    expect(q.lineTotal).toBe(q.unitPrice * 100 + stickers.pricing.setupFee);
    expect(q.discount).toBe(q.listTotal - q.lineTotal);
  });

  it("steps up through every global tier", () => {
    const pct = (qty: number) => quote(stickers, stickerCfg({ quantity: qty }), GLOBAL_TIERS, TAX).discountPct;
    expect([pct(100), pct(250), pct(500), pct(1000), pct(10000)]).toEqual([10, 15, 20, 25, 25]);
  });

  it("uses product-specific tiers instead of global ones when defined", () => {
    const cfg = { ...stamp.params.defaultConfig, quantity: 10 };
    expect(quote(stamp, cfg, GLOBAL_TIERS, TAX).discountPct).toBe(5);
    // 100 stamps would be 10% globally, but the stamp tiers cap at 15% from 50
    expect(quote(stamp, { ...cfg, quantity: 100 }, GLOBAL_TIERS, TAX).discountPct).toBe(15);
  });

  it("unit price is monotonically non-increasing with quantity", () => {
    let last = Infinity;
    for (let qty = 25; qty <= 2000; qty += 25) {
      const q = quote(stickers, stickerCfg({ quantity: qty }), GLOBAL_TIERS, TAX);
      expect(q.unitPrice).toBeLessThanOrEqual(last);
      last = q.unitPrice;
    }
  });
});

describe("validation rejects tampered configs", () => {
  const reject = (cfg: ProductConfig, p: PricedProduct = stickers) =>
    expect(() => quote(p, cfg, GLOBAL_TIERS, TAX)).toThrow(ConfigError);

  it("out-of-range size", () => reject(stickerCfg({ widthMm: 400 })));
  it("unknown material", () => reject(stickerCfg({ options: { material: "gold-leaf" } })));
  it("unknown option group", () => reject(stickerCfg({ options: { foil: "yes" } })));
  it("quantity below minimum", () => reject(stickerCfg({ quantity: 10 })));
  it("quantity off-step", () => reject(stickerCfg({ quantity: 110 })));
  it("quantity above maximum", () => reject(stickerCfg({ quantity: 20000 })));
  it("orientation mismatch", () => reject(stickerCfg({ widthMm: 100, heightMm: 50, orientation: "portrait" })));
  it("non-preset size on a preset-only product", () =>
    reject({ ...stamp.params.defaultConfig, widthMm: 50, heightMm: 20 }, stamp));
  it("non-square round stamp", () => {
    const round = product("round-rubber-stamp");
    reject({ ...round.params.defaultConfig, widthMm: 40, heightMm: 30 }, round);
  });

  it("accepts a preset rotated by orientation", () => {
    const plaque = product("engraved-plaque");
    const cfg = { ...plaque.params.defaultConfig, widthMm: 210, heightMm: 148, orientation: "landscape" as const };
    expect(validateConfig(plaque.params, cfg)).toEqual([]);
  });
});

describe("cart totals", () => {
  const settings = { taxRateBps: 1800, deliveryFee: 9900, freeDeliveryOver: 250000 };

  it("adds delivery under the free threshold and reports GST inside the total", () => {
    const t = cartTotals([{ listTotal: 120000, lineTotal: 100000 }], settings, "DELIVERY");
    expect(t).toEqual({
      subtotal: 120000,
      discount: 20000,
      delivery: 9900,
      total: 109900,
      tax: inclusiveTax(109900, 1800),
    });
  });

  it("waives delivery over the threshold and for pickup", () => {
    expect(cartTotals([{ listTotal: 300000, lineTotal: 260000 }], settings, "DELIVERY").delivery).toBe(0);
    expect(cartTotals([{ listTotal: 1000, lineTotal: 1000 }], settings, "PICKUP").delivery).toBe(0);
  });

  it("is zero for an empty cart", () => {
    expect(cartTotals([], settings, "DELIVERY").total).toBe(0);
  });
});
