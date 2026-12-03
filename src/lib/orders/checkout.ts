/**
 * Order placement + simulated payment.
 *
 * 1. Re-price the cart on the server (client totals are never trusted).
 * 2. Create the order as QUOTE / PENDING with full snapshots.
 * 3. Charge through the payment provider.
 * 4. Success → PAID, invoice, cart cleared, notifications, pipeline advances.
 *    Failure → order stays QUOTE / FAILED and can be retried; cart is kept.
 */
import { ActivityType, OrderStatus, PaymentStatus, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { errors } from "@/lib/api";
import type { SessionUser } from "@/lib/authz";
import { getCart } from "@/lib/orders/cart";
import { formatInvoiceNumber, formatOrderNumber } from "@/lib/orders/numbers";
import { paymentProvider, type PaymentMethod } from "@/lib/payments/provider";
import { notify, notifyAdmins } from "@/lib/notify";
import { formatMoney } from "@/lib/money";
import { afterPayment } from "@/lib/orders/pipeline";

const phone = z.string().trim().regex(/^[+0-9 ()-]{7,20}$/, "Enter a valid phone number.");

export const paymentSchema = z.object({
  method: z.enum(["card", "upi", "netbanking"]),
  hint: z.string().max(40).optional(),
  simulateFailure: z.boolean().optional(),
});

export const checkoutSchema = z
  .object({
    contact: z.object({
      name: z.string().trim().min(2).max(80),
      email: z.string().trim().toLowerCase().email(),
      phone,
      company: z.string().trim().max(120).optional().or(z.literal("")),
    }),
    fulfilment: z.enum(["DELIVERY", "PICKUP"]),
    address: z
      .object({
        line1: z.string().trim().min(3).max(160),
        city: z.string().trim().min(2).max(80),
        state: z.string().trim().min(2).max(80),
        pin: z.string().trim().regex(/^[1-9][0-9]{5}$/, "Enter a 6-digit PIN code."),
      })
      .nullable()
      .optional(),
    note: z.string().trim().max(500).optional().or(z.literal("")),
    payment: paymentSchema,
  })
  .refine((v) => v.fulfilment === "PICKUP" || !!v.address, { message: "Delivery address is required.", path: ["address"] });

export type CheckoutInput = z.infer<typeof checkoutSchema>;

async function nextOrderNumber(tx: Prisma.TransactionClient) {
  const s = await tx.setting.update({ where: { id: "singleton" }, data: { orderNumberSeq: { increment: 1 } } });
  return formatOrderNumber(s.orderNumberSeq);
}

export async function placeOrder(user: SessionUser, input: CheckoutInput) {
  const cart = await getCart(user.id);
  if (cart.lines.length === 0) throw errors.badRequest("Your cart is empty.");
  if (cart.hasIssues) throw errors.badRequest("Some cart items need attention before checkout.");
  const totals = cart.totals[input.fulfilment];

  const order = await prisma.$transaction(async (tx) => {
    const number = await nextOrderNumber(tx);
    const created = await tx.order.create({
      data: {
        number,
        userId: user.id,
        status: OrderStatus.QUOTE,
        subtotal: totals.subtotal,
        discount: totals.discount,
        tax: totals.tax,
        total: totals.total,
        taxRateBps: cart.settings.taxRateBps,
        paymentStatus: PaymentStatus.PENDING,
        paymentMethod: input.payment.method,
        contact: { ...input.contact, company: input.contact.company || null },
        fulfilment: input.fulfilment,
        address: input.fulfilment === "DELIVERY" && input.address ? input.address : Prisma.JsonNull,
        customerNote: input.note || null,
        reorderOfId: cart.lines.find((l) => l.reorderOfId)?.reorderOfId ?? null,
        items: {
          create: cart.lines.map((l) => ({
            productId: l.productId,
            designId: l.design?.id ?? null,
            productName: l.productName,
            configSnapshot: l.config as unknown as Prisma.InputJsonValue,
            priceSnapshot: l.quote as unknown as Prisma.InputJsonValue,
            quantity: l.config.quantity,
            unitPrice: l.quote!.unitPrice,
            lineTotal: l.quote!.lineTotal,
            csvPath: l.csv?.key ?? null,
            csvRows: l.csv?.rows ?? null,
            csvMapping: l.csv ? (l.csv.mapping as Prisma.InputJsonValue) : Prisma.JsonNull,
          })),
        },
        activities: {
          create: { actorId: user.id, type: ActivityType.ORDER_CREATED, message: `Order ${number} placed` },
        },
      },
    });
    return created;
  });

  return { order, result: await chargeOrder(user, order.id, input.payment) };
}

/** Charge (or re-try) an order that is still awaiting payment. */
export async function chargeOrder(user: SessionUser, orderId: string, payment: z.infer<typeof paymentSchema>) {
  const order = await prisma.order.findFirst({ where: { id: orderId, userId: user.id } });
  if (!order) throw errors.notFound("Order");
  if (order.paymentStatus === PaymentStatus.PAID) throw errors.conflict("This order is already paid.");

  const result = await paymentProvider().charge({
    orderNumber: order.number,
    amount: order.total,
    currency: order.currency,
    method: payment.method as PaymentMethod,
    hint: payment.hint,
    simulateFailure: payment.simulateFailure,
  });

  if (!result.ok) {
    await prisma.order.update({
      where: { id: order.id },
      data: {
        paymentStatus: PaymentStatus.FAILED,
        paymentMethod: payment.method,
        activities: { create: { actorId: user.id, type: ActivityType.PAYMENT_FAILED, message: `Payment declined (${payment.method}, demo)` } },
      },
    });
    return result;
  }

  await prisma.$transaction(async (tx) => {
    const s = await tx.setting.update({ where: { id: "singleton" }, data: { invoiceNumberSeq: { increment: 1 } } });
    await tx.order.update({
      where: { id: order.id },
      data: {
        paymentStatus: PaymentStatus.PAID,
        paymentMethod: payment.method,
        paymentRef: result.reference,
        paidAt: new Date(),
        status: OrderStatus.ORDER,
        invoice: { create: { number: formatInvoiceNumber(s.invoiceNumberSeq) } },
        activities: {
          create: [
            { actorId: user.id, type: ActivityType.PAYMENT_RECEIVED, message: `Payment received (${payment.method.toUpperCase()}, demo) · ${result.reference}` },
            { type: ActivityType.STATUS_CHANGED, message: "Moved to ORDER", meta: { from: "QUOTE", to: "ORDER" } },
          ],
        },
      },
    });
    await tx.cartItem.deleteMany({ where: { userId: user.id } });
  });

  await notify(user.id, {
    type: "ORDER_PLACED",
    title: `Order ${order.number} confirmed`,
    body: `Thanks! We received ${formatMoney(order.total)} (demo payment). Your proof is on its way.`,
    link: `/account/orders/${order.id}`,
  });
  await notifyAdmins({
    type: "NEW_ORDER",
    title: `New order ${order.number}`,
    body: `${formatMoney(order.total)} · ready for artwork check.`,
    link: `/admin/orders/${order.id}`,
  });
  await afterPayment(order.id);
  return result;
}
