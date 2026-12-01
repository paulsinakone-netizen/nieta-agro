import { useState } from "react";
import { Layers, ShoppingCart, Plus, Trash2, X, Boxes } from "lucide-react";
import { errorToast } from "@/lib/feedback";
import { createLot, type Cooperative, type CooperativeMember, type Lot, type LotContribution, type Stock, type Commande } from "@/lib/cooperative";
import { formatFCFA } from "@/lib/store";

// ===== Lots & traçabilité =====
export function CooperativeLots({
  coop, lots, contributions, members, onChanged,
}: {
  coop: Cooperative; lots: Lot[]; contributions: Record<string, LotContribution[]>; members: CooperativeMember[]; onChanged: () => void;
}) {
  const [showForm, setShowForm] = useState(false);
  const [lotNom, setLotNom] = useState("");
  const [lotProduit, setLotProduit] = useState("");
  const [contrib, setContrib] = useState<Array<{ producteur_id: string; volume_tonnes: string }>>([{ producteur_id: "", volume_tonnes: "" }]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const valid = contrib.filter((c) => c.producteur_id && Number(c.volume_tonnes) > 0);
    if (valid.length === 0) return errorToast("Contributions requises", "Ajoutez au moins un producteur avec un volume > 0.");
    const created = await createLot(coop.id, lotNom.trim(), lotProduit.trim(), valid.map((c) => ({ producteur_id: c.producteur_id, volume_tonnes: Number(c.volume_tonnes) })));
    if (created) { setShowForm(false); setLotNom(""); setLotProduit(""); setContrib([{ producteur_id: "", volume_tonnes: "" }]); onChanged(); }
  }

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <Layers className="h-4 w-4 text-emerald-700" /> Lots & traçabilité
        </h2>
        {!showForm && (
          <button type="button" onClick={() => setShowForm(true)} className="flex items-center gap-1 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800">
            <Plus className="h-3.5 w-3.5" /> Créer un lot
          </button>
        )}
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="mb-4 space-y-3 rounded-xl border border-emerald-100 bg-emerald-50/40 p-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="agro-label">Nom du lot</label>
              <input type="text" value={lotNom} onChange={(e) => setLotNom(e.target.value)} className="agro-input w-full text-sm" required placeholder="Lot millet 2026" />
            </div>
            <div>
              <label className="agro-label">Produit</label>
              <input type="text" value={lotProduit} onChange={(e) => setLotProduit(e.target.value)} className="agro-input w-full text-sm" required placeholder="Millet" />
            </div>
          </div>

          <div>
            <label className="agro-label">Contributions des producteurs</label>
            <div className="space-y-2">
              {contrib.map((c, i) => (
                <div key={i} className="flex gap-2">
                  <select
                    value={c.producteur_id}
                    onChange={(e) => { const next = [...contrib]; next[i] = { ...next[i], producteur_id: e.target.value }; setContrib(next); }}
                    className="agro-input flex-1 text-sm" required
                  >
                    <option value="">Choisir un producteur</option>
                    {members.map((m) => (
                      <option key={m.member_id} value={m.member_id}>Producteur {m.member_id.slice(0, 8)}…</option>
                    ))}
                  </select>
                  <input
                    type="number" min="0" step="0.1" value={c.volume_tonnes}
                    onChange={(e) => { const next = [...contrib]; next[i] = { ...next[i], volume_tonnes: e.target.value }; setContrib(next); }}
                    className="agro-input w-24 text-sm" placeholder="tonnes" required
                  />
                  {contrib.length > 1 && (
                    <button type="button" onClick={() => setContrib(contrib.filter((_, idx) => idx !== i))} className="flex h-9 w-9 items-center justify-center rounded-lg text-red-500 hover:bg-red-50">
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
              <button type="button" onClick={() => setContrib([...contrib, { producteur_id: "", volume_tonnes: "" }])} className="text-xs font-semibold text-emerald-700 hover:underline">
                + Ajouter un producteur
              </button>
            </div>
          </div>

          <div className="flex gap-2">
            <button type="submit" className="flex-1 rounded-xl bg-emerald-700 py-2 text-xs font-semibold text-white hover:bg-emerald-800">Créer le lot</button>
            <button type="button" onClick={() => setShowForm(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">Annuler</button>
          </div>
        </form>
      )}

      {lots.length === 0 ? (
        <p className="text-xs text-slate-500">Aucun lot créé.</p>
      ) : (
        <div className="space-y-3">
          {lots.map((lot) => {
            const contribs = contributions[lot.id] ?? [];
            return (
              <div key={lot.id} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-slate-900">{lot.nom}</div>
                    <div className="text-[11px] text-slate-500">{lot.produit}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold text-emerald-700">{lot.quantite_totale_tonnes} t</div>
                    <div className="text-[10px] uppercase tracking-wide text-slate-400">{lot.statut}</div>
                  </div>
                </div>
                <div className="mt-2 space-y-1 border-t border-slate-100 pt-2">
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
  );
}

// ===== Stocks =====
export function CooperativeStocks({ stocks }: { stocks: Stock[] }) {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
        <Boxes className="h-4 w-4 text-emerald-700" /> Stocks & entrepôts
      </h2>
      {stocks.length === 0 ? (
        <p className="text-xs text-slate-500">Aucun stock enregistré.</p>
      ) : (
        <div className="space-y-2">
          {stocks.map((s) => (
            <div key={s.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <div>
                <div className="text-xs font-semibold text-slate-800">{s.produit}</div>
                <div className="text-[10px] text-slate-500">{s.point_collecte ?? "Point de collecte"}</div>
              </div>
              <div className="text-sm font-bold text-slate-900">{s.quantite} {s.unite}</div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// ===== Commandes =====
const PLATFORM_COMMISSION_RATE = Number(import.meta.env.VITE_PLATFORM_COMMISSION_RATE ?? 5); // % indicatif, configurable

function calcCommission(montantFcfa: number): number {
  return Math.round((montantFcfa * PLATFORM_COMMISSION_RATE) / 100);
}

export function CooperativeCommandes({ commandes }: { commandes: Commande[] }) {
  const totalCommandes = commandes.reduce((sum, c) => sum + c.montant_total_fcfa, 0);
  const totalCommission = commandes.reduce((sum, c) => sum + (c.platform_commission_fcfa || calcCommission(c.montant_total_fcfa)), 0);

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
        <ShoppingCart className="h-4 w-4 text-emerald-700" /> Commandes reçues
      </h2>

      {/* Récapitulatif financier */}
      {commandes.length > 0 && (
        <div className="mb-4 grid grid-cols-3 gap-2 rounded-xl border border-emerald-100 bg-emerald-50/50 p-3">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Total</div>
            <div className="text-sm font-extrabold text-slate-900">{formatFCFA(totalCommandes)}</div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Commission ({PLATFORM_COMMISSION_RATE}%)</div>
            <div className="text-sm font-extrabold text-amber-700">{formatFCFA(totalCommission)}</div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Net</div>
            <div className="text-sm font-extrabold text-emerald-700">{formatFCFA(totalCommandes - totalCommission)}</div>
          </div>
        </div>
      )}

      {commandes.length === 0 ? (
        <p className="text-xs text-slate-500">Aucune commande reçue.</p>
      ) : (
        <div className="space-y-2">
          {commandes.map((c) => {
            const commission = c.platform_commission_fcfa || calcCommission(c.montant_total_fcfa);
            return (
              <div key={c.id} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold text-slate-800">{c.statut}</div>
                  <div className="text-sm font-bold text-slate-900">{formatFCFA(c.montant_total_fcfa)}</div>
                </div>
                <div className="mt-0.5 flex items-center justify-between text-[10px] text-slate-500">
                  <span>{new Date(c.created_at).toLocaleDateString("fr-FR")} · {c.buyer_id.slice(0, 8)}…</span>
                  <span className="text-amber-700">Commission: {formatFCFA(commission)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
