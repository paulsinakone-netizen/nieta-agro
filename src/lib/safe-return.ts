/**
 * Chemins internes sûrs pour un bouton « Retour » contextuel (anti open-redirect).
 */
const ALLOWED_EXACT = new Set([
  "/accueil",
  "/explorer",
  "/panier",
  "/favoris",
  "/mes-annonces",
  "/reels",
  "/profil",
  "/notifications",
  "/paiement",
]);

export function isSafeAppReturnPath(from?: string | null): from is string {
  if (!from || typeof from !== "string") return false;
  const path = from.trim().split("?")[0]?.split("#")[0] ?? "";
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("://")) return false;
  if (/^\/annonce\/[^/]+$/.test(path)) return true;
  return ALLOWED_EXACT.has(path);
}

export function parseReturnTarget(from: string): {
  to: string;
  params?: Record<string, string>;
} {
  const path = from.trim().split("?")[0]?.split("#")[0] ?? "";
  const m = path.match(/^\/annonce\/([^/]+)$/);
  if (m) {
    return { to: "/annonce/$id", params: { id: decodeURIComponent(m[1]) } };
  }
  return { to: path };
}
