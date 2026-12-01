import type { Annonce } from "@/lib/store";

export type VendeurBadge = {
  label: "Producteur" | "Coopérative" | "Transformateur" | "Fournisseur PRO" | "Acheteur";
  className: string;
};

/**
 * Résout le badge vendeur affiché sur les cartes Explorer.
 * Priorité : activite profil → compte Pro → heuristiques nom.
 */
export function resolveVendeurBadge(
  a: Pick<Annonce, "pro" | "vendeur" | "vendeurActivite" | "categorie">,
): VendeurBadge {
  const act = (a.vendeurActivite ?? "").toLowerCase();
  const name = (a.vendeur ?? "").toLowerCase();

  if (/coop/.test(act) || /coop/.test(name)) {
    return { label: "Coopérative", className: "bg-amber-500 text-white" };
  }
  if (/transform/.test(act) || /transform/.test(name)) {
    return { label: "Transformateur", className: "bg-blue-600 text-white" };
  }
  if (/acheteur|commer[cç]ant/.test(act) || /acheteur/.test(name)) {
    return { label: "Acheteur", className: "bg-violet-600 text-white" };
  }
  if (a.pro || /fournisseur|agrisupply|institut semences/.test(name) || /fournisseur/.test(act)) {
    return { label: "Fournisseur PRO", className: "bg-orange-500 text-white" };
  }
  return { label: "Producteur", className: "bg-emerald-600 text-white" };
}
