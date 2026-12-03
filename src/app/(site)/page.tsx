import { ArrowRight, Brush, FileCheck2, Printer, SlidersHorizontal, FileSpreadsheet, Sparkles } from "lucide-react";
import { getCatalog, getGallery } from "@/lib/catalog/queries";
import { DivisionTile } from "@/components/catalog/division-tile";
import { HomeCalculator } from "@/components/catalog/home-calculator";
import { GalleryGrid } from "@/components/catalog/gallery-grid";
import { ProductMockup } from "@/components/catalog/product-mockup";
import { Marquee } from "@/components/site/marquee";
import { ButtonLink } from "@/components/ui/button";
import { Eyebrow, SectionHeading } from "@/components/ui/eyebrow";
import { formatMoney } from "@/lib/money";

export const revalidate = 300;

const STEPS = [
  { icon: SlidersHorizontal, title: "Configure", body: "Pick size, material and quantity. The price updates as you go — volume discounts apply automatically." },
  { icon: Brush, title: "Design", body: "Edit a template inside the printable area, or upload finished artwork (PDF, SVG, AI, PNG)." },
  { icon: FileCheck2, title: "Proof", body: "Approve a versioned proof, or ask for changes. Nothing prints until you approve." },
  { icon: Printer, title: "Print", body: "Production-ready files are generated automatically and your job moves through our floor." },
];

export default async function HomePage() {
  const [{ divisions, globalTiers, taxRateBps }, gallery] = await Promise.all([getCatalog(), getGallery(undefined, 6)]);
  const all = divisions.flatMap((d) => d.products);
  const bib = all.find((p) => p.slug === "race-bibs");
  const sticker = all.find((p) => p.slug === "custom-vinyl-stickers");
  const board = all.find((p) => p.slug === "mtb-handlebar-board");
  const bibArt = bib?.art ?? null;
  const cheapest = Math.min(...all.map((p) => p.fromUnit));

  return (
    <>
      {/* Hero */}
      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        <div className="relative overflow-hidden rounded-[36px] border border-border bg-gradient-to-br from-[#fff3ee] via-surface to-[#f1efe9]">
          <div className="absolute -left-20 top-1/2 h-80 w-80 -translate-y-1/2 rounded-full bg-accent/10 blur-3xl" aria-hidden />
          <div className="relative grid items-center gap-10 px-6 py-12 md:px-12 lg:grid-cols-[1.05fr_1fr] lg:py-20">
            <div className="animate-rise">
              <Eyebrow>Web-to-print · six divisions · one platform</Eyebrow>
              <h1 className="mt-5 text-[2.6rem] font-bold leading-[1.02] sm:text-6xl lg:text-[4.2rem]">
                Print that <span className="relative whitespace-nowrap text-accent">fits<svg className="absolute -bottom-1.5 left-0 h-3 w-full" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden><path d="M1 6 Q 50 0 99 5" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" /></svg></span>.
                <br />
                Every size, every name.
              </h1>
              <p className="mt-6 max-w-lg text-lg text-muted">
                Labels, race numbers, MTB boards, stamps, trophies and laser-cut work — priced instantly, designed in your
                browser, proofed before anything hits the press.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <ButtonLink href="/products" size="lg">Start an order <ArrowRight className="h-4 w-4" /></ButtonLink>
                <ButtonLink href="#calculator" size="lg" variant="dark">Instant price</ButtonLink>
              </div>
              <div className="mt-10 inline-flex items-stretch overflow-hidden rounded-2xl border border-border bg-surface/80 backdrop-blur">
                <div className="px-5 py-3">
                  <p className="text-xs text-muted">From</p>
                  <p className="font-mono text-lg font-semibold tnum">{formatMoney(cheapest)}</p>
                </div>
                <div className="border-l border-border px-5 py-3">
                  <p className="text-xs text-muted">Volume savings</p>
                  <p className="font-mono text-lg font-semibold text-fresh">up to 25%</p>
                </div>
                <div className="hidden border-l border-border px-5 py-3 sm:block">
                  <p className="text-xs text-muted">Proof turnaround</p>
                  <p className="font-mono text-lg font-semibold">&lt; 24 h</p>
                </div>
              </div>
            </div>

            <div className="relative mx-auto aspect-square w-full max-w-[520px]">
              {bib?.art && (
                <div className="animate-float absolute left-[2%] top-[6%] w-[68%] [--r:-6deg]">
                  <div className="cropmarks overflow-hidden rounded-3xl shadow-2xl">
                    <ProductMockup doc={bib.art} productSlug={bib.slug} className="aspect-[4/3] w-full" fill={0.8} idPrefix="hero-bib" />
                  </div>
                </div>
              )}
              {board?.art && (
                <div className="animate-float absolute bottom-[4%] right-[0%] w-[58%] [--r:5deg]" style={{ animationDelay: "-2s" }}>
                  <div className="overflow-hidden rounded-3xl shadow-2xl">
                    <ProductMockup doc={board.art} productSlug={board.slug} className="aspect-[4/3] w-full" dark fill={0.78} idPrefix="hero-board" />
                  </div>
                </div>
              )}
              {sticker?.art && (
                <div className="animate-float absolute bottom-[14%] left-[8%] w-[30%] [--r:-12deg]" style={{ animationDelay: "-4s" }}>
                  <ProductMockup doc={sticker.art} productSlug={sticker.slug} className="aspect-square w-full rounded-full bg-transparent" fill={0.92} idPrefix="hero-st" />
                </div>
              )}
              <div className="absolute right-[4%] top-[2%] rounded-2xl bg-ink px-4 py-3 text-white shadow-xl">
                <p className="flex items-center gap-1.5 text-xs text-white/60"><FileSpreadsheet className="h-3.5 w-3.5 text-accent" /> CSV merge</p>
                <p className="font-mono text-sm font-semibold">1,800 bibs · 1 upload</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto mt-8 max-w-7xl px-4 sm:px-6">
        <Marquee items={divisions.map((d) => d.name)} />
      </section>

      {/* Product hub */}
      <section className="mx-auto mt-24 max-w-7xl px-4 sm:px-6">
        <SectionHeading
          eyebrow="Product hub"
          title={<>Six divisions. <span className="text-muted">Zero SKU bloat.</span></>}
          lead="Every product is parameter-driven — choose any size in range, any material, any quantity. One product, hundreds of variants."
          action={<ButtonLink href="/products" variant="outline">All products <ArrowRight className="h-4 w-4" /></ButtonLink>}
        />
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {divisions.map((d, i) => <DivisionTile key={d.slug} division={d} index={i} />)}
        </div>
      </section>

      {/* Calculator */}
      <section id="calculator" className="mx-auto mt-24 max-w-7xl scroll-mt-32 px-4 sm:px-6">
        <SectionHeading
          eyebrow="Instant price"
          title="No quote forms. Just the price."
          lead="Change anything and the price updates in real time — GST included, volume discounts applied automatically from 100 units."
        />
        <div className="mt-10">
          <HomeCalculator divisions={divisions} globalTiers={globalTiers} taxRateBps={taxRateBps} />
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto mt-24 max-w-7xl scroll-mt-32 px-4 sm:px-6">
        <SectionHeading align="center" eyebrow="How it works" title="From idea to press in four steps" />
        <ol className="mt-12 grid gap-5 md:grid-cols-4">
          {STEPS.map(({ icon: Icon, title, body }, i) => (
            <li key={title} className="cropmarks relative rounded-3xl border border-border bg-surface p-6">
              <span className="font-mono text-xs text-muted">STEP 0{i + 1}</span>
              <span className="mt-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                <Icon className="h-6 w-6" />
              </span>
              <h3 className="mt-4 text-xl font-bold">{title}</h3>
              <p className="mt-2 text-sm text-muted">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Variable data band */}
      <section className="mx-auto mt-24 max-w-7xl px-4 sm:px-6">
        <div className="mat-dark relative grid items-center gap-10 overflow-hidden rounded-[36px] p-8 text-white md:p-14 lg:grid-cols-2">
          <div>
            <Eyebrow className="border-white/20 bg-white/10 text-white">Variable data engine</Eyebrow>
            <h2 className="mt-5 text-4xl font-bold md:text-5xl">One CSV. Every athlete gets their own number.</h2>
            <p className="mt-4 max-w-md text-white/70">
              Upload your entry list and Cutmark generates one production file per row — numbers and names shrink and
              track to fit, so “Venkatanarasimharajuvaripeta” fits as neatly as “Om”.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/products/race-bibs" size="lg">Try race bibs <ArrowRight className="h-4 w-4" /></ButtonLink>
              <ButtonLink href="/products/d/mtb-boards" size="lg" variant="light">MTB boards</ButtonLink>
            </div>
          </div>
          {bibArt && (
            <div className="relative mx-auto aspect-[4/3] w-full max-w-md">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="absolute inset-[8%] overflow-hidden rounded-2xl shadow-2xl"
                  style={{ transform: `translate(${i * 16 - 16}px, ${i * 12 - 12}px) rotate(${i * 5 - 5}deg)` }}
                >
                  <ProductMockup doc={bibArt} productSlug="race-bibs" className="h-full w-full" fill={0.86} idPrefix={`vd-${i}`} />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Gallery */}
      <section className="mx-auto mt-24 max-w-7xl px-4 sm:px-6">
        <SectionHeading
          eyebrow="Real work"
          title="Fresh off the press"
          lead="A few recent jobs across our divisions."
          action={<ButtonLink href="/gallery" variant="outline">Full gallery <ArrowRight className="h-4 w-4" /></ButtonLink>}
        />
        <div className="mt-10">
          <GalleryGrid items={gallery} filterable={false} />
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto mt-24 max-w-7xl px-4 sm:px-6">
        <div className="relative overflow-hidden rounded-[36px] bg-gradient-to-r from-accent to-[#ff8a3d] p-10 text-white md:p-14">
          <Sparkles className="absolute right-10 top-10 h-24 w-24 text-white/20" />
          <h2 className="max-w-2xl text-4xl font-bold md:text-5xl">Ready when your artwork is.</h2>
          <p className="mt-3 max-w-xl text-white/85">Create a free account to save designs, approve proofs and reorder any past job in one click.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href="/register" size="lg" variant="dark">Create account</ButtonLink>
            <ButtonLink href="/login" size="lg" variant="light">Try the demo login</ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
