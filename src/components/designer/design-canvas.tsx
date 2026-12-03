"use client";

import { useEffect, useRef, useState } from "react";
import type { DesignDocument, DesignElement } from "@/lib/catalog/types";
import { constrainToArea } from "@/lib/design/geometry";
import { DesignArt } from "@/components/catalog/design-art";
import type { Designer } from "@/components/designer/use-designer";
import { cn } from "@/lib/utils";

type Handle = "nw" | "ne" | "sw" | "se";
const SIGN: Record<Handle, [number, number]> = { nw: [-1, -1], ne: [1, -1], sw: [-1, 1], se: [1, 1] };
const MIN_MM = 3;

interface Props {
  designer: Designer;
  bleedMm: number;
  safeMm: number;
  guides: boolean;
  /** Document actually rendered (e.g. with a CSV row merged in). Defaults to the editable doc. */
  renderDoc?: DesignDocument;
  readOnly?: boolean;
  overlay?: React.ReactNode;
}

/**
 * WYSIWYG canvas. The artwork is drawn by the SAME SVG renderer as proofs and
 * print files; HTML handles on top provide move / resize / rotate. Every
 * gesture is clamped to the element's print area as it happens.
 */
export function DesignCanvas({ designer, bleedMm, safeMm, guides, renderDoc, readOnly, overlay }: Props) {
  const { doc, selectedId } = designer;
  const shown = renderDoc ?? doc;
  const wrapRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setBox({ w: entry.contentRect.width, h: entry.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fullW = doc.widthMm + bleedMm * 2;
  const fullH = doc.heightMm + bleedMm * 2;
  const pad = 48;
  const scale = box.w && box.h ? Math.max(0.1, Math.min((box.w - pad) / fullW, (box.h - pad) / fullH)) : 0;
  const px = (mm: number) => mm * scale;

  function startGesture(e: React.PointerEvent, el: DesignElement, mode: "move" | "rotate" | Handle) {
    if (readOnly) return;
    e.preventDefault();
    e.stopPropagation();
    designer.select(el.id);
    designer.beginGesture();
    const startDoc = doc;
    const area = doc.printAreas.find((a) => a.id === el.areaId) ?? doc.printAreas[0];
    const sx = e.clientX;
    const sy = e.clientY;
    const cx = el.x + el.w / 2;
    const cy = el.y + el.h / 2;
    const theta = (el.rotation * Math.PI) / 180;
    const canvasRect = (e.currentTarget as HTMLElement).closest("[data-artboard]")!.getBoundingClientRect();
    const keepAspect = el.type === "image";

    const apply = (next: DesignElement) =>
      designer.set({ ...startDoc, elements: startDoc.elements.map((x) => (x.id === el.id ? next : x)) }, false);

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - sx) / scale;
      const dy = (ev.clientY - sy) / scale;
      if (mode === "move") {
        apply(constrainToArea({ ...el, x: el.x + dx, y: el.y + dy }, area));
      } else if (mode === "rotate") {
        const pxX = (ev.clientX - canvasRect.left) / scale - bleedMm;
        const pxY = (ev.clientY - canvasRect.top) / scale - bleedMm;
        let deg = (Math.atan2(pxY - cy, pxX - cx) * 180) / Math.PI + 90;
        deg = ((deg + 540) % 360) - 180;
        const snap = ev.shiftKey ? 15 : 0;
        if (snap) deg = Math.round(deg / snap) * snap;
        else for (const s of [-180, -90, 0, 90, 180]) if (Math.abs(deg - s) < 3) deg = s;
        apply(constrainToArea({ ...el, rotation: Math.round(deg * 10) / 10 }, area));
      } else {
        const [sgx, sgy] = SIGN[mode];
        // Pointer delta in the element's own (unrotated) axes.
        const lx = dx * Math.cos(theta) + dy * Math.sin(theta);
        const ly = -dx * Math.sin(theta) + dy * Math.cos(theta);
        let w = Math.max(MIN_MM, el.w + sgx * lx);
        let h = Math.max(MIN_MM, el.h + sgy * ly);
        if (keepAspect || ev.shiftKey) {
          const k = Math.max(w / el.w, h / el.h);
          w = Math.max(MIN_MM, el.w * k);
          h = Math.max(MIN_MM, el.h * k);
        }
        // Keep the opposite corner fixed.
        const ox = (sgx * (w - el.w)) / 2;
        const oy = (sgy * (h - el.h)) / 2;
        const ncx = cx + ox * Math.cos(theta) - oy * Math.sin(theta);
        const ncy = cy + ox * Math.sin(theta) + oy * Math.cos(theta);
        apply(constrainToArea({ ...el, w, h, x: ncx - w / 2, y: ncy - h / 2 }, area));
      }
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      designer.endGesture();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  // Dim everything outside the print areas (even-odd path).
  const outside =
    `M${-bleedMm} ${-bleedMm}h${fullW}v${fullH}h${-fullW}z ` +
    doc.printAreas
      .map((a) =>
        a.shape === "ellipse"
          ? `M${a.x} ${a.y + a.h / 2}a${a.w / 2} ${a.h / 2} 0 1 0 ${a.w} 0a${a.w / 2} ${a.h / 2} 0 1 0 ${-a.w} 0z`
          : `M${a.x} ${a.y}h${a.w}v${a.h}h${-a.w}z`,
      )
      .join(" ");
  const sw = Math.max(fullW, fullH) / 500;

  return (
    <div
      ref={wrapRef}
      className="mat relative flex h-full min-h-[320px] w-full items-center justify-center overflow-hidden"
      onPointerDown={() => designer.select(null)}
    >
      {scale > 0 && (
        <div
          data-artboard
          className="relative shadow-[0_30px_70px_-30px_rgba(14,15,18,.6)]"
          style={{ width: px(fullW), height: px(fullH) }}
        >
          <DesignArt doc={shown} bleedMm={bleedMm} idPrefix="canvas" className="absolute inset-0" />
          {guides && (
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`${-bleedMm} ${-bleedMm} ${fullW} ${fullH}`} aria-hidden>
              <path d={outside} fill="rgba(14,15,18,0.38)" fillRule="evenodd" />
              {bleedMm > 0 && <rect x={0} y={0} width={doc.widthMm} height={doc.heightMm} fill="none" stroke="#FF4A1C" strokeWidth={sw} />}
              {safeMm > 0 && (
                <rect x={safeMm} y={safeMm} width={doc.widthMm - safeMm * 2} height={doc.heightMm - safeMm * 2} fill="none" stroke="#2F6BFF" strokeWidth={sw} strokeDasharray={`${sw * 4} ${sw * 3}`} />
              )}
              {doc.printAreas.map((a) =>
                a.shape === "ellipse" ? (
                  <ellipse key={a.id} cx={a.x + a.w / 2} cy={a.y + a.h / 2} rx={a.w / 2} ry={a.h / 2} fill="none" stroke="#2BB673" strokeWidth={sw} strokeDasharray={`${sw * 3} ${sw * 3}`} />
                ) : (
                  <rect key={a.id} x={a.x} y={a.y} width={a.w} height={a.h} fill="none" stroke="#2BB673" strokeWidth={sw} strokeDasharray={`${sw * 3} ${sw * 3}`} />
                ),
              )}
            </svg>
          )}

          {!readOnly &&
            doc.elements.map((el) => {
              const selected = el.id === selectedId;
              return (
                <div
                  key={el.id}
                  role="button"
                  tabIndex={0}
                  aria-label={el.type === "text" ? `Text: ${el.text}` : el.type}
                  aria-pressed={selected}
                  onPointerDown={(e) => startGesture(e, el, "move")}
                  onKeyDown={(e) => e.key === "Enter" && designer.select(el.id)}
                  className={cn(
                    "absolute cursor-move touch-none outline-none",
                    selected ? "ring-2 ring-accent" : "hover:ring-1 hover:ring-accent/60",
                  )}
                  style={{
                    left: px(el.x + bleedMm),
                    top: px(el.y + bleedMm),
                    width: px(el.w),
                    height: px(el.h),
                    transform: `rotate(${el.rotation}deg)`,
                  }}
                >
                  {selected && (
                    <>
                      {(Object.keys(SIGN) as Handle[]).map((h) => (
                        <span
                          key={h}
                          onPointerDown={(e) => startGesture(e, el, h)}
                          className={cn(
                            "absolute h-3.5 w-3.5 touch-none rounded-full border-2 border-accent bg-white shadow",
                            h.includes("n") ? "-top-[7px]" : "-bottom-[7px]",
                            h.includes("w") ? "-left-[7px]" : "-right-[7px]",
                            h === "nw" || h === "se" ? "cursor-nwse-resize" : "cursor-nesw-resize",
                          )}
                        />
                      ))}
                      <span className="absolute -top-7 left-1/2 h-5 w-px -translate-x-1/2 bg-accent" />
                      <span
                        onPointerDown={(e) => startGesture(e, el, "rotate")}
                        title="Rotate (hold Shift to snap)"
                        className="absolute -top-10 left-1/2 h-4 w-4 -translate-x-1/2 cursor-grab touch-none rounded-full border-2 border-accent bg-white shadow"
                      />
                    </>
                  )}
                </div>
              );
            })}
          {overlay}
        </div>
      )}
    </div>
  );
}
