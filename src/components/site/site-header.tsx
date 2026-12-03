import Link from "next/link";
import { Sparkles, Truck, Headphones } from "lucide-react";
import { getNav } from "@/lib/catalog/nav";
import { Logo } from "@/components/site/logo";
import { ProductsMenu } from "@/components/site/products-menu";
import { HeaderActions } from "@/components/site/header-actions";
import { MobileNav } from "@/components/site/mobile-nav";

const LINKS = [
  { href: "/gallery", label: "Gallery" },
  { href: "/#how", label: "How it works" },
  { href: "/faq", label: "FAQ" },
  { href: "/contact", label: "Contact" },
];

export async function SiteHeader() {
  const nav = await getNav();
  return (
    <header className="sticky top-0 z-40">
      <div className="bg-ink text-[12.5px] text-white/80">
        <div className="mx-auto flex h-9 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <span className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-accent" />
            <span>
              <strong className="font-semibold text-white">Demo mode</strong>
              <span className="hidden sm:inline"> — payments are simulated, nothing is charged</span>
            </span>
          </span>
          <span className="hidden items-center gap-1.5 md:flex">
            <Truck className="h-3.5 w-3.5" /> Free delivery over <strong className="text-accent">₹2,500</strong> · GST included
          </span>
          <span className="hidden items-center gap-1.5 lg:flex">
            <Headphones className="h-3.5 w-3.5" /> +91 20 4000 1234
          </span>
        </div>
      </div>
      <div className="border-b border-border bg-bg/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center gap-2.5 px-4 sm:gap-4 sm:px-6">
          <MobileNav nav={nav} links={LINKS} />
          <Logo />
          <ProductsMenu nav={nav} />
          <nav className="ml-2 hidden items-center gap-1 lg:flex" aria-label="Main">
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="rounded-full px-3.5 py-2 text-sm font-medium text-ink/80 transition-colors hover:bg-surface-2 hover:text-ink"
              >
                {l.label}
              </Link>
            ))}
          </nav>
          <HeaderActions />
        </div>
      </div>
    </header>
  );
}
