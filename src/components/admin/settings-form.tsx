"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { Loader2, Check, RotateCcw, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export function SettingsForm({ taxRateBps, deliveryFee, freeDeliveryOver }: { taxRateBps: number; deliveryFee: number; freeDeliveryOver: number }) {
  const router = useRouter();
  const [v, setV] = useState({ tax: String(taxRateBps / 100), fee: String(deliveryFee / 100), free: String(freeDeliveryOver / 100) });
  const [state, setState] = useState<"idle" | "busy" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    setError(null);
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taxRateBps: Math.round(Number(v.tax) * 100), deliveryFee: Math.round(Number(v.fee) * 100), freeDeliveryOver: Math.round(Number(v.free) * 100) }),
    });
    if (!res.ok) {
      setError((await res.json().catch(() => null))?.error?.message ?? "Save failed");
      setState("idle");
      return;
    }
    setState("saved");
    router.refresh();
    setTimeout(() => setState("idle"), 2000);
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <div><Label htmlFor="tax">GST rate (%)</Label><Input id="tax" type="number" step="0.01" min={0} max={50} value={v.tax} onChange={(e) => setV({ ...v, tax: e.target.value })} /></div>
        <div><Label htmlFor="fee">Delivery fee (₹)</Label><Input id="fee" type="number" step="1" min={0} value={v.fee} onChange={(e) => setV({ ...v, fee: e.target.value })} /></div>
        <div><Label htmlFor="free">Free delivery over (₹)</Label><Input id="free" type="number" step="1" min={0} value={v.free} onChange={(e) => setV({ ...v, free: e.target.value })} /></div>
      </div>
      <p className="text-xs text-muted">Prices are tax-inclusive: changing GST changes the tax portion shown on new quotes and invoices, not the list price.</p>
      <div className="flex items-center gap-3">
        <Button type="submit" variant="dark" disabled={state === "busy"}>
          {state === "busy" ? <Loader2 className="h-4 w-4 animate-spin" /> : state === "saved" ? <Check className="h-4 w-4" /> : null} {state === "saved" ? "Saved" : "Save settings"}
        </Button>
        {error && <span className="text-sm text-hot">{error}</span>}
      </div>
    </form>
  );
}

export function DemoReset() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-3">
      <Button
        variant="danger"
        disabled={busy}
        onClick={async () => {
          if (!confirm("Reset ALL demo data? Orders, customers, designs and settings return to the seeded state and everyone is signed out.")) return;
          setBusy(true);
          setError(null);
          const res = await fetch("/api/admin/demo/reset", { method: "POST" });
          if (!res.ok) {
            setError((await res.json().catch(() => null))?.error?.message ?? "Reset failed");
            setBusy(false);
            return;
          }
          // Accounts were recreated with new ids — start a fresh session.
          await signOut({ callbackUrl: "/login?reset=1" });
        }}
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />} {busy ? "Reseeding…" : "Reset demo data"}
      </Button>
      {error && <p className="flex items-center gap-1.5 text-sm text-hot"><AlertTriangle className="h-4 w-4" /> {error}</p>}
    </div>
  );
}
