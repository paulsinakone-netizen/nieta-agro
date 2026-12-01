import { cn } from "@/lib/utils";

/**
 * Visuels terroir Mali — champs / troupeau sahélien.
 * (Remplace l'ancienne image type véhicule safari.)
 */
export const PEUL_HERDER_IMG =
  "https://images.unsplash.com/photo-1500595046743-cd271d694d30?w=1400&q=80&auto=format&fit=crop";

export const MALI_FIELD_IMG =
  "https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=1400&q=80&auto=format&fit=crop";

export const PEUL_HERDER_ALT =
  "Troupeau de bovins en pâturage sahélien — élevage traditionnel au Mali";

export function PeulHerderVisual({
  className = "",
  overlay = true,
  caption = true,
  variant = "herd",
}: {
  className?: string;
  overlay?: boolean;
  caption?: boolean;
  variant?: "herd" | "field";
}) {
  const src = variant === "field" ? MALI_FIELD_IMG : PEUL_HERDER_IMG;
  const title = variant === "field" ? "Champs & Cultures" : "Élevage & Bétail";
  const subtitle =
    variant === "field"
      ? "Terroirs maliens · Récoltes · Marché vivant"
      : "Tradition peulh · Troupeaux · Sahel";

  return (
    <div className={cn("relative overflow-hidden rounded-2xl", className)}>
      <img
        src={src}
        alt={variant === "field" ? "Champ agricole au Mali" : PEUL_HERDER_ALT}
        className="absolute inset-0 h-full w-full object-cover"
        loading="lazy"
      />
      {overlay && (
        <div className="absolute inset-0 bg-gradient-to-t from-[#3D2E1E]/88 via-[#5C4A32]/35 to-transparent" />
      )}
      {caption && (
        <div className="absolute bottom-0 left-0 right-0 p-4 z-10">
          <p className="text-white text-sm font-bold tracking-tight">{title}</p>
          <p className="text-white/80 text-[11px] mt-0.5">{subtitle}</p>
        </div>
      )}
    </div>
  );
}
