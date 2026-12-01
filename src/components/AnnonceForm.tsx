import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate } from "@tanstack/react-router";
import { Mic, Upload, User, MessageCircle, Coins, Camera, X, ImagePlus, PawPrint, Play, Pause, Trash2, ArrowLeft, Check, Video } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { store, useStore, LIVESTOCK_CATEGORIES, CATEGORY_OPTIONS, sexeLabels, ageLabels, type Sexe, type AgeGroup } from "@/lib/store";
import { compressAnnonceImage, bytesToKb, imageExtFromBlob } from "@/lib/image-compress";
import { putBlob, deleteBlob, newBlobId, getBlob } from "@/lib/blob-store";
import { usePlanStatus } from "@/hooks/usePlanStatus";
import { MAX_PHOTOS_PRO, MAX_PHOTOS_FREEMIUM, MAX_ANNONCES_FREEMIUM } from "@/lib/pro-pricing";

import { UpgradeToProModal } from "@/components/UpgradeToProModal";
import { supabase } from "@/integrations/supabase/client";
import { refreshAnnoncesFromSupabase } from "@/lib/annonces-sync";
import { saveDraft, clearDraft, loadDraft, type DraftPhoto } from "@/lib/annonce-draft";
import { successToast, errorToast } from "@/lib/feedback";
import { getDemoSession } from "@/lib/demo-auth";
import { enqueue, syncQueue } from "@/lib/offline-queue";
import { compressAnnonceReelVideo, reelBytesToKb } from "@/lib/video-compress";
import { publishReel } from "@/lib/reels";
import { getCerclesForRegion } from "@/lib/mali-cercles";
import {
  DEFAULT_COUNTRY_ISO,
  getCountry,
  isValidNationalPhone,
  toE164,
  toNationalDigits,
  type CountryIso,
} from "@/lib/countries";
import { CountryDialSelect } from "@/components/CountryDialSelect";
import {
  UES_PAYS,
  uesRegionsFor,
  uesVillesFor,
  type UesCountryIso,
} from "@/lib/geo-ues";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(v: unknown): v is string {
  return typeof v === "string" && UUID_RE.test(v);
}

/** Résout l'auteur de la publication : session Supabase, puis fallback démo locale. */
async function resolvePublisher(): Promise<{ id: string; isDemo: boolean; email?: string | null }> {
  const { data: sess } = await supabase.auth.getSession();
  const fromSession = sess.session?.user;
  if (fromSession && isUuid(fromSession.id)) {
    return { id: fromSession.id, isDemo: false, email: fromSession.email };
  }

  const { data: userRes, error } = await supabase.auth.getUser();
  if (error) {
    console.error("Erreur Supabase détaillée (getUser):", error);
  }
  if (userRes.user && isUuid(userRes.user.id)) {
    return { id: userRes.user.id, isDemo: false, email: userRes.user.email };
  }

  const demo = getDemoSession();
  if (demo) {
    return { id: demo.id, isDemo: true, email: demo.email };
  }

  throw new Error("Vous devez être connecté pour publier une annonce.");
}


const categories = CATEGORY_OPTIONS;

const schema = z.object({
  nom: z.string().min(2, "Nom ou exploitation requis"),
  telephone: z.string().min(8, "Numéro trop court").max(15, "Numéro trop long"),
  whatsapp: z.string().optional(),
  titre: z.string().min(3, "Titre requis"),
  categorie: z.string().min(1, "Choisissez une catégorie"),
  quantite: z.string().min(1, "Quantité requise"),
  unite: z.string().min(1, "Unité requise"),
  prix: z.string().min(1, "Prix requis"),
  negociable: z.boolean(),
  region: z.string().min(1, "Région requise"),
  ville: z.string().min(2, "Ville/Commune requise"),
  description: z.string().optional(),
  trajetFrom: z.string().optional(),
  trajetTo: z.string().optional(),
  capaciteTonnes: z.string().optional(),
  race: z.string().optional(),
  sexe: z.enum(["male", "femelle", "couple"]).optional(),
  age: z.enum(["jeune", "adulte"]).optional(),
});

type FormData = z.infer<typeof schema>;

const STEP_FIELDS: Array<Array<keyof FormData>> = [
  ["categorie", "titre", "quantite", "unite", "prix", "region", "ville"],
  [],
  ["nom", "telephone"],
];

/** Régions affichées à l'étape 1 (libellés courts). */
const PUBLISH_REGION_OPTIONS = [
  { value: "Bamako (District)", label: "Bamako" },
  { value: "Sikasso", label: "Sikasso" },
  { value: "Ségou", label: "Ségou" },
  { value: "Mopti", label: "Mopti" },
  { value: "Kayes", label: "Kayes" },
  { value: "Koulikoro", label: "Koulikoro" },
  { value: "Gao", label: "Gao" },
  { value: "Tombouctou", label: "Tombouctou" },
  { value: "Kidal", label: "Kidal" },
  { value: "Ménaka", label: "Ménaka" },
  { value: "Taoudénit", label: "Taoudénit" },
];
const CULTURE_CATS = new Set([
  "cereales",
  "legumes",
  "fruits",
  "tubercules",
  "semences",
  "engrais",
  "pesticides",
]);

/** 6 Piliers Métiers — sélection formulaire Publier. */
const PILLAR_CHIPS: {
  id: string;
  label: string;
  defaultCat: string;
  cats: Set<string>;
}[] = [
  {
    id: "productions",
    label: "Productions brutes",
    defaultCat: "cereales",
    cats: new Set(["cereales", "legumes", "fruits", "tubercules"]),
  },
  {
    id: "elevage",
    label: "Élevage & Pêche",
    defaultCat: "betail",
    cats: new Set(["betail", "volaille", "pisciculture", "miel", "animaux"]),
  },
  {
    id: "transformes",
    label: "Transformés",
    defaultCat: "huiles",
    cats: new Set(["huiles", "farines", "jus", "autre"]),
  },
  {
    id: "intrants",
    label: "Intrants",
    defaultCat: "semences",
    cats: new Set(["semences", "engrais", "pesticides", "outillage", "materiel"]),
  },
  {
    id: "logistique",
    label: "Logistique",
    defaultCat: "camions",
    cats: new Set(["camions", "stockage", "transport"]),
  },
  {
    id: "services",
    label: "Services",
    defaultCat: "veterinaires",
    cats: new Set(["veterinaires", "maindoeuvre", "foncier"]),
  },
];

const ANNONCEUR_TYPES: { id: string; label: string; activeCls: string }[] = [
  { id: "Producteur", label: "Producteur", activeCls: "border-emerald-600 bg-emerald-600 text-white" },
  { id: "Coopérative", label: "Coopérative", activeCls: "border-amber-500 bg-amber-500 text-white" },
  { id: "Transformateur", label: "Transformateur", activeCls: "border-blue-600 bg-blue-600 text-white" },
  { id: "Fournisseur PRO", label: "Fournisseur PRO", activeCls: "border-orange-500 bg-orange-500 text-white" },
  { id: "Acheteur", label: "Acheteur", activeCls: "border-violet-600 bg-violet-600 text-white" },
];

/** Unités adaptatives selon le secteur / catégorie. */
function unitsForCategory(cat: string): { value: string; label: string }[] {
  if (cat === "pisciculture") {
    return [
      { value: "kg", label: "kg" },
      { value: "têtes", label: "têtes" },
    ];
  }
  if (LIVESTOCK_CATEGORIES.has(cat)) {
    return [
      { value: "têtes", label: "têtes" },
      { value: "unités", label: "unités" },
    ];
  }
  if (CULTURE_CATS.has(cat)) {
    return [
      { value: "kg", label: "kg" },
      { value: "tonnes", label: "tonnes" },
      { value: "sacs", label: "sacs" },
    ];
  }
  if (cat === "transport" || cat === "camions" || cat === "stockage") {
    return [
      { value: "trajet", label: "trajet" },
      { value: "tonnes", label: "tonnes" },
    ];
  }
  if (cat === "materiel" || cat === "outillage") {
    return [
      { value: "unité(s)", label: "unité(s)" },
      { value: "lot", label: "lot" },
    ];
  }
  return [
    { value: "kg", label: "kg" },
    { value: "unités", label: "unités" },
    { value: "sacs", label: "sacs" },
    { value: "lot", label: "lot" },
  ];
}

const STEPS = [
  { n: 1, label: "Annonce" },
  { n: 2, label: "Médias" },
  { n: 3, label: "Contact" },
];

/** Remonte le scroll de la carte Publier (pas la fenêtre / pas le main). */
function scrollPublierCardToTop(behavior: ScrollBehavior = "smooth") {
  if (typeof document === "undefined") return;
  document.querySelector("[data-publier-scroll]")?.scrollTo({ top: 0, behavior });
}

/** Remonte aussi le main app — évite le formulaire collé sous le header fixe (parcours focus=reel). */
function resetPublierPageScroll(behavior: ScrollBehavior = "auto") {
  if (typeof document === "undefined") return;
  document.querySelector("[data-app-scroll]")?.scrollTo({ top: 0, behavior });
  scrollPublierCardToTop(behavior);
}

/** Scroll interne uniquement vers la zone Réel (sans scrollIntoView document). */
function scrollPublierCardToReel(behavior: ScrollBehavior = "smooth") {
  if (typeof document === "undefined") return;
  const scroller = document.querySelector("[data-publier-scroll]");
  const reel = document.querySelector("[data-reel-upload]");
  if (!(scroller instanceof HTMLElement) || !(reel instanceof HTMLElement)) {
    scrollPublierCardToTop(behavior);
    return;
  }
  const nextTop =
    scroller.scrollTop + (reel.getBoundingClientRect().top - scroller.getBoundingClientRect().top) - 16;
  scroller.scrollTo({ top: Math.max(0, nextTop), behavior });
}

function SectionTitle({ icon: Icon, title }: { icon: React.ElementType; title: string }) {
  return (
    <div className="mb-2.5 flex items-center gap-2 border-b border-amber-100/80 pb-2">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 ring-1 ring-emerald-500/15">
        <Icon className="h-4 w-4 text-emerald-700" />
      </div>
      <h2 className="text-base font-bold tracking-tight text-slate-900">{title}</h2>
    </div>
  );
}

function FormGroup({ label, children, htmlFor, required }: { label: string; children: React.ReactNode; htmlFor?: string; required?: boolean }) {
  return (
    <div className="mb-2">
      <Label htmlFor={htmlFor} className="agro-label !mb-1 text-xs">
        {label}
        {required && <span className="text-destructive ml-0.5">*</span>}
      </Label>
      {children}
    </div>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-0.5 text-[11px] text-destructive font-medium">{message}</p>;
}

function StepProgress({ current }: { current: number }) {
  const pct = ((current - 1) / Math.max(1, STEPS.length - 1)) * 100;
  return (
    <div className="mb-4 px-1 sm:mb-5">
      <div className="relative flex items-center justify-between gap-2 sm:gap-4">
        <div
          aria-hidden
          className="absolute top-1/2 left-0 h-[2px] w-full -translate-y-1/2 bg-emerald-900/10"
        />
        <div
          aria-hidden
          className="absolute top-1/2 left-0 h-[2px] -translate-y-1/2 bg-gradient-to-r from-emerald-700 to-amber-600 transition-[width] duration-500 ease-out"
          style={{ width: `${pct}%` }}
        />
        {STEPS.map((s) => {
          const past = s.n < current;
          const active = s.n === current;
          const future = s.n > current;
          return (
            <div key={s.n} className="relative z-10 flex flex-1 flex-col items-center">
              <div
                aria-current={active ? "step" : undefined}
                className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-all select-none sm:h-9 sm:w-9 sm:text-[12px] ${
                  past
                    ? "bg-emerald-700 text-white shadow-sm shadow-emerald-900/20"
                    : active
                      ? "bg-emerald-700 text-white shadow-md shadow-emerald-900/25 ring-2 ring-amber-200/50"
                      : "border border-emerald-900/10 bg-gradient-to-b from-[#f0fdf4] to-white text-slate-600"
                } ${future ? "pointer-events-none" : ""}`}
              >
                {past ? <Check className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden /> : s.n}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex items-start justify-between">
        {STEPS.map((s) => {
          const past = s.n < current;
          const active = s.n === current;
          return (
            <div key={s.n} className="flex flex-1 flex-col items-center">
              <span
                className={`text-[10px] font-semibold sm:text-xs ${
                  active ? "text-gray-900" : past ? "text-agro-green-dark" : "text-gray-600"
                }`}
              >
                {s.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export type AnnonceFormProps = {
  /**
   * Mode FAB / bottom-sheet : ferme immédiatement après confirmation visuelle,
   * pendant que Supabase s'exécute en arrière-plan.
   */
  onOptimisticPublished?: () => void;
  /** Depuis Profil « Publier un Réel » : ouvre l’étape Médias et cible la zone vidéo. */
  focusReel?: boolean;
};

export function AnnonceForm({ onOptimisticPublished, focusReel = false }: AnnonceFormProps = {}) {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState<"forward" | "backward">("forward");
  const focusReelHandled = useRef(false);

  const [isRecording, setIsRecording] = useState(false);
  const [voiceDuration, setVoiceDuration] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBlobId, setAudioBlobId] = useState<string | null>(null);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [recError, setRecError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const durationTimerRef = useRef<number | null>(null);
  const MAX_AUDIO_SEC = 30;

  const [sameWhatsapp, setSameWhatsapp] = useState(true);
  const [pilier, setPilier] = useState<string>("");
  const [typeAnnonceur, setTypeAnnonceur] = useState<string>("Producteur");
  const [submitted, setSubmitted] = useState(false);
  const [photos, setPhotos] = useState<{ id: string; url: string; sizeKb: number; blobId: string }[]>([]);
  const [compressing, setCompressing] = useState(false);
  const [reelVideo, setReelVideo] = useState<{
    blobId: string;
    thumbBlobId: string;
    url: string;
    duration: number;
    sizeKb: number;
  } | null>(null);
  const [compressingVideo, setCompressingVideo] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  /** Pays du numéro de téléphone (Espace AES + diaspora) — Mali par défaut. */
  const [telCountry, setTelCountry] = useState<CountryIso>(DEFAULT_COUNTRY_ISO);
  const [waCountry, setWaCountry] = useState<CountryIso>(DEFAULT_COUNTRY_ISO);
  /** Pays de dépôt de l'annonce (Mali, Burkina Faso, Niger). */
  const [annoncePays, setAnnoncePays] = useState<UesCountryIso>("ML");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const { data: planStatus } = usePlanStatus();
  const isPro = !!(planStatus?.isPro);
  const effectiveMaxPhotos = isPro ? MAX_PHOTOS_PRO : MAX_PHOTOS_FREEMIUM;
  /** Annonces occupant un emplacement du quota Freemium (toutes sauf « vendu »). */
  const annoncesAuQuota = useStore(
    (s) => s.annonces.filter((a) => a.ownedByMe && a.status !== "vendu").length,
  );
  /** Plafond Freemium atteint — publication bloquée au profit du tunnel PRO. */
  const quotaFreemiumAtteint = !isPro && annoncesAuQuota >= MAX_ANNONCES_FREEMIUM;

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    getValues,
    trigger,
    reset,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      nom: "",
      telephone: "",
      whatsapp: "",
      titre: "",
      categorie: "",
      quantite: "",
      unite: "kg",
      prix: "",
      negociable: false,
      region: "",
      ville: "",
      description: "",
      trajetFrom: "",
      trajetTo: "",
      capaciteTonnes: "",
      race: "",
      sexe: undefined,
      age: undefined,
    },
    mode: "onTouched",
  });

  const categorie = watch("categorie");
  const unite = watch("unite");
  const quantityUnits = unitsForCategory(categorie ?? "");
  const isLivestock = LIVESTOCK_CATEGORIES.has(categorie ?? "");
  const isTransport = categorie === "transport" || categorie === "camions" || categorie === "stockage";
  const sexe = watch("sexe");
  const age = watch("age");
  const prixNegociable = watch("negociable");
  const selectedRegion = watch("region");
  const selectedVille = watch("ville");
  const cerclesForRegion = getCerclesForRegion(selectedRegion);
  /** Pays de dépôt — Mali = référentiel existant (zéro régression), BF/NE = référentiel régional. */
  const annonceRegionOptions: { value: string; label: string }[] =
    annoncePays === "ML"
      ? PUBLISH_REGION_OPTIONS
      : uesRegionsFor(annoncePays).map((r) => ({ value: r, label: r }));
  const annonceVilleOptions: readonly string[] =
    annoncePays === "ML"
      ? cerclesForRegion
      : uesVillesFor(annoncePays, selectedRegion);
  const activePillar = PILLAR_CHIPS.find((p) => p.id === pilier);
  const categoryChoices = activePillar
    ? categories.filter((c) => activePillar.cats.has(c.value))
    : categories;

  /* Aligne l'unité sur le secteur dès qu'il change */
  useEffect(() => {
    const opts = unitsForCategory(categorie ?? "");
    if (!opts.some((u) => u.value === unite)) {
      setValue("unite", opts[0]?.value ?? "kg", { shouldDirty: true });
    }
  }, [categorie, unite, setValue]);

  /* Réinitialise le cercle/commune s'il ne correspond plus à la région/pays */
  useEffect(() => {
    if (!selectedRegion || annonceVilleOptions.length === 0) return;
    if (selectedVille && !annonceVilleOptions.includes(selectedVille)) {
      setValue("ville", "", { shouldDirty: true, shouldValidate: true });
    }
  }, [selectedRegion, selectedVille, annonceVilleOptions, setValue]);

  // Hydrate depuis brouillon local si disponible, sinon initialise un formulaire vierge.
  const readyRef = useRef(false);
  useEffect(() => {
    let alive = true;
    const emptyValues: FormData = {
      nom: "",
      telephone: "",
      whatsapp: "",
      titre: "",
      categorie: "",
      quantite: "",
      unite: "kg",
      prix: "",
      negociable: false,
      region: "",
      ville: "",
      description: "",
      trajetFrom: "",
      trajetTo: "",
      capaciteTonnes: "",
      race: "",
      sexe: undefined,
      age: undefined,
    };

    const hydrateFromDraft = async () => {
      const draft = loadDraft();
      if (!alive) return;

      if (!draft) {
        reset(emptyValues);
        setStep(1);
        setDirection("forward");
        setSameWhatsapp(true);
        setPilier("");
        setTypeAnnonceur("Producteur");
        setSubmitted(false);
        setPhotos([]);
        setReelVideo(null);
        setAudioBlobId(null);
        setAudioUrl(null);
        setVoiceDuration(0);
        setIsRecording(false);
        setAudioPlaying(false);
        setRecError(null);
        readyRef.current = true;
        return;
      }

      const fields = draft.fields as Partial<FormData>;
      reset({
        ...emptyValues,
        ...fields,
      });
      setStep(Math.min(Math.max(draft.step || 1, 1), STEPS.length));
      setDirection("forward");
      setSameWhatsapp(draft.sameWhatsapp ?? true);
      setSubmitted(false);
      setAudioBlobId(draft.audio?.blobId ?? null);
      setVoiceDuration(draft.audio?.duration ?? 0);
      setIsRecording(false);
      setAudioPlaying(false);
      setRecError(null);

      const restoredPhotos: { id: string; url: string; sizeKb: number; blobId: string }[] = [];
      for (const p of draft.photos ?? []) {
        const blob = await getBlob(p.blobId).catch(() => null);
        if (!alive || !blob) continue;
        restoredPhotos.push({
          id: p.id,
          blobId: p.blobId,
          sizeKb: p.sizeKb,
          url: URL.createObjectURL(blob),
        });
      }
      if (alive) setPhotos(restoredPhotos);

      if (draft.video?.blobId) {
        const videoBlob = await getBlob(draft.video.blobId).catch(() => null);
        if (alive && videoBlob) {
          setReelVideo({
            blobId: draft.video.blobId,
            thumbBlobId: draft.video.thumbBlobId,
            url: URL.createObjectURL(videoBlob),
            duration: draft.video.duration,
            sizeKb: draft.video.sizeKb,
          });
        }
      } else if (alive) {
        setReelVideo(null);
      }

      if (draft.audio?.blobId) {
        const audioBlob = await getBlob(draft.audio.blobId).catch(() => null);
        if (alive && audioBlob) setAudioUrl(URL.createObjectURL(audioBlob));
      } else if (alive) {
        setAudioUrl(null);
      }

      const draftedCat = fields.categorie ?? "";
      const draftedPillar = PILLAR_CHIPS.find((p) => p.cats.has(draftedCat))?.id ?? "";
      setPilier(draftedPillar);
      readyRef.current = true;
    };

    void hydrateFromDraft();

    // eslint-disable-next-line react-hooks/exhaustive-deps
    return () => {
      alive = false;
    };
  }, []);

  /** Profil → « Publier un Réel » : étape Médias + scroll interne (sans coller sous le header). */
  useEffect(() => {
    if (!focusReel || focusReelHandled.current) return;
    let cancelled = false;
    const tick = window.setInterval(() => {
      if (!readyRef.current || cancelled) return;
      window.clearInterval(tick);
      focusReelHandled.current = true;
      setDirection("forward");
      setStep(2);
      /* Remet la page à zéro puis cible la zone vidéo dans la carte uniquement */
      resetPublierPageScroll("auto");
      window.setTimeout(() => {
        if (cancelled) return;
        scrollPublierCardToReel("smooth");
        successToast("Ajoutez votre Réel", "Choisissez une vidéo courte (15–30 s) ci-dessous.");
        /* Retire ?focus=reel pour ne pas re-déclencher au retour d’étape */
        void navigate({ to: "/publier", search: {}, replace: true });
      }, 280);
    }, 40);
    return () => {
      cancelled = true;
      window.clearInterval(tick);
    };
  }, [focusReel, navigate]);

  // Pré-remplissage léger depuis le profil (uniquement champs contact encore vides)
  useEffect(() => {
    let alive = true;
    (async () => {
      const { data: userRes } = await supabase.auth.getUser();
      const uid = userRes.user?.id;
      if (!uid) return;
      const { data: prof } = await supabase
        .from("profiles")
        .select("nom,prenom,telephone,whatsapp,region,ville")
        .eq("id", uid)
        .maybeSingle();
      if (!alive || !prof) return;
      const strip = (v?: string | null) =>
        (v ?? "").replace(/^\+?223/, "").replace(/\s+/g, "").trim();
      const setIfEmpty = (k: keyof FormData, v?: string | null) => {
        if (!v) return;
        const current = (getValues(k) as string | undefined) ?? "";
        if (current.trim() === "") setValue(k, v as never, { shouldDirty: false });
      };
      const nomComplet = [prof.prenom, prof.nom].filter(Boolean).join(" ").trim();
      setIfEmpty("nom", nomComplet);
      const tel = strip(prof.telephone);
      const wa = strip(prof.whatsapp);
      setIfEmpty("telephone", tel);
      if (wa && tel && wa !== tel) {
        setSameWhatsapp(false);
        setIfEmpty("whatsapp", wa);
      }
      setIfEmpty("region", prof.region);
      setIfEmpty("ville", prof.ville);
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const values = watch();
  useEffect(() => {
    if (!readyRef.current) return;
    const photosMeta: DraftPhoto[] = photos.map((p) => ({ id: p.id, blobId: p.blobId, sizeKb: p.sizeKb }));
    saveDraft({
      fields: values as never,
      photos: photosMeta,
      audio: audioBlobId ? { blobId: audioBlobId, duration: voiceDuration } : null,
      video: reelVideo
        ? {
            blobId: reelVideo.blobId,
            thumbBlobId: reelVideo.thumbBlobId,
            duration: reelVideo.duration,
            sizeKb: reelVideo.sizeKb,
          }
        : null,
      sameWhatsapp,
      step,
      updatedAt: Date.now(),
    });
  }, [values, photos, audioBlobId, voiceDuration, reelVideo, sameWhatsapp, step]);

  useEffect(() => {
    resetPublierPageScroll("smooth");
  }, [step]);

  const goNext = async () => {
    const fields = STEP_FIELDS[step - 1];
    const ok = fields.length ? await trigger(fields) : true;
    if (!ok) return;
    setDirection("forward");
    setStep((s) => Math.min(STEPS.length, s + 1));
  };

  const goPrev = () => {
    setDirection("backward");
    setStep((s) => Math.max(1, s - 1));
  };

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onOnline = () => {
      void syncQueue();
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, []);

  async function uploadOne(userId: string, blobId: string, kind: "photo" | "audio"): Promise<string | null> {
    const blob = await getBlob(blobId).catch(() => null);
    if (!blob) return null;
    const ext = kind === "audio" ? "webm" : imageExtFromBlob(blob);
    const path = `${userId}/${blobId}.${ext}`;
    const { error: upErr } = await supabase.storage.from("annonces").upload(path, blob, {
      contentType:
        blob.type ||
        (kind === "audio" ? "audio/webm" : ext === "webp" ? "image/webp" : "image/jpeg"),
      upsert: true,
    });
    if (upErr) throw upErr;
    const { data: signed, error: sigErr } = await supabase.storage
      .from("annonces")
      .createSignedUrl(path, 60 * 60 * 24 * 365);
    if (sigErr) throw sigErr;
    return signed?.signedUrl ?? null;
  }

  const onSubmit = async (data: FormData) => {
    if (submitting) return;
    /* Garde Freemium — plafond d'annonces actives atteint : on route vers le tunnel PRO. */
    if (quotaFreemiumAtteint) {
      setShowUpgradeModal(true);
      errorToast(
        "Plafond Freemium atteint",
        `Vous avez déjà ${MAX_ANNONCES_FREEMIUM} annonces actives. Passez à PRO pour publier sans limite.`,
      );
      return;
    }
    setSubmitError(null);
    setSubmitting(true);

    if (!isValidNationalPhone(telCountry, toNationalDigits(data.telephone, getCountry(telCountry)))) {
      setSubmitError("Numéro de téléphone invalide pour le pays sélectionné.");
      setSubmitting(false);
      return;
    }
    const tel = toE164(telCountry, data.telephone);
    const wa = sameWhatsapp
      ? tel
      : data.whatsapp?.trim()
        ? toE164(waCountry, data.whatsapp)
        : tel;
    const isLive = LIVESTOCK_CATEGORIES.has(data.categorie);
    const isTransportCat =
      data.categorie === "transport" ||
      data.categorie === "camions" ||
      data.categorie === "stockage";
    const quantiteLabel = `${data.quantite.trim()} ${data.unite}`.trim();
    const localPhotoUrls = photos.map((p) => p.url).filter(Boolean);
    const optimisticId = `opt_${Date.now()}`;

    const buildLocalAnnonce = (id: string, photo?: string, audio?: string | null, vendeurId?: string) => ({
      id,
      titre: data.titre.trim(),
      categorie: data.categorie,
      prix: Number(String(data.prix).replace(/\s/g, "")) || 0,
      negociable: data.negociable,
      urgent: false,
      region: data.region,
      ville: data.ville.trim(),
      quantite: quantiteLabel,
      description: data.description?.trim() || undefined,
      photo: photo || localPhotoUrls[0],
      audioUrl: audio ?? audioUrl ?? undefined,
      vendeur: data.nom.trim(),
      vendeurActivite: typeAnnonceur,
      vendeurId: vendeurId ?? "pending",
      telephone: tel,
      whatsapp: wa,
      status: "masque" as const,
      ...(isLive
        ? { race: data.race || undefined, sexe: data.sexe, age: data.age }
        : {}),
      ...(isTransportCat
        ? {
            trajetFrom: data.trajetFrom?.trim() || undefined,
            trajetTo: data.trajetTo?.trim() || undefined,
            capaciteTonnes: data.capaciteTonnes ? Number(data.capaciteTonnes) : undefined,
          }
        : {}),
    });

    const finishOptimisticUi = () => {
      store.updateProfile({
        nom: data.nom.trim(),
        telephone: tel,
        whatsapp: wa,
        region: data.region,
        villeExacte: data.ville.trim(),
        activite: typeAnnonceur,
      });
      clearDraft();
      successToast("Annonce enregistrée !", "Consultez-la dans Mes annonces (validation marché).");
      setSubmitted(true);
      setSubmitting(false);
      if (onOptimisticPublished) {
        onOptimisticPublished();
        window.setTimeout(() => setSubmitted(false), 400);
        return;
      }
      window.setTimeout(() => {
        setSubmitted(false);
        try {
          void navigate({ to: "/mes-annonces", search: {} });
        } catch {
          if (typeof window !== "undefined") window.location.assign("/mes-annonces");
        }
      }, 900);
    };

    // 1) Affichage immédiat (optimistic) — jamais attendre le réseau
    store.addAnnonce(buildLocalAnnonce(optimisticId));
    finishOptimisticUi();

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      enqueue({
        titre: data.titre.trim(),
        categorie: data.categorie,
        prix: Number(String(data.prix).replace(/\s/g, "")) || 0,
        negociable: !!data.negociable,
        urgent: false,
        region: data.region,
        ville: data.ville.trim(),
        quantite: quantiteLabel,
        description: data.description?.trim() || null,
        race: isLive ? data.race ?? null : null,
        sexe: isLive ? data.sexe ?? null : null,
        age: isLive ? data.age ?? null : null,
        photoBlobIds: photos.map((p) => p.blobId),
        audioBlobId: audioBlobId ?? null,
        trajetFrom: isTransportCat ? data.trajetFrom?.trim() || null : null,
        trajetTo: isTransportCat ? data.trajetTo?.trim() || null : null,
        capaciteTonnes: isTransportCat ? (data.capaciteTonnes ? Number(data.capaciteTonnes) : null) : null,
      });
      successToast(
        "Connexion instable",
        "Votre offre est sauvegardée localement et sera publiée automatiquement dès le retour du réseau Orange/Moov/Wave !",
      );
      return;
    }

    // 2) Insertion Supabase silencieuse en arrière-plan
    void (async () => {
      try {
        const publisher = await resolvePublisher();

        if (publisher.isDemo || !isUuid(publisher.id)) {
          store.supprimer(optimisticId);
          store.addAnnonce(buildLocalAnnonce(`local_${Date.now()}`, undefined, undefined, publisher.id));
          return;
        }

        const userId = publisher.id;
        const photoUrls: string[] = [];
        for (const p of photos) {
          try {
            const url = await uploadOne(userId, p.blobId, "photo");
            if (url) photoUrls.push(url);
          } catch (upErr) {
            console.error("Erreur Supabase détaillée (upload photo):", upErr);
            throw upErr;
          }
        }

        let audioUploaded: string | null = null;
        if (audioBlobId) {
          try {
            audioUploaded = await uploadOne(userId, audioBlobId, "audio");
          } catch (upErr) {
            console.error("Erreur Supabase détaillée (upload audio):", upErr);
          }
        }

        const { error: profErr } = await supabase.from("profiles").upsert(
          {
            id: userId,
            nom: data.nom.trim(),
            telephone: tel,
            whatsapp: wa,
            region: data.region,
            ville: data.ville.trim(),
            activite: typeAnnonceur,
          } as never,
          { onConflict: "id" },
        );
        if (profErr) {
          console.error("Erreur Supabase détaillée (profiles upsert):", profErr);
        }

        const payload: Record<string, unknown> = {
          vendeur_id: userId,
          titre: data.titre.trim(),
          categorie: data.categorie,
          prix: Number(String(data.prix).replace(/\s/g, "")) || 0,
          negociable: !!data.negociable,
          urgent: false,
          region: data.region,
          ville: data.ville.trim(),
          quantite: quantiteLabel,
          description: data.description?.trim() || null,
          race: isLive ? data.race ?? null : null,
          sexe: isLive ? data.sexe ?? null : null,
          age: isLive ? data.age ?? null : null,
          photos: photoUrls,
          description_vocale_url: audioUploaded,
          status: "masque",
        };
        if (isTransportCat) {
          payload.trajet_from = data.trajetFrom?.trim() || null;
          payload.trajet_to = data.trajetTo?.trim() || null;
          payload.capacite_tonnes = data.capaciteTonnes ? Number(data.capaciteTonnes) : null;
        }

        let insertedId: string | undefined;
        const { data: inserted, error: insErr } = await supabase
          .from("annonces")
          .insert(payload as never)
          .select("id")
          .single();

        if (insErr) {
          console.error("Erreur Supabase détaillée:", insErr);
          if (/trajet_|capacite_/i.test(insErr.message)) {
            delete payload.trajet_from;
            delete payload.trajet_to;
            delete payload.capacite_tonnes;
            const retry = await supabase
              .from("annonces")
              .insert(payload as never)
              .select("id")
              .single();
            if (retry.error) throw retry.error;
            insertedId = (retry.data as { id?: string } | null)?.id;
          } else if (/foreign key|vendeur_id|violates/i.test(insErr.message)) {
            store.supprimer(optimisticId);
            store.addAnnonce(
              buildLocalAnnonce(`local_${Date.now()}`, photoUrls[0], audioUploaded, userId),
            );
            return;
          } else {
            throw insErr;
          }
        } else {
          insertedId = (inserted as { id?: string } | null)?.id;
        }

        for (const p of photos) void deleteBlob(p.blobId).catch(() => {});
        if (audioBlobId) void deleteBlob(audioBlobId).catch(() => {});
        if (reelVideo) {
          try {
            const videoBlob = await getBlob(reelVideo.blobId).catch(() => null);
            const thumbBlob = await getBlob(reelVideo.thumbBlobId).catch(() => null);
            if (videoBlob && thumbBlob) {
              await publishReel({
                userId,
                video: videoBlob,
                thumbnail: thumbBlob,
                description: data.titre.trim() || data.description?.trim() || quantiteLabel,
                region: data.region,
              });
            }
          } catch (reelErr) {
            console.error("Erreur publication Reel:", reelErr);
          } finally {
            void deleteBlob(reelVideo.blobId).catch(() => {});
            void deleteBlob(reelVideo.thumbBlobId).catch(() => {});
          }
        }

        store.supprimer(optimisticId);
        store.addAnnonce(
          buildLocalAnnonce(
            insertedId ?? `local_${Date.now()}`,
            photoUrls[0],
            audioUploaded,
            userId,
          ),
        );
        await refreshAnnoncesFromSupabase().catch(() => {});
      } catch (err) {
        console.error("Erreur Supabase détaillée (sync arrière-plan):", err);
        const msg =
          err && typeof err === "object" && "message" in err && typeof (err as { message: unknown }).message === "string"
            ? (err as { message: string }).message
            : err instanceof Error
              ? err.message
              : "Synchronisation échouée — l'annonce reste visible localement.";
        if (/connecté|authenticated|session/i.test(msg)) {
          store.supprimer(optimisticId);
          errorToast("Publication échouée", msg);
          return;
        }
        errorToast("Synchronisation en cours…", msg);
      }
    })();
  };

  // ----- Audio recording (MediaRecorder, max 30s) -----
  useEffect(() => {
    return () => {
      if (durationTimerRef.current) window.clearInterval(durationTimerRef.current);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, []);

  async function startRecording() {
    setRecError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setRecError("Enregistrement audio non supporté sur ce navigateur.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      audioChunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size) audioChunksRef.current.push(e.data);
      };
      mr.onstop = async () => {
        const blob = new Blob(audioChunksRef.current, { type: mr.mimeType || "audio/webm" });
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        const bid = newBlobId("audio");
        try { await putBlob(bid, blob); setAudioBlobId(bid); } catch { /* noop */ }
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };
      mediaRecorderRef.current = mr;
      mr.start();
      setIsRecording(true);
      setVoiceDuration(0);
      durationTimerRef.current = window.setInterval(() => {
        setVoiceDuration((d) => {
          if (d + 1 >= MAX_AUDIO_SEC) {
            stopRecording();
            return MAX_AUDIO_SEC;
          }
          return d + 1;
        });
      }, 1000);
    } catch (err) {
      setRecError("Impossible d'accéder au micro. Vérifiez les autorisations.");
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    if (durationTimerRef.current) {
      window.clearInterval(durationTimerRef.current);
      durationTimerRef.current = null;
    }
    setIsRecording(false);
  }

  const toggleRecording = () => (isRecording ? stopRecording() : startRecording());

  function deleteAudio() {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    if (audioBlobId) void deleteBlob(audioBlobId).catch(() => {});
    setAudioBlobId(null);
    setAudioUrl(null);
    setVoiceDuration(0);
    setAudioPlaying(false);
  }

  function togglePlay() {
    const el = audioElRef.current;
    if (!el) return;
    if (audioPlaying) {
      el.pause();
      setAudioPlaying(false);
    } else {
      el.play();
      setAudioPlaying(true);
    }
  }

  const addPhotoFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (!files.length) return;
    const remaining = effectiveMaxPhotos - photos.length;
    if (remaining <= 0) {
      if (!isPro) setShowUpgradeModal(true);
      else errorToast("Limite atteinte", `Maximum ${effectiveMaxPhotos} photos par annonce.`);
      return;
    }
    setCompressing(true);
    try {
      const next: { id: string; url: string; sizeKb: number; blobId: string }[] = [];
      for (const file of files.slice(0, remaining)) {
        const compressed = await compressAnnonceImage(file);
        const bid = newBlobId("photo");
        try {
          await putBlob(bid, compressed);
        } catch {
          /* noop */
        }
        next.push({
          id: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`,
          url: URL.createObjectURL(compressed),
          sizeKb: bytesToKb(compressed.size),
          blobId: bid,
        });
      }
      setPhotos((prev) => [...prev, ...next]);
    } finally {
      setCompressing(false);
    }
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;
    await addPhotoFiles(files);
    e.target.value = "";
  };

  const removePhoto = (id: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.url);
      if (target) void deleteBlob(target.blobId).catch(() => {});
      return prev.filter((p) => p.id !== id);
    });
  };

  const addReelVideo = async (file: File) => {
    setCompressingVideo(true);
    try {
      const compressed = await compressAnnonceReelVideo(file);
      const bid = newBlobId("video");
      const thumbId = newBlobId("photo");
      await putBlob(bid, compressed.blob);
      await putBlob(thumbId, compressed.thumbnail);
      setReelVideo((prev) => {
        if (prev) URL.revokeObjectURL(prev.url);
        return {
          blobId: bid,
          thumbBlobId: thumbId,
          url: URL.createObjectURL(compressed.blob),
          duration: Math.round(compressed.durationSec),
          sizeKb: reelBytesToKb(compressed.blob.size),
        };
      });
    } catch (err) {
      errorToast(
        "Vidéo refusée",
        err instanceof Error ? err.message : "Impossible de compresser la vidéo.",
      );
    } finally {
      setCompressingVideo(false);
    }
  };

  const handleVideoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await addReelVideo(file);
    e.target.value = "";
  };

  const removeReelVideo = () => {
    setReelVideo((prev) => {
      if (!prev) return null;
      URL.revokeObjectURL(prev.url);
      void deleteBlob(prev.blobId).catch(() => {});
      void deleteBlob(prev.thumbBlobId).catch(() => {});
      return null;
    });
  };

  const stepAnim = direction === "forward" ? "step-in-right" : "step-in-left";

  return (
    <form
      onSubmit={handleSubmit(onSubmit, (errs) => {
        // Rediriger l'utilisateur vers la première étape contenant une erreur.
        for (let i = 0; i < STEP_FIELDS.length; i++) {
          if (STEP_FIELDS[i].some((f) => (errs as Record<string, unknown>)[f])) {
            setStep(i + 1);
            break;
          }
        }
        setSubmitError("Certains champs sont incomplets. Vérifiez les étapes marquées et réessayez.");
      })}
      className="mx-auto flex w-full min-w-0 flex-col pb-0"
    >
      <div className="mx-auto flex w-full min-w-0 flex-col overflow-hidden">
      {/* En-tête tunnel — stable sur toutes les étapes */}
      <div className="shrink-0 pb-3 text-center">
        <h1 className="font-sans text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl">
          Déposer une annonce sur Nièta Agro
        </h1>
        <p className="mt-1 text-xs font-medium text-amber-800/80 sm:text-sm">
          Atteignez des milliers d&apos;acheteurs au Mali · Étape {step}/{STEPS.length}
        </p>
      </div>

      <StepProgress current={step} />

      <div key={step} className={`${stepAnim} w-full min-w-0 space-y-3`}>
        {step === 1 && (
          <>
              <FormGroup label="Pilier Métier" required>
                <div className="mb-2 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  {PILLAR_CHIPS.map((p) => {
                    const active = pilier === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setPilier(p.id);
                          setValue("categorie", p.defaultCat, {
                            shouldValidate: true,
                            shouldDirty: true,
                          });
                        }}
                        className={`inline-flex h-10 w-full min-w-0 cursor-pointer items-center justify-center rounded-xl px-2 text-[11px] font-bold tracking-tight transition-all duration-200 sm:text-xs ${
                          active
                            ? "border-2 border-emerald-700 bg-emerald-700 text-white shadow-md shadow-emerald-900/25"
                            : "border border-emerald-900/10 bg-gradient-to-b from-[#f0fdf4] to-white text-slate-700 hover:border-emerald-600/25 hover:shadow-sm"
                        }`}
                        aria-pressed={active}
                      >
                        <span className="truncate">{p.label}</span>
                      </button>
                    );
                  })}
                </div>
              </FormGroup>

              <FormGroup label="Type d'annonceur" required>
                <div className="flex flex-wrap gap-2">
                  {ANNONCEUR_TYPES.map((t) => {
                    const active = typeAnnonceur === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTypeAnnonceur(t.id)}
                        className={`inline-flex h-9 cursor-pointer items-center rounded-full border px-3 text-[11px] font-bold tracking-tight transition-all duration-200 ${
                          active
                            ? t.activeCls
                            : "border-emerald-900/10 bg-gradient-to-b from-[#f0fdf4] to-white text-slate-700 hover:border-emerald-600/25"
                        }`}
                        aria-pressed={active}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </FormGroup>

              <FormGroup label="Catégorie précise" htmlFor="categorie" required>
                <select
                  id="categorie"
                  className="agro-input min-h-12 cursor-pointer appearance-none rounded-xl bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNiIgaGVpZ2h0PSIxNiIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9ImN1cnJlbnRDb2xvciIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxwYXRoIGQ9Im02IDkgNiA2IDYtNiIvPjwvc3ZnPg==')] bg-[length:1rem] bg-[right_0.75rem_center] bg-no-repeat px-4 py-3 pr-10 text-slate-700"
                  {...register("categorie")}
                >
                  <option value="">
                    {pilier ? "Préciser la catégorie" : "Choisissez d'abord un pilier"}
                  </option>
                  {categoryChoices.map((cat) => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </select>
                <FieldError message={errors.categorie?.message} />
              </FormGroup>

              <FormGroup label="Titre de l'offre" htmlFor="titre" required>
                <Input
                  id="titre"
                  placeholder='Ex: "Sac de Mil 50kg - Ségou"'
                  className="agro-input h-auto min-h-12 rounded-xl px-4 py-3 placeholder:text-slate-400/80"
                  {...register("titre")}
                />
                <FieldError message={errors.titre?.message} />
              </FormGroup>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <FormGroup label="Quantité disponible" htmlFor="quantite" required>
                  <div className="flex items-stretch gap-3">
                    <input
                      id="quantite"
                      type="text"
                      inputMode="decimal"
                      placeholder="Ex: 50"
                      className="agro-input min-h-12 min-w-0 flex-1 rounded-xl px-4 py-3 placeholder:text-slate-400/80"
                      {...register("quantite")}
                    />
                    <select
                      id="unite"
                      aria-label="Unité de quantité"
                      className="agro-input min-h-12 w-[8.5rem] shrink-0 cursor-pointer appearance-none rounded-xl bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNiIgaGVpZ2h0PSIxNiIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9ImN1cnJlbnRDb2xvciIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxwYXRoIGQ9Im02IDkgNiA2IDYtNiIvPjwvc3ZnPg==')] bg-[length:1rem] bg-[right_0.5rem_center] bg-no-repeat px-4 py-3 pr-8 font-semibold text-slate-800"
                      {...register("unite")}
                    >
                      {quantityUnits.map((u) => (
                        <option key={u.value} value={u.value}>
                          {u.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <FieldError message={errors.quantite?.message ?? errors.unite?.message} />
                </FormGroup>

                <FormGroup label="Prix (FCFA)" htmlFor="prix" required>
                  <div className="flex min-h-12 items-stretch overflow-hidden rounded-xl border border-input bg-card">
                    <input
                      id="prix"
                      type="number"
                      placeholder="Ex: 25000"
                      className="min-w-0 flex-1 bg-transparent py-3 pl-4 pr-3 text-foreground outline-none placeholder:text-slate-400/80 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                      {...register("prix")}
                    />
                    <span className="flex shrink-0 items-center justify-center border-l border-input bg-muted px-4 text-sm font-semibold text-muted-foreground">
                      FCFA
                    </span>
                  </div>
                  <FieldError message={errors.prix?.message} />
                </FormGroup>
              </div>

              <FormGroup label="Pays de dépôt" htmlFor="annonce-pays" required>
                <select
                  id="annonce-pays"
                  className="agro-input min-h-12 cursor-pointer appearance-none rounded-xl bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNiIgaGVpZ2h0PSIxNiIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9ImN1cnJlbnRDb2xvciIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxwYXRoIGQ9Im02IDkgNiA2IDYtNiIvPjwvc3ZnPg==')] bg-[length:1rem] bg-[right_0.75rem_center] bg-no-repeat px-4 py-3 pr-10 text-slate-700"
                  value={annoncePays}
                  onChange={(e) => {
                    setAnnoncePays(e.target.value as UesCountryIso);
                    setValue("region", "", { shouldDirty: true });
                    setValue("ville", "", { shouldDirty: true });
                  }}
                >
                  {UES_PAYS.map((p) => (
                    <option key={p.iso} value={p.iso}>
                      {p.flag} {p.name}
                    </option>
                  ))}
                </select>
              </FormGroup>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <FormGroup label="Région" htmlFor="region" required>
                  <select
                    id="region"
                    className="agro-input min-h-12 cursor-pointer appearance-none rounded-xl bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNiIgaGVpZ2h0PSIxNiIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9ImN1cnJlbnRDb2xvciIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxwYXRoIGQ9Im02IDkgNiA2IDYtNiIvPjwvc3ZnPg==')] bg-[length:1rem] bg-[right_0.75rem_center] bg-no-repeat px-4 py-3 pr-10 text-slate-700"
                    {...register("region")}
                  >
                    <option value="">Choisir une région</option>
                    {annonceRegionOptions.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                  <FieldError message={errors.region?.message} />
                </FormGroup>

                <FormGroup
                  label={annoncePays === "ML" ? "Cercle / Commune" : "Ville / Commune"}
                  htmlFor="ville"
                  required
                >
                  <select
                    id="ville"
                    className="agro-input min-h-12 cursor-pointer appearance-none rounded-xl bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNiIgaGVpZ2h0PSIxNiIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9ImN1cnJlbnRDb2xvciIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxwYXRoIGQ9Im02IDkgNiA2IDYtNiIvPjwvc3ZnPg==')] bg-[length:1rem] bg-[right_0.75rem_center] bg-no-repeat px-4 py-3 pr-10 text-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={!selectedRegion || annonceVilleOptions.length === 0}
                    {...register("ville")}
                  >
                    <option value="">
                      {!selectedRegion
                        ? "Choisir d’abord une région"
                        : annonceVilleOptions.length === 0
                          ? annoncePays === "ML"
                            ? "Aucun cercle listé"
                            : "Aucune ville listée"
                          : annoncePays === "ML"
                            ? "Choisir un cercle / commune"
                            : "Choisir une ville / commune"}
                    </option>
                    {annonceVilleOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <FieldError message={errors.ville?.message} />
                </FormGroup>
              </div>

              {isTransport && (
                <div className="mb-2 space-y-2 rounded-xl border border-agro-green/20 bg-agro-green/5 p-2.5">
                  <p className="text-[11px] font-bold text-agro-green-dark">Itinéraire & capacité</p>
                  <FormGroup label="Départ" htmlFor="trajetFrom">
                    <Input id="trajetFrom" placeholder="Ex: Bamako" className="agro-input h-auto min-h-12 px-4 py-3 placeholder:text-slate-400/80" {...register("trajetFrom")} />
                  </FormGroup>
                  <FormGroup label="Arrivée" htmlFor="trajetTo">
                    <Input id="trajetTo" placeholder="Ex: Ségou" className="agro-input h-auto min-h-12 px-4 py-3 placeholder:text-slate-400/80" {...register("trajetTo")} />
                  </FormGroup>
                  <FormGroup label="Capacité (tonnes)" htmlFor="capaciteTonnes">
                    <Input id="capaciteTonnes" type="number" placeholder="Ex: 10" className="agro-input h-auto min-h-12 px-4 py-3 placeholder:text-slate-400/80" {...register("capaciteTonnes")} />
                  </FormGroup>
                </div>
              )}

              <div className="mb-1 flex items-center gap-2.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 dark:border-white/20 dark:bg-white/5">
                <Checkbox
                  id="negociable"
                  checked={prixNegociable}
                  onCheckedChange={(checked) => setValue("negociable", checked === true)}
                  className="h-5 w-5 shrink-0 border-2 border-slate-500 data-[state=checked]:border-[#10b981] data-[state=checked]:bg-[#10b981]"
                />
                <div className="min-w-0">
                  <Label
                    htmlFor="negociable"
                    className="cursor-pointer text-sm font-semibold tracking-tight text-slate-900 dark:text-white"
                  >
                    Prix négociable
                  </Label>
                  <p className="text-[11px] font-medium leading-snug text-slate-700 dark:text-slate-300">
                    Permet aux acheteurs de vous proposer un prix
                  </p>
                </div>
              </div>

            {isLivestock && (
              <div className="rounded-xl border border-slate-200 p-3 dark:border-white/10">
                <SectionTitle icon={PawPrint} title="Détails de l'animal" />

                <FormGroup label="Race" htmlFor="race">
                  <Input
                    id="race"
                    placeholder="Ex: Zébu Peul, N'Dama, Poulet local..."
                    className="agro-input h-auto min-h-12 px-4 py-3 placeholder:text-slate-400/80"
                    {...register("race")}
                  />
                </FormGroup>

                <FormGroup label="Sexe">
                  <div className="grid grid-cols-3 gap-2">
                    {(Object.keys(sexeLabels) as Sexe[]).map((s) => {
                      const active = sexe === s;
                      return (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setValue("sexe", s, { shouldDirty: true })}
                          className={`h-9 cursor-pointer rounded-lg border text-xs font-semibold transition-colors ${
                            active
                              ? "bg-agro-green text-white border-agro-green"
                              : "bg-card text-foreground border-border"
                          }`}
                        >
                          {sexeLabels[s]}
                        </button>
                      );
                    })}
                  </div>
                </FormGroup>

                <FormGroup label="Âge">
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(ageLabels) as AgeGroup[]).map((a) => {
                      const active = age === a;
                      return (
                        <button
                          key={a}
                          type="button"
                          onClick={() => setValue("age", a, { shouldDirty: true })}
                          className={`h-9 cursor-pointer rounded-lg border text-xs font-semibold transition-colors ${
                            active
                              ? "bg-agro-green text-white border-agro-green"
                              : "bg-card text-foreground border-border"
                          }`}
                        >
                          {ageLabels[a]}
                        </button>
                      );
                    })}
                  </div>
                </FormGroup>
              </div>
            )}
          </>
        )}

        {step === 2 && (
          <>
            <div className="agro-section w-full !border-emerald-900/10 !bg-gradient-to-br !from-white !via-white !to-emerald-50/40 !p-4 !shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
              <SectionTitle icon={Camera} title="Médias — photos" />
              <p className="mb-3 -mt-2 text-xs text-muted-foreground">
                Ajoutez jusqu&apos;à {effectiveMaxPhotos} photos ({photos.length}/{effectiveMaxPhotos}). Prévisualisation
                ci-dessous — appuyez sur ✕ pour supprimer.
              </p>

              {photos.length === 0 ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onDrop={async (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const list = e.dataTransfer.files;
                    if (!list?.length) return;
                    await addPhotoFiles(list);
                  }}
                  disabled={compressing}
                  className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#10b981]/40 bg-[#10b981]/5 px-4 py-10 text-[#065f46] transition-colors hover:bg-[#10b981]/10 active:scale-[0.99] disabled:opacity-60"
                >
                  <Camera className="h-8 w-8 text-[#10b981]" strokeWidth={1.75} />
                  <span className="text-sm font-bold tracking-tight">
                    {compressing ? "Compression…" : "Déposer une photo ici"}
                  </span>
                  <span className="text-xs font-medium text-slate-500">
                    ou appuyer pour parcourir
                  </span>
                </button>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {!isPro && photos.length >= MAX_PHOTOS_FREEMIUM && (
                    <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs font-semibold text-amber-800">
                      Plan Freemium : limite de {MAX_PHOTOS_FREEMIUM} photos par annonce. Passez à PRO pour publier jusqu'à {MAX_PHOTOS_PRO} photos.
                      <button
                        type="button"
                        onClick={() => setShowUpgradeModal(true)}
                        className="ml-2 underline hover:text-agro-green active:scale-95"
                      >
                        Passer à PRO
                      </button>
                    </div>
                  )}
                  {photos.map((photo) => (
                    <div
                      key={photo.id}
                      className="relative aspect-square overflow-hidden rounded-xl border border-border bg-muted"
                    >
                      <img src={photo.url} alt="Aperçu" className="h-full w-full object-cover" />
                      <span className="absolute bottom-1 left-1 rounded bg-black/60 px-2 py-0.5 text-[9px] font-bold text-white">
                        {photo.sizeKb} Ko
                      </span>
                      <button
                        type="button"
                        onClick={() => removePhoto(photo.id)}
                        aria-label="Supprimer cette photo"
                        className="absolute right-1 top-1 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-rose-600 text-white shadow-sm active:scale-95"
                      >
                        <X className="h-3.5 w-3.5" strokeWidth={2.5} />
                      </button>
                    </div>
                  ))}

                  {photos.length < effectiveMaxPhotos && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={compressing}
                      className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-[#10b981]/40 bg-[#10b981]/5 text-[#065f46] transition-transform active:scale-95 disabled:opacity-60"
                    >
                      <ImagePlus className="h-6 w-6" />
                      <span className="text-[11px] font-semibold">
                        {compressing ? "Compression…" : "Ajouter"}
                      </span>
                    </button>
                  )}
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handlePhotoChange}
                className="hidden"
              />
            </div>

            <div
              data-reel-upload
              className="agro-section w-full !border-emerald-900/10 !bg-gradient-to-br !from-white !via-white !to-emerald-50/40 !p-4 !shadow-[0_8px_30px_rgb(0,0,0,0.04)]"
            >
              <SectionTitle icon={Video} title="Réel / Vidéo courte (9:16)" />
              <p className="mb-3 -mt-2 text-xs text-muted-foreground">
                Montrez vos produits ou vos animaux en mouvement pour rassurer les acheteurs
              </p>
              {!reelVideo ? (
                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  disabled={compressingVideo}
                  className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#10b981]/40 bg-[#10b981]/5 px-4 py-8 text-[#065f46] transition-colors hover:bg-[#10b981]/10 active:scale-[0.99] disabled:opacity-60"
                >
                  <Video className="h-7 w-7 text-[#10b981]" strokeWidth={1.75} />
                  <span className="text-sm font-bold tracking-tight">
                    {compressingVideo
                      ? "Compression vidéo…"
                      : "🎥 Ajouter un Réel / Vidéo courte (15 à 30s)"}
                  </span>
                </button>
              ) : (
                <div className="relative overflow-hidden rounded-xl border border-border bg-black">
                  <video src={reelVideo.url} className="aspect-[9/16] max-h-72 w-full object-cover" controls playsInline />
                  <span className="absolute bottom-2 left-2 rounded bg-black/60 px-2 py-0.5 text-[9px] font-bold text-white">
                    {reelVideo.duration}s · {reelVideo.sizeKb} Ko
                  </span>
                  <button
                    type="button"
                    onClick={removeReelVideo}
                    aria-label="Supprimer la vidéo"
                    className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-rose-600 text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}
              <input
                ref={videoInputRef}
                type="file"
                accept="video/*"
                onChange={handleVideoChange}
                className="hidden"
              />
            </div>

            <div className="agro-section w-full !border-emerald-900/10 !bg-gradient-to-br !from-white !via-white !to-emerald-50/40 !p-4 !shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
              <SectionTitle icon={Mic} title="Description vocale (30 s)" />
              {!audioUrl ? (
                <>
                  <button
                    type="button"
                    onClick={toggleRecording}
                    className={`agro-btn-orange transition-all ${isRecording ? "animate-pulse bg-red-500" : ""}`}
                  >
                    <Mic className="w-5 h-5" />
                    {isRecording
                      ? `Enregistrement… ${voiceDuration}s / ${MAX_AUDIO_SEC}s`
                      : "🎙️ Enregistrer une présentation vocale"}
                  </button>
                  {isRecording && (
                    <p className="text-center text-xs text-muted-foreground mt-2">
                      Appuyez à nouveau pour arrêter (max {MAX_AUDIO_SEC} secondes).
                    </p>
                  )}
                  {recError && (
                    <p className="text-center text-xs text-destructive mt-2">{recError}</p>
                  )}
                </>
              ) : (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-agro-orange/10 border border-agro-orange/30">
                  <button
                    type="button"
                    onClick={togglePlay}
                    className="flex items-center justify-center w-10 h-10 rounded-full bg-agro-orange text-white active:scale-95"
                    aria-label={audioPlaying ? "Pause" : "Lecture"}
                  >
                    {audioPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                  </button>
                  <div className="flex-1">
                    <div className="text-xs font-semibold text-foreground">Description vocale enregistrée</div>
                    <div className="text-[11px] text-muted-foreground">{voiceDuration} seconde(s)</div>
                    <audio
                      ref={audioElRef}
                      src={audioUrl}
                      onEnded={() => setAudioPlaying(false)}
                      className="hidden"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={deleteAudio}
                    aria-label="Supprimer l'enregistrement"
                    className="flex items-center justify-center w-9 h-9 rounded-lg text-destructive active:bg-destructive/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="agro-section w-full !border-emerald-900/10 !bg-gradient-to-br !from-white !via-white !to-emerald-50/40 !p-4 !shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
              <div className="flex items-start gap-2 mb-3">
                <MessageCircle className="w-4 h-4 text-agro-green mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Description (optionnel)</h3>
                  <p className="text-xs text-muted-foreground">Ajoutez des détails si vous préférez écrire</p>
                </div>
              </div>
              <textarea
                placeholder="Décrivez votre produit : qualité, variété, disponibilité, livraison..."
                className="flex min-h-[110px] w-full resize-y rounded-2xl border border-input bg-card px-4 py-3 text-sm placeholder:text-slate-400/80 focus-visible:border-agro-green focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-agro-green/30"
                {...register("description")}
              />
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div className="agro-section w-full !border-emerald-900/10 !bg-gradient-to-br !from-white !via-white !to-emerald-50/40 !p-4 !shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
              <SectionTitle icon={User} title="Contact & validation" />

              <FormGroup label="Nom ou Exploitation" htmlFor="nom" required>
                <Input
                  id="nom"
                  placeholder="Ex: Ferme Kadiatou"
                  className="agro-input h-auto min-h-12 px-4 py-3 placeholder:text-slate-400/80"
                  {...register("nom")}
                />
                <FieldError message={errors.nom?.message} />
              </FormGroup>

              <FormGroup label="Téléphone principal" htmlFor="telephone" required>
                <div className="flex min-h-12 items-stretch overflow-hidden rounded-[var(--radius)] border border-input bg-card">
                  <CountryDialSelect value={telCountry} onChange={setTelCountry} className="border-r" />
                  <input
                    id="telephone"
                    type="tel"
                    placeholder="70 00 00 00"
                    className="min-w-0 flex-1 bg-transparent py-3 pl-4 pr-4 text-foreground outline-none placeholder:text-slate-400/80"
                    {...register("telephone")}
                  />
                </div>
                <FieldError message={errors.telephone?.message} />
              </FormGroup>

              <div className="mb-2 flex items-center gap-2">
                <Checkbox
                  id="same-whatsapp"
                  checked={sameWhatsapp}
                  onCheckedChange={(checked) => setSameWhatsapp(checked === true)}
                />
                <Label htmlFor="same-whatsapp" className="cursor-pointer text-sm font-normal text-muted-foreground">
                  Disponible sur WhatsApp
                </Label>
              </div>

              {!sameWhatsapp && (
                <FormGroup label="WhatsApp (autre numéro)" htmlFor="whatsapp">
                  <div className="flex min-h-12 items-stretch overflow-hidden rounded-[var(--radius)] border border-input bg-card">
                    <CountryDialSelect value={waCountry} onChange={setWaCountry} className="border-r" />
                    <input
                      id="whatsapp"
                      type="tel"
                      placeholder="70 00 00 00"
                      className="min-w-0 flex-1 bg-transparent py-3 pl-4 pr-4 text-foreground outline-none placeholder:text-slate-400/80"
                      {...register("whatsapp")}
                    />
                  </div>
                </FormGroup>
              )}
            </div>

            <p className="text-center text-[11px] text-muted-foreground">
              Votre annonce restera visible pendant 90 jours (3 mois) puis sera automatiquement retirée.
            </p>
          </>
        )}
      </div>

      {submitError && (
        <div className="mt-2 rounded-xl border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs font-semibold text-destructive">
          {submitError}
        </div>
      )}

      {step === STEPS.length && (
        <p className="mt-2 px-1 text-center text-[10px] text-slate-600">
          En publiant, vous acceptez nos conditions d&apos;utilisation. Vos coordonnées seront visibles par les acheteurs intéressés.
        </p>
      )}

      {/* Garde Freemium — plafond d'annonces actives atteint (info + accès tunnel PRO) */}
      {quotaFreemiumAtteint && (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2.5 text-xs font-semibold text-amber-800">
          Plan Freemium : {MAX_ANNONCES_FREEMIUM} annonces actives maximum. Marquez une annonce
          « vendue » pour libérer un emplacement.
          <button
            type="button"
            onClick={() => setShowUpgradeModal(true)}
            className="ml-2 underline hover:text-agro-green active:scale-95"
          >
            Passer à PRO
          </button>
        </div>
      )}


      {/* Actions — hauteur stable (Retour toujours réservé) */}
      <div className="mt-4 shrink-0 border-t border-amber-100/80 pt-4 dark:border-white/10">
        <div className="flex w-full items-center gap-3">
          <button
            type="button"
            onClick={goPrev}
            disabled={submitting || step === 1}
            aria-hidden={step === 1}
            tabIndex={step === 1 ? -1 : 0}
            className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-emerald-900/10 bg-gradient-to-b from-[#f0fdf4] to-white py-3 text-sm font-semibold text-slate-900 shadow-sm transition-all duration-200 hover:border-emerald-600/25 hover:shadow-md active:scale-[0.98] disabled:opacity-60 ${
              step === 1 ? "invisible pointer-events-none" : ""
            }`}
          >
            <ArrowLeft className="h-4 w-4" />
            Retour
          </button>

          {step < STEPS.length ? (
            <button
              type="button"
              onClick={goNext}
              className="flex min-w-0 flex-[1.4] cursor-pointer items-center justify-center gap-2 rounded-2xl bg-emerald-700 py-3 text-sm font-semibold text-white shadow-md shadow-emerald-900/25 transition-all duration-300 hover:scale-[1.01] hover:bg-emerald-600 active:scale-[0.98] md:bg-orange-600 md:font-semibold md:shadow-md md:transition-all md:hover:scale-[1.01] md:hover:bg-orange-700"
            >
              Suivant →
            </button>
          ) : (
            <button
              type="submit"
              disabled={submitting}
              onClick={() => {
                try {
                  if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(18);
                } catch {
                  /* ignore */
                }
              }}
              className="min-w-0 flex-[1.4] cursor-pointer rounded-xl bg-emerald-700 py-3 text-sm font-bold text-white shadow-md shadow-emerald-900/25 transition-all duration-200 hover:bg-emerald-600 active:scale-[0.98] disabled:opacity-70"
            >
              <span className="inline-flex items-center justify-center gap-2">
                <Upload className="h-4 w-4" />
                {submitting ? "Publication…" : "Publier mon annonce"}
              </span>
            </button>
          )}
        </div>
      </div>


      {submitted && (
        <div className="fixed inset-0 z-50 bg-background/85 backdrop-blur-sm flex items-center justify-center px-6">
          <div className="agro-check-pop bg-white rounded-3xl px-8 py-10 shadow-2xl text-center max-w-xs w-full border border-agro-green/20">
            <div className="agro-check-ring mx-auto w-20 h-20 rounded-full bg-agro-green flex items-center justify-center shadow-lg shadow-agro-green/30">
              <svg viewBox="0 0 52 52" className="w-11 h-11">
                <path
                  className="agro-check-stroke"
                  d="M14 27 l8 8 l16 -18"
                  fill="none"
                  stroke="white"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <p className="mt-5 text-base font-extrabold text-foreground">
              Annonce publiée !
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Elle est enregistrée et visible dans votre profil.
            </p>
          </div>
        </div>
      )}

      {showUpgradeModal && (
        <UpgradeToProModal
          open={showUpgradeModal}
          onClose={() => setShowUpgradeModal(false)}
          onSubscribe={(method, plan) => {
            setShowUpgradeModal(false);
            // Tunnel paiement — reprend le flux existant /paiement (payment-init + webhook).
            void navigate({ to: "/paiement", search: { type: "pro", provider: method, plan } });
          }}
        />
      )}

      </div>

      <style>{`
        .step-in-right {
          animation: stepInRight 320ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .step-in-left {
          animation: stepInLeft 320ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @keyframes stepInRight {
          0% { opacity: 0; }
          100% { opacity: 1; }
        }
        @keyframes stepInLeft {
          0% { opacity: 0; }
          100% { opacity: 1; }
        }
      `}</style>
    </form>
  );
}
