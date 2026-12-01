import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import {
  Check,
  Crown,
  Eye,
  Package,
  Pencil,
  Plus,
  Trash2,
  Zap,
} from "lucide-react";
import {
  categoriesLabels,
  formatFCFA,
  store,
  type Annonce,
} from "@/lib/store";
import { PageBackButton } from "@/components/PageBackButton";
import { supabase } from "@/integrations/supabase/client";
import { refreshAnnoncesFromSupabase } from "@/lib/annonces-sync";
import { EmptyState } from "@/components/EmptyState";
import { MesAnnoncesSkeleton, StatsRowSkeleton } from "@/components/Skeleton";
import { errorToast, successToast } from "@/lib/feedback";
import { ProgressiveImage } from "@/components/ProgressiveImage";
import { useAnnoncesQuery } from "@/hooks/use-annonces-query";
import { cn } from "@/lib/utils";

const searchSchema = z.object({
  id: z.string().optional(),
});

export const Route = createFileRoute("/_authenticated/mes-annonces")({
  validateSearch: searchSchema,
  component: MesAnnoncesPage,
  head: () => ({ meta: [{ title: "Mes annonces — Nièta Agro" }] }),
});

type FilterKey = "all" | "active" | "vendu";

function MesAnnoncesPage() {
  const { id: focusId } = Route.useSearch();
  const navigate = useNavigate();
  const { annonces, showSkeleton } = useAnnoncesQuery();
  const mesAnnonces = useMemo(() => annonces.filter((a) => a.ownedByMe), [annonces]);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [editingId, setEditingId] = useState<string | null>(focusId ?? null);

  useEffect(() => {
    if (focusId) setEditingId(focusId);
  }, [focusId]);

  const stats = useMemo(() => {
    const active = mesAnnonces.filter((a) => a.status === "active").length;
    const vendu = mesAnnonces.filter((a) => a.status === "vendu").length;
    const top = mesAnnonces.filter((a) => a.top && a.status === "active").length;
    const urgent = mesAnnonces.filter((a) => a.urgent && a.status === "active").length;
    return { total: mesAnnonces.length, active, vendu, top, urgent };
  }, [mesAnnonces]);

  const filtered = useMemo(() => {
    return mesAnnonces
      .filter((a) => {
        if (filter === "active") return a.status === "active";
        if (filter === "vendu") return a.status === "vendu";
        return true;
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [mesAnnonces, filter]);

  const selectEdit = (id: string) => {
    const next = editingId === id ? null : id;
    setEditingId(next);
    navigate({
      to: "/mes-annonces",
      search: next ? { id: next } : {},
      replace: true,
    });
  };

  return (
    <div className="w-full max-md:pb-4 md:pb-8">
      <div className="mb-3 flex items-center justify-between gap-3">
        <PageBackButton label="← Retour au profil" fallbackTo="/profil" />
        <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 ring-1 ring-amber-200/80">
          Mes annonces
        </span>
      </div>

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-base font-extrabold tracking-tight text-slate-900">Gérer mes publications</h1>
          <p className="mt-0.5 text-[11px] text-slate-500">Boostez, suivez et mettez à jour vos offres</p>
        </div>
        <Link
          to="/publier"
          className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-emerald-700 px-4 text-xs font-bold text-white shadow-sm transition-colors hover:bg-emerald-800 active:scale-[0.99]"
        >
          <Plus className="h-4 w-4" /> Publier
        </Link>
      </div>

      {showSkeleton ? (
        <div className="space-y-4">
          <StatsRowSkeleton />
          <MesAnnoncesSkeleton />
        </div>
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-2 stagger sm:grid-cols-4 sm:gap-3">
            <StatTile label="Total" value={stats.total} icon={Package} />
            <StatTile label="Actives" value={stats.active} icon={Eye} tone="green" />
            <StatTile label="Vendues" value={stats.vendu} icon={Check} tone="ochre" />
            <StatTile label="TOP / Urgent" value={stats.top + stats.urgent} icon={Zap} tone="gold" />
          </div>

          <div className="mb-4 flex gap-2 overflow-x-auto no-scrollbar">
            {(
              [
                { key: "all", label: "Toutes", count: stats.total },
                { key: "active", label: "Actives", count: stats.active },
                { key: "vendu", label: "Vendues", count: stats.vendu },
              ] as const
            ).map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={cn(
                  "inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-4 text-xs font-semibold transition-colors",
                  filter === f.key
                    ? "border-emerald-700 bg-emerald-700 text-white"
                    : "border-slate-200/80 bg-white text-slate-700 hover:bg-slate-50",
                )}
              >
                {f.label}
                <span className={cn("tabular-nums", filter === f.key ? "opacity-90" : "text-slate-500")}>
                  {f.count}
                </span>
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              variant="annonces"
              title={filter === "all" ? "Aucune annonce pour l'instant" : "Rien dans ce filtre"}
              description={
                filter === "all"
                  ? "Publiez votre première offre pour apparaître sur le marché."
                  : "Changez de filtre ou publiez une nouvelle annonce."
              }
              action={
                <Link
                  to="/publier"
                  className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 text-sm font-bold text-white hover:bg-emerald-800"
                >
                  <Plus className="h-4 w-4" /> Publier une annonce
                </Link>
              }
            />
          ) : (
            <div className="stagger space-y-3">
              {filtered.map((a) => (
                <SellerListingRow
                  key={a.id}
                  annonce={a}
                  expanded={editingId === a.id}
                  onToggleEdit={() => selectEdit(a.id)}
                  onCloseEdit={() => {
                    setEditingId(null);
                    navigate({ to: "/mes-annonces", search: {}, replace: true });
                  }}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function StatTile({
  label,
  value,
  icon: Icon,
  tone = "neutral",
}: {
  label: string;
  value: number;
  icon: typeof Package;
  tone?: "neutral" | "green" | "ochre" | "gold";
}) {
  const toneCls =
    tone === "green"
      ? "text-emerald-700"
      : tone === "ochre"
        ? "text-orange-700"
        : tone === "gold"
          ? "text-amber-700"
          : "text-slate-900";
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{label}</span>
        <Icon className={cn("h-3.5 w-3.5", toneCls)} strokeWidth={2} />
      </div>
      <div className={cn("mt-1 text-2xl font-extrabold tabular-nums tracking-tight", toneCls)}>{value}</div>
    </div>
  );
}

function SellerListingRow({
  annonce: a,
  expanded,
  onToggleEdit,
  onCloseEdit,
}: {
  annonce: Annonce;
  expanded: boolean;
  onToggleEdit: () => void;
  onCloseEdit: () => void;
}) {
  const sold = a.status === "vendu";
  const [busy, setBusy] = useState(false);

  const onToggleVendu = async () => {
    setBusy(true);
    const next = sold ? "active" : "vendu";
    store.markVendu(a.id);
    const { error } = await supabase.from("annonces").update({ status: next }).eq("id", a.id);
    setBusy(false);
    if (error) {
      store.markVendu(a.id);
      errorToast("Statut", error.message);
      return;
    }
    successToast(next === "vendu" ? "Marquée comme vendue" : "Annonce réactivée");
  };

  const onDelete = async () => {
    if (!window.confirm(`Supprimer définitivement « ${a.titre} » ?`)) return;
    setBusy(true);
    store.supprimer(a.id);
    const { error } = await supabase.from("annonces").delete().eq("id", a.id);
    setBusy(false);
    if (error) {
      errorToast("Suppression", error.message);
      await refreshAnnoncesFromSupabase().catch(() => undefined);
      return;
    }
    successToast("Annonce supprimée");
    onCloseEdit();
  };

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
      <div className="flex gap-3 p-3">
        <Link
          to="/annonce/$id"
          params={{ id: a.id }}
          className="relative w-20 h-20 rounded-xl overflow-hidden bg-muted shrink-0"
        >
          {a.photo ? (
            <ProgressiveImage
              src={a.photo}
              alt={a.titre}
              className="w-full h-full"
              imgClassName={`w-full h-full object-cover ${sold ? "grayscale opacity-75" : ""}`}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-[10px] text-muted-foreground">
              Photo
            </div>
          )}
          {sold && (
            <span className="absolute inset-x-0 bottom-0 bg-agro-orange text-white text-[9px] font-bold text-center py-0.5 uppercase">
              Vendu
            </span>
          )}
        </Link>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {categoriesLabels[a.categorie] ?? a.categorie}
          </p>
          <h2 className="agro-h3 text-sm line-clamp-2 mt-0.5">{a.titre}</h2>
          <p className="text-sm font-extrabold text-agro-green-dark mt-0.5">{formatFCFA(a.prix)}</p>
          <p className="agro-caption mt-0.5 truncate">
            {a.ville} · {a.quantite}
          </p>
          <div className="flex flex-wrap gap-1 mt-1.5">
            {a.top && (
              <span className="inline-flex items-center gap-0.5 text-[9px] font-bold uppercase tracking-wide text-agro-orange-dark">
                <Crown className="w-2.5 h-2.5" /> TOP
              </span>
            )}
            {a.urgent && (
              <span className="inline-flex items-center gap-0.5 text-[9px] font-bold uppercase tracking-wide text-agro-orange-dark">
                <Zap className="w-2.5 h-2.5" /> Urgent
              </span>
            )}
            {a.pro && (
              <span className="text-[9px] font-bold uppercase tracking-wide text-agro-green-dark">Pro</span>
            )}
          </div>
        </div>
      </div>

      {!sold && (
        <div className="grid grid-cols-2 border-t border-border">
          <Link
            to="/paiement"
            search={{ type: "top", annonceId: a.id }}
            className={`flex items-center justify-center gap-2 h-10 text-xs font-semibold border-r border-border ${
              a.top ? "bg-agro-orange/10 text-agro-orange-dark" : "text-foreground"
            }`}
          >
            <Crown className="w-3.5 h-3.5" /> {a.top ? "TOP actif" : "Booster TOP"}
          </Link>
          <Link
            to="/paiement"
            search={{ type: "urgent", annonceId: a.id }}
            className={`flex items-center justify-center gap-2 h-10 text-xs font-semibold ${
              a.urgent ? "bg-agro-orange/10 text-agro-orange-dark" : "text-foreground"
            }`}
          >
            <Zap className="w-3.5 h-3.5" /> {a.urgent ? "Urgent actif" : "Badge Urgent"}
          </Link>
        </div>
      )}

      <div className="grid grid-cols-3 border-t border-border">
        <button
          type="button"
          onClick={onToggleEdit}
          className={`flex items-center justify-center gap-1 h-11 text-xs font-semibold border-r border-border ${
            expanded ? "bg-agro-green/10 text-agro-green-dark" : "text-foreground"
          }`}
        >
          <Pencil className="w-3.5 h-3.5" /> {expanded ? "Fermer" : "Modifier"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void onToggleVendu()}
          className={`flex items-center justify-center gap-1 h-11 text-xs font-semibold border-r border-border disabled:opacity-50 ${
            sold ? "bg-muted text-muted-foreground" : "text-agro-green-dark"
          }`}
        >
          <Check className="w-3.5 h-3.5" /> {sold ? "Réactiver" : "Vendu"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void onDelete()}
          className="flex items-center justify-center gap-1 h-11 text-xs font-semibold text-destructive disabled:opacity-50"
        >
          <Trash2 className="w-3.5 h-3.5" /> Supprimer
        </button>
      </div>

      {expanded && (
        <InlineEditor annonce={a} onSaved={onCloseEdit} onCancel={onCloseEdit} />
      )}
    </article>
  );
}

function InlineEditor({
  annonce: a,
  onSaved,
  onCancel,
}: {
  annonce: Annonce;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [titre, setTitre] = useState(a.titre);
  const [prix, setPrix] = useState(String(a.prix));
  const [quantite, setQuantite] = useState(a.quantite);
  const [ville, setVille] = useState(a.ville);
  const [description, setDescription] = useState(a.description ?? "");
  const [negociable, setNegociable] = useState(a.negociable);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setTitre(a.titre);
    setPrix(String(a.prix));
    setQuantite(a.quantite);
    setVille(a.ville);
    setDescription(a.description ?? "");
    setNegociable(a.negociable);
    setErr(null);
  }, [a]);

  const save = async () => {
    setErr(null);
    setSaving(true);
    const { error } = await supabase
      .from("annonces")
      .update({
        titre: titre.trim(),
        prix: Number(prix) || 0,
        quantite: quantite.trim(),
        ville: ville.trim(),
        description: description.trim() || null,
        negociable,
      })
      .eq("id", a.id);
    setSaving(false);
    if (error) {
      setErr(error.message);
      return;
    }
    await refreshAnnoncesFromSupabase().catch(() => undefined);
    successToast("Annonce mise à jour");
    onSaved();
  };

  return (
    <div className="panel-enter border-t border-border bg-muted/30 p-4 space-y-3">
      <h3 className="text-sm font-bold text-foreground">Modifier l'annonce</h3>
      <label className="block">
        <span className="agro-label">Titre</span>
        <input
          value={titre}
          onChange={(e) => setTitre(e.target.value)}
          className="agro-input mt-1"
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="agro-label">Prix (FCFA)</span>
          <input
            inputMode="numeric"
            value={prix}
            onChange={(e) => setPrix(e.target.value.replace(/[^0-9]/g, ""))}
            className="agro-input mt-1"
          />
        </label>
        <label className="block">
          <span className="agro-label">Quantité</span>
          <input
            value={quantite}
            onChange={(e) => setQuantite(e.target.value)}
            className="agro-input mt-1"
          />
        </label>
      </div>
      <label className="block">
        <span className="agro-label">Ville / Commune</span>
        <input
          value={ville}
          onChange={(e) => setVille(e.target.value)}
          className="agro-input mt-1"
        />
      </label>
      <label className="block">
        <span className="agro-label">Description</span>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          className="mt-1 w-full rounded-2xl border border-input bg-card px-4 py-3 text-base"
        />
      </label>
      <label className="inline-flex items-center gap-2 text-sm font-semibold">
        <input
          type="checkbox"
          checked={negociable}
          onChange={(e) => setNegociable(e.target.checked)}
          className="w-4 h-4"
        />
        Prix négociable
      </label>
      {err && <p className="text-sm text-destructive">{err}</p>}
      <div className="flex gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 h-11 rounded-2xl border border-border font-semibold text-sm"
        >
          Annuler
        </button>
        <button
          type="button"
          onClick={() => void save()}
          disabled={saving || !titre.trim()}
          className="flex-1 h-11 rounded-2xl bg-agro-green text-white font-bold text-sm disabled:opacity-60"
        >
          {saving ? "Enregistrement…" : "Enregistrer"}
        </button>
      </div>
    </div>
  );
}
