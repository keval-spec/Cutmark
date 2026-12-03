import type { Metadata } from "next";
import { PageBanner } from "@/components/site/page-banner";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "FAQ" };

const FAQ: { q: string; a: string }[] = [
  { q: "How is my price calculated?", a: "Each product has a base price plus a rate per square centimetre, adjusted by the material and options you choose. A one-time setup fee covers plate and file preparation. Volume discounts apply automatically — from 100 units on most products — and every price you see includes 18% GST." },
  { q: "Do you accept my own artwork?", a: "Yes. Choose “Upload artwork” on any product and send a PDF, SVG, AI or PNG file (up to 10 MB). We check it and send you a proof before printing." },
  { q: "What is a proof and why do I need to approve it?", a: "A proof is an exact preview of what will be printed. Each revision is saved as v1, v2 and so on. Production files are only unlocked after you approve a version, so nothing prints without your sign-off." },
  { q: "Can you print a different number and name on every race bib?", a: "Yes. Race bibs, MTB boards, trophies and keychains support CSV variable data. Upload a spreadsheet and we generate one production file per row, shrinking and tracking text so long names still fit." },
  { q: "How do I reorder?", a: "Open any past order in your account and press Reorder. The same design and approved artwork are reused — no redesign needed. Prices are recalculated at today's rates." },
  { q: "Is this a real shop?", a: "Cutmark is a demo build. Checkout runs a simulated payment — nothing is charged and no card details are stored or sent anywhere." },
  { q: "How long does production take?", a: "Proofs are usually ready within one working day. Most jobs ship 2–4 working days after proof approval; trophies and laser-cut work can take a little longer." },
];

export default function FaqPage() {
  return (
    <>
      <PageBanner crumbs={[{ label: "FAQ" }]} title="Questions, answered" lead="Everything about pricing, artwork, proofs and production." />
      <div className="mx-auto max-w-3xl px-4 pt-12 sm:px-6">
        <div className="space-y-3">
          {FAQ.map((f, i) => (
            <details key={f.q} open={i === 0} className="group rounded-2xl border border-border bg-surface px-6 py-5 open:shadow-sm">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-lg font-bold">
                {f.q}
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xl transition-transform group-open:rotate-45 group-open:bg-accent group-open:text-white">+</span>
              </summary>
              <p className="mt-3 text-muted">{f.a}</p>
            </details>
          ))}
        </div>
        <div className="mt-12 rounded-3xl bg-ink p-8 text-center text-white">
          <p className="text-xl font-bold">Still have a question?</p>
          <p className="mt-1 text-white/70">Our studio team replies within a working day.</p>
          <ButtonLink href="/contact" className="mt-5">Contact the studio</ButtonLink>
        </div>
      </div>
    </>
  );
}
