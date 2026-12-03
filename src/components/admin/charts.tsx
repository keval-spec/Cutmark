import { formatMoneyWhole } from "@/lib/money";

const compact = (paise: number) => {
  const r = paise / 100;
  if (r >= 1e5) return `₹${(r / 1e5).toFixed(r >= 1e6 ? 0 : 1)}L`;
  if (r >= 1e3) return `₹${(r / 1e3).toFixed(r >= 1e4 ? 0 : 1)}k`;
  return `₹${Math.round(r)}`;
};

function niceMax(v: number) {
  if (v <= 0) return 100;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

const dayFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });

/** Single-series daily bars (one hue, rounded data-end, 2px gaps, hover tooltip, table fallback). */
export function DailyBars({ data, label }: { data: { day: string; total: number }[]; label: string }) {
  const max = niceMax(Math.max(...data.map((d) => d.total)));
  const ticks = [0, max / 2, max];
  return (
    <figure>
      <div className="relative flex h-48 gap-[2px] pl-12" role="img" aria-label={label}>
        {ticks.map((t) => (
          <div key={t} className="pointer-events-none absolute inset-x-0 border-t border-border" style={{ bottom: `${(t / max) * 100}%` }}>
            <span className="absolute -top-2 left-0 w-10 text-right text-[10px] text-muted tnum">{compact(t)}</span>
          </div>
        ))}
        {data.map((d, i) => (
          <div key={d.day} className="group relative flex h-full flex-1 items-end">
            {/* hit target is the full column, bigger than the bar */}
            <div className="w-full rounded-t-[4px] bg-accent transition-opacity group-hover:opacity-80" style={{ height: `${(d.total / max) * 100}%`, minHeight: d.total ? 2 : 0 }} />
            <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs text-white shadow-lg group-hover:block">
              <span className="block text-white/60">{dayFmt.format(new Date(d.day))}</span>
              <span className="font-mono font-semibold tnum">{formatMoneyWhole(d.total)}</span>
            </div>
            {i % 7 === 0 && <span className="absolute -bottom-5 left-0 whitespace-nowrap text-[10px] text-muted">{dayFmt.format(new Date(d.day))}</span>}
          </div>
        ))}
      </div>
      <div className="h-5" />
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>{data.map((d) => <tr key={d.day}><th>{d.day}</th><td>{formatMoneyWhole(d.total)}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}

/** Horizontal magnitude bars: one hue, value labels in text ink. */
export function HBars({ data, empty = "No data" }: { data: { label: string; total: number; sub?: string }[]; empty?: string }) {
  if (!data.length) return <p className="text-sm text-muted">{empty}</p>;
  const max = Math.max(...data.map((d) => d.total)) || 1;
  const sum = data.reduce((n, d) => n + d.total, 0) || 1;
  return (
    <ul className="space-y-3">
      {data.map((d) => (
        <li key={d.label} title={`${d.label}: ${formatMoneyWhole(d.total)}`}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate font-medium">{d.label}{d.sub && <span className="ml-1.5 text-xs text-muted">{d.sub}</span>}</span>
            <span className="shrink-0 font-mono text-xs tnum">{formatMoneyWhole(d.total)} <span className="text-muted">· {Math.round((d.total / sum) * 100)}%</span></span>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-surface-2">
            <div className="h-2 rounded-full bg-accent" style={{ width: `${Math.max(1, (d.total / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
