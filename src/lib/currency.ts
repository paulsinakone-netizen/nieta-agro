/** Devise unique de la plateforme : FCFA (code ISO XOF). Aucun EUR / USD. */
export const APP_CURRENCY_CODE = "XOF" as const;
export const APP_CURRENCY_LABEL = "FCFA" as const;

/** Affiche un montant en FCFA (XOF). */
export function formatFCFA(n: number | null | undefined): string {
  const value = typeof n === "number" && Number.isFinite(n) ? Math.round(n) : 0;
  return `${value.toLocaleString("fr-FR").replace(/,/g, " ")} ${APP_CURRENCY_LABEL}`;
}

/** Alias explicite XOF — même rendu que formatFCFA. */
export function formatXOF(n: number | null | undefined): string {
  return formatFCFA(n);
}

export function assertFcfaOnly(code?: string | null): asserts code is typeof APP_CURRENCY_CODE | null | undefined {
  if (code && code !== "XOF" && code.toUpperCase() !== "FCFA") {
    throw new Error("Nièta Agro n'accepte que le FCFA (XOF).");
  }
}
