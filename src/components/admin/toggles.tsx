"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/** Generic PATCH switch used by customer / catalogue tables. */
export function PatchSwitch({ url, field, value, label, confirmOff }: { url: string; field: string; value: boolean; label: string; confirmOff?: string }) {
  const router = useRouter();
  const [on, setOn] = useState(value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        disabled={busy}
        onClick={async () => {
          if (on && confirmOff && !confirm(confirmOff)) return;
          setBusy(true);
          setError(null);
          const res = await fetch(url, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ [field]: !on }) });
          if (res.ok) { setOn(!on); router.refresh(); }
          else setError((await res.json().catch(() => null))?.error?.message ?? "Failed");
          setBusy(false);
        }}
        className={cn("relative h-5 w-9 rounded-full transition-colors disabled:opacity-60", on ? "bg-fresh" : "bg-border-strong")}
      >
        <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all", on ? "left-[18px]" : "left-0.5")} />
      </button>
      {busy && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted" />}
      {error && <span className="text-xs text-hot">{error}</span>}
    </span>
  );
}

export function RoleSelect({ id, role, self }: { id: string; role: "CUSTOMER" | "ADMIN"; self: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <select
      defaultValue={role}
      disabled={self || busy}
      aria-label="Role"
      onChange={async (e) => {
        setBusy(true);
        const res = await fetch(`/api/admin/users/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: e.target.value }) });
        if (!res.ok) alert((await res.json().catch(() => null))?.error?.message ?? "Failed");
        router.refresh();
        setBusy(false);
      }}
      className="h-8 rounded-lg border border-border bg-bg px-2 text-xs disabled:opacity-60"
    >
      <option value="CUSTOMER">Customer</option>
      <option value="ADMIN">Admin</option>
    </select>
  );
}
