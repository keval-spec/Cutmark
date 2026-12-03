import { CheckCircle2 } from "lucide-react";

/** Split layout for sign-in / sign-up: form left, brand panel right. */
export function AuthShell({ title, lead, children }: { title: string; lead: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_0.9fr] lg:py-16">
      <div className="mx-auto w-full max-w-md">
        <h1 className="text-4xl font-bold">{title}</h1>
        <p className="mt-2 text-muted">{lead}</p>
        <div className="mt-8">{children}</div>
      </div>
      <aside className="mat-dark relative hidden overflow-hidden rounded-[32px] p-10 text-white lg:block">
        <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-accent/30 blur-3xl" aria-hidden />
        <p className="font-mono text-xs text-white/50">YOUR CUTMARK ACCOUNT</p>
        <h2 className="mt-3 text-3xl font-bold">Everything you print, remembered.</h2>
        <ul className="mt-8 space-y-4">
          {[
            "Live order tracking from proof to dispatch",
            "Versioned proofs — approve or request changes",
            "Saved designs and one-click reorder",
            "Downloadable GST invoices",
          ].map((t) => (
            <li key={t} className="flex gap-3 text-white/85">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" /> {t}
            </li>
          ))}
        </ul>
        <div className="mt-12 rounded-2xl border border-white/10 bg-white/5 p-5">
          <p className="text-sm text-white/70">“We ordered 1,800 bibs from one CSV and every name fit. Proof to delivery in four days.”</p>
          <p className="mt-3 text-sm font-semibold">Aarav Shah · Monsoon Runners Club</p>
        </div>
      </aside>
    </div>
  );
}
