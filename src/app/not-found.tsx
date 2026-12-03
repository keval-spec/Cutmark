import Link from "next/link";
import { LogoMark } from "@/components/site/logo";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mat flex flex-1 flex-col items-center justify-center px-6 py-24 text-center">
      <LogoMark className="h-14 w-14" />
      <p className="mt-6 font-mono text-sm text-muted">ERROR 404 · OFF THE CUT LINE</p>
      <h1 className="mt-2 text-4xl font-bold md:text-5xl">This page isn&apos;t in the print area.</h1>
      <p className="mt-3 max-w-md text-muted">The link may be old, or the page was moved.</p>
      <div className="mt-8 flex gap-3">
        <Link href="/" className={buttonClass("primary", "lg")}>Back home</Link>
        <Link href="/products" className={buttonClass("outline", "lg")}>Browse products</Link>
      </div>
    </main>
  );
}
