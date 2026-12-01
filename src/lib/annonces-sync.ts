// Synchronise les annonces depuis Supabase vers le store (source de vérité = DB).
// En local / hors ligne / base vide : bascule sur des annonces de démonstration.

import { supabase } from "@/integrations/supabase/client";
import { store, type Annonce } from "@/lib/store";
import { allowMockFallback, getMockAnnonces, useMockDataForced } from "@/data";

const CACHE_KEY = "agroconnect.annonces_cache_v2";

function saveAnnoncesCache(list: Annonce[]) {
  if (typeof window === "undefined") return;
  try {
    const slim = list.slice(0, 120).map((a) => ({ ...a }));
    window.localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ savedAt: Date.now(), annonces: slim }),
    );
  } catch {
    /* quota / private mode */
  }
}

function readAnnoncesCache(): Annonce[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt?: number; annonces?: Annonce[] };
    if (!Array.isArray(parsed.annonces) || parsed.annonces.length === 0) return null;
    // Cache valide 7 jours
    if (parsed.savedAt && Date.now() - parsed.savedAt > 7 * 24 * 3600 * 1000) return null;
    return parsed.annonces;
  } catch {
    return null;
  }
}

/**
 * Hydrate le store de façon synchrone depuis localStorage (0 ms de loader).
 * À appeler au démarrage de l'app avant le premier paint utile.
 */
export function hydrateAnnoncesFromLocalCache(): boolean {
  const cached = readAnnoncesCache();
  if (!cached?.length) return false;
  store.replaceAnnonces(cached);
  return true;
}

if (typeof window !== "undefined") {
  hydrateAnnoncesFromLocalCache();
}

function useDemo(reason: string) {
  if (!allowMockFallback()) {
    if (import.meta.env.DEV) {
      console.warn(`[annonces] Fallback mock refusé (VITE_DATA_SOURCE=api) — ${reason}`);
    }
    store.replaceAnnonces([]);
    return;
  }
  if (import.meta.env.DEV) {
    console.info(`[annonces] Démo locale — ${reason}`);
  }
  const cached = readAnnoncesCache();
  if (cached?.length && !useMockDataForced()) {
    store.replaceAnnonces(cached);
    return;
  }
  store.replaceAnnonces(getMockAnnonces());
}

type Row = {
  id: string;
  vendeur_id: string;
  titre: string;
  categorie: string;
  prix: number | string;
  negociable: boolean;
  urgent: boolean;
  top?: boolean | null;
  top_until?: string | null;
  region: string;
  ville: string;
  quantite: string;
  description: string | null;
  race: string | null;
  sexe: "male" | "femelle" | "couple" | null;
  age: "jeune" | "adulte" | null;
  photos: string[] | null;
  description_vocale_url: string | null;
  status: "active" | "vendu" | "masque" | "reserve";
  created_at: string;
  trajet_from?: string | null;
  trajet_to?: string | null;
  capacite_tonnes?: number | string | null;
};

type VendorProfile = {
  id: string;
  nom: string | null;
  telephone: string | null;
  whatsapp: string | null;
  is_pro: boolean | null;
  verified?: boolean | null;
  activite?: string | null;
};

const SELECT_FULL =
  "id,vendeur_id,titre,categorie,prix,negociable,urgent,top,top_until,region,ville,quantite,description,race,sexe,age,photos,description_vocale_url,status,created_at,trajet_from,trajet_to,capacite_tonnes";

const SELECT_BASIC =
  "id,vendeur_id,titre,categorie,prix,negociable,urgent,region,ville,quantite,description,race,sexe,age,photos,description_vocale_url,status,created_at";

function mapRow(r: Row, profiles: Map<string, VendorProfile>, myId: string | null): Annonce {
  const p = profiles.get(r.vendeur_id);
  const topUntilMs = r.top_until ? new Date(r.top_until).getTime() : undefined;
  const topActive = !!r.top && (!topUntilMs || topUntilMs > Date.now());
  return {
    id: r.id,
    titre: r.titre,
    categorie: r.categorie,
    prix: Number(r.prix) || 0,
    negociable: r.negociable,
    urgent: r.urgent,
    top: topActive,
    topUntil: topActive ? topUntilMs : undefined,
    pro: !!p?.is_pro,
    verified: !!p?.verified,
    region: r.region,
    ville: r.ville,
    quantite: r.quantite,
    description: r.description ?? undefined,
    photo: r.photos?.[0],
    audioUrl: r.description_vocale_url ?? undefined,
    vendeur: p?.nom || "Membre Nièta Agro",
    vendeurActivite: p?.activite ?? undefined,
    vendeurId: r.vendeur_id ?? null,
    telephone: p?.telephone || "",
    whatsapp: p?.whatsapp || p?.telephone || "",
    status: r.status,
    ownedByMe: myId === r.vendeur_id,
    createdAt: new Date(r.created_at).getTime(),
    race: r.race ?? undefined,
    sexe: r.sexe ?? undefined,
    age: r.age ?? undefined,
    trajetFrom: r.trajet_from ?? undefined,
    trajetTo: r.trajet_to ?? undefined,
    capaciteTonnes: r.capacite_tonnes != null ? Number(r.capacite_tonnes) : undefined,
  };
}

async function fetchAnnonceRows(): Promise<{ rows: Row[] | null; error: { message: string } | null }> {
  const full = await supabase.from("annonces").select(SELECT_FULL).order("created_at", { ascending: false }).limit(500);

  if (!full.error) {
    return { rows: (full.data as unknown as Row[] | null) ?? [], error: null };
  }

  const msg = full.error.message || "";
  if (/trajet_|capacite_|top_until|column.*top/i.test(msg) || full.error.code === "42703") {
    const mid = await supabase
      .from("annonces")
      .select(
        "id,vendeur_id,titre,categorie,prix,negociable,urgent,top,top_until,region,ville,quantite,description,race,sexe,age,photos,description_vocale_url,status,created_at",
      )
      .order("created_at", { ascending: false })
      .limit(500);
    if (!mid.error) return { rows: (mid.data as unknown as Row[] | null) ?? [], error: null };

    const basic = await supabase
      .from("annonces")
      .select(SELECT_BASIC)
      .order("created_at", { ascending: false })
      .limit(500);
    if (basic.error) return { rows: null, error: basic.error };
    return { rows: (basic.data as unknown as Row[] | null) ?? [], error: null };
  }

  return { rows: null, error: full.error };
}

export async function refreshAnnoncesFromSupabase(): Promise<void> {
  if (useMockDataForced()) {
    useDemo("VITE_DATA_SOURCE=mock");
    return;
  }

  const run = async () => {
    try {
      // Best-effort : no-op si la RPC n'existe pas encore.
      const { error: expireErr } = await supabase.rpc("expire_top_annonces");
      void expireErr;

      const { rows, error } = await fetchAnnonceRows();
      if (error || rows == null) {
        useDemo(error?.message || "Supabase indisponible");
        return;
      }

      if (rows.length === 0) {
        useDemo("aucune annonce en base");
        return;
      }

      const withPhotos = rows.filter((r) => Array.isArray(r.photos) && r.photos.length > 0);
      // Données réelles trop pauvres pour tester l'UI (souvent le cas en local) → démo visuelle.
      if (withPhotos.length === 0) {
        useDemo("annonces sans photos — données de démonstration");
        return;
      }

      const vendorIds = Array.from(new Set(rows.map((r) => r.vendeur_id).filter(Boolean)));
      const profiles = new Map<string, VendorProfile>();
      if (vendorIds.length) {
        const { data: profs, error: profErr } = await supabase
          .from("profiles")
          .select("id,nom,telephone,whatsapp,is_pro,verified,activite")
          .in("id", vendorIds);
        if (profErr) {
          // Colonne verified/activite absente → requête allégée
          const { data: profs2 } = await supabase
            .from("profiles")
            .select("id,nom,telephone,whatsapp,is_pro")
            .in("id", vendorIds);
          for (const p of profs2 ?? []) profiles.set(p.id, p as VendorProfile);
        } else {
          for (const p of profs ?? []) profiles.set(p.id, p as VendorProfile);
        }
      }

      let myId: string | null = null;
      try {
        const { data: userRes } = await supabase.auth.getUser();
        myId = userRes.user?.id ?? null;
      } catch {
        /* session optionnelle */
      }

      const mapped = rows.map((r) => mapRow(r, profiles, myId));
      store.replaceAnnonces(mapped);
      saveAnnoncesCache(mapped);
    } catch (err) {
      useDemo(err instanceof Error ? err.message : String(err));
    }
  };

  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    run().finally(() => {
      if (timer) clearTimeout(timer);
    }),
    new Promise<void>((resolve) => {
      timer = setTimeout(() => {
        if (!store.getState().annoncesLoaded) {
          useDemo("délai dépassé");
        }
        resolve();
      }, 8000);
    }),
  ]);
}

let realtimeStarted = false;
export function startAnnoncesRealtime(): void {
  if (realtimeStarted || typeof window === "undefined") return;
  realtimeStarted = true;
  try {
    supabase
      .channel("annonces-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "annonces" }, () => {
        void refreshAnnoncesFromSupabase();
      })
      .subscribe();
  } catch (err) {
    if (import.meta.env.DEV) {
      console.warn("[annonces] realtime non démarré", err);
    }
  }
}
