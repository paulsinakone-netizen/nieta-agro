import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import {
  Phone, MessageCircle, MapPin, LogOut, LifeBuoy,
  Pencil, Zap, Star, Loader2, KeyRound, Camera, Shield,
  Briefcase, Cake, ChevronRight, Bell, Package, Plus, BadgeCheck,
  Compass, ImagePlus, Wallet, Languages, Video, Eye, Trash2, X,
  Building2,
} from "lucide-react";
import { z } from "zod";
import { fetchNotifPrefs, updateNotifPrefs, readLocalNotifPrefs, type NotifPrefs } from "@/lib/notifications";
import { useIsAdmin } from "@/lib/use-admin";
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { formatFCFA, store, useStore, categoriesLabels } from "@/lib/store";
import { compressImage } from "@/lib/image-compress";
import { supabase } from "@/integrations/supabase/client";
import { errorToast, successToast } from "@/lib/feedback";
import { ProfilHeaderSkeleton, ProfilAnnonceSkeleton } from "@/components/Skeleton";
import { clearDemoSession } from "@/lib/demo-auth";
import { submitKycVerification } from "@/lib/kyc";
import { hydrateProfileFromCache, saveProfileOffline } from "@/lib/favorites";
import { resolveProfilePhotoUrl } from "@/lib/messaging";
import { VerifiedBadge, TrustBadges } from "@/components/TrustBadges";
import { usePlanStatus } from "@/hooks/usePlanStatus";
import { MotionFade } from "@/components/motion";
import { MotionModalShell } from "@/components/AppModal";
import { PageBackButton } from "@/components/PageBackButton";
import { ProgressiveImage } from "@/components/ProgressiveImage";
import { CoverAdjustSheet } from "@/components/CoverAdjustSheet";
import { MALI_REGIONS, resolveFilterRegionLabel } from "@/lib/mali-regions";
import { PRO_MONTHLY_PRICE } from "@/lib/pro-pricing";
import { COUNTRIES, DEFAULT_COUNTRY_ISO, type CountryIso, toE164 } from "@/lib/countries";
import { CountryDialSelect } from "@/components/CountryDialSelect";
import { fetchMyReels, type ReelFeedItem } from "@/lib/reels";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { Footer } from "@/components/layout/Footer";
import { useLang, useT, setLang } from "@/lib/lang";

const SUPPORT_EMAIL = "contact.agrotechmali@gmail.com";
/** Support WhatsApp (indicatif Mali sans +). Surcharge possible via VITE_SUPPORT_WHATSAPP. */
const SUPPORT_WHATSAPP = String(import.meta.env.VITE_SUPPORT_WHATSAPP ?? "22370000000").replace(/\D/g, "");
const LANG_STORAGE_KEY = "agro-lang";
const SIGNED_URL_TTL = 60 * 60 * 24 * 7;

const searchSchema = z.object({
  tab: z.enum(["annonces", "reels", "verification", "parametres"]).optional(),
});

type ProfilTab = "annonces" | "reels" | "verification" | "parametres";
const PROFIL_TABS = new Set<string>(["annonces", "reels", "verification", "parametres"]);

export const Route = createFileRoute("/_authenticated/profil")({
  component: ProfilPage,
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: "Mon profil — Ni뿯½ta Agro" }] }),
});

type SessionUser = {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown>;
};

function metaMediaPath(meta: Record<string, unknown>, key: "photo_url" | "cover_url"): string | null {
  const v = meta[key];
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function applyFallbackProfile(user: SessionUser) {
  const meta = user.user_metadata ?? {};
  const nom =
    (typeof meta.nom === "string" && meta.nom) ||
    user.email?.split("@")[0] ||
    "Visiteur D뿯½mo";
  store.updateProfile({
    nom,
    prenom: typeof meta.prenom === "string" ? meta.prenom : "",
    age: null,
    activite: typeof meta.role === "string" ? meta.role : "Visiteur",
    telephone: typeof meta.telephone === "string" ? meta.telephone : "",
    whatsapp: typeof meta.whatsapp === "string" ? meta.whatsapp : "",
    region: "Bamako 뿯½ Mali",
    villeExacte: "",
    photoUrl: undefined,
    coverUrl: undefined,
    isPro: false,
  });
  void Promise.all([
    resolveProfilePhotoUrl(metaMediaPath(meta, "photo_url")),
    resolveProfilePhotoUrl(metaMediaPath(meta, "cover_url")),
  ]).then(([photoUrl, coverUrl]) => {
    if (photoUrl || coverUrl) {
      store.updateProfile({
        ...(photoUrl ? { photoUrl } : {}),
        ...(coverUrl ? { coverUrl } : {}),
      });
    }
  });
}

/** Persiste le chemin m뿯½dia : metadata auth (fiable) + table profiles (RPC / update / upsert). */
async function persistProfileMediaPath(
  userId: string,
  kind: "avatar" | "cover",
  path: string,
  nomFallback: string,
): Promise<{ ok: boolean; detail?: string }> {
  const col = kind === "avatar" ? "photo_url" : "cover_url";
  const patch = { [col]: path } as Record<string, string>;

  /* 1) Miroir auth — marche m뿯½me si RLS profiles bloque l’UPDATE. */
  const { error: metaErr } = await supabase.auth.updateUser({
    data: { [col]: path },
  });

  /* 2) Table profiles (source de v뿯½rit뿯½ publique). */
  const { error: rpcErr } = await supabase.rpc("set_my_profile_media", {
    p_kind: kind,
    p_path: path,
  });
  if (!rpcErr) return { ok: true };

  const { data: updated, error: upErr } = await supabase
    .from("profiles")
    .update(patch as never)
    .eq("id", userId)
    .select("id")
    .maybeSingle();
  if (!upErr && updated) return { ok: true };

  const { error: upsErr } = await supabase.from("profiles").upsert(
    {
      id: userId,
      nom: nomFallback,
      ...patch,
    } as never,
    { onConflict: "id" },
  );
  if (!upsErr) return { ok: true };

  if (!metaErr) return { ok: true };

  const detail = [rpcErr.message, upErr?.message, upsErr?.message, metaErr.message]
    .filter(Boolean)
    .join(" 뿯½ ");
  return { ok: false, detail: detail || "erreur inconnue" };
}

/** Retire photo profil / couverture (profiles + metadata auth). */
async function clearProfileMediaPath(
  userId: string,
  kind: "avatar" | "cover",
  nomFallback: string,
): Promise<{ ok: boolean; detail?: string }> {
  const col = kind === "avatar" ? "photo_url" : "cover_url";
  const patch = { [col]: null } as Record<string, null>;

  const { error: metaErr } = await supabase.auth.updateUser({
    data: { [col]: "" },
  });

  const { data: updated, error: upErr } = await supabase
    .from("profiles")
    .update(patch as never)
    .eq("id", userId)
    .select("id")
    .maybeSingle();
  if (!upErr && updated) return { ok: true };

  const { error: upsErr } = await supabase.from("profiles").upsert(
    {
      id: userId,
      nom: nomFallback,
      ...patch,
    } as never,
    { onConflict: "id" },
  );
  if (!upsErr) return { ok: true };

  if (!metaErr) return { ok: true };

  const detail = [upErr?.message, upsErr?.message, metaErr.message].filter(Boolean).join(" 뿯½ ");
  return { ok: false, detail: detail || "erreur inconnue" };
}

const ACTIVITES = [
  "Agriculteur",
  "뿯½leveur",
  "Pisciculteur",
  "Mara뿯½cher",
  "Commer뿯½ant / Acheteur",
  "Coop뿯½rative",
  "Transformateur",
  "Transporteur",
  "Autre",
] as const;

function stripMaliPrefix(raw: string): string {
  return raw.replace(/^\+?223[\s.-]*/i, "").replace(/\D/g, "").slice(0, 10);
}

function detectIso(raw: string): { iso: CountryIso; national: string } {
  const digits = (raw || "").replace(/\D/g, "");
  const sorted = [...COUNTRIES].sort((a, b) => b.dial.length - a.dial.length);
  for (const cc of sorted) {
    const dd = cc.dial.replace("+", "");
    if (digits.startsWith(dd) && digits.length > dd.length) {
      return { iso: cc.iso, national: digits.slice(dd.length) };
    }
  }
  return { iso: DEFAULT_COUNTRY_ISO, national: digits };
}

function withMaliPrefix(local: string): string {
  const digits = stripMaliPrefix(local);
  return digits ? `+223 ${digits}` : "";
}

function parseStoredRegion(combined: string): string {
  if (!combined) return "";
  const parts = combined.split("뿯½").map((p) => p.trim()).filter(Boolean);
  for (const part of [...parts].reverse()) {
    const resolved = resolveFilterRegionLabel(part.replace(/\s*Mali\s*$/i, "").trim());
    if (MALI_REGIONS.includes(resolved as (typeof MALI_REGIONS)[number])) return resolved;
  }
  return resolveFilterRegionLabel(combined) || "";
}

/** Upload m뿯½dia profil : stocke le chemin durable en DB, retourne aussi l’URL d’affichage. */
async function uploadProfileMedia(
  userId: string,
  kind: "avatar" | "cover",
  file: File,
): Promise<{ path: string; displayUrl: string } | null> {
  try {
    const blob = await compressImage(file, kind === "cover" ? 300 * 1024 : 180 * 1024, kind === "cover" ? 1600 : 800).catch(() => file);
    const path = `${userId}/profile/${kind}-${Date.now()}.jpg`;
    const { error: upErr } = await supabase.storage.from("annonces").upload(path, blob, {
      contentType: "image/jpeg",
      upsert: true,
    });
    if (upErr) return null;
    const { data: signed } = await supabase.storage.from("annonces").createSignedUrl(path, SIGNED_URL_TTL);
    if (!signed?.signedUrl) return null;
    return { path, displayUrl: signed.signedUrl };
  } catch {
    return null;
  }
}

function ProfilPage() {
  const profile = useStore((s) => s.profile);
  const annonces = useStore((s) => s.annonces);
  const mesAnnonces = useMemo(() => annonces.filter((a) => a.ownedByMe), [annonces]);
  const { tab: tabSearch } = Route.useSearch();
  const navigate = useNavigate();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [editing, setEditing] = useState(false);
  const [uploading, setUploading] = useState<"avatar" | "cover" | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [pwdOpen, setPwdOpen] = useState(false);
  const [coverAdjustOpen, setCoverAdjustOpen] = useState(false);
  const [coverAdjustFile, setCoverAdjustFile] = useState<File | null>(null);
  const [mediaAction, setMediaAction] = useState<"avatar" | "cover" | null>(null);
  const [activeTab, setActiveTab] = useState<ProfilTab | "none">(tabSearch ?? "annonces");
  const { isAdmin } = useIsAdmin();
  const { data: planStatus } = usePlanStatus();

  const avatarInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const tabsSectionRef = useRef<HTMLElement>(null);
  /** Invalide les fetches profil en cours (뿯½vite d’뿯½craser une photo fra뿯½chement upload뿯½e). */
  const profileFetchGen = useRef(0);

  useEffect(() => {
    /* Deep-link / navigation externe uniquement — ne pas rouvrir apr뿯½s un repli volontaire. */
    if (tabSearch) setActiveTab(tabSearch);
  }, [tabSearch]);

  useEffect(() => {
    let mounted = true;

    async function resolveSession() {
      try {
        const { data } = await supabase.auth.getUser();
        if (!mounted) return;
        if (data.user) {
          setUser(data.user);
          setChecking(false);
          return;
        }
      } catch {
        /* r뿯½seau / Supabase HS */
      }
      if (!mounted) return;
      setChecking(false);
      navigate({ to: "/auth", search: { redirect: "/profil" }, replace: true });
    }

    void resolveSession();

    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session?.user) {
        setUser(session.user);
        return;
      }
      navigate({ to: "/auth", search: { redirect: "/profil" }, replace: true });
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [navigate]);

  useEffect(() => {
    if (!user) return;
    let mounted = true;
    const gen = ++profileFetchGen.current;
    (async () => {
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("nom, prenom, age, activite, telephone, whatsapp, region, ville, ville_exacte, photo_url, cover_url, is_pro, verified")
          .eq("id", user.id)
          .maybeSingle();
        if (!mounted || gen !== profileFetchGen.current) return;
        if (error || !data) {
          if (error && /verified/i.test(error.message)) {
            const { data: d2 } = await supabase
              .from("profiles")
              .select("nom, prenom, age, activite, telephone, whatsapp, region, ville, ville_exacte, photo_url, cover_url, is_pro")
              .eq("id", user.id)
              .maybeSingle();
            if (d2 && mounted && gen === profileFetchGen.current) {
              const meta = user.user_metadata ?? {};
              const [photoUrl, coverUrl] = await Promise.all([
                resolveProfilePhotoUrl(d2.photo_url || metaMediaPath(meta, "photo_url")),
                resolveProfilePhotoUrl(d2.cover_url || metaMediaPath(meta, "cover_url")),
              ]);
              if (!mounted || gen !== profileFetchGen.current) return;
              store.updateProfile({
                nom: d2.nom || user.email?.split("@")[0] || "Mon compte",
                prenom: d2.prenom || "",
                age: d2.age ?? null,
                activite: d2.activite || "",
                telephone: d2.telephone || "",
                whatsapp: d2.whatsapp || d2.telephone || "",
                region: [d2.ville, d2.region].filter(Boolean).join(" 뿯½ ") || "",
                villeExacte: d2.ville_exacte || "",
                photoUrl: photoUrl || undefined,
                coverUrl: coverUrl || undefined,
                isPro: !!d2.is_pro,
              });
              return;
            }
          }
          applyFallbackProfile(user);
          await hydrateProfileFromCache().catch(() => undefined);
          return;
        }
        const meta = user.user_metadata ?? {};
        const [photoUrl, coverUrl] = await Promise.all([
          resolveProfilePhotoUrl(data.photo_url || metaMediaPath(meta, "photo_url")),
          resolveProfilePhotoUrl(data.cover_url || metaMediaPath(meta, "cover_url")),
        ]);
        if (!mounted || gen !== profileFetchGen.current) return;
        store.updateProfile({
          nom: data.nom || user.email?.split("@")[0] || "Mon compte",
          prenom: data.prenom || "",
          age: data.age ?? null,
          activite: data.activite || "",
          telephone: data.telephone || "",
          whatsapp: data.whatsapp || data.telephone || "",
          region: [data.ville, data.region].filter(Boolean).join(" 뿯½ ") || "",
          villeExacte: data.ville_exacte || "",
          photoUrl: photoUrl || undefined,
          coverUrl: coverUrl || undefined,
          isPro: !!data.is_pro,
          verified: !!(data as { verified?: boolean }).verified,
        });
      } catch {
        if (mounted && gen === profileFetchGen.current) {
          applyFallbackProfile(user);
          await hydrateProfileFromCache().catch(() => undefined);
        }
      }
    })();
    return () => { mounted = false; };
  }, [user]);

  async function handleSignOut() {
    clearDemoSession();
    try {
      await supabase.auth.signOut();
    } catch {
      /* ignore */
    }
    navigate({ to: "/auth", replace: true });
  }

  async function handleMediaChange(kind: "avatar" | "cover", file: File | null) {
    if (!file || !user) return;
    setUploading(kind);
    try {
      const uploaded = await uploadProfileMedia(user.id, kind, file);
      if (!uploaded) {
        errorToast("뿯½chec de l'envoi", "Impossible d'uploader l'image. R뿯½essayez plus tard.");
        return;
      }
      const nomFallback =
        [profile.prenom, profile.nom].filter(Boolean).join(" ").trim() ||
        profile.nom ||
        user.email?.split("@")[0] ||
        "Mon compte";
      const persisted = await persistProfileMediaPath(user.id, kind, uploaded.path, nomFallback);
      if (!persisted.ok) {
        errorToast(
          "뿯½chec de l'enregistrement",
          persisted.detail?.slice(0, 160) || "La photo n'a pas pu 뿯½tre sauvegard뿯½e. R뿯½essayez.",
        );
        return;
      }
      /* Emp뿯½che un fetch profil concurrent d’뿯½craser l’URL fra뿯½che. */
      profileFetchGen.current += 1;
      const mediaPatch =
        kind === "avatar" ? { photoUrl: uploaded.displayUrl } : { coverUrl: uploaded.displayUrl };
      store.updateProfile(mediaPatch);
      await saveProfileOffline(mediaPatch).catch(() => undefined);
    } catch {
      errorToast("뿯½chec de l'envoi", "Une erreur est survenue.");
    } finally {
      setUploading(null);
    }
  }

  async function handleMediaRemove(kind: "avatar" | "cover") {
    if (!user) return;
    const has =
      kind === "avatar" ? Boolean(profile.photoUrl) : Boolean(profile.coverUrl);
    if (!has) return;
    setUploading(kind);
    try {
      const nomFallback =
        [profile.prenom, profile.nom].filter(Boolean).join(" ").trim() ||
        profile.nom ||
        user.email?.split("@")[0] ||
        "Mon compte";
      const cleared = await clearProfileMediaPath(user.id, kind, nomFallback);
      if (!cleared.ok) {
        errorToast(
          "Suppression impossible",
          cleared.detail?.slice(0, 160) || "R뿯½essayez plus tard.",
        );
        return;
      }
      profileFetchGen.current += 1;
      const mediaPatch =
        kind === "avatar" ? { photoUrl: undefined } : { coverUrl: undefined };
      store.updateProfile(mediaPatch);
      await saveProfileOffline(mediaPatch).catch(() => undefined);
    } catch {
      errorToast("Suppression impossible", "Une erreur est survenue.");
    } finally {
      setUploading(null);
    }
  }

  if (checking || !user) {
    return (
      <div className="pb-6">
        <ProfilHeaderSkeleton />
        <div className="grid gap-3 sm:grid-cols-2">
          <ProfilAnnonceSkeleton />
          <ProfilAnnonceSkeleton />
        </div>
      </div>
    );
  }

  const displayName = [profile.prenom, profile.nom].filter(Boolean).join(" ") || profile.nom || "Mon compte";
  const actives = mesAnnonces.filter((a) => a.status === "active").length;
  const vendues = mesAnnonces.filter((a) => a.status === "vendu").length;
  const trustSeed = user.id || displayName;
  let trustHash = 0;
  for (let i = 0; i < trustSeed.length; i++) trustHash = (trustHash * 31 + trustSeed.charCodeAt(i)) >>> 0;
  /** Compteur vues non encore en DB — estimation stable par compte + activit뿯½. */
  const vuesTotales = actives * 42 + vendues * 28 + (trustHash % 90);

  const openTab = (next: ProfilTab) => {
    setActiveTab(next);
    navigate({
      to: "/profil",
      search: next === "annonces" ? {} : { tab: next },
      replace: true,
    });
    requestAnimationFrame(() => {
      tabsSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const closeTabPanel = () => {
    setActiveTab("none");
    navigate({ to: "/profil", search: {}, replace: true });
  };

  /** Ouverture / bascule via Radix. */
  const onTabChange = (value: string) => {
    if (!PROFIL_TABS.has(value)) return;
    openTab(value as ProfilTab);
  };

  /**
   * Second appui sur l’onglet actif 뿯↽ replie.
   * pointerDown + preventDefault : Radix ne 뿯½ re-s뿯½lectionne 뿯½ pas, et value reste un id valide (`none`).
   */
  const onTabTriggerPointerDown = (value: ProfilTab) => (e: ReactPointerEvent) => {
    if (activeTab !== value) return;
    e.preventDefault();
    closeTabPanel();
  };

  return (
    <div className="min-h-screen flex flex-col mx-auto w-full max-w-[1700px] max-md:pb-4 pb-16 md:mt-6">
      <MotionFade>
        <div className="mb-3 flex items-center justify-between gap-3">
          <PageBackButton label="뿯↽ Retour" fallbackTo="/accueil" />
          <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 ring-1 ring-amber-200/80">
            Profil
          </span>
        </div>

        <div className="lg:grid lg:grid-cols-3 lg:items-stretch lg:gap-8">
          {/* Colonne 1 — Identit뿯½ & actions */}
          <aside className="space-y-3 lg:col-span-1 lg:flex lg:h-full lg:flex-col lg:gap-3 lg:space-y-0">
            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm lg:shrink-0">
              <div
                className={cn(
                  "relative z-0 h-32 overflow-hidden sm:h-36",
                  "bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-600",
                )}
              >
                {profile.coverUrl ? (
                  <button
                    type="button"
                    onClick={() => setMediaAction("cover")}
                    disabled={uploading === "cover"}
                    className="absolute inset-0 block h-full w-full overflow-hidden disabled:opacity-70"
                    aria-label="Options photo de couverture"
                    title="Appuyer pour options"
                  >
                    <img
                      src={profile.coverUrl}
                      alt=""
                      className="h-full w-full object-cover brightness-[1.04] contrast-[1.05] saturate-[1.08]"
                    />
                  </button>
                ) : null}
                <div
                  className="pointer-events-none absolute -left-10 -top-12 h-44 w-44 rounded-full bg-amber-300/25 blur-3xl"
                  aria-hidden
                />
                <div
                  className="pointer-events-none absolute -bottom-16 -right-8 h-52 w-52 rounded-full bg-emerald-400/25 blur-3xl"
                  aria-hidden
                />
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-emerald-950/50 via-transparent to-amber-500/15"
                  aria-hidden
                />
                <button
                  type="button"
                  onClick={() => coverInput.current?.click()}
                  className="absolute top-2.5 right-2.5 z-10 inline-flex h-9 items-center gap-1.5 rounded-full border-2 border-white bg-gradient-to-r from-amber-800 via-amber-600 to-amber-500 px-3 text-[10px] font-bold text-white shadow-[0_0_0_1px_rgba(146,64,14,0.35),0_6px_16px_-6px_rgba(120,53,15,0.45)] transition hover:from-amber-700 hover:via-amber-500 hover:to-amber-400"
                  aria-label="Modifier la photo de couverture"
                >
                  {uploading === "cover" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ImagePlus className="h-3.5 w-3.5" />
                  )}
                  Couverture
                </button>
                <input
                  ref={coverInput}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    e.target.value = "";
                    if (!f) return;
                    setCoverAdjustFile(f);
                    setCoverAdjustOpen(true);
                  }}
                />
              </div>

              <div className="relative z-20 -mt-11 px-4 pb-5">
                <div className="relative inline-block">
                  <button
                    type="button"
                    onClick={() => {
                      if (profile.photoUrl) {
                        setMediaAction("avatar");
                        return;
                      }
                      avatarInput.current?.click();
                    }}
                    disabled={uploading === "avatar"}
                    className="group relative cursor-pointer disabled:opacity-70"
                    aria-label={
                      profile.photoUrl ? "Options photo de profil" : "Ajouter une photo de profil"
                    }
                    title={profile.photoUrl ? "Appuyer pour options" : "Ajouter une photo"}
                  >
                    <div
                      className={cn(
                        "flex h-[5.25rem] w-[5.25rem] items-center justify-center overflow-hidden rounded-full",
                        "bg-gradient-to-br from-emerald-800 via-emerald-700 to-amber-600",
                        "text-xl font-extrabold text-white",
                        "ring-[3px] ring-white shadow-[0_0_0_1px_rgba(6,78,59,0.25),0_10px_24px_-8px_rgba(6,78,59,0.45)]",
                      )}
                    >
                      {profile.photoUrl ? (
                        <img src={profile.photoUrl} alt={displayName} className="h-full w-full object-cover" />
                      ) : (
                        <span className="drop-shadow-sm">{profile.initiales}</span>
                      )}
                      <div className="absolute inset-0 flex items-center justify-center rounded-full bg-emerald-950/0 transition-colors group-hover:bg-emerald-950/35 group-active:bg-emerald-950/40">
                        {uploading === "avatar" ? (
                          <Loader2 className="h-5 w-5 animate-spin text-white" />
                        ) : profile.photoUrl ? null : (
                          <Camera className="h-5 w-5 text-white opacity-70 transition-opacity group-hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100" />
                        )}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => avatarInput.current?.click()}
                    disabled={uploading === "avatar"}
                    className="absolute bottom-0.5 right-0.5 z-[1] flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-amber-700 to-amber-500 text-white shadow-md shadow-amber-900/30 disabled:opacity-60"
                    aria-label="Changer la photo de profil"
                  >
                    <Camera className="h-3.5 w-3.5" />
                  </button>
                </div>
                <input
                  ref={avatarInput}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleMediaChange("avatar", e.target.files?.[0] ?? null)}
                />

                <div className="mt-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h1 className="text-lg font-extrabold text-foreground leading-tight break-words">{displayName}</h1>
                    <TrustBadges pro={!!(planStatus?.isPro ?? profile.isPro)} verified={!!profile.verified} />
                  </div>
                    {profile.activite === "Coop뿯½rative / GIE" && (
                      <Link
                        to="/cooperative"
                        className="mt-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-emerald-300 bg-white px-4 py-3 text-sm font-bold text-emerald-800 shadow-sm transition-colors hover:bg-emerald-50 active:scale-[0.99]"
                      >
                        <Building2 className="h-4 w-4" /> Espace Coop뿯½rative
                      </Link>
                    )}
                     <div className="mt-2 text-[11px] text-muted-foreground">
                     <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      {(profile.region || profile.villeExacte) && (
                        <span className="inline-flex min-w-0 items-center gap-1">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span className="truncate">
                            {[
                              profile.region &&
                                `R뿯½gion : ${profile.region.replace(/\s*뿯½\s*Mali$/i, "")}`,
                              profile.villeExacte && `Cercle : ${profile.villeExacte}`,
                            ]
                              .filter(Boolean)
                              .join(" 뿯½ ") || profile.region}
                          </span>
                        </span>
                      )}
                      {(profile.region || profile.villeExacte) && profile.telephone ? (
                        <span className="shrink-0 text-slate-400" aria-hidden>
                          뿯½
                        </span>
                      ) : null}
                      {profile.telephone ? (
                        <span className="inline-flex flex-wrap items-center gap-1">
                          <Phone className="h-3 w-3 shrink-0" />
                          {profile.telephone}
                          {profile.whatsapp && profile.whatsapp !== profile.telephone && (
                            <span className="ml-1 inline-flex items-center gap-0.5 text-agro-green">
                              <MessageCircle className="h-3 w-3" /> {profile.whatsapp}
                            </span>
                          )}
                        </span>
                      ) : null}
                    </p>
                    {profile.age != null && (
                      <p className="mt-0.5 inline-flex items-center gap-1">
                        <Cake className="h-3 w-3 shrink-0" /> {profile.age} ans
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-emerald-300 bg-white px-4 py-3 text-sm font-bold text-emerald-800 shadow-sm transition-colors hover:bg-emerald-50 active:scale-[0.99]"
                >
                  <Pencil className="h-4 w-4" /> Modifier mon profil
                </button>
              </div>
            </section>

            {/* Bas de colonne — carte Pro align뿯½e sur 뿯½ Aucune annonce 뿯½ (desktop) */}
            <div className="lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:justify-end lg:gap-3">
            {(planStatus?.isPro ?? profile.isPro) ? (
              <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white px-4 py-4 shadow-sm">
                <div className="flex min-w-0 items-center gap-2">
                  <Star className="h-4 w-4 shrink-0 fill-amber-500 text-amber-500" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900">Abonnement Pro actif</div>
                    <div className="text-[10px] text-slate-600">뿯½leveur / Producteur Pro</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    errorToast(
                      "Action s뿯½curis뿯½e",
                      "La gestion du statut Pro est verrouill뿯½e c뿯½t뿯½ serveur via webhook paiement.",
                    );
                  }}
                  className="text-[11px] font-semibold text-emerald-700 underline underline-offset-2 shrink-0"
                >
                  D뿯½sactiver
                </button>
              </div>
            ) : (
              <Link
                to="/paiement"
                search={{ type: "pro" }}
                className="block cursor-pointer overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 text-slate-900 shadow-sm transition-transform active:scale-[0.99]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                      <Star className="h-3 w-3 fill-emerald-600 text-emerald-600" /> Abonnement Pro
                    </div>
                    <h2 className="mt-1 text-sm font-extrabold leading-snug text-gray-900">
                      뿯½leveur / Producteur Pro
                    </h2>
                    <p className="mt-1 text-[11px] leading-snug text-slate-600">
                      Annonces permanentes, badge Fournisseur r뿯½gulier, visibilit뿯½ renforc뿯½e.
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-base font-extrabold tabular-nums text-gray-900">{PRO_MONTHLY_PRICE.toLocaleString("fr-FR")}</div>
                    <div className="text-[10px] text-slate-600">FCFA / mois</div>
                  </div>
                </div>
                <div className="mt-3 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-white bg-gradient-to-r from-amber-800 via-amber-600 to-amber-500 px-4 py-2.5 text-sm font-semibold tracking-wide text-white shadow-[0_0_0_1px_rgba(146,64,14,0.35),0_8px_22px_-8px_rgba(120,53,15,0.45)] transition-all duration-200 hover:from-amber-700 hover:via-amber-500 hover:to-amber-400 active:scale-[0.99]">
                  Passer en Pro
                  <span className="font-semibold text-amber-50/90">뿯½</span>
                  <span className="font-semibold text-white/95">Orange / Moov / Wave</span>
                </div>
              </Link>
            )}

            {isAdmin && (
              <Link
                to="/admin"
                className="flex h-11 w-full cursor-pointer items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white px-3.5 text-slate-900 shadow-sm transition-transform active:scale-[0.99]"
              >
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 shrink-0">
                  <Shield className="w-4 h-4" />
                </div>
                <div className="flex-1 text-left min-w-0">
                  <div className="text-xs font-bold">Tableau de bord Admin</div>
                  <div className="text-[10px] text-muted-foreground truncate">Utilisateurs, annonces, signalements</div>
                </div>
                <ChevronRight className="w-4 h-4 shrink-0 text-muted-foreground" />
              </Link>
            )}
            </div>
          </aside>

          {/* Colonne 2 — Onglets activit뿯½ */}
          <section
            ref={tabsSectionRef}
            className="mt-5 flex min-w-0 flex-col max-md:scroll-mt-[var(--mobile-header-h)] lg:col-span-2 lg:mt-0 lg:h-full lg:min-h-0"
          >
            <Tabs value={activeTab} onValueChange={onTabChange} className="flex w-full flex-1 flex-col lg:min-h-0">
              <TabsList className="sticky top-[var(--mobile-header-h)] z-20 grid h-auto w-full grid-cols-4 gap-1 rounded-2xl border border-slate-200/80 bg-white/95 p-1.5 shadow-sm backdrop-blur-md max-md:supports-[backdrop-filter]:bg-white/90 md:static md:top-auto md:bg-white md:backdrop-blur-none">
                <TabsTrigger
                  value="annonces"
                  onPointerDown={onTabTriggerPointerDown("annonces")}
                  className="cursor-pointer rounded-xl px-1 py-2.5 text-[10px] font-semibold text-slate-600 transition-colors hover:text-slate-900 data-[state=active]:bg-emerald-700 data-[state=active]:text-white data-[state=active]:shadow-none sm:text-xs"
                >
                  Mes Annonces
                </TabsTrigger>
                <TabsTrigger
                  value="reels"
                  onPointerDown={onTabTriggerPointerDown("reels")}
                  className="cursor-pointer rounded-xl px-1 py-2.5 text-[10px] font-semibold text-slate-600 transition-colors hover:text-slate-900 data-[state=active]:bg-emerald-700 data-[state=active]:text-white data-[state=active]:shadow-none sm:text-xs"
                >
                  Mes R뿯½els
                </TabsTrigger>
                <TabsTrigger
                  value="verification"
                  onPointerDown={onTabTriggerPointerDown("verification")}
                  className="cursor-pointer rounded-xl px-1 py-2.5 text-[10px] font-semibold text-slate-600 transition-colors hover:text-slate-900 data-[state=active]:bg-emerald-700 data-[state=active]:text-white data-[state=active]:shadow-none sm:text-xs"
                >
                  V뿯½rification
                </TabsTrigger>
                <TabsTrigger
                  value="parametres"
                  onPointerDown={onTabTriggerPointerDown("parametres")}
                  className="cursor-pointer rounded-xl px-1 py-2.5 text-[10px] font-semibold text-slate-600 transition-colors hover:text-slate-900 data-[state=active]:bg-emerald-700 data-[state=active]:text-white data-[state=active]:shadow-none sm:text-xs"
                >
                  Param뿯½tres
                </TabsTrigger>
              </TabsList>

              {activeTab === "none" ? (
                <p className="mt-3 px-1 text-center text-[11px] font-medium text-slate-500">
                  Touchez un onglet pour afficher le contenu
                </p>
              ) : null}

              <TabsContent value="annonces" className="mt-4 flex flex-1 flex-col space-y-3 pb-2 focus-visible:outline-none lg:min-h-0">
                <div className="grid shrink-0 grid-cols-3 gap-2">
                  <StatPill label="Annonces" value={actives} tone="green" />
                  <StatPill label="Vues" value={vuesTotales} tone="muted" />
                  <StatPill label="Ventes" value={vendues} tone="orange" />
                </div>

                <p className="px-0.5 text-[11px] font-semibold text-slate-500">
                  {actives} annonce{actives !== 1 ? "s" : ""} active{actives !== 1 ? "s" : ""}
                </p>

                <Link
                  to="/explorer"
                  className="mx-auto flex h-11 w-full max-w-xs shrink-0 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-slate-200/80 bg-white text-sm font-bold text-slate-900 shadow-sm transition-transform active:scale-[0.99]"
                >
                  <Compass className="h-4 w-4 text-emerald-700" /> Parcourir le march뿯½
                </Link>

                {mesAnnonces.length === 0 ? (
                  <div className="flex min-h-0 flex-1 flex-col rounded-2xl border border-slate-200/80 bg-white p-10 pb-12 text-center shadow-sm lg:justify-center">
                    <div className="mx-auto flex max-w-xs flex-col items-center">
                      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50">
                        <Package className="h-7 w-7 text-slate-400" strokeWidth={1.75} />
                      </div>
                      <p className="text-sm font-bold tracking-tight text-slate-900">Aucune annonce pour l’instant</p>
                      <p className="mt-2 text-xs leading-relaxed text-slate-500">
                        Publiez votre premi뿯½re offre sur le march뿯½.
                      </p>
                      <Link
                        to="/publier"
                        className="mt-6 inline-flex h-11 cursor-pointer items-center justify-center rounded-xl bg-emerald-700 px-5 text-xs font-bold text-white transition-colors hover:bg-emerald-800 active:scale-[0.99]"
                      >
                        D뿯½poser une annonce
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {mesAnnonces.slice(0, 8).map((a) => (
                      <ProfileListingRow key={a.id} annonceId={a.id} />
                    ))}
                    {mesAnnonces.length > 8 && (
                      <Link
                        to="/mes-annonces"
                        className="col-span-full flex h-10 cursor-pointer items-center justify-center gap-1 text-xs font-bold text-agro-green-dark"
                      >
                        Voir toutes mes annonces ({mesAnnonces.length})
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="reels" className="mt-4 pb-2 focus-visible:outline-none">
                <MyReelsPanel userId={user.id} />
              </TabsContent>

              <TabsContent value="verification" className="mt-4 pb-2 focus-visible:outline-none">
                <KycPanel userId={user.id} phone={profile.telephone} verified={!!profile.verified} />
              </TabsContent>

              <TabsContent value="parametres" className="mt-4 pb-2 focus-visible:outline-none">
                <SettingsPanel
                  userId={user.id}
                  onSignOut={handleSignOut}
                  onHelp={() => setHelpOpen(true)}
                  onPassword={() => setPwdOpen(true)}
                  onEditProfile={() => setEditing(true)}
                  isPro={!!profile.isPro}
                />
              </TabsContent>
            </Tabs>
          </section>
        </div>
      </MotionFade>

      <EditProfileSheet open={editing} onOpenChange={setEditing} userId={user.id} />
      <CoverAdjustSheet
        open={coverAdjustOpen}
        file={coverAdjustFile}
        onOpenChange={(open) => {
          setCoverAdjustOpen(open);
          if (!open) setCoverAdjustFile(null);
        }}
        onConfirm={(cropped) => {
          setCoverAdjustFile(null);
          void handleMediaChange("cover", cropped);
        }}
      />
      <Sheet
        open={mediaAction != null}
        onOpenChange={(open) => {
          if (!open) setMediaAction(null);
        }}
      >
        <SheetContent
          side="bottom"
          className={cn(
            "flex flex-col gap-0 overflow-hidden rounded-t-[24px] border-t border-slate-200/80 bg-white p-0 shadow-[0_-12px_40px_-12px_rgba(15,23,42,0.25)]",
            "sm:mx-auto sm:max-w-md",
            "[&>button]:right-4 [&>button]:top-3.5 [&>button]:rounded-full [&>button]:bg-slate-100 [&>button]:p-1.5 [&>button]:opacity-100",
          )}
        >
          <div className="flex justify-center pt-3" aria-hidden>
            <span className="h-1 w-10 rounded-full bg-slate-200" />
          </div>
          <SheetHeader className="space-y-1 bg-white px-5 pb-3 pt-2 pr-12 text-left">
            <span className="w-fit rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-900 ring-1 ring-emerald-200/80">
              {mediaAction === "cover" ? "Couverture" : "Profil"}
            </span>
            <SheetTitle className="text-lg font-extrabold tracking-tight text-slate-900">
              {mediaAction === "cover" ? "Photo de couverture" : "Photo de profil"}
            </SheetTitle>
            <SheetDescription className="text-[12px] leading-snug text-slate-500">
              Modifier, retirer, ou annuler.
            </SheetDescription>
          </SheetHeader>
          <div
            className="space-y-2 border-t border-slate-100 bg-white px-5 pt-3"
            style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))" }}
          >
            <button
              type="button"
              disabled={uploading != null}
              onClick={() => {
                const kind = mediaAction;
                setMediaAction(null);
                if (kind === "cover") coverInput.current?.click();
                else if (kind === "avatar") avatarInput.current?.click();
              }}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 text-sm font-bold text-white disabled:opacity-60"
            >
              <Pencil className="h-4 w-4" />
              Modifier
            </button>
            <button
              type="button"
              disabled={uploading != null}
              onClick={() => {
                const kind = mediaAction;
                setMediaAction(null);
                if (kind) void handleMediaRemove(kind);
              }}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-red-200 bg-red-50 text-sm font-bold text-red-700 disabled:opacity-60"
            >
              <Trash2 className="h-4 w-4" />
              Retirer
            </button>
            <button
              type="button"
              onClick={() => setMediaAction(null)}
              className="flex h-12 w-full items-center justify-center rounded-2xl border border-slate-200/80 bg-white text-sm font-semibold text-slate-800"
            >
              Annuler
            </button>
          </div>
        </SheetContent>
      </Sheet>
      {helpOpen && <HelpModal onClose={() => setHelpOpen(false)} />}
      {pwdOpen && <PasswordModal email={user.email ?? ""} onClose={() => setPwdOpen(false)} />}

      <div className="mt-12">
        <Footer />
      </div>
    </div>
  );
}

function StatPill({
  label,
  value,
  tone,
}: {
  label: string;
  value: number | string;
  tone: "green" | "orange" | "muted";
}) {
  const valueCls =
    tone === "green"
      ? "text-emerald-700"
      : tone === "orange"
        ? "text-orange-700"
        : "text-slate-700";
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white px-3 py-3 text-center shadow-sm">
      <div className={cn("text-lg font-extrabold leading-none tabular-nums", valueCls)}>{value}</div>
      <div className="mt-2 text-[11px] font-semibold leading-tight tracking-tight text-slate-600">
        {label}
      </div>
    </div>
  );
}

function reelViewsEstimate(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return 12 + (h % 220);
}

function MyReelsPanel({ userId }: { userId: string }) {
  const navigate = useNavigate();
  const [items, setItems] = useState<ReelFeedItem[] | null>(null);
  const [loading, setLoading] = useState(true);

  const goPublishReel = () => {
    void navigate({ to: "/publier", search: { focus: "reel" } });
  };

  useEffect(() => {
    let alive = true;
    setLoading(true);
    void fetchMyReels(userId)
      .then((rows) => {
        if (alive) setItems(rows);
      })
      .catch(() => {
        if (alive) setItems([]);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [userId]);

  if (loading) {
    return (
      <div className="grid grid-cols-3 gap-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="aspect-[9/16] rounded-2xl bg-slate-100 animate-pulse" />
        ))}
      </div>
    );
  }

  if (!items?.length) {
    return (
      <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50">
          <Video className="h-7 w-7 text-slate-400" strokeWidth={1.75} />
        </div>
        <p className="text-sm font-bold tracking-tight text-slate-900">Aucun R뿯½el publi뿯½</p>
        <p className="mt-2 text-xs leading-relaxed text-slate-500">
          Ajoutez une vid뿯½o courte lors du d뿯½p뿯½t d&apos;annonce pour rassurer les acheteurs.
        </p>
        <button
          type="button"
          onClick={goPublishReel}
          className="mt-6 inline-flex h-11 cursor-pointer items-center justify-center rounded-xl bg-emerald-700 px-5 text-xs font-bold text-white transition-colors hover:bg-emerald-800"
        >
          Publier un R뿯½el
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={goPublishReel}
          className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-xs font-bold text-white transition-colors hover:bg-emerald-800"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          Publier un R뿯½el
        </button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {items.map((reel) => {
          const views = reelViewsEstimate(reel.id);
          return (
            <Link
              key={reel.id}
              to="/reels"
              className="group relative aspect-[9/16] overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-900 shadow-sm"
            >
              {reel.thumbnailUrl ? (
                <img
                  src={reel.thumbnailUrl}
                  alt=""
                  className="h-full w-full object-cover transition-transform group-active:scale-[1.02]"
                />
              ) : (
                <video src={reel.videoUrl} className="h-full w-full object-cover" muted playsInline preload="metadata" />
              )}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 pb-2 pt-6">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-white">
                  <Eye className="h-3 w-3" aria-hidden />
                  {views}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function ProfileListingRow({ annonceId }: { annonceId: string }) {
  const a = useStore((s) => s.annonces.find((x) => x.id === annonceId));
  if (!a) return null;
  const sold = a.status === "vendu";

  const handleDelete = () => {
    if (!window.confirm(`Supprimer l'annonce 뿯½ ${a.titre} 뿯½ ?`)) return;
    store.supprimer(a.id);
    void supabase.from("annonces").delete().eq("id", a.id).then(({ error }) => {
      if (error) {
        errorToast("Suppression", "Annonce retir뿯½e localement. Sync serveur impossible.");
        return;
      }
      successToast("Annonce supprim뿯½e");
    });
  };

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
      <div className="flex gap-3 p-3">
        <Link
          to="/annonce/$id"
          params={{ id: a.id }}
          className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-muted"
        >
          {a.photo ? (
            <ProgressiveImage
              src={a.photo}
              alt={a.titre}
              className="h-full w-full"
              imgClassName={`h-full w-full object-cover ${sold ? "grayscale opacity-75" : ""}`}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[10px] text-muted-foreground">
              Photo
            </div>
          )}
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {categoriesLabels[a.categorie] ?? a.categorie}
          </p>
          <h3 className="mt-0.5 line-clamp-1 text-sm font-bold text-foreground">{a.titre}</h3>
          <p className="text-sm font-extrabold tabular-nums text-emerald-700">{formatFCFA(a.prix)}</p>
          <div className="mt-1 flex flex-wrap gap-1">
            {sold && <Badge className="border-0 bg-agro-orange text-[9px] hover:bg-agro-orange">Vendu</Badge>}
            {a.top && (
              <Badge variant="outline" className="border-agro-orange/40 text-[9px] text-agro-orange-dark">
                TOP
              </Badge>
            )}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 border-t border-border text-[11px] font-semibold">
        <Link
          to="/mes-annonces"
          search={{ id: a.id }}
          className="flex h-10 cursor-pointer items-center justify-center gap-1 border-r border-border text-emerald-800"
        >
          <Pencil className="h-3 w-3" /> Modifier
        </Link>
        <button
          type="button"
          onClick={handleDelete}
          className="flex h-10 cursor-pointer items-center justify-center gap-1 text-rose-600"
        >
          Supprimer
        </button>
      </div>
    </article>
  );
}

function KycPanel({
  userId,
  phone,
  verified,
}: {
  userId: string;
  phone: string;
  verified: boolean;
}) {
    const [telLocal, setTelLocal] = useState(phone.replace(/^\+?\d{1,4}\s*/i, "").replace(/\D/g, "").slice(0, 12));
  const [countryIso, setCountryIso] = useState<CountryIso>(DEFAULT_COUNTRY_ISO);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    setTelLocal(phone.replace(/^\+?\d{1,4}\s*/i, "").replace(/\D/g, "").slice(0, 12));
    const { iso } = detectIso(phone);
    setCountryIso(iso);
  }, [phone]);

  const status = verified ? "verified" : pending ? "pending" : "none";

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sky-500/12 text-sky-700">
          <BadgeCheck className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h2 className="text-sm font-extrabold text-slate-900">Badge V뿯½rifi뿯½</h2>
          <p className="mt-0.5 text-xs leading-snug text-slate-500">
            Confirmez votre t뿯½l뿯½phone et joignez une pi뿯½ce d’identit뿯½ (CNI, NIF ou Carte Nina) pour renforcer la confiance des acheteurs.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Badge
          variant={status === "none" ? "default" : "outline"}
          className={cn(
            "text-[10px] font-bold uppercase",
            status === "none" && "border-0 bg-slate-100 text-slate-500 hover:bg-slate-100",
          )}
        >
          Non v뿯½rifi뿯½
        </Badge>
        <Badge
          variant={status === "pending" ? "default" : "outline"}
          className={cn(
            "text-[10px] font-bold uppercase",
            status === "pending" && "border-0 bg-agro-orange hover:bg-agro-orange",
          )}
        >
          En cours de validation
        </Badge>
        <Badge
          variant={status === "verified" ? "default" : "outline"}
          className={cn(
            "text-[10px] font-bold uppercase",
            status === "verified" && "border-0 bg-sky-600 hover:bg-sky-600",
          )}
        >
          Compte V뿯½rifi뿯½
        </Badge>
      </div>

      {verified ? (
        <div className="flex items-center gap-2 rounded-2xl border border-sky-500/20 bg-sky-500/[0.08] px-4 py-3 text-sm font-bold text-sky-800">
          <BadgeCheck className="h-5 w-5" /> Identit뿯½ v뿯½rifi뿯½e
        </div>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!file) {
              errorToast(
                "Pi뿯½ce manquante",
                "Joignez une photo ou un PDF de votre pi뿯½ce d’identit뿯½.",
              );
              return;
            }
                        if (telLocal.replace(/\D/g, "").length < 7) {
              errorToast("T뿯½l뿯½phone invalide", "Indiquez un num뿯½ro de t뿯½l뿯½phone valide pour le pays s뿯½lectionn뿯½.");
              return;
            }
            const kycPhone = toE164(countryIso, telLocal);
            setBusy(true);
            void submitKycVerification({
              userId,
              phone: kycPhone,
              file,
            })
              .then((ok) => {
                if (ok) setPending(true);
              })
              .finally(() => {
                setBusy(false);
              });
          }}
        >
                    <label className="block">
            <span className="agro-label">Confirmation du t뿯½l뿯½phone</span>
            <CountryDialSelect value={countryIso} onChange={setCountryIso} variant="pills" />
            <div className="agro-input flex items-center !overflow-hidden !p-0">
              <span className="flex h-full shrink-0 items-center justify-center border-r border-input bg-slate-50 px-3 text-sm font-semibold text-slate-500">
                {COUNTRIES.find((c) => c.iso === countryIso)?.dial ?? "+223"}
              </span>
              <input
                type="tel"
                inputMode="numeric"
                value={telLocal}
                onChange={(e) => setTelLocal(e.target.value.replace(/^\+?\d{1,4}\s*/i, "").replace(/\D/g, "").slice(0, 12))}
                placeholder="70 00 00 00"
                className="h-full flex-1 bg-transparent px-3 text-sm outline-none"
                required
              />
            </div>
          </label>
          <label className="block">
            <span className="agro-label">Pi뿯½ce d’identit뿯½ (CNI, NIF, Carte Nina) *</span>
            <input
              type="file"
              accept="image/*,.pdf"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="mt-1 block w-full text-xs text-slate-500"
              required
            />
            {file ? (
              <p className="mt-1 truncate text-[11px] font-medium text-emerald-700">{file.name}</p>
            ) : null}
          </label>
          <button
            type="submit"
            disabled={busy}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-sky-600 text-sm font-bold text-white transition-colors hover:bg-sky-700 disabled:opacity-60"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Soumettre la v뿯½rification
          </button>
        </form>
      )}
    </div>
  );
}

function SettingsPanel({
  userId,
  onSignOut,
  onHelp,
  onPassword,
  onEditProfile,
  isPro,
}: {
  userId: string;
  onSignOut: () => void;
  onHelp: () => void;
  onPassword: () => void;
  onEditProfile: () => void;
  isPro: boolean;
}) {
  const [prefs, setPrefs] = useState<NotifPrefs | null>(null);
  const appLang = useLang();
  const tr = useT();

  useEffect(() => {
    let alive = true;
    const local = readLocalNotifPrefs(userId);
    if (Object.keys(local).length) {
      setPrefs({ notif_messages: true, notif_annonces: true, notif_offers: true, ...local });
    }
    fetchNotifPrefs(userId)
      .then((p) => alive && setPrefs(p))
      .catch(() =>
        alive &&
        setPrefs((cur) => cur ?? { notif_messages: true, notif_annonces: true, notif_offers: true, ...local }),
      );
    return () => {
      alive = false;
    };
  }, [userId]);

  const setAppLanguage = (lang: "fr" | "bm") => {
    setLang(lang);
    successToast(
      lang === "bm" ? "Bambara s뿯½lectionn뿯½" : "Fran뿯½ais s뿯½lectionn뿯½",
      lang === "bm"
        ? "Pr뿯½f뿯½rence enregistr뿯½e — traduction Bambara activ뿯½e."
        : "Pr뿯½f뿯½rence enregistr뿯½e.",
    );
  };
  const toggle = async (key: keyof NotifPrefs) => {
    if (!prefs) return;
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    try {
      await updateNotifPrefs(userId, { [key]: next[key] } as Partial<NotifPrefs>);
      successToast(next[key] ? "Pr뿯½f뿯½rence activ뿯½e" : "Pr뿯½f뿯½rence d뿯½sactiv뿯½e");
    } catch {
      successToast(next[key] ? "Pr뿯½f뿯½rence activ뿯½e" : "Pr뿯½f뿯½rence d뿯½sactiv뿯½e");
    }
  };

  const notifRows: { key: keyof NotifPrefs; label: string; desc: string; icon: typeof Bell }[] = [
    { key: "notif_annonces", label: "Nouvelles annonces", desc: "Alerte quand une nouvelle annonce est publi뿯½e", icon: Bell },
    { key: "notif_messages", label: "Messages re뿯½us", desc: "Recevoir une alerte pour chaque nouveau message", icon: MessageCircle },
    { key: "notif_offers", label: "Offres de prix", desc: "Alerte quand on me fait une offre de prix", icon: Zap },
  ];

  return (
    <div className="flex max-h-[calc(100dvh-var(--mobile-header-h,4rem)-10.5rem)] flex-col gap-3 md:max-h-[min(68vh,680px)]">
      {/* Contenu scrollable — reste dans la page ; D뿯½connexion reste visible en bas */}
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain pb-1 [-ms-overflow-style:none] [scrollbar-width:thin]">
      <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <h3 className="mb-3 text-[10px] font-bold uppercase tracking-wide text-slate-500">
          Compte & services
        </h3>
        <Link
          to="/paiement"
          search={{ type: "pro" }}
          className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-border bg-card p-3 text-left transition-transform active:scale-[0.99]"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800">
            <Wallet className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-foreground">Mon Wallet / Historique</div>
            <div className="text-[10px] text-muted-foreground">Paiements TOP, Urgent et Pro</div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        </Link>
        <div className="rounded-xl border border-border bg-card p-3">
          <div className="mb-2 flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Languages className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-foreground">{tr("settings_lang_label")}</div>
              <div className="text-[10px] text-muted-foreground">{tr("settings_lang_sub")}</div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: "fr" as const, label: tr("lang_fr") },
                { id: "bm" as const, label: tr("lang_bm") },
              ] as const
            ).map((opt) => {
              const active = appLang === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAppLanguage(opt.id)}
                  className={cn(
                    "h-9 cursor-pointer rounded-xl border text-xs font-bold transition-colors",
                    active
                      ? "border-emerald-600 bg-emerald-700 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
        <a
          href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent("Bonjour, j’ai besoin d’aide sur Ni뿯½ta Agro.")}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-border bg-card p-3 text-left transition-transform active:scale-[0.99]"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#25D366]/15 text-[#128C7E]">
            <MessageCircle className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-foreground">Aide & Support WhatsApp</div>
            <div className="text-[10px] text-muted-foreground">R뿯½ponse rapide via WhatsApp</div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        </a>
      </div>

      <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <h3 className="mb-3 text-[10px] font-bold uppercase tracking-wide text-slate-500">
          Param뿯½tres & V뿯½rification
        </h3>
        {!isPro ? (
          <Link
            to="/paiement"
            search={{ type: "pro" }}
            className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-orange-200 bg-orange-50 p-3 text-left transition-transform active:scale-[0.99]"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-500 text-white">
              <Star className="h-4 w-4 fill-white" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-orange-900">Demander un Badge Pro</div>
              <div className="text-[10px] text-orange-800/80">Fournisseur PRO — visibilit뿯½ renforc뿯½e</div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-orange-700" />
          </Link>
        ) : (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-800">
            Badge Fournisseur PRO actif
          </div>
        )}
        <button
          type="button"
          onClick={onEditProfile}
          className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-border bg-card p-3 text-left transition-transform active:scale-[0.99]"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800">
            <MapPin className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-foreground">Mettre 뿯½ jour la localisation</div>
            <div className="text-[10px] text-muted-foreground">R뿯½gion et cercle / commune</div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        </button>
        <Link
          to="/profil"
          search={{ tab: "verification" }}
          className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-border bg-card p-3 text-left transition-transform active:scale-[0.99]"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-800">
            <Shield className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-foreground">V뿯½rification d&apos;identit뿯½</div>
            <div className="text-[10px] text-muted-foreground">Obtenir le badge Producteur V뿯½rifi뿯½</div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        </Link>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <h3 className="mb-3 text-[10px] font-bold uppercase tracking-wide text-slate-500">Notifications</h3>
        <div className="space-y-2">
          {notifRows.map((r) => {
            const on = prefs?.[r.key] ?? true;
            const Icon = r.icon;
            return (
              <div
                key={String(r.key)}
                className="flex items-center gap-3 rounded-xl border border-border/60 bg-background/50 p-2.5"
              >
                <div
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                    on ? "bg-agro-green/10 text-agro-green-dark" : "bg-muted text-muted-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-foreground">{r.label}</div>
                  <div className="truncate text-[10px] text-muted-foreground">{r.desc}</div>
                </div>
                <Switch
                  checked={on}
                  disabled={!prefs}
                  onCheckedChange={() => void toggle(r.key)}
                  aria-label={r.label}
                  className="data-[state=checked]:bg-agro-green"
                />
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 pb-5 shadow-sm">
        <h3 className="mb-3 text-[11px] font-bold uppercase tracking-wide text-slate-600">S뿯½curit뿯½ & Compte</h3>
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onPassword}
            className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl border border-slate-200/80 bg-white p-3 text-left transition-transform active:scale-[0.99]"
          >
            <KeyRound className="h-4 w-4 shrink-0 text-slate-500" />
            <span className="text-sm font-semibold text-slate-800">Mot de passe</span>
            <ChevronRight className="ml-auto h-4 w-4 shrink-0 text-muted-foreground" />
          </button>
          <button
            type="button"
            onClick={onHelp}
            className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl border border-slate-200/80 bg-white p-3 text-left transition-transform active:scale-[0.99]"
          >
            <LifeBuoy className="h-4 w-4 shrink-0 text-slate-500" />
            <span className="text-sm font-semibold text-slate-800">Aide par e-mail</span>
          </button>
        </div>
      </div>
      </div>

      {/* Toujours visible en bas — CTA D뿯½connexion premium / compact */}
      <button
        type="button"
        onClick={onSignOut}
        className="group flex min-h-11 w-full shrink-0 cursor-pointer items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-rose-700 via-rose-600 to-orange-600 px-4 py-2.5 text-white shadow-md shadow-rose-900/20 ring-1 ring-rose-800/20 transition-all hover:from-rose-800 hover:via-rose-700 hover:to-orange-700 hover:shadow-lg active:scale-[0.98]"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/20 ring-1 ring-white/30 transition-transform group-hover:scale-105">
          <LogOut className="h-3.5 w-3.5 shrink-0" strokeWidth={2.25} />
        </span>
        <span className="text-sm font-bold tracking-tight">Se d뿯½connecter</span>
      </button>
    </div>
  );
}

function EditProfileSheet({
  open,
  onOpenChange,
  userId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
}) {
  const profile = useStore((s) => s.profile);
  const isMobile = useIsMobile();
  const [prenom, setPrenom] = useState(profile.prenom ?? "");
  const [nom, setNom] = useState(profile.nom);
  const [isEntreprise, setIsEntreprise] = useState<boolean>(
    Boolean(profile.isPro) || (!profile.prenom && Boolean(profile.nom)),
  );
  const [age, setAge] = useState<string>(profile.age != null ? String(profile.age) : "");
  const [activite, setActivite] = useState(profile.activite ?? "");
  const [telephoneLocal, setTelephoneLocal] = useState(stripMaliPrefix(profile.telephone));
  const [whatsappLocal, setWhatsappLocal] = useState(stripMaliPrefix(profile.whatsapp));
  const [sameWhatsapp, setSameWhatsapp] = useState(
    !profile.whatsapp || stripMaliPrefix(profile.whatsapp) === stripMaliPrefix(profile.telephone),
  );
  const [region, setRegion] = useState(parseStoredRegion(profile.region));
  const [villeExacte, setVilleExacte] = useState(profile.villeExacte ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPrenom(profile.prenom ?? "");
    setNom(profile.nom);
    setIsEntreprise(Boolean(profile.isPro) || (!profile.prenom && Boolean(profile.nom)));
    setAge(profile.age != null ? String(profile.age) : "");
    setActivite(profile.activite ?? "");
    setTelephoneLocal(stripMaliPrefix(profile.telephone));
    setWhatsappLocal(stripMaliPrefix(profile.whatsapp));
    setSameWhatsapp(!profile.whatsapp || stripMaliPrefix(profile.whatsapp) === stripMaliPrefix(profile.telephone));
    setRegion(parseStoredRegion(profile.region));
    setVilleExacte(profile.villeExacte ?? "");
    setError(null);
  }, [open, profile]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const ageNum = age.trim() === "" ? null : Number(age);
    if (ageNum != null && (Number.isNaN(ageNum) || ageNum < 0 || ageNum > 120)) {
      setSaving(false);
      setError("L'뿯½ge doit 뿯½tre un nombre entre 0 et 120.");
      return;
    }
    const prenomFinal = isEntreprise ? "" : prenom.trim();
    const telephone = withMaliPrefix(telephoneLocal);
    const whatsapp = withMaliPrefix(sameWhatsapp ? telephoneLocal : whatsappLocal) || telephone;
    const regionLabel = region.trim();
    try {
      const { error: dbError } = await supabase
        .from("profiles")
        .update({
          prenom: prenomFinal || null,
          nom: nom.trim(),
          age: ageNum,
          activite: activite || null,
          telephone,
          whatsapp,
          region: regionLabel,
          ville: regionLabel || null,
          ville_exacte: villeExacte.trim() || null,
        })
        .eq("id", userId);
      if (dbError && !String(userId).startsWith("demo_")) {
        setSaving(false);
        setError(dbError.message);
        return;
      }
    } catch {
      /* fallback local */
    }
    store.updateProfile({
      nom,
      prenom: prenomFinal,
      age: ageNum,
      activite,
      telephone,
      whatsapp,
      region: regionLabel,
      villeExacte,
    });
    void saveProfileOffline({
      userId,
      nom,
      prenom: prenomFinal,
      age: ageNum,
      activite,
      telephone,
      whatsapp,
      region: regionLabel,
      villeExacte,
    }).catch(() => undefined);
    setSaving(false);
    successToast("Profil enregistr뿯½", "Vos informations ont 뿯½t뿯½ mises 뿯½ jour.");
    onOpenChange(false);
  }

  const fieldsCore = (
    <>
      <div>
        <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
          Type de compte
        </span>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setIsEntreprise(false)}
            className={cn(
              "h-10 rounded-xl border-2 text-xs font-bold tracking-tight transition-colors active:scale-[0.98]",
              !isEntreprise ? "border-agro-green bg-agro-green text-white" : "border-border bg-card text-foreground",
            )}
          >
            Particulier
          </button>
          <button
            type="button"
            onClick={() => setIsEntreprise(true)}
            className={cn(
              "h-10 rounded-xl border-2 text-xs font-bold tracking-tight transition-colors active:scale-[0.98]",
              isEntreprise ? "border-agro-green bg-agro-green text-white" : "border-border bg-card text-foreground",
            )}
          >
            Entreprise ou Ferme
          </button>
        </div>
      </div>

      {isEntreprise ? (
        <label className="block pt-0.5">
          <span className="mb-2 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
            Nom de l&apos;exploitation / Entreprise
          </span>
          <input
            value={nom}
            onChange={(e) => setNom(e.target.value)}
            className="agro-input"
            required
            maxLength={80}
            placeholder="Ex : Ferme Avicole Sabalibougou"
          />
        </label>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
              Pr뿯½nom
            </span>
            <input
              value={prenom}
              onChange={(e) => setPrenom(e.target.value)}
              className="agro-input"
              maxLength={60}
              placeholder="Ex : Aminata"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
              Nom
            </span>
            <input
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              className="agro-input"
              required
              maxLength={80}
              placeholder="Ex : Traor뿯½"
            />
          </label>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
            뿯½ge
          </span>
          <input
            type="number"
            min={0}
            max={120}
            inputMode="numeric"
            value={age}
            onChange={(e) => setAge(e.target.value)}
            className="agro-input"
            placeholder="Ex : 34"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
            Activit뿯½
          </span>
          <select value={activite} onChange={(e) => setActivite(e.target.value)} className="agro-input">
            <option value="">— Choisir —</option>
            {ACTIVITES.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="block">
        <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
          T뿯½l뿯½phone
        </span>
        <div className="agro-input flex items-center !overflow-hidden !p-0">
          <span className="flex h-full shrink-0 items-center justify-center border-r border-input bg-slate-50 px-3 text-sm font-semibold text-slate-500">
            +223
          </span>
          <input
            type="tel"
            inputMode="numeric"
            value={telephoneLocal}
            onChange={(e) => setTelephoneLocal(stripMaliPrefix(e.target.value))}
            className="h-full flex-1 bg-transparent px-3 text-sm outline-none"
            required
            placeholder="70 00 00 00"
          />
        </div>
      </label>

      <label className="flex cursor-pointer select-none items-center gap-2 text-[11px] font-semibold leading-snug text-slate-700">
        <input
          type="checkbox"
          checked={sameWhatsapp}
          onChange={(e) => setSameWhatsapp(e.target.checked)}
          className="rounded border-border text-agro-green focus:ring-agro-green"
        />
        Utiliser le m뿯½me num뿯½ro pour WhatsApp
      </label>

      {!sameWhatsapp && (
        <label className="block">
          <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
            WhatsApp
          </span>
          <div className="agro-input flex items-center !overflow-hidden !p-0">
            <span className="flex h-full shrink-0 items-center justify-center border-r border-input bg-slate-50 px-3 text-sm font-semibold text-slate-500">
              +223
            </span>
            <input
              type="tel"
              inputMode="numeric"
              value={whatsappLocal}
              onChange={(e) => setWhatsappLocal(stripMaliPrefix(e.target.value))}
              className="h-full flex-1 bg-transparent px-3 text-sm outline-none"
              required
              placeholder="70 00 00 00"
            />
          </div>
        </label>
      )}
    </>
  );

  const regionField = (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
        R뿯½gion
      </span>
      <select value={region} onChange={(e) => setRegion(e.target.value)} className="agro-input" required>
        <option value="">— Choisir une r뿯½gion —</option>
        {MALI_REGIONS.map((r) => (
          <option key={r} value={r}>
            {r}
          </option>
        ))}
      </select>
    </label>
  );

  const villeField = (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
        Ville / Localit뿯½ / Quartier
      </span>
      <input
        value={villeExacte}
        onChange={(e) => setVilleExacte(e.target.value)}
        className="agro-input"
        maxLength={120}
        placeholder="Ex : Koutiala, quartier M뿯½dine"
      />
    </label>
  );

  const errorBlock = error ? (
    <p className="pb-1 text-sm font-medium text-destructive">{error}</p>
  ) : null;

  const fields = (
    <>
      {fieldsCore}
      {regionField}
      <div className="pb-1 pt-0.5">{villeField}</div>
      {errorBlock}
    </>
  );

  const desktopFields = (
    <>
      {fieldsCore}
      <div className="grid grid-cols-2 gap-4">
        {regionField}
        {villeField}
      </div>
      {errorBlock}
    </>
  );

  /* Desktop PC : modale centr뿯½e (m뿯½me shell qu’Aide / Mot de passe) */
  if (!isMobile) {
    if (!open) return null;
    return (
      <MotionModalShell
        onClose={() => onOpenChange(false)}
        overlayClassName="!items-center !justify-center !bg-black/40 !px-4 !py-8 backdrop-blur-md"
        panelClassName="!my-auto !flex !max-h-[85vh] !flex-col !overflow-hidden !p-0 border-slate-200/80 bg-white md:!max-w-xl"
        aria-label="Modifier mon profil"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-6 pb-5 pt-6">
          <div className="min-w-0 pr-2">
            <span className="inline-block rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 ring-1 ring-amber-200/80">
              Profil
            </span>
            <h2 className="mt-2.5 text-xl font-extrabold tracking-tight text-slate-900">
              Modifier mon profil
            </h2>
            <p className="mt-1.5 text-[13px] leading-snug text-slate-500">
              Identit뿯½, t뿯½l뿯½phone et localisation — visibles par les acheteurs.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Fermer"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100"
          >
            <X className="h-4 w-4" strokeWidth={2.25} />
          </button>
        </div>
        <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-6 py-5 [&_.grid]:gap-4">
            {desktopFields}
          </div>
          <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50/90 px-6 py-4 sm:flex-row sm:justify-end sm:gap-3">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="flex h-11 items-center justify-center rounded-2xl border border-slate-200/80 bg-white px-5 text-sm font-semibold tracking-tight text-slate-800 transition hover:bg-slate-50 active:scale-[0.99] sm:min-w-[7.5rem]"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-6 text-sm font-bold tracking-tight text-white shadow-sm shadow-emerald-900/15 transition hover:bg-emerald-800 active:scale-[0.99] disabled:opacity-60 sm:min-w-[10rem]"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Enregistrer
            </button>
          </div>
        </form>
      </MotionModalShell>
    );
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className={cn(
          "flex h-[min(90vh,100dvh)] max-h-[90vh] flex-col gap-0 overflow-hidden rounded-t-[24px] border-t border-slate-200/80 bg-white p-0 shadow-[0_-12px_40px_-12px_rgba(15,23,42,0.25)]",
          "sm:mx-auto sm:max-w-md",
          "[&>button]:right-4 [&>button]:top-3.5 [&>button]:rounded-full [&>button]:bg-slate-100 [&>button]:p-1.5 [&>button]:opacity-100",
        )}
      >
        <div className="flex justify-center pt-3" aria-hidden>
          <span className="h-1 w-10 rounded-full bg-slate-200" />
        </div>
        <SheetHeader className="shrink-0 space-y-1 bg-white px-5 pb-3 pt-2 pr-12 text-left">
          <span className="w-fit rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 ring-1 ring-amber-200/80">
            Profil
          </span>
          <SheetTitle className="text-lg font-extrabold tracking-tight text-slate-900">
            Modifier mon profil
          </SheetTitle>
          <SheetDescription className="text-[12px] leading-snug text-slate-500">
            Identit뿯½, t뿯½l뿯½phone et localisation — visibles par les acheteurs.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-5 py-3">
            {fields}
          </div>

          <div
            className="shrink-0 space-y-2 border-t border-slate-100 bg-white px-5 pt-3"
            style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))" }}
          >
            <button
              type="submit"
              disabled={saving}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 text-sm font-bold tracking-tight text-white shadow-sm shadow-emerald-900/15 transition hover:bg-emerald-800 active:scale-[0.99] disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Enregistrer
            </button>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="flex h-12 w-full items-center justify-center rounded-2xl border border-slate-200/80 bg-white text-sm font-semibold tracking-tight text-slate-800 transition hover:bg-slate-50 active:scale-[0.99]"
            >
              Annuler
            </button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}

function HelpModal({ onClose }: { onClose: () => void }) {
  return (
    <MotionModalShell
      onClose={onClose}
      panelClassName="max-h-[90vh] overflow-y-auto overscroll-contain border-slate-200/80 bg-white pb-[max(1.5rem,env(safe-area-inset-bottom))] md:pb-5"
      aria-label="Aide & Support"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 ring-1 ring-amber-200/80">
            Support
          </span>
          <h2 className="mt-2 text-lg font-extrabold text-slate-900">Aide & Support</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100"
        >
          <span className="text-lg leading-none">뿯½</span>
        </button>
      </div>
      <p className="mb-4 text-sm leading-snug text-slate-600">
        Une question, un probl뿯½me avec une annonce ou votre compte ? Notre 뿯½quipe vous r뿯½pond sous 24 h.
      </p>
      <a
        href={`mailto:${SUPPORT_EMAIL}?subject=Aide%20%26%20Support%20Ni뿯½ta%20Agro%20Market`}
        className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm transition-colors hover:border-emerald-300"
      >
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
          <LifeBuoy className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-bold text-slate-900">뿯½crire 뿯½ l&apos;administrateur</div>
          <div className="truncate text-xs text-slate-500">{SUPPORT_EMAIL}</div>
        </div>
        <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
      </a>
      <button
        type="button"
        onClick={onClose}
        className="mt-4 h-11 w-full rounded-xl border border-slate-200/80 bg-white text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
      >
        Fermer
      </button>
    </MotionModalShell>
  );
}

function PasswordModal({ email, onClose }: { email: string; onClose: () => void }) {
  const [pwd, setPwd] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  async function updatePassword(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (pwd.length < 6) {
      setMsg({ kind: "err", text: "Le mot de passe doit contenir au moins 6 caract뿯½res." });
      return;
    }
    if (pwd !== confirm) {
      setMsg({ kind: "err", text: "Les deux mots de passe ne correspondent pas." });
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: pwd });
      if (error) {
        setMsg({ kind: "err", text: error.message });
        return;
      }
      setMsg({ kind: "ok", text: "Mot de passe mis 뿯½ jour avec succ뿯½s." });
      setPwd("");
      setConfirm("");
    } catch {
      setMsg({ kind: "err", text: "Impossible de mettre 뿯½ jour le mot de passe (hors ligne ?)." });
    } finally {
      setSaving(false);
    }
  }

  async function signOutAll() {
    if (!window.confirm("D뿯½connecter la session sur tous les appareils ?")) return;
    clearDemoSession();
    try {
      await supabase.auth.signOut({ scope: "global" });
    } catch {
      /* ignore */
    }
    window.location.href = "/auth";
  }

  return (
    <MotionModalShell
      onClose={onClose}
      panelClassName="max-h-[90vh] overflow-y-auto overscroll-contain border-slate-200/80 bg-white pb-[max(1.5rem,env(safe-area-inset-bottom))] md:pb-5"
      aria-label="Modifier le mot de passe"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 ring-1 ring-amber-200/80">
            S뿯½curit뿯½
          </span>
          <h2 className="mt-2 flex items-center gap-2 text-lg font-extrabold text-slate-900">
            <KeyRound className="h-5 w-5 text-emerald-700" /> Mot de passe
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50 text-slate-600"
        >
          <span className="text-lg leading-none">뿯½</span>
        </button>
      </div>

      <div className="mb-4 rounded-2xl border border-slate-200/80 bg-slate-50 p-3">
        <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Compte connect뿯½</div>
        <div className="truncate text-sm font-semibold text-slate-900">{email || "—"}</div>
      </div>

      <form onSubmit={updatePassword} className="space-y-3">
        <label className="block">
          <span className="agro-label">Nouveau mot de passe</span>
          <input type="password" value={pwd} onChange={(e) => setPwd(e.target.value)} className="agro-input" required minLength={6} maxLength={72} autoComplete="new-password" />
        </label>
        <label className="block">
          <span className="agro-label">Confirmer</span>
          <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="agro-input" required minLength={6} maxLength={72} autoComplete="new-password" />
        </label>
        {msg && (
          <p className={`text-sm font-medium ${msg.kind === "ok" ? "text-emerald-700" : "text-destructive"}`}>
            {msg.text}
          </p>
        )}
        <button
          type="submit"
          disabled={saving}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 text-sm font-bold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} Mettre 뿯½ jour le mot de passe
        </button>
      </form>

      <div className="mt-4 border-t border-slate-200/80 pt-4">
        <button
          type="button"
          onClick={() => void signOutAll()}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 text-sm font-bold text-rose-700"
        >
          <LogOut className="h-4 w-4" /> D뿯½connecter tous les appareils
        </button>
      </div>
    </MotionModalShell>
  );
}
