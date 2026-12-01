import { useNavigate } from "@tanstack/react-router";
import { useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const SWIPE_TABS = ["/accueil", "/explorer", "/messages", "/profil"] as const;
type SwipeTab = (typeof SWIPE_TABS)[number];

export function SwipeTabs({ pathname, children }: { pathname: string; children: ReactNode }) {
  const navigate = useNavigate();
  const startX = useRef<number | null>(null);
  const startY = useRef<number | null>(null);
  const normalizedPath = pathname === "/" ? "/accueil" : pathname;
  const idx = SWIPE_TABS.indexOf(normalizedPath as SwipeTab);

  const onTouchStart = (e: React.TouchEvent) => {
    if (idx === -1) return;
    const t = e.touches[0];
    startX.current = t.clientX;
    startY.current = t.clientY;
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (idx === -1 || startX.current === null || startY.current === null) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - startX.current;
    const dy = t.clientY - startY.current;
    startX.current = null;
    startY.current = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    if (dx < 0 && idx < SWIPE_TABS.length - 1) {
      navigate({ to: SWIPE_TABS[idx + 1] });
    } else if (dx > 0 && idx > 0) {
      navigate({ to: SWIPE_TABS[idx - 1] });
    }
  };

  const fillHeight =
    normalizedPath === "/accueil" ||
    normalizedPath === "/explorer" ||
    normalizedPath === "/messages";
  /** Accueil / Messagerie : viewport verrouillé · Explorer desktop : hauteur naturelle (scroll page) */
  const lockViewportHeight =
    normalizedPath === "/accueil" || normalizedPath === "/messages";
  /** Accueil seul : hauteur libérée en mobile pour un scroll complet (météo/baromètre dépliés). */
  const unlockMobileHeight = normalizedPath === "/accueil";

  return (
    <div
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      style={{ touchAction: "pan-y" }}
      className={
        fillHeight
          ? lockViewportHeight
            ? cn("flex h-full min-h-0 w-full flex-col", unlockMobileHeight && "max-md:h-auto")
            : "flex min-h-0 w-full flex-col max-md:h-full md:h-auto md:min-h-screen md:overflow-y-auto"
          : "w-full"
      }
    >
      {children}
    </div>
  );
}
