import { beforeAll, describe, expect, it, vi } from "vitest";
import { authState, ctx, req, signInAs } from "./helpers";

vi.mock("@/auth", () => ({ auth: async () => authState.session }));

import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";
import { prisma } from "@/lib/prisma";
import { seedDemo } from "@/lib/demo/seed";
import { storage } from "@/lib/storage";
import { printFileName } from "@/lib/print/generate";
import { POST as generate } from "@/app/api/admin/orders/[id]/print-files/route";
import { GET as zipAll } from "@/app/api/admin/orders/[id]/print-files/zip/route";
import { GET as getFile } from "@/app/api/files/[bucket]/[...key]/route";

let admin: { id: string; role: "ADMIN" };

beforeAll(async () => {
  await seedDemo(prisma);
  const a = await prisma.user.findUniqueOrThrow({ where: { email: "admin@cutmark.test" } });
  admin = { id: a.id, role: "ADMIN" };
}, 60_000);

async function orderWhere(where: object) {
  return prisma.order.findFirstOrThrow({ where, include: { items: true, user: true } });
}

describe("print-file engine", () => {
  it("names files OrderID_ProductType_Date_Output", () => {
    expect(printFileName("CM-001043", null, "Race Bibs", new Date("2026-12-03T10:00:00Z"), "Print", "pdf")).toBe("CM-001043_RaceBibs_20261203_Print.pdf");
    expect(printFileName("CM-001043", 2, "MTB Handlebar Board", new Date("2026-12-03T10:00:00Z"), "Rows", "zip")).toBe("CM-001043-2_MTBHandlebarBoard_20261203_Rows.zip");
  });

  it("refuses to generate before every proof is approved", async () => {
    signInAs(admin);
    const order = await orderWhere({ status: "PROOF" });
    const res = await generate(req(`/api/admin/orders/${order.id}/print-files`, { method: "POST" }), ctx({ id: order.id }));
    expect(res.status).toBe(409);
  });

  it("produces a vector PDF with bleed + trim boxes and a 300 dpi PNG", async () => {
    signInAs(admin);
    const order = await orderWhere({ status: "PRODUCTION", items: { every: { csvPath: null } } });
    const res = await generate(req(`/api/admin/orders/${order.id}/print-files`, { method: "POST" }), ctx({ id: order.id }));
    expect(res.status).toBe(201);
    const files = await prisma.printFile.findMany({ where: { orderItem: { orderId: order.id } } });
    const pdfRow = files.find((f) => f.kind === "PDF" && f.fileName.endsWith("_Print.pdf"))!;
    expect(pdfRow.fileName.startsWith(order.number)).toBe(true);
    expect(pdfRow.path.startsWith(`${order.number}/`)).toBe(true);

    const pdfBytes = (await storage().get("print-files", pdfRow.path))!.data;
    const pdf = await PDFDocument.load(pdfBytes);
    const page = pdf.getPage(0);
    const trim = page.getTrimBox();
    const media = page.getSize();
    expect(media.width).toBeGreaterThan(trim.width); // bleed around the trim
    expect(trim.x).toBeGreaterThan(0);

    const png = files.find((f) => f.kind === "PNG")!;
    expect(png.fileName).toMatch(/_Print-\d+dpi\.png$/);
    const pngBytes = (await storage().get("print-files", png.path))!.data;
    expect(pngBytes.subarray(1, 4).toString()).toBe("PNG");
    const widthPx = pngBytes.readUInt32BE(16);
    const dpi = Number(/-(\d+)dpi/.exec(png.fileName)![1]);
    expect(Math.abs(widthPx - ((media.width / 72) * dpi))).toBeLessThan(3);

    const zip = await zipAll(req(`/api/admin/orders/${order.id}/print-files/zip`), ctx({ id: order.id }));
    expect(zip.headers.get("content-type")).toBe("application/zip");

    // Customers never get production files.
    signInAs({ id: order.userId, role: "CUSTOMER" });
    const blocked = await getFile(req(`/api/files/print-files/${pdfRow.path}`), ctx({ bucket: "print-files", key: pdfRow.path.split("/") } as never));
    expect(blocked.status).toBe(404);
  }, 60_000);

  it("merges CSV rows: one fitted page per row + a ZIP of per-row PDFs", async () => {
    signInAs(admin);
    const order = await orderWhere({ paymentStatus: "PAID", items: { some: { csvPath: { not: null } } } });
    const item = order.items.find((i) => i.csvPath)!;
    // Put the order past the approval gate (latest proof of every item approved).
    for (const it of order.items) {
      const latest = await prisma.proof.findFirst({ where: { orderItemId: it.id }, orderBy: { version: "desc" } });
      if (latest) await prisma.proof.update({ where: { id: latest.id }, data: { status: "APPROVED" } });
      else await prisma.proof.create({ data: { orderItemId: it.id, version: 1, status: "APPROVED", designSnapshot: (await prisma.design.findUniqueOrThrow({ where: { id: it.designId! } })).data! } });
    }
    await prisma.order.update({ where: { id: order.id }, data: { status: "PRODUCTION" } });
    const res = await generate(req(`/api/admin/orders/${order.id}/print-files`, { method: "POST" }), ctx({ id: order.id }));
    expect(res.status).toBe(201);
    const files = await prisma.printFile.findMany({ where: { orderItemId: item.id } });
    const all = files.find((f) => f.fileName.includes("_AllRows.pdf"))!;
    const pdf = await PDFDocument.load((await storage().get("print-files", all.path))!.data);
    expect(pdf.getPageCount()).toBe(item.csvRows);
    const zipRow = files.find((f) => f.kind === "ZIP")!;
    const zip = await JSZip.loadAsync((await storage().get("print-files", zipRow.path))!.data);
    expect(Object.keys(zip.files)).toHaveLength(item.csvRows!);
    expect(Object.keys(zip.files)[0]).toMatch(/_Row001\.pdf$/);
  }, 60_000);
});
