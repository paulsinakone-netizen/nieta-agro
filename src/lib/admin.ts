// ============================================================================
// Couche données du back-office /admin — Nièta Agro
// RBAC : rôle effectif via RPC my_admin_role() (user_roles + staff_emails).
// Toutes les mutations invalident le cache ["admin"] pour une UI synchronisée.
// ============================================================================
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { errorToast, successToast } from "@/lib/feedback";
import { signedUrl } from "@/lib/messaging";

export type AppRole = "admin" | "moderator" | "cooperative" | "user";
export type StaffRole = "admin" | "moderator";
export type ModerationStatus = "masque" | "active" | "signalee";

/** Libellés affichés (DB `moderator` ⇔ "Staff" Niveau 1 dans l'UI). */
export const ROLE_LABELS: Record<AppRole, string> = {
  admin: "Super Admin",
  moderator: "Staff",
  cooperative: "Coopérative",
  user: "Membre",
};

export type AdminAnnonceRow = {
  id: string;
  titre: string;
  prix: number;
  region: string | null;
  ville: string | null;
  status: string;
  created_at: string;
  vendeur_id: string | null;
  vendeurNom: string | null;
  motif?: string | null;
};

export type KycRow = {
  id: string;
  nom: string;
  prenom: string | null;
  region: string | null;
  ville: string | null;
  telephone: string | null;
  whatsapp: string | null;
  verified: boolean;
  is_pro: boolean;
  kyc_doc_path: string | null;
  created_at: string;
};

export type MarketPriceRow = {
  id: string;
  produit: string;
  slug: string;
  prix: number;
  region: string;
  evolution: number;
  date: string;
};

export type AdminMemberRow = {
  id: string;
  nom: string;
  prenom: string | null;
  region: string | null;
  telephone: string | null;
  verified: boolean;
  is_pro: boolean;
  created_at: string;
  role: AppRole;
};

export type AdminStats = {
  annoncesActives: number | null;
  vendeursVerifies: number | null;
  inscrits: number | null;
  alertes: number | null;
};

export const ADMIN_QUERY_KEYS = {
  role: ["admin", "role"] as const,
  annonces: (status: ModerationStatus) => ["admin", "annonces", status] as const,
  kyc: ["admin", "kyc"] as const,
  prices: ["admin", "market_prices"] as const,
  members: (search: string) => ["admin", "members", search] as const,
  stats: ["admin", "stats"] as const,
};

/** Résout un UUID vendeur → nom affichable (staff autorisé par RLS). */
async function vendeurNoms(ids: Array<string | null>): Promise<Record<string, string>> {
  const uniq = [...new Set(ids.filter((x): x is string => !!x))];
  if (!uniq.length) return {};
  const { data, error } = await supabase.from("profiles").select("id,nom,prenom").in("id", uniq);
  if (error) throw error;
  const map: Record<string, string> = {};
  for (const p of data ?? []) {
    map[p.id] = [p.prenom, p.nom].filter(Boolean).join(" ").trim() || p.nom;
  }
  return map;
}

async function fetchModeration(status: ModerationStatus): Promise<AdminAnnonceRow[]> {
  if (status === "signalee") {
    const { data: reps, error: repErr } = await supabase
      .from("listing_reports")
      .select("annonce_id,motif,created_at")
      .eq("status", "open")
      .order("created_at", { ascending: false })
      .limit(100);
    if (repErr) throw repErr;
    const ids = [...new Set((reps ?? []).map((r) => r.annonce_id))];
    if (!ids.length) return [];
    const { data, error } = await supabase
      .from("annonces")
      .select("id,titre,prix,region,ville,status,created_at,vendeur_id")
      .in("id", ids);
    if (error) throw error;
    const motifs = new Map<string, string>();
    for (const r of reps ?? []) if (!motifs.has(r.annonce_id)) motifs.set(r.annonce_id, r.motif);
    const noms = await vendeurNoms((data ?? []).map((a) => a.vendeur_id));
    return (data ?? []).map((a) => ({
      ...a,
      prix: Number(a.prix) || 0,
      vendeurNom: a.vendeur_id ? (noms[a.vendeur_id] ?? null) : null,
      motif: motifs.get(a.id) ?? null,
    }));
  }
  const { data, error } = await supabase
    .from("annonces")
    .select("id,titre,prix,region,ville,status,created_at,vendeur_id")
    .eq("status", status)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  const noms = await vendeurNoms((data ?? []).map((a) => a.vendeur_id));
  return (data ?? []).map((a) => ({
    ...a,
    prix: Number(a.prix) || 0,
    vendeurNom: a.vendeur_id ? (noms[a.vendeur_id] ?? null) : null,
  }));
}

async function fetchKyc(): Promise<Array<KycRow & { docUrl: string | null }>> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id,nom,prenom,region,ville,telephone,whatsapp,verified,is_pro,kyc_doc_path,created_at")
    .not("kyc_doc_path", "is", null)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  return Promise.all(
    (data ?? []).map(async (p) => ({
      ...p,
      docUrl: p.kyc_doc_path ? await signedUrl(p.kyc_doc_path).catch(() => null) : null,
    })),
  );
}
export function slugifyProduit(produit: string): string {
  return produit
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function fetchMarketPrices(): Promise<MarketPriceRow[]> {
  const { data, error } = await supabase
    .from("market_prices")
    .select("id,produit,slug,prix,region,evolution,date")
    .order("produit", { ascending: true })
    .order("date", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((r) => ({ ...r, prix: Number(r.prix), evolution: Number(r.evolution ?? 0) }));
}

async function fetchMembers(search: string): Promise<AdminMemberRow[]> {
  let req = supabase
    .from("profiles")
    .select("id,nom,prenom,region,telephone,verified,is_pro,created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  const term = search.trim();
  if (term) {
    const like = `%${term.replace(/[%_,()]/g, "")}%`;
    req = req.or(`nom.ilike.${like},prenom.ilike.${like},telephone.ilike.${like}`);
  }
  const { data, error } = await req;
  if (error) throw error;
  const ids = (data ?? []).map((p) => p.id);
  const roles = new Map<string, AppRole>();
  if (ids.length) {
    const { data: rls, error: rlsErr } = await supabase
      .from("user_roles")
      .select("user_id,role")
      .in("user_id", ids);
    if (rlsErr) throw rlsErr;
    const rank: Record<string, number> = { admin: 3, moderator: 2, user: 1, cooperative: 1 };
    for (const r of rls ?? []) {
      const cur = roles.get(r.user_id);
      if (!cur || (rank[r.role] ?? 0) > (rank[cur] ?? 0)) roles.set(r.user_id, r.role as AppRole);
    }
  }
  return (data ?? []).map((p) => ({ ...p, role: roles.get(p.id) ?? "user" }));
}

async function fetchStats(): Promise<AdminStats> {
  const [act, ver, ins, ale] = await Promise.all([
    supabase.from("annonces").select("id", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("verified", true),
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("listing_reports").select("id", { count: "exact", head: true }).eq("status", "open"),
  ]);
  return {
    annoncesActives: act.count ?? null,
    vendeursVerifies: ver.count ?? null,
    inscrits: ins.count ?? null,
    alertes: ale.count ?? null,
  };
}

/** Rôle effectif de l'utilisateur connecté — null si non authentifié. */
export async function fetchMyRole(): Promise<AppRole | null> {
  const { data } = await supabase.auth.getUser();
  if (!data.user?.id) return null;
  const { data: role, error } = await supabase.rpc("my_admin_role");
  if (error) {
    // Migrations admin non appliquées côté projet : accès refusé par défaut.
    if (String(error.message).includes("not exist") || String(error.code) === "42883") return "user";
    throw error;
  }
  return role ?? "user";
}

export function useAdminRole() {
  return useQuery<AppRole | null>({
    queryKey: ADMIN_QUERY_KEYS.role,
    queryFn: fetchMyRole,
    staleTime: 60_000,
    retry: false,
  });
}

export function useModerationQueue(status: ModerationStatus, enabled: boolean) {
  return useQuery<AdminAnnonceRow[]>({
    queryKey: ADMIN_QUERY_KEYS.annonces(status),
    queryFn: () => fetchModeration(status),
    enabled,
    staleTime: 15_000,
  });
}

export function useKycQueue(enabled: boolean) {
  return useQuery<Array<KycRow & { docUrl: string | null }>>({
    queryKey: ADMIN_QUERY_KEYS.kyc,
    queryFn: fetchKyc,
    enabled,
    staleTime: 30_000,
  });
}

export function useMarketPricesAdmin(enabled: boolean) {
  return useQuery<MarketPriceRow[]>({
    queryKey: ADMIN_QUERY_KEYS.prices,
    queryFn: fetchMarketPrices,
    enabled,
    staleTime: 15_000,
  });
}

export function useMembers(search: string, enabled: boolean) {
  return useQuery<AdminMemberRow[]>({
    queryKey: ADMIN_QUERY_KEYS.members(search),
    queryFn: () => fetchMembers(search),
    enabled,
    staleTime: 15_000,
    placeholderData: (prev) => prev,
  });
}

export function useAdminStats(enabled: boolean) {
  return useQuery<AdminStats>({
    queryKey: ADMIN_QUERY_KEYS.stats,
    queryFn: fetchStats,
    enabled,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}
// ---------------------------------------------------------------------------
// Mutations — feedback toast + invalidation du cache back-office
// ---------------------------------------------------------------------------
function useInvalidateAdmin() {
  const qc = useQueryClient();
  return () => void qc.invalidateQueries({ queryKey: ["admin"] });
}

function onMutationError(scope: string, e: Error) {
  errorToast(scope, e.message || "Opération refusée par la base (RLS).");
}

export function useSetAnnonceStatus() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "active" | "masque" }) => {
      const { error } = await supabase.from("annonces").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      successToast("Modération", v.status === "active" ? "Annonce approuvée et publiée." : "Annonce masquée.");
      invalidate();
    },
    onError: (e) => onMutationError("Modération", e),
    retry: 2,
    retryDelay: 1000,
  });
}

export function useDeleteAnnonce() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("annonces").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      successToast("Modération", "Annonce supprimée définitivement.");
      invalidate();
    },
    onError: (e) => onMutationError("Modération", e),
    retry: 2,
    retryDelay: 1000,
  });
}

export function useSetVerified() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async ({ id, verified }: { id: string; verified: boolean }) => {
      const { error } = await supabase.from("profiles").update({ verified }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      successToast(
        "Certification",
        v.verified ? "Badge « Vendeur vérifié » activé." : "Badge « Vendeur vérifié » désactivé.",
      );
      invalidate();
    },
    onError: (e) => onMutationError("Certification", e),
    retry: 2,
    retryDelay: 1000,
  });
}

export type MarketPriceInput = {
  id?: string;
  produit: string;
  slug: string;
  prix: number;
  region: string;
  evolution: number;
};

export function useUpsertMarketPrice() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async (input: MarketPriceInput) => {
      const payload = { ...input, date: new Date().toISOString().slice(0, 10) };
      const req = input.id
        ? supabase.from("market_prices").update(payload).eq("id", input.id)
        : supabase.from("market_prices").insert(payload);
      const { error } = await req;
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      successToast("Baromètre", v.id ? "Cours mis à jour." : "Cours ajouté au baromètre.");
      invalidate();
    },
    onError: (e) => onMutationError("Baromètre", e),
    retry: 2,
    retryDelay: 1000,
  });
}

export function useDeleteMarketPrice() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("market_prices").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      successToast("Baromètre", "Cours supprimé.");
      invalidate();
    },
    onError: (e) => onMutationError("Baromètre", e),
    retry: 2,
    retryDelay: 1000,
  });
}

export function useSetMemberRole() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: AppRole }) => {
      const { error } = await supabase.rpc("admin_set_user_role", { _user_id: userId, _role: role });
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      successToast("Membres", `Rôle mis à jour : ${ROLE_LABELS[v.role]}.`);
      invalidate();
    },
    onError: (e) => onMutationError("Membres", e),
    retry: 2,
    retryDelay: 1000,
  });
}
