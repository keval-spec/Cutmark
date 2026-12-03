/**
 * Cart pricing — always recomputed server-side from current catalogue data.
 * Used by the cart page, checkout page and the checkout API.
 */
import { prisma } from "@/lib/prisma";
import type { DesignDocument, ProductConfig, ProductParams, ProductPricing } from "@/lib/catalog/types";
import { cartTotals, ConfigError, quote, type PriceQuote, type Tier } from "@/lib/pricing";
import { getGlobalTiers } from "@/lib/catalog/queries";
import { getSettings } from "@/lib/settings";

export interface CartLine {
  id: string;
  productId: string;
  productSlug: string;
  productName: string;
  divisionName: string;
  supportsCsv: boolean;
  params: ProductParams;
  config: ProductConfig;
  design: { id: string; name: string; source: "DESIGNER" | "UPLOAD"; data: DesignDocument | null; uploadName: string | null } | null;
  csv: { key: string; rows: number; mapping: Record<string, string> } | null;
  quote: PriceQuote | null;
  issues: string[];
  reorderOfId: string | null;
}

export async function getCart(userId: string) {
  const [items, globalTiers, settings] = await Promise.all([
    prisma.cartItem.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      include: {
        product: { include: { division: { select: { name: true } }, volumeTiers: { select: { minQty: true, discountPct: true } } } },
        design: { select: { id: true, name: true, source: true, data: true, uploadName: true } },
      },
    }),
    getGlobalTiers(),
    getSettings(),
  ]);

  const lines: CartLine[] = items.map((it) => {
    const params = it.product.params as unknown as ProductParams;
    const config = { ...(it.config as unknown as ProductConfig), quantity: it.quantity };
    let q: PriceQuote | null = null;
    const issues: string[] = [];
    if (!it.product.active) issues.push("This product is no longer available.");
    else {
      try {
        q = quote(
          { params, pricing: it.product.pricing as unknown as ProductPricing, tiers: it.product.volumeTiers as Tier[] },
          config,
          globalTiers,
          { taxRateBps: settings.taxRateBps },
        );
      } catch (e) {
        issues.push(...(e instanceof ConfigError ? e.issues : ["Could not price this item."]));
      }
    }
    return {
      id: it.id,
      productId: it.productId,
      productSlug: it.product.slug,
      productName: it.product.name,
      divisionName: it.product.division.name,
      supportsCsv: it.product.supportsCsv,
      params,
      config,
      design: it.design
        ? { ...it.design, data: (it.design.data as unknown as DesignDocument) ?? null }
        : null,
      csv: it.csvPath ? { key: it.csvPath, rows: it.csvRows ?? 0, mapping: (it.csvMapping as Record<string, string>) ?? {} } : null,
      quote: q,
      issues,
      reorderOfId: it.reorderOfId,
    };
  });

  const priced = lines.filter((l) => l.quote).map((l) => l.quote!);
  const cartSettings = {
    taxRateBps: settings.taxRateBps,
    deliveryFee: settings.deliveryFee,
    freeDeliveryOver: settings.freeDeliveryOver,
  };
  return {
    lines,
    settings: cartSettings,
    totals: {
      DELIVERY: cartTotals(priced, cartSettings, "DELIVERY"),
      PICKUP: cartTotals(priced, cartSettings, "PICKUP"),
    },
    hasIssues: lines.some((l) => l.issues.length > 0),
  };
}

export type CartView = Awaited<ReturnType<typeof getCart>>;
