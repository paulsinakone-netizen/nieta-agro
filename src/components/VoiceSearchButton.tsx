import { useEffect, useRef, useState } from "react";
import { Mic } from "lucide-react";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptics";
import { errorToast } from "@/lib/feedback";

type SpeechRec = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: ((ev?: { error?: string }) => void) | null;
  onend: (() => void) | null;
};

function getSpeechRecognition(): (new () => SpeechRec) | null {
  if (typeof window === "undefined") return null;
  const w = window as Window & {
    SpeechRecognition?: new () => SpeechRec;
    webkitSpeechRecognition?: new () => SpeechRec;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

type Props = {
  onResult: (transcript: string) => void;
  className?: string;
};

/**
 * Micro de recherche vocale — pulse vert pendant l’écoute.
 * SpeechRecognition uniquement (plus de faux résultat « sacs de mil »).
 */
export function VoiceSearchButton({ onResult, className }: Props) {
  const [listening, setListening] = useState(false);
  const recRef = useRef<SpeechRec | null>(null);
  const gotResultRef = useRef(false);

  useEffect(() => {
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        /* ignore */
      }
    };
  }, []);

  const stopListening = () => {
    setListening(false);
    try {
      recRef.current?.stop();
    } catch {
      /* ignore */
    }
    recRef.current = null;
  };

  const start = () => {
    if (listening) {
      stopListening();
      return;
    }

    try {
      haptic(12);
    } catch {
      /* ignore */
    }

    const Ctor = getSpeechRecognition();
    if (!Ctor || (typeof window !== "undefined" && window.isSecureContext === false)) {
      errorToast(
        "Recherche vocale",
        "Indisponible en HTTP local. Autorisez le micro sur HTTPS, ou tapez votre recherche.",
      );
      return;
    }

    const rec = new Ctor();
    rec.lang = "fr-FR";
    rec.continuous = false;
    rec.interimResults = false;
    gotResultRef.current = false;

    rec.onresult = (ev) => {
      const text = ev.results?.[0]?.[0]?.transcript?.trim();
      if (text) {
        gotResultRef.current = true;
        onResult(text);
      }
      stopListening();
    };

    rec.onerror = (ev) => {
      const code = ev?.error ?? "";
      stopListening();
      if (code === "aborted") return;
      if (code === "no-speech") {
        errorToast("Micro", "Aucune parole détectée. Réessayez en parlant clairement.");
        return;
      }
      if (code === "not-allowed" || code === "service-not-allowed") {
        errorToast("Micro", "Autorisez l'accès au microphone dans le navigateur.");
        return;
      }
      errorToast("Recherche vocale", "Écoute impossible. Tapez votre recherche.");
    };

    rec.onend = () => {
      setListening(false);
      if (!gotResultRef.current && recRef.current) {
        /* fin normale sans résultat déjà gérée par onerror / onresult */
      }
      recRef.current = null;
    };

    recRef.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch {
      stopListening();
      errorToast("Recherche vocale", "Impossible de démarrer le micro. Tapez votre recherche.");
    }
  };

  return (
    <button
      type="button"
      onClick={start}
      aria-label={listening ? "Arrêter la recherche vocale" : "Recherche vocale"}
      aria-pressed={listening}
      className={cn(
        "relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-emerald-50 hover:text-emerald-600",
        listening && "text-emerald-600",
        className,
      )}
    >
      {listening && (
        <>
          <span className="pointer-events-none absolute inset-0 animate-ping rounded-full bg-emerald-500/35" />
          <span className="pointer-events-none absolute -inset-1 animate-pulse rounded-full ring-2 ring-emerald-500/50" />
        </>
      )}
      <Mic className={cn("relative h-5 w-5", listening && "scale-110")} strokeWidth={2} />
    </button>
  );
}
