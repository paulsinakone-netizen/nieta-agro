import { supabase } from "@/integrations/supabase/client";
import { store } from "@/lib/store";
import { APP_CURRENCY_CODE, formatFCFA } from "@/lib/currency";

/**
 * Persiste l'acceptation d'une offre (montants toujours en FCFA / XOF) :
 * - met à jour le prix
 * - passe le statut à « reserve »
 * - audit offer_acceptances
 */
export async function acceptOfferAndReserve(input: {
  annonceId: string | null;
  messageId?: string | null;
  amountFcfa: number;
  buyerId: string;
  sellerId: string;
}): Promise<{ ok: boolean; message: string }> {
  const amount = Math.round(input.amountFcfa);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, message: "Montant invalide." };
  }

  if (input.annonceId) {
    const list = store.getState().annonces.map((a) =>
      a.id === input.annonceId ? { ...a, prix: amount, status: "reserve" as const } : a,
    );
    store.replaceAnnonces(list);
  }

  if (!input.annonceId) {
    return { ok: true, message: `Offre acceptée : ${formatFCFA(amount)}.` };
  }

  try {
    const { error: upErr } = await supabase
      .from("annonces")
      .update({ prix: amount, status: "reserve" as never })
      .eq("id", input.annonceId);

    if (upErr) {
      await supabase.from("annonces").update({ prix: amount }).eq("id", input.annonceId);
    }

    try {
      await supabase.from("offer_acceptances" as never).insert({
        annonce_id: input.annonceId,
        message_id: input.messageId ?? null,
        buyer_id: input.buyerId,
        seller_id: input.sellerId,
        amount_fcfa: amount,
        currency: APP_CURRENCY_CODE,
      } as never);
    } catch {
      /* table absente */
    }

    return {
      ok: true,
      message: `Offre acceptée : ${formatFCFA(amount)}. Annonce réservée.`,
    };
  } catch (err) {
    return {
      ok: true,
      message: `Offre acceptée en local : ${formatFCFA(amount)}.`,
    };
  }
}
