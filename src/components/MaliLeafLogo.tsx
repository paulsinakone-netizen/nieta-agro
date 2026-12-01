export function MaliLeafLogo({ className = "w-9 h-9" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="maliGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="oklch(0.62 0.16 145)" />
          <stop offset="100%" stopColor="oklch(0.42 0.14 145)" />
        </linearGradient>
      </defs>
      {/* Rough Mali map silhouette */}
      <path
        d="M14 44 L10 34 L14 22 L22 14 L34 12 L44 16 L52 22 L54 30 L48 34 L46 42 L50 50 L44 54 L36 52 L28 54 L20 52 Z"
        fill="url(#maliGrad)"
        stroke="oklch(0.32 0.10 145)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Leaf overlay */}
      <path
        d="M38 22 C 30 24 26 30 26 38 C 32 38 38 34 42 28 C 41 26 40 24 38 22 Z"
        fill="oklch(0.85 0.15 130)"
        stroke="oklch(0.35 0.12 140)"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M26 38 C 30 34 34 30 40 26"
        stroke="oklch(0.35 0.12 140)"
        strokeWidth="1.2"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}
