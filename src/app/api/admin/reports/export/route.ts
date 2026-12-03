import { NextResponse } from "next/server";
import { handle } from "@/lib/api";
import { requireAdmin } from "@/lib/authz";
import { accountingCsv } from "@/lib/admin/queries";

const DAY = 86_400_000;

/** Accounting export (CSV, GST split) for a paid-date range. */
export async function GET(req: Request) {
  return handle(async () => {
    await requireAdmin();
    const url = new URL(req.url);
    const parse = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00`) : null);
    const to = parse(url.searchParams.get("to")) ?? new Date();
    const from = parse(url.searchParams.get("from")) ?? new Date(to.getTime() - 30 * DAY);
    const csv = await accountingCsv(from, new Date(to.getTime() + DAY - 1));
    const name = `cutmark-accounting_${from.toISOString().slice(0, 10)}_${to.toISOString().slice(0, 10)}.csv`;
    return new NextResponse("﻿" + csv, {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" },
    });
  });
}
