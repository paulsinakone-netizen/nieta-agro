import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { startTransition, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import { Search, SlidersHorizontal, Zap, X, ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import {
  categoriesLabels,
  LIVESTOCK_CATEGORIES,
  sexeLabels,
  ageLabels,
  type Sexe,
  type AgeGroup,
} from "@/lib/store";
import AnnonceCard from "@/components/AnnonceCard";
import { AnnonceGridSkeleton } from "@/components/Skeleton";
import { MALI_REGIONS, resolveFilterRegionLabel, regionSlug } from "@/lib/mali-regions";
import { EmptyState } from "@/components/EmptyState";
import MaliRegionMap from "@/components/MaliRegionMap";
import { MotionItem, MotionStagger } from "@/components/motion";
import { VoiceSearchButton } from "@/components/VoiceSearchButton";
import { useAnnoncesQuery } from "@/hooks/use-annonces-query";
import { MarketReelsStrip } from "@/components/MarketReelsStrip";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/explorer")({
  component: Explorer,
  validateSearch: z.object({
    cat: z.string().optional(),
    pilier: z.string().optional(),
  }),
  head: () => ({ meta: [{ title: "Explorer le marché — Nièta Agro" }] }),
});

type PillarSub = { key: string; label: string };

/** Sous-filtres quand aucun pilier n’est actif. */
const DEFAULT_SUBFILTERS: PillarSub[] = [
  { key: "all", label: "Tous" },
  { key: "urgent", label: "Urgent" },
  { key: "top", label: "TOP" },
];

/** Sous-filtres dynamiques par pilier (barre du bas). */
const PILLAR_SUBFILTERS: Record<string, PillarSub[]> = {
  productions: [
    { key: "all", label: "Tous" },
    { key: "cereales", label: "Céréales" },
    { key: "legumes", label: "Légumes" },
    { key: "fruits", label: "Fruits" },
    { key: "tubercules", label: "Tubercules" },
  ],
  elevage: [
    { key: "all", label: "Tous" },
    { key: "betail", label: "Bétail / Chevaux" },
    { key: "volaille", label: "Volaille / Canards" },
    { key: "pisciculture", label: "Pisciculture / Pêche" },
    { key: "miel", label: "Miel / Apiculture" },
  ],
  transformes: [
    { key: "all", label: "Tous" },
    { key: "huiles", label: "Huiles / Beurre" },
    { key: "farines", label: "Farines / Séchage" },
    { key: "jus", label: "Jus / Boissons" },
  ],
  intrants: [
    { key: "all", label: "Tous" },
    { key: "semences", label: "Semences" },
    { key: "engrais", label: "Engrais" },
    { key: "pesticides", label: "Pesticides" },
    { key: "outillage", label: "Outillage" },
  ],
  logistique: [
    { key: "all", label: "Tous" },
    { key: "camions", label: "Camions / Fret" },
    { key: "stockage", label: "Stockage / Magasins" },
  ],
  services: [
    { key: "all", label: "Tous" },
    { key: "veterinaires", label: "Vétérinaires" },
    { key: "maindoeuvre", label: "Main-d'œuvre" },
    { key: "foncier", label: "Foncier / Terres" },
  ],
};

/** Alias catégories legacy → clé filtre (annonces DB / démo anciennes). */
const CAT_ALIASES: Record<string, string[]> = {
  outillage: ["outillage", "materiel"],
  camions: ["camions", "transport"],
  stockage: ["stockage"],
  huiles: ["huiles"],
  farines: ["farines"],
  jus: ["jus"],
  veterinaires: ["veterinaires"],
  maindoeuvre: ["maindoeuvre"],
  foncier: ["foncier"],
};

function expandFilterKeys(keys: string[]): string[] {
  const out = new Set<string>();
  for (const k of keys) {
    const aliases = CAT_ALIASES[k];
    if (aliases) aliases.forEach((a) => out.add(a));
    else out.add(k);
  }
  return [...out];
}

function matchesCatFilter(annonceCat: string, filterKey: string): boolean {
  return expandFilterKeys([filterKey]).includes(annonceCat);
}

/** Catégories comprises dans le filtre « Tous » d’un pilier. */
const PILLAR_CATEGORIES: Record<string, string[]> = Object.fromEntries(
  Object.entries(PILLAR_SUBFILTERS).map(([id, subs]) => [
    id,
    expandFilterKeys(subs.filter((s) => s.key !== "all").map((s) => s.key)),
  ]),
);

const EXPLORER_PILLARS: { id: string; label: string }[] = [
  { id: "productions", label: "Productions brutes" },
  { id: "elevage", label: "Élevage & Pêche" },
  { id: "transformes", label: "Transformés" },
  { id: "intrants", label: "Intrants" },
  { id: "logistique", label: "Logistique" },
  { id: "services", label: "Services" },
];

const scrollHide =
  "flex w-full flex-nowrap gap-2 overflow-x-auto whitespace-nowrap py-1 [-webkit-overflow-scrolling:touch] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

const REGIONS = MALI_REGIONS;
const LIST_PAGE_SIZE = 12;

function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (p: number) => void;
}) {
  const go = (p: number) => onChange(Math.min(totalPages, Math.max(1, p)));

  const pages = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const items: (number | "…")[] = [1];
    if (page > 3) items.push("…");
    for (let p = Math.max(2, page - 1); p <= Math.min(totalPages - 1, page + 1); p++) {
      items.push(p);
    }
    if (page < totalPages - 2) items.push("…");
    items.push(totalPages);
    return items;
  }, [page, totalPages]);

  return (
    <div className="flex items-center justify-center gap-1.5 mt-6">
      <button
        type="button"
        onClick={() => go(page - 1)}
        disabled={page === 1}
        aria-label="Page précédente"
        className="flex items-center justify-center w-10 h-10 rounded-full bg-card border border-border text-foreground shadow-[var(--elev-0)] disabled:opacity-40 disabled:pointer-events-none active:scale-95 transition-colors hover:border-agro-green/40"
      >
        <ChevronLeft className="w-4 h-4" strokeWidth={2} />
      </button>
      {pages.map((p, i) =>
        p === "…" ? (
          <span key={`e${i}`} className="w-8 text-center text-xs text-muted-foreground">
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            onClick={() => go(p)}
            className={`min-w-10 h-10 px-3 rounded-full text-sm font-semibold border transition-colors ${
              p === page
                ? "bg-agro-green text-white border-agro-green shadow-[var(--elev-0)]"
                : "bg-card text-foreground border-border hover:border-agro-green/40"
            }`}
          >
            {p}
          </button>
        ),
      )}
      <button
        type="button"
        onClick={() => go(page + 1)}
        disabled={page === totalPages}
        aria-label="Page suivante"
        className="flex items-center justify-center w-10 h-10 rounded-full bg-card border border-border text-foreground shadow-[var(--elev-0)] disabled:opacity-40 disabled:pointer-events-none active:scale-95 transition-colors hover:border-agro-green/40"
      >
        <ChevronRight className="w-4 h-4" strokeWidth={2} />
      </button>
    </div>
  );
}

function Explorer() {
  const navigate = useNavigate();
  const { cat: initialCat, pilier: initialPilier } = Route.useSearch();
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<string>(initialCat ?? "all");
  const [pilier, setPilier] = useState<string>(initialPilier ?? "");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [race, setRace] = useState("");
  const [sexe, setSexe] = useState<Sexe | "">("");
  const [age, setAge] = useState<AgeGroup | "">("");
  const [region, setRegion] = useState<string>("");
  const [priceMin, setPriceMin] = useState<string>("");
  const [priceMax, setPriceMax] = useState<string>("");
  const [page, setPage] = useState(1);
  const { annonces, loaded, showSkeleton } = useAnnoncesQuery();
  const deferredRegion = useDeferredValue(region);
  const deferredQuery = useDeferredValue(query);
  const feedScrollRef = useRef<HTMLDivElement>(null);
  const listingsTopRef = useRef<HTMLDivElement>(null);
  const [feedContinues, setFeedContinues] = useState(false);
  const pageScrollReady = useRef(false);

  const updateFeedScrollCue = () => {
    if (typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches) {
      const main = document.querySelector("[data-app-scroll]");
      if (main instanceof HTMLElement) {
        setFeedContinues(main.scrollHeight - main.scrollTop - main.clientHeight > 64);
        return;
      }
    }
    const el = feedScrollRef.current;
    if (!el) {
      setFeedContinues(false);
      return;
    }
    setFeedContinues(el.scrollHeight - el.scrollTop - el.clientHeight > 64);
  };

  const scrollFeedToListings = () => {
    const target = listingsTopRef.current;
    if (!target) return;
    const stickyOffset = 52;
    if (typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches) {
      const main = document.querySelector("[data-app-scroll]");
      if (main instanceof HTMLElement) {
        const top =
          target.getBoundingClientRect().top +
          main.scrollTop -
          main.getBoundingClientRect().top -
          stickyOffset;
        main.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
        return;
      }
    }
    const scroller = feedScrollRef.current;
    if (!scroller) return;
    scroller.scrollTo({
      top: Math.max(0, target.offsetTop - stickyOffset),
      behavior: "smooth",
    });
  };

  useEffect(() => {
    if (initialCat) {
      setCat(initialCat);
      setPilier("");
    }
  }, [initialCat]);

  useEffect(() => {
    if (initialPilier) {
      setPilier(initialPilier);
      setCat("all");
    }
  }, [initialPilier]);

  useEffect(() => {
    try {
      const pref = sessionStorage.getItem("agroconnect.explorer_region");
      if (pref) {
        startTransition(() => {
          setRegion(resolveFilterRegionLabel(pref));
          setCat("all");
          setShowAdvanced(true);
        });
        sessionStorage.removeItem("agroconnect.explorer_region");
      }
      const q = sessionStorage.getItem("agroconnect.explorer_query");
      if (q) {
        startTransition(() => setQuery(q));
        sessionStorage.removeItem("agroconnect.explorer_query");
      }
    } catch {
      /* ignore */
    }
  }, []);

  const livestockActive =
    LIVESTOCK_CATEGORIES.has(cat) || (pilier === "elevage" && (cat === "all" || LIVESTOCK_CATEGORIES.has(cat)));
  const showAdvancedPanel = showAdvanced;
  const hasAdvancedFilters = !!race || !!sexe || !!age || !!region || !!priceMin || !!priceMax;
  const hasActiveCustomFilters = hasAdvancedFilters;
  const hasActiveSearch = query.trim().length > 0;

  function resetAdvanced() {
    setRace("");
    setSexe("");
    setAge("");
    setRegion("");
    setPriceMin("");
    setPriceMax("");
  }

  const filtered = useMemo(() => {
    const min = priceMin ? Number(priceMin) : null;
    const max = priceMax ? Number(priceMax) : null;
    const regionNorm = deferredRegion.trim().toLowerCase();
    const q = deferredQuery.trim().toLowerCase();
    const pillarCats = pilier ? PILLAR_CATEGORIES[pilier] : undefined;
    return annonces
      .filter((a) => {
        if (a.status === "masque") return false;
        if (pillarCats && cat === "all") {
          if (!pillarCats.includes(a.categorie)) return false;
        } else if (cat === "urgent") {
          if (!a.urgent) return false;
          if (pillarCats && !pillarCats.includes(a.categorie)) return false;
        } else if (cat === "top") {
          if (!a.top) return false;
          if (pillarCats && !pillarCats.includes(a.categorie)) return false;
        } else if (cat !== "all") {
          if (!matchesCatFilter(a.categorie, cat)) return false;
        }
        if (q) {
          const blob = [
            a.titre,
            a.description ?? "",
            a.vendeur,
            a.ville ?? "",
            a.region ?? "",
            a.categorie,
            a.quantite,
          ]
            .join(" ")
            .toLowerCase();
          if (!blob.includes(q)) return false;
        }
        if (race && !(a.race ?? "").toLowerCase().includes(race.toLowerCase())) return false;
        if (sexe && a.sexe !== sexe) return false;
        if (age && a.age !== age) return false;
        if (regionNorm) {
          const needle = regionSlug(deferredRegion);
          const haySlug = regionSlug(`${a.region ?? ""} ${a.ville ?? ""}`);
          const hayPlain = `${a.region ?? ""} ${a.ville ?? ""}`.toLowerCase();
          const short = regionNorm.split("(")[0].trim();
          if (!haySlug.includes(needle) && !hayPlain.includes(short)) return false;
        }
        if (min !== null && !Number.isNaN(min) && a.prix < min) return false;
        if (max !== null && !Number.isNaN(max) && a.prix > max) return false;
        return true;
      })
      .sort((a, b) => {
        const ta = (a.top ? 2 : 0) + (a.urgent ? 1 : 0);
        const tb = (b.top ? 2 : 0) + (b.urgent ? 1 : 0);
        if (ta !== tb) return tb - ta;
        return b.createdAt - a.createdAt;
      });
  }, [annonces, cat, pilier, deferredQuery, race, sexe, age, deferredRegion, priceMin, priceMax]);

  useEffect(() => {
    setPage(1);
  }, [cat, pilier, deferredQuery, deferredRegion, race, sexe, age, priceMin, priceMax]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / LIST_PAGE_SIZE));
  const pageItems = useMemo(
    () => filtered.slice((page - 1) * LIST_PAGE_SIZE, page * LIST_PAGE_SIZE),
    [filtered, page],
  );

  useEffect(() => {
    const id = window.requestAnimationFrame(updateFeedScrollCue);
    return () => window.cancelAnimationFrame(id);
  }, [page, pageItems, showSkeleton, filtered.length, showAdvanced]);

  useEffect(() => {
    const main = document.querySelector("[data-app-scroll]");
    if (!(main instanceof HTMLElement)) return;
    const onScroll = () => updateFeedScrollCue();
    main.addEventListener("scroll", onScroll, { passive: true });
    return () => main.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!pageScrollReady.current) {
      pageScrollReady.current = true;
      return;
    }
    const id = window.requestAnimationFrame(scrollFeedToListings);
    return () => window.cancelAnimationFrame(id);
  }, [page]);

  const listHeading =
    cat === "all"
      ? "Annonces récentes"
      : cat === "urgent"
        ? "Ventes urgentes"
        : cat === "top"
          ? "Annonces TOP"
          : categoriesLabels[cat] ?? "Annonces";
  const regionHeading = region ? region.split("(")[0].trim() : "";

  return (
    <section className="relative mx-auto flex min-h-0 w-full max-w-[1700px] flex-col bg-transparent px-4 py-4 max-md:h-full max-md:pb-2 max-md:pt-[var(--mobile-header-h)] md:h-auto md:min-h-screen md:overflow-y-auto md:px-8 md:pb-4 md:pt-16 lg:px-12">
      {/* Même shell : scroll naturel desktop · mobile inchangé */}
      <div className="relative z-10 mx-auto flex min-h-0 w-full flex-col max-md:mb-4 max-md:mt-4 max-md:flex-1 md:mt-0 md:mb-0 md:h-auto md:min-h-0 md:overflow-visible">
        {/* Bannière Hero — desktop : hauteur ~180–192px · mobile inchangé */}
        <div className="mb-0 w-full shrink-0 md:mb-3 md:mt-6">
          <div
            className={
              "relative grid w-full grid-cols-1 items-center gap-2 overflow-hidden rounded-2xl " +
              "border border-emerald-600/30 bg-gradient-to-r from-emerald-900 via-emerald-800 to-amber-600 " +
              "p-2.5 shadow-lg shadow-emerald-950/20 md:h-44 md:min-h-0 md:flex-shrink-0 md:grid-cols-2 md:items-stretch md:gap-4 md:p-6"
            }
          >
          <div
            className="pointer-events-none absolute -left-10 -top-12 h-40 w-40 rounded-full bg-amber-300/20 blur-3xl"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute -bottom-14 -right-8 h-48 w-48 rounded-full bg-emerald-400/20 blur-3xl"
            aria-hidden
          />
          {/* COLONNE GAUCHE : textes + recherche complète */}
          <div className="relative z-10 flex min-w-0 flex-col justify-center">
            <Link
              to="/accueil"
              className="mb-0.5 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-white/90 transition-colors hover:text-amber-100 md:text-sm"
            >
              ← Accueil
            </Link>

            <h1 className="mt-0.5 text-sm font-bold tracking-tight text-white md:mt-1 md:text-xl">
              <span className="sm:hidden">Explorer le marché</span>
              <span className="hidden sm:inline">Explorer les offres agrobusiness</span>
            </h1>
            <p className="mt-0.5 mb-2 hidden text-xs font-medium leading-relaxed text-white sm:block md:mb-3 md:mt-1 md:block md:text-sm">
              Trouvez des produits bruts, élevage, intrants et services partout au Mali.
            </p>

            <form
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                (document.activeElement as HTMLElement | null)?.blur?.();
              }}
              className="relative w-full"
            >
              <button
                type="submit"
                aria-label="Rechercher"
                className="absolute left-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-emerald-800/70 hover:text-emerald-900"
              >
                <Search className="h-4 w-4" strokeWidth={1.5} />
              </button>
              <input
                type="search"
                enterKeyHint="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Produit, service, région…"
                className="h-10 w-full rounded-xl border border-white/30 bg-white pl-10 pr-16 text-sm text-slate-900 shadow-md shadow-emerald-950/15 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-200/50 [&::-webkit-search-cancel-button]:hidden md:h-11 md:placeholder:text-gray-500"
                aria-label="Rechercher un produit, un service ou une région"
              />
              <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
                {query ? (
                  <button
                    type="button"
                    aria-label="Effacer la recherche"
                    onClick={() => setQuery("")}
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                ) : null}
                <VoiceSearchButton onResult={(text) => setQuery(text)} />
              </div>
            </form>
          </div>

          {/* COLONNE DROITE : photo (même polish Accueil) */}
          <div className="relative z-10 hidden w-full overflow-hidden rounded-xl shadow-lg ring-1 ring-white/20 md:block md:min-h-0 md:h-full">
            <img
              src="/images/banner-explorer.jpg"
              alt="Élevage et ferme locale"
              width={960}
              height={640}
              decoding="async"
              className="h-28 w-full rounded-xl object-cover brightness-[1.04] contrast-[1.06] saturate-[1.1] md:absolute md:inset-0 md:h-full"
            />
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-emerald-900/40 via-transparent to-amber-600/25"
              aria-hidden
            />
          </div>
          </div>
        </div>

        <div
          ref={feedScrollRef}
          onScroll={updateFeedScrollCue}
          className="flex min-h-0 w-full flex-col gap-2.5 overflow-x-hidden rounded-none bg-transparent p-0 pb-4 shadow-none max-md:flex-1 md:h-auto md:max-h-none md:gap-3 md:overflow-visible"
        >
      {/* Ruban Réels — mobile uniquement : libère l’espace desktop pour la 1ʳᵉ rangée d’annonces */}
      <MarketReelsStrip className="md:hidden" />

      {/* Barre Piliers Métiers — mobile: 2 lignes wrap, desktop: inchangé */}
      <div className="mb-1.5 w-full md:mb-1">
        <div
          className="flex w-full flex-wrap content-start items-stretch justify-start gap-1.5 py-0.5 md:flex-nowrap md:items-center md:justify-between md:gap-2 md:overflow-x-auto md:whitespace-nowrap md:[-webkit-overflow-scrolling:touch] md:[scrollbar-width:none] md:[&::-webkit-scrollbar]:hidden"
          role="listbox"
          aria-label="Piliers métiers"
        >
          {EXPLORER_PILLARS.map((p) => {
            const active = pilier === p.id;
            return (
              <button
                key={p.id}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  if (active) {
                    setPilier("");
                    setCat("all");
                    void navigate({ to: "/explorer", search: {}, replace: true });
                    return;
                  }
                  setPilier(p.id);
                  setCat("all");
                  void navigate({ to: "/explorer", search: { pilier: p.id }, replace: true });
                }}
                className={`inline-flex cursor-pointer items-center justify-center rounded-full border text-center font-semibold transition-all duration-200 max-md:h-auto max-md:min-h-8 max-md:w-[calc(33.333%-0.375rem)] max-md:whitespace-normal max-md:px-1.5 max-md:py-1.5 max-md:text-[11px] max-md:leading-tight md:h-9 md:shrink-0 md:whitespace-nowrap md:px-3.5 md:text-xs ${
                  active
                    ? "border-emerald-700 bg-emerald-700 text-white shadow-sm shadow-emerald-900/25"
                    : "border-emerald-900/10 bg-gradient-to-b from-[#f0fdf4] to-white text-slate-800 shadow-sm hover:border-emerald-600/25 hover:shadow-md"
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      <section className="mb-1.5 w-full rounded-2xl border border-slate-200/80 bg-white p-2 shadow-sm md:mb-1 md:space-y-1 md:p-2">
        {/* En-tête desktop uniquement — mobile intégré dans la carte 3 colonnes */}
        <div className="mb-1.5 hidden items-center justify-between gap-3 border-b border-amber-100/70 pb-1 md:flex">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10">
              <MapPin className="h-4 w-4 text-emerald-600" />
            </span>
            <h2 className="text-sm font-bold tracking-tight text-slate-900 sm:text-base">
              Marchés par Région
            </h2>
          </div>
          {region ? (
            <button
              type="button"
              onClick={() => setRegion("")}
              className="cursor-pointer text-xs font-semibold text-emerald-700 transition-colors duration-200 hover:text-emerald-900"
            >
              Tout le Mali
            </button>
          ) : (
            <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800 sm:text-xs">
              Mali interactif
            </span>
          )}
        </div>

        <MaliRegionMap
          compact
          selected={region}
          mobileHeader={
            <div className="mb-1 flex min-w-0 flex-wrap items-center gap-1">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-emerald-500/10">
                <MapPin className="h-3 w-3 text-emerald-600" />
              </span>
              <h2 className="min-w-0 text-[11px] font-bold leading-tight tracking-tight text-slate-900">
                Marchés par Région
              </h2>
              {region ? (
                <button
                  type="button"
                  onClick={() => setRegion("")}
                  className="cursor-pointer text-[10px] font-semibold text-emerald-700"
                >
                  Tout le Mali
                </button>
              ) : (
                <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-800">
                  Mali
                </span>
              )}
            </div>
          }
          onSelect={(label: string) => {
            const next = resolveFilterRegionLabel(label);
            startTransition(() => {
              setRegion((prev) => (prev === next ? "" : next));
              setShowAdvanced(true);
            });
            void navigate({ to: "/explorer", search: {}, replace: true });
          }}
        />
      </section>

      <div className="sticky top-0 z-10 mb-1.5 w-full rounded-2xl border border-slate-200/80 bg-white px-3 py-1.5 shadow-sm md:relative md:top-auto md:z-0 md:mb-0 md:rounded-none md:border-0 md:bg-transparent md:px-0 md:py-0 md:shadow-none">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className={`inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-xs font-semibold transition-all duration-200 ${
                showAdvancedPanel
                  ? "border-emerald-700 bg-emerald-700 text-white shadow-sm shadow-emerald-900/20"
                  : "border-emerald-900/10 bg-gradient-to-b from-[#f0fdf4] to-white text-slate-800 shadow-sm hover:border-emerald-600/25"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.5} />
              Filtres
              {hasAdvancedFilters && (
                <span className="ml-0.5 tabular-nums opacity-90">
                  {[race, sexe, age, region, priceMin, priceMax].filter(Boolean).length}
                </span>
              )}
            </button>

            <div
              className={`${scrollHide} min-w-0 flex-1`}
              role="listbox"
              aria-label={pilier ? "Sous-filtres du pilier" : "Filtres rapides"}
            >
              {(pilier && PILLAR_SUBFILTERS[pilier]
                ? PILLAR_SUBFILTERS[pilier]
                : DEFAULT_SUBFILTERS
              ).map((c) => {
                const active = cat === c.key;
                const isUrgent = c.key === "urgent";
                const isTop = c.key === "top";
                return (
                  <button
                    key={c.key}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => {
                      setCat(c.key);
                      void navigate({
                        to: "/explorer",
                        search: pilier
                          ? c.key === "all"
                            ? { pilier }
                            : { pilier, cat: c.key }
                          : c.key === "all"
                            ? {}
                            : { cat: c.key },
                        replace: true,
                      });
                    }}
                    className={`inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-all duration-200 ${
                      active
                        ? isUrgent
                          ? "border-orange-600 bg-orange-600 text-white shadow-sm shadow-orange-900/20"
                          : isTop || c.key === "all" || !!pilier
                            ? "border-emerald-700 bg-emerald-700 text-white shadow-sm shadow-emerald-900/20"
                            : "border-agro-green bg-agro-green text-white"
                        : "border-emerald-900/10 bg-gradient-to-b from-[#f0fdf4] to-white text-slate-800 shadow-sm hover:border-emerald-600/25"
                    }`}
                  >
                    {isUrgent && (
                      <Zap className={`h-3.5 w-3.5 ${active ? "fill-white" : ""}`} strokeWidth={1.5} />
                    )}
                    <span>{c.label}</span>
                  </button>
                );
              })}
            </div>

            {hasAdvancedFilters && (
              <button
                type="button"
                onClick={resetAdvanced}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 text-xs font-semibold text-slate-500 transition-colors duration-200 hover:text-slate-800"
              >
                <X className="h-3 w-3" strokeWidth={2} />
                <span className="hidden sm:inline">Réinitialiser</span>
              </button>
            )}
          </div>
      </div>

        <div className={showAdvancedPanel ? "md:grid md:grid-cols-4 md:gap-6 md:items-start" : ""}>
        <aside className={`md:col-span-1 md:sticky md:top-[4.5rem] ${showAdvancedPanel ? "" : "hidden"}`}>
          <div className="mb-3 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm sm:p-4">
            <div className="mb-2.5 flex items-center gap-2 border-b border-amber-100/70 pb-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10">
                <SlidersHorizontal className="h-4 w-4 text-emerald-600" strokeWidth={1.5} />
              </span>
              <h3 className="text-sm font-bold text-gray-900">
                {livestockActive ? "Critères d'élevage" : "Filtres"}
              </h3>
              <button
                type="button"
                aria-label="Fermer les filtres"
                onClick={() => setShowAdvanced(false)}
                className="ml-auto flex h-7 w-7 items-center justify-center rounded-full bg-gray-100 text-gray-500 transition-colors hover:bg-gray-200 active:scale-95"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block">
                <span className="agro-label">Région</span>
                <select
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  className="agro-input mt-1 h-10 text-sm"
                >
                  <option value="">Toutes les régions</option>
                  {REGIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="agro-label">Prix min (FCFA)</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={priceMin}
                    onChange={(e) => setPriceMin(e.target.value)}
                    className="agro-input mt-1 h-10 text-sm"
                    placeholder="0"
                  />
                </label>
                <label className="block">
                  <span className="agro-label">Prix max (FCFA)</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={priceMax}
                    onChange={(e) => setPriceMax(e.target.value)}
                    className="agro-input mt-1 h-10 text-sm"
                    placeholder="∞"
                  />
                </label>
              </div>

              {livestockActive && (
                <>
                  <label className="block">
                    <span className="agro-label">Race / variété</span>
                    <input
                      type="text"
                      value={race}
                      onChange={(e) => setRace(e.target.value)}
                      className="agro-input mt-1 h-10 text-sm"
                      placeholder="Ex. N'Dama, Yacouba…"
                    />
                  </label>

                  <div>
                    <span className="agro-label mb-1.5 block">Sexe</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(Object.keys(sexeLabels) as Sexe[]).map((s) => {
                        const active = sexe === s;
                        return (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setSexe(active ? "" : s)}
                            className={`h-9 rounded-xl border text-xs font-semibold transition-colors ${
                              active
                                ? "border-agro-green bg-agro-green text-white"
                                : "border-gray-200 bg-white text-gray-800 hover:border-agro-green/40"
                            }`}
                          >
                            {sexeLabels[s]}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <span className="agro-label mb-1.5 block">Âge</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(Object.keys(ageLabels) as AgeGroup[]).map((a) => {
                        const active = age === a;
                        return (
                          <button
                            key={a}
                            type="button"
                            onClick={() => setAge(active ? "" : a)}
                            className={`h-9 rounded-xl border text-xs font-semibold transition-colors ${
                              active
                                ? "border-agro-green bg-agro-green text-white"
                                : "border-gray-200 bg-white text-gray-800 hover:border-agro-green/40"
                            }`}
                          >
                            {ageLabels[a]}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              <button
                type="button"
                onClick={() => setShowAdvanced(false)}
                className="mt-1 h-10 w-full rounded-xl bg-agro-green text-sm font-bold text-white transition-colors press active:scale-95"
              >
                Appliquer les filtres
              </button>
            </div>
          </div>
        </aside>

        <div
          className={cn(
            "min-w-0",
            showAdvancedPanel ? "md:col-span-3" : "w-full",
            /* Mobile : carte blanche conservée — Desktop : posé sur le fond global */
            "max-md:rounded-2xl max-md:border max-md:border-slate-200/80 max-md:bg-white max-md:p-3 max-md:shadow-sm",
            "md:rounded-none md:border-0 md:bg-transparent md:p-0 md:shadow-none",
          )}
        >
        <div
          ref={listingsTopRef}
          className="mb-1 mt-0 flex items-baseline justify-between gap-3 md:-mt-1"
        >
          <h2 className="min-w-0 text-base font-bold tracking-tight text-slate-900">
            <span className="truncate">{listHeading}</span>
            {regionHeading ? (
              <span className="font-semibold text-amber-800"> · {regionHeading}</span>
            ) : null}
          </h2>
          <p className="text-xs font-semibold tabular-nums text-muted-foreground shrink-0" aria-live="polite">
            {loaded
              ? filtered.length === 0
                ? "0 résultat"
                : filtered.length === 1
                  ? "1 résultat"
                  : `${filtered.length} résultats`
              : "…"}
            {totalPages > 1 && loaded && filtered.length > 0 && (
              <span className="font-normal"> · p. {page}/{totalPages}</span>
            )}
          </p>
        </div>
        {/* Feed — jamais de spinner : cache immédiat, skeleton uniquement à froid */}
        {showSkeleton ? (
          <AnnonceGridSkeleton count={8} />
        ) : filtered.length === 0 ? (
          annonces.length === 0 ? (
            <EmptyState
              compact
              variant="market"
              title="Votre marché est encore vide"
              description="Aucune annonce n'a encore été publiée. Soyez le premier à publier !"
            />
          ) : (
            <EmptyState
              compact
              variant="market"
              title={
                hasActiveCustomFilters
                  ? "Aucun résultat trouvé"
                  : hasActiveSearch
                    ? "Aucun résultat pour cette recherche"
                    : "Aucune annonce dans cette catégorie"
              }
              description="Aucun produit ne correspond à vos critères."
              action={
                <button
                  type="button"
                  onClick={() => {
                    if (hasActiveCustomFilters) {
                      resetAdvanced();
                      setCat("all");
                      setPilier("");
                      void navigate({ to: "/explorer", search: {}, replace: true });
                    } else if (hasActiveSearch) setQuery("");
                    else {
                      setCat("all");
                      setPilier("");
                      void navigate({ to: "/explorer", search: {}, replace: true });
                    }
                  }}
                  className="inline-flex items-center justify-center w-full h-12 rounded-2xl bg-agro-green text-white text-sm font-bold press active:scale-95 transition-colors"
                >
                  {hasActiveCustomFilters
                    ? "Réinitialiser les filtres"
                    : hasActiveSearch
                      ? "Effacer la recherche"
                      : "Voir toutes les annonces"}
                </button>
              }
            />
          )
        ) : (
          <>
            <MotionStagger className="mt-1 mb-3 grid w-full grid-cols-1 items-stretch gap-5 sm:grid-cols-2 md:mt-2 md:mb-0 md:grid-cols-5 md:gap-4">
              {pageItems.map((a) => (
                <MotionItem key={a.id} className="h-full">
                  <AnnonceCard annonce={a} compact />
                </MotionItem>
              ))}
            </MotionStagger>
            {totalPages > 1 && (
              <Pagination page={page} totalPages={totalPages} onChange={setPage} />
            )}
          </>
        )}
        </div>
        </div>

      </div>
        <div
          className={
            "pointer-events-none absolute inset-x-0 bottom-0 z-10 hidden h-8 rounded-b-2xl bg-gradient-to-t from-slate-100/80 to-transparent transition-opacity duration-200 md:block " +
            (feedContinues ? "opacity-100" : "opacity-0")
          }
          aria-hidden
        />
      </div>
    </section>
  );
}
