// ============================================================================
// Hooks d'administration — Nièta Agro
// Couche de hooks React Query pour le back-office /admin.
// Les types (AdminAnnonceRow, StaffRole, ModerationStatus, …) sont définis
// dans @/lib/admin et ré-exposés ici pour commodité.
// ============================================================================
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  type AdminAnnonceRow,
  type AnnonceRow,
  type AppRole,
  type KycRow,
  type MarketPriceInput,
  type MarketPriceRow,
  type ModerationStatus,
  type StaffRole,
} from "@/lib/admin";

// ---------------------------------------------------------------------------
// Helpers internes
// ---------------------------------------------------------------------------

/** Résout un tableau d'UUID vendeur → Map[id] → { nom, prenom }. */
async function fetchVendeursMap(
  ids: string[],
): Promise<Map<string, { nom: string | null; prenom: string | null }>> {
  const map = new Map<string, { nom: string | null; prenom: string | null }>();
  if (!ids.length) return map;
  const { data } = await supabase
    .from("profiles")
    .select<{ id: string; nom: string | null; prenom: string | null }[]>(
      "id, nom, prenom",
    )
    .in("id", ids);
  if (!data) return map;
  for (const p of data) map.set(p.id, { nom: p.nom, prenom: p.prenom });
  return map;
}

// ---------------------------------------------------------------------------
// File d'attente de modération
// ---------------------------------------------------------------------------

export function useModerationQueue(
  status: ModerationStatus,
  enabled = true,
) {
  return useQuery({
    queryKey: ["admin-moderation", status],
    queryFn: async (): Promise<AdminAnnonceRow[]> => {
      const { data, error } = await supabase
        .from("annonces")
        .select<{
          id: string;
          titre: string;
          prix: string;
          categorie: string;
          vendeur_id: string | null;
          ville: string | null;
          region: string | null;
          created_at: string;
          status: "active" | "masque" | "vendu" | "reserve";
          motif: string | null;
          photos: (string | null)[] | null;
        }[]>(
          "id, titre, prix, categorie, vendeur_id, ville, region, created_at, status, motif, photos",
        )
        .order("created_at", { ascending: false });

      if (error || !data) return [];

      const filtered =
        status === "signalee"
          ? data.filter((a: AnnonceRow) => !!a.motif || a.status === "masque")
          : data.filter(
              (a: AnnonceRow) =>
                a.status ===
                (status === "active" ? "active" : status === "masque" ? "masque" : "vendu"),
            );

      const vendeursMap = await fetchVendeursMap(
        filtered.filter((a: AnnonceRow) => Boolean(a.vendeur_id)).map((a: AnnonceRow) => a.vendeur_id as string),
      );

      return filtered.map((a: AnnonceRow) => ({
        id: a.id,
        titre: a.titre,
        prix: parseFloat(Number(a.prix).toPrecision(12)) || 0,
        categorie: a.categorie,
        vendeur_id: a.vendeur_id,
        vendeurNom: a.vendeur_id ? (vendeursMap.get(a.vendeur_id)?.nom ?? null) : null,
        ville: a.ville ?? null,
        region: a.region ?? null,
        created_at: a.created_at,
        status: a.status,
        motif: a.motif ?? null,
        photos: a.photos ?? null,
      }));
    },
    enabled,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
}


// ---------------------------------------------------------------------------
// File KYC
// ---------------------------------------------------------------------------

export function useKycQueue(enabled = true) {
  return useQuery({
    queryKey: ["admin-kyc"],
    queryFn: async (): Promise<KycRow[]> => {
      const { data, error } = await supabase
        .from("profiles")
        .select<KycRow[]>(
          "id, nom, prenom, region, ville, telephone, whatsapp, verified, is_pro, kyc_doc_path, created_at",
        )
        .eq("verified", false)
        .order("created_at", { ascending: false });
      if (error || !data) return [];
      return data;
    },
    enabled,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
}

// ---------------------------------------------------------------------------
// Baromètre des prix
// ---------------------------------------------------------------------------

export function useMarketPricesAdmin() {
  return useQuery({
    queryKey: ["admin-market-prices"],
    queryFn: async (): Promise<MarketPriceRow[]> => {
      const { data, error } = await supabase
        .from("market_prices")
        .select<MarketPriceRow[]>("id, produit, slug, prix, region, evolution, date")
        .order("date", { ascending: false });
      if (error || !data) return [];
      return data;
    },
    staleTime: 1000 * 60 * 3,
    refetchOnWindowFocus: true,
  });
}

// ---------------------------------------------------------------------------
// Mutation : changer le statut d'une annonce
// ---------------------------------------------------------------------------

export function useSetAnnonceStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "active" | "masque" }) => {
      const { error } = await supabase.from("annonces").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-moderation", "active"] });
      qc.invalidateQueries({ queryKey: ["admin-moderation", "masque"] });
      qc.invalidateQueries({ queryKey: ["admin-moderation", "signalee"] });
      qc.invalidateQueries({ queryKey: ["admin-stats"] });
    },
  });
}

// ---------------------------------------------------------------------------
// Mutation : supprimer une annonce
// ---------------------------------------------------------------------------

export function useDeleteAnnonce() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("annonces").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-moderation", "active"] });
      qc.invalidateQueries({ queryKey: ["admin-moderation", "masque"] });
      qc.invalidateQueries({ queryKey: ["admin-moderation", "signalee"] });
      qc.invalidateQueries({ queryKey: ["admin-stats"] });
    },
  });
}

// ---------------------------------------------------------------------------
// Mutation : vérifier / dé-vérifier un vendeur
// ---------------------------------------------------------------------------

export function useSetVerified() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, verified }: { id: string; verified: boolean }) => {
      const { error } = await supabase
        .from("profiles")
        .update({
          verified,
          verified_at: verified ? new Date().toISOString() : null,
        })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-kyc"] });
    },
  });
}

// ---------------------------------------------------------------------------
// Mutation : prix marché (upsert)
// ---------------------------------------------------------------------------

export function useUpsertMarketPrice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: MarketPriceInput) => {
      const payload = { ...input, date: new Date().toISOString().slice(0, 10) };
      const req =
        input.id
          ? supabase.from("market_prices").update(payload).eq("id", input.id)
          : supabase.from("market_prices").insert(payload);
      const { error } = await req;
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-market-prices"] });
    },
  });
}

// ---------------------------------------------------------------------------
// Mutation : supprimer un cours de marché
// ---------------------------------------------------------------------------

export function useDeleteMarketPrice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("market_prices").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-market-prices"] });
    },
  });
}

// ---------------------------------------------------------------------------
// Rôle admin courant
// ---------------------------------------------------------------------------

export function useAdminRole() {
  return useQuery<StaffRole | null>({
    queryKey: ["admin-role"],
    queryFn: async (): Promise<StaffRole | null> => {
      const { data: me } = await supabase.auth.getUser();
      const uid = me?.user?.id;
      if (!uid) return null;
      const { data: roles } = await supabase
        .from("user_roles")
        .select<{ role: StaffRole }[]>("role")
        .eq("user_id", uid);
      if (!roles || !roles.length) return null;
      const rolesReal = roles.map((r: { role: StaffRole }) => r.role) as StaffRole[];
      if (rolesReal.includes("admin")) return "admin";
      if (rolesReal.includes("moderator")) return "moderator";
      return null;
    },
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: true,
  });
}

// ---------------------------------------------------------------------------
// Liste des membres / utilisateurs avec rôles
// ---------------------------------------------------------------------------

export async function fetchUsersWithRole(
  query: string,
  limit = 0,
): Promise<
  Array<{
    id: string;
    email: string | null;
    nom: string | null;
    prenom: string | null;
    region: string | null;
    telephone: string | null;
    role: AppRole;
  }>
> {
  const { data: users, error } = await supabase
    .from("profiles")
    .select<{
      id: string;
      email: string | null;
      nom: string | null;
      prenom: string | null;
      region: string | null;
      telephone: string | null;
    }[]>("id, email, nom, prenom, region, telephone")
    .ilike("nom", `%${query}%`)
    .or(`or(prenom.ilike.%${query})`)
    .range(0, limit ? limit - 1 : undefined);

  if (error || !users) return [];

  const userIds = users.map(
    (u: { id: string; email: string | null; nom: string | null; prenom: string | null; region: string | null; telephone: string | null }) => u.id,
  );
  const { data: mapping } = await supabase
    .from("user_roles")
    .select<{ user_id: string; role: StaffRole | "user" | "cooperative" }[]>("user_id, role")
    .in("user_id", userIds);

  if (!mapping) return [];

  const map = new Map<string, AppRole>();
  for (const m of mapping) {
    map.set(m.user_id, m.role as AppRole);
  }

  return users.map(
    (u: { id: string; email: string | null; nom: string | null; prenom: string | null; region: string | null; telephone: string | null }) => ({
      ...u,
      role: map.get(u.id) ?? "user",
    }),
  );
}

// ---------------------------------------------------------------------------
// Hook : gestion des membres (recherche + rôle)
// ---------------------------------------------------------------------------

export function useMembers(query = "", limit = 50) {
  return useQuery({
    queryKey: ["admin-members", query, limit],
    queryFn: () => fetchUsersWithRole(query, limit),
    staleTime: 1000 * 60 * 2,
    refetchOnWindowFocus: true,
  });
}

// ---------------------------------------------------------------------------
// Mutation : rôle d'un membre
// ---------------------------------------------------------------------------

export function useSetMemberRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: AppRole }) => {
      const { error } = await supabase.rpc("admin_set_user_role", {
        _user_id: userId,
        _role: role,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-members"] });
      qc.invalidateQueries({ queryKey: ["admin-role"] });
    },
  });
}


