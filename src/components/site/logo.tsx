import Link from "next/link";
import { cn } from "@/lib/utils";

/** Crop-mark logomark: four corner marks around an accent cut. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("h-8 w-8", className)} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#0E0F12" />
      <g stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none">
        <path d="M8 12V8h4M20 8h4v4M24 20v4h-4M12 24H8v-4" />
      </g>
      <path d="M11 21 21 11" stroke="#FF4A1C" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className, light }: { className?: string; light?: boolean }) {
  return (
    <Link href="/" className={cn("group inline-flex items-center gap-2.5", className)} aria-label="Cutmark home">
      <LogoMark className="transition-transform duration-300 group-hover:rotate-[-8deg]" />
      <span className={cn("font-display text-[22px] font-bold tracking-tight", light ? "text-white" : "text-ink")}>
        Cut<span className="text-accent">mark</span>
      </span>
    </Link>
  );
}
