import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

type Variant = "primary" | "dark" | "secondary" | "outline" | "ghost" | "danger" | "light";
type Size = "sm" | "md" | "lg" | "icon";

const variants: Record<Variant, string> = {
  primary: "bg-accent text-accent-foreground hover:bg-accent-hover shadow-[0_6px_20px_-8px_var(--accent)]",
  dark: "bg-ink text-white hover:bg-ink-2",
  secondary: "bg-surface-2 text-text hover:bg-border",
  outline: "border border-border-strong text-text hover:border-ink hover:bg-surface",
  ghost: "text-muted hover:text-text hover:bg-surface-2",
  danger: "bg-hot text-white hover:opacity-90",
  light: "bg-white text-ink hover:bg-accent-soft",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3.5 text-xs gap-1.5",
  md: "h-10 px-5 text-sm gap-2",
  lg: "h-12 px-7 text-[15px] gap-2.5",
  icon: "h-10 w-10 p-0",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(
    "inline-flex items-center justify-center rounded-full font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer",
    "active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none",
    variants[variant],
    sizes[size],
    className,
  );
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", ...props }, ref) => (
    <button ref={ref} className={buttonClass(variant, size, className)} {...props} />
  ),
);
Button.displayName = "Button";

/** A Next.js link styled as a button. */
export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  ...props
}: React.ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}
