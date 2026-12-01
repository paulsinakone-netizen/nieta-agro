// ============================================================================
// Types d'administration — Nièta Agro
// Définis ici et ré-exposés par src/hooks/use-admin-hooks.ts pour commodité.
// ============================================================================

export type StaffRole = "admin" | "moderator";

export type AppRole = "user" | "cooperative" | "admin" | "moderator";

export type ModerationStatus = "active" | "masque" | "vendu" | "reserve" | "signalee";

export type KycRow = {
  id: string;
  nom: string | null;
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
  prix: string;
  region: string;
  evolution: string | null;
  date: string;
};

export type MarketPriceInput = {
  id?: string;
  produit: string;
  slug: string;
  prix: string;
  region: string;
  evolution?: string | null;
  date?: string;
};

export type AnnonceRow = {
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
};

export type AdminAnnonceRow = {
  id: string;
  titre: string;
  prix: number;
  categorie: string;
  vendeur_id: string | null;
  vendeurNom: string | null;
  ville: string | null;
  region: string | null;
  created_at: string;
  status: "active" | "masque" | "vendu" | "reserve";
  motif: string | null;
  photos: (string | null)[] | null;
};
