"use client";

import { useRef, useState } from "react";
import Papa from "papaparse";
import {
  FileSpreadsheet, Upload, ChevronLeft, ChevronRight, X, Download, AlertTriangle, CheckCircle2, Loader2, FileText,
} from "lucide-react";
import type { DesignDocument, TextElement } from "@/lib/catalog/types";
import { MAX_CSV_ROWS } from "@/lib/storage/rules";
import { fillPlaceholders, fitDocument } from "@/lib/text/fit-document";
import { measureClient } from "@/lib/fonts/measure-client";
import { uploadFile, type UploadResult } from "@/components/designer/upload";
import { PanelSection } from "@/components/designer/panels";
import { cn } from "@/lib/utils";

export interface CsvState {
  name: string;
  key: string;
  columns: string[];
  rows: Record<string, string>[];
  mapping: Record<string, string>;
  index: number;
}

export function placeholdersOf(doc: DesignDocument): TextElement[] {
  return doc.elements.filter((e): e is TextElement => e.type === "text" && !!e.placeholderKey);
}

export function rowValues(csv: CsvState, row: number): Record<string, string> {
  const r = csv.rows[row] ?? {};
  return Object.fromEntries(Object.entries(csv.mapping).filter(([, col]) => col).map(([key, col]) => [key, r[col] ?? ""]));
}

/** The design with one CSV row merged in and re-fitted (what that row will print as). */
export function mergedDoc(doc: DesignDocument, csv: CsvState | null, row?: number): DesignDocument {
  if (!csv) return doc;
  return fitDocument(fillPlaceholders(doc, rowValues(csv, row ?? csv.index)), measureClient).doc;
}

export function CsvPanel({
  doc,
  csv,
  onChange,
  csvColumns,
}: {
  doc: DesignDocument;
  csv: CsvState | null;
  onChange: (csv: CsvState | null) => void;
  csvColumns: Record<string, string | undefined>;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<number[] | null>(null);
  const fields = placeholdersOf(doc);

  async function onFile(file: File) {
    setError(null);
    setProblems(null);
    setBusy(true);
    try {
      const parsed = await new Promise<Papa.ParseResult<Record<string, string>>>((resolve, reject) =>
        Papa.parse<Record<string, string>>(file, { header: true, skipEmptyLines: "greedy", transformHeader: (h) => h.trim(), complete: resolve, error: reject }),
      );
      const columns = (parsed.meta.fields ?? []).filter(Boolean);
      const rows = parsed.data.map((r) => Object.fromEntries(columns.map((c) => [c, String(r[c] ?? "").trim()])));
      if (!columns.length || !rows.length) throw new Error("The CSV needs a header row and at least one data row.");
      if (rows.length > MAX_CSV_ROWS) throw new Error(`This demo merges up to ${MAX_CSV_ROWS} rows per line item — split larger lists into several items.`);
      const up: UploadResult = await uploadFile(file, "csv");
      const lower = new Map(columns.map((c) => [c.toLowerCase(), c]));
      const mapping = Object.fromEntries(
        fields.map((f) => {
          const want = [csvColumns[f.placeholderKey!], f.placeholderKey].filter(Boolean).map((s) => s!.toLowerCase());
          return [f.placeholderKey!, want.map((w) => lower.get(w)).find(Boolean) ?? ""];
        }),
      );
      onChange({ name: file.name, key: up.key, columns, rows, mapping, index: 0 });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function checkAll() {
    if (!csv) return;
    const bad: number[] = [];
    for (let i = 0; i < csv.rows.length; i++) {
      const merged = fitDocument(fillPlaceholders(doc, rowValues(csv, i)), measureClient);
      if (merged.overflow.length) bad.push(i);
    }
    setProblems(bad);
  }

  return (
    <PanelSection title="Variable data (CSV)" icon={FileSpreadsheet}>
      {!csv ? (
        <>
          <p className="text-xs text-muted">
            Upload a spreadsheet of entrants — we generate one fitted print file per row. Columns map to the template fields:{" "}
            <strong>{fields.map((f) => f.placeholderKey).join(", ") || "none"}</strong>.
          </p>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={busy || fields.length === 0}
            className="mt-3 flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-border-strong bg-surface px-4 py-6 text-sm font-semibold transition-colors hover:border-accent disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-6 w-6 animate-spin text-accent" /> : <Upload className="h-6 w-6 text-accent" />}
            {busy ? "Reading CSV…" : "Upload CSV"}
            <span className="text-[11px] font-normal text-muted">Header row required · up to {MAX_CSV_ROWS} rows</span>
          </button>
          <a href="/samples/race-entries.csv" download className="mt-2 flex items-center justify-center gap-1.5 text-xs font-semibold text-accent hover:underline">
            <Download className="h-3.5 w-3.5" /> Download a sample CSV (40 runners)
          </a>
        </>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl bg-fresh-soft p-2.5 text-xs text-fresh">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate"><strong>{csv.rows.length} rows</strong> · {csv.name}</span>
            <button type="button" aria-label="Remove CSV" onClick={() => { onChange(null); setProblems(null); }} className="rounded p-0.5 hover:bg-white/60"><X className="h-3.5 w-3.5" /></button>
          </div>
          <div className="space-y-2">
            {fields.map((f) => (
              <label key={f.id} className="flex items-center gap-2 text-xs">
                <span className="w-20 shrink-0 font-semibold">{f.placeholderKey}</span>
                <select
                  value={csv.mapping[f.placeholderKey!] ?? ""}
                  onChange={(e) => onChange({ ...csv, mapping: { ...csv.mapping, [f.placeholderKey!]: e.target.value } })}
                  className="h-8 min-w-0 flex-1 rounded-lg border border-border bg-surface px-2"
                >
                  <option value="">— keep template text —</option>
                  {csv.columns.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
            ))}
          </div>
          <div className="flex items-center justify-between rounded-xl border border-border bg-surface p-1.5">
            <button type="button" aria-label="Previous row" onClick={() => onChange({ ...csv, index: Math.max(0, csv.index - 1) })} className="rounded-lg p-1.5 hover:bg-surface-2"><ChevronLeft className="h-4 w-4" /></button>
            <span className="font-mono text-xs tnum">Previewing row {csv.index + 1} / {csv.rows.length}</span>
            <button type="button" aria-label="Next row" onClick={() => onChange({ ...csv, index: Math.min(csv.rows.length - 1, csv.index + 1) })} className="rounded-lg p-1.5 hover:bg-surface-2"><ChevronRight className="h-4 w-4" /></button>
          </div>
          <button type="button" onClick={checkAll} className="w-full rounded-xl bg-ink py-2 text-xs font-semibold text-white hover:bg-ink-2">
            Check every row fits
          </button>
          {problems && (
            problems.length === 0 ? (
              <p className="flex items-center gap-1.5 text-xs text-fresh"><CheckCircle2 className="h-3.5 w-3.5" /> All {csv.rows.length} rows fit their boxes.</p>
            ) : (
              <div className="rounded-xl bg-warm-soft p-2.5 text-xs text-warm">
                <p className="flex items-center gap-1.5 font-semibold"><AlertTriangle className="h-3.5 w-3.5" /> {problems.length} row(s) too long even at minimum size:</p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {problems.slice(0, 20).map((i) => (
                    <button key={i} type="button" onClick={() => onChange({ ...csv, index: i })} className="rounded bg-white/70 px-1.5 font-mono">#{i + 1}</button>
                  ))}
                </div>
              </div>
            )
          )}
        </div>
      )}
      <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onFile(f); }} />
      {error && <p className="mt-2 text-xs text-hot">{error}</p>}
    </PanelSection>
  );
}

export interface ArtworkUpload extends UploadResult {
  name: string;
  /** Natural pixel size for raster / SVG previews. */
  w?: number;
  h?: number;
}

export function UploadPanel({ upload, onUpload, onSwitchToDesign }: { upload: ArtworkUpload | null; onUpload: (u: ArtworkUpload | null) => void; onSwitchToDesign: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);

  async function onFile(file: File) {
    setError(null);
    setBusy(true);
    try {
      const up = await uploadFile(file, "artwork");
      let w: number | undefined;
      let h: number | undefined;
      if (up.contentType.startsWith("image/")) {
        ({ w, h } = await new Promise<{ w: number; h: number }>((resolve) => {
          const img = new Image();
          const url = URL.createObjectURL(file);
          img.onload = () => { resolve({ w: img.naturalWidth || 1, h: img.naturalHeight || 1 }); URL.revokeObjectURL(url); };
          img.onerror = () => resolve({ w: 1, h: 1 });
          img.src = url;
        }));
      }
      onUpload({ ...up, name: file.name, w, h });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <PanelSection title="Upload finished artwork" icon={Upload}>
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files?.[0]; if (f) onFile(f); }}
        className={cn("rounded-2xl border-2 border-dashed p-5 text-center transition-colors", drag ? "border-accent bg-accent-soft" : "border-border-strong bg-surface")}
      >
        {busy ? <Loader2 className="mx-auto h-7 w-7 animate-spin text-accent" /> : <FileText className="mx-auto h-7 w-7 text-accent" />}
        <p className="mt-2 text-sm font-semibold">{busy ? "Uploading…" : "Drop your file here"}</p>
        <p className="text-[11px] text-muted">PDF · SVG · AI · PNG — up to 10 MB</p>
        <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className="mt-3 rounded-full bg-ink px-4 py-1.5 text-xs font-semibold text-white hover:bg-ink-2 disabled:opacity-50">
          Choose file
        </button>
      </div>
      <input ref={fileRef} type="file" accept=".pdf,.svg,.ai,.png,application/pdf,image/svg+xml,image/png,application/postscript" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onFile(f); }} />
      {error && <p className="mt-2 text-xs text-hot">{error}</p>}
      {upload && (
        <div className="mt-3 flex items-center gap-2 rounded-xl bg-fresh-soft p-2.5 text-xs text-fresh">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate"><strong>{upload.name}</strong></span>
          <button type="button" aria-label="Remove file" onClick={() => onUpload(null)} className="rounded p-0.5 hover:bg-white/60"><X className="h-3.5 w-3.5" /></button>
        </div>
      )}
      <ul className="mt-4 list-disc space-y-1 pl-4 text-[11px] text-muted">
        <li>PNG and SVG are placed inside the print area so you can check the fit right away.</li>
        <li>PDF and AI files are checked by our studio, which prepares your proof.</li>
        <li>Include {`bleed`} and outline your fonts for best results.</li>
      </ul>
      <button type="button" onClick={onSwitchToDesign} className="mt-4 text-xs font-semibold text-accent hover:underline">
        Design online instead →
      </button>
    </PanelSection>
  );
}
