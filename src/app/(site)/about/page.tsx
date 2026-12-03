import type { Metadata } from "next";
import { PageBanner } from "@/components/site/page-banner";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "About" };

const STATS = [
  ["6", "print divisions"],
  ["12", "parameter-driven products"],
  ["1", "owned platform"],
  ["0", "quote forms"],
];

export default function AboutPage() {
  return (
    <>
      <PageBanner
        crumbs={[{ label: "About" }]}
        title="A print house that runs on one platform"
        lead="Cutmark brings six print divisions under one roof — and one system that takes every job from configuration to completed."
      />
      <div className="mx-auto max-w-5xl px-4 pt-14 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-4">
          {STATS.map(([n, l]) => (
            <div key={l} className="cropmarks rounded-3xl border border-border bg-surface p-6 text-center">
              <p className="font-display text-5xl font-bold text-accent">{n}</p>
              <p className="mt-1 text-sm text-muted">{l}</p>
            </div>
          ))}
        </div>
        <div className="mt-14 grid gap-10 md:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold">Why we built it</h2>
            <p className="mt-3 text-muted">
              Generic print stores stop at an artwork upload. We wanted the platform to do real production work the moment
              an order lands: price it accurately, constrain the design to what can actually be printed, version every
              proof, and hand the floor a production-ready file.
            </p>
          </div>
          <div>
            <h2 className="text-2xl font-bold">How it works inside</h2>
            <p className="mt-3 text-muted">
              Products are described by parameters, not SKUs. Templates define printable areas and fitting rules. The same
              rendering engine draws your preview, your proof and the final print file — so what you approve is exactly what
              we print.
            </p>
          </div>
        </div>
        <div className="mt-14 text-center">
          <ButtonLink href="/products" size="lg">Explore the catalogue</ButtonLink>
        </div>
      </div>
    </>
  );
}
