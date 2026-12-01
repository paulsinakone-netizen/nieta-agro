import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { store, useStore } from "@/lib/store";
import { queryKeys } from "@/lib/query-keys";
import { refreshAnnoncesFromSupabase, startAnnoncesRealtime } from "@/lib/annonces-sync";

async function fetchAnnoncesIntoStore() {
  await refreshAnnoncesFromSupabase();
  return store.getState().annonces;
}

/**
 * SWR annonces : affiche d'abord le cache local / store, revalide en silence.
 * Jamais de loader bloquant si des données sont déjà présentes.
 */
export function useAnnoncesQuery() {
  const annonces = useStore((s) => s.annonces);
  const loaded = useStore((s) => s.annoncesLoaded);
  const seed = store.getState().annonces;

  const query = useQuery({
    queryKey: queryKeys.annonces,
    queryFn: fetchAnnoncesIntoStore,
    staleTime: 60_000,
    gcTime: 1000 * 60 * 60 * 24,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    initialData: seed.length > 0 ? seed : undefined,
    initialDataUpdatedAt: loaded || seed.length > 0 ? Date.now() : undefined,
    placeholderData: (prev) => prev ?? store.getState().annonces,
  });

  useEffect(() => {
    startAnnoncesRealtime();
  }, []);

  const hasData = annonces.length > 0 || loaded;
  /** Skeleton uniquement au tout premier chargement à froid (aucune donnée locale). */
  const showSkeleton = !hasData && query.isPending;

  return {
    annonces,
    loaded: hasData,
    showSkeleton,
    isFetching: query.isFetching,
    isPending: query.isPending,
    refetch: query.refetch,
  };
}

export function useInvalidateAnnonces() {
  const qc = useQueryClient();
  return () => void qc.invalidateQueries({ queryKey: queryKeys.annonces });
}
