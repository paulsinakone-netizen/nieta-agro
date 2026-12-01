"use client";

import { cn } from "@/lib/utils";

type SkeletonProps = {
  className?: string;
};

/**
 * COMPOSANT DE SKELETON SCREEN ULTRA-PREMIUM (Norme 2026)
 * - Remplace les spinners classiques par une pulsation douce.
 * - Teinte vert clair douce (#f0fdf4) selon la charte Nièta Agro.
 */
export function AgroSkeleton({ className }: SkeletonProps) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-xl bg-emerald-500/5 dark:bg-white/5 border border-emerald-500/10 dark:border-white/5",
        className
      )}
    />
  );
}

/**
 * SKELETON DÉDIÉ POUR LE BLOC BAROMÈTRE DES PRIX
 * - Permet un alignement Pixel-Perfect parfait même pendant le chargement.
 */
export function BarometreSkeleton() {
  return (
    <div className="p-5 bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-white/5 rounded-2xl space-y-4 w-full">
      <div className="flex justify-between items-center">
        <AgroSkeleton className="w-32 h-5" />
        <AgroSkeleton className="w-16 h-4" />
      </div>
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex justify-between items-center py-1">
            <div className="space-y-1">
              <AgroSkeleton className="w-20 h-4" />
              <AgroSkeleton className="w-12 h-3" />
            </div>
            <div className="flex gap-2">
              <AgroSkeleton className="w-16 h-5" />
              <AgroSkeleton className="w-10 h-5" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
