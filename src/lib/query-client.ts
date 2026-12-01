import { QueryClient } from "@tanstack/react-query";

/**
 * QueryClient optimisé pour 3G/4G instable (Mali) :
 * - staleTime long → navigation onglets instantanée depuis le cache
 * - pas de retry agressif → évite de saturer le réseau
 * - refetch discret au focus / reconnect
 */
export function createAppQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        gcTime: 1000 * 60 * 60 * 24,
        refetchOnWindowFocus: true,
        refetchOnReconnect: true,
        refetchOnMount: true,
        retry: 1,
        retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
        networkMode: "offlineFirst",
      },
      mutations: {
        networkMode: "offlineFirst",
        retry: 0,
      },
    },
  });
}
