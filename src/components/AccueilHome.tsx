"use client";

import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ChevronDown,
  ChevronRight,
  CloudSun,
  Fish,
  Landmark,
  PackageCheck,
  Tractor,
  TrendingUp,
  Truck,
  Wheat,
  type LucideIcon,
} from "lucide-react";
import { MotionFade, MotionItem, MotionStagger } from "@/components/motion";
import { AnnonceCard } from "@/components/AnnonceCard";
import { useAnnoncesQuery } from "@/hooks/use-annonces-query";
import { useBarometre, useMeteoAgricole } from "@/hooks/useAgroData";
import { haptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";

type Pillar = {
  id: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
  iconWrap: string;
  iconColor: string;
};

/** 6 Piliers Métiers — Accueil (Sprint 1). */
const pillars: Pillar[] = [
  {
    id: "productions",
    title: "Productions brutes",
    subtitle: "Céréales, fruits, légumes",
    icon: Wheat,
    iconWrap: "bg-emerald-100",
    iconColor: "text-emerald-800",
  },
  {
    id: "elevage",
    title: "Élevage, Pêche & Pisciculture",
    subtitle: "Bétail, volaille, poissons",
    icon: Fish,
    iconWrap: "bg-amber-100",
    iconColor: "text-amber-800",
  },
  {
    id: "transformes",
    title: "Produits transformés",
    subtitle: "Karité, huiles, farines",
    icon: PackageCheck,
    iconWrap: "bg-blue-100",
    iconColor: "text-blue-800",
  },
  {
    id: "intrants",
    title: "Intrants & Équipement",
    subtitle: "Semences, engrais, machines",
    icon: Tractor,
    iconWrap: "bg-lime-100",
    iconColor: "text-green-800",
  },
  {
    id: "logistique",
    title: "Logistique & Fret",
    subtitle: "Transport, trajets, stockage",
    icon: Truck,
    iconWrap: "bg-orange-100",
    iconColor: "text-orange-800",
  },
  {
    id: "services",
    title: "Services & Foncier",
    subtitle: "Vétos, main-d'œuvre, terres",
    icon: Landmark,
    iconWrap: "bg-purple-100",
    iconColor: "text-purple-800",
  },
];

const softCard =
  "rounded-2xl border border-slate-200/80 bg-white shadow-sm transition-shadow duration-300";

export function AccueilHome() {
  const [baroOpen, setBaroOpen] = useState(false);
  const [meteoOpen, setMeteoOpen] = useState(false);
  const { annonces } = useAnnoncesQuery();
  const { data: meteo, isLoading: meteoLoading } = useMeteoAgricole();
  const { data: barometre } = useBarometre();
  const baroItems = barometre ?? [];
  const baroSummary = baroItems.map((i) => i.label).join(", ");

  const meteoVille = meteo?.region ?? "Bamako";
  const meteoTemperature = meteo ? `${meteo.temperature}°C` : "—";
  const meteoCondition = meteo?.condition ?? "Chargement…";
  const meteoConseil = meteo?.conseil ?? "Chargement du conseil agricole…";

  const featured = useMemo(
    () =>
      [...annonces]
        .filter((a) => a.status !== "vendu")
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 5),
    [annonces],
  );

  const openBarometre = () => {
    haptic(10);
    setBaroOpen(true);
    requestAnimationFrame(() => {
      document.getElementById("barometre-national")?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    });
  };

  return (
    <section className="relative flex min-h-0 w-full flex-1 flex-col bg-transparent max-md:pb-40 max-md:pt-[var(--mobile-header-h)] md:h-screen md:overflow-hidden md:pb-0 md:pt-16">
      {/* Conteneur page — largeur desktop débloquée · mobile inchangé (px-4) */}
      <MotionFade className="relative z-10 mx-auto mt-3 mb-0 flex w-full max-w-[1700px] min-h-0 flex-1 flex-col gap-3 overflow-visible bg-transparent px-4 shadow-none md:mt-2 md:h-full md:gap-3 md:overflow-hidden md:px-8 md:pb-5 lg:px-12">
        {/* 1. Bannière — mobile compact inchangé · desktop type Explorer (texte + image) */}
        <header
          className={cn(
            "relative w-full shrink-0 overflow-hidden rounded-2xl border border-emerald-600/30",
            "bg-gradient-to-r from-emerald-900 via-emerald-800 to-amber-600",
            "p-3 shadow-sm",
            /* Desktop compact : moins de hauteur au-dessus du pli, mobile inchangé */
            "md:mt-2 md:mb-0 md:grid md:h-44 md:grid-cols-5 md:items-stretch md:gap-0 md:p-0 md:shadow-lg md:shadow-emerald-950/20 lg:h-48",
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

          {/* Colonne gauche — textes + CTA */}
          <div className="relative z-10 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 md:col-span-3 md:h-full md:flex-col md:items-start md:justify-center md:gap-3 md:px-8 md:py-6 lg:px-10 lg:py-6">
            <div className="min-w-0 flex-1 md:w-full">
              <h1 className="font-sans text-[15px] font-bold leading-snug tracking-tight text-white hyphens-none sm:text-base md:text-2xl md:leading-tight lg:text-3xl">
                <span className="sm:hidden">Nièta — Le carrefour de l&apos;agrobusiness</span>
                <span className="hidden sm:inline">
                  Nièta Agro — Le carrefour de l&apos;agrobusiness
                </span>
              </h1>
              <p className="mt-1 line-clamp-2 text-[11px] font-medium leading-snug tracking-tight text-white/95 sm:hidden">
                Cultiver, Élever, Réussir — partout au Mali.
              </p>
              <p className="mt-1 hidden text-sm font-medium tracking-tight text-white md:mt-2 md:block md:text-sm md:leading-snug lg:text-base">
                Cultiver, Élever, Réussir — achetez et vendez partout au Mali.
              </p>
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto md:w-full md:flex-row md:flex-wrap md:items-center md:gap-3">
              <button
                type="button"
                onClick={openBarometre}
                className="inline-flex w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2.5 text-xs font-semibold text-emerald-900 shadow-sm transition hover:bg-amber-100 active:scale-[0.98] sm:w-auto sm:py-2 md:w-auto md:gap-2 md:px-5 md:py-2.5 md:text-sm"
              >
                <TrendingUp className="h-3.5 w-3.5 shrink-0 text-emerald-800 md:h-4 md:w-4" strokeWidth={2} aria-hidden />
                Voir les cours
              </button>
              <Link
                to="/explorer"
                className="hidden cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/40 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20 md:inline-flex"
              >
                Découvrir les offres
                <ChevronRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          </div>

          {/* Colonne droite — image panoramique (desktop uniquement) */}
          <div className="relative z-10 hidden overflow-hidden md:col-span-2 md:block md:h-full md:min-h-0">
            <img
              src="/images/banner-explorer.jpg"
              alt="Agrobusiness au Mali"
              width={960}
              height={640}
              decoding="async"
              className="h-full w-full object-cover brightness-[1.04] contrast-[1.06] saturate-[1.1] md:rounded-r-2xl"
            />
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-emerald-900/45 via-transparent to-amber-600/20"
              aria-hidden
            />
          </div>
        </header>

        {/* 2. Grille piliers — mobile 2/3 cols inchangé · desktop 6 cols dès md */}
        <MotionStagger className="grid w-full shrink-0 grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4 md:grid-cols-6 md:gap-3">
          {pillars.map((p) => {
            const Icon = p.icon;
            return (
              <MotionItem key={p.id} className="min-w-0 w-full">
                <Link
                  to="/explorer"
                  search={{ pilier: p.id }}
                  className="group flex h-full min-w-0 w-full cursor-pointer flex-col gap-2 rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-sm transition-all duration-300 hover:border-emerald-600/25 hover:shadow-md md:gap-1.5 md:p-2.5 lg:p-3"
                >
                  <div
                    className={cn(
                      "flex h-9 w-9 items-center justify-center rounded-2xl transition-transform duration-300 group-hover:scale-110 md:h-9 md:w-9",
                      p.iconWrap,
                    )}
                  >
                    <Icon className={cn("h-4 w-4 md:h-4 md:w-4", p.iconColor)} strokeWidth={1.75} aria-hidden />
                  </div>
                  <div className="min-w-0">
                    <p className="font-sans text-[11px] font-bold leading-snug tracking-tight text-slate-900 sm:text-xs md:text-xs lg:text-sm">
                      {p.title}
                    </p>
                    <p className="mt-0.5 text-[10px] font-medium leading-snug tracking-tight text-slate-500 sm:text-[11px] md:line-clamp-1">
                      {p.subtitle}
                    </p>
                  </div>
                </Link>
              </MotionItem>
            );
          })}
        </MotionStagger>

        {/* 3. Baromètre + Météo — mobile 1 col inchangé · desktop 2 cols */}
        <div className="grid w-full shrink-0 grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
          <section id="barometre-national" className={cn(softCard, "min-w-0 overflow-hidden")}>
            <button
              type="button"
              aria-expanded={baroOpen}
              onClick={() => {
                haptic(8);
                setBaroOpen((v) => !v);
              }}
              className="flex w-full cursor-pointer items-center gap-2 px-3 py-3 text-left md:cursor-default md:pointer-events-none md:px-4 md:py-2.5"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10">
                <TrendingUp className="h-4 w-4 text-emerald-600" strokeWidth={2} aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold tracking-tight text-slate-900">
                  Baromètre National
                </p>
                <p className="truncate text-[11px] font-medium text-slate-500 md:hidden">
                  {baroSummary} · Indicatif
                </p>
                <p className="mt-0.5 hidden text-[11px] font-medium text-amber-800/80 md:block">
                  Au kilo · FCFA · Indicatif
                </p>
              </div>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 md:hidden",
                  baroOpen && "rotate-180",
                )}
                aria-hidden
              />
            </button>

            <div className={cn("border-t border-slate-100 px-3 pb-3 md:block md:px-4 md:pb-3", baroOpen ? "block" : "hidden")}>
              <ul className="flex flex-col">
                {baroItems.map((item) => (
                  <li
                    key={item.key}
                    className="flex items-center justify-between gap-3 border-b border-slate-100/90 py-2 last:border-none md:py-1.5"
                  >
                    <div className="min-w-0 shrink overflow-hidden pr-2">
                      <p className="truncate text-sm font-semibold tracking-tight text-slate-800">
                        {item.label}
                      </p>
                      <p className="truncate text-xs font-medium text-amber-700/80">{item.region}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-sm font-bold tabular-nums text-emerald-900">
                        {item.price}
                      </span>
                      <span
                        className={cn(
                          "rounded-lg px-2 py-0.5 text-xs font-bold",
                          item.hausse
                            ? "bg-emerald-500/15 text-emerald-700"
                            : "bg-rose-500/10 text-rose-600",
                        )}
                      >
                        {item.evolution}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className={cn(softCard, "min-w-0 overflow-hidden")}>
            <button
              type="button"
              aria-expanded={meteoOpen}
              onClick={() => {
                haptic(8);
                setMeteoOpen((v) => !v);
              }}
              className="flex w-full cursor-pointer items-center gap-2 px-3 py-3 text-left md:cursor-default md:pointer-events-none md:px-4 md:py-2.5"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/10">
                <CloudSun className="h-4 w-4 text-amber-600" strokeWidth={2} aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold tracking-tight text-slate-900">
                  Météo Agricole
                </p>
                <p className="truncate text-[11px] font-medium text-slate-500 md:hidden">
                  {meteoLoading ? (
                    <span className="inline-block h-3 w-24 animate-pulse rounded bg-slate-200 align-middle" />
                  ) : (
                    <>
                      {meteoVille} {meteoTemperature} · Réel
                    </>
                  )}
                </p>
                <p className="mt-0.5 hidden text-[11px] font-medium text-emerald-700 md:block">
                  Indicatif
                </p>
              </div>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 md:hidden",
                  meteoOpen && "rotate-180",
                )}
                aria-hidden
              />
            </button>

            <div className={cn("border-t border-slate-100 px-3 pb-3 md:block md:px-4 md:pb-3", meteoOpen ? "block" : "hidden")}>
              {/* Même densité que le Baromètre : 3 rangées */}
              <ul className="flex flex-col">
                <li className="flex items-center justify-between gap-3 border-b border-slate-100/90 py-2 md:py-1.5">
                  <div className="min-w-0 shrink overflow-hidden pr-2">
                    {meteoLoading ? (
                      <>
                        <span className="block h-4 w-20 animate-pulse rounded bg-slate-200" />
                        <span className="mt-1 block h-3 w-28 animate-pulse rounded bg-slate-100" />
                      </>
                    ) : (
                      <>
                        <p className="truncate text-sm font-semibold tracking-tight text-slate-800">
                          {meteoVille}
                        </p>
                        <p className="truncate text-xs font-medium text-slate-500">
                          {meteoCondition}
                        </p>
                      </>
                    )}
                  </div>
                  {meteoLoading ? (
                    <span className="h-4 w-10 shrink-0 animate-pulse rounded bg-slate-200" />
                  ) : (
                    <span className="shrink-0 text-sm font-bold tabular-nums text-emerald-900">
                      {meteoTemperature}
                    </span>
                  )}
                </li>
                <li className="border-b border-slate-100/90 py-2 md:py-1.5">
                  {meteoLoading ? (
                    <span className="block h-3 w-full animate-pulse rounded bg-slate-100" />
                  ) : (
                    <p className="line-clamp-2 text-xs font-medium leading-snug text-emerald-950">
                      <span className="font-bold text-amber-800">Conseil — </span>
                      {meteoConseil}
                    </p>
                  )}
                </li>
                <li className="py-2 md:py-1.5">
                  <Link
                    to="/meteo"
                    className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 transition-colors hover:text-emerald-800"
                  >
                    Prévisions sur 7 jours <ChevronRight className="h-3.5 w-3.5" aria-hidden />
                  </Link>
                </li>
              </ul>
            </div>
          </section>
        </div>

        {/* 4. Dernières offres — desktop uniquement (habite le bas de page PC) */}
        <section className="mt-0 hidden min-h-0 w-full md:mt-0 md:flex md:flex-1 md:flex-col md:overflow-hidden">
          <div className="mb-2 flex shrink-0 items-end justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-slate-900 lg:text-lg">
                Annonces à la une
              </h2>
              <p className="mt-0.5 text-xs font-medium text-slate-500 lg:text-sm">
                Dernières offres publiées sur Nièta Agro
              </p>
            </div>
            <Link
              to="/explorer"
              className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-emerald-700 transition-colors hover:text-emerald-800"
            >
              Voir tout <ChevronRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          {featured.length > 0 ? (
            <MotionStagger className="grid min-h-0 w-full flex-1 grid-cols-1 items-stretch gap-4 md:grid-cols-5">
              {featured.map((a) => (
                <MotionItem key={a.id} className="flex min-h-0 min-w-0 w-full flex-col">
                  <AnnonceCard annonce={a} compact featured />
                </MotionItem>
              ))}
            </MotionStagger>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-200/80 bg-white px-6 py-6 text-center">
              <p className="text-sm font-semibold text-slate-600">Aucune annonce récente pour le moment.</p>
              <Link
                to="/explorer"
                className="mt-3 inline-flex text-sm font-bold text-emerald-700 hover:text-emerald-800"
              >
                Explorer le marché
              </Link>
            </div>
          )}
        </section>
      </MotionFade>
    </section>
  );
}
