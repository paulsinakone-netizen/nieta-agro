/**
 * Sublimation photo discrète pour produits agricoles / bétail.
 * - Contraste: +10%
 * - Saturation: +15%
 * - Netteté légère via unsharp mask (accentuation subtile)
 */

const CONTRAST = 1.1;
const SATURATION = 1.15;
const UNSHARP_AMOUNT = 0.28;

function clamp8(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

function toBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (!b) {
          reject(new Error("Impossible d'encoder l'image."));
          return;
        }
        resolve(b);
      },
      mime,
      quality,
    );
  });
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Chargement image échoué."));
    };
    img.decoding = "async";
    img.src = url;
  });
}

function applyPixelEnhance(data: Uint8ClampedArray) {
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    // Saturation légère
    const gray = 0.299 * r + 0.587 * g + 0.114 * b;
    let nr = gray + (r - gray) * SATURATION;
    let ng = gray + (g - gray) * SATURATION;
    let nb = gray + (b - gray) * SATURATION;

    // Contraste léger autour du point milieu
    nr = (nr - 128) * CONTRAST + 128;
    ng = (ng - 128) * CONTRAST + 128;
    nb = (nb - 128) * CONTRAST + 128;

    data[i] = clamp8(nr);
    data[i + 1] = clamp8(ng);
    data[i + 2] = clamp8(nb);
  }
}

function applyUnsharpMask(data: Uint8ClampedArray, width: number, height: number) {
  const src = new Uint8ClampedArray(data);
  const get = (x: number, y: number, c: number) => src[(y * width + x) * 4 + c];

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        // Flou boîte 3x3 simple (rapide)
        const blurred =
          (get(x - 1, y - 1, c) +
            get(x, y - 1, c) +
            get(x + 1, y - 1, c) +
            get(x - 1, y, c) +
            get(x, y, c) +
            get(x + 1, y, c) +
            get(x - 1, y + 1, c) +
            get(x, y + 1, c) +
            get(x + 1, y + 1, c)) /
          9;
        const original = src[idx + c];
        const sharpened = original + (original - blurred) * UNSHARP_AMOUNT;
        data[idx + c] = clamp8(sharpened);
      }
    }
  }
}

export async function enhanceImage(file: File): Promise<Blob> {
  if (typeof document === "undefined") return file;
  if (!file.type.startsWith("image/")) return file;

  const img = await loadImageFromFile(file);
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return file;

  ctx.drawImage(img, 0, 0);
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  applyPixelEnhance(imageData.data);
  applyUnsharpMask(imageData.data, canvas.width, canvas.height);
  ctx.putImageData(imageData, 0, 0);

  // On garde un blob intermédiaire haute qualité pour la phase de compression.
  return toBlob(canvas, "image/webp", 0.96);
}

