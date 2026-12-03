import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/authz";
import { homeFor, safeNext } from "@/lib/auth/next-url";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const user = await getSessionUser();
  if (user) redirect(next ?? homeFor(user.role));
  return (
    <AuthShell title="Welcome back" lead="Sign in to track orders, approve proofs and reorder in one click.">
      {sp.reset && (
        <p role="status" className="mb-5 rounded-xl bg-fresh-soft p-3 text-sm text-fresh">Demo data was reset. Sign in again with a demo account.</p>
      )}
      <LoginForm next={next} />
    </AuthShell>
  );
}
