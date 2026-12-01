// ============================================================================
// Back-Office Ni뿯½ta Agro — /admin
// RBAC : moderator (Staff N1) = Mod뿯½ration + KYC + Barom뿯½tre + Dashboard.
//        admin (Super Admin N2) = tout + Gestion des r뿯½les.
// Guard avec squelette de chargement, redirection "user" et 뿯½cran connexion.
// ============================================================================
import { useEffect, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import {
  AlertTriangle,
  Check,
  EyeOff,
  FileText,
  LayoutDashboard,
  PackageCheck,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { formatFCFA } from "@/lib/store";
import { errorToast } from "@/lib/feedback";
import { ConfirmModal } from "@/components/AppModal";
import { MotionFade, MotionItem, MotionStagger } from "@/components/motion";
import { PageBackButton } from "@/components/PageBackButton";
import { EmptyState } from "@/components/EmptyState";
import {
  ROLE_LABELS,
  slugifyProduit,
  type AdminAnnonceRow,
  type AppRole,
  type MarketPriceRow,
  type ModerationStatus,
  type StaffRole,
} from "@/lib/admin";
import {
  useAdminRole,
  useAdminStats,
  useDeleteAnnonce,
  useDeleteMarketPrice,
  useKycQueue,
  useMarketPricesAdmin,
  useMembers,
  useModerationQueue,
  useSetAnnonceStatus,
  useSetMemberRole,
  useSetVerified,
  useUpsertMarketPrice,
} from "@/hooks/use-admin-hooks";

export const Route = createFileRoute("/admin")({
  component: AdminPage,
  head: () => ({
    meta: [{ title: "Administration — Ni뿯½ta Agro" }],
  }),
});

const REGIONS = [
  "Bamako",
  "Kayes",
  "Koulikoro",
  "Sikasso",
  "S뿯½gou",
  "Mopti",
  "Tombouctou",
  "Gao",
  "Kidal",
  "Taoud뿯½nit",
  "M뿯½naka",
];

// ---------------------------------------------------------------------------
// Guard ProtectedAdminRoute
// ---------------------------------------------------------------------------
type GuardState = "loading" | "ok" | "denied" | "anonymous";

function useAdminGuard(): { state: GuardState; role: StaffRole | null } {
  const { data: role, isLoading } = useAdminRole();
  const navigate = useNavigate();
  const kicked = useRef(false);

  useEffect(() => {
    if (isLoading) return;
    if (role === null) {
      void navigate({ to: "/auth", search: { redirect: "/admin" } });
      return;
    }
    if (role !== "admin" && role !== "moderator") {
      if (!kicked.current) {
        kicked.current = true;
        errorToast("Acc뿯½s refus뿯½", "Cet espace est r뿯½serv뿯½ 뿯½ l'뿯½quipe Ni뿯½ta Agro.");
        void navigate({ to: "/" });
      }
    }
  }, [role, isLoading, navigate]);

  if (isLoading) return { state: "loading", role: null };
  if (role === null) return { state: "anonymous", role: null };
  if (role !== "admin" && role !== "moderator") return { state: "denied", role: null };
  return { state: "ok", role };
}

const SKELETON_SOFT = "rounded bg-[#f0fdf4] animate-pulse";

function AdminSkeleton() {
  return (
    <div className="w-full space-y-4 pb-6">
      <div className={`h-28 w-full rounded-2xl ${SKELETON_SOFT}`} />
      <div className="flex gap-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`h-10 w-28 rounded-full ${SKELETON_SOFT}`} />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`h-24 rounded-2xl ${SKELETON_SOFT}`} />
        ))}
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className={`h-20 w-full rounded-2xl ${SKELETON_SOFT}`} />
      ))}
    </div>
  );
}

function AccessCard({ title, description, icon }: { title: string; description: string; icon: React.ReactNode }) {
  return (
    <div className="w-full rounded-2xl border border-slate-100 bg-white px-6 py-14 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
        {icon}
      </div>
      <p className="mb-2 text-base font-extrabold text-slate-900">{title}</p>
      <p className="mx-auto max-w-sm text-sm font-medium text-slate-500">{description}</p>
    </div>
  );
}
// ---------------------------------------------------------------------------
// Shell — header, onglets, garde-fous
// ---------------------------------------------------------------------------
type TabId = "moderation" | "kyc" | "barometre" | "membres" | "dashboard";

const TAB_BUTTON = "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-bold transition-colors";
const TAB_ACTIVE = "bg-agro-green text-white shadow-sm";
const TAB_IDLE = "border border-slate-200/80 bg-white text-slate-600 hover:bg-slate-50";

function AdminShell({ role }: { role: StaffRole }) {
  const isAdmin = role === "admin";
  const [tab, setTab] = useState<TabId>("moderation");
  const [modStatus, setModStatus] = useState<ModerationStatus>("signalee");

  const tabs: Array<{ id: TabId; label: string; icon: React.ReactNode; adminOnly?: boolean }> = [
    { id: "moderation", label: "Mod뿯½ration", icon: <AlertTriangle className="h-4 w-4" /> },
    { id: "kyc", label: "V뿯½rification KYC", icon: <UserCheck className="h-4 w-4" /> },
    { id: "barometre", label: "Barom뿯½tre", icon: <TrendingUp className="h-4 w-4" /> },
    { id: "membres", label: "Membres & r뿯½les", icon: <Users className="h-4 w-4" />, adminOnly: true },
    { id: "dashboard", label: "Tableau de bord", icon: <LayoutDashboard className="h-4 w-4" /> },
  ];
  const visible = tabs.filter((t) => !t.adminOnly || isAdmin);

  return (
    <div className="w-full space-y-4 pb-8">
      <PageBackButton fallbackTo="/accueil" className="mb-1" />
      <MotionFade className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#14532d] via-agro-green to-[#0f3d22] px-5 py-6 text-white shadow-lg md:px-7">
        <div className="flex items-center gap-4">
          <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-white/15 p-3 backdrop-blur">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-extrabold leading-tight md:text-2xl">Back-Office</h1>
            <p className="mt-0.5 text-xs font-medium text-emerald-100/90 md:text-sm">
              Console d'administration de la plateforme Ni뿯½ta Agro
            </p>
          </div>
          <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide backdrop-blur">
            <ShieldCheck className="h-3.5 w-3.5" />
            {ROLE_LABELS[role]}
          </span>
        </div>
      </MotionFade>

      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {visible.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            aria-current={tab === t.id}
            className={`${TAB_BUTTON} ${tab === t.id ? TAB_ACTIVE : TAB_IDLE}`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {tab === "moderation" && <ModerationTab status={modStatus} onStatus={setModStatus} />}
      {tab === "kyc" && <KycTab />}
      {tab === "barometre" && <BarometreTab />}
      {tab === "membres" && isAdmin && <MembresTab />}
      {tab === "dashboard" && (
        <DashboardTab
          onTraiterAlertes={() => {
            setModStatus("signalee");
            setTab("moderation");
          }}
        />
      )}
    </div>
  );
}

export function AdminPage() {
  const { state, role } = useAdminGuard();
  if (state === "loading") return <AdminSkeleton />;
  if (state === "anonymous")
    return (
      <AccessCard
        title="Connexion requise"
        description="Connectez-vous avec un compte de l'뿯½quipe pour acc뿯½der au back-office."
        icon={<ShieldCheck className="h-7 w-7" />}
      />
    );
  if (state === "denied")
    return (
      <AccessCard
        title="Acc뿯½s refus뿯½"
        description="Votre compte ne dispose pas des droits d'administration n뿯½cessaires."
        icon={<AlertTriangle className="h-7 w-7" />}
      />
    );
  return <AdminShell role={role!} />;
}
// ---------------------------------------------------------------------------
// Onglet 1 — Mod뿯½ration des annonces
// ---------------------------------------------------------------------------
const MOD_STATUSES: Array<{ id: ModerationStatus; label: string }> = [
  { id: "signalee", label: "Signal뿯½es" },
  { id: "masque", label: "Masqu뿯½es" },
  { id: "active", label: "Actives" },
];

const ROW_CARD = "rounded-2xl border border-slate-100 bg-white p-4 shadow-sm";
const BTN_PRIMARY =
  "inline-flex h-9 items-center gap-1.5 rounded-xl bg-agro-green px-3 text-xs font-bold text-white transition-colors hover:bg-agro-green-dark disabled:cursor-not-allowed disabled:opacity-50";
const BTN_NEUTRAL =
  "inline-flex h-9 items-center gap-1.5 rounded-xl bg-slate-100 px-3 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50";
const BTN_DANGER =
  "inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-50 px-3 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50";
const INPUT_CLS =
  "h-11 w-full rounded-xl border border-slate-200/80 bg-white px-3 text-sm font-semibold text-slate-800 placeholder:font-medium placeholder:text-slate-400 focus:border-agro-green-light focus:outline-none focus:ring-2 focus:ring-agro-green/20";

function ModerationTab({
  status,
  onStatus,
}: {
  status: ModerationStatus;
  onStatus: (s: ModerationStatus) => void;
}) {
  const q = useModerationQueue(status, true);
  const setStatus = useSetAnnonceStatus();
  const del = useDeleteAnnonce();
  const [toDelete, setToDelete] = useState<AdminAnnonceRow | null>(null);
  const busy = setStatus.isPending || del.isPending;

  return (
    <MotionFade className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {MOD_STATUSES.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => onStatus(s.id)}
            className={`h-9 rounded-full px-4 text-xs font-bold transition-colors ${
              status === s.id ? "bg-agro-green text-white" : "border border-slate-200/80 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {s.label}
          </button>
        ))}
        <span className="ml-auto text-xs font-semibold text-slate-400">
          {q.isLoading ? "…" : `${q.data?.length ?? 0} annonce(s)`}
        </span>
      </div>

      {q.isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className={`h-20 w-full rounded-2xl ${SKELETON_SOFT}`} />
          ))}
        </div>
      ) : !q.data?.length ? (
        <EmptyState variant="market" title="Aucune annonce dans cette file" description="Tout est trait뿯½, la mod뿯½ration est 뿯½ jour." />
      ) : (
        <MotionStagger className="space-y-3">
          {q.data.map((a) => (
            <MotionItem key={a.id}>
              <div className={ROW_CARD}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-slate-900">{a.titre}</p>
                    <p className="mt-0.5 truncate text-xs font-medium text-slate-500">
                      {a.vendeurNom ?? "Vendeur inconnu"} 뿯½ {a.ville || a.region || "Mali"} 뿯½{" "}
                      {new Date(a.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-extrabold text-agro-green-dark">{formatFCFA(a.prix)}</span>
                </div>
                {a.motif ? (
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-600">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {a.motif}
                  </p>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  {status !== "active" ? (
                    <button type="button" className={BTN_PRIMARY} disabled={busy} onClick={() => setStatus.mutate({ id: a.id, status: "active" })}>
                      <Check className="h-3.5 w-3.5" /> Approuver
                    </button>
                  ) : null}
                  {status !== "masque" ? (
                    <button type="button" className={BTN_NEUTRAL} disabled={busy} onClick={() => setStatus.mutate({ id: a.id, status: "masque" })}>
                      <EyeOff className="h-3.5 w-3.5" /> Masquer
                    </button>
                  ) : null}
                  <button type="button" className={BTN_DANGER} disabled={busy} onClick={() => setToDelete(a)}>
                    <Trash2 className="h-3.5 w-3.5" /> Supprimer
                  </button>
                </div>
              </div>
            </MotionItem>
          ))}
        </MotionStagger>
      )}

      <ConfirmModal
        open={!!toDelete}
        title="Supprimer d뿯½finitivement ?"
        description={`뿯½ ${toDelete?.titre ?? ""} 뿯½ sera irr뿯½m뿯½diablement effac뿯½e de la plateforme.`}
        confirmLabel="Supprimer"
        danger
        onClose={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) del.mutate(toDelete.id);
          setToDelete(null);
        }}
      />
    </MotionFade>
  );
}
// ---------------------------------------------------------------------------
// Onglet 2 — V뿯½rification KYC des vendeurs
// ---------------------------------------------------------------------------
function KycTab() {
  const q = useKycQueue(true);
  const setVerified = useSetVerified();

  return (
    <MotionFade className="space-y-3">
      <p className="text-xs font-semibold text-slate-500">
        Vendeurs ayant d뿯½pos뿯½ un justificatif d'identit뿯½ ou d'activit뿯½. Certifier active le badge public
        뿯½ Vendeur v뿯½rifi뿯½ 뿯½.
      </p>

      {q.isLoading ? (
        <div className="space-y-3">
          {[0, 1].map((i) => (
            <div key={i} className={`h-24 w-full rounded-2xl ${SKELETON_SOFT}`} />
          ))}
        </div>
      ) : !q.data?.length ? (
        <EmptyState variant="market" title="Aucun dossier KYC en attente" description="Les dossiers d뿯½pos뿯½s par les vendeurs appara뿯½tront ici." />
      ) : (
        <MotionStagger className="space-y-3">
          {q.data.map((p) => (
            <MotionItem key={p.id}>
              <div className={ROW_CARD}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-extrabold text-slate-900">
                        {[p.prenom, p.nom].filter(Boolean).join(" ") || p.nom}
                      </p>
                      {p.is_pro ? (
                        <span className="rounded-md bg-agro-green px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">PRO</span>
                      ) : null}
                      {p.verified ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
                          <Check className="h-3 w-3" /> Certifi뿯½
                        </span>
                      ) : (
                        <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-700">En attente</span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs font-medium text-slate-500">
                      {[p.ville, p.region].filter(Boolean).join(", ") || "Mali"}
                      {p.telephone ? ` 뿯½ ${p.telephone}` : ""}
                      {p.whatsapp && p.whatsapp !== p.telephone ? ` 뿯½ ${p.whatsapp}` : ""}
                    </p>
                  </div>
                  {p.docUrl ? (
                    <a
                      href={p.docUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-slate-100 px-3 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-200"
                    >
                      <FileText className="h-3.5 w-3.5" /> Justificatif
                    </a>
                  ) : null}
                </div>
                <div className="mt-3">
                  {p.verified ? (
                    <button type="button" className={BTN_DANGER} disabled={setVerified.isPending} onClick={() => setVerified.mutate({ id: p.id, verified: false })}>
                      <EyeOff className="h-3.5 w-3.5" /> Retirer le badge
                    </button>
                  ) : (
                    <button type="button" className={BTN_PRIMARY} disabled={setVerified.isPending} onClick={() => setVerified.mutate({ id: p.id, verified: true })}>
                      <UserCheck className="h-3.5 w-3.5" /> Certifier ce vendeur
                    </button>
                  )}
                </div>
              </div>
            </MotionItem>
          ))}
        </MotionStagger>
      )}
    </MotionFade>
  );
}
// ---------------------------------------------------------------------------
// Onglet 3 — Barom뿯½tre des prix du march뿯½
// ---------------------------------------------------------------------------
const EMPTY_FORM = { produit: "", region: REGIONS[0], prix: "", evolution: "0" };

function BarometreTab() {
  const q = useMarketPricesAdmin(true);
  const upsert = useUpsertMarketPrice();
  const del = useDeleteMarketPrice();
  const [form, setForm] = useState(EMPTY_FORM);
  const [editId, setEditId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<MarketPriceRow | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const startEdit = (r: MarketPriceRow) => {
    setEditId(r.id);
    setForm({ produit: r.produit, region: r.region, prix: String(r.prix), evolution: String(r.evolution) });
    setFormError(null);
  };
  const reset = () => {
    setEditId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
  };
  const submit = () => {
    const produit = form.produit.trim();
    const prix = Number(form.prix.replace(",", "."));
    if (!produit) return setFormError("Indiquez le produit (ex. Millet).");
    if (!Number.isFinite(prix) || prix <= 0) return setFormError("Le prix doit 뿯½tre un nombre positif.");
    upsert.mutate(
      {
        id: editId ?? undefined,
        produit,
        slug: slugifyProduit(produit),
        prix,
        region: form.region,
        evolution: Number(form.evolution.replace(",", ".")) || 0,
      },
      { onSuccess: reset },
    );
  };

  return (
    <MotionFade className="space-y-4">
      <div className={ROW_CARD}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-sm font-extrabold text-slate-900">
            {editId ? "Modifier le cours" : "Nouveau relev뿯½ de prix"}
          </p>
          {editId ? (
            <button type="button" onClick={reset} className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-slate-600">
              <X className="h-3.5 w-3.5" /> Annuler
            </button>
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2 sm:col-span-1">
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-400">Produit</label>
            <input className={INPUT_CLS} value={form.produit} placeholder="Millet, Ma뿯½s, Riz local…" onChange={(e) => setForm((f) => ({ ...f, produit: e.target.value }))} />
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-400">March뿯½ / R뿯½gion</label>
            <select className={INPUT_CLS} value={form.region} onChange={(e) => setForm((f) => ({ ...f, region: e.target.value }))}>
              {REGIONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-400">Prix (FCFA/kg)</label>
            <input className={INPUT_CLS} inputMode="decimal" value={form.prix} placeholder="250" onChange={(e) => setForm((f) => ({ ...f, prix: e.target.value }))} />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-400">Tendance (%)</label>
            <input className={INPUT_CLS} inputMode="decimal" value={form.evolution} placeholder="-1, +5…" onChange={(e) => setForm((f) => ({ ...f, evolution: e.target.value }))} />
          </div>
        </div>
        {formError ? (
          <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-rose-600">
            <AlertTriangle className="h-3.5 w-3.5" /> {formError}
          </p>
        ) : null}
        <button type="button" className={`${BTN_PRIMARY} mt-3 h-11 w-full text-sm`} disabled={upsert.isPending} onClick={submit}>
          <Plus className="h-4 w-4" />
          {editId ? "Enregistrer les modifications" : "Publier dans le barom뿯½tre"}
        </button>
      </div>

      {q.isLoading ? (
        <div className={`h-40 w-full rounded-2xl ${SKELETON_SOFT}`} />
      ) : !q.data?.length ? (
        <EmptyState variant="market" title="Barom뿯½tre vide" description="Ajoutez un premier relev뿯½ de prix ci-dessus." />
      ) : (
        <MotionStagger className="space-y-2">
          {q.data.map((r) => (
            <MotionItem key={r.id}>
              <div className={`${ROW_CARD} flex items-center gap-3 py-3`}>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-extrabold text-slate-900">
                    {r.produit} <span className="font-semibold text-slate-400">뿯½ {r.region}</span>
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-slate-500">
                    {formatFCFA(r.prix)}/kg 뿯½ maj {new Date(r.date).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold ${
                    r.evolution > 0 ? "bg-emerald-50 text-emerald-700" : r.evolution < 0 ? "bg-rose-50 text-rose-600" : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {r.evolution > 0 ? "+" : ""}{r.evolution}%
                </span>
                <button type="button" aria-label="Modifier" className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600 transition-colors hover:bg-slate-200" onClick={() => startEdit(r)}>
                  <Pencil className="h-4 w-4" />
                </button>
                <button type="button" aria-label="Supprimer" className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 transition-colors hover:bg-rose-100" onClick={() => setToDelete(r)}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </MotionItem>
          ))}
        </MotionStagger>
      )}

      <ConfirmModal
        open={!!toDelete}
        title="Supprimer ce cours ?"
        description={`뿯½ ${toDelete?.produit ?? ""} — ${toDelete?.region ?? ""} 뿯½ dispara뿯½tra du barom뿯½tre public.`}
        confirmLabel="Supprimer"
        danger
        onClose={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) del.mutate(toDelete.id);
          setToDelete(null);
        }}
      />
    </MotionFade>
  );
}

// ---------------------------------------------------------------------------
// Onglet 4 — Gestion des r뿯½les & membres (Super Admin)
// ---------------------------------------------------------------------------
type RoleBadge = { label: string; cls: string };
const ROLE_META: Record<AppRole | "cooperative", RoleBadge> = {
  admin: { label: "Admin", cls: "bg-violet-100 text-violet-700" },
  moderator: { label: "Staff", cls: "bg-sky-100 text-sky-700" },
  user: { label: "Membre", cls: "bg-slate-100 text-slate-600" },
  cooperative: { label: "Coop뿯½rative", cls: "bg-amber-100 text-amber-700" },
};

function MembresTab() {
  const [search, setSearch] = useState("");
  const [myId, setMyId] = useState<string | null>(null);
  const q = useMembers(search, true);
  const setRole = useSetMemberRole();

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setMyId(data.user?.id ?? null));
  }, []);

  const members = q.data ?? [];

  return (
    <MotionFade className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          className={`${INPUT_CLS} pl-10`}
          value={search}
          placeholder="Rechercher un membre (nom, t뿯½l뿯½phone)…"
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {q.isLoading && !members.length ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className={`h-20 w-full rounded-2xl ${SKELETON_SOFT}`} />
          ))}
        </div>
      ) : !members.length ? (
        <EmptyState variant="market" title="Aucun membre trouv뿯½" description="Affinez votre recherche pour retrouver un compte." />
      ) : (
        <MotionStagger className="space-y-2">
          {members.map((m) => {
            const meta = ROLE_META[m.role];
            const isSelf = m.id === myId;
            return (
              <MotionItem key={m.id}>
                <div className={`${ROW_CARD} flex flex-wrap items-center gap-3 py-3`}>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-extrabold text-slate-900">
                        {[m.prenom, m.nom].filter(Boolean).join(" ") || m.nom}
                      </p>
                      <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase ${meta.cls}`}>{meta.label}</span>
                      {m.verified ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
                          <Check className="h-3 w-3" /> V뿯½rifi뿯½
                        </span>
                      ) : null}
                      {isSelf ? <span className="rounded-md bg-agro-green/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-agro-green-dark">Vous</span> : null}
                    </div>
                    <p className="mt-0.5 truncate text-xs font-medium text-slate-500">
                      {[m.region || null, m.telephone || null].filter(Boolean).join(" 뿯½ ") || "Contact non renseign뿯½"}
                    </p>
                  </div>
                  <select
                    aria-label={`R뿯½le de ${[m.prenom, m.nom].filter(Boolean).join(" ") || m.nom}`}
                    className="h-9 rounded-xl border border-slate-200/80 bg-white px-2 text-xs font-bold text-slate-700 focus:border-agro-green-light focus:outline-none"
                    value={m.role}
                    disabled={isSelf || setRole.isPending}
                    onChange={(e) => setRole.mutate({ userId: m.id, role: e.target.value as AppRole })}
                  >
                    {(Object.keys(ROLE_META) as AppRole[]).map((r) => (
                      <option key={r} value={r}>{ROLE_META[r].label}</option>
                    ))}
                  </select>
                </div>
              </MotionItem>
            );
          })}
        </MotionStagger>
      )}

      <p className="text-[11px] font-medium leading-relaxed text-slate-400">
        Seul un Super Admin peut changer les r뿯½les. Le syst뿯½me conserve toujours au moins un Super Admin
        (protection anti-verrouillage).
      </p>
    </MotionFade>
  );
}

// ---------------------------------------------------------------------------
// Onglet 5 — Tableau de bord & analytics
// ---------------------------------------------------------------------------
function DashboardTab({ onTraiterAlertes }: { onTraiterAlertes: () => void }) {
  const kpis = useAdminStats(true);

  const cards: Array<{ icon: LucideIcon; label: string; value: number | "…"; cls: string; iconCls: string }> = [
    { icon: ShoppingBag, label: "Annonces actives", value: kpis.data ? (kpis.data.annoncesActives ?? "…") : "…", cls: "bg-white", iconCls: "bg-agro-green/10 text-agro-green-dark" },
    { icon: UserCheck, label: "Vendeurs v뿯½rifi뿯½s", value: kpis.data ? (kpis.data.vendeursVerifies ?? "…") : "…", cls: "bg-white", iconCls: "bg-emerald-100 text-emerald-700" },
    { icon: Users, label: "Membres inscrits", value: kpis.data ? (kpis.data.inscrits ?? "…") : "…", cls: "bg-white", iconCls: "bg-sky-100 text-sky-700" },
    { icon: AlertTriangle, label: "Alertes en attente", value: kpis.data ? (kpis.data.alertes ?? "…") : "…", cls: "bg-white", iconCls: "bg-rose-100 text-rose-600" },
  ];

  return (
    <MotionFade className="space-y-3">
      <MotionStagger className="grid grid-cols-2 gap-3">
        {cards.map((c) => (
          <MotionItem key={c.label}>
            <div className={`${ROW_CARD} flex items-center gap-3`}>
              <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${c.iconCls}`}>
                <c.icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-xl font-black leading-tight text-slate-900">{c.value}</p>
                <p className="truncate text-[11px] font-bold uppercase tracking-wide text-slate-400">{c.label}</p>
              </div>
            </div>
          </MotionItem>
        ))}
      </MotionStagger>

      <div className={`${ROW_CARD} flex items-start gap-3`}>
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
          <TrendingUp className="h-4.5 w-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold text-slate-900">March뿯½ Ni뿯½ta Agro</p>
          <p className="mt-0.5 text-xs font-medium leading-relaxed text-slate-500">
            {kpis.data
              ? `${kpis.data.annoncesActives} annonces en ligne 뿯½ ${kpis.data.vendeursVerifies} vendeurs certifi뿯½s 뿯½ ${kpis.data.alertes} signalement(s) 뿯½ traiter.`
              : "Chargement des indicateurs de la plateforme…"}
          </p>
        </div>
        {kpis.data?.alertes ? (
          <button type="button" className={`${BTN_PRIMARY} ml-auto shrink-0 self-center`} onClick={onTraiterAlertes}>
            Traiter
          </button>
        ) : null}
      </div>
    </MotionFade>
  );
}

// ---------------------------------------------------------------------------
// Garde : acc뿯½s refus뿯½ (r뿯½le insuffisant) — redirection auto vers l'accueil
// ---------------------------------------------------------------------------
function AccessDenied({ redirectTo }: { redirectTo: string }) {
  const navigate = useNavigate();
  useEffect(() => {
    errorToast("Acc뿯½s refus뿯½", "Cette section est r뿯½serv뿯½e 뿯½ l'뿯½quipe Ni뿯½ta Agro.");
    const t = window.setTimeout(() => {
      void navigate({ to: redirectTo as "/accueil" });
    }, 1200);
    return () => window.clearTimeout(t);
  }, [navigate, redirectTo]);

  return (
    <div className="w-full rounded-2xl border border-slate-100 bg-white px-6 py-16 text-center">
      <span className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
        <ShieldAlert className="h-7 w-7" />
      </span>
      <p className="mb-2 text-sm font-bold text-slate-900">Acc뿯½s refus뿯½</p>
      <p className="text-xs font-medium text-slate-500">Redirection vers l'accueil…</p>
    </div>
  );
}
