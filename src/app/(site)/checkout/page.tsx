import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/authz";
import { getCart } from "@/lib/orders/cart";
import { CheckoutForm } from "@/components/checkout/checkout-form";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const user = await requireUser().catch(() => null);
  if (!user) redirect("/login?next=/checkout");
  const [cart, profile] = await Promise.all([
    getCart(user.id),
    prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { name: true, email: true, phone: true, company: true } }),
  ]);
  if (cart.lines.length === 0) redirect("/cart");
  if (cart.hasIssues) redirect("/cart");

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="text-4xl font-bold">Checkout</h1>
      <div className="mt-8">
        <CheckoutForm
          cart={cart}
          prefill={{ name: profile.name, email: profile.email, phone: profile.phone ?? "", company: profile.company ?? "" }}
        />
      </div>
    </div>
  );
}
