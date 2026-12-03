"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, Undo2, Redo2, Eye, Grid3x3, Save, ShoppingBag, Loader2, CheckCircle2, AlertTriangle, PenTool, SlidersHorizontal, FileSpreadsheet, FileText,
} from "lucide-react";
import type { DesignDocument, ProductConfig } from "@/lib/catalog/types";
import type { ClientProduct, ClientTemplate } from "@/lib/catalog/queries";
import type { Tier } from "@/lib/pricing";
import { quote } from "@/lib/pricing";
import { instantiateTemplate } from "@/lib/catalog/template";
import { constrainToArea } from "@/lib/design/geometry";
import { newImage } from "@/lib/design/elements";
import { formatMoney } from "@/lib/money";
import { useDesignFonts } from "@/lib/fonts/measure-client";
import { useDesigner, normalise } from "@/components/designer/use-designer";
import { DesignCanvas } from "@/components/designer/design-canvas";
import { ToolsPanel, PropertiesPanel, overflowSet } from "@/components/designer/panels";
import { CsvPanel, UploadPanel, mergedDoc, type ArtworkUpload, type CsvState } from "@/components/designer/data-panels";
import { DesignArt } from "@/components/catalog/design-art";
import { notifyCartChanged } from "@/components/site/use-cart-count";
import { LogoMark } from "@/components/site/logo";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface DesignerProps {
  product: ClientProduct;
  config: ProductConfig;
  templateId: string | null;
  initialDoc: DesignDocument;
  initialMode: "design" | "upload";
  existing: { id: string; name: string; upload: ArtworkUpload | null } | null;
  globalTiers: Tier[];
  taxRateBps: number;
}

type Toast = { kind: "ok" | "error"; text: string } | null;

export function Designer(props: DesignerProps) {
  const { product, globalTiers, taxRateBps } = props;
  const router = useRouter();
  const fontsReady = useDesignFonts();
  const designer = useDesigner(props.initialDoc, fontsReady);
  const { doc } = designer;

  const [mode, setMode] = useState<"design" | "upload">(props.initialMode);
  const [templateId, setTemplateId] = useState(props.templateId);
  const [designId, setDesignId] = useState(props.existing?.id ?? null);
  const [name, setName] = useState(props.existing?.name ?? `${product.name} design`);
  const [upload, setUpload] = useState<ArtworkUpload | null>(props.existing?.upload ?? null);
  const [csv, setCsv] = useState<CsvState | null>(null);
  const [guides, setGuides] = useState(true);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState<"save" | "cart" | null>(null);
  const [toast, setToast] = useState<Toast>(null);
  const [mobileTab, setMobileTab] = useState<"add" | "edit" | "data">("add");

  // Re-fit once fonts arrive so sizes use real metrics.
  const [fittedOnce, setFittedOnce] = useState(false);
  if (fontsReady && !fittedOnce) {
    setFittedOnce(true);
    designer.set(normalise(doc, true), false);
  }

  // Quantity: CSV jobs print one per row, rounded up to the product's step (extras = spare blanks).
  const q = product.params.quantity;
  const csvQty = csv ? Math.min(q.max, Math.max(q.min, q.min + Math.ceil((csv.rows.length - q.min) / q.step) * q.step)) : null;
  const config: ProductConfig = useMemo(
    () => ({ ...props.config, quantity: csvQty ?? props.config.quantity }),
    [props.config, csvQty],
  );
  const price = useMemo(() => {
    try {
      return quote({ params: product.params, pricing: product.pricing, tiers: product.tiers }, config, globalTiers, { taxRateBps });
    } catch {
      return null;
    }
  }, [product, config, globalTiers, taxRateBps]);

  const shown = useMemo(() => (csv && fontsReady ? mergedDoc(doc, csv) : doc), [doc, csv, fontsReady]);
  const overflow = useMemo(() => (fontsReady ? overflowSet(shown) : new Set<string>()), [shown, fontsReady]);
  const csvColumns = useMemo(() => {
    const t = product.templates.find((x) => x.id === templateId);
    return Object.fromEntries((t?.layout.placeholders ?? []).map((p) => [p.key, p.csvColumn]));
  }, [product.templates, templateId]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest("input, textarea, select, [contenteditable]")) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) designer.redo(); else designer.undo(); return; }
      if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); designer.redo(); return; }
      const sel = designer.selected;
      if (!sel || mode !== "design") return;
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        designer.set({ ...doc, elements: doc.elements.filter((x) => x.id !== sel.id) });
        designer.select(null);
      } else if (e.key === "Escape") {
        designer.select(null);
      } else if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        const d = e.shiftKey ? 5 : 0.5;
        const dx = e.key === "ArrowLeft" ? -d : e.key === "ArrowRight" ? d : 0;
        const dy = e.key === "ArrowUp" ? -d : e.key === "ArrowDown" ? d : 0;
        const area = doc.printAreas.find((a) => a.id === sel.areaId) ?? doc.printAreas[0];
        designer.updateElement(sel.id, constrainToArea({ ...sel, x: sel.x + dx, y: sel.y + dy }, area));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [designer, doc, mode]);

  function flash(t: Toast) {
    setToast(t);
    if (t) setTimeout(() => setToast((cur) => (cur === t ? null : cur)), 3500);
  }

  function applyTemplate(t: ClientTemplate) {
    if (t.id === templateId) return;
    if (doc.elements.some((e) => e.type !== "text" || !e.placeholderKey) && !confirm("Switch template? Your added elements will be replaced.")) return;
    setTemplateId(t.id);
    designer.reset(instantiateTemplate(t.layout, doc.widthMm, doc.heightMm));
  }

  function onArtwork(u: ArtworkUpload | null) {
    setUpload(u);
    const area = doc.printAreas[0];
    const base = { ...doc, elements: [] as DesignDocument["elements"], background: "#FFFFFF" };
    // PNG / SVG previews sit inside the print area; PDF / AI are prepared by the studio.
    if (u && area && (u.contentType === "image/png" || u.contentType === "image/svg+xml")) {
      const img = newImage(area, u.fileUrl, u.w ?? 1, u.h ?? 1);
      const scale = Math.min(area.w / img.w, area.h / img.h);
      const w = img.w * scale;
      const h = img.h * scale;
      designer.reset({ ...base, elements: [{ ...img, w, h, x: area.x + (area.w - w) / 2, y: area.y + (area.h - h) / 2 }] });
    } else {
      designer.reset(base);
    }
  }

  async function save(isSaved: boolean): Promise<string | null> {
    if (mode === "upload" && !upload) {
      flash({ kind: "error", text: "Upload your artwork first." });
      return null;
    }
    const body = {
      productId: product.id,
      templateId,
      name: name.trim() || `${product.name} design`,
      config,
      source: mode === "upload" ? "UPLOAD" : "DESIGNER",
      data: doc,
      uploadKey: mode === "upload" ? upload?.key : null,
      uploadName: mode === "upload" ? upload?.name : null,
      isSaved,
    };
    const res = await fetch(designId ? `/api/designs/${designId}` : "/api/designs", {
      method: designId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const details = Array.isArray(data?.error?.details) ? ` ${data.error.details[0]}` : "";
      flash({ kind: "error", text: (data?.error?.message ?? "Could not save the design.") + details });
      return null;
    }
    setDesignId(data.design.id);
    return data.design.id as string;
  }

  async function onSave() {
    setBusy("save");
    const id = await save(true);
    setBusy(null);
    if (id) {
      flash({ kind: "ok", text: "Design saved to your account." });
      router.replace(`/design/${product.slug}?d=${id}`, { scroll: false });
    }
  }

  async function onAddToCart() {
    setBusy("cart");
    const id = await save(true);
    if (!id) return setBusy(null);
    const res = await fetch("/api/cart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: product.id,
        designId: id,
        config,
        csv: csv ? { key: csv.key, rows: csv.rows.length, mapping: csv.mapping } : null,
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      flash({ kind: "error", text: data?.error?.message ?? "Could not add to cart." });
      return setBusy(null);
    }
    notifyCartChanged();
    router.push("/cart?added=1");
  }

  const isPdfLike = mode === "upload" && upload && !(upload.contentType === "image/png" || upload.contentType === "image/svg+xml");
  const canvasOverlay = isPdfLike ? (
    <div className="absolute inset-[12%] flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-accent/50 bg-white/90 p-4 text-center">
      <FileText className="h-10 w-10 text-accent" />
      <p className="mt-2 max-w-full truncate text-sm font-bold">{upload.name}</p>
      <p className="text-xs text-muted">Our studio prepares your proof from this file.</p>
    </div>
  ) : mode === "upload" && !upload ? (
    <div className="absolute inset-[12%] flex items-center justify-center rounded-xl border-2 border-dashed border-ink/20 bg-white/70 text-center text-sm font-semibold text-muted">
      Your artwork appears here
    </div>
  ) : null;

  const leftPanel =
    mode === "upload" ? (
      <UploadPanel upload={upload} onUpload={onArtwork} onSwitchToDesign={() => { setMode("design"); setUpload(null); const t = product.templates.find((x) => x.id === templateId) ?? product.templates[0]; if (t) designer.reset(instantiateTemplate(t.layout, doc.widthMm, doc.heightMm)); }} />
    ) : (
      <ToolsPanel designer={designer} templates={product.templates} templateId={templateId} onTemplate={applyTemplate} />
    );
  const dataPanel = product.supportsCsv && mode === "design" ? <CsvPanel doc={doc} csv={csv} onChange={setCsv} csvColumns={csvColumns} /> : null;

  return (
    <div className="flex h-dvh flex-col bg-bg">
      {/* Top bar */}
      <header className="flex h-16 shrink-0 items-center gap-3 border-b border-border bg-surface px-3 sm:px-4">
        <Link href={`/products/${product.slug}`} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-surface-2" aria-label="Back to product">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <Link href="/" aria-label="Cutmark home" className="hidden sm:block"><LogoMark /></Link>
        <div className="min-w-0 flex-1">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label="Design name"
            maxLength={120}
            className="w-full max-w-[16rem] truncate rounded-md bg-transparent px-1 font-display text-sm font-bold outline-none hover:bg-surface-2 focus:bg-surface-2 sm:text-base"
          />
          <p className="truncate px-1 text-[11px] text-muted tnum">
            {product.name} · {config.widthMm}×{config.heightMm} mm · {config.quantity.toLocaleString("en-IN")} pcs
            {csv && <span className="text-info"> · {csv.rows.length} CSV rows{csvQty! > csv.rows.length ? ` + ${csvQty! - csv.rows.length} spare` : ""}</span>}
          </p>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <IconButton label="Undo (Ctrl+Z)" onClick={designer.undo} disabled={!designer.canUndo}><Undo2 className="h-4 w-4" /></IconButton>
          <IconButton label="Redo (Ctrl+Y)" onClick={designer.redo} disabled={!designer.canRedo}><Redo2 className="h-4 w-4" /></IconButton>
          <IconButton label="Toggle guides" onClick={() => setGuides((g) => !g)} active={guides}><Grid3x3 className="h-4 w-4" /></IconButton>
          <Button variant="outline" size="sm" onClick={() => setPreview(true)} className="ml-1 hidden md:inline-flex"><Eye className="h-3.5 w-3.5" /> Proof preview</Button>
          <Button variant="secondary" size="sm" onClick={onSave} disabled={!!busy} className="hidden sm:inline-flex">
            {busy === "save" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save
          </Button>
          <Button size="sm" onClick={onAddToCart} disabled={!!busy || !price} className="ml-1">
            {busy === "cart" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShoppingBag className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">Add to cart</span>
            {price && <span className="font-mono tnum">· {formatMoney(price.lineTotal)}</span>}
          </Button>
        </div>
      </header>

      {/* Workspace */}
      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_auto] lg:grid-cols-[290px_minmax(0,1fr)_300px] lg:grid-rows-1">
        <aside className="hidden min-h-0 overflow-y-auto border-r border-border bg-bg lg:block">
          {leftPanel}
          {dataPanel}
        </aside>

        <div className="relative min-h-0">
          <div className="absolute left-3 top-3 z-10 flex gap-1 rounded-full border border-border bg-surface p-1 shadow-sm">
            {(["design", "upload"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  if (m === mode) return;
                  if (m === "upload") { setMode("upload"); setCsv(null); onArtwork(null); }
                  else { setMode("design"); setUpload(null); const t = product.templates.find((x) => x.id === templateId) ?? product.templates[0]; if (t) designer.reset(instantiateTemplate(t.layout, doc.widthMm, doc.heightMm)); }
                }}
                className={cn("flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold", mode === m ? "bg-ink text-white" : "text-muted hover:text-ink")}
              >
                {m === "design" ? <PenTool className="h-3.5 w-3.5" /> : <FileText className="h-3.5 w-3.5" />}
                {m === "design" ? "Design online" : "Upload artwork"}
              </button>
            ))}
          </div>
          {overflow.size > 0 && (
            <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full bg-warm px-4 py-2 text-xs font-semibold text-white shadow-lg">
              <AlertTriangle className="h-4 w-4" /> Some text is too long to fit — shorten it or enlarge its box
            </div>
          )}
          <DesignCanvas
            designer={designer}
            bleedMm={product.printSpec.bleedMm}
            safeMm={product.printSpec.safeMm}
            guides={guides}
            renderDoc={shown}
            readOnly={mode === "upload"}
            overlay={canvasOverlay}
          />
        </div>

        <aside className="hidden min-h-0 overflow-y-auto border-l border-border bg-bg lg:block">
          {mode === "design" ? <PropertiesPanel designer={designer} overflowIds={overflow} /> : <UploadSummary product={product} />}
        </aside>

        {/* Mobile panels */}
        <div className="max-h-[45dvh] overflow-y-auto border-t border-border bg-bg lg:hidden">
          <div className="sticky top-0 z-10 flex border-b border-border bg-surface">
            {[
              { id: "add" as const, label: mode === "upload" ? "Upload" : "Add", icon: PenTool },
              { id: "edit" as const, label: "Edit", icon: SlidersHorizontal },
              ...(dataPanel ? [{ id: "data" as const, label: "CSV", icon: FileSpreadsheet }] : []),
            ].map((t) => (
              <button key={t.id} type="button" onClick={() => setMobileTab(t.id)} className={cn("flex flex-1 items-center justify-center gap-1.5 py-3 text-xs font-semibold", mobileTab === t.id ? "border-b-2 border-accent text-ink" : "text-muted")}>
                <t.icon className="h-4 w-4" /> {t.label}
              </button>
            ))}
            <button type="button" onClick={() => setPreview(true)} className="flex flex-1 items-center justify-center gap-1.5 py-3 text-xs font-semibold text-muted"><Eye className="h-4 w-4" /> Proof</button>
          </div>
          {mobileTab === "add" && leftPanel}
          {mobileTab === "edit" && (mode === "design" ? <PropertiesPanel designer={designer} overflowIds={overflow} /> : <UploadSummary product={product} />)}
          {mobileTab === "data" && dataPanel}
        </div>
      </div>

      {toast && (
        <div role="status" className={cn("animate-rise fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-white shadow-xl", toast.kind === "ok" ? "bg-ink" : "bg-hot")}>
          {toast.kind === "ok" ? <CheckCircle2 className="h-4 w-4 text-accent" /> : <AlertTriangle className="h-4 w-4" />} {toast.text}
        </div>
      )}

      <Modal open={preview} onClose={() => setPreview(false)} title="Proof preview — exactly what we print" size="xl">
        <div className="grid gap-6 md:grid-cols-[1fr_240px]">
          <div className="mat flex items-center justify-center rounded-2xl p-6">
            <DesignArt doc={shown} bleedMm={product.printSpec.bleedMm} guides safeMm={product.printSpec.safeMm} watermark="PROOF" idPrefix="proofpv" className="max-h-[60vh] w-full shadow-xl" />
          </div>
          <dl className="space-y-3 text-sm">
            {[
              ["Product", product.name],
              ["Trim size", `${doc.widthMm} × ${doc.heightMm} mm`],
              ["Bleed", `${product.printSpec.bleedMm} mm (orange line = trim)`],
              ["Resolution", `${product.printSpec.dpi} dpi`],
              ["Quantity", `${config.quantity.toLocaleString("en-IN")} pcs`],
              ...(csv ? [["Variable data", `Row ${csv.index + 1} of ${csv.rows.length}`]] : []),
              ["Price", price ? `${formatMoney(price.lineTotal)} incl. GST` : "—"],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-muted">{k}</dt>
                <dd className="font-semibold">{v}</dd>
              </div>
            ))}
            <p className="rounded-xl bg-info-soft p-3 text-xs text-info">After checkout our studio issues a versioned proof (v1). Nothing prints until you approve it.</p>
          </dl>
        </div>
      </Modal>
    </div>
  );
}

function IconButton({ label, onClick, disabled, active, children }: { label: string; onClick: () => void; disabled?: boolean; active?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={active} onClick={onClick} disabled={disabled} className={cn("flex h-9 w-9 items-center justify-center rounded-full transition-colors disabled:opacity-30", active ? "bg-accent-soft text-accent" : "hover:bg-surface-2")}>
      {children}
    </button>
  );
}

function UploadSummary({ product }: { product: ClientProduct }) {
  return (
    <div className="space-y-3 p-4 text-sm">
      <h3 className="text-xs font-bold uppercase tracking-wider text-muted">Artwork checklist</h3>
      <ul className="space-y-2">
        {[
          `Add ${product.printSpec.bleedMm} mm bleed on every edge`,
          `Keep text ${product.printSpec.safeMm} mm inside the trim`,
          `${product.printSpec.dpi} dpi for raster images`,
          "Convert text to outlines (PDF / AI)",
          "CMYK colour for the best match",
        ].map((t) => (
          <li key={t} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-fresh" /> {t}</li>
        ))}
      </ul>
    </div>
  );
}
