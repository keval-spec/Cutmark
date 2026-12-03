import { designToSvg, type RenderOptions } from "@/lib/render/design-svg";
import type { DesignDocument } from "@/lib/catalog/types";
import { cn } from "@/lib/utils";

/**
 * Renders a design document with the shared SVG engine. The markup comes from
 * designToSvg, which escapes all user text and whitelists image sources.
 */
export function DesignArt({
  doc,
  className,
  style,
  ...opts
}: { doc: DesignDocument; className?: string; style?: React.CSSProperties } & RenderOptions) {
  const svg = designToSvg(doc, { width: "100%", height: "100%", ...opts });
  return (
    <div
      className={cn("[&>svg]:block [&>svg]:h-full [&>svg]:w-full", className)}
      style={{ aspectRatio: `${doc.widthMm + 2 * (opts.bleedMm ?? 0)} / ${doc.heightMm + 2 * (opts.bleedMm ?? 0)}`, ...style }}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
