/**
 * Compresseur vidéo Sahel — Reels agricoles.
 * Cible : 480p max, ~600 kbps vidéo, audio mono léger, ≤ 30 s.
 */

export const REEL_MAX_DURATION_SEC = 30;
export const REEL_MAX_DIM = 480;
export const REEL_VIDEO_BITRATE = 600_000;
export const REEL_AUDIO_BITRATE = 48_000;

export type CompressedReel = {
  blob: Blob;
  durationSec: number;
  thumbnail: Blob;
  width: number;
  height: number;
};

function waitEvent(el: HTMLVideoElement, event: keyof HTMLMediaElementEventMap): Promise<void> {
  return new Promise((resolve, reject) => {
    const onOk = () => {
      cleanup();
      resolve();
    };
    const onErr = () => {
      cleanup();
      reject(new Error("Lecture vidéo impossible."));
    };
    const cleanup = () => {
      el.removeEventListener(event, onOk);
      el.removeEventListener("error", onErr);
    };
    el.addEventListener(event, onOk, { once: true });
    el.addEventListener("error", onErr, { once: true });
  });
}

function loadVideo(file: File): Promise<{ video: HTMLVideoElement; revoke: () => void }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "auto";
    video.playsInline = true;
    video.muted = true;
    video.onloadedmetadata = () => resolve({ video, revoke: () => URL.revokeObjectURL(url) });
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Fichier vidéo invalide."));
    };
    video.src = url;
  });
}

function computeTargetSize(srcW: number, srcH: number, maxDim: number) {
  const ratio = Math.min(1, maxDim / Math.max(srcW, srcH));
  return {
    width: Math.max(2, Math.round((srcW * ratio) / 2) * 2),
    height: Math.max(2, Math.round((srcH * ratio) / 2) * 2),
  };
}

function pickRecorderMime(): string {
  const candidates = [
    "video/webm;codecs=vp8,opus",
    "video/webm;codecs=vp9,opus",
    "video/webm",
    "video/mp4",
  ];
  for (const c of candidates) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(c)) return c;
  }
  return "video/webm";
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Miniature introuvable."))),
      type,
      quality,
    );
  });
}

function buildRecordStream(video: HTMLVideoElement, canvas: HTMLCanvasElement): MediaStream {
  const canvasStream = canvas.captureStream(24);
  const capture = (video as HTMLVideoElement & { captureStream?: () => MediaStream }).captureStream?.();
  if (!capture) return canvasStream;

  const audioTracks = capture.getAudioTracks();
  if (!audioTracks.length) return canvasStream;

  const audio = audioTracks[0];
  try {
    const settings = audio.getSettings?.();
    if (settings?.channelCount && settings.channelCount > 1) {
      /* mono préféré — le navigateur downmix souvent automatiquement */
    }
  } catch {
    /* ignore */
  }

  return new MediaStream([...canvasStream.getVideoTracks(), audio]);
}

/**
 * Ré-encode une vidéo courte pour réseau mobile malien.
 */
export async function compressReelVideo(file: File): Promise<CompressedReel> {
  if (typeof document === "undefined" || typeof MediaRecorder === "undefined") {
    throw new Error("Compression vidéo non supportée sur cet appareil.");
  }
  if (!file.type.startsWith("video/")) {
    throw new Error("Le fichier sélectionné n'est pas une vidéo.");
  }

  const { video, revoke } = await loadVideo(file);
  try {
  const srcW = video.videoWidth || 640;
  const srcH = video.videoHeight || 480;
  const durationSec = Math.min(video.duration || REEL_MAX_DURATION_SEC, REEL_MAX_DURATION_SEC);

  if ((video.duration || 0) > REEL_MAX_DURATION_SEC + 0.35) {
    throw new Error(`Vidéo limitée à ${REEL_MAX_DURATION_SEC} secondes.`);
  }

  const { width, height } = computeTargetSize(srcW, srcH, REEL_MAX_DIM);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponible.");

  video.currentTime = Math.min(0.4, Math.max(0, durationSec * 0.1));
  await waitEvent(video, "seeked");
  ctx.drawImage(video, 0, 0, width, height);
  const thumbnail = await canvasToBlob(canvas, "image/jpeg", 0.78);

  const stream = buildRecordStream(video, canvas);
  const mime = pickRecorderMime();
  const recorder = new MediaRecorder(stream, {
    mimeType: mime,
    videoBitsPerSecond: REEL_VIDEO_BITRATE,
    audioBitsPerSecond: REEL_AUDIO_BITRATE,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data.size > 0) chunks.push(ev.data);
  };

  const blobPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mime.split(";")[0] || "video/webm" }));
    };
    recorder.onerror = () => reject(new Error("Encodage vidéo interrompu."));
  });

  recorder.start(250);
  video.currentTime = 0;
  await video.play();

  await new Promise<void>((resolve) => {
    const tick = () => {
      if (video.currentTime >= durationSec || video.ended) {
        video.pause();
        if (recorder.state !== "inactive") recorder.stop();
        resolve();
        return;
      }
      ctx.drawImage(video, 0, 0, width, height);
      requestAnimationFrame(tick);
    };
    tick();
  });

  const blob = await blobPromise;
  stream.getTracks().forEach((t) => t.stop());

  return { blob, durationSec, thumbnail, width, height };
  } finally {
    revoke();
  }
}

/** Alias métier Reels agricoles. */
export async function compressAnnonceReelVideo(file: File): Promise<CompressedReel> {
  return compressReelVideo(file);
}

export function reelBytesToKb(n: number) {
  return Math.round(n / 1024);
}
