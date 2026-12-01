// ============================================================================
// Hook — État plan abonnement (Freemium / Pro)
// RPC Supabase : my_plan_status()
// Fallback gracieux : { isPro: false, plan: "freemium" } si la RPC échoue.
// ============================================================================

import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";
import { supabase } from "@/integrations/supabase/client";

export type PlanStatus = {
  isPro: boolean;
  plan: "freemium" | "pro";
  /** Libellé lisible du plan (ex: "Freemium", "Pro"). */
  label?: string;
};

const FALLBACK_STATUS: PlanStatus = {
  isPro: false,
  plan: "freemium",
  label: "Freemium",
};

async function fetchPlanStatus(): Promise<PlanStatus> {
  try {
    const { data, error } = await supabase.rpc("my_plan_status");
    if (error) throw error;
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return FALLBACK_STATUS;
    }
    const d = data as Record<string, unknown>;
    const isPro =
      d.isPro === true ||
      d.is_pro === true ||
      d.pro === true ||
      d.tier === "pro" ||
      d.plan === "pro";
    return {
      isPro,
      plan: isPro ? "pro" : "freemium",
      label: isPro ? "Pro" : "Freemium",
    };
  } catch (error) {
    console.warn("my_plan_status RPC failed, using fallback:", error);
    return FALLBACK_STATUS;
  }
}

/**
 * Retourne l'état du plan abonnement de l'utilisateur connecté.
 *
 * - `isPro` : vrai si l'utilisateur est Pro (compte payant).
 * - `plan` : "freemium" ou "pro".
 * - `label` : libellé affichable.
 *
 * Le fallback est { isPro: false, plan: "freemium" } si la RPC
 * `my_plan_status` n'est pas disponible (ex: migrations non appliquées).
 */
export function usePlanStatus() {
  return useQuery<PlanStatus>({
    queryKey: queryKeys.planStatus,
    queryFn: fetchPlanStatus,
    staleTime: 60_000,
    retry: false,
  });
}
