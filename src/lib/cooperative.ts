import { supabase } from "@/integrations/supabase/client";
import { successToast, errorToast } from "@/lib/feedback";

// ============================================================================
// Types métier Coopérative / GIE
// ============================================================================

export type Cooperative = {
  id: string;
  nom: string;
  responsable_id: string;
  region: string | null;
  ville: string | null;
  zone_geographique: string | null;
  statut_verification: "pending" | "verified" | "rejected";
  created_at: string;
  updated_at: string;
};

export type CooperativeMember = {
  id: string;
  cooperative_id: string;
  member_id: string;
  date_adhesion: string;
  statut: "actif" | "inactif";
};

export type Lot = {
  id: string;
  cooperative_id: string;
  nom: string;
  produit: string;
  quantite_totale_tonnes: number;
  statut: "disponible" | "reserve" | "vendu";
  created_at: string;
  updated_at: string;
};

export type LotContribution = {
  id: string;
  lot_id: string;
  producteur_id: string;
  volume_tonnes: number;
  created_at: string;
};

export type Stock = {
  id: string;
  cooperative_id: string;
  lot_id: string | null;
  produit: string;
  quantite: number;
  unite: string;
  point_collecte: string | null;
  created_at: string;
  updated_at: string;
};

export type Commande = {
  id: string;
  cooperative_id: string | null;
  buyer_id: string;
  annonce_id: string | null;
  statut: "en_attente" | "confirmee" | "payee" | "expediee" | "livree" | "annulee";
  montant_total_fcfa: number;
  platform_commission_fcfa: number;
  created_at: string;
  updated_at: string;
};

// ============================================================================
// Création de coopérative
// ============================================================================

export async function createCooperative(input: {
  nom: string;
  region?: string;
  ville?: string;
  zone_geographique?: string;
}): Promise<Cooperative | null> {
  try {
    const { data, error } = await supabase.rpc("create_cooperative", {
      p_nom: input.nom,
      p_region: input.region ?? undefined,
      p_ville: input.ville ?? undefined,
      p_zone_geographique: input.zone_geographique ?? undefined,
    });

    if (error) {
      errorToast("Création impossible", error.message);
      return null;
    }
    successToast("Coopérative créée !", "Votre organisation est en attente de vérification.");
    return (data as unknown as Cooperative) ?? null;
  } catch (err) {
    errorToast("Erreur", err instanceof Error ? err.message : "Impossible de créer la coopérative");
    return null;
  }
}

// ============================================================================
// Lecture de la coopérative de l'utilisateur courant
// ============================================================================

export async function getMyCooperative(): Promise<Cooperative | null> {
  try {
    const { data, error } = await supabase.rpc("my_cooperative");
    if (error || !data || (data as unknown[]).length === 0) return null;
    return (data as unknown as Cooperative[])[0] ?? null;
  } catch {
    return null;
  }
}

// ============================================================================
// Gestion des membres
// ============================================================================

export async function fetchMembers(cooperativeId: string): Promise<CooperativeMember[]> {
  try {
    const { data, error } = await supabase
      .from("cooperative_members")
      .select("*")
      .eq("cooperative_id", cooperativeId)
      .eq("statut", "actif");
    if (error) return [];
    return data as CooperativeMember[];
  } catch {
    return [];
  }
}

export async function addMember(cooperativeId: string, memberId: string): Promise<boolean> {
  try {
    const { error } = await supabase.rpc("add_cooperative_member", {
      p_cooperative_id: cooperativeId,
      p_member_id: memberId,
    });
    if (error) {
      errorToast("Ajout impossible", error.message);
      return false;
    }
    successToast("Membre ajouté", "Le producteur fait désormais partie de la coopérative.");
    return true;
  } catch (err) {
    errorToast("Erreur", err instanceof Error ? err.message : "Impossible d'ajouter le membre");
    return false;
  }
}

export async function removeMember(cooperativeId: string, memberId: string): Promise<boolean> {
  try {
    const { error } = await supabase.rpc("remove_cooperative_member", {
      p_cooperative_id: cooperativeId,
      p_member_id: memberId,
    });
    if (error) {
      errorToast("Retrait impossible", error.message);
      return false;
    }
    successToast("Membre retiré", "Le producteur a été désactivé de la coopérative.");
    return true;
  } catch (err) {
    errorToast("Erreur", err instanceof Error ? err.message : "Impossible de retirer le membre");
    return false;
  }
}

// ============================================================================
// Lots et traçabilité
// ============================================================================

export async function fetchLots(cooperativeId: string): Promise<Lot[]> {
  try {
    const { data, error } = await supabase
      .from("lots")
      .select("*")
      .eq("cooperative_id", cooperativeId)
      .order("created_at", { ascending: false });
    if (error) return [];
    return data as Lot[];
  } catch {
    return [];
  }
}

export async function fetchLotContributors(lotId: string): Promise<LotContribution[]> {
  try {
    const { data, error } = await supabase
      .from("lot_contributors")
      .select("*")
      .eq("lot_id", lotId);
    if (error) return [];
    return data as LotContribution[];
  } catch {
    return [];
  }
}

export async function createLot(
  cooperativeId: string,
  nom: string,
  produit: string,
  contributions: Array<{ producteur_id: string; volume_tonnes: number }>,
): Promise<Lot | null> {
  try {
    const { data, error } = await supabase.rpc("create_lot", {
      p_cooperative_id: cooperativeId,
      p_nom: nom,
      p_produit: produit,
      p_contributions: contributions.map((c) => ({
        producteur_id: c.producteur_id,
        volume_tonnes: c.volume_tonnes,
      })),
    });

    if (error) {
      errorToast("Création impossible", error.message);
      return null;
    }
    successToast("Lot créé !", "La traçabilité des producteurs a été enregistrée.");
    return (data as unknown as Lot) ?? null;
  } catch (err) {
    errorToast("Erreur", err instanceof Error ? err.message : "Impossible de créer le lot");
    return null;
  }
}

// ============================================================================
// Stocks
// ============================================================================

export async function fetchStocks(cooperativeId: string): Promise<Stock[]> {
  try {
    const { data, error } = await supabase
      .from("stocks")
      .select("*")
      .eq("cooperative_id", cooperativeId)
      .order("created_at", { ascending: false });
    if (error) return [];
    return data as Stock[];
  } catch {
    return [];
  }
}

// ============================================================================
// Commandes
// ============================================================================

export async function fetchCommandes(cooperativeId: string): Promise<Commande[]> {
  try {
    const { data, error } = await supabase
      .from("commandes")
      .select("*")
      .eq("cooperative_id", cooperativeId)
      .order("created_at", { ascending: false });
    if (error) return [];
    return data as Commande[];
  } catch {
    return [];
  }
}

export async function createCommande(
  cooperativeId: string,
  annonceId: string,
  montantTotalFcfa: number,
  items: Array<{ lot_id?: string; quantite: number; prix_unitaire_fcfa: number }>,
): Promise<Commande | null> {
  try {
    const { data, error } = await supabase.rpc("create_commande", {
      p_cooperative_id: cooperativeId,
      p_annonce_id: annonceId,
      p_montant_total_fcfa: montantTotalFcfa,
      p_items: items.map((i) => ({
        lot_id: i.lot_id ?? null,
        quantite: i.quantite,
        prix_unitaire_fcfa: i.prix_unitaire_fcfa,
      })),
    });

    if (error) {
      errorToast("Commande impossible", error.message);
      return null;
    }
    successToast("Commande créée !", "Le paiement Mobile Money peut maintenant être initié.");
    return (data as unknown as Commande) ?? null;
  } catch (err) {
    errorToast("Erreur", err instanceof Error ? err.message : "Impossible de créer la commande");
    return null;
  }
}