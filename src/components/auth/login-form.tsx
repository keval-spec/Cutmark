"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSession, signIn } from "next-auth/react";
import { Loader2, ShieldCheck, UserRound, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { homeFor } from "@/lib/auth/next-url";

const DEMO = [
  { role: "Customer", email: "aarav@cutmark.test", password: "Customer!234", icon: UserRound, note: "Orders, proofs, reorder" },
  { role: "Admin", email: "admin@cutmark.test", password: "Admin!234", icon: ShieldCheck, note: "Production console" },
];

export function LoginForm({ next }: { next: string | null }) {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function login(email: string, password: string, key: string) {
    setLoading(key);
    setError(null);
    const res = await signIn("credentials", { email, password, redirect: false });
    if (!res || res.error) {
      setLoading(null);
      setError("That email and password don't match an account.");
      return;
    }
    const session = await getSession();
    router.push(next ?? homeFor(session?.user?.role));
    router.refresh();
  }

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          login(String(fd.get("email")), String(fd.get("password")), "form");
        }}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" required autoComplete="email" placeholder="you@company.com" autoFocus />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password">Password</Label>
          <PasswordInput id="password" name="password" required autoComplete="current-password" placeholder="••••••••" />
        </div>
        {error && (
          <p role="alert" className="rounded-xl bg-hot-soft px-3 py-2 text-sm text-hot">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" disabled={!!loading} className="w-full">
          {loading === "form" && <Loader2 className="h-4 w-4 animate-spin" />}
          {loading === "form" ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <div className="my-6 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-muted">
        <span className="h-px flex-1 bg-border" /> Or try the demo <span className="h-px flex-1 bg-border" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {DEMO.map(({ role, email, password, icon: Icon, note }) => (
          <button
            key={role}
            type="button"
            disabled={!!loading}
            onClick={() => login(email, password, role)}
            className="group flex items-center gap-3 rounded-2xl border border-border bg-surface p-3.5 text-left transition-all hover:border-ink hover:shadow-sm disabled:opacity-60"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
              {loading === role ? <Loader2 className="h-5 w-5 animate-spin" /> : <Icon className="h-5 w-5" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">{role}</span>
              <span className="block truncate text-xs text-muted">{note}</span>
            </span>
            <ArrowRight className="h-4 w-4 text-muted transition-transform group-hover:translate-x-0.5" />
          </button>
        ))}
      </div>
      <p className="mt-3 text-center font-mono text-[11px] text-muted">
        aarav@cutmark.test · Customer!234 &nbsp;|&nbsp; admin@cutmark.test · Admin!234
      </p>

      <p className="mt-8 text-center text-sm text-muted">
        New to Cutmark?{" "}
        <Link href={next ? `/register?next=${encodeURIComponent(next)}` : "/register"} className="font-semibold text-accent hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
