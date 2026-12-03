"use client";

import { useRef, useState } from "react";
import {
  Type, Square, Circle, ImagePlus, Trash2, Copy, ArrowUp, ArrowDown, AlignLeft, AlignCenter, AlignRight,
  AlertTriangle, LayoutTemplate, Layers, Lock,
} from "lucide-react";
import type { DesignDocument, DesignElement, TextElement } from "@/lib/catalog/types";
import type { ClientTemplate } from "@/lib/catalog/queries";
import { DESIGN_FONTS, getFont } from "@/lib/fonts/registry";
import { instantiateTemplate } from "@/lib/catalog/template";
import { newImage, newShape, newText, elementId } from "@/lib/design/elements";
import { fitText } from "@/lib/text/fit";
import { measureClient } from "@/lib/fonts/measure-client";
import { DesignArt } from "@/components/catalog/design-art";
import type { Designer } from "@/components/designer/use-designer";
import { uploadFile } from "@/components/designer/upload";
import { cn } from "@/lib/utils";

export const SWATCHES = ["#0E0F12", "#FFFFFF", "#FF4A1C", "#FFD600", "#2BB673", "#2F6BFF", "#6D28D9", "#C9A227", "#B91C1C", "#5B3A29", "#8A8F98", "#F5F4F0"];

export function PanelSection({ title, icon: Icon, children, action }: { title: string; icon?: React.ElementType; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="border-b border-border p-4 last:border-b-0">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted">
          {Icon && <Icon className="h-3.5 w-3.5" />} {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function ToolButton({ icon: Icon, label, onClick, disabled }: { icon: React.ElementType; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex flex-col items-center gap-1.5 rounded-2xl border border-border bg-surface px-2 py-3 text-xs font-semibold transition-all hover:-translate-y-0.5 hover:border-ink disabled:opacity-50"
    >
      <Icon className="h-5 w-5 text-accent" />
      {label}
    </button>
  );
}

// ─── Left: add elements, templates, layers ──────────────────────────────────

export function ToolsPanel({
  designer,
  templates,
  templateId,
  onTemplate,
}: {
  designer: Designer;
  templates: ClientTemplate[];
  templateId: string | null;
  onTemplate: (t: ClientTemplate) => void;
}) {
  const { doc } = designer;
  const area = doc.printAreas[0];
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const add = (el: DesignElement) => {
    designer.set({ ...doc, elements: [...doc.elements, el] });
    designer.select(el.id);
  };

  async function onLogo(file: File) {
    setError(null);
    setUploading(true);
    try {
      const up = await uploadFile(file, "logo");
      const dims = await imageSize(file);
      add(newImage(area, up.fileUrl, dims.w, dims.h));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <PanelSection title="Add">
        <div className="grid grid-cols-2 gap-2">
          <ToolButton icon={Type} label="Text" onClick={() => add(newText(area))} />
          <ToolButton icon={ImagePlus} label={uploading ? "Uploading…" : "Logo / image"} disabled={uploading} onClick={() => fileRef.current?.click()} />
          <ToolButton icon={Square} label="Rectangle" onClick={() => add(newShape(area, "rect"))} />
          <ToolButton icon={Circle} label="Circle" onClick={() => add(newShape(area, "ellipse"))} />
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) onLogo(f);
          }}
        />
        {error && <p className="mt-2 text-xs text-hot">{error}</p>}
        <p className="mt-3 flex gap-1.5 text-[11px] text-muted">
          <Lock className="h-3 w-3 shrink-0" /> Everything stays inside the green print area — the grey zone can&apos;t be printed.
        </p>
      </PanelSection>

      {templates.length > 0 && (
        <PanelSection title="Templates" icon={LayoutTemplate}>
          <div className="grid grid-cols-2 gap-2">
            {templates.map((t) => {
              const preview = instantiateTemplate(t.layout, doc.widthMm, doc.heightMm);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onTemplate(t)}
                  className={cn(
                    "overflow-hidden rounded-xl border-2 bg-surface-2 p-2 text-left transition-colors",
                    t.id === templateId ? "border-accent" : "border-transparent hover:border-border-strong",
                  )}
                >
                  <DesignArt doc={preview} idPrefix={`tpl-${t.id}`} className="mx-auto max-h-16 w-full" />
                  <span className="mt-1.5 block truncate text-[11px] font-semibold">{t.name}</span>
                </button>
              );
            })}
          </div>
        </PanelSection>
      )}

      <PanelSection title={`Layers · ${doc.elements.length}`} icon={Layers}>
        {doc.elements.length === 0 ? (
          <p className="text-xs text-muted">No elements yet — add text or a logo.</p>
        ) : (
          <ul className="space-y-1">
            {[...doc.elements].reverse().map((el) => (
              <li key={el.id}>
                <button
                  type="button"
                  onClick={() => designer.select(el.id)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs",
                    el.id === designer.selectedId ? "bg-ink text-white" : "hover:bg-surface-2",
                  )}
                >
                  {el.type === "text" ? <Type className="h-3.5 w-3.5" /> : el.type === "image" ? <ImagePlus className="h-3.5 w-3.5" /> : el.shape === "ellipse" ? <Circle className="h-3.5 w-3.5" /> : <Square className="h-3.5 w-3.5" />}
                  <span className="truncate">{el.type === "text" ? el.text || "(empty)" : el.type === "image" ? "Image" : "Shape"}</span>
                  {el.type === "text" && el.placeholderKey && <span className="ml-auto rounded bg-info-soft px-1 text-[9px] font-bold text-info">FIELD</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </PanelSection>
    </div>
  );
}

function imageSize(file: File): Promise<{ w: number; h: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ w: img.naturalWidth || 1, h: img.naturalHeight || 1 });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => resolve({ w: 1, h: 1 });
    img.src = url;
  });
}

// ─── Right: properties ──────────────────────────────────────────────────────

function NumField({ label, value, onChange, step = 0.5, suffix = "mm" }: { label: string; value: number; onChange: (n: number) => void; step?: number; suffix?: string }) {
  return (
    <label className="block">
      <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">{label}</span>
      <span className="mt-1 flex h-9 items-center rounded-lg border border-border bg-surface pr-2 focus-within:border-ink">
        <input
          key={value}
          type="number"
          step={step}
          defaultValue={Math.round(value * 10) / 10}
          onBlur={(e) => {
            const n = Number(e.target.value);
            if (Number.isFinite(n) && n !== value) onChange(n);
          }}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          className="h-full w-full bg-transparent px-2 font-mono text-xs tnum outline-none"
        />
        <span className="text-[10px] text-muted">{suffix}</span>
      </span>
    </label>
  );
}

export function ColorField({ value, onChange, label = "Colour" }: { value: string; onChange: (c: string) => void; label?: string }) {
  return (
    <div>
      <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">{label}</span>
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
        {SWATCHES.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`Colour ${c}`}
            onClick={() => onChange(c)}
            className={cn("h-6 w-6 rounded-full ring-1 ring-black/10 transition-transform hover:scale-110", value.toUpperCase() === c && "ring-2 ring-accent ring-offset-2")}
            style={{ background: c }}
          />
        ))}
        <label className="relative h-6 w-6 cursor-pointer overflow-hidden rounded-full bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)] ring-1 ring-black/10" title="Custom colour">
          <input type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} className="absolute inset-0 cursor-pointer opacity-0" />
        </label>
      </div>
    </div>
  );
}

export function PropertiesPanel({ designer, overflowIds }: { designer: Designer; overflowIds: Set<string> }) {
  const { doc, selected } = designer;
  if (!selected) return <DocumentProps designer={designer} />;

  const el = selected;
  const update = (patch: Partial<DesignElement>) => designer.updateElement(el.id, patch);
  const idx = doc.elements.findIndex((e) => e.id === el.id);
  const move = (dir: -1 | 1) => {
    const j = idx + dir;
    if (j < 0 || j >= doc.elements.length) return;
    const els = [...doc.elements];
    [els[idx], els[j]] = [els[j], els[idx]];
    designer.set({ ...doc, elements: els });
  };
  const duplicate = () => {
    const copy = { ...el, id: elementId(el.type), x: el.x + 3, y: el.y + 3, placeholderKey: undefined } as DesignElement;
    designer.set({ ...doc, elements: [...doc.elements, copy] });
    designer.select(copy.id);
  };
  const remove = () => {
    designer.set({ ...doc, elements: doc.elements.filter((e) => e.id !== el.id) });
    designer.select(null);
  };

  return (
    <div>
      {el.type === "text" && <TextProps el={el} update={update} overflow={overflowIds.has(el.id)} />}
      {el.type === "shape" && (
        <PanelSection title="Shape">
          <ColorField value={el.fill} onChange={(fill) => update({ fill })} label="Fill" />
        </PanelSection>
      )}
      {el.type === "image" && (
        <PanelSection title="Image">
          <p className="text-xs text-muted">Drag the corners to resize — images keep their proportions. Use 300 dpi artwork for crisp print.</p>
        </PanelSection>
      )}

      <PanelSection title="Position & size">
        <div className="grid grid-cols-2 gap-2">
          <NumField label="X" value={el.x} onChange={(x) => update({ x })} />
          <NumField label="Y" value={el.y} onChange={(y) => update({ y })} />
          <NumField label="Width" value={el.w} onChange={(w) => update({ w: Math.max(3, w) })} />
          <NumField label="Height" value={el.h} onChange={(h) => update({ h: Math.max(3, h) })} />
        </div>
        <label className="mt-3 block">
          <span className="flex justify-between text-[10px] font-semibold uppercase tracking-wider text-muted">
            Rotation <span className="font-mono">{Math.round(el.rotation)}°</span>
          </span>
          <input type="range" min={-180} max={180} value={el.rotation} onChange={(e) => update({ rotation: Number(e.target.value) })} className="mt-1 w-full accent-[var(--accent)]" />
        </label>
      </PanelSection>

      <PanelSection title="Arrange">
        <div className="grid grid-cols-4 gap-1.5">
          <IconBtn label="Bring forward" onClick={() => move(1)} icon={ArrowUp} />
          <IconBtn label="Send backward" onClick={() => move(-1)} icon={ArrowDown} />
          <IconBtn label="Duplicate" onClick={duplicate} icon={Copy} />
          <IconBtn label="Delete" onClick={remove} icon={Trash2} danger />
        </div>
      </PanelSection>
    </div>
  );
}

function IconBtn({ label, onClick, icon: Icon, danger }: { label: string; onClick: () => void; icon: React.ElementType; danger?: boolean }) {
  return (
    <button type="button" title={label} aria-label={label} onClick={onClick} className={cn("flex h-9 items-center justify-center rounded-lg border border-border bg-surface transition-colors", danger ? "hover:border-hot hover:bg-hot-soft hover:text-hot" : "hover:border-ink")}>
      <Icon className="h-4 w-4" />
    </button>
  );
}

function TextProps({ el, update, overflow }: { el: TextElement; update: (p: Partial<TextElement>) => void; overflow: boolean }) {
  const font = getFont(el.fontFamily);
  const fit = el.fit ?? { mode: "shrink" as const, minPt: 5, maxPt: el.fontSizePt, minTracking: -40, maxLines: 3 };
  return (
    <PanelSection
      title="Text"
      action={el.placeholderKey ? <span className="rounded-full bg-info-soft px-2 py-0.5 text-[10px] font-bold text-info">Field · {el.placeholderKey}</span> : undefined}
    >
      <textarea
        value={el.text}
        onChange={(e) => update({ text: e.target.value })}
        rows={Math.min(4, Math.max(2, el.text.split("\n").length))}
        maxLength={500}
        aria-label="Text content"
        className="w-full resize-none rounded-xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-ink"
      />
      {overflow && (
        <p className="mt-2 flex gap-1.5 rounded-lg bg-warm-soft p-2 text-xs text-warm">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> Too long to fit at the minimum size — shorten it or enlarge the box.
        </p>
      )}
      <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
        <select
          value={font.family}
          onChange={(e) => {
            const f = getFont(e.target.value);
            update({ fontFamily: f.family, fontWeight: f.weights.includes(el.fontWeight) ? el.fontWeight : f.weights.at(-1)! });
          }}
          aria-label="Font"
          className="h-9 rounded-lg border border-border bg-surface px-2 text-sm"
          style={{ fontFamily: font.family }}
        >
          {DESIGN_FONTS.map((f) => (
            <option key={f.family} value={f.family} style={{ fontFamily: f.family }}>{f.family}</option>
          ))}
        </select>
        <select value={el.fontWeight} onChange={(e) => update({ fontWeight: Number(e.target.value) })} aria-label="Weight" className="h-9 rounded-lg border border-border bg-surface px-2 text-sm">
          {font.weights.map((w) => <option key={w} value={w}>{w === 400 ? "Regular" : w === 500 ? "Medium" : "Bold"}</option>)}
        </select>
      </div>
      <div className="mt-3 flex gap-1.5">
        {(["left", "center", "right"] as const).map((a) => {
          const Icon = a === "left" ? AlignLeft : a === "center" ? AlignCenter : AlignRight;
          return (
            <button key={a} type="button" aria-label={`Align ${a}`} aria-pressed={el.align === a} onClick={() => update({ align: a })} className={cn("flex h-9 flex-1 items-center justify-center rounded-lg border", el.align === a ? "border-ink bg-ink text-white" : "border-border bg-surface hover:border-ink")}>
              <Icon className="h-4 w-4" />
            </button>
          );
        })}
      </div>
      <div className="mt-4 rounded-xl bg-surface-2 p-3">
        <label className="flex items-center justify-between text-xs font-semibold">
          Auto-fit to box
          <input
            type="checkbox"
            checked={fit.mode === "shrink"}
            onChange={(e) => update({ fit: { ...fit, mode: e.target.checked ? "shrink" : "fixed" } })}
            className="h-4 w-4 accent-[var(--accent)]"
          />
        </label>
        <label className="mt-3 block">
          <span className="flex justify-between text-[10px] font-semibold uppercase tracking-wider text-muted">
            {fit.mode === "shrink" ? "Max size" : "Size"}
            <span className="font-mono">{fit.mode === "shrink" ? `${fit.maxPt} pt → ${el.fontSizePt} pt` : `${el.fontSizePt} pt`}</span>
          </span>
          <input
            type="range"
            min={fit.minPt}
            max={400}
            value={fit.mode === "shrink" ? fit.maxPt : el.fontSizePt}
            onChange={(e) => {
              const n = Number(e.target.value);
              update(fit.mode === "shrink" ? { fit: { ...fit, maxPt: n } } : { fontSizePt: n, fit: { ...fit, maxPt: Math.max(fit.maxPt, n) } });
            }}
            className="mt-1 w-full accent-[var(--accent)]"
          />
        </label>
        <p className="mt-1 text-[10px] text-muted">
          Shrinks between {fit.minPt}–{fit.maxPt} pt, then tightens tracking to {fit.minTracking / 10}% so it always fits.
        </p>
      </div>
      <div className="mt-4">
        <ColorField value={el.color} onChange={(color) => update({ color })} />
      </div>
    </PanelSection>
  );
}

function DocumentProps({ designer }: { designer: Designer }) {
  const { doc } = designer;
  return (
    <div>
      <PanelSection title="Background">
        <ColorField value={doc.background} onChange={(background) => designer.set({ ...doc, background })} label="Fill" />
      </PanelSection>
      <PanelSection title="Guides">
        <ul className="space-y-2 text-xs">
          <li className="flex items-center gap-2"><span className="h-0.5 w-5 bg-accent" /> Trim line — where we cut</li>
          <li className="flex items-center gap-2"><span className="h-0.5 w-5 border-t-2 border-dashed border-info" /> Safe margin — keep text inside</li>
          <li className="flex items-center gap-2"><span className="h-0.5 w-5 border-t-2 border-dashed border-fresh" /> Print area — editing is locked here</li>
        </ul>
      </PanelSection>
      <PanelSection title="Tips">
        <ul className="list-disc space-y-1.5 pl-4 text-xs text-muted">
          <li>Click an element to edit; drag corners to resize, the top dot to rotate (Shift snaps 15°).</li>
          <li>Arrow keys nudge 0.5 mm (Shift = 5 mm). Delete removes. Ctrl+Z / Ctrl+Y undo / redo.</li>
          <li>Text auto-fits its box — long names shrink, then tighten, but never leave the print area.</li>
        </ul>
      </PanelSection>
    </div>
  );
}

/** Font size a text element would need — used to flag overflow in the designer. */
export function textOverflows(el: TextElement): boolean {
  if (!el.fit) return false;
  return fitText(
    { text: el.text, family: el.fontFamily, weight: el.fontWeight, boxWidthMm: el.w, boxHeightMm: el.h, minPt: el.fit.minPt, maxPt: el.fit.maxPt, minTracking: el.fit.minTracking, maxLines: el.fit.maxLines, mode: el.fit.mode, currentPt: el.fontSizePt },
    measureClient,
  ).overflow;
}

export function overflowSet(doc: DesignDocument): Set<string> {
  return new Set(doc.elements.filter((e): e is TextElement => e.type === "text").filter(textOverflows).map((e) => e.id));
}
