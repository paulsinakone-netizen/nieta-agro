import { supabase } from "@/integrations/supabase/client";
import { store, type Profile } from "@/lib/store";
import {
  cacheFavoris,
  loadCachedFavoris,
  cacheProfileDraft,
  loadCachedProfileDraft,
  enqueueSync,
  listSyncQueue,
  removeSyncItem,
} from "@/lib/offline-idb";

/** Charge les favoris (Supabase → IndexedDB cache). */
export async function refreshFavoritesFromSupabase(): Promise<void> {
  try {
    const { data: userRes } = await supabase.auth.getUser();
    const userId = userRes.user?.id;
    if (!userId) {
      const cached = await loadCachedFavoris().catch(() => []);
      store.replaceFavoris(cached);
      return;
    }
    const { data, error } = await supabase
      .from("favorites")
      .select("annonce_id")
      .eq("user_id", userId);
    if (error) {
      if (import.meta.env.DEV) console.warn("[favorites] refresh", error.message);
      const cached = await loadCachedFavoris().catch(() => []);
      store.replaceFavoris(cached);
      return;
    }
    const ids = (data ?? []).map((r) => r.annonce_id);
    store.replaceFavoris(ids);
    await cacheFavoris(ids).catch(() => undefined);
  } catch {
    const cached = await loadCachedFavoris().catch(() => []);
    store.replaceFavoris(cached);
  }
}

/** Ajoute ou retire un favori — file IndexedDB si hors-ligne. */
export async function toggleFavoriPersist(annonceId: string): Promise<void> {
  let userId: string | null = null;
  try {
    const { data: userRes } = await supabase.auth.getUser();
    userId = userRes.user?.id ?? null;
  } catch {
    userId = null;
  }

  if (!userId) {
    // Mode démo / hors session : favoris purement locaux
    const wasFav = store.getState().favoris.has(annonceId);
    store.setFavoriLocal(annonceId, !wasFav);
    const ids = Array.from(store.getState().favoris);
    await cacheFavoris(ids).catch(() => undefined);
    return;
  }

  const wasFav = store.getState().favoris.has(annonceId);
  store.setFavoriLocal(annonceId, !wasFav);
  const ids = Array.from(store.getState().favoris);
  await cacheFavoris(ids).catch(() => undefined);

  if (!navigator.onLine) {
    await enqueueSync({
      kind: wasFav ? "favorite_remove" : "favorite_add",
      payload: { userId, annonceId },
    });
    return;
  }

  try {
    if (wasFav) {
      const { error } = await supabase
        .from("favorites")
        .delete()
        .eq("user_id", userId)
        .eq("annonce_id", annonceId);
      if (error) throw error;
    } else {
      const { error } = await supabase.from("favorites").insert({
        user_id: userId,
        annonce_id: annonceId,
      });
      if (error) throw error;
    }
  } catch (err) {
    await enqueueSync({
      kind: wasFav ? "favorite_remove" : "favorite_add",
      payload: { userId, annonceId },
    });
    if (import.meta.env.DEV) console.warn("[favorites] queued", err);
  }
}

/** Persiste un brouillon de profil local + file de sync. */
export async function saveProfileOffline(patch: Partial<Profile> & { userId?: string }): Promise<void> {
  store.updateProfile(patch);
  const draft = { ...store.getState().profile, ...patch, savedAt: Date.now() };
  await cacheProfileDraft(draft as unknown as Record<string, unknown>).catch(() => undefined);
  if (patch.userId) {
    await enqueueSync({
      kind: "profile_patch",
      payload: {
        userId: patch.userId,
        prenom: patch.prenom ?? null,
        nom: patch.nom,
        age: patch.age ?? null,
        activite: patch.activite ?? null,
        telephone: patch.telephone,
        whatsapp: patch.whatsapp,
        region: patch.region,
        ville_exacte: patch.villeExacte ?? null,
      },
    });
  }
}

export async function hydrateProfileFromCache(): Promise<void> {
  const draft = await loadCachedProfileDraft<Partial<Profile>>().catch(() => null);
  if (draft && (draft.nom || draft.telephone)) {
    store.updateProfile(draft);
  }
}

/** Vide la file favoris / profil vers Supabase. */
export async function syncOfflineProfileAndFavorites(): Promise<void> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return;
  const items = await listSyncQueue().catch(() => []);
  for (const item of items) {
    try {
      if (item.kind === "favorite_add") {
        const { userId, annonceId } = item.payload as { userId: string; annonceId: string };
        const { error } = await supabase.from("favorites").insert({
          user_id: userId,
          annonce_id: annonceId,
        });
        if (error && !/duplicate|unique/i.test(error.message)) throw error;
      } else if (item.kind === "favorite_remove") {
        const { userId, annonceId } = item.payload as { userId: string; annonceId: string };
        const { error } = await supabase
          .from("favorites")
          .delete()
          .eq("user_id", userId)
          .eq("annonce_id", annonceId);
        if (error) throw error;
      } else if (item.kind === "profile_patch") {
        const p = item.payload as Record<string, unknown>;
        const userId = String(p.userId);
        const { error } = await supabase
          .from("profiles")
          .update({
            prenom: (p.prenom as string | null) ?? null,
            nom: p.nom as string,
            age: (p.age as number | null) ?? null,
            activite: (p.activite as string | null) ?? null,
            telephone: p.telephone as string,
            whatsapp: p.whatsapp as string,
            region: p.region as string,
            ville_exacte: (p.ville_exacte as string | null) ?? null,
          })
          .eq("id", userId);
        if (error) throw error;
      }
      await removeSyncItem(item.id);
    } catch (err) {
      if (import.meta.env.DEV) console.warn("[offline-sync] item", item.id, err);
    }
  }
}
