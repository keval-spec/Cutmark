"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { OrderStatus } from "@prisma/client";
import { ArrowLeft, ArrowRight, Loader2, Lock, Unlock, FileDown, Archive, ArchiveRestore, MessageSquarePlus, Upload, PenLine, Send, FileText, AlertTriangle, Package } from "lucide-react";
import type { DesignDocument, TextElement } from "@/lib/catalog/types";
import { DesignArt } from "@/components/catalog/design-art";
import { fitDocument } from "@/lib/text/fit-document";
import { measureClient, useDesignFonts } from "@/lib/fonts/measure-client";
import { uploadFile } from "@/components/designer/upload";
import { ORDER_LABEL } from "@/components/orders/status";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const STAGES: OrderStatus[] = ["QUOTE", "ORDER", "ARTWORK", "PROOF", "PRODUCTION", "COMPLETED"];

async function send(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error?.message ?? "Request failed.");
  return data;
}

// ─── Stage mover ────────────────────────────────────────────────────────────

export function StageControl({ orderId, status, paid, unlocked, allHaveProofs }: { orderId: string; status: OrderStatus; paid: boolean; unlocked: boolean; allHaveProofs: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"next" | "back" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [askBack, setAskBack] = useState(false);
  const i = STAGES.indexOf(status);
  const next = STAGES[i + 1];
  const prev = i > 1 ? STAGES[i - 1] : null;
  const blocked = next === "PRODUCTION" && !unlocked ? "Waiting for the customer to approve every proof." : next === "PROOF" && !allHaveProofs ? "Issue a proof for every item first." : null;

  async function move(to: OrderStatus, note?: string, kind: "next" | "back" = "next") {
    setBusy(kind);
    setError(null);
    try {
      await send(`/api/admin/orders/${orderId}/status`, "PATCH", { status: to, note });
      setAskBack(false);
      setReason("");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  if (!paid) return <p className="text-sm text-muted">Unpaid — this job can&apos;t move until payment succeeds.</p>;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 rounded-xl bg-surface-2 p-3 text-sm">
        {unlocked ? <Unlock className="h-4 w-4 text-fresh" /> : <Lock className="h-4 w-4 text-warm" />}
        <span>{unlocked ? "Approval gate cleared — print files unlocked." : "Approval gate locked — production needs every proof approved."}</span>
      </div>
      {next && (
        <Button className="w-full" onClick={() => move(next)} disabled={!!busy || !!blocked} title={blocked ?? undefined}>
          {busy === "next" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />} Move to {ORDER_LABEL[next]}
        </Button>
      )}
      {blocked && <p className="text-xs text-muted">{blocked}</p>}
      {prev && !askBack && (
        <button type="button" onClick={() => setAskBack(true)} className="flex items-center gap-1 text-xs font-semibold text-muted hover:text-ink"><ArrowLeft className="h-3.5 w-3.5" /> Move back to {ORDER_LABEL[prev]}</button>
      )}
      {prev && askBack && (
        <div className="space-y-2 rounded-xl border border-border p-3">
          <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={`Why move back to ${ORDER_LABEL[prev]}?`} aria-label="Reason" />
          <div className="flex gap-2">
            <Button size="sm" variant="dark" disabled={!reason.trim() || !!busy} onClick={() => move(prev, reason, "back")}>{busy === "back" && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Move back</Button>
            <Button size="sm" variant="ghost" onClick={() => setAskBack(false)}>Cancel</Button>
          </div>
        </div>
      )}
      {error && <p className="text-xs text-hot">{error}</p>}
    </div>
  );
}

// ─── Issue proof ────────────────────────────────────────────────────────────

export function IssueProofPanel({
  orderId,
  itemId,
  baseDoc,
  nextVersion,
  bleedMm,
  safeMm,
  lastRequest,
  csvMapping,
  originalKeys,
}: {
  orderId: string;
  itemId: string;
  baseDoc: DesignDocument | null;
  nextVersion: number;
  bleedMm: number;
  safeMm: number;
  lastRequest: string | null;
  /** Placeholder → CSV column mapping (CSV items only). */
  csvMapping: Record<string, string> | null;
  /** Element id → placeholder key in the customer's original design (to restore CSV fields). */
  originalKeys: Record<string, string>;
}) {
  const router = useRouter();
  const fontsReady = useDesignFonts();
  const [tab, setTab] = useState<"edit" | "upload">(baseDoc ? "edit" : "upload");
  const [texts, setTexts] = useState<Record<string, string>>(() =>
    Object.fromEntries((baseDoc?.elements ?? []).filter((e): e is TextElement => e.type === "text").map((e) => [e.id, e.text])),
  );
  // Text elements that read from a CSV column in this version (others print as fixed text).
  const [linked, setLinked] = useState<Record<string, boolean>>(() =>
    Object.fromEntries((baseDoc?.elements ?? []).filter((e): e is TextElement => e.type === "text").map((e) => [e.id, !!(e.placeholderKey && csvMapping?.[e.placeholderKey])])),
  );
  const [file, setFile] = useState<{ key: string; name: string } | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"upload" | "send" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const edited = useMemo(() => {
    if (!baseDoc) return null;
    const doc = {
      ...baseDoc,
      elements: baseDoc.elements.map((e) => {
        if (e.type !== "text") return e;
        const key = e.placeholderKey ?? originalKeys[e.id];
        // A CSV field the studio overrode loses its key in this version → fixed text on every row.
        const keep = csvMapping ? (linked[e.id] ? key : undefined) : e.placeholderKey;
        return { ...e, text: texts[e.id] ?? e.text, placeholderKey: keep };
      }),
    };
    return fontsReady ? fitDocument(doc, measureClient) : { doc, overflow: [] };
  }, [baseDoc, texts, fontsReady, linked, csvMapping, originalKeys]);

  async function onFile(f: File) {
    setBusy("upload");
    setError(null);
    try {
      const up = await uploadFile(f, "proof", orderId);
      setFile({ key: up.key, name: f.name });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function submit() {
    setBusy("send");
    setError(null);
    try {
      await send(
        `/api/admin/order-items/${itemId}/proofs`,
        "POST",
        tab === "edit" ? { designSnapshot: edited!.doc, note: note || null } : { previewKey: file?.key, note: note || null },
      );
      setNote("");
      setFile(null);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const textEls = (baseDoc?.elements ?? []).filter((e): e is TextElement => e.type === "text");
  return (
    <div className="rounded-2xl border-2 border-dashed border-accent/40 bg-accent-soft/20 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display font-bold">Issue proof v{nextVersion}</h3>
        <div className="flex gap-1 rounded-full bg-surface p-1">
          {baseDoc && <button type="button" onClick={() => setTab("edit")} className={cn("flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold", tab === "edit" ? "bg-ink text-white" : "text-muted")}><PenLine className="h-3 w-3" /> Edit artwork</button>}
          <button type="button" onClick={() => setTab("upload")} className={cn("flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold", tab === "upload" ? "bg-ink text-white" : "text-muted")}><Upload className="h-3 w-3" /> Upload file</button>
        </div>
      </div>
      {lastRequest && <p className="mt-3 rounded-xl bg-warm-soft p-3 text-sm text-warm"><strong>Customer asked:</strong> “{lastRequest}”</p>}

      {tab === "edit" && edited && (
        <div className="mt-4 grid gap-4 md:grid-cols-[1fr_260px]">
          <div className="mat flex items-center justify-center rounded-xl p-4">
            <DesignArt doc={edited.doc} bleedMm={bleedMm} guides safeMm={safeMm} idPrefix={`ip-${itemId}`} className="max-h-64 w-full shadow-lg" />
          </div>
          <div className="space-y-2">
            {textEls.length === 0 && <p className="text-xs text-muted">No text in this artwork — re-issue as is, or upload a file.</p>}
            {textEls.map((t) => {
              const key = t.placeholderKey ?? originalKeys[t.id];
              const col = key ? csvMapping?.[key] : undefined;
              const isLinked = !!col && linked[t.id];
              return (
                <div key={t.id}>
                  <span className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-muted">
                    {key ?? "Text"}
                    {col && (
                      <label className="flex items-center gap-1 normal-case tracking-normal">
                        <input type="checkbox" checked={isLinked} onChange={(e) => setLinked({ ...linked, [t.id]: e.target.checked })} className="h-3 w-3 accent-[var(--info)]" />
                        from CSV
                      </label>
                    )}
                  </span>
                  <Textarea
                    rows={1}
                    value={texts[t.id] ?? ""}
                    onChange={(e) => {
                      setTexts({ ...texts, [t.id]: e.target.value });
                      // Editing a CSV field turns it into fixed text for every row.
                      if (isLinked) setLinked({ ...linked, [t.id]: false });
                    }}
                    className={cn("mt-0.5 min-h-9 py-1.5 text-sm", edited.overflow.includes(t.id) && "border-warm", isLinked && "text-muted")}
                  />
                  {isLinked ? (
                    <p className="text-[10px] text-info">Each row uses CSV column “{col}” — type to replace it with fixed text.</p>
                  ) : col ? (
                    <p className="text-[10px] text-warm">Fixed text on every row (CSV column ignored).</p>
                  ) : null}
                </div>
              );
            })}
            {edited.overflow.length > 0 && <p className="flex gap-1 text-xs text-warm"><AlertTriangle className="h-3.5 w-3.5" /> Text too long for its box.</p>}
          </div>
        </div>
      )}
      {tab === "upload" && (
        <div className="mt-4">
          <label className="flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-border bg-surface p-5 text-center text-sm hover:border-ink">
            {busy === "upload" ? <Loader2 className="h-6 w-6 animate-spin text-accent" /> : <FileText className="h-6 w-6 text-accent" />}
            <span className="font-semibold">{file ? file.name : "Choose proof file"}</span>
            <span className="text-xs text-muted">PNG, JPG or PDF · up to 10 MB · prepared from the customer&apos;s artwork</span>
            <input type="file" accept="image/png,image/jpeg,application/pdf" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onFile(f); }} />
          </label>
        </div>
      )}
      <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note to the customer (what changed in this version)" className="mt-4" aria-label="Note to customer" />
      <div className="mt-3 flex items-center justify-between gap-3">
        {error ? <p className="text-xs text-hot">{error}</p> : <span className="text-xs text-muted">The customer is notified and the job moves to Proof.</span>}
        <Button size="sm" onClick={submit} disabled={!!busy || (tab === "upload" && !file) || (tab === "edit" && (!edited || edited.overflow.length > 0))}>
          {busy === "send" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />} Send v{nextVersion}
        </Button>
      </div>
    </div>
  );
}

// ─── Print files ────────────────────────────────────────────────────────────

export interface FileRow { id: string; fileName: string; kind: string; sizeBytes: number; url: string; item: string }

const size = (b: number) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);

export function PrintFilesPanel({ orderId, unlocked, files }: { orderId: string; unlocked: boolean; files: FileRow[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ warnings: string[]; ms: number } | null>(null);

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const data = await send(`/api/admin/orders/${orderId}/print-files`, "POST");
      setResult({ warnings: data.results.flatMap((r: { warnings: string[] }) => r.warnings), ms: data.ms });
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      {!unlocked ? (
        <p className="flex items-center gap-2 rounded-xl bg-surface-2 p-3 text-sm text-muted"><Lock className="h-4 w-4" /> Locked until every proof is approved.</p>
      ) : (
        <Button className="w-full" variant={files.length ? "outline" : "primary"} onClick={generate} disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />} {busy ? "Rendering…" : files.length ? "Regenerate files" : "Generate print files"}
        </Button>
      )}
      {error && <p className="text-xs text-hot">{error}</p>}
      {result && (
        <div className="text-xs">
          <p className="text-fresh">Done in {(result.ms / 1000).toFixed(1)} s.</p>
          {result.warnings.map((w) => <p key={w} className="mt-1 flex gap-1 text-warm"><AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {w}</p>)}
        </div>
      )}
      {files.length > 0 && (
        <>
          <ul className="divide-y divide-border rounded-xl border border-border">
            {files.map((f) => (
              <li key={f.id}>
                <a href={f.url} className="flex items-center gap-2 px-3 py-2 text-xs hover:bg-surface-2" download>
                  <span className={cn("rounded px-1.5 py-0.5 font-mono text-[10px] font-bold", f.kind === "PDF" ? "bg-hot-soft text-hot" : f.kind === "ZIP" ? "bg-info-soft text-info" : "bg-fresh-soft text-fresh")}>{f.kind}</span>
                  <span className="min-w-0 flex-1 truncate font-mono">{f.fileName}</span>
                  <span className="shrink-0 text-muted">{size(f.sizeBytes)}</span>
                </a>
              </li>
            ))}
          </ul>
          <a href={`/api/admin/orders/${orderId}/print-files/zip`} className="flex items-center justify-center gap-1.5 text-xs font-semibold text-accent hover:underline"><Package className="h-3.5 w-3.5" /> Download everything (.zip)</a>
        </>
      )}
    </div>
  );
}

// ─── Notes & archive ────────────────────────────────────────────────────────

export function NotesArchive({ orderId, archived, canArchive }: { orderId: string; archived: boolean; canArchive: boolean }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function patch(body: object, kind: string) {
    setBusy(kind);
    setError(null);
    try {
      await send(`/api/admin/orders/${orderId}`, "PATCH", body);
      setNote("");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }
  return (
    <div className="space-y-3">
      <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Internal note (studio only)" aria-label="Internal note" />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="dark" disabled={!note.trim() || !!busy} onClick={() => patch({ note }, "note")}><MessageSquarePlus className="h-3.5 w-3.5" /> Add note</Button>
        {(archived || canArchive) && (
          <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => patch({ archived: !archived }, "archive")}>
            {archived ? <ArchiveRestore className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />} {archived ? "Restore" : "Archive job"}
          </Button>
        )}
      </div>
      {error && <p className="text-xs text-hot">{error}</p>}
    </div>
  );
}
