import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Variant = "market" | "favoris" | "messages" | "annonces";

/** Illustrations vectorielles sobres — traits fins, palette stricte. */
function Illustration({ variant, compact }: { variant: Variant; compact?: boolean }) {
  const stroke = "var(--agro-forest)";
  const soft = "var(--agro-leaf)";
  const ochre = "var(--agro-ochre)";

  return (
    <svg
      viewBox="0 0 160 120"
      className={cn("mx-auto", compact ? "h-16 w-24" : "h-[7.5rem] w-40")}
      fill="none"
      aria-hidden="true"
    >
      <ellipse cx="80" cy="104" rx="46" ry="6" fill={soft} opacity="0.18" />
      {variant === "market" && (
        <>
          <rect x="44" y="52" width="72" height="46" rx="10" stroke={stroke} strokeWidth="2" opacity="0.85" />
          <path d="M44 66h72" stroke={stroke} strokeWidth="1.5" opacity="0.35" />
          <path d="M62 52v-6a18 18 0 0 1 36 0v6" stroke={ochre} strokeWidth="2" strokeLinecap="round" />
          <circle cx="80" cy="82" r="7" stroke={soft} strokeWidth="2" />
        </>
      )}
      {variant === "favoris" && (
        <path
          d="M80 96s-30-18-30-38a16 16 0 0 1 30-8 16 16 0 0 1 30 8c0 20-30 38-30 38Z"
          stroke={ochre}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}
      {variant === "messages" && (
        <>
          <rect x="34" y="40" width="72" height="46" rx="14" stroke={stroke} strokeWidth="2" />
          <path d="M56 86l-6 14 20-14" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <path d="M52 58h36M52 70h22" stroke={soft} strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {variant === "annonces" && (
        <>
          <rect x="40" y="34" width="80" height="60" rx="12" stroke={stroke} strokeWidth="2" />
          <path d="M40 76l20-18 16 14 12-10 32 24" stroke={soft} strokeWidth="2" strokeLinejoin="round" />
          <circle cx="98" cy="54" r="6" stroke={ochre} strokeWidth="2" />
        </>
      )}
    </svg>
  );
}

export function EmptyState({
  variant = "market",
  title,
  description,
  action,
  compact,
  icon,
}: {
  variant?: Variant;
  title: string;
  description?: string;
  action?: ReactNode;
  /** Hauteur réduite (ex. Explorer dans carte bornée). */
  compact?: boolean;
  /** Icône Lucide personnalisée affichée à la place de l'illustration SVG. */
  icon?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center page-transition",
        compact ? "justify-start py-3" : "justify-center py-10",
      )}
    >
      <div
        className={cn(
          "w-full max-w-sm text-center agro-card",
          compact ? "px-4 py-4" : "agro-card-pad",
        )}
      >
        {icon ? (
          <div className="mx-auto mb-4 text-emerald-700 bg-emerald-50 p-4 rounded-full">
            {icon}
          </div>
        ) : (
          <Illustration variant={variant} compact={compact} />
        )}
        <h3 className={cn("agro-h3", compact ? "mt-2 text-base" : "mt-4")}>{title}</h3>
        {description && (
          <p className={cn("agro-body", compact ? "mt-1 text-sm" : "mt-1.5")}>{description}</p>
        )}
        {action && <div className={compact ? "mt-4" : "mt-6"}>{action}</div>}
      </div>
    </div>
  );
}
