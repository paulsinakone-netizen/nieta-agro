import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Props = {
  title: string;
  subtitle?: string;
  children?: ReactNode;
  className?: string;
};

/**
 * Bannière fine des pages de listing / catégories (hors accueil).
 * Dégradé vert forêt → ocre terre, hauteur contenue.
 */
export function PageListingBanner({ title, subtitle, children, className }: Props) {
  return (
    <header
      className={cn(
        "relative mb-5 overflow-hidden rounded-2xl",
        "h-40 md:h-44",
        "bg-gradient-to-br from-emerald-900 via-emerald-800 to-amber-800",
        className,
      )}
    >
      <div
        className="absolute inset-0 opacity-[0.12] pointer-events-none"
        style={{
          backgroundImage:
            "radial-gradient(circle at 20% 30%, rgba(255,255,255,0.35) 0 2px, transparent 3px), radial-gradient(circle at 80% 70%, rgba(255,255,255,0.25) 0 1.5px, transparent 3px)",
          backgroundSize: "28px 28px, 22px 22px",
        }}
        aria-hidden
      />
      <div className="relative h-full w-full px-6 lg:px-8 flex flex-col justify-center gap-3 py-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight drop-shadow-sm">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-0.5 text-xs sm:text-sm font-medium text-emerald-50/90">
              {subtitle}
            </p>
          ) : null}
        </div>
        {children ? <div className="mx-auto w-full max-w-2xl">{children}</div> : null}
      </div>
    </header>
  );
}
