"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, X, Check } from "lucide-react";
import type { ProductPricing } from "@/lib/catalog/types";
import { Button } from "@/components/ui/button";

const rupees = (p: number) => (p / 100).toString();
const paise = (r: string) => Math.round(Number(r) * 100);

export function PricingEditor({ productId, pricing, tiers: initialTiers, sample }: { productId: string; pricing: ProductPricing; tiers: { minQty: number; discountPct: number }[]; sample: string }) {
  const router = useRouter();
  const [p, setP] = useState({ baseUnit: rupees(pricing.baseUnit), ratePerCm2: rupees(pricing.ratePerCm2), setupFee: rupees(pricing.setupFee), minUnitPrice: rupees(pricing.minUnitPrice) });
  const [tiers, setTiers] = useState(initialTiers.map((t) => ({ minQty: String(t.minQty), discountPct: String(t.discountPct) })));
  const [state, setState] = useState<"idle" | "busy" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setState("busy");
    setError(null);
    const res = await fetch(`/api/admin/products/${productId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pricing: { baseUnit: paise(p.baseUnit), ratePerCm2: Math.round(Number(p.ratePerCm2) * 100 * 100) / 100, setupFee: paise(p.setupFee), minUnitPrice: paise(p.minUnitPrice) },
        tiers: tiers.filter((t) => t.minQty && t.discountPct).map((t) => ({ minQty: Number(t.minQty), discountPct: Number(t.discountPct) })),
      }),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => null);
      setError(d?.error?.message ?? "Save failed");
      setState("idle");
      return;
    }
    setState("saved");
    router.refresh();
    setTimeout(() => setState("idle"), 2000);
  }

  const field = (k: keyof typeof p, label: string, hint: string) => (
    <label className="block">
      <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">{label}</span>
      <span className="mt-1 flex h-8 items-center rounded-lg border border-border bg-bg px-2 focus-within:border-ink">
        <span className="text-xs text-muted">₹</span>
        <input type="number" min={0} step="0.01" value={p[k]} onChange={(e) => setP({ ...p, [k]: e.target.value })} className="w-full bg-transparent px-1 font-mono text-xs outline-none" />
      </span>
      <span className="text-[10px] text-muted">{hint}</span>
    </label>
  );

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {field("baseUnit", "Base / unit", "per piece")}
        {field("ratePerCm2", "Rate / cm²", "× area")}
        {field("setupFee", "Setup", "once per line")}
        {field("minUnitPrice", "Min / unit", "floor")}
      </div>
      <div>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">Volume tiers (override global)</span>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {tiers.map((t, i) => (
            <span key={i} className="flex items-center gap-1 rounded-lg border border-border bg-bg px-1.5 py-1 text-xs">
              <input aria-label="Min quantity" type="number" min={2} value={t.minQty} onChange={(e) => setTiers(tiers.map((x, j) => (j === i ? { ...x, minQty: e.target.value } : x)))} className="w-14 bg-transparent font-mono outline-none" />+
              <input aria-label="Discount percent" type="number" min={1} max={80} value={t.discountPct} onChange={(e) => setTiers(tiers.map((x, j) => (j === i ? { ...x, discountPct: e.target.value } : x)))} className="w-8 bg-transparent text-right font-mono outline-none" />%
              <button type="button" aria-label="Remove tier" onClick={() => setTiers(tiers.filter((_, j) => j !== i))} className="text-muted hover:text-hot"><X className="h-3 w-3" /></button>
            </span>
          ))}
          {tiers.length < 8 && <button type="button" onClick={() => setTiers([...tiers, { minQty: "", discountPct: "" }])} className="flex items-center gap-1 rounded-lg border border-dashed border-border-strong px-2 py-1 text-xs text-muted hover:border-ink hover:text-ink"><Plus className="h-3 w-3" /> Tier</button>}
          {tiers.length === 0 && <span className="self-center text-xs text-muted">Uses global tiers</span>}
        </div>
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted">{error ? <span className="text-hot">{error}</span> : <>Default config now: <strong className="font-mono">{sample}</strong></>}</span>
        <Button size="sm" variant="dark" onClick={save} disabled={state === "busy"}>
          {state === "busy" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : state === "saved" ? <Check className="h-3.5 w-3.5" /> : null} {state === "saved" ? "Saved" : "Save pricing"}
        </Button>
      </div>
    </div>
  );
}
