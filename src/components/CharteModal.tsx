import { X, ShieldAlert } from "lucide-react";

export function CharteModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm md:items-center md:p-4">
      <div className="flex max-h-[min(85dvh,100%)] w-full flex-col overflow-hidden rounded-t-3xl border border-border bg-card shadow-2xl md:max-w-lg md:rounded-3xl">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-5 py-4">
          <div className="flex min-w-0 items-center gap-2">
            <ShieldAlert className="h-5 w-5 shrink-0 text-emerald-700" />
            <h2 className="truncate text-sm font-extrabold text-foreground">
              Charte d&apos;utilisation &amp; sécurité
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-muted active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 text-[13px] leading-relaxed text-foreground/85">
          <p className="text-[12px] font-bold uppercase tracking-wider text-emerald-800">
            Nièta Agro
          </p>

          <section className="space-y-1.5">
            <h3 className="font-extrabold text-foreground">1. Dégagement de responsabilité</h3>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                Nièta Agro est une plateforme de mise en relation directe entre acheteurs,
                producteurs, éleveurs, fournisseurs d&apos;intrants et transporteurs.
              </li>
              <li>
                La plateforme n&apos;intervient dans aucune transaction, négociation ou contrat
                entre utilisateurs. Elle n&apos;est ni venderesse, ni acheteuse, ni partie aux
                échanges.
              </li>
            </ul>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-extrabold text-foreground">2. Règles de sécurité (anti-arnaque)</h3>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                Aucun acompte à distance (Orange Money, Moov Money, Wave) avant vérification
                physique du bien ou du bétail.
              </li>
              <li>
                Ne jamais partager de code secret ou code OTP par message ou téléphone.
              </li>
              <li>
                Effectuer les remises en main propre dans des lieux publics et sécurisés, de
                préférence en journée.
              </li>
            </ul>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-extrabold text-foreground">3. Engagements par rôle d&apos;acteur</h3>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong>Transport &amp; logistique :</strong> les conditions d&apos;acheminement et
                les risques de transport restent sous la responsabilité du transporteur et de son
                client.
              </li>
              <li>
                <strong>Intrants &amp; matériels :</strong> garantie obligatoire sur l&apos;origine
                et la conformité des semences, engrais et outillages mis en ligne.
              </li>
              <li>
                <strong>Courtiers :</strong> accord obligatoire du propriétaire réel des biens
                proposés avant toute publication.
              </li>
            </ul>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-extrabold text-foreground">
              4. Propriété des contenus (photos, vidéos &amp; Réels)
            </h3>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                Obligation de publier uniquement ses propres visuels (photos, vidéos et Réels).
              </li>
              <li>
                Le vol ou l&apos;utilisation de visuels d&apos;autres comptes entraîne la
                suppression immédiate du compte.
              </li>
            </ul>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-extrabold text-foreground">5. Santé animale &amp; sanctions</h3>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                La vérification des certificats sanitaires du bétail incombe aux parties
                contractantes.
              </li>
              <li>
                Tout comportement frauduleux entraîne un bannissement définitif de la plateforme.
              </li>
            </ul>
          </section>
        </div>

        <div
          className="shrink-0 border-t border-border bg-card px-5 pt-3"
          style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))" }}
        >
          <button
            type="button"
            onClick={onClose}
            className="flex h-12 w-full items-center justify-center rounded-full bg-emerald-800 text-sm font-bold text-white transition-transform active:scale-[0.98]"
          >
            J&apos;ai compris
          </button>
        </div>
      </div>
    </div>
  );
}
