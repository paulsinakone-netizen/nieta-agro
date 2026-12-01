/** Session locale de démonstration (quand Supabase est indisponible). */
const DEMO_KEY = "agroconnect.demo_session";

/** Mode démo uniquement en `vite dev` — jamais en build production. */
export function isDemoAuthAllowed(): boolean {
  return import.meta.env.DEV === true;
}

/** UUID stable — compatible messagerie / requêtes typées uuid. */
export const DEMO_USER_ID = "d0000000-0000-4000-a000-000000000001";

export type DemoSession = {
  id: string;
  nom: string;
  email: string;
  role: string;
  createdAt: number;
};

export function setDemoSession(session: Omit<DemoSession, "id" | "createdAt"> & { id?: string }) {
  if (!isDemoAuthAllowed()) return;
  if (typeof window === "undefined") return;
  const payload: DemoSession = {
    id: session.id ?? DEMO_USER_ID,
    nom: session.nom,
    email: session.email,
    role: session.role,
    createdAt: Date.now(),
  };
  try {
    window.localStorage.setItem(DEMO_KEY, JSON.stringify(payload));
  } catch {
    /* ignore */
  }
}

export function getDemoSession(): DemoSession | null {
  if (!isDemoAuthAllowed()) return null;
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DEMO_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as DemoSession;
    if (!session?.id) return null;
    // Anciennes sessions `demo_…` → UUID stable pour la messagerie
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(session.id)) {
      session.id = DEMO_USER_ID;
      window.localStorage.setItem(DEMO_KEY, JSON.stringify(session));
    }
    return session;
  } catch {
    return null;
  }
}

export function clearDemoSession() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DEMO_KEY);
  } catch {
    /* ignore */
  }
}

export function isDemoAuthenticated(): boolean {
  return !!getDemoSession();
}

/** Routes réservées à une session Supabase réelle (pas le mode démo). */
export const REAL_AUTH_PATHS = ["/profil", "/publier", "/paiement", "/mes-annonces", "/admin"] as const;

export function requiresRealSupabaseAuth(pathname: string): boolean {
  return REAL_AUTH_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
