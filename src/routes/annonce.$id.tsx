import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import {
  MapPin,
  Zap,
  MessageCircle,
  Heart,
  Flag,
  Phone,
  HandCoins,
  ChevronLeft,
  ChevronRight,
  ImageOff,
  CalendarDays,
  Settings,
  Mic,
  Star,
  ShoppingCart,
  Copy,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { signedUrl, sendMessage } from "@/lib/messaging";
import { formatFCFA, useStore, categoriesLabels, sexeLabels, ageLabels } from "@/lib/store";
import { SellerTrustChip } from "@/components/TrustBadges";
import { useIsAuthenticated } from "@/lib/use-session";
import { toggleFavoriPersist } from "@/lib/favorites";
import { reportListing } from "@/lib/listing-reports";
import { errorToast, successToast } from "@/lib/feedback";
import { motion, useReducedMotion } from "framer-motion";
import { annoncePhotoLayoutId } from "@/components/ProgressiveImage";
import { resolveVendeurBadge } from "@/lib/vendeur-badge";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptics";
import { panierStore, usePanier } from "@/lib/panier";
import { resolveDemoMessagingTarget } from "@/lib/messages-demo";
import { openTelDialer } from "@/lib/phone";
import { MotionModalShell } from "@/components/AppModal";
import { PageBackButton } from "@/components/PageBackButton";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

const REPORT_MOTIFS = [
  "Arnaque / prix trompeur",
  "Contenu inapproprié",
  "Déjà vendue / indisponible",
  "Informations fausses",
  "Autre",
] as const;

export const Route = createFileRoute("/annonce/$id")({
  component: AnnonceDetail,
  head: () => ({
    meta: [
      { title: "Détail de l'annonce — Nièta Agro" },
      {
        name: "description",
        content:
          "Consultez le détail d'une annonce agricole ou d'élevage au Mali : prix, quantité, localisation et contact du vendeur.",
      },
      { property: "og:title", content: "Détail de l'annonce — Nièta Agro" },
      {
        property: "og:description",
        content: "Prix, quantité, localisation et contact du vendeur sur Nièta Agro.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

/** Vrai uniquement pour un UUID valide (protège les requêtes Supabase). */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(v: unknown): v is string {
  return typeof v === "string" && UUID_RE.test(v);
}

type Detail = {
  id: string;
  vendeur_id: string | null;
  titre: string;
  categorie: string;
  prix: number;
  negociable: boolean;
  urgent: boolean;
  top?: boolean;
  top_until?: string | null;
  region: string;
  ville: string;
  quantite: string | null;
  description: string | null;
  photos: string[] | null;
  race: string | null;
  sexe: "male" | "femelle" | "couple" | null;
  age: "jeune" | "adulte" | null;
  status: "active" | "vendu";
  created_at: string;
};

function Carousel({
  photos,
  titre,
  sold,
  sharedLayoutId,
}: {
  photos: string[];
  titre: string;
  sold: boolean;
  /** layoutId Framer — 1ʳᵉ photo seulement (shared element depuis la carte). */
  sharedLayoutId?: string;
}) {
  const [index, setIndex] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  const goTo = (i: number) => {
    const el = trackRef.current;
    if (!el) return;
    const next = Math.max(0, Math.min(photos.length - 1, i));
    el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
    setIndex(next);
  };

  if (photos.length === 0) {
    return (
      <div className="relative flex aspect-[4/3] max-h-[min(72vw,320px)] w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border border-slate-200/80 bg-emerald-500/10 md:aspect-auto md:h-[450px] md:max-h-none md:min-h-0">
        <ImageOff className="h-8 w-8 text-emerald-800/60" />
        <span className="text-xs font-semibold text-emerald-800/70">Pas d&apos;image</span>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="relative aspect-[4/3] max-h-[min(72vw,320px)] w-full overflow-hidden rounded-2xl bg-slate-100 md:aspect-auto md:h-[450px] md:max-h-none">
        <div
          ref={trackRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
            if (i !== index) setIndex(i);
          }}
          className="scrollbar-none flex h-full w-full snap-x snap-mandatory overflow-x-auto"
          style={{ scrollbarWidth: "none" }}
        >
          {photos.map((p, i) => {
            const cls = `h-full w-full shrink-0 snap-center object-cover ${sold ? "grayscale opacity-80" : ""}`;
            if (i === 0 && sharedLayoutId && !reduce) {
              return (
                <motion.img
                  key={p}
                  layoutId={sharedLayoutId}
                  src={p}
                  alt={titre}
                  className={cls}
                  transition={{ type: "spring", stiffness: 340, damping: 34 }}
                  style={{ borderRadius: 0 }}
                />
              );
            }
            return <img key={p} src={p} alt={`${titre} — ${i + 1}`} className={cls} />;
          })}
        </div>

        {photos.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Photo précédente"
              onClick={() => goTo(index - 1)}
              className="absolute left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow md:flex"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Photo suivante"
              onClick={() => goTo(index + 1)}
              className="absolute right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow md:flex"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <div className="absolute bottom-2 left-0 right-0 flex justify-center gap-1.5 md:bottom-3 md:gap-2">
              {photos.map((p, i) => (
                <button
                  key={p}
                  type="button"
                  aria-label={`Aller à la photo ${i + 1}`}
                  onClick={() => goTo(i)}
                  className={`h-1.5 rounded-full transition-all ${i === index ? "w-5 bg-white" : "w-1.5 bg-white/60"}`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {photos.length > 1 && (
        <div className="hidden gap-2 overflow-x-auto pb-1 md:flex [-webkit-overflow-scrolling:touch] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {photos.map((p, i) => (
            <button
              key={`thumb-${p}`}
              type="button"
              aria-label={`Miniature ${i + 1}`}
              onClick={() => goTo(i)}
              className={cn(
                "h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2 transition-all",
                i === index ? "border-emerald-600" : "border-transparent opacity-80 hover:opacity-100",
              )}
            >
              <img src={p} alt="" className="h-full w-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Stats confiance déterministes (démo / profil sans avis DB). */
function trustStatsFromSeed(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const rating = (4.3 + (h % 7) / 10).toFixed(1);
  const avis = 8 + (h % 87);
  const ventes = 4 + (h % 36);
  return { rating, avis, ventes };
}

function AnnonceDetail() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const authed = useIsAuthenticated();
  const isFav = useStore((s) => s.favoris.has(id));

  const returnFromAnnonce = `/annonce/${id}`;

  const openMessages = (search: { thread?: string; annonceId?: string }) => {
    void navigate({
      to: "/messages",
      search: { ...search, from: returnFromAnnonce },
    });
  };

  const [annonce, setAnnonce] = useState<Detail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);
  const [vendeur, setVendeur] = useState<{
    nom: string;
    telephone: string;
    whatsapp: string;
    photoUrl: string | null;
    initiales: string;
    isPro?: boolean;
    activite?: string;
  } | null>(null);
  const [myId, setMyId] = useState<string | null>(null);
  const [offerOpen, setOfferOpen] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportChip, setReportChip] = useState<(typeof REPORT_MOTIFS)[number] | null>(null);
  const [reportDetail, setReportDetail] = useState("");
  const [reportBusy, setReportBusy] = useState(false);
  const [callOpen, setCallOpen] = useState(false);
  const isMobile = useIsMobile();
  const localAnnonce = useStore((s) => s.annonces.find((a) => a.id === id));
  const { items: panierItems } = usePanier();
  const inPanier = panierItems.some((x) => x.id === id);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setMyId(data.user?.id ?? null));
  }, []);

  const load = async (mountedRef?: { current: boolean }) => {
    const alive = () => !mountedRef || mountedRef.current;
    try {
      const { data, error } = await supabase
        .from("annonces")
        .select(
          "id,vendeur_id,titre,categorie,prix,negociable,urgent,top,top_until,region,ville,quantite,description,photos,race,sexe,age,status,created_at",
        )
        .eq("id", id)
        .maybeSingle();
      if (!alive()) return;
      if (error) {
        setLoadError(true);
        setAnnonce(null);
        return;
      }
      if (!data) {
        setAnnonce(null);
        return;
      }
      const row = { ...data, prix: Number(data.prix) || 0 } as Detail;
      setAnnonce(row);

      const urls = await Promise.all((row.photos ?? []).map((p) => signedUrl(p).catch(() => null)));
      if (alive()) setPhotos(urls.filter((u): u is string => !!u));
    } catch {
      if (alive()) {
        setLoadError(true);
        setAnnonce(null);
      }
    } finally {
      if (alive()) setLoading(false);
    }
  };

  // Chargement dynamique du profil vendeur (jamais bloquant pour la page).
  const vendeurId = annonce?.vendeur_id ?? localAnnonce?.vendeurId ?? null;
  useEffect(() => {
    if (!vendeurId) {
      if (localAnnonce) {
        const nom = localAnnonce.vendeur || "Membre Nièta Agro";
        setVendeur({
          nom,
          telephone: localAnnonce.telephone || "",
          whatsapp: localAnnonce.whatsapp || "",
          photoUrl: null,
          initiales:
            nom
              .split(/\s+/)
              .map((p) => p[0]?.toUpperCase() ?? "")
              .filter(Boolean)
              .slice(0, 2)
              .join("") || "AC",
          isPro: !!localAnnonce.pro,
          activite: localAnnonce.vendeurActivite,
        });
      } else {
        setVendeur(null);
      }
      return;
    }
    let alive = true;
    (async () => {
      try {
        const { data: prof, error } = await supabase
          .from("profiles")
          .select("nom, prenom, telephone, whatsapp, photo_url, is_pro, activite")
          .eq("id", vendeurId)
          .maybeSingle();
        if (!alive) return;
        if (error || !prof) {
          setVendeur({
            nom: localAnnonce?.vendeur || "Membre Nièta Agro",
            telephone: localAnnonce?.telephone || "",
            whatsapp: localAnnonce?.whatsapp || "",
            photoUrl: null,
            initiales: "AC",
            isPro: !!localAnnonce?.pro,
            activite: localAnnonce?.vendeurActivite,
          });
          return;
        }
        const nomReel = [prof.prenom, prof.nom].filter(Boolean).join(" ").trim();
        const nom = nomReel || "Membre Nièta Agro";
        const initiales =
          nomReel
            .split(/\s+/)
            .map((p) => p[0]?.toUpperCase() ?? "")
            .filter(Boolean)
            .slice(0, 2)
            .join("") || "AC";
        let photoUrl: string | null = null;
        if (prof.photo_url) {
          // Les anciennes valeurs stockent une URL signée expirable : on re-signe depuis le chemin.
          const raw = prof.photo_url;
          const match = raw.match(/\/object\/(?:sign|public)\/annonces\/([^?]+)/);
          const path = match ? decodeURIComponent(match[1]) : raw;
          photoUrl = await signedUrl(path).catch(() => null);
        }
        if (!alive) return;
        setVendeur({
          nom,
          telephone: prof.telephone || "",
          whatsapp: prof.whatsapp || prof.telephone || "",
          photoUrl,
          initiales,
          isPro: !!prof.is_pro,
          activite: (prof as { activite?: string | null }).activite ?? localAnnonce?.vendeurActivite,
        });
      } catch {
        if (alive)
          setVendeur({
            nom: localAnnonce?.vendeur || "Membre Nièta Agro",
            telephone: localAnnonce?.telephone || "",
            whatsapp: localAnnonce?.whatsapp || "",
            photoUrl: null,
            initiales: "AC",
            isPro: !!localAnnonce?.pro,
            activite: localAnnonce?.vendeurActivite,
          });
      }
    })();
    return () => {
      alive = false;
    };
  }, [vendeurId]);


  useEffect(() => {
    const mountedRef = { current: true };
    setLoading(true);
    setLoadError(false);
    load(mountedRef);
    return () => {
      mountedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const requireAuth = () => navigate({ to: "/auth", search: { redirect: `/annonce/${id}` } });

  const handleContact = () => {
    if (authed !== true) {
      requireAuth();
      return;
    }
    const vendeurId = view?.vendeur_id;
    if (myId && vendeurId && vendeurId === myId) {
      errorToast("Message", "Vous ne pouvez pas vous envoyer de message.");
      return;
    }
    const demoTarget = resolveDemoMessagingTarget(vendeurId);
    if (demoTarget) {
      openMessages({ thread: demoTarget.thread });
      return;
    }
    if (isUuid(vendeurId) && vendeurId !== myId) {
      openMessages({ thread: `${id}:${vendeurId}` });
      return;
    }
    // Identifiant vendeur inconnu / non synchronisé : la page Messages le résout depuis l'annonce.
    if (isUuid(id)) {
      openMessages({ annonceId: id });
      return;
    }
    errorToast("Contact", "Vendeur indisponible pour cette annonce démo.");
  };

  if (loading && !localAnnonce) {
    return (
      <div className="w-full space-y-3 pb-4">
        <div className="h-8 w-40 rounded-lg bg-[#f0fdf4] animate-pulse" />
        <div className="aspect-[4/3] max-h-[min(72vw,320px)] rounded-2xl border border-slate-200/80 bg-[#f0fdf4] animate-pulse" />
        <div className="h-6 w-2/3 rounded bg-[#f0fdf4] animate-pulse" />
        <div className="h-4 w-1/3 rounded bg-[#f0fdf4] animate-pulse" />
        <div className="grid grid-cols-2 gap-2">
          <div className="col-span-2 h-16 rounded-2xl bg-[#f0fdf4] animate-pulse" />
          <div className="h-14 rounded-2xl bg-[#f0fdf4] animate-pulse" />
          <div className="h-14 rounded-2xl bg-[#f0fdf4] animate-pulse" />
        </div>
      </div>
    );
  }

  // Repli : annonce encore locale (non synchronisée) — on affiche la même structure complète.
  const view: Detail | null =
    annonce ??
    (localAnnonce
      ? {
          id: localAnnonce.id,
          // UUID réel du vendeur si connu, sinon le mien quand l'annonce m'appartient.
          vendeur_id: localAnnonce.vendeurId ?? (localAnnonce.ownedByMe ? myId ?? null : null),

          titre: localAnnonce.titre,
          categorie: localAnnonce.categorie,
          prix: localAnnonce.prix,
          negociable: !!localAnnonce.negociable,
          urgent: !!localAnnonce.urgent,
          top: !!localAnnonce.top,
          top_until: localAnnonce.topUntil ? new Date(localAnnonce.topUntil).toISOString() : null,
          region: localAnnonce.region ?? "",
          ville: localAnnonce.ville ?? "",
          quantite: localAnnonce.quantite ?? null,
          description: localAnnonce.description ?? null,
          photos: null,
          race: (localAnnonce as { race?: string | null }).race ?? null,
          sexe: (localAnnonce as { sexe?: Detail["sexe"] }).sexe ?? null,
          age: (localAnnonce as { age?: Detail["age"] }).age ?? null,
          status: (localAnnonce as { status?: Detail["status"] }).status ?? "active",
          created_at: new Date(
            (localAnnonce as unknown as { createdAt?: number | string }).createdAt ?? Date.now(),
          ).toISOString(),
        }
      : null);

  if (!view) {
    return (
      <div className="w-full rounded-2xl border border-slate-100 bg-white px-6 py-16 text-center">
        <p className="mb-2 text-sm font-semibold text-slate-900">
          {loadError ? "Chargement impossible" : "Annonce introuvable"}
        </p>
        <p className="mb-5 text-xs font-medium text-slate-500">
          {loadError
            ? "Vérifiez votre connexion internet puis réessayez."
            : "Cette annonce a peut-être été supprimée ou a expiré."}
        </p>
        <Link
          to="/explorer"
          className="inline-flex h-12 items-center justify-center rounded-2xl bg-emerald-700 px-6 text-sm font-bold text-white transition-colors hover:bg-emerald-800"
        >
          Retour au marché
        </Link>
      </div>
    );
  }

  const sold = view.status === "vendu";
  const sessionPending = authed === true && myId === null;
  const isOwner =
    !!localAnnonce?.ownedByMe ||
    (authed === true && !!myId && !!view.vendeur_id && myId === view.vendeur_id);
  const showBuyerActions = !isOwner && !sessionPending;
  const tel =
    vendeur?.telephone ||
    localAnnonce?.telephone ||
    vendeur?.whatsapp ||
    localAnnonce?.whatsapp ||
    "";
  const telHref = (() => {
    const cleaned = tel.replace(/[^\d+]/g, "");
    return cleaned ? `tel:${cleaned}` : null;
  })();
  const displayPhotos =
    photos.length > 0
      ? photos
      : localAnnonce?.photo
        ? [localAnnonce.photo]
        : [];

  const vendeurBadge = resolveVendeurBadge({
    pro: vendeur?.isPro || !!localAnnonce?.pro,
    vendeur: vendeur?.nom || localAnnonce?.vendeur || "",
    vendeurActivite: vendeur?.activite || localAnnonce?.vendeurActivite,
    categorie: view.categorie,
  });
  const trust = trustStatsFromSeed(view.vendeur_id || view.id || vendeur?.nom || "agro");
  const locationLabel =
    [view.ville, view.region].filter(Boolean).join(" · ") || "Localisation non précisée";

  const telDisplay = tel.trim();
  const handleCallClick = (e?: MouseEvent) => {
    e?.preventDefault();
    try {
      haptic("light");
    } catch {
      /* ignore */
    }
    if (!telHref) {
      errorToast("Appel", "Le vendeur n'a pas renseigné de numéro de téléphone.");
      return;
    }
    setCallOpen(true);
  };

  const handleDevis = () => {
    try {
      haptic("medium");
    } catch {
      /* ignore */
    }
    if (authed === true) setOfferOpen(true);
    else requireAuth();
  };

  const handleAddToCart = () => {
    try {
      haptic(14);
    } catch {
      /* ignore */
    }
    const added = panierStore.ajouter({
      id: view.id,
      titre: view.titre,
      prix: view.prix,
      photo: displayPhotos[0] ?? localAnnonce?.photo ?? null,
      vendeur: vendeur?.nom || localAnnonce?.vendeur,
      vendeurId: view.vendeur_id,
      region: view.region,
      ville: view.ville,
      quantite: view.quantite ?? undefined,
    });
    if (added) successToast("Ajouté au panier", "Retrouvez-le dans Mon panier.");
    else successToast("Déjà dans le panier", "Ouvrez le panier pour valider.");
  };

  return (
    <section className="relative flex w-full flex-col max-md:min-h-[calc(100dvh-var(--mobile-header-h))] max-md:justify-between max-md:pb-20 md:pb-8">
      <div className="min-w-0">
        <div className="mb-3 flex items-center justify-between gap-3">
          <PageBackButton fallbackTo="/explorer">
            <span className="md:hidden">← Retour</span>
            <span className="hidden md:inline">← Retour aux annonces</span>
          </PageBackButton>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void toggleFavoriPersist(view.id).catch((err) => {
                  errorToast(
                    "Favori",
                    err instanceof Error ? err.message : "Impossible d'enregistrer le favori.",
                  );
                });
              }}
              aria-label={isFav ? "Retirer des favoris" : "Ajouter aux favoris"}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/85 text-slate-800 shadow-sm backdrop-blur-sm transition-transform active:scale-95 md:border md:border-slate-200/80 md:bg-white md:backdrop-blur-none"
            >
              <Heart
                className={`h-4 w-4 ${isFav ? "fill-agro-orange text-agro-orange" : ""}`}
              />
            </button>
            <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 ring-1 ring-amber-200/80">
              Annonce
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white px-3 py-3 shadow-sm md:px-6 md:py-4">
          <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 md:gap-8">
            {/* Colonne gauche : image */}
            <div className="min-w-0">
              <div className="relative">
                <Carousel
                  photos={displayPhotos}
                  titre={view.titre}
                  sold={sold}
                  sharedLayoutId={annoncePhotoLayoutId(view.id)}
                />
                <div className="pointer-events-none absolute left-2 top-2 flex flex-col items-start gap-1 md:left-3 md:top-3">
                  {sold && (
                    <span className="rounded-full bg-agro-orange px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                      Vendu
                    </span>
                  )}
                  {!sold && view.urgent && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-agro-orange px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                      <Zap className="h-3 w-3 fill-white" /> Urgent
                    </span>
                  )}
                  {!sold && view.top && (
                    <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                      TOP
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Colonne droite : infos */}
            <div className="min-w-0 space-y-3 md:space-y-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                  {categoriesLabels[view.categorie] ?? view.categorie}
                </p>
                <h1 className="mt-1 line-clamp-2 font-sans text-xl font-extrabold tracking-tight text-slate-900 md:text-2xl">
                  {view.titre}
                </h1>
                <div className="mt-2 flex flex-wrap items-baseline gap-2">
                  <span className="font-sans text-3xl font-black tabular-nums tracking-tight text-emerald-700">
                    {formatFCFA(view.prix)}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      view.negociable
                        ? "bg-amber-500/10 text-amber-800"
                        : "bg-emerald-500/10 text-emerald-800"
                    }`}
                  >
                    {view.negociable ? "Négociable" : "Prix fixe"}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="col-span-2 flex items-start gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/80 px-3 py-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" strokeWidth={2} />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      Localisation
                    </p>
                    <p className="mt-0.5 text-sm font-semibold tracking-tight text-slate-900">
                      {locationLabel}
                    </p>
                  </div>
                </div>
                {view.quantite ? (
                  <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 px-3 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      Quantité
                    </p>
                    <p className="mt-0.5 text-sm font-bold tracking-tight text-slate-900">
                      {view.quantite}
                    </p>
                  </div>
                ) : null}
                <div
                  className={cn(
                    "rounded-2xl border border-slate-200/80 bg-slate-50/80 px-3 py-3",
                    !view.quantite && "col-span-2 sm:col-span-1",
                  )}
                >
                  <p className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    <CalendarDays className="h-3 w-3" />
                    Publié
                  </p>
                  <p className="mt-0.5 text-sm font-semibold tracking-tight text-slate-900">
                    {new Date(view.created_at).toLocaleDateString("fr-FR", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </div>
              </div>

              {(view.race || view.sexe || view.age) && (
                <div className="flex flex-wrap gap-2">
                  {view.race && (
                    <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-500/15">
                      Race : {view.race}
                    </span>
                  )}
                  {view.sexe && (
                    <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-500/15">
                      {sexeLabels[view.sexe]}
                    </span>
                  )}
                  {view.age && (
                    <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-500/15">
                      {ageLabels[view.age]}
                    </span>
                  )}
                </div>
              )}

              <div className="rounded-2xl border border-slate-200/80 px-3 py-3 md:px-4 md:py-4">
                <h2 className="mb-2 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                  Description
                </h2>
                {(() => {
                  const raw =
                    view.description?.trim() ||
                    "Le vendeur n'a pas ajouté de description pour cette annonce.";
                  const long = raw.length > 140 || raw.split("\n").length > 3;
                  return (
                    <>
                      <p
                        className={cn(
                          "text-sm leading-relaxed text-slate-600",
                          descExpanded
                            ? "whitespace-pre-wrap"
                            : "line-clamp-3 whitespace-normal md:whitespace-pre-wrap md:line-clamp-none",
                        )}
                      >
                        {raw}
                      </p>
                      {long && (
                        <button
                          type="button"
                          onClick={() => setDescExpanded((v) => !v)}
                          className="mt-1.5 cursor-pointer text-xs font-bold text-emerald-700 hover:text-emerald-800 md:hidden"
                        >
                          {descExpanded ? "Réduire" : "Lire plus"}
                        </button>
                      )}
                    </>
                  );
                })()}
              </div>

              {isOwner ? (
                <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm font-bold text-emerald-800">
                  Ceci est votre annonce
                </div>
              ) : (
                /* Carte vendeur — taille naturelle, aérée */
                <div className="my-2 flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-emerald-700 text-base font-bold text-white">
                    {vendeur?.photoUrl ? (
                      <img
                        src={vendeur.photoUrl}
                        alt={`Photo de ${vendeur.nom}`}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      (vendeur?.initiales ?? "AC")
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold tracking-tight text-slate-900">
                        {vendeur?.nom?.trim() || "Membre Nièta Agro"}
                      </p>
                      <span
                        className={cn(
                          "rounded-lg px-2 py-0.5 text-[10px] font-black uppercase tracking-wider",
                          vendeurBadge.className,
                        )}
                      >
                        {vendeurBadge.label}
                      </span>
                    </div>
                    <div className="mt-1.5">
                      <SellerTrustChip pro={vendeur?.isPro || !!localAnnonce?.pro} />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-500">
                      <span className="inline-flex items-center gap-1 text-amber-600">
                        <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                        {trust.rating} ★
                      </span>
                      <span>{trust.avis} avis</span>
                      <span>{trust.ventes} ventes</span>
                    </div>
                  </div>
                </div>
              )}

              {isOwner ? (
                <div>
                  <Link
                    to="/mes-annonces"
                    search={{ id: view.id }}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 py-3 text-sm font-bold text-white transition-colors hover:bg-emerald-800"
                  >
                    <Settings className="h-4 w-4" /> Gérer mon annonce
                  </Link>
                </div>
              ) : showBuyerActions ? (
                <div className="hidden gap-3 md:grid md:grid-cols-2">
                  <button
                    type="button"
                    onClick={handleAddToCart}
                    disabled={sold}
                    className="col-span-2 flex h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-emerald-700 text-sm font-bold text-white transition-colors hover:bg-emerald-800 active:scale-95 disabled:opacity-50"
                  >
                    <ShoppingCart className="h-4 w-4" />
                    {inPanier ? "Déjà dans le panier" : "Ajouter au panier"}
                  </button>
                  <button
                    type="button"
                    onClick={handleCallClick}
                    className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-emerald-700 text-sm font-bold text-white transition-colors hover:bg-emerald-800 active:scale-95"
                  >
                    <Phone className="h-4 w-4 shrink-0" /> Appeler
                  </button>
                  <button
                    type="button"
                    onClick={handleDevis}
                    className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-emerald-800 text-sm font-bold text-white transition-colors hover:bg-emerald-900 active:scale-95"
                  >
                    <HandCoins className="h-4 w-4 shrink-0" /> Demander un devis
                  </button>
                  <button
                    type="button"
                    onClick={handleContact}
                    className="col-span-2 flex h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#25D366] text-sm font-bold text-white transition-transform active:scale-95"
                  >
                    <Mic className="h-4 w-4" />
                    <MessageCircle className="h-4 w-4" /> Message
                  </button>
                </div>
              ) : null}

              {!showBuyerActions ? null : (
                <button
                  type="button"
                  onClick={() => {
                    setReportChip(null);
                    setReportDetail("");
                    setReportOpen(true);
                  }}
                  className="mx-auto flex cursor-pointer items-center gap-1 text-xs text-slate-400 hover:text-agro-orange-dark"
                >
                  <Flag className="h-3.5 w-3.5" /> Signaler cette annonce
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Barre d'action ancrée en bas du flex — juste au-dessus de la BottomNav */}
      {showBuyerActions && !sold ? (
        <div className="mt-auto border-t border-slate-200/80 bg-white p-3 shadow-lg max-md:-mx-4 md:hidden">
          <div className="mx-auto flex max-w-4xl flex-col gap-2 px-1">
            <button
              type="button"
              onClick={handleAddToCart}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-emerald-700 py-3 text-sm font-bold text-white transition-colors hover:bg-emerald-800 active:scale-95"
            >
              <ShoppingCart className="h-4 w-4" />
              {inPanier ? "Déjà dans le panier" : "Ajouter au panier"}
            </button>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleCallClick}
                className="flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl bg-emerald-700 px-1 py-2.5 text-[11px] font-bold text-white active:scale-95"
              >
                <Phone className="h-4 w-4" />
                Appeler
              </button>
              <button
                type="button"
                onClick={handleContact}
                className="flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl bg-[#25D366] px-1 py-2.5 text-[11px] font-bold text-white active:scale-95"
              >
                <span className="inline-flex items-center gap-0.5">
                  <Mic className="h-3.5 w-3.5" />
                  <MessageCircle className="h-3.5 w-3.5" />
                </span>
                Message
              </button>
              <button
                type="button"
                onClick={handleDevis}
                className="flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl bg-emerald-800 px-1 py-2.5 text-[11px] font-bold leading-tight text-white active:scale-95"
              >
                <HandCoins className="h-4 w-4" />
                Devis / Réserver
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {myId ? (
        <OfferModal
          open={offerOpen}
          onOpenChange={setOfferOpen}
          annonce={view}
          myId={myId}
          photoUrl={displayPhotos[0] ?? localAnnonce?.photo ?? null}
          onSent={() => {
            setOfferOpen(false);
            openMessages(
              isUuid(view.vendeur_id)
                ? { thread: `${view.id}:${view.vendeur_id}` }
                : { annonceId: view.id },
            );
          }}
        />
      ) : null}

      {isMobile ? (
        <Sheet open={callOpen} onOpenChange={setCallOpen}>
          <SheetContent
            side="bottom"
            className={cn(
              "flex w-full max-w-md flex-col gap-0 overflow-x-hidden overflow-y-hidden overscroll-contain rounded-t-[24px] border-t border-slate-200/80 bg-white p-0 shadow-[0_-12px_40px_-12px_rgba(15,23,42,0.25)]",
              "left-0 right-0 mx-auto",
              "[&>button]:right-4 [&>button]:top-3.5 [&>button]:rounded-full [&>button]:bg-slate-100 [&>button]:p-1.5 [&>button]:opacity-100",
            )}
          >
            <div className="flex shrink-0 justify-center pt-3" aria-hidden>
              <span className="h-1 w-10 rounded-full bg-slate-200" />
            </div>
            <SheetHeader className="shrink-0 space-y-1 bg-white px-5 pb-2 pt-1.5 pr-12 text-left">
              <span className="w-fit rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 ring-1 ring-amber-200/80">
                Appel
              </span>
              <SheetTitle className="text-lg font-extrabold tracking-tight text-slate-900">
                Appeler le vendeur
              </SheetTitle>
              <SheetDescription className="text-[12px] leading-snug text-slate-500">
                Composeur du téléphone — sans quitter Nièta. Sinon, copiez le numéro.
              </SheetDescription>
            </SheetHeader>

            <div className="mx-5 mb-3 flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200/80">
                <Phone className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                  Numéro
                </p>
                <p className="mt-0.5 text-base font-extrabold tabular-nums tracking-tight text-slate-900">
                  {telDisplay || "—"}
                </p>
              </div>
            </div>

            <div
              className="shrink-0 space-y-2 border-t border-slate-100 bg-white px-5 pt-3"
              style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))" }}
            >
              {telHref ? (
                <button
                  type="button"
                  onClick={() => {
                    try {
                      haptic("light");
                    } catch {
                      /* ignore */
                    }
                    openTelDialer(telHref);
                  }}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 text-sm font-bold text-white shadow-sm shadow-emerald-900/15 transition hover:bg-emerald-800 active:scale-[0.99]"
                >
                  <Phone className="h-4 w-4" />
                  Lancer l&apos;appel
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  const n = tel.replace(/[^\d+]/g, "");
                  if (!n) return;
                  void navigator.clipboard?.writeText(n).then(
                    () => successToast("Numéro copié", n),
                    () => errorToast("Copie", "Impossible de copier le numéro."),
                  );
                }}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-slate-200/80 bg-white text-sm font-semibold text-slate-800 transition hover:bg-slate-50 active:scale-[0.99]"
              >
                <Copy className="h-4 w-4" />
                Copier le numéro
              </button>
              <button
                type="button"
                onClick={() => setCallOpen(false)}
                className="flex h-12 w-full items-center justify-center rounded-2xl border border-slate-200/80 bg-white text-sm font-semibold text-slate-800 transition hover:bg-slate-50 active:scale-[0.99]"
              >
                Annuler
              </button>
            </div>
          </SheetContent>
        </Sheet>
      ) : callOpen ? (
        <MotionModalShell
          onClose={() => setCallOpen(false)}
          overlayClassName="!items-center !justify-center !bg-black/40 !px-4 !py-8 backdrop-blur-md"
          panelClassName="!max-w-md border-slate-200/80 bg-white"
          aria-label="Appeler le vendeur"
        >
          <div className="mb-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <span className="inline-block rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 ring-1 ring-amber-200/80">
                Appel
              </span>
              <h2 className="mt-2 text-lg font-extrabold tracking-tight text-slate-900">
                Appeler le vendeur
              </h2>
              <p className="mt-1 text-[12px] leading-snug text-slate-500">
                Composeur du téléphone — sans quitter Nièta. Sinon, copiez le numéro.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCallOpen(false)}
              aria-label="Fermer"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100"
            >
              <X className="h-4 w-4" strokeWidth={2.25} />
            </button>
          </div>

          <div className="mb-4 flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200/80">
              <Phone className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Numéro</p>
              <p className="mt-0.5 text-base font-extrabold tabular-nums tracking-tight text-slate-900">
                {telDisplay || "—"}
              </p>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:flex-wrap sm:justify-end sm:gap-3">
            <button
              type="button"
              onClick={() => setCallOpen(false)}
              className="flex h-11 items-center justify-center rounded-2xl border border-slate-200/80 bg-white px-5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 sm:min-w-[7.5rem]"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => {
                const n = tel.replace(/[^\d+]/g, "");
                if (!n) return;
                void navigator.clipboard?.writeText(n).then(
                  () => successToast("Numéro copié", n),
                  () => errorToast("Copie", "Impossible de copier le numéro."),
                );
              }}
              className="flex h-11 items-center justify-center gap-2 rounded-2xl border border-slate-200/80 bg-white px-5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
            >
              <Copy className="h-4 w-4" />
              Copier
            </button>
            {telHref ? (
              <button
                type="button"
                onClick={() => {
                  try {
                    haptic("light");
                  } catch {
                    /* ignore */
                  }
                  openTelDialer(telHref);
                }}
                className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-5 text-sm font-bold text-white shadow-sm shadow-emerald-900/15 transition hover:bg-emerald-800 sm:min-w-[10rem]"
              >
                <Phone className="h-4 w-4" />
                Lancer l&apos;appel
              </button>
            ) : null}
          </div>
        </MotionModalShell>
      ) : null}

      {(() => {
        const closeReport = () => {
          setReportOpen(false);
          setReportChip(null);
          setReportDetail("");
          setReportBusy(false);
        };

        const submitReport = () => {
          if (!reportChip) return;
          const motif = reportChip === "Autre" ? reportDetail.trim() : reportChip;
          if (!motif) return;
          setReportBusy(true);
          void reportListing(view.id, motif)
            .then(() => {
              closeReport();
              successToast("Signalement envoyé", "L'équipe de modération a été notifiée.");
            })
            .catch((err) =>
              errorToast(
                "Signalement",
                err instanceof Error ? err.message : "Impossible d'envoyer le signalement.",
              ),
            )
            .finally(() => setReportBusy(false));
        };

        const reportPreview = (
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800 ring-1 ring-amber-200/80">
              <Flag className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm font-bold tracking-tight text-slate-900">{view.titre}</p>
              <p className="mt-0.5 text-xs font-semibold tabular-nums text-emerald-700">
                {formatFCFA(view.prix)}
              </p>
            </div>
          </div>
        );

        const reportMotifs = (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {REPORT_MOTIFS.map((m) => {
                const isOn = reportChip === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setReportChip(m);
                      if (m !== "Autre") setReportDetail("");
                    }}
                    className={cn(
                      "rounded-full px-3 py-1.5 text-[11px] font-bold tracking-tight transition",
                      isOn
                        ? "bg-emerald-700 text-white shadow-sm"
                        : "border border-slate-200/80 bg-white text-slate-700 hover:bg-slate-50",
                    )}
                  >
                    {m}
                  </button>
                );
              })}
            </div>
            {reportChip === "Autre" ? (
              <label className="block">
                <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
                  Précisez le motif
                </span>
                <textarea
                  value={reportDetail}
                  onChange={(e) => setReportDetail(e.target.value)}
                  rows={3}
                  placeholder="Décrivez brièvement le problème…"
                  className="box-border w-full max-w-full resize-none rounded-2xl border border-slate-200/80 bg-white px-3 py-2.5 text-base leading-snug text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </label>
            ) : null}
          </div>
        );

        const reportDisabled =
          reportBusy || !reportChip || (reportChip === "Autre" && !reportDetail.trim());

        if (isMobile) {
          return (
            <Sheet
              open={reportOpen}
              onOpenChange={(open) => {
                setReportOpen(open);
                if (!open) {
                  setReportChip(null);
                  setReportDetail("");
                  setReportBusy(false);
                }
              }}
            >
              <SheetContent
                side="bottom"
                className={cn(
                  "flex max-h-[90vh] flex-col gap-0 overflow-hidden rounded-t-[24px] border-t border-slate-200/80 bg-white p-0 shadow-[0_-12px_40px_-12px_rgba(15,23,42,0.25)]",
                  "sm:mx-auto sm:max-w-md",
                  "[&>button]:right-4 [&>button]:top-3.5 [&>button]:rounded-full [&>button]:bg-slate-100 [&>button]:p-1.5 [&>button]:opacity-100",
                )}
              >
                <div className="flex justify-center pt-3" aria-hidden>
                  <span className="h-1 w-10 rounded-full bg-slate-200" />
                </div>
                <SheetHeader className="space-y-1 bg-white px-5 pb-3 pt-2 pr-12 text-left">
                  <span className="w-fit rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 ring-1 ring-amber-200/80">
                    Signalement
                  </span>
                  <SheetTitle className="text-lg font-extrabold tracking-tight text-slate-900">
                    Signaler cette annonce
                  </SheetTitle>
                  <SheetDescription className="text-[12px] leading-snug text-slate-500">
                    Choisissez un motif. L&apos;équipe de modération sera notifiée.
                  </SheetDescription>
                </SheetHeader>

                <div className="mx-5 mb-3">{reportPreview}</div>
                <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-2">{reportMotifs}</div>

                <div
                  className="space-y-2 border-t border-slate-100 bg-white px-5 pt-3"
                  style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))" }}
                >
                  <button
                    type="button"
                    disabled={reportDisabled}
                    onClick={submitReport}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-amber-600 text-sm font-bold text-white shadow-sm shadow-amber-900/15 transition hover:bg-amber-700 active:scale-[0.99] disabled:opacity-50"
                  >
                    <Flag className="h-4 w-4" />
                    {reportBusy ? "Envoi…" : "Envoyer le signalement"}
                  </button>
                  <button
                    type="button"
                    disabled={reportBusy}
                    onClick={closeReport}
                    className="flex h-12 w-full items-center justify-center rounded-2xl border border-slate-200/80 bg-white text-sm font-semibold text-slate-800 transition hover:bg-slate-50 active:scale-[0.99]"
                  >
                    Annuler
                  </button>
                </div>
              </SheetContent>
            </Sheet>
          );
        }

        if (!reportOpen) return null;

        return (
          <MotionModalShell
            onClose={closeReport}
            overlayClassName="!items-center !justify-center !bg-black/40 !px-4 !py-8 backdrop-blur-md"
            panelClassName="!max-w-md border-slate-200/80 bg-white"
            aria-label="Signaler cette annonce"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="inline-block rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 ring-1 ring-amber-200/80">
                  Signalement
                </span>
                <h2 className="mt-2 text-lg font-extrabold tracking-tight text-slate-900">
                  Signaler cette annonce
                </h2>
                <p className="mt-1 text-[12px] leading-snug text-slate-500">
                  Choisissez un motif. L&apos;équipe de modération sera notifiée.
                </p>
              </div>
              <button
                type="button"
                onClick={closeReport}
                aria-label="Fermer"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100"
              >
                <X className="h-4 w-4" strokeWidth={2.25} />
              </button>
            </div>

            <div className="mb-3">{reportPreview}</div>
            {reportMotifs}

            <div className="mt-4 flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end sm:gap-3">
              <button
                type="button"
                disabled={reportBusy}
                onClick={closeReport}
                className="flex h-11 items-center justify-center rounded-2xl border border-slate-200/80 bg-white px-5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 sm:min-w-[7.5rem]"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={reportDisabled}
                onClick={submitReport}
                className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-amber-600 px-5 text-sm font-bold text-white shadow-sm shadow-amber-900/15 transition hover:bg-amber-700 disabled:opacity-50 sm:min-w-[11rem]"
              >
                <Flag className="h-4 w-4" />
                {reportBusy ? "Envoi…" : "Envoyer"}
              </button>
            </div>
          </MotionModalShell>
        );
      })()}
    </section>
  );
}

function OfferModal({
  open,
  onOpenChange,
  annonce,
  myId,
  photoUrl,
  onSent,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  annonce: Detail;
  myId: string;
  photoUrl: string | null;
  onSent: () => void;
}) {
  const isMobile = useIsMobile();
  const [montant, setMontant] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState("");

  const reset = () => {
    setMontant("");
    setMessage("");
    setSending(false);
    setErr("");
  };

  const close = () => {
    onOpenChange(false);
    reset();
  };

  const submit = async () => {
    const value = Number(montant);
    if (!value) return;
    const recipientId = annonce.vendeur_id;
    if (!isUuid(recipientId)) {
      setErr("Vendeur indisponible pour le moment. Réessayez une fois l'annonce synchronisée.");
      return;
    }
    setSending(true);
    setErr("");
    try {
      await sendMessage({
        senderId: myId,
        recipientId,
        annonceId: annonce.id,
        contenu: `Proposition de prix : ${formatFCFA(value)} pour « ${annonce.titre} »`,
        type: "offer",
        offerAmount: value,
      });
      const note = message.trim();
      if (note) {
        await sendMessage({
          senderId: myId,
          recipientId,
          annonceId: annonce.id,
          contenu: note,
          type: "text",
        });
      }
      reset();
      onSent();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Envoi impossible");
    } finally {
      setSending(false);
    }
  };

  const preview = (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-2.5">
      <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-slate-200/80 bg-emerald-50">
        {photoUrl ? (
          <img src={photoUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <HandCoins className="h-4 w-4 text-emerald-700/45" />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-1 text-sm font-bold tracking-tight text-slate-900">{annonce.titre}</p>
        <p className="mt-0.5 text-xs font-extrabold tabular-nums text-emerald-700">
          Prix · {formatFCFA(annonce.prix)}
        </p>
      </div>
    </div>
  );

  const fields = (
    <div className="space-y-2.5">
      <label className="block">
        <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
          Votre proposition (FCFA)
        </span>
        <input
          inputMode="numeric"
          value={montant}
          onChange={(e) => setMontant(e.target.value.replace(/[^0-9]/g, ""))}
          placeholder="Ex : 150000"
          className="h-11 w-full rounded-2xl border border-slate-200/80 bg-white px-3 text-base font-semibold tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
        />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
          Message (optionnel)
        </span>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={2}
          enterKeyHint="done"
          placeholder="Ex : Je prends le lot immédiatement"
          className="box-border w-full max-w-full resize-none rounded-2xl border border-slate-200/80 bg-white px-3 py-2 text-base leading-snug text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
        />
      </label>
      {err ? <p className="text-sm font-semibold text-rose-600">{err}</p> : null}
    </div>
  );

  if (!isMobile) {
    if (!open) return null;
    return (
      <MotionModalShell
        onClose={close}
        overlayClassName="!items-center !justify-center !bg-black/40 !px-4 !py-8 backdrop-blur-md"
        panelClassName="!max-w-md border-slate-200/80 bg-white"
        aria-label="Faire une offre"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="inline-block rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 ring-1 ring-amber-200/80">
              Devis
            </span>
            <h2 className="mt-2 text-lg font-extrabold tracking-tight text-slate-900">
              Faire une offre
            </h2>
            <p className="mt-1 text-[12px] leading-snug text-slate-500">
              Proposez un prix — le vendeur le reçoit en messagerie.
            </p>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Fermer"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100"
          >
            <X className="h-4 w-4" strokeWidth={2.25} />
          </button>
        </div>

        <div className="mb-3">{preview}</div>
        {fields}

        <div className="mt-4 flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end sm:gap-3">
          <button
            type="button"
            disabled={sending}
            onClick={close}
            className="flex h-11 items-center justify-center rounded-2xl border border-slate-200/80 bg-white px-5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 sm:min-w-[7.5rem]"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={sending || !montant}
            className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-5 text-sm font-bold text-white shadow-sm shadow-emerald-900/15 transition hover:bg-emerald-800 disabled:opacity-50 sm:min-w-[10rem]"
          >
            <HandCoins className="h-4 w-4" />
            {sending ? "Envoi…" : "Envoyer l'offre"}
          </button>
        </div>
      </MotionModalShell>
    );
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) reset();
      }}
    >
      <SheetContent
        side="bottom"
        className={cn(
          "flex w-full max-w-md flex-col gap-0 overflow-x-hidden overflow-y-hidden overscroll-contain rounded-t-[24px] border-t border-slate-200/80 bg-white p-0 shadow-[0_-12px_40px_-12px_rgba(15,23,42,0.25)]",
          "left-0 right-0 mx-auto max-h-[min(70dvh,520px)] max-w-[min(28rem,100%)]",
          "[&>button]:right-4 [&>button]:top-3.5 [&>button]:rounded-full [&>button]:bg-slate-100 [&>button]:p-1.5 [&>button]:opacity-100",
        )}
      >
        <div className="flex shrink-0 justify-center pt-3" aria-hidden>
          <span className="h-1 w-10 rounded-full bg-slate-200" />
        </div>
        <SheetHeader className="shrink-0 space-y-1 bg-white px-5 pb-2 pt-1.5 pr-12 text-left">
          <span className="w-fit rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 ring-1 ring-amber-200/80">
            Devis
          </span>
          <SheetTitle className="text-lg font-extrabold tracking-tight text-slate-900">
            Faire une offre
          </SheetTitle>
          <SheetDescription className="text-[12px] leading-snug text-slate-500">
            Proposez un prix — le vendeur le reçoit en messagerie.
          </SheetDescription>
        </SheetHeader>

        <div className="mx-5 mb-2 shrink-0">{preview}</div>

        <div className="min-h-0 touch-pan-y overflow-x-hidden overflow-y-auto overscroll-contain px-5 pb-2">
          {fields}
        </div>

        <div
          className="shrink-0 space-y-2 border-t border-slate-100 bg-white px-5 pt-3"
          style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))" }}
        >
          <button
            type="button"
            onClick={() => void submit()}
            disabled={sending || !montant}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 text-sm font-bold text-white shadow-sm shadow-emerald-900/15 transition hover:bg-emerald-800 active:scale-[0.99] disabled:opacity-50"
          >
            <HandCoins className="h-4 w-4" />
            {sending ? "Envoi…" : "Envoyer l'offre"}
          </button>
          <button
            type="button"
            disabled={sending}
            onClick={() => onOpenChange(false)}
            className="flex h-12 w-full items-center justify-center rounded-2xl border border-slate-200/80 bg-white text-sm font-semibold text-slate-800 transition hover:bg-slate-50 active:scale-[0.99]"
          >
            Annuler
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
