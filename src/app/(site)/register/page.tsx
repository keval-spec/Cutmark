import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/authz";
import { homeFor, safeNext } from "@/lib/auth/next-url";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = { title: "Create account" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  const user = await getSessionUser();
  if (user) redirect(next ?? homeFor(user.role));
  return (
    <AuthShell title="Create your account" lead="Free to join. Save designs, approve proofs and reorder any job.">
      <RegisterForm next={next} />
    </AuthShell>
  );
}
