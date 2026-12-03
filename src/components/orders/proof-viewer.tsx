"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Papa from "papaparse";
import { CheckCircle2, MessageSquareWarning, Loader2, ChevronLeft, ChevronRight, FileText, ExternalLink, ShieldCheck } from "lucide-react";
import type { ProofStatus } from "@prisma/client";
import type { DesignDocument } from "@/lib/catalog/types";
import { DesignArt } from "@/components/catalog/design-art";
import { ProofStatusBadge } from "@/components/orders/status";
import { fillPlaceholders, fitDocument } from "@/lib/text/fit-document";
import { measureClient, useDesignFonts } from "@/lib/fonts/measure-client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface ProofView {
  id: string;
  version: number;
  status: ProofStatus;
  note: string | null;
  createdAt: string;
  createdBy: string | null;
  doc: DesignDocument | null;
  previewUrl: string | null;
  decisions: { id: string; decision: "APPROVED" | "CHANGES_REQUESTED"; comment: string | null; createdAt: string; user: string }[];
}

const fmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

function useCsvRows(csvUrl: string | null) {
  const [rows, setRows] = useState<Record<string, string>[] | null>(null);
  useEffect(() => {
    if (!csvUrl) return;
    let cancelled = false;
    fetch(csvUrl)
      .then((r) => (r.ok ? r.text() : Promise.reject()))
      .then((text) => {
        const parsed = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: "greedy", transformHeader: (h) => h.trim() });
        if (!cancelled) setRows(parsed.data);
      })
      .catch(() => !cancelled && setRows([]));
    return () => {
      cancelled = true;
    };
  }, [csvUrl]);
  return rows;
}

export function ProofViewer({
  proofs,
  bleedMm,
  safeMm,
  canDecide,
  admin,
  csv,
  idPrefix,
}: {
  proofs: ProofView[];
  bleedMm: number;
  safeMm: number;
  canDecide: boolean;
  admin?: boolean;
  csv?: { url: string; rows: number; mapping: Record<string, string> } | null;
  idPrefix: string;
}) {
  const router = useRouter();
  const fontsReady = useDesignFonts();
  const [selectedId, setSelectedId] = useState(proofs[0]?.id);
  const proof = proofs.find((p) => p.id === selectedId) ?? proofs[0];
  const latest = proofs[0];
  const [mode, setMode] = useState<"idle" | "approve" | "changes">("idle");
  const [checked, setChecked] = useState(false);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [row, setRow] = useState(0);
  const rows = useCsvRows(csv?.url ?? null);

  const shown = useMemo(() => {
    if (!proof?.doc) return null;
    if (!csv || !rows?.length || !fontsReady) return proof.doc;
    const r = rows[Math.min(row, rows.length - 1)] ?? {};
    const values = Object.fromEntries(Object.entries(csv.mapping).filter(([, c]) => c).map(([k, c]) => [k, r[c] ?? ""]));
    return fitDocument(fillPlaceholders(proof.doc, values), measureClient).doc;
  }, [proof, csv, rows, row, fontsReady]);

  if (!proof) {
    return (
      <div className="mat flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-accent" />
        <p className="mt-3 font-semibold">{admin ? "No proof issued yet" : "Our studio is preparing your proof"}</p>
        <p className="text-sm text-muted">{admin ? "Issue v1 from the panel below." : "We'll notify you as soon as it's ready — usually within one business day."}</p>
      </div>
    );
  }

  const isLatestPending = proof.id === latest.id && latest.status === "PENDING";

  async function submit(decision: "APPROVED" | "CHANGES_REQUESTED") {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/proofs/${latest.id}/decision`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, comment: decision === "CHANGES_REQUESTED" ? comment : null }),
    });
    setBusy(false);
    if (!res.ok) {
      setError((await res.json().catch(() => null))?.error?.message ?? "Could not record your decision.");
      return;
    }
    setMode("idle");
    setComment("");
    router.refresh();
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div>
        <div className="mat relative flex min-h-[280px] items-center justify-center rounded-2xl p-6 sm:p-10">
          {shown ? (
            <DesignArt doc={shown} bleedMm={bleedMm} guides safeMm={safeMm} watermark={proof.status === "APPROVED" ? undefined : "PROOF"} idPrefix={`${idPrefix}-${proof.id}`} className="max-h-[440px] w-full shadow-xl" />
          ) : proof.previewUrl && /\.(png|jpe?g)$/i.test(proof.previewUrl) ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={proof.previewUrl} alt={`Proof v${proof.version}`} className="max-h-[440px] rounded-md shadow-xl" />
          ) : proof.previewUrl ? (
            <a href={proof.previewUrl} target="_blank" rel="noreferrer" className="flex flex-col items-center gap-2 rounded-2xl bg-surface px-8 py-6 text-center shadow-lg hover:shadow-xl">
              <FileText className="h-10 w-10 text-accent" />
              <span className="font-semibold">Open proof PDF</span>
              <span className="flex items-center gap-1 text-xs text-muted">v{proof.version} <ExternalLink className="h-3 w-3" /></span>
            </a>
          ) : null}
          <span className="absolute left-4 top-4 rounded-full bg-ink px-3 py-1 font-mono text-xs font-bold text-white">v{proof.version}</span>
        </div>
        {csv && shown && rows && rows.length > 0 && (
          <div className="mt-3 flex items-center justify-between rounded-2xl border border-border bg-surface p-1.5">
            <button type="button" aria-label="Previous row" onClick={() => setRow((r) => Math.max(0, r - 1))} className="rounded-xl p-2 hover:bg-surface-2"><ChevronLeft className="h-4 w-4" /></button>
            <span className="text-xs">
              Variable data · row <span className="font-mono font-semibold tnum">{row + 1}</span> of {rows.length}
            </span>
            <button type="button" aria-label="Next row" onClick={() => setRow((r) => Math.min(rows.length - 1, r + 1))} className="rounded-xl p-2 hover:bg-surface-2"><ChevronRight className="h-4 w-4" /></button>
          </div>
        )}
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-accent" /> Trim (cut line)</span>
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 border-t-2 border-dashed border-info" /> Safe margin</span>
          {bleedMm > 0 && <span>Area outside the trim is {bleedMm} mm bleed.</span>}
        </p>
      </div>

      <div className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {proofs.map((p) => (
            <button key={p.id} type="button" onClick={() => setSelectedId(p.id)} className={cn("rounded-full border px-3 py-1 font-mono text-xs font-semibold", p.id === proof.id ? "border-ink bg-ink text-white" : "border-border hover:border-ink")}>
              v{p.version}
            </button>
          ))}
        </div>
        <div>
          <ProofStatusBadge status={proof.status} admin={admin} />
          <p className="mt-2 text-xs text-muted">Issued {fmt.format(new Date(proof.createdAt))}{proof.createdBy ? ` by ${proof.createdBy}` : " automatically"}</p>
          {proof.note && <p className="mt-2 rounded-xl bg-surface-2 p-3 text-sm">{proof.note}</p>}
        </div>

        {proof.decisions.length > 0 && (
          <ul className="space-y-2">
            {proof.decisions.map((d) => (
              <li key={d.id} className={cn("rounded-xl p-3 text-sm", d.decision === "APPROVED" ? "bg-fresh-soft" : "bg-warm-soft")}>
                <p className={cn("font-semibold", d.decision === "APPROVED" ? "text-fresh" : "text-warm")}>{d.decision === "APPROVED" ? "Approved" : "Changes requested"} · {d.user}</p>
                {d.comment && <p className="mt-1">&ldquo;{d.comment}&rdquo;</p>}
                <p className="mt-1 text-xs text-muted">{fmt.format(new Date(d.createdAt))}</p>
              </li>
            ))}
          </ul>
        )}

        {canDecide && isLatestPending && (
          <div className="rounded-2xl border-2 border-accent/40 bg-accent-soft/30 p-4">
            {mode === "idle" && (
              <>
                <p className="text-sm font-semibold">Is everything right?</p>
                <p className="mt-1 text-xs text-muted">Nothing prints until you approve. What you approve is exactly what we print.</p>
                <div className="mt-3 grid gap-2">
                  <Button onClick={() => setMode("approve")}><CheckCircle2 className="h-4 w-4" /> Approve proof</Button>
                  <Button variant="outline" onClick={() => setMode("changes")}><MessageSquareWarning className="h-4 w-4" /> Request changes</Button>
                </div>
              </>
            )}
            {mode === "approve" && (
              <>
                <label className="flex gap-2 text-sm">
                  <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent)]" />
                  I&apos;ve checked spelling, numbers, colours and layout{csv ? `, and that all ${csv.rows} rows are correct` : ""}.
                </label>
                <div className="mt-3 flex gap-2">
                  <Button onClick={() => submit("APPROVED")} disabled={!checked || busy} className="flex-1">
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />} Approve v{latest.version}
                  </Button>
                  <Button variant="ghost" onClick={() => setMode("idle")}>Cancel</Button>
                </div>
              </>
            )}
            {mode === "changes" && (
              <>
                <Textarea rows={3} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="e.g. Make the club name larger and use our orange #FF6A00" aria-label="Describe the changes" />
                <div className="mt-3 flex gap-2">
                  <Button onClick={() => submit("CHANGES_REQUESTED")} disabled={!comment.trim() || busy} className="flex-1">
                    {busy && <Loader2 className="h-4 w-4 animate-spin" />} Send to studio
                  </Button>
                  <Button variant="ghost" onClick={() => setMode("idle")}>Cancel</Button>
                </div>
              </>
            )}
            {error && <p className="mt-2 text-xs text-hot">{error}</p>}
          </div>
        )}
        {!canDecide && !admin && latest.status === "CHANGES_REQUESTED" && proof.id === latest.id && (
          <p className="rounded-xl bg-info-soft p-3 text-sm text-info">Thanks — the studio is working on v{latest.version + 1}. We&apos;ll notify you when it&apos;s ready.</p>
        )}
      </div>
    </div>
  );
}
