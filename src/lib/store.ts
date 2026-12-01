import { useSyncExternalStore } from "react";
import { formatFCFA as formatFcfaCore } from "@/lib/currency";

export type AnnonceStatus = "active" | "vendu" | "masque" | "reserve";
export type Sexe = "male" | "femelle" | "couple";
export type AgeGroup = "jeune" | "adulte";

/** Durée de vie maximale d'une annonce : 90 jours (3 mois). */
export const ANNONCE_TTL_MS = 90 * 24 * 60 * 60 * 1000;

export type Annonce = {
  id: string;
  titre: string;
  categorie: string;
  prix: number;
  negociable: boolean;
  urgent: boolean;
  /** Annonce épinglée en tête (option payante) — source DB. */
  top?: boolean;
  /** Fin de la période TOP (ms epoch) — source DB. */
  topUntil?: number;
  /** Annonce d'un compte Pro — dérivé de profiles.is_pro. */
  pro?: boolean;
  /** Vendeur vérifié (KYC). */
  verified?: boolean;
  region: string;
  ville: string;
  quantite: string;
  description?: string;
  photo?: string;
  /** URL locale (blob) d'une description vocale. */
  audioUrl?: string;
  vendeur: string;
  /** Activité métier du vendeur (profiles.activite) — badges carte. */
  vendeurActivite?: string;
  /** UUID du vendeur (profiles.id) — requis pour ouvrir la messagerie. */
  vendeurId?: string | null;
  telephone: string;
  whatsapp?: string;
  status: AnnonceStatus;
  ownedByMe: boolean;
  createdAt: number;
  race?: string;
  sexe?: Sexe;
  age?: AgeGroup;
  /** Logistique transport */
  trajetFrom?: string;
  trajetTo?: string;
  capaciteTonnes?: number;
};

export type Profile = {
  nom: string;
  prenom?: string;
  age?: number | null;
  activite?: string;
  telephone: string;
  whatsapp: string;
  region: string;
  villeExacte?: string;
  photoColor: string;
  initiales: string;
  photoUrl?: string;
  coverUrl?: string;
  /** Compte Pro — source profiles.is_pro. */
  isPro?: boolean;
  /** Identité / téléphone vérifiés. */
  verified?: boolean;
};

type State = {
  annonces: Annonce[];
  annoncesLoaded: boolean;
  /** IDs d'annonces favorites — peuplés depuis Supabase. */
  favoris: Set<string>;
  profile: Profile;
};

const seedAnnonces: Annonce[] = [];

const state: State = {
  annonces: seedAnnonces.filter((a) => Date.now() - a.createdAt < ANNONCE_TTL_MS),
  annoncesLoaded: false,
  favoris: new Set<string>(),
  profile: {
    nom: "",
    telephone: "",
    whatsapp: "",
    region: "",
    photoColor: "bg-agro-green",
    initiales: "?",
  },
};

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Retire les annonces gratuites de plus de 90 jours. Les annonces Pro ne sont jamais expirées. */
function pruneExpired() {
  const cutoff = Date.now() - ANNONCE_TTL_MS;
  const before = state.annonces.length;
  const kept = state.annonces.filter((a) => a.pro || a.createdAt >= cutoff);
  let topChanged = false;
  for (const a of kept) {
    if (a.top && a.topUntil && a.topUntil < Date.now()) {
      a.top = false;
      a.topUntil = undefined;
      topChanged = true;
    }
  }
  if (kept.length !== before || topChanged) {
    state.annonces = topChanged ? [...kept] : kept;
    const ids = new Set(kept.map((a) => a.id));
    let favChanged = false;
    for (const id of state.favoris) {
      if (!ids.has(id)) {
        state.favoris.delete(id);
        favChanged = true;
      }
    }
    if (favChanged) state.favoris = new Set(state.favoris);
    emit();
  }
}

if (typeof window !== "undefined") {
  pruneExpired();
  setInterval(pruneExpired, 60 * 60 * 1000);
}

export const store = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  replaceAnnonces(list: Annonce[]) {
    const incomingIds = new Set(list.map((a) => a.id));
    const localMine = state.annonces.filter(
      (a) => a.ownedByMe && !incomingIds.has(a.id),
    );
    state.annonces = localMine.length ? [...localMine, ...list] : list;
    state.annoncesLoaded = true;
    emit();
  },
  replaceFavoris(ids: string[]) {
    state.favoris = new Set(ids);
    emit();
  },
  setFavoriLocal(id: string, on: boolean) {
    if (on) state.favoris.add(id);
    else state.favoris.delete(id);
    state.favoris = new Set(state.favoris);
    emit();
  },
  getState(): State {
    return state;
  },
  markVendu(id: string) {
    const a = state.annonces.find((x) => x.id === id);
    if (a) a.status = a.status === "vendu" ? "active" : "vendu";
    state.annonces = [...state.annonces];
    emit();
  },
  supprimer(id: string) {
    state.annonces = state.annonces.filter((a) => a.id !== id);
    state.favoris.delete(id);
    state.favoris = new Set(state.favoris);
    emit();
  },
  addAnnonce(
    a: Omit<Annonce, "id" | "createdAt" | "status" | "ownedByMe"> & {
      id?: string;
      status?: Annonce["status"];
    },
  ) {
    const id = a.id?.trim() || `a${Date.now()}`;
    const next: Annonce = {
      ...a,
      id,
      createdAt: Date.now(),
      status: a.status ?? "active",
      ownedByMe: true,
    };
    state.annonces = [next, ...state.annonces.filter((x) => x.id !== id)];
    emit();
  },
  updateProfile(patch: Partial<Profile>) {
    state.profile = { ...state.profile, ...patch };
    if (patch.nom) {
      const parts = patch.nom.trim().split(/\s+/);
      state.profile.initiales = parts.map((p) => p[0]?.toUpperCase() ?? "").slice(0, 2).join("") || "?";
    }
    emit();
  },
  /** Mise à jour locale après RPC set_my_pro. */
  setProLocal(isPro: boolean) {
    state.profile = { ...state.profile, isPro };
    state.annonces = state.annonces.map((a) => (a.ownedByMe ? { ...a, pro: isPro } : a));
    emit();
  },
  /** Mise à jour locale après RPC apply_boost_top. */
  boostTopLocal(id: string, durationDays = 7) {
    const a = state.annonces.find((x) => x.id === id);
    if (a) {
      a.top = true;
      a.topUntil = Date.now() + durationDays * 24 * 3600 * 1000;
      state.annonces = [...state.annonces];
      emit();
    }
  },
  /** Mise à jour locale après RPC apply_boost_urgent. */
  boostUrgentLocal(id: string) {
    const a = state.annonces.find((x) => x.id === id);
    if (a) {
      a.urgent = true;
      state.annonces = [...state.annonces];
      emit();
    }
  },
  pruneExpired,
};

export function useStore<T>(selector: (s: State) => T): T {
  return useSyncExternalStore(
    store.subscribe,
    () => selector(state),
    () => selector(state),
  );
}

export const categoriesLabels: Record<string, string> = {
  betail: "Bétail / Chevaux",
  volaille: "Volaille / Canards",
  animaux: "Chiens / Lapins",
  pisciculture: "Pisciculture / Pêche",
  miel: "Miel / Apiculture",
  cereales: "Céréales",
  legumes: "Légumes",
  fruits: "Fruits",
  tubercules: "Tubercules",
  semences: "Semences",
  engrais: "Engrais",
  pesticides: "Pesticides",
  outillage: "Outillage",
  /** Legacy — affiché comme Outillage */
  materiel: "Outillage",
  huiles: "Huiles / Beurre",
  farines: "Farines / Séchage",
  jus: "Jus / Boissons",
  camions: "Camions / Fret",
  stockage: "Stockage / Magasins",
  /** Legacy — affiché comme Camions / Fret */
  transport: "Camions / Fret",
  veterinaires: "Vétérinaires",
  maindoeuvre: "Main-d'œuvre",
  foncier: "Foncier / Terres",
  autre: "Autre",
};

/** Clés legacy masquées du select publication (filtrables via alias Explorer). */
const CATEGORY_OPTIONS_HIDDEN = new Set(["materiel"]);

/** Options formulaire / select — dérivées de categoriesLabels (source unique). */
export const CATEGORY_OPTIONS = Object.entries(categoriesLabels)
  .filter(([value]) => !CATEGORY_OPTIONS_HIDDEN.has(value))
  .map(([value, label]) => ({
    value,
    label,
  }));

/** Chips Explorer : Tous / Urgent / TOP + toutes les catégories métier. */
export const EXPLORER_CAT_CHIPS: { key: string; label: string }[] = [
  { key: "all", label: "Tous" },
  { key: "urgent", label: "Urgent" },
  { key: "top", label: "TOP" },
  ...CATEGORY_OPTIONS.map((c) => ({
    key: c.value,
    label: c.value === "transport" ? "Transport" : c.label,
  })),
];

/** Catégories qui affichent les critères d'élevage (race / sexe / âge). */
export const LIVESTOCK_CATEGORIES = new Set(["betail", "volaille", "animaux", "pisciculture"]);

export const sexeLabels: Record<Sexe, string> = {
  male: "Mâle",
  femelle: "Femelle",
  couple: "Couple",
};

export const ageLabels: Record<AgeGroup, string> = {
  jeune: "Jeune / Petit",
  adulte: "Adulte",
};

export function formatFCFA(n: number | null | undefined): string {
  return formatFcfaCore(n);
}
