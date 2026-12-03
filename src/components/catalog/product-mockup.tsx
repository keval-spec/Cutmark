import type { DesignDocument } from "@/lib/catalog/types";
import { DesignArt } from "@/components/catalog/design-art";
import { cn } from "@/lib/utils";

export type MockupKind = "sticker" | "label" | "bib" | "board" | "stamp" | "trophy" | "plaque" | "sign" | "keychain";

const KIND_BY_PRODUCT: Record<string, MockupKind> = {
  "custom-vinyl-stickers": "sticker",
  "roll-labels": "label",
  "race-bibs": "bib",
  "bike-helmet-number-set": "sticker",
  "mtb-handlebar-board": "board",
  "mtb-frame-plate": "board",
  "self-inking-stamp": "stamp",
  "round-rubber-stamp": "stamp",
  "acrylic-trophy": "trophy",
  "engraved-plaque": "plaque",
  "laser-cut-sign": "sign",
  "laser-cut-keychains": "keychain",
};

export function mockupKind(productSlug?: string | null): MockupKind {
  return (productSlug && KIND_BY_PRODUCT[productSlug]) || "sticker";
}

const hole = "absolute h-[5%] min-h-1.5 aspect-square rounded-full bg-[var(--bg)] shadow-[inset_0_1px_2px_rgba(0,0,0,.45)]";

/**
 * Product artwork on a "cutting mat" stage, dressed as the physical product.
 * Sizing uses container query units so any aspect ratio fits the stage.
 */
export function ProductMockup({
  doc,
  productSlug,
  className,
  tilt = 0,
  idPrefix,
  dark,
  fill = 0.72,
}: {
  doc: DesignDocument;
  productSlug?: string | null;
  className?: string;
  tilt?: number;
  idPrefix?: string;
  dark?: boolean;
  /** Fraction of the stage the art may occupy. */
  fill?: number;
}) {
  const kind = mockupKind(productSlug);
  const ratio = doc.widthMm / doc.heightMm;
  const round = doc.printAreas[0]?.shape === "ellipse";
  const extraBelow = kind === "trophy" ? 0.18 : kind === "stamp" ? 0 : 0;
  const maxH = fill * (1 - extraBelow) * 100;
  const size = `min(${fill * 100}cqw, ${maxH * ratio}cqh)`;

  return (
    <div
      className={cn("relative flex items-center justify-center overflow-hidden", dark ? "mat-dark" : "mat", className)}
      style={{ containerType: "size" }}
    >
      <div
        className="relative transition-transform duration-500 group-hover:scale-[1.04] group-hover:rotate-0"
        style={{ width: size, transform: `rotate(${tilt}deg)` }}
      >
        {kind === "stamp" && (
          <div className="mx-auto mb-[6%] h-[34cqh] w-[46%] max-w-[120px] rounded-t-[40%] rounded-b-lg bg-gradient-to-b from-[#2a2d33] to-ink shadow-lg" />
        )}
        <div
          className={cn(
            "relative overflow-hidden shadow-[0_18px_40px_-18px_rgba(14,15,18,.55)]",
            kind === "sticker" && "rounded-[10%] border-[3px] border-white",
            kind === "keychain" && "rounded-[14%]",
            kind === "label" && "rounded-md",
            kind === "board" && "rounded-[6%]",
            kind === "bib" && "rounded-sm",
            kind === "plaque" && "rounded-md border-[6px] border-[#3b2416]",
            kind === "trophy" && "rounded-t-[30%] rounded-b-sm ring-1 ring-white/60",
            kind === "stamp" && "rounded-sm",
            round && "rounded-full",
          )}
        >
          <DesignArt doc={doc} idPrefix={idPrefix} />
          {kind === "trophy" && (
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/50 via-transparent to-white/10" />
          )}
          {kind === "bib" && (
            <>
              <span className={cn(hole, "left-[3%] top-[4%]")} />
              <span className={cn(hole, "right-[3%] top-[4%]")} />
              <span className={cn(hole, "bottom-[4%] left-[3%]")} />
              <span className={cn(hole, "bottom-[4%] right-[3%]")} />
            </>
          )}
          {kind === "board" && (
            <>
              <span className={cn(hole, "left-[12%] top-[3%]")} />
              <span className={cn(hole, "left-1/2 top-[3%] -translate-x-1/2")} />
              <span className={cn(hole, "right-[12%] top-[3%]")} />
            </>
          )}
          {kind === "sign" && (
            <>
              <span className="absolute left-[2.5%] top-[5%] h-[6%] min-h-1.5 aspect-square rounded-full bg-gradient-to-br from-zinc-100 to-zinc-400" />
              <span className="absolute right-[2.5%] top-[5%] h-[6%] min-h-1.5 aspect-square rounded-full bg-gradient-to-br from-zinc-100 to-zinc-400" />
              <span className="absolute bottom-[5%] left-[2.5%] h-[6%] min-h-1.5 aspect-square rounded-full bg-gradient-to-br from-zinc-100 to-zinc-400" />
              <span className="absolute bottom-[5%] right-[2.5%] h-[6%] min-h-1.5 aspect-square rounded-full bg-gradient-to-br from-zinc-100 to-zinc-400" />
            </>
          )}
          {kind === "keychain" && <span className={cn(hole, "left-[6%] top-[8%] h-[16%]")} />}
        </div>
        {kind === "keychain" && (
          <span className="absolute -left-[9%] -top-[16%] h-[34%] aspect-square rounded-full border-[3px] border-zinc-400" />
        )}
        {kind === "trophy" && (
          <div className="mx-auto h-[14cqh] w-[112%] -translate-x-[5.5%] rounded-b-md rounded-t-sm bg-gradient-to-b from-[#2a2d33] to-ink shadow-lg" />
        )}
        {kind === "label" && (
          <div className="absolute -bottom-[10%] -right-[8%] -z-10 h-[60%] aspect-square rounded-full border-[10px] border-white bg-surface-2 shadow-md" />
        )}
      </div>
    </div>
  );
}
