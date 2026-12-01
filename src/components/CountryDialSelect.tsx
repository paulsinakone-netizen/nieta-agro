/**
 * Sélecteur de pays / indicatif international unifié.
 *
 * Utilisé partout où un numéro de téléphone est saisi (paiement, dépôt
 * d'annonce, édition de profil) pour garantir un seul référentiel d'indicatifs
 * et une présentation cohérente (drapeau + indicatif).
 *
 * Deux variantes :
 * - « select » (défaut) : <select> natif, compact, adapté aux formulaires denses.
 * - « pills » : boutons toggle en ligne, sélection visuelle (fiche profil).
 */
import { useCallback } from "react";
import { COUNTRIES, type CountryIso } from "@/lib/countries";
import { cn } from "@/lib/utils";

export type CountryDialSelectVariant = "select" | "pills";

export interface CountryDialSelectProps {
  /** ISO du pays actuellement sélectionné. */
  value: CountryIso;
  /** Appelé quand l'utilisateur change de pays. */
  onChange: (iso: CountryIso) => void;
  /** Variante d'affichage. */
  variant?: CountryDialSelectVariant;
  disabled?: boolean;
  className?: string;
  label?: string;
}

export function CountryDialSelect({
  value,
  onChange,
  variant = "select",
  disabled,
  className,
  label = "Indicatif pays",
}: CountryDialSelectProps) {
  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      onChange(e.target.value as CountryIso);
    },
    [onChange],
  );

  const baseButton =
    "shrink-0 rounded-lg border-2 px-2 py-1 text-[10px] font-bold transition-all aria-pressed-[true]:border-emerald-600 aria-pressed-[true]:bg-emerald-50 aria-pressed-[true]:text-emerald-800";

  if (variant === "pills") {
    return (
      <div
        role="radiogroup"
        aria-label={label}
        className={cn("flex flex-wrap gap-1.5 overflow-x-auto", className)}
      >
        {COUNTRIES.map((ct) => (
          <button
            key={ct.iso}
            type="button"
            role="radio"
            aria-checked={value === ct.iso}
            disabled={disabled}
            onClick={() => onChange(ct.iso)}
            className={cn(
              baseButton,
              value === ct.iso
                ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
            )}
          >
            <span className="mr-0.5">{ct.flag}</span>
            {ct.dial}
          </button>
        ))}
      </div>
    );
  }

  return (
    <select
      aria-label={label}
      value={value}
      onChange={handleChange}
      disabled={disabled}
      className={cn(
        "shrink-0 cursor-pointer rounded-lg border border-input bg-muted px-2 py-1 text-xs font-semibold text-muted-foreground outline-none",
        className,
      )}
    >
      {COUNTRIES.map((ct) => (
        <option key={ct.iso} value={ct.iso}>
          {ct.flag} {ct.dial}
        </option>
      ))}
    </select>
  );
}
