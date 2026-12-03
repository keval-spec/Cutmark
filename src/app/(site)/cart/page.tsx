import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShoppingBag, CheckCircle2 } from "lucide-react";
import { getSessionUser } from "@/lib/authz";
import { getCart } from "@/lib/orders/cart";
import { CartView } from "@/components/checkout/cart-view";
import { buttonClass } from "@/components/ui/button";

export const metadata: Metadata = { title: "Cart" };

export default async function CartPage({ searchParams }: { searchParams: Promise<{ added?: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/cart");
  const [cart, { added }] = await Promise.all([getCart(user.id), searchParams]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="text-4xl font-bold">Your cart</h1>
      {added && cart.lines.length > 0 && (
        <p className="animate-rise mt-4 inline-flex items-center gap-2 rounded-full bg-fresh-soft px-4 py-2 text-sm font-semibold text-fresh">
          <CheckCircle2 className="h-4 w-4" /> Added to cart — your design is saved to your account.
        </p>
      )}
      <div className="mt-8">
        {cart.lines.length === 0 ? (
          <div className="mat flex flex-col items-center rounded-[32px] px-6 py-20 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-surface shadow"><ShoppingBag className="h-7 w-7 text-accent" /></span>
            <h2 className="mt-5 text-2xl font-bold">Nothing here yet</h2>
            <p className="mt-1 max-w-sm text-muted">Configure a product, design it in your browser and add it to your cart.</p>
            <div className="mt-6 flex gap-3">
              <Link href="/products" className={buttonClass("primary", "lg")}>Browse products</Link>
              <Link href="/account/designs" className={buttonClass("outline", "lg")}>Saved designs</Link>
            </div>
          </div>
        ) : (
          <CartView cart={cart} />
        )}
      </div>
    </div>
  );
}
