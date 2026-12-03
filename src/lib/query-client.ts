import { QueryClient } from "@tanstack/react-query";

let queryClientInstance: QueryClient | undefined;

/** QueryClient unique partagé — créé au premier appel, réutilisé partout */
export function getAppQueryClient(): QueryClient {
  if (!queryClientInstance) {
    queryClientInstance = new QueryClient({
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
  return queryClientInstance;
}

/** Accès direct (pour compatibilité avec les imports existants) */
export const appQueryClient = getAppQueryClient();

/** Alias rétrocompatible pour les fichiers qui importent createAppQueryClient */
export function createAppQueryClient(): QueryClient {
  return getAppQueryClient();
}