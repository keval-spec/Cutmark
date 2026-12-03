import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { authState, ctx, req, signInAs } from "./helpers";

vi.mock("@/auth", () => ({ auth: async () => authState.session }));
vi.mock("next/cache", () => ({ revalidatePath: () => {}, unstable_cache: (fn: unknown) => fn }));

import { prisma } from "@/lib/prisma";
import { seedDemo } from "@/lib/demo/seed";
import { getJobs, getDashboard, getReport, parseJobFilter } from "@/lib/admin/queries";
import { GET as exportCsv } from "@/app/api/admin/reports/export/route";
import { PATCH as patchSettings } from "@/app/api/admin/settings/route";
import { PATCH as patchUser } from "@/app/api/admin/users/[id]/route";
import { PATCH as patchProduct } from "@/app/api/admin/products/[id]/route";
import { PATCH as patchTemplate } from "@/app/api/admin/templates/[id]/route";
import { PATCH as patchOrder } from "@/app/api/admin/orders/[id]/route";

let admin: { id: string; role: "ADMIN" };
let customer: { id: string; role: "CUSTOMER" };

beforeAll(async () => {
  await seedDemo(prisma);
  const [a, c] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { email: "admin@cutmark.test" } }),
    prisma.user.findUniqueOrThrow({ where: { email: "aarav@cutmark.test" } }),
  ]);
  admin = { id: a.id, role: "ADMIN" };
  customer = { id: c.id, role: "CUSTOMER" };
}, 60_000);

beforeEach(() => signInAs(admin));

describe("admin access", () => {
  it("customers get 403 on every admin API", async () => {
    signInAs(customer);
    expect((await exportCsv(req("/api/admin/reports/export"))).status).toBe(403);
    expect((await patchSettings(req("/api/admin/settings", { method: "PATCH", json: { taxRateBps: 0, deliveryFee: 0, freeDeliveryOver: 0 } }))).status).toBe(403);
    expect((await patchUser(req(`/api/admin/users/${customer.id}`, { method: "PATCH", json: { role: "ADMIN" } }), ctx({ id: customer.id }))).status).toBe(403);
  });
});

describe("jobs & reports", () => {
  it("filters jobs by stage, division and search", async () => {
    const all = await getJobs(parseJobFilter({}));
    expect(all.total).toBeGreaterThan(20);
    const proof = await getJobs(parseJobFilter({ status: "PROOF" }));
    expect(proof.rows.every((r) => r.status === "PROOF")).toBe(true);
    const bibs = await getJobs(parseJobFilter({ division: "race-numbers" }));
    expect(bibs.rows.every((r) => r.divisions.includes("Race & Event Numbers"))).toBe(true);
    const one = all.rows[0];
    const found = await getJobs(parseJobFilter({ q: one.number }));
    expect(found.rows.map((r) => r.id)).toContain(one.id);
  });

  it("dashboard and report totals agree with the database", async () => {
    const d = await getDashboard();
    expect(d.byDay).toHaveLength(30);
    expect(d.byDay.reduce((n, x) => n + x.total, 0)).toBe(d.revenue);
    const r = await getReport(new Date(Date.now() - 400 * 86_400_000), new Date());
    const paid = await prisma.order.aggregate({ where: { paymentStatus: "PAID" }, _sum: { total: true } });
    expect(r.totals.revenue).toBe(paid._sum.total);
  });

  it("exports an accounting CSV with a GST split that adds up", async () => {
    const res = await exportCsv(req("/api/admin/reports/export?from=2020-01-01&to=2030-12-31"));
    expect(res.headers.get("content-type")).toContain("text/csv");
    const text = (await res.text()).replace(/^﻿/, "");
    const [header, ...rows] = text.trim().split("\n");
    expect(header).toContain("taxable_value,cgst,sgst,total_incl_gst");
    expect(rows.length).toBe(await prisma.order.count({ where: { paymentStatus: "PAID" } }));
    const cols = header.split(",");
    const first = rows[0].match(/("([^"]|"")*"|[^,]*)(,|$)/g)!.map((c) => c.replace(/,$/, "").replace(/^"|"$/g, ""));
    const n = (k: string) => Number(first[cols.indexOf(k)]);
    expect(n("taxable_value") + n("cgst") + n("sgst")).toBeCloseTo(n("total_incl_gst"), 2);
  });
});

describe("admin mutations", () => {
  it("won't let an admin lock themselves out", async () => {
    expect((await patchUser(req(`/api/admin/users/${admin.id}`, { method: "PATCH", json: { active: false } }), ctx({ id: admin.id }))).status).toBe(409);
    expect((await patchUser(req(`/api/admin/users/${customer.id}`, { method: "PATCH", json: { active: false } }), ctx({ id: customer.id }))).status).toBe(200);
    await prisma.user.update({ where: { id: customer.id }, data: { active: true } });
  });

  it("updates pricing + tiers and validates tiers", async () => {
    const p = await prisma.product.findUniqueOrThrow({ where: { slug: "race-bibs" } });
    const bad = await patchProduct(req(`/api/admin/products/${p.id}`, { method: "PATCH", json: { tiers: [{ minQty: 100, discountPct: 10 }, { minQty: 100, discountPct: 20 }] } }), ctx({ id: p.id }));
    expect(bad.status).toBe(400);
    const ok = await patchProduct(req(`/api/admin/products/${p.id}`, { method: "PATCH", json: { pricing: { baseUnit: 1500, ratePerCm2: 2.5, setupFee: 0, minUnitPrice: 1000 }, tiers: [{ minQty: 50, discountPct: 12 }] } }), ctx({ id: p.id }));
    expect(ok.status).toBe(200);
    const after = await prisma.product.findUniqueOrThrow({ where: { id: p.id }, include: { volumeTiers: true } });
    expect((after.pricing as { baseUnit: number }).baseUnit).toBe(1500);
    expect(after.volumeTiers.map((t) => [t.minQty, t.discountPct])).toEqual([[50, 12]]);
  });

  it("keeps at least one active template per product", async () => {
    const p = await prisma.product.findUniqueOrThrow({ where: { slug: "race-bibs" }, include: { templates: true } });
    for (const t of p.templates.slice(1)) await prisma.template.update({ where: { id: t.id }, data: { active: false } });
    const last = p.templates[0];
    expect((await patchTemplate(req(`/api/admin/templates/${last.id}`, { method: "PATCH", json: { active: false } }), ctx({ id: last.id }))).status).toBe(409);
  });

  it("archives only completed jobs and records studio notes privately", async () => {
    const open = await prisma.order.findFirstOrThrow({ where: { status: "PROOF", paymentStatus: "PAID" } });
    expect((await patchOrder(req(`/api/admin/orders/${open.id}`, { method: "PATCH", json: { archived: true } }), ctx({ id: open.id }))).status).toBe(409);
    const done = await prisma.order.findFirstOrThrow({ where: { status: "COMPLETED", archived: false } });
    const res = await patchOrder(req(`/api/admin/orders/${done.id}`, { method: "PATCH", json: { archived: true, note: "Collected by club secretary" } }), ctx({ id: done.id }));
    expect(res.status).toBe(200);
    const acts = await prisma.activity.findMany({ where: { orderId: done.id, type: { in: ["ARCHIVED", "NOTE"] } } });
    expect(acts.map((a) => a.type).sort()).toEqual(["ARCHIVED", "NOTE"]);
  });

  it("updates tax settings", async () => {
    const res = await patchSettings(req("/api/admin/settings", { method: "PATCH", json: { taxRateBps: 1200, deliveryFee: 4900, freeDeliveryOver: 100000 } }));
    expect(res.status).toBe(200);
    expect((await prisma.setting.findUniqueOrThrow({ where: { id: "singleton" } })).taxRateBps).toBe(1200);
    await prisma.setting.update({ where: { id: "singleton" }, data: { taxRateBps: 1800, deliveryFee: 9900, freeDeliveryOver: 250000 } });
  });
});
