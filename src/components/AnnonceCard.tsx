"use client";

import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Heart, MapPin, Clock, ShieldCheck } from "lucide-react";
import { haptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { categoriesLabels, formatFCFA, useStore, type Annonce } from "@/lib/store";
import { toggleFavoriPersist } from "@/lib/favorites";
import { resolveVendeurBadge } from "@/lib/vendeur-badge";

const FALLBACK_IMG =
  "https://images.unsplash.com/photo-1500595046743-cd271d694d30?w=800&q=80&auto=format&fit=crop";

const CATEGORY_BADGE: Record<string, string> = {
  cereales: "Cultures",
  legumes: "Cultures",
  fruits: "Cultures",
  tubercules: "Cultures",
  semences: "Cultures",
  betail: "Élevage",
  volaille: "Élevage",
  animaux: "Élevage",
  pisciculture: "Élevage",
  miel: "Élevage",
  engrais: "Intrants",
  pesticides: "Intrants",
  outillage: "Intrants",
  materiel: "Intrants",
  huiles: "Transformés",
  farines: "Transformés",
  jus: "Transformés",
  camions: "Logistique",
  stockage: "Logistique",
  transport: "Logistique",
  veterinaires: "Services",
  maindoeuvre: "Services",
  foncier: "Services",
  autre: "Marché",
};

function relativeTime(ts: number): string {
  const m = Math.floor((Date.now() - ts) / 60_000);
  if (m < 1) return "À l'instant";
  if (m < 60) return `il y a ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.floor(h / 24);
  if (d === 1) return "Hier";
  if (d < 7) return `il y a ${d} j`;
  return new Date(ts).toLocaleDateString("fr-FR");
}

function cardImage(photo?: string) {
  if (photo && (photo.startsWith("http") || photo.startsWith("blob:") || photo.startsWith("/"))) {
    return photo;
  }
  return FALLBACK_IMG;
}

export function AnnonceCard({
  annonce,
  compact = false,
  featured = false,
}: {
  annonce: Annonce;
  /** Accueil / Explorer desktop : carte plus basse pour tenir le viewport. */
  compact?: boolean;
  /** Accueil « à la une » : image plus haute, remplit la hauteur restante (desktop). */
  featured?: boolean;
}) {
  const isFav = useStore((s) => s.favoris.has(annonce.id));
  const vendeurBadge = resolveVendeurBadge(annonce);

  const handleCardClick = () => {
    try {
      haptic("light");
    } catch {
      /* ignore */
    }
  };

  const toggleFav = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      haptic("light");
    } catch {
      /* ignore */
    }
    void toggleFavoriPersist(annonce.id);
  };

  const category =
    CATEGORY_BADGE[annonce.categorie] ?? categoriesLabels[annonce.categorie] ?? "Marché";
  const location = [annonce.ville, annonce.region].filter(Boolean).join(" · ") || "Mali";

  return (
    <Link
      to="/annonce/$id"
      params={{ id: annonce.id }}
      className="block h-full min-h-0 cursor-pointer"
      onClick={handleCardClick}
    >
      <motion.article
        whileHover={{ y: compact || featured ? -2 : -4 }}
        whileTap={{ scale: 0.99 }}
        transition={{ type: "spring", stiffness: 300, damping: 25 }}
        className={cn(
          "group flex h-full min-h-0 flex-col overflow-hidden bg-white dark:bg-zinc-900",
          "rounded-2xl border border-slate-200/80 dark:border-white/10",
          "shadow-[0_6px_20px_-10px_rgba(15,23,42,0.12)]",
          "ring-1 ring-transparent transition-all duration-300",
          "hover:border-emerald-600/25 hover:shadow-[0_12px_28px_-14px_rgba(16,185,129,0.22)] hover:ring-emerald-600/10",
        )}
      >
        {/* IMAGE — badge vendeur + TOP / Urgent */}
        <div
          className={cn(
            "relative w-full overflow-hidden rounded-t-2xl bg-slate-100 dark:bg-zinc-800",
            featured
              ? "h-48 shrink-0 md:h-auto md:min-h-[13rem] md:max-h-64 md:flex-1 md:shrink"
              : compact
                ? "h-48 shrink-0 md:h-44"
                : "h-48 shrink-0 sm:h-52",
          )}
        >
          <img
            src={cardImage(annonce.photo)}
            alt=""
            className="h-full w-full object-cover brightness-[1.02] contrast-[1.04] saturate-[1.06] transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            loading="lazy"
          />
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/10"
            aria-hidden
          />

          <div className="absolute left-3 top-3 flex max-w-[75%] flex-wrap items-center gap-1.5">
            <span
              className={cn(
                "rounded-lg px-2 py-1 text-[10px] font-black uppercase tracking-wider shadow-sm backdrop-blur-sm",
                vendeurBadge.className,
              )}
            >
              {vendeurBadge.label}
            </span>
            {annonce.top && (
              <span className="rounded-lg bg-amber-500/95 px-2 py-1 text-[10px] font-black uppercase tracking-wider text-white shadow-sm backdrop-blur-sm">
                TOP
              </span>
            )}
            {annonce.urgent && (
              <span className="rounded-lg bg-rose-500/95 px-2 py-1 text-[10px] font-black uppercase tracking-wider text-white shadow-sm backdrop-blur-sm">
                Urgent
              </span>
            )}
          </div>

          <button
            type="button"
            aria-label={isFav ? "Retirer des favoris" : "Ajouter aux favoris"}
            onClick={toggleFav}
            className="absolute right-3 top-3 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/60 bg-white/90 text-slate-500 shadow-sm backdrop-blur-md transition-colors duration-200 hover:bg-white hover:text-rose-500"
          >
            <Heart
              className={cn("h-4 w-4", isFav && "fill-rose-500 text-rose-500")}
              strokeWidth={2}
            />
          </button>

          <div className="absolute inset-x-0 bottom-0 px-3 pb-3 pt-10">
            <span className="inline-flex rounded-xl border border-white/50 bg-white/95 px-2.5 py-1 text-xs font-black tabular-nums tracking-tight text-[#10b981] shadow-sm backdrop-blur-md">
              {formatFCFA(annonce.prix)}
            </span>
          </div>
        </div>

        {/* TEXTE — strictement sous l'image */}
        <div
          className={cn(
            "flex flex-col gap-1.5 bg-white dark:bg-zinc-900",
            featured
              ? "shrink-0 p-3"
              : compact
                ? "flex-1 p-3"
                : "flex-1 gap-2 p-4",
          )}
        >
          <div className="flex items-start justify-between gap-2">
            <h4
              className={cn(
                "font-sans font-bold leading-snug tracking-tight text-slate-900 dark:text-zinc-100",
                featured || compact
                  ? "line-clamp-1 text-xs md:line-clamp-2 md:text-sm"
                  : "line-clamp-2 text-sm",
              )}
            >
              {annonce.titre}
            </h4>
            {annonce.verified && (
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-[#10b981]"
                aria-label="Vendeur vérifié"
              />
            )}
          </div>

          <div className="flex items-baseline justify-between gap-2">
            <span className="font-sans text-base font-black tracking-tight text-[#10b981]">
              {formatFCFA(annonce.prix)}
            </span>
            <span className="rounded-lg bg-emerald-50 px-2 py-0.5 text-[10px] font-bold tracking-tight text-emerald-800 ring-1 ring-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-200 dark:ring-emerald-900/50">
              {category}
            </span>
          </div>
          {annonce.quantite && (
            <span className="-mt-1 text-[10px] font-bold uppercase tracking-wide text-slate-400 dark:text-zinc-500">
              {annonce.quantite}
            </span>
          )}

          <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] font-semibold text-slate-500 dark:border-white/5 dark:text-zinc-500">
            <div className="flex min-w-0 items-center gap-1">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-700/70" />
              <span className="truncate">{location}</span>
            </div>
            <div className="flex shrink-0 items-center gap-1 pl-2">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              <span>{relativeTime(annonce.createdAt)}</span>
            </div>
          </div>
        </div>
      </motion.article>
    </Link>
  );
}

export default AnnonceCard;
