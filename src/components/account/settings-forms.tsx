"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";

type Status = { kind: "idle" } | { kind: "saving" } | { kind: "ok"; msg: string } | { kind: "error"; msg: string };

async function send(url: string, method: string, body: unknown) {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const details = data?.error?.details?.fieldErrors as Record<string, string[]> | undefined;
    const first = details && Object.values(details).flat()[0];
    throw new Error(first ?? data?.error?.message ?? "Something went wrong.");
  }
  return data;
}

function StatusLine({ s }: { s: Status }) {
  if (s.kind === "ok") return <p className="flex items-center gap-1.5 text-sm text-fresh"><CheckCircle2 className="h-4 w-4" /> {s.msg}</p>;
  if (s.kind === "error") return <p role="alert" className="text-sm text-hot">{s.msg}</p>;
  return null;
}

export function ProfileForm({ user }: { user: { name: string; email: string; company: string | null; phone: string | null } }) {
  const router = useRouter();
  const [s, setS] = useState<Status>({ kind: "idle" });
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setS({ kind: "saving" });
        try {
          await send("/api/account/profile", "PATCH", Object.fromEntries(new FormData(e.currentTarget)));
          setS({ kind: "ok", msg: "Profile saved." });
          router.refresh();
        } catch (err) {
          setS({ kind: "error", msg: (err as Error).message });
        }
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="p-name">Full name</Label><Input id="p-name" name="name" defaultValue={user.name} required /></div>
        <div className="space-y-1.5"><Label htmlFor="p-email">Email</Label><Input id="p-email" value={user.email} disabled readOnly /></div>
        <div className="space-y-1.5"><Label htmlFor="p-company">Company / club</Label><Input id="p-company" name="company" defaultValue={user.company ?? ""} /></div>
        <div className="space-y-1.5"><Label htmlFor="p-phone">Phone</Label><Input id="p-phone" name="phone" type="tel" defaultValue={user.phone ?? ""} /></div>
      </div>
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={s.kind === "saving"}>
          {s.kind === "saving" && <Loader2 className="h-4 w-4 animate-spin" />} Save profile
        </Button>
        <StatusLine s={s} />
      </div>
    </form>
  );
}

export function PasswordForm() {
  const [s, setS] = useState<Status>({ kind: "idle" });
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        setS({ kind: "saving" });
        try {
          await send("/api/account/password", "POST", Object.fromEntries(new FormData(form)));
          form.reset();
          setS({ kind: "ok", msg: "Password updated." });
        } catch (err) {
          setS({ kind: "error", msg: (err as Error).message });
        }
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="cur">Current password</Label><PasswordInput id="cur" name="currentPassword" autoComplete="current-password" required /></div>
        <div className="space-y-1.5"><Label htmlFor="new">New password</Label><PasswordInput id="new" name="newPassword" autoComplete="new-password" required /></div>
      </div>
      <div className="flex items-center gap-4">
        <Button type="submit" variant="dark" disabled={s.kind === "saving"}>
          {s.kind === "saving" && <Loader2 className="h-4 w-4 animate-spin" />} Change password
        </Button>
        <StatusLine s={s} />
      </div>
    </form>
  );
}
