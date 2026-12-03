import { FileText } from "lucide-react";
import type { DesignDocument } from "@/lib/catalog/types";
import { DesignArt } from "@/components/catalog/design-art";
import { cn } from "@/lib/utils";

/** Small artwork thumbnail for cart / order lines (falls back to a file card). */
export function LineThumb({ doc, label, className, id }: { doc: DesignDocument | null; label?: string | null; className?: string; id: string }) {
  const renderable = doc && doc.elements.length > 0;
  return (
    <div className={cn("mat flex shrink-0 items-center justify-center overflow-hidden rounded-2xl p-2", className)}>
      {renderable ? (
        <DesignArt doc={doc} idPrefix={`th-${id}`} className="max-h-full w-full shadow-md" style={{ maxWidth: "100%", maxHeight: "100%" }} />
      ) : (
        <div className="flex flex-col items-center gap-1 text-center">
          <FileText className="h-7 w-7 text-accent" />
          {label && <span className="line-clamp-2 max-w-[90%] text-[10px] font-semibold">{label}</span>}
        </div>
      )}
    </div>
  );
}
