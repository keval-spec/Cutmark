/**
 * Demo data seeder. Used by `npm run db:seed` and by the admin
 * "Reset demo data" action, so it must be idempotent: it wipes and rebuilds.
 *
 * Deterministic (seeded PRNG) so every reset produces the same demo story.
 */
import {
  ActivityType,
  FulfilmentMethod,
  OrderStatus,
  PaymentStatus,
  Prisma,
  ProofDecisionType,
  ProofStatus,
  Role,
  type PrismaClient,
} from "@prisma/client";
import { hashPassword } from "@/lib/password";
import { cartTotals, quote, type Tier } from "@/lib/pricing";
import type { ProductConfig, ProductParams, ProductPricing, TemplateLayout } from "@/lib/catalog/types";
import { formatInvoiceNumber, formatOrderNumber } from "@/lib/orders/numbers";
import { DIVISIONS, GLOBAL_TIERS } from "@/lib/demo/catalog-data";
import { GALLERY } from "@/lib/demo/gallery-data";
import { buildDesign } from "@/lib/catalog/build-design";
import { storage } from "@/lib/storage";

export const DEMO_PASSWORDS = { admin: "Admin!234", customer: "Customer!234" } as const;

export const DEMO_USERS = {
  admin: { name: "Studio Admin", email: "admin@cutmark.test" },
  customers: [
    { name: "Aarav Shah", email: "aarav@cutmark.test", company: "Monsoon Runners Club", phone: "+91 98200 11223", persona: "events" },
    { name: "Priya Nair", email: "priya@cutmark.test", company: "Hillside Apiaries", phone: "+91 98450 22334", persona: "labels" },
    { name: "Kabir Singh", email: "kabir@cutmark.test", company: "Sahyadri Enduro", phone: "+91 99230 33445", persona: "mtb" },
    { name: "Meera Iyer", email: "meera@cutmark.test", company: "Crumb & Co. Bakery", phone: "+91 98840 44556", persona: "labels" },
    { name: "Rohan Das", email: "rohan@cutmark.test", company: "Northwind Traders", phone: "+91 98300 55667", persona: "office" },
    { name: "Zoya Khan", email: "zoya@cutmark.test", company: "Brightpath Schools", phone: "+91 98110 66778", persona: "awards" },
  ],
} as const;

type Persona = (typeof DEMO_USERS.customers)[number]["persona"];

const PERSONA_PRODUCTS: Record<Persona, string[]> = {
  events: ["race-bibs", "bike-helmet-number-set", "custom-vinyl-stickers", "acrylic-trophy"],
  labels: ["roll-labels", "custom-vinyl-stickers", "laser-cut-keychains"],
  mtb: ["mtb-handlebar-board", "mtb-frame-plate", "bike-helmet-number-set"],
  office: ["self-inking-stamp", "round-rubber-stamp", "laser-cut-sign", "engraved-plaque"],
  awards: ["acrylic-trophy", "engraved-plaque", "laser-cut-keychains"],
};

/** Small deterministic PRNG (mulberry32). */
function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DAY = 86_400_000;
const PAYMENT_METHODS = ["card", "upi", "netbanking"];
const CITIES = [
  { line1: "21 Carter Road, Bandra West", city: "Mumbai", state: "Maharashtra", pin: "400050" },
  { line1: "8 Koramangala 5th Block", city: "Bengaluru", state: "Karnataka", pin: "560095" },
  { line1: "44 Baner Road", city: "Pune", state: "Maharashtra", pin: "411045" },
  { line1: "3 Park Street", city: "Kolkata", state: "West Bengal", pin: "700016" },
  { line1: "17 Hauz Khas Village", city: "New Delhi", state: "Delhi", pin: "110016" },
];

/** Delete everything in dependency order. */
const CSV_PRODUCTS = ["race-bibs", "mtb-handlebar-board"];
const ENTRANT_NAMES = ["AARAV", "PRIYA", "KABIR", "MEERA", "ROHAN", "ZOYA", "ISHAAN", "ANANYA", "VIHAAN", "DIYA", "ARJUN", "SAANVI", "REYANSH", "MYRA", "ADVAIT", "KIARA", "VIVAAN", "AADHYA", "KRISHNA", "IRA", "NEEL", "TARA", "DEV", "RIYA", "YASH", "NISHA", "KUNAL", "POOJA", "SIDDHARTH", "VENKATARAMAN"];

function seedCsv(rows: number, company: string, rand: () => number): string {
  const event = `${company.toUpperCase().slice(0, 22)} · 2026`;
  const start = 100 + Math.floor(rand() * 800);
  const lines = ["number,name,event"];
  for (let i = 0; i < rows; i++) lines.push(`${start + i},${ENTRANT_NAMES[Math.floor(rand() * ENTRANT_NAMES.length)]},"${event}"`);
  return lines.join("\n") + "\n";
}

export async function wipeDatabase(prisma: PrismaClient) {
  await prisma.$transaction([
    prisma.activity.deleteMany(),
    prisma.notification.deleteMany(),
    prisma.proofDecision.deleteMany(),
    prisma.proof.deleteMany(),
    prisma.printFile.deleteMany(),
    prisma.invoice.deleteMany(),
    prisma.orderItem.deleteMany(),
    prisma.order.deleteMany(),
    prisma.cartItem.deleteMany(),
    prisma.design.deleteMany(),
    prisma.galleryItem.deleteMany(),
    prisma.template.deleteMany(),
    prisma.volumeTier.deleteMany(),
    prisma.product.deleteMany(),
    prisma.division.deleteMany(),
    prisma.user.deleteMany(),
    prisma.account.deleteMany(),
    prisma.setting.deleteMany(),
  ]);
}

export async function seedDemo(prisma: PrismaClient, now = new Date()) {
  const rand = rng(20261203);
  const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)];

  await wipeDatabase(prisma);

  // ── Settings & global tiers ───────────────────────────────────────────────
  const settings = await prisma.setting.create({ data: { id: "singleton" } });
  await prisma.volumeTier.createMany({ data: GLOBAL_TIERS.map((t) => ({ ...t, productId: null })) });

  // ── Catalogue ────────────────────────────────────────────────────────────
  type CatalogProduct = {
    id: string;
    slug: string;
    name: string;
    divisionSlug: string;
    params: ProductParams;
    pricing: ProductPricing;
    tiers: Tier[];
    templates: { id: string; layout: TemplateLayout }[];
  };
  const catalog = new Map<string, CatalogProduct>();

  for (const [di, d] of DIVISIONS.entries()) {
    const division = await prisma.division.create({
      data: {
        slug: d.slug,
        name: d.name,
        tagline: d.tagline,
        description: d.description,
        accent: d.accent,
        image: `/catalog/divisions/${d.slug}.svg`,
        sortOrder: di,
      },
    });

    for (const [pi, p] of d.products.entries()) {
      const product = await prisma.product.create({
        data: {
          divisionId: division.id,
          slug: p.slug,
          name: p.name,
          summary: p.summary,
          description: p.description,
          image: `/catalog/products/${p.slug}.svg`,
          params: p.params as unknown as Prisma.InputJsonValue,
          pricing: p.pricing as unknown as Prisma.InputJsonValue,
          printSpec: p.printSpec as unknown as Prisma.InputJsonValue,
          supportsCsv: p.supportsCsv ?? false,
          featured: p.featured ?? false,
          sortOrder: pi,
          volumeTiers: p.tiers ? { create: p.tiers } : undefined,
        },
      });
      const templates = [];
      for (const [ti, t] of p.templates.entries()) {
        const tpl = await prisma.template.create({
          data: {
            productId: product.id,
            name: t.name,
            layout: t.layout as unknown as Prisma.InputJsonValue,
            sortOrder: ti,
          },
        });
        templates.push({ id: tpl.id, layout: t.layout });
      }
      catalog.set(p.slug, {
        id: product.id,
        slug: p.slug,
        name: p.name,
        divisionSlug: d.slug,
        params: p.params,
        pricing: p.pricing,
        tiers: p.tiers ?? [],
        templates,
      });
    }

    for (const [gi, g] of (GALLERY[d.slug] ?? []).entries()) {
      const p = catalog.get(g.product)!;
      const w = g.widthMm ?? p.params.defaultConfig.widthMm;
      const h = g.heightMm ?? p.params.defaultConfig.heightMm;
      await prisma.galleryItem.create({
        data: {
          divisionId: division.id,
          productId: p.id,
          title: g.title,
          caption: g.caption,
          design: buildDesign(p.templates[0].layout, w, h, g.values, g) as unknown as Prisma.InputJsonValue,
          sortOrder: gi,
        },
      });
    }
  }

  // ── Users ────────────────────────────────────────────────────────────────
  const [adminHash, customerHash] = await Promise.all([
    hashPassword(DEMO_PASSWORDS.admin),
    hashPassword(DEMO_PASSWORDS.customer),
  ]);
  const admin = await prisma.user.create({
    data: { ...DEMO_USERS.admin, role: Role.ADMIN, passwordHash: adminHash, createdAt: new Date(now.getTime() - 200 * DAY) },
  });
  const customers = [];
  for (const [i, c] of DEMO_USERS.customers.entries()) {
    const user = await prisma.user.create({
      data: {
        name: c.name,
        email: c.email,
        company: c.company,
        phone: c.phone,
        role: Role.CUSTOMER,
        passwordHash: customerHash,
        createdAt: new Date(now.getTime() - (180 - i * 10) * DAY),
      },
    });
    customers.push({ ...c, id: user.id, address: CITIES[i % CITIES.length] });
  }

  // ── Orders ───────────────────────────────────────────────────────────────
  const tax = { taxRateBps: settings.taxRateBps };
  const cartSettings = { ...tax, deliveryFee: settings.deliveryFee, freeDeliveryOver: settings.freeDeliveryOver };

  /** Random but valid configuration for a product. */
  function randomConfig(p: CatalogProduct): ProductConfig {
    const { params } = p;
    const preset = pick(params.size.presets);
    let w = preset.widthMm;
    let h = preset.heightMm;
    const orientation =
      w === h ? "square" : params.orientations.includes(w > h ? "landscape" : "portrait") ? (w > h ? "landscape" : "portrait") : params.orientations[0];
    if (orientation === "portrait" && w > h) [w, h] = [h, w];
    if (orientation === "landscape" && w < h) [w, h] = [h, w];
    return {
      widthMm: w,
      heightMm: h,
      orientation: params.orientations.includes(orientation) ? orientation : params.defaultConfig.orientation,
      quantity: pick(params.quantity.presets),
      options: Object.fromEntries(
        params.optionGroups.map((g) => [g.id, rand() < 0.6 ? g.defaultChoice : pick(g.choices).id]),
      ),
    };
  }

  // Age (days) + status for each order. Older → completed; newest → early stages.
  const plan: { age: number; status: OrderStatus; payment?: PaymentStatus }[] = [];
  for (let i = 0; i < 40; i++) {
    const age = Math.round(Math.pow(i / 40, 1.6) * 110) + 1; // denser near today
    let status: OrderStatus;
    if (age <= 2) status = pick([OrderStatus.ORDER, OrderStatus.ARTWORK]);
    else if (age <= 6) status = pick([OrderStatus.ARTWORK, OrderStatus.PROOF, OrderStatus.PROOF]);
    else if (age <= 12) status = pick([OrderStatus.PROOF, OrderStatus.PRODUCTION, OrderStatus.PRODUCTION]);
    else if (age <= 18) status = pick([OrderStatus.PRODUCTION, OrderStatus.COMPLETED]);
    else status = OrderStatus.COMPLETED;
    plan.push({ age, status });
  }
  plan.push({ age: 0, status: OrderStatus.QUOTE, payment: PaymentStatus.PENDING });
  plan.push({ age: 1, status: OrderStatus.QUOTE, payment: PaymentStatus.FAILED });
  // The main demo customer always has a proof waiting and an order in production.
  const aaravForced: OrderStatus[] = [OrderStatus.PROOF, OrderStatus.PRODUCTION, OrderStatus.COMPLETED];

  plan.sort((a, b) => b.age - a.age); // oldest first → ascending order numbers
  let orderSeq = settings.orderNumberSeq;
  let invoiceSeq = settings.invoiceNumberSeq;
  let forcedIdx = 0;

  for (const [i, entry] of plan.entries()) {
    const customer =
      entry.age <= 10 && forcedIdx < aaravForced.length && entry.status === aaravForced[forcedIdx]
        ? customers[0]
        : i % 4 === 0
          ? customers[0]
          : customers[1 + (i % (customers.length - 1))];
    if (customer === customers[0] && entry.status === aaravForced[forcedIdx]) forcedIdx++;

    const createdAt = new Date(now.getTime() - entry.age * DAY - Math.floor(rand() * 8) * 3_600_000);
    const products = PERSONA_PRODUCTS[customer.persona];
    const itemCount = rand() < 0.25 ? 2 : 1;
    const chosen = new Set<string>();
    while (chosen.size < itemCount) chosen.add(pick(products));

    const lines = [];
    for (const slug of chosen) {
      const p = catalog.get(slug)!;
      const config = randomConfig(p);
      const q = quote({ params: p.params, pricing: p.pricing, tiers: p.tiers }, config, GLOBAL_TIERS, tax);
      const template = p.templates[0];
      const doc = buildDesign(template.layout, config.widthMm, config.heightMm);
      const design = await prisma.design.create({
        data: {
          userId: customer.id,
          productId: p.id,
          templateId: template.id,
          name: `${p.name} — ${customer.company}`,
          config: config as unknown as Prisma.InputJsonValue,
          data: doc as unknown as Prisma.InputJsonValue,
          isSaved: entry.status !== OrderStatus.QUOTE,
          createdAt,
        },
      });
      // Variable-data jobs get a real CSV in storage so merges can be demoed.
      let csv: { path: string; rows: number; mapping: Record<string, string> } | null = null;
      if (CSV_PRODUCTS.includes(p.slug)) {
        const rows = Math.min(config.quantity, 48);
        const path = `${customer.id}/csv/seed-${p.slug}-${orderSeq + 1}.csv`;
        await storage().put("uploads", path, Buffer.from(seedCsv(rows, customer.company, rand)), "text/csv");
        const mapping = Object.fromEntries(template.layout.placeholders.map((ph) => [ph.key, ph.csvColumn ?? ph.key]));
        csv = { path, rows, mapping };
      }
      lines.push({ p, config, q, design, doc, csv });
    }

    const fulfilment = rand() < 0.2 ? FulfilmentMethod.PICKUP : FulfilmentMethod.DELIVERY;
    const totals = cartTotals(lines.map((l) => l.q), cartSettings, fulfilment);
    const paymentStatus = entry.payment ?? PaymentStatus.PAID;
    const paid = paymentStatus === PaymentStatus.PAID;
    const number = formatOrderNumber(++orderSeq);
    const at = (hours: number) => new Date(createdAt.getTime() + hours * 3_600_000);
    const completed = entry.status === OrderStatus.COMPLETED;

    const order = await prisma.order.create({
      data: {
        number,
        userId: customer.id,
        status: entry.status,
        archived: completed && entry.age > 60,
        subtotal: totals.subtotal,
        discount: totals.discount,
        tax: totals.tax,
        total: totals.total,
        taxRateBps: tax.taxRateBps,
        paymentStatus,
        paymentMethod: paid || paymentStatus === PaymentStatus.FAILED ? pick(PAYMENT_METHODS) : null,
        paymentRef: paid ? `DEMO-${Math.floor(rand() * 1e8).toString(36).toUpperCase()}` : null,
        paidAt: paid ? at(0.1) : null,
        contact: { name: customer.name, email: customer.email, phone: customer.phone, company: customer.company },
        fulfilment,
        address: fulfilment === FulfilmentMethod.DELIVERY ? customer.address : Prisma.JsonNull,
        completedAt: completed ? at(24 * Math.min(entry.age - 1, 6)) : null,
        createdAt,
        items: {
          create: lines.map((l) => ({
            productId: l.p.id,
            designId: l.design.id,
            productName: l.p.name,
            configSnapshot: l.config as unknown as Prisma.InputJsonValue,
            priceSnapshot: l.q as unknown as Prisma.InputJsonValue,
            quantity: l.config.quantity,
            unitPrice: l.q.unitPrice,
            lineTotal: l.q.lineTotal,
            csvPath: l.csv?.path ?? null,
            csvRows: l.csv?.rows ?? null,
            csvMapping: l.csv ? (l.csv.mapping as Prisma.InputJsonValue) : Prisma.JsonNull,
            createdAt,
          })),
        },
      },
      include: { items: true },
    });

    // Audit trail + invoice
    const acts: Prisma.ActivityCreateManyInput[] = [
      { orderId: order.id, actorId: customer.id, type: ActivityType.ORDER_CREATED, message: `Order ${number} placed`, createdAt },
    ];
    if (paymentStatus === PaymentStatus.FAILED) {
      acts.push({ orderId: order.id, type: ActivityType.PAYMENT_FAILED, message: "Demo payment declined", createdAt: at(0.05) });
    }
    if (paid) {
      acts.push({ orderId: order.id, type: ActivityType.PAYMENT_RECEIVED, message: `Payment received (${order.paymentMethod?.toUpperCase()}, demo)`, createdAt: at(0.1) });
      await prisma.invoice.create({
        data: { orderId: order.id, number: formatInvoiceNumber(++invoiceSeq, createdAt), issuedAt: at(0.1) },
      });
    }

    const stages: OrderStatus[] = [OrderStatus.ORDER, OrderStatus.ARTWORK, OrderStatus.PROOF, OrderStatus.PRODUCTION, OrderStatus.COMPLETED];
    const reached = stages.indexOf(entry.status);
    for (let s = 1; s <= reached; s++) {
      acts.push({
        orderId: order.id,
        actorId: admin.id,
        type: ActivityType.STATUS_CHANGED,
        message: `Moved to ${stages[s]}`,
        meta: { from: stages[s - 1], to: stages[s] },
        createdAt: at(s * 10),
      });
    }

    // Proofs for orders that reached the PROOF stage
    if (reached >= stages.indexOf(OrderStatus.PROOF)) {
      const approved = reached >= stages.indexOf(OrderStatus.PRODUCTION);
      for (const item of order.items) {
        const line = lines.find((l) => l.design.id === item.designId)!;
        const withRevision = rand() < 0.35 || (customer === customers[0] && !approved);
        const v1 = await prisma.proof.create({
          data: {
            orderItemId: item.id,
            version: 1,
            status: withRevision ? ProofStatus.CHANGES_REQUESTED : approved ? ProofStatus.APPROVED : ProofStatus.PENDING,
            designSnapshot: line.doc as unknown as Prisma.InputJsonValue,
            note: "First proof generated from your design.",
            createdById: admin.id,
            createdAt: at(20),
          },
        });
        acts.push({ orderId: order.id, actorId: admin.id, type: ActivityType.PROOF_ISSUED, message: `Proof v1 issued for ${item.productName}`, createdAt: at(20) });

        if (withRevision) {
          await prisma.proofDecision.create({
            data: { proofId: v1.id, userId: customer.id, decision: ProofDecisionType.CHANGES_REQUESTED, comment: "Can the number be a little bigger and the name in our club orange?", createdAt: at(22) },
          });
          acts.push({ orderId: order.id, actorId: customer.id, type: ActivityType.PROOF_CHANGES_REQUESTED, message: "Changes requested on v1", createdAt: at(22) });
          const v2 = await prisma.proof.create({
            data: {
              orderItemId: item.id,
              version: 2,
              status: approved ? ProofStatus.APPROVED : ProofStatus.PENDING,
              designSnapshot: line.doc as unknown as Prisma.InputJsonValue,
              note: "Updated as requested — larger number, brand orange name.",
              createdById: admin.id,
              createdAt: at(26),
            },
          });
          acts.push({ orderId: order.id, actorId: admin.id, type: ActivityType.PROOF_ISSUED, message: `Proof v2 issued for ${item.productName}`, createdAt: at(26) });
          if (approved) {
            await prisma.proofDecision.create({ data: { proofId: v2.id, userId: customer.id, decision: ProofDecisionType.APPROVED, createdAt: at(28) } });
            acts.push({ orderId: order.id, actorId: customer.id, type: ActivityType.PROOF_APPROVED, message: "Proof v2 approved", createdAt: at(28) });
          }
        } else if (approved) {
          await prisma.proofDecision.create({ data: { proofId: v1.id, userId: customer.id, decision: ProofDecisionType.APPROVED, createdAt: at(24) } });
          acts.push({ orderId: order.id, actorId: customer.id, type: ActivityType.PROOF_APPROVED, message: "Proof v1 approved", createdAt: at(24) });
        }
      }
    }
    if (order.archived) {
      acts.push({ orderId: order.id, actorId: admin.id, type: ActivityType.ARCHIVED, message: "Archived", createdAt: at(24 * 30) });
    }
    await prisma.activity.createMany({ data: acts });

    // Notifications for the main demo customer
    if (customer === customers[0] && entry.age <= 14) {
      const link = `/account/orders/${order.id}`;
      const note =
        entry.status === OrderStatus.PROOF
          ? { type: "PROOF_READY", title: `Proof ready for ${number}`, body: "Your latest proof is ready to review and approve." }
          : entry.status === OrderStatus.PRODUCTION
            ? { type: "IN_PRODUCTION", title: `${number} is in production`, body: "Your proof was approved and your job is on the press." }
            : entry.status === OrderStatus.COMPLETED
              ? { type: "COMPLETED", title: `${number} is complete`, body: "Your order is finished and on its way." }
              : { type: "ORDER_PLACED", title: `Order ${number} confirmed`, body: "Thanks! We have received your order." };
      await prisma.notification.create({
        data: { userId: customer.id, ...note, link, createdAt: at(26), readAt: entry.age > 5 ? at(30) : null },
      });
    }
  }

  await prisma.setting.update({
    where: { id: "singleton" },
    data: { orderNumberSeq: orderSeq, invoiceNumberSeq: invoiceSeq },
  });

  return {
    divisions: DIVISIONS.length,
    products: catalog.size,
    users: customers.length + 1,
    orders: plan.length,
  };
}
