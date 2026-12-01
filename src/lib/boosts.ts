import { supabase } from "@/integrations/supabase/client";
import { store } from "@/lib/store";
import { refreshAnnoncesFromSupabase } from "@/lib/annonces-sync";

/** Active le boost TOP via RPC sécurisée (garde DB). */
export async function applyBoostTop(annonceId: string, days = 7): Promise<void> {
  const { error } = await supabase.rpc("apply_boost_top", {
    p_annonce_id: annonceId,
    p_days: days,
  });
  if (error) throw error;
  store.boostTopLocal(annonceId, days);
  await refreshAnnoncesFromSupabase().catch(() => undefined);
}

/** Active le badge Urgent via RPC sécurisée. */
export async function applyBoostUrgent(annonceId: string): Promise<void> {
  const { error } = await supabase.rpc("apply_boost_urgent", {
    p_annonce_id: annonceId,
  });
  if (error) throw error;
  store.boostUrgentLocal(annonceId);
  await refreshAnnoncesFromSupabase().catch(() => undefined);
}

/** Sécurité Sprint 4: le statut Pro est exclusivement piloté côté webhook serveur. */
export async function setMyPro(): Promise<never> {
  throw new Error("Interdit côté client : is_pro est activé uniquement via webhook paiement signé.");
}

/** Charge is_pro du profil courant dans le store. */
export async function refreshProFromSupabase(): Promise<void> {
  const { data: userRes } = await supabase.auth.getUser();
  const userId = userRes.user?.id;
  if (!userId) {
    store.setProLocal(false);
    return;
  }
  const { data, error } = await supabase
    .from("profiles")
    .select("is_pro")
    .eq("id", userId)
    .maybeSingle();
  if (error) {
    if (import.meta.env.DEV) console.warn("[pro] refresh", error.message);
    store.setProLocal(false);
    return;
  }
  store.setProLocal(!!data?.is_pro);
}

/** Expire les TOP dépassés côté DB (best-effort). */
export async function expireTopAnnonces(): Promise<void> {
  const { error } = await supabase.rpc("expire_top_annonces");
  void error;
}
