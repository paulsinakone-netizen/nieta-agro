import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Building2,
  Users,
  Boxes,
  Layers,
  ShoppingCart,
  Loader2,
  FileCheck2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { PageBackButton } from "@/components/PageBackButton";
import {
  getMyCooperative,
  fetchMembers,
  fetchLots,
  fetchLotContributors,
  fetchStocks,
  fetchCommandes,
  type Cooperative,
  type CooperativeMember,
  type Lot,
  type LotContribution,
  type Stock,
  type Commande,
} from "@/lib/cooperative";
import { formatFCFA } from "@/lib/store";
import { CooperativeCreateForm } from "@/components/cooperative/CooperativeCreateForm";
import { CooperativeDashboard } from "@/components/cooperative/CooperativeDashboard";
import { CooperativeMembres } from "@/components/cooperative/CooperativeMembres";
import { CooperativeLots, CooperativeStocks, CooperativeCommandes } from "@/components/cooperative/CooperativeTabs";

export const Route = createFileRoute("/_authenticated/cooperative")({
  component: CooperativePage,
  head: () => ({ meta: [{ title: "Espace Coopérative — Nièta Agro" }] }),
});

type Tab = "dashboard" | "membres" | "lots" | "stocks" | "commandes";

const TABS: Array<{ id: Tab; label: string; icon: typeof Users }> = [
  { id: "dashboard", label: "Tableau de bord", icon: Building2 },
  { id: "membres", label: "Membres", icon: Users },
  { id: "lots", label: "Lots & traçabilité", icon: Layers },
  { id: "stocks", label: "Stocks", icon: Boxes },
  { id: "commandes", label: "Commandes", icon: ShoppingCart },
];

function CooperativePage() {
  const [coop, setCoop] = useState<Cooperative | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("dashboard");
  const [members, setMembers] = useState<CooperativeMember[]>([]);
  const [lots, setLots] = useState<Lot[]>([]);
  const [contributions, setContributions] = useState<Record<string, LotContribution[]>>({});
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [commandes, setCommandes] = useState<Commande[]>([]);

  async function load() {
    setLoading(true);
    const c = await getMyCooperative();
    setCoop(c);
    if (c) {
      setMembers(await fetchMembers(c.id));
      setLots(await fetchLots(c.id));
      setStocks(await fetchStocks(c.id));
      setCommandes(await fetchCommandes(c.id));
      const contribMap: Record<string, LotContribution[]> = {};
      for (const lot of lots) {
        contribMap[lot.id] = await fetchLotContributors(lot.id);
      }
      setContributions(contribMap);
    }
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-700" />
      </div>
    );
  }

  if (!coop) {
    return (
      <div className="mx-auto w-full max-w-lg px-4 pb-4 pt-6">
        <PageBackButton label="← Retour au profil" fallbackTo="/profil" />
        <div className="mt-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-base font-extrabold text-slate-900">Votre Coopérative / GIE</h1>
              <p className="text-xs text-slate-500">Espace de gestion organisationnelle</p>
            </div>
          </div>
          <CooperativeCreateForm onCreated={() => void load()} />
        </div>
      </div>
    );
  }

  const totalVolume = lots.reduce((sum, l) => sum + l.quantite_totale_tonnes, 0);
  const totalStocks = stocks.reduce((sum, s) => sum + s.quantite, 0);
  const totalCommandes = commandes.reduce((sum, c) => sum + c.montant_total_fcfa, 0);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-4 pt-4 md:pt-8">
      <PageBackButton label="← Retour au profil" fallbackTo="/profil" />

      <div className="mb-4 mt-2 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold tracking-tight text-slate-900">{coop.nom}</h1>
          <p className="mt-0.5 text-xs font-medium text-slate-500">
            {coop.zone_geographique ?? coop.ville ?? coop.region ?? "Coopérative / GIE"}
            {" · "}
            {coop.statut_verification === "verified" ? (
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <FileCheck2 className="h-3 w-3" /> Vérifiée
              </span>
            ) : (
              <span className="text-amber-700">En attente de vérification</span>
            )}
          </p>
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-4">
        <StatCard label="Membres" value={String(members.length)} icon={Users} />
        <StatCard label="Volume agrégé" value={`${totalVolume} t`} icon={Layers} />
        <StatCard label="Stocks" value={`${totalStocks} ${stocks[0]?.unite ?? "u"}`} icon={Boxes} />
        <StatCard label="Commandes" value={formatFCFA(totalCommandes)} icon={ShoppingCart} />
      </div>

      <div className="mb-4 flex gap-1 overflow-x-auto rounded-2xl bg-emerald-50/80 p-1 ring-1 ring-emerald-900/5 no-scrollbar">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              "flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors",
              tab === t.id
                ? "bg-white text-emerald-800 shadow-sm shadow-emerald-950/10 ring-1 ring-emerald-900/8"
                : "text-slate-600 hover:text-emerald-800",
            )}
          >
            <t.icon className="h-3.5 w-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {tab === "dashboard" && <CooperativeDashboard coop={coop} lots={lots} contributions={contributions} commandes={commandes} />}
      {tab === "membres" && (
        <CooperativeMembres
          coop={coop}
          members={members}
          onChanged={() => void load()}
        />
      )}
      {tab === "lots" && (
        <CooperativeLots
          coop={coop}
          lots={lots}
          contributions={contributions}
          members={members}
          onChanged={() => void load()}
        />
      )}
      {tab === "stocks" && <CooperativeStocks stocks={stocks} />}
      {tab === "commandes" && <CooperativeCommandes commandes={commandes} />}
    </div>
  );
}

function StatCard({ label, value, icon: Icon }: { label: string; value: string; icon: typeof Users }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm">
      <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">
        <Icon className="h-3 w-3" />
        {label}
      </div>
      <div className="text-sm font-extrabold text-slate-900">{value}</div>
    </div>
  );
}