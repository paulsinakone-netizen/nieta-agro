/**
 * Source de données applicative.
 *
 * - `auto` (défaut) : API Supabase, mocks uniquement en fallback (offline / base vide)
 * - `mock` : force les données fictives (simulations / démo locale)
 * - `api`  : API uniquement, jamais de mocks
 *
 * Production : définir `VITE_DATA_SOURCE=api` (ou laisser `auto` si la DB est peuplée).
 * Sans toucher au frontend : changer uniquement cette variable d'environnement.
 */
export type DataSourceMode = "auto" | "mock" | "api";

function readMode(): DataSourceMode {
  const raw = String(import.meta.env.VITE_DATA_SOURCE ?? "auto").toLowerCase();
  if (raw === "mock" || raw === "api" || raw === "auto") return raw;
  return "auto";
}

export const DATA_SOURCE: DataSourceMode = readMode();

export function useMockDataForced(): boolean {
  return DATA_SOURCE === "mock";
}

export function allowMockFallback(): boolean {
  return DATA_SOURCE !== "api";
}
