// Sauvegarde temporaire du formulaire de publication.
// Persistée dans localStorage : les champs texte sont restaurés à l'identique
// quand l'utilisateur quitte la page « Publier » puis y revient.
// Les médias (photos/audio) sont référencés par leur blobId — le contenu
// binaire reste dans IndexedDB (`blob-store.ts`).

const KEY = "agroconnect.annonce.draft.v2";

export type DraftFields = {
  nom?: string;
  telephone?: string;
  whatsapp?: string;
  titre?: string;
  categorie?: string;
  quantite?: string;
  prix?: string;
  negociable?: boolean;
  urgent?: boolean;
  region?: string;
  ville?: string;
  description?: string;
  race?: string;
  sexe?: "male" | "femelle" | "couple";
  age?: "jeune" | "adulte";
};

export type DraftPhoto = { id: string; blobId: string; sizeKb: number };
export type DraftAudio = { blobId: string; duration: number } | null;
export type DraftVideo = { blobId: string; thumbBlobId: string; duration: number; sizeKb: number } | null;

export type AnnonceDraft = {
  fields: DraftFields;
  photos: DraftPhoto[];
  audio: DraftAudio;
  video: DraftVideo;
  sameWhatsapp: boolean;
  step: number;
  updatedAt: number;
};

function isBrowser() {
  return typeof window !== "undefined";
}

export function loadDraft(): AnnonceDraft | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as AnnonceDraft) : null;
  } catch {
    return null;
  }
}

export function saveDraft(d: AnnonceDraft): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...d, updatedAt: Date.now() }));
  } catch {
    /* quota */
  }
}

export function clearDraft(): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* noop */
  }
}
