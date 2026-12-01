import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

const KEY = "agroconnect.ambient_sound";

/**
 * Ambiance sonore traditionnelle optionnelle (balafon / kora synthétique).
 * Désactivée par défaut — déclenchée uniquement par l'utilisateur.
 */
export function AmbientSoundToggle({ className = "" }: { className?: string }) {
  const [on, setOn] = useState(false);
  const ctxRef = useRef<AudioContext | null>(null);
  const nodesRef = useRef<{ osc: OscillatorNode; gain: GainNode }[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      setOn(window.localStorage.getItem(KEY) === "1");
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (!on) {
      stopAmbient();
      return;
    }
    startAmbient();
    return () => stopAmbient();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);

  function stopAmbient() {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    for (const n of nodesRef.current) {
      try {
        n.osc.stop();
        n.osc.disconnect();
        n.gain.disconnect();
      } catch {
        /* ignore */
      }
    }
    nodesRef.current = [];
    void ctxRef.current?.close().catch(() => undefined);
    ctxRef.current = null;
  }

  function pluck(ctx: AudioContext, freq: number, when: number) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(0.045, when + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 1.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(when);
    osc.stop(when + 1.5);
    nodesRef.current.push({ osc, gain });
  }

  function startAmbient() {
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      ctxRef.current = ctx;
      const phrase = () => {
        if (!ctxRef.current) return;
        const t = ctxRef.current.currentTime;
        // Motif pentatonique doux (sahel)
        const notes = [392, 440, 523.25, 587.33, 659.25];
        notes.forEach((f, i) => pluck(ctxRef.current!, f, t + i * 0.28));
      };
      phrase();
      timerRef.current = window.setInterval(phrase, 4200);
    } catch {
      setOn(false);
    }
  }

  function toggle() {
    const next = !on;
    setOn(next);
    try {
      window.localStorage.setItem(KEY, next ? "1" : "0");
    } catch {
      /* ignore */
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      aria-label={on ? "Couper l'ambiance sonore" : "Activer l'ambiance sonore traditionnelle"}
      title={on ? "Ambiance sonore activée" : "Ambiance traditionnelle (optionnelle)"}
      className={`agro-btn-soft w-10 h-10 shrink-0 ${on ? "ring-1 ring-agro-orange/40 text-agro-orange-dark" : ""} ${className}`}
    >
      {on ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 opacity-70" />}
    </button>
  );
}
