/** Visuel sorgho naturel — photo locale haute authenticité. */
export const SORGHO_IMG = "/images/sorgho.png";

/** Médaillon circulaire sorgho doré — remplace les pictogrammes génériques. */
export function SorghoMedallion({
  className = "w-11 h-11",
  ringClassName = "ring-2 ring-amber-400/55",
}: {
  className?: string;
  ringClassName?: string;
}) {
  return (
    <span
      className={`relative inline-flex shrink-0 overflow-hidden rounded-full shadow-[0_4px_14px_-6px_rgba(120,70,20,0.45)] ${ringClassName} ${className}`}
      aria-hidden="true"
    >
      <img
        src={SORGHO_IMG}
        alt=""
        className="absolute inset-0 h-full w-full object-cover object-[center_35%]"
        draggable={false}
      />
    </span>
  );
}

/** Icône marque (avatar de marque) — médaillon sorgho. */
export function BrandIcon({
  className = "w-11 h-11",
  iconClassName: _iconClassName,
}: {
  className?: string;
  iconClassName?: string;
}) {
  void _iconClassName;
  return (
    <SorghoMedallion
      className={className}
      ringClassName="ring-2 ring-amber-400/50 ring-offset-2 ring-offset-background"
    />
  );
}

/** Wordmark Nièta — texte + médaillon sorgho. */
export function BrandWordmark({
  className = "",
  variant = "dark",
  size = "md",
  /** Nom court « Nièta Agro » (pages auth / mobile). Sinon : court mobile, long dès sm. */
  short = false,
}: {
  className?: string;
  variant?: "dark" | "light";
  size?: "sm" | "md" | "lg";
  short?: boolean;
}) {
  const text = variant === "light" ? "text-white" : "text-[#166534]";
  const sub = variant === "light" ? "text-white/70" : "text-[#166534]/65";
  const ring =
    variant === "light"
      ? "ring-2 ring-white/50 ring-offset-2 ring-offset-transparent"
      : "ring-2 ring-amber-400/50 ring-offset-2 ring-offset-background";

  const iconSize =
    size === "lg" ? "h-14 w-14" : size === "sm" ? "h-9 w-9" : "h-11 w-11";
  const titleSize =
    size === "lg"
      ? "text-2xl md:text-3xl"
      : size === "sm"
        ? "text-base"
        : "text-xl md:text-2xl";

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <SorghoMedallion className={iconSize} ringClassName={ring} />
      <div className="min-w-0 leading-tight">
        <p className={`${titleSize} font-bold tracking-tight ${text}`}>
          Nièta Agro
        </p>
        <p className={`mt-0.5 text-xs font-medium ${sub}`}>
          Cultiver · Élever · Réussir
        </p>
      </div>
    </div>
  );
}
