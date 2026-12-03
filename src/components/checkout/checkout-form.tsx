"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, Smartphone, Landmark, Truck, Store, Lock, Loader2, AlertTriangle, Info, FlaskConical } from "lucide-react";
import type { CartView } from "@/lib/orders/cart";
import { formatMoney, formatBps } from "@/lib/money";
import { LineThumb } from "@/components/checkout/line-thumb";
import { notifyCartChanged } from "@/components/site/use-cart-count";
import { Input, Label, Textarea, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Method = "card" | "upi" | "netbanking";

const BANKS = ["HDFC Bank", "ICICI Bank", "State Bank of India", "Axis Bank", "Kotak Mahindra Bank"];

export interface CheckoutPrefill {
  name: string;
  email: string;
  phone: string;
  company: string;
}

function formatCard(v: string) {
  return v.replace(/\D/g, "").slice(0, 16).replace(/(.{4})/g, "$1 ").trim();
}

export function CheckoutForm({ cart, prefill }: { cart: CartView; prefill: CheckoutPrefill }) {
  const router = useRouter();
  const [contact, setContact] = useState(prefill);
  const [fulfilment, setFulfilment] = useState<"DELIVERY" | "PICKUP">("DELIVERY");
  const [address, setAddress] = useState({ line1: "", city: "Pune", state: "Maharashtra", pin: "" });
  const [note, setNote] = useState("");
  const [method, setMethod] = useState<Method>("card");
  const [card, setCard] = useState({ number: "4242 4242 4242 4242", expiry: "12/29", cvc: "123", name: prefill.name });
  const [upi, setUpi] = useState("demo@okcutmark");
  const [bank, setBank] = useState(BANKS[0]);
  const [failNetbanking, setFailNetbanking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pendingOrder, setPendingOrder] = useState<{ id: string; number: string } | null>(null);

  const totals = cart.totals[fulfilment];

  function paymentPayload() {
    // Only the method and a display hint leave the browser — never full card numbers or CVV.
    if (method === "card") return { method, hint: card.number.replace(/\D/g, "").slice(-4) };
    if (method === "upi") return { method, hint: upi.trim().toLowerCase().startsWith("fail") ? "fail" : upi.split("@")[1] ?? "" };
    return { method, hint: bank, simulateFailure: failNetbanking };
  }

  function validatePayment(): string | null {
    if (method === "card") {
      if (card.number.replace(/\D/g, "").length !== 16) return "Enter a 16-digit card number.";
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(card.expiry)) return "Expiry must be MM/YY.";
      if (!/^\d{3,4}$/.test(card.cvc)) return "Enter the 3-digit CVC.";
    }
    if (method === "upi" && !/^[\w.-]{2,}@[\w]{2,}$/.test(upi.trim())) return "Enter a UPI ID like name@bank.";
    return null;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    const payErr = validatePayment();
    if (payErr) return setError(payErr);
    setBusy(true);
    const payment = paymentPayload();
    const res = pendingOrder
      ? await fetch(`/api/orders/${pendingOrder.id}/pay`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payment) })
      : await fetch("/api/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contact, fulfilment, address: fulfilment === "DELIVERY" ? address : null, note, payment }),
        });
    const data = await res.json().catch(() => null);
    setBusy(false);
    if (res.ok) {
      notifyCartChanged();
      router.push(`/checkout/success?o=${data.orderId}`);
      return;
    }
    if (res.status === 402 && data?.orderId) {
      setPendingOrder({ id: data.orderId, number: data.number ?? pendingOrder?.number ?? "" });
      setError(`${data.error?.message ?? "Payment declined."} Your order is saved — retry with another method.`);
      return;
    }
    const issues = data?.error?.details?.issues as { path: string[]; message: string }[] | undefined;
    if (issues?.length) {
      setFieldErrors(Object.fromEntries(issues.map((i) => [i.path.join("."), i.message])));
      setError("Please check the highlighted fields.");
      return;
    }
    setError(data?.error?.message ?? "Checkout failed. Please try again.");
  }

  const fe = (k: string) => fieldErrors[k] && <p className="mt-1 text-xs text-hot">{fieldErrors[k]}</p>;
  const locked = !!pendingOrder;

  return (
    <form onSubmit={submit} className="grid gap-8 lg:grid-cols-[1fr_400px]">
      <div className="space-y-6">
        <p className="flex gap-3 rounded-2xl border border-info/30 bg-info-soft p-4 text-sm text-info">
          <FlaskConical className="h-5 w-5 shrink-0" />
          <span>
            <strong>Demo checkout — no real money moves.</strong> Any details work. To try a declined payment use card{" "}
            <code className="font-mono">4000 0000 0000 0002</code>, a UPI ID starting with <code className="font-mono">fail</code>, or tick &ldquo;simulate failure&rdquo; for netbanking.
          </span>
        </p>

        <fieldset disabled={locked} className="rounded-3xl border border-border bg-surface p-6 disabled:opacity-60">
          <legend className="sr-only">Contact</legend>
          <h2 className="font-display text-xl font-bold">1. Contact</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div><Label htmlFor="c-name">Full name</Label><Input id="c-name" required value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} />{fe("contact.name")}</div>
            <div><Label htmlFor="c-email">Email</Label><Input id="c-email" type="email" required value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} />{fe("contact.email")}</div>
            <div><Label htmlFor="c-phone">Phone</Label><Input id="c-phone" required placeholder="+91 98765 43210" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} />{fe("contact.phone")}</div>
            <div><Label htmlFor="c-company">Company / club (optional)</Label><Input id="c-company" value={contact.company} onChange={(e) => setContact({ ...contact, company: e.target.value })} /></div>
          </div>
        </fieldset>

        <fieldset disabled={locked} className="rounded-3xl border border-border bg-surface p-6 disabled:opacity-60">
          <legend className="sr-only">Fulfilment</legend>
          <h2 className="font-display text-xl font-bold">2. Delivery</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {([
              { id: "DELIVERY", icon: Truck, title: "Courier delivery", sub: cart.totals.DELIVERY.delivery ? `${formatMoney(cart.totals.DELIVERY.delivery)} · 3–5 days after approval` : "Free · 3–5 days after approval" },
              { id: "PICKUP", icon: Store, title: "Studio pickup", sub: "Free · Baner, Pune" },
            ] as const).map((o) => (
              <label key={o.id} className={cn("flex cursor-pointer gap-3 rounded-2xl border-2 p-4 transition-colors", fulfilment === o.id ? "border-accent bg-accent-soft/40" : "border-border hover:border-border-strong")}>
                <input type="radio" name="fulfilment" value={o.id} checked={fulfilment === o.id} onChange={() => setFulfilment(o.id)} className="sr-only" />
                <o.icon className="h-5 w-5 shrink-0 text-accent" />
                <span><span className="block font-semibold">{o.title}</span><span className="text-xs text-muted">{o.sub}</span></span>
              </label>
            ))}
          </div>
          {fulfilment === "DELIVERY" && (
            <div className="mt-4 grid gap-4 sm:grid-cols-6">
              <div className="sm:col-span-6"><Label htmlFor="a-line1">Address</Label><Input id="a-line1" required placeholder="Flat / building, street, area" value={address.line1} onChange={(e) => setAddress({ ...address, line1: e.target.value })} />{fe("address.line1")}</div>
              <div className="sm:col-span-2"><Label htmlFor="a-city">City</Label><Input id="a-city" required value={address.city} onChange={(e) => setAddress({ ...address, city: e.target.value })} /></div>
              <div className="sm:col-span-2"><Label htmlFor="a-state">State</Label><Input id="a-state" required value={address.state} onChange={(e) => setAddress({ ...address, state: e.target.value })} /></div>
              <div className="sm:col-span-2"><Label htmlFor="a-pin">PIN code</Label><Input id="a-pin" required inputMode="numeric" maxLength={6} placeholder="411045" value={address.pin} onChange={(e) => setAddress({ ...address, pin: e.target.value.replace(/\D/g, "") })} />{fe("address.pin")}</div>
            </div>
          )}
          <div className="mt-4"><Label htmlFor="note">Note for the studio (optional)</Label><Textarea id="note" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Deadline, colour notes, delivery instructions…" /></div>
        </fieldset>

        <section className="rounded-3xl border border-border bg-surface p-6">
          <h2 className="flex items-center justify-between font-display text-xl font-bold">
            3. Payment <span className="flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 font-body text-[11px] font-semibold text-muted"><Lock className="h-3 w-3" /> Simulated</span>
          </h2>
          <div role="tablist" className="mt-4 grid grid-cols-3 gap-2">
            {([
              { id: "card", icon: CreditCard, label: "Card" },
              { id: "upi", icon: Smartphone, label: "UPI" },
              { id: "netbanking", icon: Landmark, label: "Netbanking" },
            ] as const).map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={method === t.id} onClick={() => setMethod(t.id)} className={cn("flex items-center justify-center gap-2 rounded-2xl border-2 py-3 text-sm font-semibold", method === t.id ? "border-ink bg-ink text-white" : "border-border hover:border-border-strong")}>
                <t.icon className="h-4 w-4" /> {t.label}
              </button>
            ))}
          </div>

          <div className="mt-5">
            {method === "card" && (
              <div className="grid gap-4 sm:grid-cols-4">
                <div className="sm:col-span-4"><Label htmlFor="cc-num">Card number</Label><Input id="cc-num" inputMode="numeric" autoComplete="off" className="font-mono" value={card.number} onChange={(e) => setCard({ ...card, number: formatCard(e.target.value) })} /></div>
                <div className="sm:col-span-2"><Label htmlFor="cc-name">Name on card</Label><Input id="cc-name" autoComplete="off" value={card.name} onChange={(e) => setCard({ ...card, name: e.target.value })} /></div>
                <div><Label htmlFor="cc-exp">Expiry</Label><Input id="cc-exp" autoComplete="off" placeholder="MM/YY" className="font-mono" value={card.expiry} onChange={(e) => setCard({ ...card, expiry: e.target.value.replace(/[^\d/]/g, "").slice(0, 5) })} /></div>
                <div><Label htmlFor="cc-cvc">CVC</Label><Input id="cc-cvc" autoComplete="off" inputMode="numeric" className="font-mono" value={card.cvc} onChange={(e) => setCard({ ...card, cvc: e.target.value.replace(/\D/g, "").slice(0, 4) })} /></div>
                <p className="flex gap-1.5 text-xs text-muted sm:col-span-4"><Info className="h-3.5 w-3.5 shrink-0" /> Only the last four digits are sent to our server, to show on your invoice.</p>
              </div>
            )}
            {method === "upi" && (
              <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
                <div><Label htmlFor="upi">UPI ID</Label><Input id="upi" autoComplete="off" value={upi} onChange={(e) => setUpi(e.target.value)} /></div>
                <p className="text-xs text-muted sm:pb-3">A collect request is simulated instantly.</p>
              </div>
            )}
            {method === "netbanking" && (
              <div className="space-y-3">
                <div><Label htmlFor="bank">Bank</Label><Select id="bank" value={bank} onChange={(e) => setBank(e.target.value)}>{BANKS.map((b) => <option key={b}>{b}</option>)}</Select></div>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={failNetbanking} onChange={(e) => setFailNetbanking(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" /> Simulate a failed payment</label>
              </div>
            )}
          </div>
        </section>
      </div>

      <aside className="lg:sticky lg:top-32 lg:self-start">
        <div className="rounded-3xl border border-border bg-surface p-6">
          <h2 className="font-display text-xl font-bold">Summary</h2>
          <ul className="mt-4 space-y-3">
            {cart.lines.map((l) => (
              <li key={l.id} className="flex items-center gap-3">
                <LineThumb doc={l.design?.data ?? null} label={l.design?.uploadName} id={`co-${l.id}`} className="h-14 w-14 rounded-xl p-1" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{l.productName}</p>
                  <p className="text-xs text-muted tnum">{l.config.quantity.toLocaleString("en-IN")} pcs · {l.config.widthMm}×{l.config.heightMm} mm</p>
                </div>
                <p className="font-mono text-sm tnum">{l.quote ? formatMoney(l.quote.lineTotal) : "—"}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-5 space-y-2 border-t border-border pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd className="font-mono tnum">{formatMoney(totals.subtotal)}</dd></div>
            {totals.discount > 0 && <div className="flex justify-between text-fresh"><dt>Volume savings</dt><dd className="font-mono tnum">− {formatMoney(totals.discount)}</dd></div>}
            <div className="flex justify-between"><dt className="text-muted">{fulfilment === "PICKUP" ? "Pickup" : "Delivery"}</dt><dd className="font-mono tnum">{totals.delivery ? formatMoney(totals.delivery) : "Free"}</dd></div>
            <div className="flex justify-between border-t border-border pt-3 text-lg font-bold"><dt>Total</dt><dd className="font-mono tnum">{formatMoney(totals.total)}</dd></div>
            <div className="flex justify-between text-xs text-muted"><dt>Includes GST ({formatBps(cart.settings.taxRateBps)})</dt><dd className="font-mono tnum">{formatMoney(totals.tax)}</dd></div>
          </dl>
          {error && (
            <p role="alert" className="mt-4 flex gap-2 rounded-2xl bg-hot-soft p-3 text-sm text-hot"><AlertTriangle className="h-4 w-4 shrink-0" /> {error}</p>
          )}
          <Button type="submit" size="lg" disabled={busy} className="mt-5 w-full">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
            {busy ? "Processing…" : pendingOrder ? `Retry payment · ${formatMoney(totals.total)}` : `Pay ${formatMoney(totals.total)}`}
          </Button>
          <p className="mt-3 text-center text-xs text-muted">You&apos;ll review a proof before anything is printed.</p>
        </div>
      </aside>
    </form>
  );
}
