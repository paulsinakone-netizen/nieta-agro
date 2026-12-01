import { supabase } from "@/integrations/supabase/client";

/** Signale une annonce (persisté en listing_reports). */
export async function reportListing(annonceId: string, motif: string): Promise<void> {
  const { data: userRes } = await supabase.auth.getUser();
  const userId = userRes.user?.id;
  if (!userId) {
    throw new Error("Connectez-vous pour signaler une annonce.");
  }
  const clean = motif.trim() || "Non précisé";
  const { error } = await supabase.from("listing_reports").insert({
    reporter_id: userId,
    annonce_id: annonceId,
    motif: clean,
  });
  if (error) throw error;
}
