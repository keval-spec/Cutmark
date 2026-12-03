import Link from "next/link";
import { Phone, Mail, Clock, MapPin } from "lucide-react";
import { getNav } from "@/lib/catalog/nav";
import { Logo } from "@/components/site/logo";

const CONTACT = [
  { icon: Phone, label: "Call the studio", value: "+91 20 4000 1234" },
  { icon: Mail, label: "Artwork & quotes", value: "studio@cutmark.test" },
  { icon: Clock, label: "Opening hours", value: "Mon – Sat · 9 am – 7 pm" },
  { icon: MapPin, label: "Print floor", value: "Baner, Pune 411045" },
];

export async function SiteFooter() {
  const nav = await getNav();
  return (
    <footer className="mat-dark mt-24 text-white/75">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid gap-6 border-b border-white/10 py-10 sm:grid-cols-2 lg:grid-cols-4">
          {CONTACT.map(({ icon: Icon, label, value }) => (
            <div key={label} className="flex items-center gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-dashed border-white/30">
                <Icon className="h-5 w-5 text-accent" />
              </span>
              <div>
                <p className="text-xs text-white/50">{label}</p>
                <p className="font-semibold text-white">{value}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Logo light />
            <p className="mt-4 max-w-xs text-sm leading-relaxed">
              One owned platform for six print divisions. Configure, design, proof and order — and every job runs
              through one production console.
            </p>
            <p className="mt-5 inline-flex rounded-full border border-white/15 px-3 py-1 text-xs">
              Demo build · payments simulated
            </p>
          </div>
          <FooterCol title="Divisions" links={nav.map((d) => ({ href: `/products/d/${d.slug}`, label: d.name }))} />
          <FooterCol
            title="Studio"
            links={[
              { href: "/about", label: "About Cutmark" },
              { href: "/gallery", label: "Work gallery" },
              { href: "/faq", label: "FAQ" },
              { href: "/contact", label: "Contact" },
            ]}
          />
          <FooterCol
            title="Your account"
            links={[
              { href: "/login", label: "Sign in" },
              { href: "/register", label: "Create account" },
              { href: "/account/orders", label: "Orders & reorder" },
              { href: "/account/designs", label: "Saved designs" },
            ]}
          />
        </div>

        <div className="flex flex-col gap-2 border-t border-white/10 py-6 text-xs text-white/45 sm:flex-row sm:justify-between">
          <p>© 2026 Cutmark. Built for the Digital Heroes PRD (Level 2).</p>
          <p>Prices in INR, GST included.</p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div>
      <h3 className="font-display text-lg font-bold text-white">{title}</h3>
      <span className="mt-2 block h-0.5 w-8 bg-accent" />
      <ul className="mt-4 space-y-2.5 text-sm">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="transition-colors hover:text-accent">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
