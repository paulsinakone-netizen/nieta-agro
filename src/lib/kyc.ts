import { supabase } from "@/integrations/supabase/client";
import { store } from "@/lib/store";
import { successToast, errorToast } from "@/lib/feedback";

/**
 * KYC léger : vérification téléphone + dépôt d'une pièce (image).
 * Active profiles.verified si la colonne existe.
 */
export async function submitKycVerification(input: {
  userId: string;
  phone: string;
  file?: File | null;
}): Promise<boolean> {
  const phone = input.phone.replace(/\s/g, "").trim();
  if (phone.length < 8) {
    errorToast("Téléphone invalide", "Indiquez un numéro valide (ex : +223…, +226…, +227…).");
    return false;
  }

  let kycPath: string | null = null;
  if (input.file) {
    try {
      const path = `${input.userId}/kyc/${Date.now()}-${input.file.name.replace(/[^\w.-]+/g, "_")}`;
      const { error: upErr } = await supabase.storage.from("kyc-documents").upload(path, input.file, {
        upsert: true,
        contentType: input.file.type || "image/jpeg",
      });
      if (!upErr) kycPath = path;
    } catch {
      /* upload optionnel */
    }
  }

  try {
    const patch: Record<string, unknown> = {
      telephone: phone,
      verified: true,
      verified_at: new Date().toISOString(),
      verified_phone: phone,
    };
    if (kycPath) patch.kyc_doc_path = kycPath;

    const { error } = await supabase.from("profiles").update(patch as never).eq("id", input.userId);

    if (error) {
      // Colonnes absentes ou erreur DB : on ne force PAS le badge vérifié localement.
      store.updateProfile({ telephone: phone });
      errorToast(
        "Vérification en attente",
        "Votre saisie a été enregistrée localement. Le badge sera activé dès que la base sera accessible.",
      );
      return false;
    }

    // Supabase a confirmé la mise à jour → on active le badge vérifié dans le store.
    store.updateProfile({ verified: true, telephone: phone });
    successToast("Compte vérifié", "Votre badge « Vérifié » est actif.");
    return true;
  } catch {
    // Indisponibilité réseau/DB : on ne force PAS le badge vérifié localement.
    store.updateProfile({ telephone: phone });
    errorToast(
      "Vérification en attente",
      "Impossible de contacter le serveur. Votre badge sera activé dès la prochaine synchronisation.",
    );
    return false;
  }
}
