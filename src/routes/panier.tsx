import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { MessageCircle, ShoppingBag, ShoppingCart, Trash2, X } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { PageBackButton } from "@/components/PageBackButton";
import { Footer } from "@/components/layout/Footer";
import { formatFCFA } from "@/lib/store";
import { panierStore, usePanier, type PanierItem } from "@/lib/panier";
import { successToast } from "@/lib/feedback";
import { haptic } from "@/lib/haptics";
import { resolveDemoMessagingTarget } from "@/lib/messages-demo";
import { MotionModalShell } from "@/components/AppModal";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isUuid(v: unknown): v is string {
  return typeof v === "string" && UUID_RE.test(v);
}

export const Route = createFileRoute("/panier")({
  component: PanierPage,
  head: () => ({ meta: [{ title: "Mon panier — Ni뿯½ta Agro" }] }),
});

function PanierPage() {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { items } = usePanier();
  const [pendingRemove, setPendingRemove] = useState<PanierItem | null>(null);
  const total = items.reduce((sum, i) => sum + (Number.isFinite(i.prix) ? i.prix : 0), 0);

  const confirmRetirer = () => {
    if (!pendingRemove) return;
    try {
      haptic(12);
    } catch {
      /* ignore */
    }
    const titre = pendingRemove.titre;
    panierStore.retirer(pendingRemove.id);
    setPendingRemove(null);
    successToast("Article retir뿯½", `뿯½ ${titre} 뿯½ a 뿯½t뿯½ retir뿯½ du panier.`);
  };

  const handleValidate = () => {
    try {
      haptic(16);
    } catch {
      /* ignore */
    }
    const withSeller = items.filter((i) => i.vendeurId);
    if (withSeller.length === 1 && withSeller[0].vendeurId) {
      const item = withSeller[0];
      const demoTarget = resolveDemoMessagingTarget(item.vendeurId);
      if (demoTarget) {
        successToast("Contact vendeur", "Ouverture de la messagerie…");
        void navigate({
          to: "/messages",
          search: { thread: demoTarget.thread, from: "/panier" },
        });
        return;
      }
      if (isUuid(item.vendeurId) && isUuid(item.id)) {
        successToast("Contact vendeur", "Ouverture de la messagerie…");
        void navigate({
          to: "/messages",
          search: { thread: `${item.id}:${item.vendeurId}`, from: "/panier" },
        });
        return;
      }
    }
    successToast(
      "Commande enregistr뿯½e",
      items.length > 1
        ? "Contactez chaque vendeur depuis Messagerie pour finaliser."
        : "Ouvrez Messagerie pour contacter le vendeur.",
    );
    void navigate({ to: "/messages", search: {} });
  };

  const removePreview = pendingRemove ? (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3">
      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-slate-200/80 bg-emerald-50">
        {pendingRemove.photo ? (
          <img src={pendingRemove.photo} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <ShoppingCart className="h-5 w-5 text-emerald-700/45" />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm font-bold tracking-tight text-slate-900">
          {pendingRemove.titre}
        </p>
        <p className="mt-0.5 text-xs font-semibold text-slate-500">
          {[pendingRemove.vendeur, pendingRemove.region].filter(Boolean).join(" 뿯½ ") ||
            "Article r뿯½serv뿯½"}
        </p>
        <p className="mt-1 text-sm font-extrabold tabular-nums text-emerald-700">
          {formatFCFA(pendingRemove.prix)}
        </p>
      </div>
    </div>
  ) : null;

  return (
    <section className="relative w-full min-h-screen flex flex-col bg-[#F8FAFC] pb-4 md:pb-6">
      <div className="mb-2 flex items-center justify-between gap-3">
        <PageBackButton label="뿯↽ Retour" fallbackTo="/accueil" />
        <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 ring-1 ring-amber-200/80">
          Panier
        </span>
      </div>

      {/* Carte panier — occupe tout l'espace disponible pour pousser le Footer en bas */}
      <div
        className={cn(
          "flex-1",
          "rounded-2xl border border-slate-100 bg-white p-4 sm:p-5 py-6 mb-4",
          "md:flex md:flex-col md:p-6",
        )}
      >
        <div className="mb-4 shrink-0 border-b border-slate-100 pb-4">
          <h1 className="text-lg font-extrabold tracking-tight text-slate-900">Mon panier</h1>
          <p className="mt-0.5 text-sm font-medium text-slate-500">
            Articles r뿯½serv뿯½s — total en FCFA
          </p>
        </div>

        {items.length === 0 ? (
          <EmptyState
            variant="favoris"
            title="Panier vide"
            description="Ajoutez des annonces depuis une fiche produit."
            icon={<ShoppingBag className="h-6 w-6 shrink-0" />}
            action={
              <Link
                to="/explorer"
                className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-2xl bg-emerald-700 text-sm font-bold text-white transition-colors hover:bg-emerald-800 active:scale-[0.99]"
              >
                Explorer le march뿯½
              </Link>
            }
          />
        ) : (
          <div className="flex min-h-0 w-full flex-1 flex-col gap-3 md:gap-0">
            {/* Liste — desktop compacte type e-commerce, enti뿯½rement visible / scrollable */}
            <ul className="min-h-0 space-y-3 md:flex-1 md:space-y-0 md:overflow-y-auto md:overscroll-contain md:pr-1">
              {items.map((item) => (
                <li
                  key={item.id}
                  className={cn(
                    "flex gap-3 rounded-2xl border border-emerald-900/10 bg-white p-3 shadow-sm",
                    /* Desktop : carte qui respire — image + textes + prix + poubelle */
                    "md:mb-4 md:flex md:items-center md:justify-between md:gap-4 md:border-slate-200 md:p-5 md:shadow-sm last:md:mb-0",
                  )}
                >
                  <Link
                    to="/annonce/$id"
                    params={{ id: item.id }}
                    className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-emerald-900/10 bg-emerald-50 md:h-24 md:w-24 md:flex-shrink-0 md:border-slate-200/80"
                  >
                    {item.photo ? (
                      <img src={item.photo} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <ShoppingCart className="h-5 w-5 text-emerald-700/50" />
                      </div>
                    )}
                  </Link>

                  <div className="min-w-0 flex-1">
                    <Link
                      to="/annonce/$id"
                      params={{ id: item.id }}
                      className="line-clamp-1 text-sm font-bold tracking-tight text-slate-900 md:text-lg md:font-semibold md:text-slate-800"
                    >
                      {item.titre}
                    </Link>

                    {/* Mobile : fiche d뿯½tail inchang뿯½e */}
                    <dl className="mt-1.5 space-y-0.5 text-[11px] text-slate-500 md:hidden">
                      <div className="flex gap-1">
                        <dt className="font-semibold text-slate-600">Vendeur :</dt>
                        <dd className="truncate">{item.vendeur || "—"}</dd>
                      </div>
                      <div className="flex gap-1">
                        <dt className="font-semibold text-slate-600">R뿯½gion :</dt>
                        <dd className="truncate">
                          {[item.region, item.ville].filter(Boolean).join(" 뿯½ ") || "—"}
                        </dd>
                      </div>
                      <div className="flex gap-1">
                        <dt className="font-semibold text-slate-600">Quantit뿯½ :</dt>
                        <dd className="truncate">{item.quantite || "1"}</dd>
                      </div>
                    </dl>
                    <p className="mt-2 text-sm font-extrabold tabular-nums text-emerald-700 md:hidden">
                      Sous-total : {formatFCFA(item.prix)}
                    </p>

                    {/* Desktop : vendeur + quantit뿯½ / lieu */}
                    <p className="mt-1 hidden truncate text-sm text-slate-500 md:block">
                      {item.vendeur || "Vendeur —"}
                      {item.quantite ? ` 뿯½ ${item.quantite}` : ""}
                      {[item.region, item.ville].filter(Boolean).length
                        ? ` 뿯½ ${[item.region, item.ville].filter(Boolean).join(" 뿯½ ")}`
                        : ""}
                    </p>
                  </div>

                  {/* Desktop : unitaire + total + poubelle 뿯½ droite */}
                  <div className="hidden shrink-0 items-center gap-4 md:flex">
                    <div className="text-right">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        Unitaire
                      </p>
                      <p className="font-bold tabular-nums text-emerald-700">
                        {formatFCFA(item.prix)}
                      </p>
                      <p className="mt-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        Total
                      </p>
                      <p className="text-base font-bold tabular-nums text-emerald-700">
                        {formatFCFA(item.prix)}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Retirer ${item.titre}`}
                      onClick={() => setPendingRemove(item)}
                      className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600 transition-colors hover:bg-rose-100 hover:text-rose-700"
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </div>

                  {/* Mobile : poubelle comme avant */}
                  <button
                    type="button"
                    aria-label={`Retirer ${item.titre}`}
                    onClick={() => setPendingRemove(item)}
                    className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-rose-600 transition-colors hover:bg-rose-50 md:hidden"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>

            {/* Total — mobile sticky bas ; desktop barre fixe sous la liste (ne masque plus les articles) */}
            <div
              className={cn(
                "z-10 rounded-2xl border border-slate-100 bg-white p-4",
                "sticky max-md:bottom-[var(--mobile-nav-h)]",
                "md:static md:mt-4 md:shrink-0 md:rounded-xl md:border-slate-200/80 md:bg-slate-50/90 md:shadow-none",
              )}
            >
              <div className="mb-3 flex items-center justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Total ({items.length} article{items.length > 1 ? "s" : ""})
                </span>
                <span className="text-lg font-extrabold tabular-nums text-slate-900">
                  {formatFCFA(total)}
                </span>
              </div>
              <button
                type="button"
                onClick={handleValidate}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-emerald-700 py-3.5 text-sm font-bold text-white transition-colors hover:bg-emerald-800 active:scale-[0.99]"
              >
                <MessageCircle className="h-4 w-4" />
                Valider la commande / Contacter les vendeurs
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Mobile : sheet bas. Desktop : modale centr뿯½e premium. */}
      {isMobile ? (
        <Sheet
          open={pendingRemove != null}
          onOpenChange={(open) => {
            if (!open) setPendingRemove(null);
          }}
        >
          <SheetContent
            side="bottom"
            className={cn(
              "flex flex-col gap-0 overflow-hidden rounded-t-[24px] border-t border-slate-200/80 bg-white p-0 shadow-[0_-12px_40px_-12px_rgba(15,23,42,0.25)]",
              "sm:mx-auto sm:max-w-md",
              "[&>button]:right-4 [&>button]:top-3.5 [&>button]:rounded-full [&>button]:bg-slate-100 [&>button]:p-1.5 [&>button]:opacity-100",
            )}
          >
            <div className="flex justify-center pt-3" aria-hidden>
              <span className="h-1 w-10 rounded-full bg-slate-200" />
            </div>
            <SheetHeader className="space-y-1 bg-white px-5 pb-3 pt-2 pr-12 text-left">
              <span className="w-fit rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 ring-1 ring-amber-200/80">
                Panier
              </span>
              <SheetTitle className="text-lg font-extrabold tracking-tight text-slate-900">
                Retirer du panier ?
              </SheetTitle>
              <SheetDescription className="text-[12px] leading-snug text-slate-500">
                Cette action retire l&apos;article imm뿯½diatement. Vous pourrez le rajouter depuis
                l&apos;annonce.
              </SheetDescription>
            </SheetHeader>

            {pendingRemove ? <div className="mx-5 mb-3">{removePreview}</div> : null}

            <div
              className="space-y-2 border-t border-slate-100 bg-white px-5 pt-3"
              style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))" }}
            >
              <button
                type="button"
                onClick={confirmRetirer}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-rose-600 text-sm font-bold text-white shadow-sm shadow-rose-900/15 transition hover:bg-rose-700 active:scale-[0.99]"
              >
                <Trash2 className="h-4 w-4" />
                Retirer l&apos;article
              </button>
              <button
                type="button"
                onClick={() => setPendingRemove(null)}
                className="flex h-12 w-full items-center justify-center rounded-2xl border border-slate-200/80 bg-white text-sm font-semibold text-slate-800 transition hover:bg-slate-50 active:scale-[0.99]"
              >
                Annuler
              </button>
            </div>
          </SheetContent>
        </Sheet>
      ) : pendingRemove ? (
        <MotionModalShell
          onClose={() => setPendingRemove(null)}
          overlayClassName="!items-center !justify-center !bg-black/40 !px-4 !py-8 backdrop-blur-md"
          panelClassName="!max-w-md border-slate-200/80 bg-white"
          aria-label="Retirer du panier"
        >
          <div className="mb-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <span className="inline-block rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 ring-1 ring-amber-200/80">
                Panier
              </span>
              <h2 className="mt-2 text-lg font-extrabold tracking-tight text-slate-900">
                Retirer du panier ?
              </h2>
              <p className="mt-1 text-[12px] leading-snug text-slate-500">
                Cette action retire l&apos;article imm뿯½diatement. Vous pourrez le rajouter depuis
                l&apos;annonce.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPendingRemove(null)}
              aria-label="Fermer"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100"
            >
              <X className="h-4 w-4" strokeWidth={2.25} />
            </button>
          </div>

          {removePreview}

          <div className="mt-4 flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end sm:gap-3">
            <button
              type="button"
              onClick={() => setPendingRemove(null)}
              className="flex h-11 items-center justify-center rounded-2xl border border-slate-200/80 bg-white px-5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 sm:min-w-[7.5rem]"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={confirmRetirer}
              className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-rose-600 px-5 text-sm font-bold text-white shadow-sm shadow-rose-900/15 transition hover:bg-rose-700 sm:min-w-[10rem]"
            >
              <Trash2 className="h-4 w-4" />
              Retirer
            </button>
          </div>
        </MotionModalShell>
      ) : null}
      <div className="mt-4">
        <Footer />
      </div>
    </section>
  );
}
