"use client";

import type { ReactNode } from "react";
import { useRouter, useNavigate } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

const BACK_BTN =
  "inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-white px-0 py-1 text-sm font-semibold text-emerald-800 transition-colors hover:text-emerald-950 md:border md:border-slate-200/80 md:px-3 md:py-2 md:shadow-sm";

type PageBackButtonProps = {
  /** Libellé affiché (ex. « ← Retour »). Ignoré si `children` est fourni. */
  label?: string;
  /** Contenu libre (ex. libellés responsive mobile/desktop). */
  children?: ReactNode;
  /** Route de repli si l’historique est vide. */
  fallbackTo?: string;
  className?: string;
};

/**
 * Bouton retour harmonisé (Annonce / Messagerie) :
 * historique navigateur, sinon fallback.
 */
export function PageBackButton({
  label = "← Retour",
  children,
  fallbackTo = "/accueil",
  className,
}: PageBackButtonProps) {
  const router = useRouter();
  const navigate = useNavigate();

  return (
    <button
      type="button"
      onClick={() => {
        if (typeof window !== "undefined" && window.history.length > 1) {
          router.history.back();
          return;
        }
        if (fallbackTo === "/explorer") {
          void navigate({ to: "/explorer", search: {} });
          return;
        }
        void navigate({ to: fallbackTo as "/accueil" | "/profil" });
      }}
      className={cn(BACK_BTN, className)}
    >
      {children ?? label}
    </button>
  );
}
