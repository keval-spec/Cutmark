import type { Metadata } from "next";
import Link from "next/link";
import { Bookmark, Pencil } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/authz";
import { parseDoc } from "@/lib/orders/queries";
import type { ProductConfig } from "@/lib/catalog/types";
import { LineThumb } from "@/components/checkout/line-thumb";
import { DeleteDesignButton } from "@/components/account/design-card-actions";
import { buttonClass } from "@/components/ui/button";

export const metadata: Metadata = { title: "Saved designs" };

const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });

export default async function DesignsPage() {
  const user = await requireUser();
  const designs = await prisma.design.findMany({
    where: { userId: user.id, isSaved: true },
    orderBy: { updatedAt: "desc" },
    take: 100,
    include: { product: { select: { slug: true, name: true, active: true } } },
  });

  return (
    <div>
      <h1 className="text-3xl font-bold">Saved designs</h1>
      <p className="mt-1 text-muted">Reuse a design for a new order — open it, adjust anything, and add it to your cart.</p>
      {designs.length === 0 ? (
        <div className="mat mt-8 flex flex-col items-center rounded-3xl px-6 py-16 text-center">
          <Bookmark className="h-8 w-8 text-accent" />
          <p className="mt-3 font-semibold">No saved designs yet</p>
          <p className="text-sm text-muted">Designs are saved when you press Save or add them to your cart.</p>
          <Link href="/products" className={buttonClass("primary", "md", "mt-5")}>Design something</Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {designs.map((d) => {
            const c = d.config as unknown as ProductConfig;
            return (
              <article key={d.id} className="flex min-w-0 flex-col rounded-3xl border border-border bg-surface p-3">
                <LineThumb doc={parseDoc(d.data)} label={d.uploadName} id={`sd-${d.id}`} className="aspect-[4/3] w-full" />
                <div className="mt-3 flex items-start justify-between gap-2 px-1">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{d.name}</p>
                    <p className="text-xs text-muted">{d.product.name} · {c.widthMm}×{c.heightMm} mm · {date.format(d.updatedAt)}</p>
                  </div>
                  <DeleteDesignButton id={d.id} />
                </div>
                {d.product.active ? (
                  <Link href={`/design/${d.product.slug}?d=${d.id}`} className={buttonClass("secondary", "sm", "mx-1 mt-3")}><Pencil className="h-3.5 w-3.5" /> Open &amp; order</Link>
                ) : (
                  <p className="mx-1 mt-3 text-xs text-muted">This product is no longer available.</p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
