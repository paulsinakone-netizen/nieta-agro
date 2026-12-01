// File d'attente hors-ligne pour les annonces.
// Persistée dans localStorage. Les Blobs associés (photos/audio) vivent
// dans IndexedDB (voir `blob-store.ts`) et sont poussés vers le bucket
// Supabase "annonces" au moment de la synchronisation.

import { supabase } from "@/integrations/supabase/client";
import { getBlob, deleteBlob } from "@/lib/blob-store";

const KEY = "agroconnect.offline_queue.v2";
const SIGNED_URL_TTL_SEC = 60 * 60 * 24 * 365; // 1 an

export type PendingAnnonce = {
  localId: string;
  /** UUID stable envoyé à Supabase (colonne `client_local_id`) pour empêcher tout doublon. */
  clientLocalId: string;
  createdAt: number;
  attempts: number;
  lastError?: string;
  payload: {
    titre: string;
    categorie: string;
    prix: number;
    negociable: boolean;
    urgent: boolean;
    region: string;
    ville: string;
    quantite: string;
    description?: string | null;
    race?: string | null;
    sexe?: "male" | "femelle" | "couple" | null;
    age?: "jeune" | "adulte" | null;
    trajetFrom?: string | null;
    trajetTo?: string | null;
    capaciteTonnes?: number | null;
    /** IDs de blobs stockés dans IndexedDB, uploadés à la synchro. */
    photoBlobIds: string[];
    /** ID de blob audio stocké dans IndexedDB, uploadé à la synchro. */
    audioBlobId?: string | null;
  };
};


type Listener = (state: { pending: number; syncing: boolean; online: boolean }) => void;
const listeners = new Set<Listener>();
let syncing = false;
let onlineListenerBound = false;

function isBrowser() {
  return typeof window !== "undefined";
}

function read(): PendingAnnonce[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as PendingAnnonce[]) : [];
  } catch {
    return [];
  }
}

function write(items: PendingAnnonce[]) {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    /* quota */
  }
  notify();
}

function notify() {
  const state = getState();
  listeners.forEach((l) => l(state));
}

export function getState() {
  return {
    pending: read().length,
    syncing,
    online: isBrowser() ? navigator.onLine : true,
  };
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  listener(getState());
  return () => {
    listeners.delete(listener);
  };
}

function newUuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

export function enqueue(payload: PendingAnnonce["payload"]): PendingAnnonce {
  const entry: PendingAnnonce = {
    localId: `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    clientLocalId: newUuid(),
    createdAt: Date.now(),
    attempts: 0,
    payload,
  };
  write([...read(), entry]);
  return entry;
}

function bindOnlineSyncOnce() {
  if (!isBrowser() || onlineListenerBound) return;
  window.addEventListener("online", () => {
    void syncQueue();
  });
  onlineListenerBound = true;
}


export function removeFromQueue(localId: string) {
  write(read().filter((e) => e.localId !== localId));
}

async function uploadBlob(userId: string, blobId: string, kind: "photo" | "audio"): Promise<string | null> {
  const blob = await getBlob(blobId).catch(() => null);
  if (!blob) return null;
  const ext = kind === "audio" ? "webm" : "jpg";
  const path = `${userId}/${blobId}.${ext}`;
  const { error: upErr } = await supabase.storage.from("annonces").upload(path, blob, {
    contentType: blob.type || (kind === "audio" ? "audio/webm" : "image/jpeg"),
    upsert: true,
  });
  if (upErr) throw upErr;
  const { data: signed, error: sigErr } = await supabase.storage
    .from("annonces")
    .createSignedUrl(path, SIGNED_URL_TTL_SEC);
  if (sigErr) throw sigErr;
  return signed?.signedUrl ?? null;
}

/** Tente de vider la file en poussant chaque annonce vers Supabase. */
export async function syncQueue(): Promise<{ synced: number; failed: number }> {
  if (!isBrowser() || syncing) return { synced: 0, failed: 0 };
  if (!navigator.onLine) return { synced: 0, failed: 0 };

  const queue = read();
  if (queue.length === 0) return { synced: 0, failed: 0 };

  const { data: userRes } = await supabase.auth.getUser();
  const user = userRes.user;
  if (!user) return { synced: 0, failed: 0 };

  syncing = true;
  notify();

  let synced = 0;
  let failed = 0;

  for (const entry of queue) {
    try {
      // 1) Upload des photos
      const photoUrls: string[] = [];
      for (const bid of entry.payload.photoBlobIds ?? []) {
        const url = await uploadBlob(user.id, bid, "photo");
        if (url) photoUrls.push(url);
      }

      // 2) Upload de l'audio éventuel
      let audioUrl: string | null = null;
      if (entry.payload.audioBlobId) {
        audioUrl = await uploadBlob(user.id, entry.payload.audioBlobId, "audio");
      }

      // 3) Insertion idempotente via client_local_id (anti-doublons offline)
      const { error } = await supabase
        .from("annonces")
        .upsert(
          {
            vendeur_id: user.id,
            client_local_id: entry.clientLocalId,
            titre: entry.payload.titre,
            categorie: entry.payload.categorie,
            prix: entry.payload.prix,
            negociable: entry.payload.negociable,
            urgent: false,
            region: entry.payload.region,
            ville: entry.payload.ville,
            quantite: entry.payload.quantite,
            description: entry.payload.description ?? null,
            race: entry.payload.race ?? null,
            sexe: entry.payload.sexe ?? null,
            age: entry.payload.age ?? null,
            trajet_from: entry.payload.trajetFrom ?? null,
            trajet_to: entry.payload.trajetTo ?? null,
            capacite_tonnes: entry.payload.capaciteTonnes ?? null,
            photos: photoUrls,
            description_vocale_url: audioUrl,
            status: "masque",
          } as never,
          { onConflict: "client_local_id", ignoreDuplicates: true },
        );
      if (error) throw error;


      // 4) Nettoyage IndexedDB
      for (const bid of entry.payload.photoBlobIds ?? []) await deleteBlob(bid).catch(() => {});
      if (entry.payload.audioBlobId) await deleteBlob(entry.payload.audioBlobId).catch(() => {});

      removeFromQueue(entry.localId);
      synced++;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const remaining = read().map((e) =>
        e.localId === entry.localId ? { ...e, attempts: e.attempts + 1, lastError: message } : e,
      );
      write(remaining);
      failed++;
    }
  }

  syncing = false;
  notify();

  if (synced > 0) {
    // Rafraîchir la liste depuis Supabase
    try {
      const { refreshAnnoncesFromSupabase } = await import("@/lib/annonces-sync");
      await refreshAnnoncesFromSupabase();
    } catch { /* noop */ }
  }

  return { synced, failed };
}

bindOnlineSyncOnce();
