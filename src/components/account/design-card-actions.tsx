"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Loader2 } from "lucide-react";

export function DeleteDesignButton({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      aria-label="Remove from saved designs"
      disabled={busy}
      onClick={async () => {
        if (!confirm("Remove this design from your saved designs?")) return;
        setBusy(true);
        await fetch(`/api/designs/${id}`, { method: "DELETE" });
        router.refresh();
      }}
      className="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-hot-soft hover:text-hot"
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
    </button>
  );
}

export function MarkAllRead() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: "{}" });
        router.refresh();
        setBusy(false);
      }}
      className="text-sm font-semibold text-accent hover:underline disabled:opacity-50"
    >
      Mark all as read
    </button>
  );
}
