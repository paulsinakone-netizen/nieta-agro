import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Loader2 } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

/** Ratio bannière profil (~h-32 / largeur carte). */
const COVER_ASPECT = 3.2;
const OUT_WIDTH = 1280;

type CoverAdjustSheetProps = {
  open: boolean;
  file: File | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: (file: File) => void;
};

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

/**
 * Ajustement couverture : glisser pour recentrer, zoom léger, export crop.
 */
export function CoverAdjustSheet({ open, file, onOpenChange, onConfirm }: CoverAdjustSheetProps) {
  const [src, setSrc] = useState<string | null>(null);
  const [natural, setNatural] = useState({ w: 0, h: 0 });
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [busy, setBusy] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const layout = useCallback(
    (iw = natural.w, ih = natural.h, z = zoom) => {
      const frame = frameRef.current;
      const fw = frame?.clientWidth || 320;
      const fh = fw / COVER_ASPECT;
      if (!iw || !ih) {
        return { fw, fh, dw: fw, dh: fh, minX: 0, maxX: 0, minY: 0, maxY: 0, scale: 1 };
      }
      const cover = Math.max(fw / iw, fh / ih);
      const scale = cover * z;
      const dw = iw * scale;
      const dh = ih * scale;
      const minX = Math.min(0, fw - dw);
      const maxX = 0;
      const minY = Math.min(0, fh - dh);
      const maxY = 0;
      return { fw, fh, dw, dh, minX, maxX, minY, maxY, scale };
    },
    [natural.h, natural.w, zoom],
  );

  useEffect(() => {
    if (!file || !open) {
      setSrc(null);
      setPan({ x: 0, y: 0 });
      setZoom(1);
      setNatural({ w: 0, h: 0 });
      return;
    }
    const url = URL.createObjectURL(file);
    setSrc(url);
    setZoom(1);
    const img = new Image();
    img.onload = () => {
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      setNatural({ w: iw, h: ih });
      requestAnimationFrame(() => {
        const fw = frameRef.current?.clientWidth || 320;
        const fh = fw / COVER_ASPECT;
        const cover = Math.max(fw / iw, fh / ih);
        const dw = iw * cover;
        const dh = ih * cover;
        const minX = Math.min(0, fw - dw);
        const minY = Math.min(0, fh - dh);
        setPan({
          x: clamp((fw - dw) / 2, minX, 0),
          y: clamp((fh - dh) / 2, minY, 0),
        });
      });
    };
    img.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file, open]);

  const metrics = layout();
  const left = clamp(pan.x, metrics.minX, metrics.maxX);
  const top = clamp(pan.y, metrics.minY, metrics.maxY);

  useEffect(() => {
    setPan((p) => ({
      x: clamp(p.x, metrics.minX, metrics.maxX),
      y: clamp(p.y, metrics.minY, metrics.maxY),
    }));
  }, [metrics.minX, metrics.maxX, metrics.minY, metrics.maxY]);

  const onPointerDown = (e: ReactPointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: left,
      originY: top,
    };
  };

  const onPointerMove = (e: ReactPointerEvent) => {
    const d = dragRef.current;
    if (!d?.active) return;
    setPan({
      x: clamp(d.originX + (e.clientX - d.startX), metrics.minX, metrics.maxX),
      y: clamp(d.originY + (e.clientY - d.startY), metrics.minY, metrics.maxY),
    });
  };

  const onPointerUp = () => {
    if (dragRef.current) dragRef.current.active = false;
  };

  const exportCrop = async () => {
    if (!src || !natural.w) return;
    setBusy(true);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("load"));
        el.src = src;
      });
      const outH = Math.round(OUT_WIDTH / COVER_ASPECT);
      const canvas = document.createElement("canvas");
      canvas.width = OUT_WIDTH;
      canvas.height = outH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas");

      const m = layout();
      const sx = -left / m.scale;
      const sy = -top / m.scale;
      const sw = m.fw / m.scale;
      const sh = m.fh / m.scale;

      ctx.fillStyle = "#064e3b";
      ctx.fillRect(0, 0, OUT_WIDTH, outH);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, OUT_WIDTH, outH);

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("blob"))), "image/jpeg", 0.9);
      });
      const name = (file?.name || "cover").replace(/\.\w+$/, "") + "-cover.jpg";
      onConfirm(new File([blob], name, { type: "image/jpeg" }));
      onOpenChange(false);
    } catch {
      /* parent toasts on upload failure */
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className={cn(
          "flex max-h-[90vh] flex-col gap-0 overflow-hidden rounded-t-[24px] border-t border-slate-200/80 bg-white p-0 shadow-[0_-12px_40px_-12px_rgba(15,23,42,0.25)]",
          "sm:mx-auto sm:max-w-md",
          "[&>button]:right-4 [&>button]:top-3.5 [&>button]:rounded-full [&>button]:bg-slate-100 [&>button]:p-1.5 [&>button]:opacity-100",
        )}
      >
        <div className="flex justify-center pt-3" aria-hidden>
          <span className="h-1 w-10 rounded-full bg-slate-200" />
        </div>
        <SheetHeader className="shrink-0 space-y-1 bg-white px-5 pb-3 pt-2 pr-12 text-left">
          <span className="w-fit rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 ring-1 ring-amber-200/80">
            Couverture
          </span>
          <SheetTitle className="text-lg font-extrabold tracking-tight text-slate-900">
            Ajuster la photo
          </SheetTitle>
          <SheetDescription className="text-[12px] leading-snug text-slate-500">
            Glissez pour recentrer le visage ou le sujet dans le cadre.
          </SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div
            ref={frameRef}
            className="relative w-full cursor-grab touch-none overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-900 active:cursor-grabbing"
            style={{ aspectRatio: `${COVER_ASPECT} / 1` }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            {src ? (
              <img
                src={src}
                alt=""
                draggable={false}
                className="pointer-events-none absolute max-w-none select-none"
                style={{ width: metrics.dw, height: metrics.dh, left, top }}
              />
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-white/60">
                Chargement…
              </div>
            )}
            <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-white/20" />
          </div>

          <label className="block">
            <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
              Zoom
            </span>
            <input
              type="range"
              min={1}
              max={2.2}
              step={0.02}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="w-full accent-emerald-700"
            />
          </label>
        </div>

        <div
          className="shrink-0 space-y-2 border-t border-slate-100 bg-white px-5 pt-3"
          style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))" }}
        >
          <button
            type="button"
            disabled={busy || !src}
            onClick={() => void exportCrop()}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 text-sm font-bold text-white shadow-sm shadow-emerald-900/15 transition hover:bg-emerald-800 active:scale-[0.99] disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Utiliser
          </button>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="flex h-12 w-full items-center justify-center rounded-2xl border border-slate-200/80 bg-white text-sm font-semibold text-slate-800 transition hover:bg-slate-50 active:scale-[0.99]"
          >
            Annuler
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
