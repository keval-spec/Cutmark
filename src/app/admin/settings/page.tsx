import { getSettings } from "@/lib/settings";
import { prisma } from "@/lib/prisma";
import { SettingsForm, DemoReset } from "@/components/admin/settings-form";

export const metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const [s, counts] = await Promise.all([
    getSettings(),
    Promise.all([prisma.user.count(), prisma.order.count(), prisma.proof.count(), prisma.printFile.count()]),
  ]);
  const storageDriver = process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL ? "Supabase Storage" : "Local disk (.storage/)";
  const email = process.env.RESEND_API_KEY ? "Resend (email + in-app)" : "In-app only (set RESEND_API_KEY to email)";

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-3xl font-bold">Settings</h1>
      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="mb-4 font-display text-lg font-bold">Tax & delivery</h2>
        <SettingsForm taxRateBps={s.taxRateBps} deliveryFee={s.deliveryFee} freeDeliveryOver={s.freeDeliveryOver} />
      </section>
      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="mb-4 font-display text-lg font-bold">System</h2>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          {[
            ["Currency", `${s.currency} · prices include ${s.taxLabel}`],
            ["Payments", "Simulated (DemoPaymentProvider)"],
            ["File storage", storageDriver],
            ["Notifications", email],
            ["Next order number", `CM-${String(s.orderNumberSeq + 1).padStart(6, "0")}`],
            ["Data", `${counts[0]} users · ${counts[1]} orders · ${counts[2]} proofs · ${counts[3]} print files`],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl bg-surface-2 p-3"><dt className="text-xs text-muted">{k}</dt><dd className="font-semibold">{v}</dd></div>
          ))}
        </dl>
      </section>
      {s.demoMode && (
        <section className="rounded-2xl border-2 border-hot/30 bg-hot-soft/40 p-6">
          <h2 className="font-display text-lg font-bold">Demo reset</h2>
          <p className="mb-4 mt-1 text-sm text-muted">Restores 7 demo accounts, 42 orders across every stage, proofs, invoices and the gallery. Use before a presentation.</p>
          <DemoReset />
        </section>
      )}
    </div>
  );
}
