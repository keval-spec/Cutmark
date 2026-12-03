import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { authState, ctx, req, signInAs } from "./helpers";

vi.mock("@/auth", () => ({ auth: async () => authState.session }));

import type { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { seedDemo } from "@/lib/demo/seed";
import { buildDesign } from "@/lib/catalog/build-design";
import type { ProductParams, TemplateLayout } from "@/lib/catalog/types";
import { POST as createDesign } from "@/app/api/designs/route";
import { GET as getCartRoute, POST as addToCart } from "@/app/api/cart/route";
import { PATCH as patchCart } from "@/app/api/cart/[id]/route";
import { POST as checkout } from "@/app/api/checkout/route";
import { POST as retryPay } from "@/app/api/orders/[id]/pay/route";
import { POST as decide } from "@/app/api/proofs/[id]/decision/route";
import { POST as issueProof } from "@/app/api/admin/order-items/[id]/proofs/route";
import { PATCH as setStatus } from "@/app/api/admin/orders/[id]/status/route";

type U = { id: string; role: Role };
let customer: U;
let other: U;
let admin: U;

const contact = { name: "Aarav Shah", email: "aarav@cutmark.test", phone: "+91 98765 43210" };
const address = { line1: "12 Baner Road", city: "Pune", state: "Maharashtra", pin: "411045" };

async function designFor(slug: string) {
  const product = await prisma.product.findUniqueOrThrow({ where: { slug }, include: { templates: { orderBy: { sortOrder: "asc" } } } });
  const params = product.params as unknown as ProductParams;
  const config = params.defaultConfig;
  const template = product.templates[0];
  const data = buildDesign(template.layout as unknown as TemplateLayout, config.widthMm, config.heightMm);
  const res = await createDesign(req("/api/designs", { method: "POST", json: { productId: product.id, templateId: template.id, name: "Test", config, source: "DESIGNER", data, isSaved: true } }));
  expect(res.status).toBe(201);
  const { design } = await res.json();
  return { product, config, design };
}

async function fillCart(slug = "custom-vinyl-stickers") {
  const { product, config, design } = await designFor(slug);
  const res = await addToCart(req("/api/cart", { method: "POST", json: { productId: product.id, designId: design.id, config } }));
  expect(res.status).toBe(201);
  return (await res.json()).item;
}

beforeAll(async () => {
  await seedDemo(prisma);
  const [c, o, a] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { email: "aarav@cutmark.test" } }),
    prisma.user.findUniqueOrThrow({ where: { email: "priya@cutmark.test" } }),
    prisma.user.findUniqueOrThrow({ where: { email: "admin@cutmark.test" } }),
  ]);
  customer = { id: c.id, role: c.role };
  other = { id: o.id, role: o.role };
  admin = { id: a.id, role: a.role };
}, 60_000);

beforeEach(async () => {
  signInAs(customer);
  await prisma.cartItem.deleteMany({ where: { userId: customer.id } });
});

describe("cart", () => {
  it("re-prices on the server and rejects invalid quantities", async () => {
    const item = await fillCart();
    const cart = await (await getCartRoute()).json();
    expect(cart.lines).toHaveLength(1);
    expect(cart.lines[0].quote.lineTotal).toBeGreaterThan(0);
    expect(cart.totals.DELIVERY.total).toBe(cart.totals.PICKUP.total + cart.totals.DELIVERY.delivery);

    const bad = await patchCart(req(`/api/cart/${item.id}`, { method: "PATCH", json: { quantity: 3 } }), ctx({ id: item.id }));
    expect(bad.status).toBe(400);
  });

  it("will not add another customer's design", async () => {
    const { product, config, design } = await designFor("custom-vinyl-stickers");
    signInAs(other);
    const res = await addToCart(req("/api/cart", { method: "POST", json: { productId: product.id, designId: design.id, config } }));
    expect(res.status).toBe(400);
  });

  it("can't edit someone else's cart line", async () => {
    const item = await fillCart();
    signInAs(other);
    const res = await patchCart(req(`/api/cart/${item.id}`, { method: "PATCH", json: { quantity: 100 } }), ctx({ id: item.id }));
    expect(res.status).toBe(404);
  });
});

describe("simulated checkout → proof → approval gate", () => {
  it("declines the test card, keeps the cart, then succeeds on retry", async () => {
    await fillCart();
    const declined = await checkout(req("/api/checkout", { method: "POST", json: { contact, fulfilment: "DELIVERY", address, payment: { method: "card", hint: "0002" } } }));
    expect(declined.status).toBe(402);
    const { orderId } = await declined.json();

    const failed = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(failed.paymentStatus).toBe("FAILED");
    expect(failed.status).toBe("QUOTE");
    expect(await prisma.cartItem.count({ where: { userId: customer.id } })).toBe(1);

    // Another customer can't pay (or see) this order.
    signInAs(other);
    expect((await retryPay(req(`/api/orders/${orderId}/pay`, { method: "POST", json: { method: "upi", hint: "okaxis" } }), ctx({ id: orderId }))).status).toBe(404);

    signInAs(customer);
    const ok = await retryPay(req(`/api/orders/${orderId}/pay`, { method: "POST", json: { method: "upi", hint: "okaxis" } }), ctx({ id: orderId }));
    expect(ok.status).toBe(200);
    expect((await ok.json()).reference).toMatch(/^DEMO-/);

    const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId }, include: { invoice: true, items: { include: { proofs: true } } } });
    expect(order.paymentStatus).toBe("PAID");
    expect(order.invoice?.number).toMatch(/^INV-\d{4}-\d{6}$/);
    expect(order.number).toMatch(/^CM-\d{6}$/);
    // Designer artwork → automatic proof v1 → order waits in PROOF.
    expect(order.status).toBe("PROOF");
    expect(order.items[0].proofs.map((p) => p.version)).toEqual([1]);
    expect(await prisma.cartItem.count({ where: { userId: customer.id } })).toBe(0);

    // Paying twice is refused.
    expect((await retryPay(req(`/api/orders/${orderId}/pay`, { method: "POST", json: { method: "upi" } }), ctx({ id: orderId }))).status).toBe(409);
  });

  it("requires a delivery address unless picking up", async () => {
    await fillCart();
    const res = await checkout(req("/api/checkout", { method: "POST", json: { contact, fulfilment: "DELIVERY", payment: { method: "card", hint: "4242" } } }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error.details.issues[0].path).toEqual(["address"]);
  });

  it("enforces the approval gate and versioned proofs", async () => {
    await fillCart();
    const res = await checkout(req("/api/checkout", { method: "POST", json: { contact, fulfilment: "PICKUP", payment: { method: "card", hint: "4242" } } }));
    expect(res.status).toBe(201);
    const { orderId } = await res.json();
    const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: { include: { proofs: true } } } });
    expect(order.total).toBe(order.subtotal - order.discount); // pickup → no delivery fee
    const item = order.items[0];
    const v1 = item.proofs[0];

    // Admin cannot push to production before approval.
    signInAs(admin);
    const blocked = await setStatus(req(`/api/admin/orders/${orderId}/status`, { method: "PATCH", json: { status: "PRODUCTION" } }), ctx({ id: orderId }));
    expect(blocked.status).toBe(409);

    // Other customers can't decide on this proof.
    signInAs(other);
    expect((await decide(req(`/api/proofs/${v1.id}/decision`, { method: "POST", json: { decision: "APPROVED" } }), ctx({ id: v1.id }))).status).toBe(404);

    // Changes need a comment; then request changes on v1.
    signInAs(customer);
    expect((await decide(req(`/api/proofs/${v1.id}/decision`, { method: "POST", json: { decision: "CHANGES_REQUESTED" } }), ctx({ id: v1.id }))).status).toBe(400);
    expect((await decide(req(`/api/proofs/${v1.id}/decision`, { method: "POST", json: { decision: "CHANGES_REQUESTED", comment: "Make the brand name bigger" } }), ctx({ id: v1.id }))).status).toBe(200);

    // Studio issues v2 from an edited copy of the design.
    signInAs(admin);
    const snap = v1.designSnapshot as { elements: { type: string; text?: string }[] };
    const edited = { ...snap, elements: snap.elements.map((e) => (e.type === "text" ? { ...e, text: "EDITED" } : e)) };
    const issued = await issueProof(req(`/api/admin/order-items/${item.id}/proofs`, { method: "POST", json: { designSnapshot: edited, note: "Brand name enlarged" } }), ctx({ id: item.id }));
    expect(issued.status).toBe(201);
    const v2 = (await issued.json()).proof;
    expect(v2.version).toBe(2);

    // Studio can't smuggle in foreign images.
    const foreign = { ...snap, elements: [...snap.elements, { id: "img1", type: "image", areaId: (snap as never as { printAreas: { id: string }[] }).printAreas[0].id, x: 5, y: 5, w: 5, h: 5, rotation: 0, src: "https://evil.test/x.png" }] };
    expect((await issueProof(req(`/api/admin/order-items/${item.id}/proofs`, { method: "POST", json: { designSnapshot: foreign } }), ctx({ id: item.id }))).status).toBe(400);

    // v1 is superseded; deciding on it now conflicts.
    signInAs(customer);
    expect((await decide(req(`/api/proofs/${v1.id}/decision`, { method: "POST", json: { decision: "APPROVED" } }), ctx({ id: v1.id }))).status).toBe(409);
    const approved = await decide(req(`/api/proofs/${v2.id}/decision`, { method: "POST", json: { decision: "APPROVED" } }), ctx({ id: v2.id }));
    expect(await approved.json()).toEqual({ unlocked: true });

    const after = await prisma.order.findUniqueOrThrow({ where: { id: orderId }, include: { activities: true } });
    expect(after.status).toBe("PRODUCTION");
    const decisions = await prisma.proofDecision.findMany({ where: { proof: { orderItemId: item.id } } });
    expect(decisions.map((d) => d.decision).sort()).toEqual(["APPROVED", "CHANGES_REQUESTED"]);

    // Admin moves one stage at a time; customers can't move orders.
    expect((await setStatus(req(`/api/admin/orders/${orderId}/status`, { method: "PATCH", json: { status: "COMPLETED" } }), ctx({ id: orderId }))).status).toBe(403);
    signInAs(admin);
    expect((await setStatus(req(`/api/admin/orders/${orderId}/status`, { method: "PATCH", json: { status: "ARTWORK" } }), ctx({ id: orderId }))).status).toBe(409);
    const done = await setStatus(req(`/api/admin/orders/${orderId}/status`, { method: "PATCH", json: { status: "COMPLETED" } }), ctx({ id: orderId }));
    expect(done.status).toBe(200);
    expect((await done.json()).order.completedAt).toBeTruthy();
  });
});
