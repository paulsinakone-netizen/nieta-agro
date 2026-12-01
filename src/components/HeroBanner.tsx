import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Props = {
  children: ReactNode;
  className?: string;
  /** Chemin public de la photo (défaut : marque agrobusiness). */
  imageSrc?: string;
  imageAlt?: string;
};

/**
 * Hero Accueil — layout asymétrique 2 colonnes (texte | photo).
 * Vite/TanStack : balise <img> (pas de next/image).
 */
export function HeroBanner({
  children,
  className,
  imageSrc = "/images/hero-mali.jpg",
  imageAlt = "Agrobusiness au Mali — marchés et productions locales",
}: Props) {
  return (
    <header
      className={cn(
        "relative mb-4 grid w-full shrink-0 grid-cols-1 items-start gap-4 overflow-hidden rounded-2xl",
        "border border-emerald-600/30 bg-gradient-to-r from-emerald-900 via-emerald-800 to-amber-600",
        "p-4 shadow-sm md:gap-6 md:p-5 lg:grid-cols-2 lg:items-stretch",
        className,
      )}
    >
      <div
        className="pointer-events-none absolute -left-10 -top-12 h-40 w-40 rounded-full bg-amber-300/20 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -bottom-14 -right-8 h-48 w-48 rounded-full bg-emerald-400/20 blur-3xl"
        aria-hidden
      />
      {/* Colonne gauche — textes & CTA (jamais compressée / coupée) */}
      <div className="relative z-10 flex min-w-0 flex-col justify-center gap-3 overflow-visible text-white">
        {children}
      </div>

      {/* Colonne droite — photo de marque */}
      <div className="relative z-10 w-full overflow-hidden rounded-xl shadow-lg ring-1 ring-white/15 lg:min-h-[180px]">
        <img
          src={imageSrc}
          alt={imageAlt}
          width={960}
          height={640}
          decoding="async"
          className="h-36 w-full rounded-xl object-cover brightness-[1.04] contrast-[1.06] saturate-[1.1] md:h-44 lg:absolute lg:inset-0 lg:h-full"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-emerald-900/35 via-transparent to-amber-600/20"
          aria-hidden
        />
      </div>
    </header>
  );
}
