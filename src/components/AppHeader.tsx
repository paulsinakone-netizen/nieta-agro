import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Bell, Home, Compass, MessageSquare, User, CloudSun, Moon, Sun, ShoppingCart } from "lucide-react";
import { SorghoMedallion } from "@/components/BrandMark";
import { AmbientSoundToggle } from "@/components/AmbientSoundToggle";
import { HeaderCartButton } from "@/components/HeaderCartButton";
import { ProfileAccountDrawer } from "@/components/ProfileAccountDrawer";
import { useUnreadNotifications } from "@/lib/notifications";
import { usePanierCount } from "@/lib/panier";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/lang";
import { resolveTheme, toggleTheme, type ThemeMode } from "@/lib/theme";
import { cn } from "@/lib/utils";

const toolBtn =
  "inline-flex items-center justify-center w-9 h-9 shrink-0 rounded-full p-2 text-slate-700 dark:text-foreground/90 transition-colors hover:bg-slate-100 dark:hover:bg-white/10";

/**
 * Header mobile : opaque + blur dès que la page est scrollée (> seuil).
 * En haut de page → transparent (design immersif conservé).
 * Écoute le scroller du shell [data-app-scroll] (le document ne scrolle jamais).
 */
function useHeaderScrolled(pathname: string, threshold = 24): boolean {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    setScrolled(false); // nouvelle page → retour au look immersif
    const scroller = document.querySelector<HTMLElement>("[data-app-scroll]");
    const getY = () => (scroller ? scroller.scrollTop : window.scrollY);
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        setScrolled(getY() > threshold);
      });
    };
    onScroll();
    const target: HTMLElement | Window = scroller ?? window;
    target.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      target.removeEventListener("scroll", onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [pathname, threshold]);

  return scrolled;
}

export function AppHeader({ subtitle }: { subtitle?: string }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isAccueil = pathname === "/accueil" || pathname === "/";
  const isExplorer = pathname === "/explorer";
  const isMessages = pathname === "/messages";
  const isProfil = pathname === "/profil";
  const isPanier = pathname === "/panier";
  const isAnnonce = pathname.startsWith("/annonce/");
  const isPublier = pathname === "/publier";
  const isPaiement = pathname === "/paiement";
  const isMesAnnonces = pathname === "/mes-annonces";
  const isFavoris = pathname === "/favoris";
  const isNotifications = pathname === "/notifications";
  const isMeteo = pathname === "/meteo";
  const unreadNotifs = useUnreadNotifications();
  const panierCount = usePanierCount();
  const profile = useStore((s) => s.profile);
  const tr = useT();
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [accountOpen, setAccountOpen] = useState(false);

  useEffect(() => {
    setTheme(resolveTheme());
  }, []);

  const isSecondaryShell =
    isProfil || isPaiement || isMesAnnonces || isFavoris || isNotifications || isMeteo || isPublier;

  /* Accueil + Explorer + Messages + secondaries Nièta (+ Publier desktop) */
  if (
    isAccueil ||
    isExplorer ||
    isMessages ||
    isSecondaryShell ||
    isPanier ||
    isAnnonce
  ) {
    const alignPremium =
      isAccueil || isExplorer || isMessages || isSecondaryShell;
    const shellMaxW = alignPremium ? "w-full max-w-[1700px]" : "md:max-w-[1400px]";
    const headerScrolled = useHeaderScrolled(pathname);
    return (
      <header
        className={cn(
          "pointer-events-none fixed inset-x-0 top-0 z-30 w-full max-md:pt-[env(safe-area-inset-top)]",
          "max-md:backdrop-blur-md transition-[background-color,border-color,box-shadow] duration-300",
          "md:border-b md:border-gray-100 md:bg-white md:shadow-sm dark:md:border-white/10 dark:md:bg-black",
          /* Mobile : opaque dès le scroll → le logo ne se superpose plus aux cartes ;
             transparent en haut de page (look immersif conservé). */
          headerScrolled
            ? "max-md:border-b max-md:border-slate-200/80 max-md:bg-white/90 max-md:shadow-sm dark:max-md:border-white/10 dark:max-md:bg-black/90"
            : "max-md:border-none max-md:bg-transparent",
          /* Publier : navbar standard desktop uniquement — mobile garde le mini-header page */
          isPublier && "max-md:hidden",
        )}
      >
        <div
          className={cn(
            "w-full px-4",
            alignPremium ? "md:px-8 lg:px-12" : "md:px-6 lg:px-12",
          )}
        >
          <div
            className={`mx-auto flex w-full ${shellMaxW} items-center justify-between gap-3 pt-3 pb-1 sm:gap-4`}
          >
            <Link
              to="/accueil"
              className="pointer-events-auto flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3 md:max-w-[220px] md:flex-none lg:max-w-[260px]"
            >
              <SorghoMedallion
                className="h-10 w-10 shrink-0 lg:h-11 lg:w-11"
                ringClassName="ring-2 ring-emerald-700/20 ring-offset-1 ring-offset-slate-100 dark:ring-offset-black md:ring-offset-white dark:md:ring-offset-black"
              />
              <div className="min-w-0 flex-1 leading-snug">
                <div className="truncate font-sans text-[15px] font-extrabold tracking-tight text-slate-900 dark:text-white md:text-lg lg:text-xl">
                  Nièta Agro
                </div>
                <div className="mt-1 truncate font-sans text-xs font-medium tracking-wide text-slate-600 dark:text-slate-300">
                  {subtitle ?? "Cultiver, Élever, Réussir"}
                </div>
              </div>
            </Link>

            {/* Nav desktop uniquement — mobile inchangé */}
            <nav className="pointer-events-auto hidden min-w-0 flex-1 items-center justify-center md:flex">
              <div className="flex items-center gap-0.5 rounded-full border border-slate-200/60 bg-white/80 p-1 shadow-sm backdrop-blur-sm dark:border-white/10 dark:bg-black/70">
                {[
                  { to: "/accueil", label: tr("nav_accueil") },
                  { to: "/explorer", label: tr("nav_explorer") },
                  { to: "/messages", label: tr("nav_messagerie") },
                  { to: "/profil", label: tr("nav_profil") },
                ].map((l) => {
                  const active =
                    pathname === l.to || (l.to === "/accueil" && pathname === "/");
                  return (
                    <Link
                      key={l.to}
                      to={l.to}
                      className={cn(
                        "inline-flex h-9 cursor-pointer items-center rounded-full px-3 text-sm font-semibold tracking-tight transition-all duration-300 lg:h-10 lg:px-4",
                        active
                          ? "bg-emerald-700 text-white shadow-sm"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-foreground/75 dark:hover:bg-white/10 dark:hover:text-foreground",
                      )}
                    >
                      {l.label}
                    </Link>
                  );
                })}
              </div>
            </nav>

            <div className="pointer-events-auto flex shrink-0 items-center gap-2">
              <Link
                to="/publier"
                className="hidden h-10 cursor-pointer items-center justify-center rounded-full bg-orange-600 px-4 text-sm font-bold text-white shadow-sm shadow-orange-900/20 transition hover:bg-orange-700 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:ring-offset-2 md:inline-flex lg:px-5"
              >
                + {tr("btn_publier")}
              </Link>
              <div className="flex shrink-0 items-center gap-0.5 rounded-full border border-slate-200/60 bg-white/80 p-1 shadow-sm backdrop-blur-sm dark:border-white/10 dark:bg-black/70">
                {!isMessages ? (
                  <HeaderCartButton className="!bg-transparent !shadow-none !ring-0 hover:!bg-slate-100 dark:hover:!bg-white/10" />
                ) : null}
                <button
                  type="button"
                  aria-label={theme === "dark" ? "Passer en mode clair" : "Passer en mode sombre"}
                  onClick={() => setTheme(toggleTheme())}
                  className={toolBtn}
                >
                  {theme === "dark" ? (
                    <Sun className="h-4 w-4 text-amber-500" />
                  ) : (
                    <Moon className="h-4 w-4" />
                  )}
                </button>
                <Link
                  to="/notifications"
                  aria-label={
                    unreadNotifs > 0
                      ? `Notifications (${unreadNotifs} non lues)`
                      : "Notifications"
                  }
                  className={`${toolBtn} relative`}
                >
                  <Bell className="h-4 w-4" />
                  {unreadNotifs > 0 ? (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 text-[9px] font-bold text-white ring-2 ring-white dark:ring-black">
                      {unreadNotifs > 9 ? "9+" : unreadNotifs}
                    </span>
                  ) : null}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </header>
    );
  }
const desktopLinks = [
    { to: "/accueil", label: tr("nav_accueil"), icon: Home },
    { to: "/explorer", label: tr("nav_explorer"), icon: Compass },
    { to: "/messages", label: tr("nav_messagerie"), icon: MessageSquare },
    { to: "/profil", label: tr("nav_profil"), icon: User },
  ];
  return (
    <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/95 shadow-sm backdrop-blur-md max-md:pt-[env(safe-area-inset-top)]">
      <ProfileAccountDrawer open={accountOpen} onOpenChange={setAccountOpen} />
      <div className="mx-auto flex w-full items-center justify-between gap-4 px-4 pt-3.5 pb-1 md:max-w-[1400px] md:px-6 lg:px-12">
        <Link to="/accueil" className="flex min-w-0 shrink-0 cursor-pointer items-center gap-3">
          <SorghoMedallion
            className="h-10 w-10 lg:h-11 lg:w-11"
            ringClassName="ring-2 ring-amber-400/50 ring-offset-1 ring-offset-white/80 dark:ring-offset-background"
          />
          <div className="min-w-0 leading-tight">
            <div className="truncate font-sans text-[15px] font-extrabold tracking-tight text-emerald-800 dark:text-emerald-400 md:text-lg lg:text-xl">
              Nièta Agro
            </div>
            <div className="mt-0.5 truncate font-sans text-xs font-medium tracking-wide text-slate-500">
              {subtitle ?? "Cultiver, Élever, Réussir"}
            </div>
          </div>
        </Link>

        <nav className="hidden min-w-0 flex-1 items-center justify-center font-sans md:flex">
          <div className="flex items-center gap-0.5 rounded-full bg-slate-100/80 p-1 dark:bg-white/10">
            {desktopLinks.map((l) => {
              const active = pathname === l.to;
              const Icon = l.icon;
              return (
                <Link
                  key={l.to}
                  to={l.to}
                  className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-full px-3 text-sm font-medium tracking-tight transition-all duration-300 lg:h-10 lg:gap-2 lg:px-4 ${
                    active
                      ? "bg-emerald-700 text-white shadow-sm"
                      : "text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-foreground/75 dark:hover:bg-white/10 dark:hover:text-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4 opacity-90" strokeWidth={2} />
                  <span>{l.label}</span>
                </Link>
              );
            })}
            <Link
              to="/panier"
              aria-label={panierCount > 0 ? `Panier (${panierCount} articles)` : "Panier"}
              className={cn(
                "relative inline-flex h-9 cursor-pointer items-center gap-2 rounded-full px-3 text-sm font-medium tracking-tight transition-all duration-300 lg:h-10 lg:gap-2 lg:px-4",
                pathname === "/panier"
                  ? "bg-emerald-700 text-white shadow-sm"
                  : "text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-foreground/75 dark:hover:bg-white/10 dark:hover:text-foreground",
              )}
            >
              <ShoppingCart className="h-4 w-4 opacity-90" strokeWidth={2} />
              <span>Panier</span>
              {panierCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white ring-2 ring-white dark:ring-slate-100">
                  {panierCount > 9 ? "9+" : panierCount}
                </span>
              )}
            </Link>
          </div>
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-3 md:ml-0">
          <Link
            to="/publier"
            className="hidden h-10 cursor-pointer items-center justify-center rounded-full bg-orange-600 px-5 text-sm font-bold text-white shadow-sm shadow-orange-900/20 transition hover:bg-orange-700 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:ring-offset-2 md:inline-flex lg:px-6"
          >
            + {tr("btn_publier")}
          </Link>
          <div className="flex items-center gap-0.5 rounded-full bg-slate-100/70 p-1 dark:bg-white/5">
            <HeaderCartButton />
            <AmbientSoundToggle className="!bg-transparent !shadow-none !border-0 !ring-offset-0 hover:!bg-slate-100 dark:hover:!bg-white/10 !w-9 !h-9 !rounded-full !p-2 text-slate-700 dark:text-foreground/90" />
            <button
              type="button"
              aria-label={theme === "dark" ? "Passer en mode clair" : "Passer en mode sombre"}
              onClick={() => setTheme(toggleTheme())}
              className={toolBtn}
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-amber-500" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <Link
              to="/meteo"
              search={{} as never}
              aria-label="Météo agricole"
              title="Météo agricole"
              className={toolBtn}
            >
              <CloudSun className="h-4 w-4" />
            </Link>
            <Link
              to="/notifications"
              aria-label={unreadNotifs > 0 ? `Notifications (${unreadNotifs} non lues)` : "Notifications"}
              className={`${toolBtn} relative`}
            >
              <Bell className="h-4 w-4" />
              {unreadNotifs > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 text-[9px] font-bold text-white ring-2 ring-white dark:ring-background">
                  {unreadNotifs > 9 ? "9+" : unreadNotifs}
                </span>
              )}
            </Link>
            <button
              type="button"
              aria-label="Menu du compte"
              onClick={() => setAccountOpen(true)}
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full bg-agro-green text-[10px] font-extrabold text-white ring-2 ring-white dark:ring-background md:hidden"
            >
              {profile.photoUrl ? (
                <img src={profile.photoUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <span>{profile.initiales || "AC"}</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
