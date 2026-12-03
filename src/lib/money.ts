/** Money helpers. All amounts are integer paise. */

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const inrWhole = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

/** ₹1,234.50 */
export function formatMoney(paise: number | null | undefined): string {
  if (paise == null) return "—";
  return inr.format(paise / 100);
}

/** ₹1,235 — for dashboards and big totals. */
export function formatMoneyWhole(paise: number | null | undefined): string {
  if (paise == null) return "—";
  return inrWhole.format(Math.round(paise / 100));
}

/** Rupees (number) → paise. */
export function toPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

/** 1800 → "18%" */
export function formatBps(bps: number): string {
  return `${(bps / 100).toFixed(bps % 100 === 0 ? 0 : 2)}%`;
}
