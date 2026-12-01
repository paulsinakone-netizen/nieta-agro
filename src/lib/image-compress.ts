/**
 * Compression images Sahel — WebP léger pour 3G/4G Mali.
 * Cible : qualité 75 %, plafond 100 Ko par image d'annonce.
 */
import { enhanceImage } from "@/lib/image-enhance";

export const ANNONCE_WEBP_QUALITY = 0.75;
export const ANNONCE_IMAGE_MAX_BYTES = 100 * 1024;
export const ANNONCE_IMAGE_MAX_DIM = 1280;

type CompressOptions = {
  /** MIME préféré (WebP par défaut). */
  mime?: "image/webp" | "image/jpeg";
  /** Qualité initiale 0–1 (défaut 0.75). */
  quality?: number;
};

function supportsWebpEncode(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const c = document.createElement("canvas");
    c.width = 1;
    c.height = 1;
    return c.toDataURL("image/webp").startsWith("data:image/webp");
  } catch {
    return false;
  }
}

function blobFromCanvas(
  canvas: HTMLCanvasElement,
  mime: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((b) => resolve(b), mime, quality);
  });
}

function decodeImageBlob(blob: Blob): Promise<ImageBitmap | null> {
  if (typeof createImageBitmap === "function") {
    return createImageBitmap(blob).catch(() => null);
  }
  return Promise.resolve(null);
}

/**
 * Compresse une image côté client en WebP (fallback JPEG).
 * Qualité de départ 75 %, puis baisse / downscale jusqu'à ≤ targetBytes.
 */
export async function compressImage(
  file: File | Blob,
  targetBytes = ANNONCE_IMAGE_MAX_BYTES,
  maxDim = ANNONCE_IMAGE_MAX_DIM,
  options: CompressOptions = {},
): Promise<Blob> {
  if (typeof document === "undefined") return file as Blob;
  const type = "type" in file ? file.type : "";
  if (type && !type.startsWith("image/")) return file as Blob;

  const asFile =
    file instanceof File
      ? file
      : new File([file], `image-${Date.now()}.${type.includes("png") ? "png" : "jpg"}`, {
          type: type || "image/jpeg",
        });
  const enhanced = await enhanceImage(asFile).catch(() => file as Blob);

  const bitmap = await decodeImageBlob(enhanced);
  if (!bitmap) return file as Blob;

  let { width, height } = bitmap;
  const ratio = Math.min(1, maxDim / Math.max(width, height));
  width = Math.round(width * ratio);
  height = Math.round(height * ratio);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close?.();
    return file as Blob;
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();

  const preferWebp = options.mime !== "image/jpeg" && supportsWebpEncode();
  const mime = preferWebp ? "image/webp" : "image/jpeg";
  const startQ = options.quality ?? ANNONCE_WEBP_QUALITY;

  // Qualités décroissantes (strictement vers < targetBytes)
  const qualities = [startQ, 0.74, 0.7, 0.64, 0.58, 0.52, 0.46, 0.4, 0.34, 0.28, 0.24, 0.2].filter(
    (q, i, arr) => q > 0 && arr.indexOf(q) === i,
  );

  let best: Blob | null = null;
  for (const q of qualities) {
    const blob = await blobFromCanvas(canvas, mime, q);
    if (!blob) continue;
    best = blob;
    if (blob.size < targetBytes) return blob;
  }

  // Downscale progressif + baisse de qualité jusqu'à respecter strictement la cible.
  let currentCanvas = canvas;
  let currentW = width;
  let currentH = height;
  for (let i = 0; i < 10 && best && best.size > targetBytes; i++) {
    currentW = Math.max(64, Math.round(currentW * 0.85));
    currentH = Math.max(64, Math.round(currentH * 0.85));
    const c2 = document.createElement("canvas");
    c2.width = currentW;
    c2.height = currentH;
    const cx2 = c2.getContext("2d");
    if (!cx2) break;
    cx2.drawImage(currentCanvas, 0, 0, currentW, currentH);
    currentCanvas = c2;

    for (const q of [0.62, 0.52, 0.44, 0.36, 0.28, 0.2, 0.14]) {
      const b = await blobFromCanvas(currentCanvas, mime, q);
      if (!b) continue;
      best = b;
      if (b.size < targetBytes) return b;
    }
  }

  // Garde-fou strict < 100 Ko pour réseau mobile lent.
  if (best && best.size >= targetBytes) {
    const tiny = document.createElement("canvas");
    tiny.width = 64;
    tiny.height = 64;
    const tinyCtx = tiny.getContext("2d");
    if (tinyCtx) {
      tinyCtx.drawImage(currentCanvas, 0, 0, 64, 64);
      const emergency = await blobFromCanvas(tiny, mime, 0.1);
      if (emergency) return emergency;
    }
  }

  return best ?? enhanced ?? (file as Blob);
}

/** Alias métier : annonces agricoles / bétail → WebP ≤ 100 Ko @ 75 %. */
export async function compressAnnonceImage(file: File | Blob): Promise<Blob> {
  return compressImage(file, ANNONCE_IMAGE_MAX_BYTES, ANNONCE_IMAGE_MAX_DIM, {
    mime: "image/webp",
    quality: ANNONCE_WEBP_QUALITY,
  });
}

/** Extension fichier selon le type MIME du blob compressé. */
export function imageExtFromBlob(blob: Blob): "webp" | "jpg" {
  return blob.type === "image/webp" ? "webp" : "jpg";
}

export function bytesToKb(n: number) {
  return Math.round(n / 1024);
}
