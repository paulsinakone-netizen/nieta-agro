/** Helpers vocaux — durée encodée proprement dans `contenu` (`audio:25` = 25 s). */

const AUDIO_DUR_RE = /^audio:(\d+)$/i;

export function encodeAudioContenu(durationSec: number): string {
  const sec = Math.max(0, Math.round(durationSec));
  return `audio:${sec}`;
}

export function parseAudioDurationSec(contenu: string | null | undefined): number | null {
  if (!contenu) return null;
  const m = contenu.trim().match(AUDIO_DUR_RE);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : null;
}

export function formatAudioClock(durationSec: number): string {
  const s = Math.max(0, Math.round(durationSec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}

/** Libellé liste / bulle : "Message vocal (0:25)" ou "Message vocal". */
export function formatAudioPreview(contenu: string | null | undefined): string {
  const sec = parseAudioDurationSec(contenu);
  if (sec == null) return "Message vocal";
  return `Message vocal (${formatAudioClock(sec)})`;
}
