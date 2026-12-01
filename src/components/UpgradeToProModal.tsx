import { useState } from "react";
import { AppModal } from "@/components/AppModal";
import { Shield, Camera, BadgeCheck, TrendingUp, Crown } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatFCFA } from "@/lib/currency";
import {
  PRO_MONTHLY_PRICE,
  PRO_YEARLY_PRICE,
  PRO_YEARLY_DISCOUNT_LABEL,
  MAX_PHOTOS_PRO,
  MAX_PHOTOS_FREEMIUM,
} from "@/lib/pro-pricing";

/** Moyens de paiement Pro — Mobile Money AES + carte bancaire (diaspora / corporate). */
export type PaymentMethod = "orange" | "wave" | "moov" | "card";

/** Bénéfices mis en avant dans le tunnel Nièta Agro PRO. */
const PRO_BENEFITS = [
  {
    icon: Camera,
    title: `Jusqu'à ${MAX_PHOTOS_PRO} photos par annonce`,
    desc: `Au lieu de ${MAX_PHOTOS_FREEMIUM} en Freemium — montrez mieux, vendez plus vite.`,
  },
  {
    icon: BadgeCheck,
    title: "Badge PRO visible",
    desc: "Sur votre profil et vos annonces — inspirez confiance.",
  },
  {
    icon: TrendingUp,
    title: "Priorité d'affichage",
    desc: "Remontez en tête des recherches et touchez plus d'acheteurs.",
  },
] as const;

/** Modal — Tunnel d'abonnement Nièta Agro PRO. */
export function UpgradeToProModal({
  open,
  onClose,
  onSubscribe,
}: {
  /** Contrôle l'affichage de la modal. */
  open: boolean;
  /** Ferme la modal (ex: Escape ou clic fond). */
  onClose: () => void;
  onSubscribe?: (method: PaymentMethod, plan: "monthly" | "yearly") => void;
}) {
  const [selectedPlan, setSelectedPlan] = useState<"monthly" | "yearly">("monthly");
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>("orange");

  const PRICE_MONTH = PRO_MONTHLY_PRICE;
  const PRICE_YEAR = PRO_YEARLY_PRICE;

  return (
    <AppModal
      open={open}
      onClose={onClose}
      title="Nièta Agro PRO"
      panelClassName="max-w-md mx-4"
      footer={
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-input bg-card px-4 py-3 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted"
          >
            Fermer
          </button>
          <button
            type="button"
            onClick={() => onSubscribe?.(selectedMethod, selectedPlan)}
            className="flex-[2] rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white shadow-md transition-colors hover:bg-emerald-800 active:scale-[0.98]"
          >
            Continuer vers le paiement
          </button>
        </div>
      }
    >
      {/* Bandeau PRO */}
      <div className="mb-4 flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-emerald-700 to-emerald-600 px-4 py-3 text-white shadow-md">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/20">
          <Crown className="h-4 w-4" strokeWidth={2.25} />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-extrabold leading-tight">Passez à Nièta Agro PRO</p>
          <p className="text-xs text-white/85 leading-snug">Plus de visibilité, plus de ventes.</p>
        </div>
      </div>

      {/* Bénéfices PRO */}
      <ul className="mb-5 space-y-2.5">
        {PRO_BENEFITS.map((b) => (
          <li
            key={b.title}
            className="flex items-start gap-3 rounded-xl border border-emerald-900/10 bg-gradient-to-b from-[#f0fdf4] to-white px-3 py-2.5"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm">
              <b.icon className="h-4.5 w-4.5" strokeWidth={2.25} />
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-extrabold leading-tight text-slate-900">
                {b.title}
              </span>
              <span className="mt-0.5 block text-xs leading-snug text-slate-600">
                {b.desc}
              </span>
            </span>
          </li>
        ))}
      </ul>

      {/* Sélection du tarif */}
      <div className="grid grid-cols-2 gap-3 mb-5">
        <button
          type="button"
          onClick={() => setSelectedPlan("monthly")}
          className={cn(
            "rounded-xl border text-left transition-all",
            selectedPlan === "monthly"
              ? "border-emerald-600 bg-emerald-50 ring-2 ring-emerald-600/30"
              : "border-border bg-card hover:bg-muted/50"
          )}
        >
          <div className="p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Mensuel
            </p>
            <p className="mt-1 text-2xl font-extrabold text-foreground">
              {formatFCFA(PRICE_MONTH)}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Par mois, sans engagement
            </p>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setSelectedPlan("yearly")}
          className={cn(
            "rounded-xl border text-left transition-all",
            selectedPlan === "yearly"
              ? "border-emerald-600 bg-emerald-50 ring-2 ring-emerald-600/30"
              : "border-border bg-card hover:bg-muted/50"
          )}
        >
          <div className="p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Annuel
            </p>
            <p className="mt-1 text-2xl font-extrabold text-foreground">
              {formatFCFA(PRICE_YEAR)}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Par an ({PRO_YEARLY_DISCOUNT_LABEL})
            </p>
          </div>
        </button>
      </div>

      {/* Prix affiché */}
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 mb-4">
        <p className="text-center text-sm font-bold text-agro-green-dark">
          {selectedPlan === "monthly"
            ? `${formatFCFA(PRICE_MONTH)} / mois`
            : `${formatFCFA(PRICE_YEAR)} / an`}
        </p>
      </div>

      {/* Moyen de paiement */}
      <div className="rounded-xl border border-border bg-muted/30 p-3 mb-4">
        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">
          Moyen de paiement
        </p>
        <div className="grid grid-cols-2 gap-2">
          {[
            { id: "orange" as const, label: "Orange Money" },
            { id: "wave" as const, label: "Wave" },
            { id: "moov" as const, label: "Moov Money" },
            { id: "card" as const, label: "Carte bancaire" },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedMethod(m.id)}
              className={cn(
                "rounded-lg border text-center py-2 text-xs font-bold transition-all",
                selectedMethod === m.id
                  ? "border-emerald-600 bg-emerald-100 text-emerald-800"
                  : "border-border bg-background text-muted-foreground hover:bg-muted"
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sécurité */}
      <div className="flex items-center gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
        <Shield className="shrink-0 h-4 w-4 text-slate-400" />
        <p>
          Paiement sécurisé. Mobile Money : confirmation par code SMS/WhatsApp.
          Carte bancaire : validation sécurisée Visa / Mastercard (diaspora &amp; entreprises).
        </p>
      </div>
    </AppModal>
  );
}