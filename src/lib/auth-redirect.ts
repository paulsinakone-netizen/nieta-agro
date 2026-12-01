/**
 * Parse le paramètre `redirect` post-auth (pathname + query)
 * en cible TanStack Router typée — évite `navigate({ to: "/messages?thread=…" })`.
 */
export type PostAuthTarget = {
  to: string;
  params?: Record<string, string>;
  search?: Record<string, string>;
};

const KNOWN_PATHS = new Set([
  "/",
  "/accueil",
  "/explorer",
  "/messages",
  "/profil",
  "/panier",
  "/publier",
  "/mes-annonces",
  "/paiement",
  "/notifications",
  "/favoris",
  "/reels",
  "/admin",
  "/cooperative",
]);

function parseSearch(query: string): Record<string, string> | undefined {
  if (!query) return undefined;
  const out: Record<string, string> = {};
  new URLSearchParams(query.startsWith("?") ? query.slice(1) : query).forEach((v, k) => {
    out[k] = v;
  });
  return Object.keys(out).length ? out : undefined;
}

export function resolvePostAuthTarget(redirectRaw?: string | null): PostAuthTarget {
  const fallback: PostAuthTarget = { to: "/accueil" };
  if (!redirectRaw || typeof redirectRaw !== "string") return fallback;

  const trimmed = redirectRaw.trim();
  if (!trimmed.startsWith("/")) return fallback;

  let path = trimmed;
  let query = "";
  const q = trimmed.indexOf("?");
  if (q >= 0) {
    path = trimmed.slice(0, q) || "/";
    query = trimmed.slice(q + 1);
  }
  // Strip hash if present
  const hash = path.indexOf("#");
  if (hash >= 0) path = path.slice(0, hash) || "/";

  const search = parseSearch(query);

  const annonceMatch = path.match(/^\/annonce\/([^/]+)\/?$/);
  if (annonceMatch) {
    return {
      to: "/annonce/$id",
      params: { id: decodeURIComponent(annonceMatch[1]) },
      search,
    };
  }

  if (path === "/") {
    return { to: "/accueil", search };
  }

  if (KNOWN_PATHS.has(path)) {
    return { to: path, search };
  }

  return fallback;
}
