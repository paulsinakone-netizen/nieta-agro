"use client";

import { Link, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Home, Compass, Plus, MessageSquare, User } from "lucide-react";
import { useEffect, useMemo, useState, type ComponentType } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { countUnread } from "@/lib/messaging";
import { haptic } from "@/lib/haptics";
import { prefetchConversations } from "@/hooks/use-conversations-query";
import { cn } from "@/lib/utils";

type Item = {
  to: string;
  label: string;
  icon: ComponentType<{
    className?: string;
    strokeWidth?: number;
    fill?: string;
  }>;
  primary?: boolean;
};

const items: Item[] = [
  { to: "/accueil", label: "Accueil", icon: Home },
  { to: "/explorer", label: "Explorer", icon: Compass },
  { to: "/publier", label: "Publier", icon: Plus, primary: true },
  { to: "/messages", label: "Messagerie", icon: MessageSquare },
  { to: "/profil", label: "Profil", icon: User },
];

const MAIN_TAB_PATHS = new Set(["/", "/accueil", "/explorer", "/messages", "/profil", "/panier", "/cooperative"]);

/** Ressort premium — interdit les transitions linéaires basiques. */
const tabSpring = { type: "spring" as const, stiffness: 300, damping: 25 };

function useUnreadCount() {
  const [n, setN] = useState(0);
  useEffect(() => {
    let userId: string | null = null;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    const refresh = async () => {
      if (!userId) return;
      try {
        setN(await countUnread(userId));
      } catch {
        /* ignore */
      }
    };
    let cancelled = false;
    supabase.auth.getUser().then(({ data }) => {
      userId = data.user?.id ?? null;
      if (!userId || cancelled) return;
      refresh();
      channel = supabase
        .channel(`unread-${userId}-${Math.random().toString(36).slice(2)}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "messages" },
          () => refresh(),
        )
        .subscribe();
    });
    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, []);
  return n;
}

function lightHaptic() {
  haptic(10);
}

/**
 * Masque la Floating Pill au scroll vers le bas, la ramène au scroll vers le haut
 * (pattern natif : Chrome / X). Cible le conteneur de scroll [data-app-scroll]
 * (le <main> du shell — le document ne scrolle jamais) avec fallback window.
 * Surgical : aucun impact desktop (pill md:hidden), aucune page modifiée.
 */
function useHideOnScroll(pathname: string): boolean {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    setHidden(false); // réapparaît à chaque navigation
    const scroller = document.querySelector<HTMLElement>("[data-app-scroll]");
    const getY = () => (scroller ? scroller.scrollTop : window.scrollY);
    let lastY = getY();
    let raf = 0;

    const onScroll = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        const y = getY();
        const delta = y - lastY;
        lastY = y;
        if (y < 120) {
          // haut de page : toujours visible
          setHidden(false);
        } else if (delta > 6) {
          setHidden(true); // lecture → on s'efface
        } else if (delta < -6) {
          setHidden(false); // intention de naviguer → on revient
        }
      });
    };

    const target: HTMLElement | Window = scroller ?? window;
    target.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      target.removeEventListener("scroll", onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [pathname]);

  return hidden;
}

/**
 * BottomNav — Floating Pill mobile uniquement (`md:hidden`).
 * Desktop : masquée (nav header validée inchangée).
 */
export function BottomNav({ className }: { className?: string }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const unread = useUnreadCount();
  const reduce = useReducedMotion();
  const queryClient = useQueryClient();
  const navHidden = useHideOnScroll(pathname);

  const warmupMessages = () => {
    void prefetchConversations(queryClient);
  };

  /** Sous-écran : fiche détail, hub secondaire… → nav atténuée. */
  const isSubScreen = useMemo(() => {
    if (!MAIN_TAB_PATHS.has(pathname)) return true;
    return false;
  }, [pathname]);

  /* Sous-écrans sans pill : publication, explorer (barre de filtres), back-office admin,
     page météo (tableau 7 jours en bas + bouton retour intégré). */
  const HIDDEN_PATHS = new Set(["/publier", "/explorer", "/admin", "/meteo"]);
  if (HIDDEN_PATHS.has(pathname)) {
    return null;
  }

  return (
    <motion.nav
      aria-label="Navigation principale"
      aria-hidden={isSubScreen || navHidden || undefined}
      initial={false}
      animate={{
        y: navHidden ? 140 : 0, // pill (≤56px) + offset bas (24px + safe-area) → sort de l'écran
        opacity: navHidden ? 0 : isSubScreen ? 0.4 : 1,
      }}
      transition={reduce ? { duration: 0 } : tabSpring}
      className={cn(
        "pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4 md:hidden",
        "bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))]",
        className,
      )}
    >
      <div className="pointer-events-none mx-auto w-full max-w-[380px]">
        <div
          data-agro-nav-pill=""
          className={cn(
            "flex max-h-14 w-full items-center justify-around overflow-visible rounded-full px-1.5 py-1.5",
            "border border-white/60 bg-white/80 shadow-lg backdrop-blur-md",
            "dark:border-white/10 dark:bg-black/85",
          )}
          style={{ pointerEvents: isSubScreen ? "none" : "auto" }}
        >
          {items.map((it) => {
            const Icon = it.icon;
            const isPublish = Boolean(it.primary);
            const active =
              !isSubScreen &&
              (pathname === it.to || (it.to === "/accueil" && pathname === "/"));
            const showDot = it.to === "/messages" && unread > 0;

            const tabClass = cn(
              "relative flex flex-1 flex-col items-center justify-center gap-0.5 font-sans",
              "cursor-pointer text-[10px] tracking-tight",
              isPublish && "transition-all duration-300 hover:scale-105 active:scale-95",
              !isPublish && "mx-0.5 rounded-xl px-3 py-1.5 font-semibold",
              !isPublish &&
                (active
                  ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
                  : "bg-transparent text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200"),
            );

            const iconBlock = (
              <motion.div
                className="relative flex flex-col items-center gap-0.5"
                animate={reduce ? undefined : { scale: active && !isPublish ? 1.06 : 1 }}
                transition={tabSpring}
              >
                <div
                  className={cn(
                    "relative flex items-center justify-center",
                    isPublish
                      ? "rounded-xl bg-[#A93B2B] p-2.5 text-white shadow-md shadow-red-900/25 transition-all duration-200 hover:bg-[#8B1E17]"
                      : "h-5 w-5",
                  )}
                >
                  <Icon
                    className={cn("h-5 w-5", isPublish && "h-5 w-5 text-white")}
                    strokeWidth={active || isPublish ? 2.25 : 1.75}
                    fill={active && !isPublish ? "currentColor" : "none"}
                  />
                  {showDot && (
                    <motion.span
                      className="absolute -right-0.5 -top-0.5 block rounded-full"
                      style={{
                        width: 6,
                        height: 6,
                        backgroundColor: "#10b981",
                        boxShadow: "0 0 0 2px rgba(255,255,255,0.95)",
                      }}
                      aria-label={`${unread} message${unread > 1 ? "s" : ""} non lu${unread > 1 ? "s" : ""}`}
                      initial={reduce ? false : { scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={tabSpring}
                    />
                  )}
                </div>
                {!isPublish && <span>{it.label}</span>}
              </motion.div>
            );

            return (
              <Link
                key={it.to}
                to={it.to}
                aria-label={isPublish ? "Publier une annonce" : undefined}
                aria-current={active ? "page" : undefined}
                onClick={() => lightHaptic()}
                onMouseEnter={it.to === "/messages" ? warmupMessages : undefined}
                onFocus={it.to === "/messages" ? warmupMessages : undefined}
                onTouchStart={it.to === "/messages" ? warmupMessages : undefined}
                className={cn(tabClass, "cursor-pointer")}
              >
                {iconBlock}
              </Link>
            );
          })}
        </div>
      </div>
    </motion.nav>
  );
}
