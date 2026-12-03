/**
 * Payment provider boundary. The demo uses DemoPaymentProvider; a real gateway
 * (Stripe / Razorpay) implements the same interface without touching order logic.
 *
 * NOTE: no card numbers, CVVs or UPI PINs ever reach the server — the checkout
 * form sends only the method and, for cards, the last four digits.
 */
import { randomBytes } from "node:crypto";

export type PaymentMethod = "card" | "upi" | "netbanking";

export interface ChargeRequest {
  orderNumber: string;
  amount: number; // paise
  currency: string;
  method: PaymentMethod;
  /** Card last four or UPI handle domain — display only. */
  hint?: string;
  /** Demo switch to exercise the failure path. */
  simulateFailure?: boolean;
}

export type ChargeResult =
  | { ok: true; reference: string }
  | { ok: false; code: string; message: string };

export interface PaymentProvider {
  name: string;
  charge(req: ChargeRequest): Promise<ChargeResult>;
}

/** Simulated gateway: approves everything except the documented decline triggers. */
export const DemoPaymentProvider: PaymentProvider = {
  name: "demo",
  async charge(req) {
    if (req.amount <= 0) return { ok: false, code: "INVALID_AMOUNT", message: "Nothing to charge." };
    if (req.simulateFailure || req.hint === "0002" || req.hint === "fail") {
      return { ok: false, code: "DECLINED", message: "The demo bank declined this payment. Try another method." };
    }
    return { ok: true, reference: `DEMO-${randomBytes(5).toString("hex").toUpperCase()}` };
  },
};

export function paymentProvider(): PaymentProvider {
  return DemoPaymentProvider;
}
