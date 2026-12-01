// Plays a soft synthesized kora/balafon-like note (~1.2s) on splash.
// Uses WebAudio so no asset is required. Safe on SSR (guarded).
export function playSplashChime() {
  if (typeof window === "undefined") return;
  try {
    const AC: typeof AudioContext =
      (window as unknown as { AudioContext: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    // Two soft plucked notes — a warm kora-like interval.
    const notes = [
      { freq: 523.25, delay: 0.0 },   // C5
      { freq: 659.25, delay: 0.18 },  // E5
    ];
    notes.forEach(({ freq, delay }) => {
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = freq;
      // Gentle attack + long soft decay = plucked string feel.
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.18, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 1.0);
    });
    setTimeout(() => ctx.close().catch(() => {}), 1600);
  } catch {
    // ignore — audio is a nice-to-have
  }
}

/** Micro-chime post-connexion — très court / doux. Jamais bloquant. */
export function playAuthSuccessChime() {
  if (typeof window === "undefined") return;
  try {
    const AC: typeof AudioContext =
      (window as unknown as { AudioContext: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const notes = [
      { freq: 587.33, delay: 0 },     // D5
      { freq: 783.99, delay: 0.09 },  // G5
    ];
    notes.forEach(({ freq, delay }) => {
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.07, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.32);
    });
    setTimeout(() => ctx.close().catch(() => {}), 500);
  } catch {
    // ignore — audio is a nice-to-have
  }
}
