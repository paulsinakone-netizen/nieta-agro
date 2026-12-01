import { createFileRoute } from "@tanstack/react-router";
import { AnnonceCard } from "@/components/AnnonceCard";
import { EmptyState } from "@/components/EmptyState";
import { PageBackButton } from "@/components/PageBackButton";
import { AnnonceGridSkeleton } from "@/components/Skeleton";
import { useAnnoncesQuery } from "@/hooks/use-annonces-query";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/favoris")({
  component: FavorisPage,
  head: () => ({ meta: [{ title: "Mes favoris — Nièta Agro" }] }),
});

function FavorisPage() {
  const { annonces, showSkeleton } = useAnnoncesQuery();
  const favoris = useStore((s) => s.favoris);
  const items = annonces.filter((a) => favoris.has(a.id));

  return (
    <div className="w-full max-md:pb-4 md:pb-8">
      <div className="mb-3 flex items-center justify-between gap-3">
        <PageBackButton label="← Retour" fallbackTo="/accueil" />
        <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 ring-1 ring-amber-200/80">
          Favoris
        </span>
      </div>

      <div className="mb-4">
        <h1 className="text-base font-extrabold tracking-tight text-slate-900">Mes favoris</h1>
        <p className="mt-0.5 text-[11px] text-slate-500">
          Retrouvez rapidement les annonces sauvegardées
        </p>
      </div>

      {showSkeleton ? (
        <AnnonceGridSkeleton count={4} />
      ) : items.length === 0 ? (
        <EmptyState
          variant="favoris"
          title="Aucun favori pour l'instant"
          description="Appuyez sur le cœur d'une annonce pour la retrouver ici."
        />
      ) : (
        <div className="stagger grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
          {items.map((a) => (
            <AnnonceCard key={a.id} annonce={a} />
          ))}
        </div>
      )}
    </div>
  );
}
