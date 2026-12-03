import * as React from "react";
import { cn } from "@/lib/utils";

export type Tone = "neutral" | "accent" | "fresh" | "warm" | "hot" | "info" | "dark";

const tones: Record<Tone, string> = {
  neutral: "bg-surface-2 text-muted",
  accent: "bg-accent-soft text-accent",
  fresh: "bg-fresh-soft text-fresh",
  warm: "bg-warm-soft text-warm",
  hot: "bg-hot-soft text-hot",
  info: "bg-info-soft text-info",
  dark: "bg-ink text-white",
};

export function Badge({
  tone = "neutral",
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
