import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

/** Identifiant partagé carte → fiche détail (Framer Motion layoutId). */
export function annoncePhotoLayoutId(id: string) {
  return `annonce-photo-${id}`;
}

/** Image d'annonce : lazy + blur-up + shared element optionnel. */
export function ProgressiveImage({
  src,
  alt,
  className = "",
  imgClassName = "",
  layoutId,
}: {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  /** Active la transition continue vers la fiche détail. */
  layoutId?: string;
}) {
  const [loaded, setLoaded] = useState(false);
  const reduce = useReducedMotion();

  const imgProps = {
    src,
    alt,
    loading: "lazy" as const,
    decoding: "async" as const,
    fetchPriority: "low" as const,
    onLoad: () => setLoaded(true),
    onError: () => setLoaded(true),
    className: `img-progressive w-full h-full object-cover ${loaded ? "is-loaded" : ""} ${imgClassName}`,
  };

  return (
    <div className={`relative overflow-hidden bg-slate-100 dark:bg-zinc-900 ${className}`}>
      {!loaded && <div className="absolute inset-0 shimmer dark:opacity-40" aria-hidden="true" />}
      {layoutId && !reduce ? (
        <motion.img
          layoutId={layoutId}
          transition={{ type: "spring", stiffness: 340, damping: 34 }}
          style={{ borderRadius: 0 }}
          {...imgProps}
        />
      ) : (
        <img {...imgProps} />
      )}
    </div>
  );
}
