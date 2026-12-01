import { BadgeCheck, Crown, ShieldCheck } from "lucide-react";

type BadgeSize = "xs" | "sm";

const sizeCls: Record<BadgeSize, string> = {
  xs: "text-[9px] px-2 py-0.5 gap-0.5",
  sm: "text-[10px] px-2.5 py-1 gap-1",
};

const iconCls: Record<BadgeSize, string> = {
  xs: "w-2.5 h-2.5",
  sm: "w-3 h-3",
};

/** Badge Pro (compte payant) — confiance commerciale. */
export function ProBadge({
  size = "xs",
  className = "",
}: {
  size?: BadgeSize;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center font-bold uppercase tracking-wider rounded-full bg-white/90 text-agro-green-dark border border-agro-green/20 shadow-sm backdrop-blur-sm ${sizeCls[size]} ${className}`}
    >
      <Crown className={`${iconCls[size]} fill-agro-green text-agro-green`} />
      Pro
    </span>
  );
}

/**
 * Badge de vérification identité / téléphone.
 * `verified` = futur KYC ; pour l'instant on peut l'activer via props.
 */
export function VerifiedBadge({
  size = "xs",
  className = "",
  label = "Vérifié",
}: {
  size?: BadgeSize;
  className?: string;
  label?: string;
}) {
  return (
    <span
      className={`inline-flex items-center font-bold uppercase tracking-wider rounded-full bg-sky-500/95 text-white shadow-sm backdrop-blur-sm ${sizeCls[size]} ${className}`}
    >
      <BadgeCheck className={iconCls[size]} />
      {label}
    </span>
  );
}

/** Rangée compacte de badges confiance (Pro + Vérifié). */
export function TrustBadges({
  pro,
  verified,
  size = "xs",
}: {
  pro?: boolean;
  verified?: boolean;
  size?: BadgeSize;
}) {
  if (!pro && !verified) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {pro && <ProBadge size={size} />}
      {verified && <VerifiedBadge size={size} />}
    </span>
  );
}

/** Pastille vendeur certifié (profil / détail). */
export function SellerTrustChip({
  pro,
  verified,
}: {
  pro?: boolean;
  verified?: boolean;
}) {
  if (!pro && !verified) return null;
  return (
    <span className="inline-flex items-center gap-2 text-[11px] font-semibold text-agro-green-dark">
      <ShieldCheck className="w-3.5 h-3.5" />
      {pro && verified
        ? "Vendeur Pro vérifié"
        : verified
          ? "Identité vérifiée"
          : "Compte Pro"}
    </span>
  );
}
