/** Tarification Nièta Agro PRO — source unique (FCFA / XOF uniquement).
 * Référence : `paiement.tsx` (OFFERS.pro = 5 000) + carte Profil (5 000 FCFA/mois).
 * Toute évolution tarifaire se fait ici — jamais en dur dans les composants.
 */
export const PRO_MONTHLY_PRICE = 5000 as const;

/** Annuel = 12 mois −20 % → 5 000 × 12 × 0,8 = 48 000 FCFA. */
export const PRO_YEARLY_PRICE = 48000 as const;

export const PRO_YEARLY_DISCOUNT_LABEL = "-20 %" as const;

/** Limites photos — rappel : source de vérité runtime = `usePlanStatus().isPro`. */
export const MAX_PHOTOS_PRO = 5 as const;
export const MAX_PHOTOS_FREEMIUM = 3 as const;

/** Plafond Freemium : annonces comptabilisées (toutes sauf « vendu »).
 * Garde d'expérience côté client — la coupure serveur (RLS/RPC) reste la source de vérité.
 */
export const MAX_ANNONCES_FREEMIUM = 3 as const;
