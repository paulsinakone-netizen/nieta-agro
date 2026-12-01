import type { CSSProperties } from "react";

/** Os de squelette — vert clair discret (charte), jamais un panneau plein écran. */
export function Skeleton({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return (
    <div
      className={`animate-pulse rounded-2xl bg-[#f0fdf4] ${className}`}
      style={style}
      aria-hidden="true"
    />
  );
}

/** Carte d'annonce squelette — dimensions alignées sur AnnonceCard. */
export function AnnonceCardSkeleton() {
  return (
    <div className="agro-card overflow-hidden bg-white dark:bg-black">
      <Skeleton className="aspect-[16/9] md:aspect-[4/3] w-full !rounded-none" />
      <div className="space-y-2 p-3">
        <Skeleton className="h-4 w-[78%]" />
        <Skeleton className="h-5 w-[42%]" />
        <Skeleton className="h-3 w-[55%]" />
        <div className="grid grid-cols-2 gap-2 pt-1">
          <Skeleton className="h-9 !rounded-lg" />
          <Skeleton className="h-9 !rounded-lg" />
        </div>
      </div>
    </div>
  );
}

/** Grille de squelettes pour la page Explorer. */
export function AnnonceGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 lg:gap-6 xl:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <AnnonceCardSkeleton key={i} />
      ))}
    </div>
  );
}

/** Squelette d'une ligne d'annonce vendeur. */
export function ProfilAnnonceSkeleton() {
  return (
    <div className="agro-card overflow-hidden">
      <div className="flex gap-3 p-3">
        <Skeleton className="h-20 w-20 shrink-0 !rounded-2xl" />
        <div className="flex-1 space-y-2 py-1">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-5 w-1/3" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-px border-t border-border bg-border">
        <Skeleton className="h-11 !rounded-none" />
        <Skeleton className="h-11 !rounded-none" />
        <Skeleton className="h-11 !rounded-none" />
      </div>
    </div>
  );
}

/** Grille de squelettes hub vendeur. */
export function MesAnnoncesSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <ProfilAnnonceSkeleton key={i} />
      ))}
    </div>
  );
}

/** Squelette du bloc d'en-tête du profil. */
export function ProfilHeaderSkeleton() {
  return (
    <div className="agro-section mb-4">
      <div className="flex items-center gap-4">
        <Skeleton className="h-16 w-16 !rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-3 w-1/3" />
          <Skeleton className="h-3 w-2/3" />
        </div>
      </div>
    </div>
  );
}

/** Bandeau stats squelette. */
export function StatsRowSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="space-y-2 rounded-2xl border border-border bg-card p-3">
          <Skeleton className="h-3 w-14" />
          <Skeleton className="h-6 w-10" />
        </div>
      ))}
    </div>
  );
}

/** Ligne de conversation messagerie — fond blanc (comme les vraies rows). */
export function ConversationRowSkeleton() {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-100 bg-white p-3 md:border-0 md:bg-transparent">
      <Skeleton className="h-12 w-12 shrink-0 !rounded-full" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-2/5" />
        <Skeleton className="h-3 w-3/5" />
        <Skeleton className="h-3 w-4/5" />
      </div>
    </div>
  );
}

/** Ligne notification. */
export function NotificationRowSkeleton() {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-border bg-white p-4">
      <Skeleton className="h-10 w-10 shrink-0 !rounded-full" />
      <div className="flex-1 space-y-2 py-1">
        <Skeleton className="h-4 w-3/5" />
        <Skeleton className="h-3 w-4/5" />
        <Skeleton className="h-3 w-1/4" />
      </div>
    </div>
  );
}

export function NotificationListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: count }).map((_, i) => (
        <NotificationRowSkeleton key={i} />
      ))}
    </div>
  );
}
