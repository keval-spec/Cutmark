"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { registerSchema } from "@/lib/validation";

type FieldErrors = Partial<Record<"name" | "email" | "password" | "company" | "phone", string>>;

export function RegisterForm({ next }: { next: string | null }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<FieldErrors>({});

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const parsed = registerSchema.safeParse(data);
    if (!parsed.success) {
      const fe: FieldErrors = {};
      for (const issue of parsed.error.issues) fe[issue.path[0] as keyof FieldErrors] ??= issue.message;
      setFields(fe);
      return;
    }
    setFields({});
    setLoading(true);
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed.data),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      setError(body?.error?.message ?? "Could not create your account. Please try again.");
      setLoading(false);
      return;
    }
    await signIn("credentials", { email: parsed.data.email, password: parsed.data.password, redirect: false });
    router.push(next ?? "/account?welcome=1");
    router.refresh();
  }

  const err = (k: keyof FieldErrors) =>
    fields[k] ? <p className="text-xs text-hot">{fields[k]}</p> : null;

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="name">Full name</Label>
          <Input id="name" name="name" autoComplete="name" aria-invalid={!!fields.name} autoFocus />
          {err("name")}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="company">Company / club <span className="normal-case text-muted">(optional)</span></Label>
          <Input id="company" name="company" autoComplete="organization" />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" aria-invalid={!!fields.email} />
        {err("email")}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="phone">Phone <span className="normal-case text-muted">(optional)</span></Label>
        <Input id="phone" name="phone" type="tel" autoComplete="tel" placeholder="+91 98xxx xxxxx" aria-invalid={!!fields.phone} />
        {err("phone")}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">Password</Label>
        <PasswordInput id="password" name="password" autoComplete="new-password" aria-invalid={!!fields.password} />
        {err("password") ?? <p className="text-xs text-muted">At least 8 characters with a letter and a number.</p>}
      </div>
      {error && (
        <p role="alert" className="rounded-xl bg-hot-soft px-3 py-2 text-sm text-hot">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" disabled={loading} className="w-full">
        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
        {loading ? "Creating account…" : "Create account"}
      </Button>
      <p className="text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="font-semibold text-accent hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
