import { Layers, ShoppingCart } from "lucide-react";
import { formatFCFA } from "@/lib/store";
import type { Cooperative, Lot, LotContribution, Commande } from "@/lib/cooperative";

export function CooperativeDashboard({
  lots,
  contributions,
  commandes,
}: {
  coop: Cooperative;
  lots: Lot[];
  contributions: Record<string, LotContribution[]>;
  commandes: Commande[];
}) {
  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
          <Layers className="h-4 w-4 text-emerald-700" /> Traçabilité des lots
        </h2>
        {lots.length === 0 ? (
          <p className="text-xs text-slate-500">Aucun lot créé. Créez un lot pour agréger vos volumes.</p>
        ) : (
          <div className="space-y-3">
            {lots.map((lot) => {
              const contribs = contributions[lot.id] ?? [];
              return (
                <div key={lot.id} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                  <div className="flex items-center justify-between">
                    <div className="font-semibold text-slate-900">{lot.nom}</div>
                    <div className="text-xs font-bold text-emerald-700">{lot.quantite_totale_tonnes} t</div>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">{lot.produit}</div>
                  <div className="mt-2 space-y-1">
                    {contribs.map((c) => (
                      <div key={c.id} className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-600">Producteur {c.producteur_id.slice(0, 8)}…</span>
                        <span className="font-semibold text-slate-800">{c.volume_tonnes} t</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
          <ShoppingCart className="h-4 w-4 text-emerald-700" /> Commandes récentes
        </h2>
        {commandes.length === 0 ? (
          <p className="text-xs text-slate-500">Aucune commande reçue.</p>
        ) : (
          <div className="space-y-2">
            {commandes.slice(0, 5).map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                <div>
                  <div className="text-xs font-semibold text-slate-800">{c.statut}</div>
                  <div className="text-[10px] text-slate-500">{new Date(c.created_at).toLocaleDateString("fr-FR")}</div>
                </div>
                <div className="text-sm font-bold text-slate-900">{formatFCFA(c.montant_total_fcfa)}</div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}