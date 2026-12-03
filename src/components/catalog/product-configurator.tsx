"use client";

import { useMemo } from "react";
import { Minus, Plus, RotateCcw, TrendingDown, Info, Check } from "lucide-react";
import type { Orientation, ProductConfig } from "@/lib/catalog/types";
import type { ClientProduct } from "@/lib/catalog/queries";
import { quote, validateConfig, type PriceQuote, type Tier } from "@/lib/pricing";
import { formatMoney, formatBps } from "@/lib/money";
import { cn } from "@/lib/utils";

export interface ConfiguratorProps {
  product: ClientProduct;
  globalTiers: Tier[];
  taxRateBps: number;
  config: ProductConfig;
  onChange: (config: ProductConfig) => void;
  compact?: boolean;
}

/** Live quote for a config, or validation issues. Pure — same engine as the server. */
export function useQuote(product: ClientProduct, config: ProductConfig, globalTiers: Tier[], taxRateBps: number) {
  return useMemo(() => {
    const issues = validateConfig(product.params, config);
    if (issues.length) return { quote: null as PriceQuote | null, issues };
    return {
      quote: quote(
        { params: product.params, pricing: product.pricing, tiers: product.tiers },
        config,
        globalTiers,
        { taxRateBps },
      ),
      issues,
    };
  }, [product, config, globalTiers, taxRateBps]);
}

const ORIENT_LABEL: Record<Orientation, string> = { portrait: "Portrait", landscape: "Landscape", square: "Square" };

function orientationFor(w: number, h: number, allowed: Orientation[]): Orientation {
  const natural: Orientation = w === h ? "square" : w > h ? "landscape" : "portrait";
  if (allowed.includes(natural)) return natural;
  // A square size on a product without "square" counts as either orientation.
  if (w === h) return allowed[0];
  return natural;
}

export function ProductConfigurator({ product, config, onChange, compact }: ConfiguratorProps) {
  const { params } = product;
  const { size, quantity: q } = params;
  const set = (patch: Partial<ProductConfig>) => onChange({ ...config, ...patch });

  const setSize = (w: number, h: number) => {
    if (size.square) h = w;
    set({ widthMm: w, heightMm: h, orientation: orientationFor(w, h, params.orientations) });
  };

  const setOrientation = (o: Orientation) => {
    let { widthMm: w, heightMm: h } = config;
    if ((o === "landscape" && w < h) || (o === "portrait" && w > h)) [w, h] = [h, w];
    set({ orientation: o, widthMm: w, heightMm: h });
  };

  const presetMatch = (w: number, h: number) =>
    (w === config.widthMm && h === config.heightMm) || (w === config.heightMm && h === config.widthMm);
  const isCustomSize = !size.presets.some((p) => presetMatch(p.widthMm, p.heightMm));

  const clampQty = (n: number) => {
    const stepped = q.min + Math.round((n - q.min) / q.step) * q.step;
    return Math.min(q.max, Math.max(q.min, stepped));
  };

  return (
    <div className={cn("space-y-6", compact && "space-y-5")}>
      {/* Size */}
      <Field label="Size" hint={size.mode === "custom" ? `${size.minWidthMm}–${size.maxWidthMm} × ${size.minHeightMm}–${size.maxHeightMm} mm` : undefined}>
        <div className="flex flex-wrap gap-2">
          {size.presets.map((p) => (
            <Chip key={p.label} active={presetMatch(p.widthMm, p.heightMm)} onClick={() => {
              // Keep the current orientation when picking a preset.
              let w = p.widthMm;
              let h = p.heightMm;
              if ((config.orientation === "portrait" && w > h) || (config.orientation === "landscape" && w < h)) [w, h] = [h, w];
              if (!params.orientations.includes(orientationFor(w, h, params.orientations))) [w, h] = [h, w];
              setSize(w, h);
            }}>
              {p.label}
            </Chip>
          ))}
          {size.mode === "custom" && isCustomSize && (
            <span className="inline-flex items-center rounded-full border border-dashed border-ink bg-ink px-3.5 py-2 text-sm font-medium text-white">
              Custom
            </span>
          )}
        </div>
        {size.mode === "custom" && (
          <div className="mt-3 flex items-center gap-2">
            <MmInput label="Width" value={config.widthMm} onCommit={(w) => setSize(w, config.heightMm)} />
            <span className="pt-5 text-muted">×</span>
            <MmInput label="Height" value={config.heightMm} disabled={size.square} onCommit={(h) => setSize(config.widthMm, h)} />
          </div>
        )}
      </Field>

      {/* Orientation */}
      {params.orientations.length > 1 && config.widthMm !== config.heightMm && (
        <Field label="Orientation">
          <div className="inline-flex rounded-full border border-border bg-surface p-1">
            {params.orientations.filter((o) => o !== "square").map((o) => (
              <button
                key={o}
                type="button"
                onClick={() => setOrientation(o)}
                className={cn(
                  "flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors",
                  config.orientation === o ? "bg-ink text-white" : "text-muted hover:text-ink",
                )}
              >
                <span className={cn("inline-block rounded-[3px] border-2 border-current", o === "portrait" ? "h-4 w-3" : "h-3 w-4")} />
                {ORIENT_LABEL[o]}
              </button>
            ))}
          </div>
        </Field>
      )}

      {/* Option groups */}
      {params.optionGroups.map((g) => (
        <Field key={g.id} label={g.label}>
          <div className="flex flex-wrap gap-2">
            {g.choices.map((c) => {
              const active = config.options[g.id] === c.id;
              const extra =
                c.multiplier && c.multiplier !== 1
                  ? `${c.multiplier > 1 ? "+" : "−"}${Math.round(Math.abs(c.multiplier - 1) * 100)}%`
                  : c.addPerUnit
                    ? `+${formatMoney(c.addPerUnit)}`
                    : null;
              return (
                <Chip
                  key={c.id}
                  active={active}
                  title={c.description}
                  onClick={() => set({ options: { ...config.options, [g.id]: c.id } })}
                >
                  {c.swatch && <span className="h-3.5 w-3.5 rounded-full ring-1 ring-black/10" style={{ background: c.swatch }} />}
                  {c.label}
                  {extra && !compact && <span className={cn("text-[11px] font-medium", active ? "text-white/70" : "text-muted")}>{extra}</span>}
                </Chip>
              );
            })}
          </div>
          {!compact && (() => {
            const desc = g.choices.find((c) => c.id === config.options[g.id])?.description;
            return desc ? <p className="mt-2 text-xs text-muted">{desc}</p> : null;
          })()}
        </Field>
      ))}

      {/* Quantity */}
      <Field label="Quantity" hint={`min ${q.min}${q.step > 1 ? ` · steps of ${q.step}` : ""}`}>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-11 items-center rounded-full border border-border-strong bg-surface">
            <button type="button" aria-label="Decrease quantity" onClick={() => set({ quantity: clampQty(config.quantity - q.step) })} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-surface-2 disabled:opacity-40" disabled={config.quantity <= q.min}>
              <Minus className="h-4 w-4" />
            </button>
            <QtyInput value={config.quantity} onCommit={(n) => set({ quantity: clampQty(n) })} />
            <button type="button" aria-label="Increase quantity" onClick={() => set({ quantity: clampQty(config.quantity + q.step) })} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-surface-2 disabled:opacity-40" disabled={config.quantity >= q.max}>
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {q.presets.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => set({ quantity: n })}
                className={cn(
                  "rounded-full px-3 py-1.5 text-xs font-semibold tnum transition-colors",
                  config.quantity === n ? "bg-accent-soft text-accent" : "bg-surface-2 text-muted hover:text-ink",
                )}
              >
                {n.toLocaleString("en-IN")}
              </button>
            ))}
          </div>
        </div>
      </Field>
    </div>
  );
}

/** Live price summary with volume-discount nudge and tier ladder. */
export function PricePanel({
  product,
  globalTiers,
  taxRateBps,
  config,
  onChange,
  children,
  dark,
}: Omit<ConfiguratorProps, "compact"> & { children?: React.ReactNode; dark?: boolean }) {
  const { quote: qt, issues } = useQuote(product, config, globalTiers, taxRateBps);
  const tiers = product.tiers.length ? product.tiers : globalTiers;

  return (
    <div className={cn("rounded-3xl p-5 sm:p-6", dark ? "bg-ink text-white" : "border border-border bg-surface")}>
      {qt ? (
        <>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className={cn("text-xs font-semibold uppercase tracking-wider", dark ? "text-white/50" : "text-muted")}>Total · GST incl.</p>
              <p key={qt.lineTotal} data-testid="line-total" className="animate-tick font-display text-4xl font-bold tnum">{formatMoney(qt.lineTotal)}</p>
              {qt.discount > 0 && (
                <p className={cn("mt-0.5 text-sm tnum line-through", dark ? "text-white/40" : "text-muted")}>{formatMoney(qt.listTotal)}</p>
              )}
            </div>
            <div className="text-right">
              <p className={cn("text-xs", dark ? "text-white/50" : "text-muted")}>per unit</p>
              <p className="font-mono text-lg font-semibold tnum">{formatMoney(qt.unitPrice)}</p>
              {qt.discountPct > 0 && (
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-fresh px-2 py-0.5 text-[11px] font-bold text-white">
                  <TrendingDown className="h-3 w-3" /> {qt.discountPct}% volume saving
                </span>
              )}
            </div>
          </div>

          <dl className={cn("mt-4 space-y-1.5 border-t pt-4 text-sm", dark ? "border-white/10" : "border-border")}>
            <Row k={`${config.quantity.toLocaleString("en-IN")} × ${formatMoney(qt.unitPrice)}`} v={formatMoney(qt.unitPrice * config.quantity)} dark={dark} />
            {qt.setupFee > 0 && <Row k="One-time setup" v={formatMoney(qt.setupFee)} dark={dark} />}
            {qt.discount > 0 && <Row k="You save" v={`− ${formatMoney(qt.discount)}`} accent dark={dark} />}
            <Row k={`Includes GST (${formatBps(qt.taxRateBps)})`} v={formatMoney(qt.tax)} dark={dark} muted />
          </dl>

          {qt.nextTier && (
            <button
              type="button"
              onClick={() => onChange({ ...config, quantity: qt.nextTier!.minQty })}
              className={cn(
                "mt-4 flex w-full items-center justify-between gap-3 rounded-2xl border border-dashed px-4 py-3 text-left text-sm transition-colors",
                dark ? "border-white/20 hover:border-accent" : "border-accent/40 bg-accent-soft/50 hover:border-accent",
              )}
            >
              <span>
                Order <strong>{qt.nextTier.minQty.toLocaleString("en-IN")}+</strong> and pay{" "}
                <strong className="text-accent">{formatMoney(qt.nextTier.unitPrice)}</strong> each ({qt.nextTier.discountPct}% off)
              </span>
              <span className="shrink-0 rounded-full bg-accent px-3 py-1 text-xs font-bold text-white">Switch</span>
            </button>
          )}

          <div className="mt-4 flex flex-wrap gap-1.5" aria-label="Volume discount tiers">
            {tiers.map((t) => {
              const active = qt.discountPct === t.discountPct && config.quantity >= t.minQty;
              return (
                <span
                  key={t.minQty}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold tnum",
                    active ? "bg-fresh text-white" : dark ? "bg-white/10 text-white/60" : "bg-surface-2 text-muted",
                  )}
                >
                  {active && <Check className="h-3 w-3" />}
                  {t.minQty.toLocaleString("en-IN")}+ · {t.discountPct}%
                </span>
              );
            })}
          </div>
        </>
      ) : (
        <div className="flex gap-3 text-sm">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-warm" />
          <div>
            <p className="font-semibold">Adjust your configuration</p>
            <ul className={cn("mt-1 list-disc pl-4", dark ? "text-white/60" : "text-muted")}>
              {issues.map((i) => <li key={i}>{i}</li>)}
            </ul>
            <button type="button" onClick={() => onChange(product.params.defaultConfig)} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-accent">
              <RotateCcw className="h-3 w-3" /> Reset to default
            </button>
          </div>
        </div>
      )}
      {children}
    </div>
  );
}

function Row({ k, v, accent, muted, dark }: { k: string; v: string; accent?: boolean; muted?: boolean; dark?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className={cn(dark ? "text-white/60" : "text-muted")}>{k}</dt>
      <dd className={cn("font-mono tnum", accent && "font-semibold text-fresh", muted && (dark ? "text-white/50" : "text-muted"))}>{v}</dd>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2.5 flex items-baseline justify-between gap-2">
        <span className="text-sm font-bold">{label}</span>
        {hint && <span className="text-xs text-muted tnum">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function Chip({
  active,
  children,
  onClick,
  title,
}: {
  active: boolean;
  children: React.ReactNode;
  onClick: () => void;
  title?: string;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-medium transition-all",
        active ? "border-ink bg-ink text-white shadow-sm" : "border-border-strong bg-surface hover:border-ink",
      )}
    >
      {children}
    </button>
  );
}

/** Number input that commits on blur / Enter, so typing "1" on the way to "120" is not clamped. */
function MmInput({ label, value, onCommit, disabled }: { label: string; value: number; onCommit: (n: number) => void; disabled?: boolean }) {
  return (
    <label className="flex-1">
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</span>
      <span className="flex h-11 items-center rounded-xl border border-border-strong bg-surface pr-3 focus-within:border-ink">
        <CommitInput value={value} onCommit={onCommit} disabled={disabled} className="h-full w-full rounded-xl bg-transparent px-3 font-mono text-sm tnum outline-none disabled:opacity-50" />
        <span className="text-xs text-muted">mm</span>
      </span>
    </label>
  );
}

function QtyInput({ value, onCommit }: { value: number; onCommit: (n: number) => void }) {
  return <CommitInput value={value} onCommit={onCommit} aria-label="Quantity" className="h-full w-20 bg-transparent text-center font-mono text-sm font-semibold tnum outline-none" />;
}

function CommitInput({
  value,
  onCommit,
  ...rest
}: { value: number; onCommit: (n: number) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  // Keyed by value so external changes reset the draft without effects.
  return <CommitInputInner key={value} initial={value} onCommit={onCommit} {...rest} />;
}

function CommitInputInner({
  initial,
  onCommit,
  ...rest
}: { initial: number; onCommit: (n: number) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  const commit = (el: HTMLInputElement) => {
    const n = Math.round(Number(el.value));
    if (Number.isFinite(n) && n > 0 && n !== initial) onCommit(n);
    else el.value = String(initial);
  };
  return (
    <input
      type="number"
      inputMode="numeric"
      defaultValue={initial}
      onBlur={(e) => commit(e.currentTarget)}
      onKeyDown={(e) => e.key === "Enter" && commit(e.currentTarget)}
      {...rest}
    />
  );
}
