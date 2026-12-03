import Link from "next/link";
import { ChevronRight, Home } from "lucide-react";

/** Breadcrumb band (template's breadcrumb section) with title. */
export function PageBanner({
  title,
  lead,
  crumbs,
  children,
}: {
  title: React.ReactNode;
  lead?: React.ReactNode;
  crumbs: { href?: string; label: string }[];
  children?: React.ReactNode;
}) {
  return (
    <section className="relative overflow-hidden border-b border-border">
      <div className="mat absolute inset-0 opacity-60" aria-hidden />
      <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-accent/10 blur-2xl" aria-hidden />
      <div className="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 md:py-14">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
          <Link href="/" className="hover:text-ink" aria-label="Home">
            <Home className="h-4 w-4" />
          </Link>
          {crumbs.map((c) => (
            <span key={c.label} className="flex items-center gap-1.5">
              <ChevronRight className="h-3.5 w-3.5" />
              {c.href ? (
                <Link href={c.href} className="hover:text-ink">{c.label}</Link>
              ) : (
                <span className="font-medium text-accent">{c.label}</span>
              )}
            </span>
          ))}
        </nav>
        <h1 className="mt-4 max-w-3xl text-4xl font-bold md:text-5xl">{title}</h1>
        {lead && <p className="mt-3 max-w-2xl text-lg text-muted">{lead}</p>}
        {children}
      </div>
    </section>
  );
}
