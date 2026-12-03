"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { notifyCartChanged } from "@/components/site/use-cart-count";

export function ReorderButton({ orderId, size = "md", variant = "outline" }: { orderId: string; size?: "sm" | "md"; variant?: "outline" | "primary" | "secondary" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col items-start">
      <Button
        variant={variant}
        size={size}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          const res = await fetch(`/api/orders/${orderId}/reorder`, { method: "POST" });
          if (!res.ok) {
            setError((await res.json().catch(() => null))?.error?.message ?? "Could not reorder.");
            setBusy(false);
            return;
          }
          notifyCartChanged();
          router.push("/cart?added=1");
        }}
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />} Reorder
      </Button>
      {error && <span className="mt-1 text-xs text-hot">{error}</span>}
    </span>
  );
}
